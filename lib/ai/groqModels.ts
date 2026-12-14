import Groq from 'groq-sdk'

export const ACTIVE_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'llama-3.3-70b-versatile',
] as const

export interface GroqCompletionOptions {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  response_format?: { type: 'json_object' | 'text' }
}

/**
 * Executes a Groq chat completion with automatic multi-model fallback
 * so deprecated or inaccessible models never break production endpoints.
 */
export async function createGroqCompletionWithFallback(
  groq: Groq,
  options: GroqCompletionOptions
) {
  let lastError: unknown = null

  for (const model of ACTIVE_GROQ_MODELS) {
    try {
      return await groq.chat.completions.create({
        model,
        messages: options.messages,
        temperature: options.temperature ?? 0.2,
        ...(options.response_format ? { response_format: options.response_format } : {}),
      })
    } catch (err) {
      lastError = err
      const msg = err instanceof Error ? err.message : String(err)
      console.warn(`[Groq] Model ${model} failed, trying next fallback:`, msg)
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All configured Groq models failed.')
}
