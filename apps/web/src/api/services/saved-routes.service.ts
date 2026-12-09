import { apiClient } from '../client'
import { API_ENDPOINTS } from '../endpoints'
import type { RoutePointDto } from '@shared/types'

export interface RouteFilterRulesDto {
  onlyFixedSigns?: boolean
  categories?: string[]
}

export type SignFilterCategory =
  | 'PROHIBITORY'
  | 'WARNING'
  | 'MANDATORY'
  | 'INFORMATION'
  | 'TEMPORARY'

export function categoryToFilterCode(cat: SignFilterCategory): string {
  switch (cat) {
    case 'PROHIBITORY':
      return 'P'
    case 'WARNING':
      return 'W'
    case 'MANDATORY':
      return 'R'
    case 'INFORMATION':
      return 'I'
    case 'TEMPORARY':
      return 'TEMPORARY'
  }
}

export function filterCodeToCategory(code: unknown): SignFilterCategory | null {
  if (typeof code !== 'string') return null
  const norm = code.toUpperCase().trim()
  if (norm === 'P' || norm === 'PROHIBITORY' || norm === 'PROHIBITION') return 'PROHIBITORY'
  if (norm === 'W' || norm === 'WARNING') return 'WARNING'
  if (norm === 'R' || norm === 'MANDATORY') return 'MANDATORY'
  if (norm === 'I' || norm === 'INFORMATION' || norm === 'INFO' || norm === 'GUIDE') return 'INFORMATION'
  if (norm === 'TEMPORARY') return 'TEMPORARY'
  return null
}

export interface SavedRouteItem {
  id: string
  userId?: string
  title: string
  name?: string
  vehicleMode: string
  originName: string
  originLatitude: number
  originLongitude: number
  destinationName: string
  destinationLatitude: number
  destinationLongitude: number
  distanceMeters?: number
  durationSeconds?: number
  encodedPolyline?: string
  filterRules?: RouteFilterRulesDto
  createdAt?: string
  updatedAt?: string
}

export interface CreateSavedRoutePayload {
  title: string
  vehicleMode?: string
  originName: string
  originLatitude: number
  originLongitude: number
  destinationName: string
  destinationLatitude: number
  destinationLongitude: number
  distanceMeters?: number
  durationSeconds?: number
  encodedPolyline?: string
  filterRules?: RouteFilterRulesDto
}

/**
 * Encodes a sequence of route coordinates into a Google-encoded polyline string.
 */
export function encodeRoutePolyline(points: RoutePointDto[]): string {
  if (!points || points.length === 0) return ''

  let prevLat = 0
  let prevLng = 0
  let result = ''

  const encodeValue = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1
    while (v >= 0x20) {
      result += String.fromCharCode((0x20 | (v & 0x1f)) + 63)
      v >>= 5
    }
    result += String.fromCharCode(v + 63)
  }

  for (const pt of points) {
    const lat = Math.round(pt.latitude * 1e5)
    const lng = Math.round(pt.longitude * 1e5)
    encodeValue(lat - prevLat)
    encodeValue(lng - prevLng)
    prevLat = lat
    prevLng = lng
  }

  return result
}

function normalizeSavedRoutesList(raw: unknown): SavedRouteItem[] {
  const obj = raw as { data?: unknown; routes?: unknown } | null
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(obj?.data)
    ? obj.data
    : Array.isArray(obj?.routes)
    ? obj.routes
    : []

  return list.map((item: SavedRouteItem) => ({
    ...item,
    title:
      item.title ||
      item.name ||
      `${item.originName || ''} → ${item.destinationName || ''}`.trim(),
  }))
}

export const savedRoutesService = {
  /** Fetch saved routes for the authenticated account. */
  getSavedRoutes: async (vehicleMode?: string): Promise<SavedRouteItem[]> => {
    const query = vehicleMode ? `?vehicleMode=${encodeURIComponent(vehicleMode)}` : ''
    const raw = await apiClient.get<unknown, unknown>(
      `${API_ENDPOINTS.NAVIGATION.SAVED_ROUTES}${query}`
    )
    return normalizeSavedRoutesList(raw)
  },

  /** Create a new saved route for the authenticated account. */
  createSavedRoute: async (payload: CreateSavedRoutePayload): Promise<SavedRouteItem> => {
    const sanitized: CreateSavedRoutePayload = {
      ...payload,
      ...(payload.distanceMeters != null && !Number.isNaN(payload.distanceMeters)
        ? { distanceMeters: Math.round(payload.distanceMeters) }
        : {}),
      ...(payload.durationSeconds != null && !Number.isNaN(payload.durationSeconds)
        ? { durationSeconds: Math.round(payload.durationSeconds) }
        : {}),
    }

    const raw = await apiClient.post<unknown, SavedRouteItem | { data: SavedRouteItem }>(
      API_ENDPOINTS.NAVIGATION.SAVED_ROUTES,
      sanitized
    )
    const created =
      raw && typeof raw === 'object' && 'data' in raw && raw.data
        ? raw.data
        : (raw as SavedRouteItem)
    return {
      ...created,
      title: created.title || created.name || payload.title,
    }
  },

  /** Delete a saved route by ID. */
  deleteSavedRoute: async (id: string): Promise<void> => {
    await apiClient.delete(API_ENDPOINTS.NAVIGATION.SAVED_ROUTE_DETAIL(id))
  },
}
