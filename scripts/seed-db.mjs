import dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceRoleKey)

function generateDeterministic768Embedding(text) {
  const dimensions = 768
  const vector = new Float64Array(dimensions)
  const normalized = (text || '').toLowerCase().trim().replace(/[\r\n\t]+/g, ' ')
  const words = normalized.split(/\s+/).filter(Boolean)
  const ngrams = []

  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    ngrams.push(word)
    if (word.length >= 3) {
      for (let j = 0; j <= word.length - 3; j++) {
        ngrams.push(word.substring(j, j + 3))
      }
    }
    if (i < words.length - 1) {
      ngrams.push(`${word}_${words[i + 1]}`)
    }
  }

  for (const feature of ngrams) {
    let hash1 = 5381
    let hash2 = 0x811c9dc5
    for (let i = 0; i < feature.length; i++) {
      const code = feature.charCodeAt(i)
      hash1 = ((hash1 << 5) + hash1) ^ code
      hash2 = (hash2 ^ code) * 0x01000193
    }
    const index = Math.abs(hash1) % dimensions
    const sign = (hash2 & 1) === 0 ? 1 : -1
    const weight = feature.length > 3 ? 1.5 : 1.0
    vector[index] += sign * weight
  }

  let norm = 0
  for (let i = 0; i < dimensions; i++) norm += vector[i] * vector[i]
  norm = Math.sqrt(norm)
  if (norm > 0) {
    for (let i = 0; i < dimensions; i++) vector[i] = vector[i] / norm
  }
  return Array.from(vector)
}

async function seed() {
  // 1. Seed interview_templates if empty
  const { count: tplCount } = await supabase
    .from('interview_templates')
    .select('*', { count: 'exact', head: true })

  if (!tplCount || tplCount === 0) {
    const templates = [
      {
        title: 'Senior Full-Stack Engineer (React & Node.js)',
        job_position: 'Senior Full-Stack Engineer',
        job_description: 'Architect scalable React/Next.js frontends and Node.js/PostgreSQL APIs with high availability and low latency.',
        level: 'experienced',
        types: ['Technical', 'Problem Solving'],
        duration_minutes: 20,
      },
      {
        title: 'Backend Distributed Systems Screen',
        job_position: 'Backend Systems Engineer',
        job_description: 'Design resilient microservices, Redis caching, Kafka event streams, and optimize PostgreSQL query performance.',
        level: 'experienced',
        types: ['Technical', 'System Design'],
        duration_minutes: 30,
      },
      {
        title: 'Frontend UI & Performance Specialist',
        job_position: 'Frontend Engineer',
        job_description: 'Build accessible TypeScript/React interfaces, optimize Core Web Vitals, and manage complex client state.',
        level: 'fresher',
        types: ['Technical'],
        duration_minutes: 15,
      },
      {
        title: 'Engineering Leadership & Behavioral',
        job_position: 'Engineering Manager',
        job_description: 'Lead cross-functional squads, mentor engineers, run blameless post-mortems, and align technical roadmaps.',
        level: 'management',
        types: ['Leadership', 'Behavioral'],
        duration_minutes: 25,
      },
    ]
    const { error: tplErr } = await supabase.from('interview_templates').insert(templates)
    if (tplErr) console.error('interview_templates seed error:', tplErr.message)
    else console.log('Seeded 4 interview_templates')
  }

  // 2. Seed candidate_profiles if empty
  const { count: profCount } = await supabase
    .from('candidate_profiles')
    .select('*', { count: 'exact', head: true })

  if (!profCount || profCount === 0) {
    const profiles = [
      {
        candidate_name: 'Aarav Sharma',
        candidate_email: 'aarav.sharma@example.com',
        headline: 'Senior Full-Stack Engineer | React, Next.js, TypeScript, Node.js',
        skills: ['React', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'Redis', 'Docker'],
        experience_summary: '6 years building high-throughput SaaS platforms, reducing API p95 latency by 42% and scaling Next.js apps to 500k MAU.',
        full_profile_text: 'Senior Full-Stack Engineer with 6 years of experience in React, Next.js, TypeScript, Node.js, PostgreSQL, Redis, Docker, and AWS. Led migration to App Router and implemented pgvector semantic search.',
      },
      {
        candidate_name: 'Priya Nair',
        candidate_email: 'priya.nair@example.com',
        headline: 'Distributed Backend & AI Systems Engineer | Python, FastAPI, Kafka',
        skills: ['Python', 'FastAPI', 'Kafka', 'PostgreSQL', 'pgvector', 'Kubernetes', 'AWS'],
        experience_summary: '5 years architecting low-latency LLM/RAG inference pipelines and event-driven microservices handling 20k RPS.',
        full_profile_text: 'Backend and AI infrastructure engineer specializing in Python, FastAPI, RAG pipelines, pgvector, Kafka, Kubernetes, and Terraform on AWS.',
      },
      {
        candidate_name: 'Rohan Verma',
        candidate_email: 'rohan.verma@example.com',
        headline: 'Frontend Performance Architect | React 19, WebRTC, Tailwind CSS',
        skills: ['React', 'TypeScript', 'WebRTC', 'Tailwind CSS', 'Playwright', 'GraphQL'],
        experience_summary: '4 years optimizing Core Web Vitals, real-time WebRTC audio/video rooms, and design systems.',
        full_profile_text: 'Frontend engineer focused on React, TypeScript, WebRTC real-time media, Tailwind CSS, and automated E2E testing with Playwright.',
      },
      {
        candidate_name: 'Ananya Iyer',
        candidate_email: 'ananya.iyer@example.com',
        headline: 'Cloud & DevOps Lead | Kubernetes, Terraform, CI/CD, Observability',
        skills: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'CI/CD', 'Go', 'PostgreSQL'],
        experience_summary: '7 years leading zero-downtime blue/green Kubernetes deployments and multi-region PostgreSQL disaster recovery.',
        full_profile_text: 'DevOps and Cloud Reliability Engineer experienced in Kubernetes, Terraform, Go microservices, AWS EKS, and automated observability.',
      },
    ]

    const profileRows = profiles.map(p => ({
      ...p,
      profile_embedding: generateDeterministic768Embedding(
        `${p.candidate_name} ${p.headline} ${p.skills.join(' ')} ${p.experience_summary} ${p.full_profile_text}`
      ),
    }))

    const { error: profErr } = await supabase.from('candidate_profiles').insert(profileRows)
    if (profErr) console.error('candidate_profiles seed error:', profErr.message)
    else console.log('Seeded 4 candidate_profiles with 768-dim embeddings')
  }

  // 3. Seed resume_embeddings for existing interviews if empty
  const { count: embCount } = await supabase
    .from('resume_embeddings')
    .select('*', { count: 'exact', head: true })

  if (!embCount || embCount === 0) {
    const { data: existingInterviews } = await supabase
      .from('interviews')
      .select('id, candidate_name, candidate_email, job_title, job_description')
      .limit(10)

    if (existingInterviews && existingInterviews.length > 0) {
      const embRows = existingInterviews.map((intv, idx) => {
        const content = `Candidate ${intv.candidate_name || 'Applicant'} applying for ${intv.job_title || 'Software Engineer'}. Experience aligned with: ${(intv.job_description || 'Full-stack web development, system design, and scalable APIs').slice(0, 400)}`
        return {
          interview_id: intv.id,
          candidate_name: intv.candidate_name || 'Candidate',
          candidate_email: intv.candidate_email || '',
          chunk_index: 0,
          content,
          metadata: { section: 'Overview', seeded: true, index: idx },
          embedding: generateDeterministic768Embedding(content),
        }
      })

      const { error: embErr } = await supabase.from('resume_embeddings').insert(embRows)
      if (embErr) console.error('resume_embeddings seed error:', embErr.message)
      else console.log(`Seeded ${embRows.length} resume_embeddings`)
    }
  }

  // Print final counts
  const tables = ['users', 'interviews', 'interview_sessions', 'interview_templates', 'evaluation_rubrics', 'candidate_profiles', 'resume_embeddings']
  for (const t of tables) {
    const { count } = await supabase.from(t).select('*', { count: 'exact', head: true })
    console.log(`${t}: ${count} rows`)
  }
}

seed().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
