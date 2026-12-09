import { http } from '@/api/client'

export interface RoadAxisOption {
  roadName: string | null
  highway: string | null
  bearingDegrees: number
  oppositeBearingDegrees: number
  distanceMeters: number
}

export interface ResolvedLocation {
  roadName: string | null
  displayAddress: string
  roadBearingDegrees?: number | null
  roadAxisBearings?: [number, number] | null
  nearbyRoadAxes?: RoadAxisOption[]
}

export async function reverseGeocodeCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Promise<ResolvedLocation> {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      roadName: null,
      displayAddress: '',
    }
  }

  try {
    const res = await http.get<ResolvedLocation>(
      `/api/v1/spatial/resolve?lat=${lat}&lon=${lng}`,
    )
    if (res && typeof res === 'object') {
      return {
        roadName: res.roadName ?? null,
        displayAddress: res.displayAddress || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        roadBearingDegrees: res.roadBearingDegrees ?? null,
        roadAxisBearings: res.roadAxisBearings ?? null,
        nearbyRoadAxes: Array.isArray(res.nearbyRoadAxes) ? res.nearbyRoadAxes : [],
      }
    }
  } catch {
    // Fallback to formatted coordinates if spatial resolve is unavailable
  }

  return {
    roadName: null,
    displayAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
  }
}
