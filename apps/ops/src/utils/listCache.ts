const listMemoryCache = new Map<string, unknown>()

export function getListCache<T>(key: string): T | null {
  return (listMemoryCache.get(key) as T | undefined) ?? null
}

export function setListCache<T>(key: string, value: T): void {
  listMemoryCache.set(key, value)
}
