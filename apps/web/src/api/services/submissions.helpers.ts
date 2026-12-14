export const BACKEND_MAX_CHUNK_BYTES = 52428800 // 50 MB absolute backend limit (52,428,800 bytes)
export const MAX_BACKEND_CHUNK_BYTES = 45 * 1024 * 1024 // 45 MB safety margin under backend's 50MB limit
export const DEFAULT_CHUNK_BYTES = 35 * 1024 * 1024 // 35 MB chunk size for high-speed & stable connections
export const DEFAULT_1MIN_CHUNK_BYTES = DEFAULT_CHUNK_BYTES

export type ChunkPlan = {
  totalChunks: number
  chunkSize: number
  totalSizeBytes: number
  durationSeconds: number
}

/**
 * Calculates chunks for media upload, optimized for modern high-speed networks.
 * Uses larger chunk sizes (up to 35-40 MB) to reduce HTTP roundtrips while strictly honoring backend limits:
 * - Chunk size up to 45 MB safety margin (< 52,428,800 bytes absolute backend limit)
 * - Maximum video duration: 8 hours (28,800s)
 * - Max chunks per session: 5000
 */
export function calculateTemporalChunks(
  fileSizeBytes: number,
  durationSeconds = 60,
  maxChunkSizeBytes = DEFAULT_CHUNK_BYTES
): ChunkPlan {
  const safeDuration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.min(28800, durationSeconds) // Cap at 8 hours
      : 60

  // Calculate chunks based on target chunk size (up to 35 MB) for fast & stable networks
  let totalChunks = Math.max(1, Math.ceil(fileSizeBytes / maxChunkSizeBytes))
  let chunkSize = Math.ceil(fileSizeBytes / totalChunks)

  // Guard against exceeding MAX_BACKEND_CHUNK_BYTES (45 MB)
  if (chunkSize > MAX_BACKEND_CHUNK_BYTES) {
    totalChunks = Math.ceil(fileSizeBytes / MAX_BACKEND_CHUNK_BYTES)
    chunkSize = Math.ceil(fileSizeBytes / totalChunks)
  }

  // Strict guard: Guarantee totalSizeBytes <= totalChunks * 52428800 bytes
  if (fileSizeBytes > totalChunks * BACKEND_MAX_CHUNK_BYTES) {
    totalChunks = Math.ceil(fileSizeBytes / BACKEND_MAX_CHUNK_BYTES)
    chunkSize = Math.ceil(fileSizeBytes / totalChunks)
  }

  // Backend limit: MAX_CHUNKS_PER_SESSION = 5000
  if (totalChunks > 5000) {
    totalChunks = 5000
    chunkSize = Math.ceil(fileSizeBytes / totalChunks)
  }

  return {
    totalChunks,
    chunkSize,
    totalSizeBytes: fileSizeBytes,
    durationSeconds: safeDuration,
  }
}

export interface ChunkedUploadProgress {
  step: 'initializing' | 'uploading_video' | 'uploading_gpx' | 'completing' | 'submitting' | 'done'
  percent: number
  currentChunk?: number
  totalChunks?: number
  bytesUploaded?: number
  totalBytes?: number
}

/**
 * Retry an async chunk operation with exponential backoff.
 */
export async function retryChunkOperation<T>(
  fn: () => Promise<T>,
  retries = 3,
  delayMs = 1000
): Promise<T> {
  let lastError: any
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn()
    } catch (err: any) {
      lastError = err
      console.warn(`[SubmissionsService] Chunk upload attempt ${attempt}/${retries} failed:`, err?.message || err)
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * Math.pow(2, attempt - 1)))
      }
    }
  }
  throw lastError
}
