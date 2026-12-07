import { useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useUrlPage(
  paramName: string = 'page',
  defaultPage: number = 1
): [number, (nextPage: number | ((prev: number) => number)) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const setSearchParamsRef = useRef(setSearchParams)
  setSearchParamsRef.current = setSearchParams

  const raw = searchParams.get(paramName)
  const parsed = raw ? Number(raw) : NaN
  const currentPage = Number.isInteger(parsed) && parsed >= 1 ? parsed : defaultPage

  const setCurrentPage = useCallback(
    (nextOrUpdater: number | ((prev: number) => number)) => {
      setSearchParamsRef.current(
        (prev) => {
          const prevRaw = prev.get(paramName)
          const prevParsed = prevRaw ? Number(prevRaw) : NaN
          const prevPage =
            Number.isInteger(prevParsed) && prevParsed >= 1 ? prevParsed : defaultPage

          const resolved =
            typeof nextOrUpdater === 'function' ? nextOrUpdater(prevPage) : nextOrUpdater
          const validPage =
            Number.isInteger(resolved) && resolved >= 1 ? resolved : defaultPage

          if (
            validPage === prevPage &&
            (validPage === defaultPage
              ? !prev.has(paramName)
              : prev.get(paramName) === String(validPage))
          ) {
            return prev
          }

          const next = new URLSearchParams(prev)
          if (validPage === defaultPage) {
            next.delete(paramName)
          } else {
            next.set(paramName, String(validPage))
          }
          return next
        },
        { replace: true }
      )
    },
    [paramName, defaultPage]
  )

  return [currentPage, setCurrentPage]
}
