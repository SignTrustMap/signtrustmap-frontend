import { API_PATHS } from '@/api/api';
import { apiRequest } from '@/api/api-client';

export type RoadAxisOption = {
  roadName: string | null;
  highway: string | null;
  bearingDegrees: number;
  oppositeBearingDegrees: number;
  distanceMeters: number;
};

export type ResolvedLocation = {
  latitude: number;
  longitude: number;
  roadName: string | null;
  roadBearingDegrees?: number | null;
  roadAxisBearings?: [number, number] | null;
  nearbyRoadAxes?: RoadAxisOption[];
  communeCode?: string;
  communeName?: string;
  communeType?: string;
  provinceCode?: string;
  provinceName?: string;
  provinceType?: string;
  displayAddress: string;
  boundaryVersion?: string;
  source?: 'INTERNAL_SPATIAL' | 'FALLBACK_GEOCODER' | 'NOMINATIM_CLIENT';
};

/**
 * Fallback to direct OpenStreetMap Nominatim reverse geocode if backend
 * is unable to resolve administrative boundary or network drops.
 */
async function reverseGeocodeViaNominatim(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<ResolvedLocation | null> {
  try {
    const data = await apiRequest<any>(
      `${API_PATHS.SPATIAL_RESOLVE}?lat=${latitude}&lon=${longitude}`,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'SignTrustMap-Mobile/1.0 (contact@signmap.site)',
          'Accept-Language': 'vi,en',
        },
        signal,
      },
    );
    if (!data) return null;
    const addr = data.address || {};
    const roadName = data.roadName ?? (addr.road || addr.street || addr.neighbourhood || addr.suburb || null);
    const displayAddress = data.displayAddress || data.display_name || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    return {
      latitude: data.latitude ?? latitude,
      longitude: data.longitude ?? longitude,
      roadName,
      displayAddress,
      communeCode: data.communeCode,
      communeName: data.communeName,
      communeType: data.communeType,
      provinceCode: data.provinceCode,
      provinceName: data.provinceName,
      provinceType: data.provinceType,
      boundaryVersion: data.boundaryVersion,
      source: data.source || 'FALLBACK_GEOCODER',
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    console.warn('[Spatial] Nominatim reverse geocode fallback error:', err);
    return null;
  }
}

/**
 * Resolves GPS coordinates to 2-tier administrative address & road name using
 * the backend /spatial/resolve endpoint (with fallback if undefined).
 */
export async function resolveLocation(
  latitude: number,
  longitude: number,
  accessToken?: string,
  signal?: AbortSignal,
): Promise<ResolvedLocation | null> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  try {
    const result = await apiRequest<ResolvedLocation>(
      `${API_PATHS.SPATIAL_RESOLVE}?lat=${latitude}&lon=${longitude}`,
      { method: 'GET', signal },
      accessToken,
    );

    // If backend returns meaningful road or address, return it immediately
    const hasSpecificAddress =
      result?.displayAddress &&
      result.displayAddress !== 'Không xác định, Việt Nam' &&
      result.displayAddress !== 'Việt Nam';

    if (hasSpecificAddress) {
      return result;
    }

    // If backend spatial db didn't have polygons, attempt Nominatim client fallback
    const fallback = await reverseGeocodeViaNominatim(latitude, longitude, signal);
    if (fallback?.displayAddress) {
      return {
        ...fallback,
        ...(result ?? {}),
        roadName: result?.roadName || fallback.roadName,
        roadBearingDegrees: result?.roadBearingDegrees ?? fallback.roadBearingDegrees ?? null,
        roadAxisBearings: result?.roadAxisBearings ?? fallback.roadAxisBearings ?? null,
        nearbyRoadAxes: result?.nearbyRoadAxes ?? fallback.nearbyRoadAxes,
        displayAddress: fallback.displayAddress,
        source: fallback.source,
      };
    }

    return result;
  } catch (err) {
    if (signal?.aborted) throw err;
    console.warn('[Spatial] Backend spatial resolve failed, trying client fallback:', err);
    return reverseGeocodeViaNominatim(latitude, longitude, signal);
  }
}

/**
 * Formats a human-readable, concise title from a ResolvedLocation.
 * Prioritizes roadName, then the most specific leading part of displayAddress,
 * then commune + province.
 */
export function formatResolvedLocationTitle(
  resolved: ResolvedLocation | null | undefined,
): string | null {
  if (!resolved) return null;
  if (resolved.roadName && resolved.roadName.trim()) {
    return resolved.roadName.trim();
  }
  if (resolved.displayAddress && resolved.displayAddress.trim()) {
    const raw = resolved.displayAddress.trim();
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    const candidate = parts[0];
    if (
      candidate &&
      candidate !== 'Không xác định' &&
      candidate !== 'Việt Nam' &&
      !/^\d+(\.\d+)?$/.test(candidate)
    ) {
      return candidate;
    }
    if (raw !== 'Không xác định, Việt Nam' && raw !== 'Việt Nam') {
      return raw;
    }
  }
  if (resolved.communeName && resolved.communeName.trim()) {
    return resolved.provinceName && resolved.provinceName.trim()
      ? `${resolved.communeName.trim()}, ${resolved.provinceName.trim()}`
      : resolved.communeName.trim();
  }
  return null;
}
