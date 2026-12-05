/**
 * @file reverseGeocode.ts
 * @description Provides fast reverse geocoding with caching for survey locations
 * via the self-hosted backend geocoding endpoint.
 */

import { apiClient } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'

export interface ResolvedLocation {
  roadName: string | null
  displayAddress: string
}

interface BackendReverseGeocodeResponse {
  displayName?: string | null
  address?: Record<string, string>
}

const geocodeCache = new Map<string, ResolvedLocation>()

export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<ResolvedLocation> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return {
      roadName: null,
      displayAddress: 'Chưa có toạ độ hợp lệ',
    }
  }

  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey)!
  }

  try {
    const data = await apiClient.get<any, BackendReverseGeocodeResponse | null>(
      API_ENDPOINTS.NAVIGATION.GEOCODING_REVERSE,
      {
        params: { lat, lon: lng },
        signal,
      }
    )

    if (data && typeof data === 'object') {
      const addr = data.address || {}
      const roadName =
        addr.road || addr.street || addr.neighbourhood || addr.suburb || addr.quarter || null
      const displayAddress =
        data.displayName || `${lat.toFixed(6)}, ${lng.toFixed(6)}`

      const resolved: ResolvedLocation = { roadName, displayAddress }
      geocodeCache.set(cacheKey, resolved)
      return resolved
    }
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
      throw err
    }
    console.warn('[reverseGeocode] Failed to reverse geocode:', err)
  }

  const fallback: ResolvedLocation = {
    roadName: null,
    displayAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
  }
  geocodeCache.set(cacheKey, fallback)
  return fallback
}
