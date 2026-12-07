import { useCallback, useState } from 'react'

export const STANDARD_PAGE_SIZE_OPTIONS = [10, 20, 50]
export const DEFAULT_PAGE_SIZE = 10

const STORAGE_PREFIX = 'stm_page_size:'

export function usePersistedPageSize(
  pageKey: string,
  defaultSize: number = DEFAULT_PAGE_SIZE,
  allowedOptions: readonly number[] = STANDARD_PAGE_SIZE_OPTIONS,
): [number, (nextSize: number) => void] {
  const [pageSize, setPageSizeState] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${pageKey}`)
      if (raw !== null) {
        const parsed = Number(raw)
        if (Number.isFinite(parsed) && allowedOptions.includes(parsed)) {
          return parsed
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return defaultSize
  })

  const setPageSize = useCallback(
    (nextSize: number) => {
      const validSize = allowedOptions.includes(nextSize) ? nextSize : defaultSize
      setPageSizeState(validSize)
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${pageKey}`, String(validSize))
      } catch {
        // Ignore storage write errors
      }
    },
    [pageKey, defaultSize, allowedOptions],
  )

  return [pageSize, setPageSize]
}
