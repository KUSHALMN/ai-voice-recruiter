import { NextRequest, NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/supabase-admin'
import { verifyCandidateJWT } from '@/lib/auth-candidate'
import { evaluateAnswer } from '@/lib/ai/evaluateAnswer'
import { evaluateVoiceAuthenticity } from '@/lib/security/voiceAuthenticity'
import { AdaptiveDifficultyEngine, Question } from '@/lib/ai/adaptiveDifficulty'
import { calculateTargetQuestions, evaluateInterviewPacing, getMinimumQuestionBufferSeconds } from '@/lib/interview/pacingManager'
import Groq from 'groq-sdk'
import { createGroqCompletionWithFallback } from '@/lib/ai/groqModels'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || '',
})

/**
 * Helper to generate a dynamic bonus or supportive question using Groq
 */
async function generateDynamicQuestion(
  jobTitle: string,
  jobDescription: string,
  hint: string,
  parsedResume?: any
): Promise<Question> {
  const prompt = `You are a senior technical interviewer. Generate a single interview question for the role of ${jobTitle}.
Context / Target Objective: ${hint}
${jobDescription ? `Job Description:\n${jobDescription}\n` : ''}
${parsedResume ? `Candidate's parsed resume details:\n${JSON.stringify(parsedResume)}\n` : ''}

Generate a single question. If the objective is a bonus challenge, make it advanced and deep. If the objective is supportive, make it behavioral or basic conceptual.
Return ONLY a valid JSON object matching the requested schema. Do not include markdown backticks (like \`\`\`json), no preamble, and no explanation.

JSON Schema:
{
  "id": "<generate a random UUID>",
  "text": "<the question text>",
  "type": "technical" | "behavioral" | "situational",
  "difficulty": "easy" | "medium" | "hard",
  "target_skill": "<skill being tested>",
  "ideal_answer_hints": ["<hint 1>", "<hint 2>"]
}`

  try {
    const chatCompletion = await createGroqCompletionWithFallback(groq, {
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      response_format: { type: 'json_object' }
    })

    const rawJson = chatCompletion.choices[0]?.message?.content || '{}'
    const result = JSON.parse(rawJson)

    return {
      id: result.id || crypto.randomUUID(),
      text: result.text || 'Tell me about a challenging technical decision you had to make recently.',
      difficulty: result.difficulty || 'medium',
      type: result.type || 'technical',
      target_skill: result.target_skill || 'Problem Solving',
      ideal_answer_hints: result.ideal_answer_hints || []
    }
  } catch (error) {
    console.error('Error generating dynamic bonus question:', error)
    return {
      id: crypto.randomUUID(),
      text: 'Tell me about a challenging technical decision you had to make recently.',
      difficulty: 'medium',
      type: 'behavioral',
      target_skill: 'Problem Solving',
      ideal_answer_hints: []
    }
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    const body = await request.json()
    const { questionId, answer, questionIndex, timeLeft, voiceTelemetry, responseDelaySeconds, answerDurationSeconds } = body

    // 1. Authenticate candidate using candidate JWT
    const authHeader = request.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization header' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const payload = verifyCandidateJWT(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid or expired candidate token' }, { status: 401 })
    }

    const supabase = getAdminClient()

    // 2. Fetch session details
    const { data: session, error: sessionErr } = await supabase
      .from('interview_sessions')
      .select('*')
      .eq('id', sessionId)
      .single()

    if (sessionErr || !session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Verify session belongs to the candidate's interview
    if (session.interview_id !== payload.interviewId) {
      return NextResponse.json({ error: 'Forbidden. Interview ID mismatch.' }, { status: 403 })
    }

    // 3. Fetch interview details (including duration and interview_type for exact pacing)
    const { data: interview, error: intErr } = await supabase
      .from('interviews')
      .select('id, job_title, job_description, interview_type, duration, parsed_resume, question_set')
      .eq('id', session.interview_id)
      .single()

    if (intErr || !interview) {
      return NextResponse.json({ error: 'Interview details not found' }, { status: 404 })
    }

    // 4. Retrieve question text
    const questionPool: Question[] = (interview.question_set as any)?.questions || []
    let questionObj = questionPool.find(q => q.id === questionId)
    const questionText = questionObj ? questionObj.text : 'General Question'

    // 5. Evaluate the answer (resilient fallback so transient LLM issues don't abort the interview)
    console.log(`⌛ Scoring answer to: "${questionText.substring(0, 40)}..."`)
    let evalResult: { score: number; brief_feedback: string }
    try {
      evalResult = await evaluateAnswer(questionText, answer, interview.job_title)
    } catch (evalErr) {
      console.warn('evaluateAnswer fallback triggered:', evalErr)
      evalResult = { score: 6, brief_feedback: 'Response recorded.' }
    }
    console.log(`✅ Score: ${evalResult.score}/10`)
    // 5b. Voice Authenticity & Synthetic Speech Detection
    const voiceEvaluation = evaluateVoiceAuthenticity({
      answerText: answer,
      responseDelaySeconds: typeof responseDelaySeconds === 'number' ? responseDelaySeconds : 0,
      answerDurationSeconds: typeof answerDurationSeconds === 'number' ? answerDurationSeconds : 0,
      virtualDeviceDetected: voiceTelemetry?.virtualDeviceDetected || false,
      pitchVariance: voiceTelemetry?.pitchVariance,
      jitterEstimate: voiceTelemetry?.jitterEstimate,
      breathPausesDetected: voiceTelemetry?.breathPausesDetected,
      deviceLabel: voiceTelemetry?.deviceLabel || 'Microphone'
    })
    if (!voiceEvaluation.isRealVoice) {
      console.warn(`⚠️ Synthetic AI voice detected for session ${sessionId}: ${voiceEvaluation.flags.join('; ')}`)
    }


    // 6. Update Adaptive Difficulty state
    // Safely normalize session.scores (initial DB row may store an object instead of an array)
    const previousScores: any[] = Array.isArray(session.scores) ? session.scores : []
    const scoreHistory = previousScores.map(s => typeof s === 'number' ? s : s?.score || 5)
    
    const engine = AdaptiveDifficultyEngine.reconstructFromHistory(scoreHistory)
    const action = engine.recordAnswer(evalResult.score)

    // 7. Time-Budgeted Pacing Evaluation
    const totalDurationMinutes = interview.duration || 15
    const minBufferSeconds = getMinimumQuestionBufferSeconds(totalDurationMinutes)
    const pacingTargets = calculateTargetQuestions(totalDurationMinutes, interview.interview_type || 'technical')
    const existingAnswers: any[] = Array.isArray(session.answers) ? session.answers : []
    const questionsAnsweredCount = existingAnswers.length + 1
    const remainingSeconds = typeof timeLeft === 'number' ? timeLeft : null

    let pacingEval = null
    if (remainingSeconds !== null) {
      pacingEval = evaluateInterviewPacing({
        timeLeftSeconds: remainingSeconds,
        totalDurationMinutes,
        questionsAnsweredCount,
        targetQuestionsCount: pacingTargets.targetQuestions
      })
    }

    // 8. Select or Generate next question (Strictly time-driven)
    let nextQuestionObj: Question | null = null
    
    // Find all answered question IDs so far in this session
    const askedQuestionsText: string[] = Array.isArray(session.questions) ? session.questions : []
    const answeredIds = questionPool
      .filter(q => askedQuestionsText.includes(q.text) || q.id === questionId)
      .map(q => q.id)

    // Stop only when remaining time cannot fit another question, or max cap reached with little time left.
    // If the candidate finishes early with ample time remaining, keep the interview flowing with a dynamic question.
    const isOutOfTime = remainingSeconds !== null && remainingSeconds < minBufferSeconds
    const hasPlentyOfTimeLeft = remainingSeconds !== null && remainingSeconds >= minBufferSeconds * 2
    const hasExceededQuestionCap = questionsAnsweredCount >= pacingTargets.maxQuestions && !hasPlentyOfTimeLeft
    const shouldStopAsking = isOutOfTime || hasExceededQuestionCap

    if (shouldStopAsking) {
      console.log(`⏱️ Pacing cap triggered: remaining=${remainingSeconds}s (minBuf=${minBufferSeconds}s), answered=${questionsAnsweredCount}/${pacingTargets.targetQuestions} (max=${pacingTargets.maxQuestions}) -> transitioning to wrap-up`)
      nextQuestionObj = null
    } else if (action.shouldAddBonusQuestion && action.bonusQuestionHint && (remainingSeconds === null || remainingSeconds > Math.max(120, minBufferSeconds * 2))) {
      console.log(`🌟 Triggering dynamic bonus question: ${action.bonusQuestionHint}`)
      nextQuestionObj = await generateDynamicQuestion(
        interview.job_title,
        interview.job_description || '',
        action.bonusQuestionHint,
        interview.parsed_resume
      )
    } else {
      nextQuestionObj = engine.getNextQuestion(questionPool, answeredIds)
      // If the static pool is exhausted but significant time remains, generate a fresh question to match duration
      if (!nextQuestionObj && hasPlentyOfTimeLeft) {
        const remainingMinutes = Math.max(1, Math.round((remainingSeconds as number) / 60))
        console.log(`⏱️ Pool exhausted with ~${remainingMinutes}m left — generating time-matched question`)
        nextQuestionObj = await generateDynamicQuestion(
          interview.job_title,
          interview.job_description || '',
          `We have approximately ${remainingMinutes} minutes remaining. Ask a focused, non-repetitive question that fits within ~${Math.round((pacingEval?.recommendedSecondsForNextQuestion || 120) / 60 * 10) / 10} minutes.`,
          interview.parsed_resume
        )
      }
    }

    // 9. Prepare update arrays
    const updatedAnswers = [...existingAnswers, answer]
    const updatedScores = [...previousScores, {
      questionId,
      questionText,
      score: evalResult.score,
      feedback: evalResult.brief_feedback,
      voice_authenticity: {
        is_real_voice: voiceEvaluation.isRealVoice,
        score: voiceEvaluation.authenticityScore,
        risk_level: voiceEvaluation.riskLevel,
        flags: voiceEvaluation.flags,
        enforcement_action: voiceEvaluation.enforcementAction
      }
    }]
    const updatedQuestions = [...askedQuestionsText]
    
    // If the answered question wasn't in questions array, add it
    if (!updatedQuestions.includes(questionText)) {
      updatedQuestions.push(questionText)
    }

    // If next question is selected/generated, add it to database questions pool
    if (nextQuestionObj) {
      updatedQuestions.push(nextQuestionObj.text)
    }

    // 10. Update Database
    const { error: updateErr } = await supabase
      .from('interview_sessions')
      .update({
        questions: updatedQuestions,
        answers: updatedAnswers,
        scores: updatedScores,
        current_question_index: questionIndex + 1,
        difficulty_level: action.newDifficulty
      })
      .eq('id', sessionId)

    if (updateErr) {
      console.error('Failed to update session answer progress:', updateErr.message)
      throw new Error(`DB Update failed: ${updateErr.message}`)
    }

    return NextResponse.json({
      score: evalResult.score,
      feedback: evalResult.brief_feedback,
      voiceEvaluation,
      nextQuestion: nextQuestionObj ? nextQuestionObj.text : null,
      nextQuestionId: nextQuestionObj ? nextQuestionObj.id : null,
      newDifficulty: action.newDifficulty,
      shouldAddBonusQuestion: action.shouldAddBonusQuestion,
      isWrapUp: !nextQuestionObj,
      pacing: pacingEval ? {
        status: pacingEval.status,
        statusMessage: pacingEval.statusMessage,
        isWrapUpPhase: pacingEval.isWrapUpPhase,
        targetQuestions: pacingTargets.targetQuestions,
        maxQuestions: pacingTargets.maxQuestions,
        minQuestionBufferSeconds: pacingEval.minQuestionBufferSeconds,
        shouldAllowFollowUp: pacingEval.shouldAllowFollowUp,
        recommendedSecondsForNextQuestion: pacingEval.recommendedSecondsForNextQuestion
      } : null
    })

  } catch (err: any) {
    console.error('API evaluate answer error:', err)
    return NextResponse.json(
      { error: `Failed to process answer: ${err.message}` },
      { status: 500 }
    )
  }
}
