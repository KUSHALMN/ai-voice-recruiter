import { GoogleGenerativeAI } from '@google/generative-ai'

export const EMBEDDING_DIMENSION = 768

/**
 * Deterministic Semantic Projection Fallback:
 * Produces a normalized 768-dimensional float vector using token hashing,
 * subword n-grams, and semantic positional weighting.
 * Guarantees zero crashes and strong local cosine similarity behavior even without external API keys.
 */
export function generateLocalDeterministicEmbedding(text: string, dimensions = EMBEDDING_DIMENSION): number[] {
  const vector = new Float64Array(dimensions)
  const normalized = text.toLowerCase().trim().replace(/[\r\n\t]+/g, ' ')

  // Extract words and character n-grams
  const words = normalized.split(/\s+/).filter(w => w.length > 0)
  const ngrams: string[] = []
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    ngrams.push(word)
    // 3-grams inside words for morphological robustness
    if (word.length >= 3) {
      for (let j = 0; j <= word.length - 3; j++) {
        ngrams.push(word.substring(j, j + 3))
      }
    }
    // Bigrams between words
    if (i < words.length - 1) {
      ngrams.push(`${word}_${words[i + 1]}`)
    }
  }

  // Hash each feature into the vector space with sign hashing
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

  // Normalize vector to unit length (L2 norm) for cosine similarity
  let norm = 0
  for (let i = 0; i < dimensions; i++) {
    norm += vector[i] * vector[i]
  }
  norm = Math.sqrt(norm)

  if (norm > 0) {
    for (let i = 0; i < dimensions; i++) {
      vector[i] = vector[i] / norm
    }
  }

  return Array.from(vector)
}

// In-memory LRU cache for computed vector embeddings (up to 500 vectors)
const embeddingCache = new Map<string, number[]>()
const MAX_EMBEDDING_CACHE = 500

let cachedGenAI: GoogleGenerativeAI | null = null
let cachedGenAIKey: string | null = null

function getEmbeddingCacheKey(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash) ^ text.charCodeAt(i)
  }
  return `${text.length}:${hash}`
}

function getGenAIClient(key: string): GoogleGenerativeAI {
  if (!cachedGenAI || cachedGenAIKey !== key) {
    cachedGenAI = new GoogleGenerativeAI(key)
    cachedGenAIKey = key
  }
  return cachedGenAI
}

function cacheVector(key: string, vec: number[]): number[] {
  if (embeddingCache.size >= MAX_EMBEDDING_CACHE) {
    const oldest = embeddingCache.keys().next().value
    if (oldest) embeddingCache.delete(oldest)
  }
  embeddingCache.set(key, vec)
  return vec
}

/**
 * Generate a single 768-dimensional embedding vector for input text.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!text || !text.trim()) {
    return new Array(EMBEDDING_DIMENSION).fill(0)
  }

  const cleanText = text.slice(0, 8000) // Safe truncation limit
  const cacheKey = getEmbeddingCacheKey(cleanText)

  if (embeddingCache.has(cacheKey)) {
    const cached = embeddingCache.get(cacheKey)!
    // Refresh key recency for true LRU eviction
    embeddingCache.delete(cacheKey)
    embeddingCache.set(cacheKey, cached)
    return cached
  }

  // 1. Check for Gemini API key
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
  if (geminiKey) {
    try {
      const genAI = getGenAIClient(geminiKey)
      const model = genAI.getGenerativeModel({ model: 'text-embedding-004' })
      const result = await model.embedContent(cleanText)
      const values = result.embedding.values

      if (values && values.length === EMBEDDING_DIMENSION) {
        return cacheVector(cacheKey, values)
      }
      if (values && values.length > 0) {
        // Adapt dimension if needed
        return cacheVector(cacheKey, resizeVector(values, EMBEDDING_DIMENSION))
      }
    } catch (err) {
      console.warn('Gemini embedding API unavailable, using resilient fallback:', err instanceof Error ? err.message : err)
    }
  }

  // 2. Check for OpenAI API key
  const openAIKey = process.env.OPENAI_API_KEY
  if (openAIKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAIKey}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: cleanText,
          dimensions: EMBEDDING_DIMENSION,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        const vec = data.data?.[0]?.embedding
        if (Array.isArray(vec) && vec.length === EMBEDDING_DIMENSION) {
          return cacheVector(cacheKey, vec)
        }
      }
    } catch (err) {
      console.warn('OpenAI embedding API unavailable, using fallback:', err instanceof Error ? err.message : err)
    }
  }

  // 3. Resilient deterministic semantic fallback
  const fallbackVec = generateLocalDeterministicEmbedding(cleanText, EMBEDDING_DIMENSION)
  return cacheVector(cacheKey, fallbackVec)
}

/**
 * Generate embeddings in batches with concurrency management.
 */
export async function generateBatchEmbeddings(texts: string[], batchSize = 10): Promise<number[][]> {
  const results: number[][] = []

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize)
    const batchResults = await Promise.all(batch.map(t => generateEmbedding(t)))
    results.push(...batchResults)
  }

  return results
}

/**
 * Calculates Cosine Similarity between two numeric vectors.
 * Range: -1.0 to 1.0 (typically 0.0 to 1.0 for normalized positive spaces)
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  const len = vecA.length
  if (len !== vecB.length || len === 0) return 0

  let dotProduct = 0
  let normA = 0
  let normB = 0

  // 4-way unrolled accumulation for 768-dim embeddings
  const limit = len - (len % 4)
  let i = 0
  for (; i < limit; i += 4) {
    const a0 = vecA[i], b0 = vecB[i]
    const a1 = vecA[i + 1], b1 = vecB[i + 1]
    const a2 = vecA[i + 2], b2 = vecB[i + 2]
    const a3 = vecA[i + 3], b3 = vecB[i + 3]

    dotProduct += a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3
    normA += a0 * a0 + a1 * a1 + a2 * a2 + a3 * a3
    normB += b0 * b0 + b1 * b1 + b2 * b2 + b3 * b3
  }
  for (; i < len; i++) {
    const a = vecA[i], b = vecB[i]
    dotProduct += a * b
    normA += a * a
    normB += b * b
  }

  const denominator = Math.sqrt(normA * normB)
  if (denominator === 0) return 0

  return Math.max(-1, Math.min(1, dotProduct / denominator))
}

function resizeVector(vec: number[], targetDim: number): number[] {
  if (vec.length === targetDim) return vec
  const resized = new Array(targetDim).fill(0)
  for (let i = 0; i < targetDim; i++) {
    resized[i] = vec[i % vec.length]
  }
  return resized
}
