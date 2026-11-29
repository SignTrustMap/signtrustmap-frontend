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
