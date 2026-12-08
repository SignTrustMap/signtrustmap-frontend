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
 * Resolves GPS coordinates to 2-tier administrative address & road name using
 * the backend /spatial/resolve endpoint.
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
    return await apiRequest<ResolvedLocation>(
      `${API_PATHS.SPATIAL_RESOLVE}?lat=${latitude}&lon=${longitude}`,
      { method: 'GET', signal },
      accessToken,
    );
  } catch (err) {
    if (signal?.aborted) throw err;
    console.warn('[Spatial] Backend spatial resolve failed:', err);
    return null;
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
