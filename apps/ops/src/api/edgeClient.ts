import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios'
import { AIOPS_BASE_URL, AIOPS_FALLBACK_URL } from './endpoints'

const FALLBACK_STATUS_CODES = new Set([502, 503, 504, 521, 522, 523, 524, 530])
const FALLBACK_TTL_MS = 60_000
let fallbackUntil = 0

export const edgeApiClient: AxiosInstance = axios.create({
  baseURL: AIOPS_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

export interface EdgeRequestOptions extends AxiosRequestConfig {
  timeoutMs?: number
}

export function getActiveAiopsBaseUrl(): string {
  if (AIOPS_FALLBACK_URL && Date.now() < fallbackUntil) {
    return AIOPS_FALLBACK_URL
  }
  return AIOPS_BASE_URL
}

export function isFailoverError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  if (!error.response) return true
  return FALLBACK_STATUS_CODES.has(error.response.status)
}

export function isFailoverStatus(status: number): boolean {
  return FALLBACK_STATUS_CODES.has(status)
}

export function markPrimaryDown(): void {
  if (AIOPS_FALLBACK_URL) {
    fallbackUntil = Date.now() + FALLBACK_TTL_MS
  }
}

export async function edgeFetch<T = any>(
  endpoint: string,
  options: EdgeRequestOptions = {}
): Promise<T> {
  const { timeoutMs, headers, ...rest } = options
  let url = endpoint
  if (AIOPS_BASE_URL && url.startsWith(AIOPS_BASE_URL)) {
    url = url.slice(AIOPS_BASE_URL.length) || '/'
  }
  const primaryBase = getActiveAiopsBaseUrl()
  const requestConfig: AxiosRequestConfig = {
    baseURL: primaryBase,
    url,
    timeout: timeoutMs || 15000,
    headers: {
      ...headers,
    },
    ...rest,
  }
  try {
    const response = await edgeApiClient.request<T>(requestConfig)
    return response.data
  } catch (error) {
    if (
      AIOPS_FALLBACK_URL &&
      primaryBase !== AIOPS_FALLBACK_URL &&
      isFailoverError(error)
    ) {
      markPrimaryDown()
      const fallbackResponse = await edgeApiClient.request<T>({
        ...requestConfig,
        baseURL: AIOPS_FALLBACK_URL,
      })
      return fallbackResponse.data
    }
    throw error
  }
}
