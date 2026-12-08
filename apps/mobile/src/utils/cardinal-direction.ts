import type { RoadAxisOption, ResolvedLocation } from '@/api/spatial/spatial';
import {
  CARDINAL_DIRECTIONS,
  type CardinalDirection,
} from '@/types/surveySubmissionType';

const CARDINAL_TO_DEGREES: Record<CardinalDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

const CARDINAL_LABELS_VI: Record<CardinalDirection, string> = {
  N: 'Bắc',
  NE: 'Đông Bắc',
  E: 'Đông',
  SE: 'Đông Nam',
  S: 'Nam',
  SW: 'Tây Nam',
  W: 'Tây',
  NW: 'Tây Bắc',
};

/**
 * Normalizes an incoming cardinal direction string to one of the 8 canonical codes.
 */
export function normalizeCardinalDirection(value: unknown): CardinalDirection | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return (CARDINAL_DIRECTIONS as readonly string[]).includes(upper)
    ? (upper as CardinalDirection)
    : null;
}

/**
 * Maps a compass bearing in degrees to the nearest of the 8 canonical cardinal directions.
 */
export function degreesToCardinalDirection(
  degrees: number | null | undefined,
): CardinalDirection | undefined {
  if (degrees == null || !Number.isFinite(degrees)) return undefined;
  const normalized = ((degrees % 360) + 360) % 360;
  const sector = Math.round(normalized / 45) % 8;
  return CARDINAL_DIRECTIONS[sector];
}

/**
 * Converts one of the 8 canonical cardinal directions to its center compass bearing in degrees.
 */
export function cardinalDirectionToDegrees(value: unknown): number | undefined {
  const normalized = normalizeCardinalDirection(value);
  return normalized ? CARDINAL_TO_DEGREES[normalized] : undefined;
}

/**
 * Returns the Vietnamese display label for a compass bearing in degrees.
 */
export function getCardinalDirectionLabel(deg?: number | null): string {
  const cardinal = degreesToCardinalDirection(deg);
  return cardinal ? CARDINAL_LABELS_VI[cardinal] : 'Chưa chọn';
}

/**
 * Resolves a sign's effective traffic heading in degrees from numeric trafficDirection
 * or fallback cardinalDirection.
 */
export function resolveSignHeadingDegrees(
  trafficDirection?: number | null,
  cardinalDirection?: unknown,
): number | undefined {
  if (trafficDirection != null && Number.isFinite(trafficDirection)) {
    return ((trafficDirection % 360) + 360) % 360;
  }
  return cardinalDirectionToDegrees(cardinalDirection);
}

/**
 * Normalizes a compass bearing in degrees to an integer in [0, 359].
 */
export function normalizeBearingDegrees(deg: number | null | undefined): number | undefined {
  if (deg == null || !Number.isFinite(deg)) return undefined;
  return Math.round(((deg % 360) + 360) % 360) % 360;
}

const LEGACY_DIRECTION_TAG_REGEX = /\[(?:TrafficDirection|Heading|Bearing):\s*([-\d.]+)°?\]/i;

/**
 * Extracts a compass bearing in degrees from a legacy note direction tag, if present.
 */
export function extractDirectionFromNote(baseNote?: string | null): number | undefined {
  if (!baseNote) return undefined;
  const match = baseNote.match(LEGACY_DIRECTION_TAG_REGEX);
  if (!match) return undefined;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.round(((parsed % 360) + 360) % 360);
}

/**
 * Returns the shortest angular separation between two compass bearings in [0, 180].
 */
export function smallestAngleDiffDegrees(a: number, b: number): number {
  const normA = normalizeBearingDegrees(a);
  const normB = normalizeBearingDegrees(b);
  if (normA === undefined || normB === undefined) return 180;
  const diff = Math.abs(normA - normB);
  return Math.min(diff, 360 - diff);
}

/**
 * Rotates a compass bearing by 180 degrees (opposite direction along the same road).
 */
export function flipBearing180(deg: number): number {
  const norm = normalizeBearingDegrees(deg) ?? 0;
  return (norm + 180) % 360;
}

/**
 * Extracts normalized road axis options (each with two opposite bearings)
 * from a backend /spatial/resolve response.
 */
export function getRoadAxisOptions(
  location?: Pick<
    ResolvedLocation,
    'roadName' | 'roadBearingDegrees' | 'roadAxisBearings' | 'nearbyRoadAxes'
  > | null,
): RoadAxisOption[] {
  if (!location) return [];

  if (Array.isArray(location.nearbyRoadAxes) && location.nearbyRoadAxes.length > 0) {
    const normalizedAxes: RoadAxisOption[] = [];
    for (const axis of location.nearbyRoadAxes) {
      const bearing = normalizeBearingDegrees(axis?.bearingDegrees);
      const opposite = normalizeBearingDegrees(axis?.oppositeBearingDegrees);
      if (bearing === undefined) continue;
      normalizedAxes.push({
        roadName: axis.roadName ?? null,
        highway: axis.highway ?? null,
        bearingDegrees: bearing,
        oppositeBearingDegrees: opposite ?? flipBearing180(bearing),
        distanceMeters:
          typeof axis.distanceMeters === 'number' && Number.isFinite(axis.distanceMeters)
            ? axis.distanceMeters
            : 0,
      });
      if (normalizedAxes.length >= 2) break;
    }
    if (normalizedAxes.length > 0) return normalizedAxes;
  }

  if (Array.isArray(location.roadAxisBearings) && location.roadAxisBearings.length === 2) {
    const first = normalizeBearingDegrees(location.roadAxisBearings[0]);
    const second = normalizeBearingDegrees(location.roadAxisBearings[1]);
    if (first !== undefined && second !== undefined) {
      return [
        {
          roadName: location.roadName ?? null,
          highway: null,
          bearingDegrees: first,
          oppositeBearingDegrees: second,
          distanceMeters: 0,
        },
      ];
    }
  }

  const primary = normalizeBearingDegrees(location.roadBearingDegrees);
  if (primary !== undefined) {
    return [
      {
        roadName: location.roadName ?? null,
        highway: null,
        bearingDegrees: primary,
        oppositeBearingDegrees: flipBearing180(primary),
        distanceMeters: 0,
      },
    ];
  }

  return [];
}

/**
 * Finds the road direction option closest to a raw EXIF/compass heading (used as a UI hint).
 */
export function findSuggestedRoadBearing(
  headingDeg: number | null | undefined,
  roadAxes: RoadAxisOption[],
  maxDiffDegrees = 60,
): number | undefined {
  const normHeading = normalizeBearingDegrees(headingDeg);
  if (normHeading === undefined || roadAxes.length === 0) return undefined;

  let bestBearing: number | undefined;
  let bestDiff = Infinity;

  for (const axis of roadAxes) {
    for (const candidate of [axis.bearingDegrees, axis.oppositeBearingDegrees]) {
      const diff = smallestAngleDiffDegrees(normHeading, candidate);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestBearing = candidate;
      }
    }
  }

  return bestDiff <= maxDiffDegrees ? bestBearing : undefined;
}
