import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { RouteSign } from '@/api/navigation/navigation';
import type { MapCoordinate } from '@/types/navigationType';
import { speechService } from '@/services/speech';
import { resolveSignHeadingDegrees } from '@/utils/cardinal-direction';
import {
  calculateDistanceMeters,
  getRouteForwardBearing,
  getSmallestAngleDiffDegrees,
} from '../utils/geo';

export type SignProximityAlert = {
  sign: RouteSign;
  distanceMeters: number;
};

type UseSignProximityAlertOptions = {
  /** Distance threshold in meters to trigger proximity alert. Defaults to 50. */
  alertDistanceMeters?: number;
  /** Whether the user is actively navigating. */
  isNavigating: boolean;
  /** Traffic signs along the route or visible on the map. */
  signs?: RouteSign[];
  /** Current user coordinate [longitude, latitude]. */
  userCoordinate?: MapCoordinate;
  /** Current travel heading in degrees [0, 360) for directional sign filtering. */
  userHeading?: number;
  /** Active route geometry for fallback forward bearing when GPS heading is unavailable. */
  routeCoordinates?: MapCoordinate[];
  /** Maximum angular difference in degrees between travel heading and sign direction. Defaults to 60. */
  headingToleranceDegrees?: number;
  /** Optional language code for TTS (e.g., 'en-US', 'vi-VN'). */
  speechLanguage?: string;
  /** Whether TTS voice announcement is enabled. Defaults to true. */
  ttsEnabled?: boolean;
};

const EMPTY_ALERTS: SignProximityAlert[] = [];

export function useSignProximityAlert({
  alertDistanceMeters = 50,
  isNavigating,
  signs = [],
  userCoordinate,
  userHeading,
  routeCoordinates,
  headingToleranceDegrees = 60,
  speechLanguage,
  ttsEnabled = true,
}: UseSignProximityAlertOptions) {
  // Keep track of announced sign IDs so we don't repeatedly announce the same sign
  const announcedSignIdsRef = useRef<Set<string>>(new Set());

  // Derive all nearby directional alerts within range sorted closest-first
  const nearbyAlerts: SignProximityAlert[] = useMemo(() => {
    if (!isNavigating || !userCoordinate || signs.length === 0) {
      return EMPTY_ALERTS;
    }

    const effectiveHeading =
      userHeading != null && Number.isFinite(userHeading)
        ? ((userHeading % 360) + 360) % 360
        : routeCoordinates && routeCoordinates.length >= 2
          ? getRouteForwardBearing(userCoordinate, routeCoordinates)
          : undefined;

    const matches: Array<{ sign: RouteSign; rawDistance: number }> = [];

    for (const sign of signs) {
      const signHeading = resolveSignHeadingDegrees(sign.trafficDirection, sign.cardinalDirection);
      if (
        signHeading !== undefined &&
        effectiveHeading !== undefined &&
        getSmallestAngleDiffDegrees(effectiveHeading, signHeading) > headingToleranceDegrees
      ) {
        continue;
      }

      const distance = calculateDistanceMeters(userCoordinate, sign.coordinate);
      if (distance <= alertDistanceMeters) {
        matches.push({ sign, rawDistance: distance });
      }
    }

    if (matches.length === 0) {
      return EMPTY_ALERTS;
    }

    matches.sort((a, b) => a.rawDistance - b.rawDistance);
    return matches.map(({ sign, rawDistance }) => ({
      sign,
      distanceMeters: Math.round(rawDistance),
    }));
  }, [
    alertDistanceMeters,
    headingToleranceDegrees,
    isNavigating,
    routeCoordinates,
    signs,
    userCoordinate,
    userHeading,
  ]);

  const activeAlert: SignProximityAlert | null = nearbyAlerts[0] ?? null;

  // Pre-warm native TTS engine as soon as navigation starts so alerts trigger without cold-start delay
  useEffect(() => {
    if (isNavigating && ttsEnabled) {
      void speechService.warmup?.();
    }
  }, [isNavigating, ttsEnabled]);

  // Synchronize TTS playback with popup mount commit frame and queue nearby unannounced signs sequentially
  useLayoutEffect(() => {
    if (!isNavigating) {
      announcedSignIdsRef.current.clear();
      speechService.stop();
      return;
    }

    if (!ttsEnabled) {
      speechService.stop();
      return;
    }

    if (nearbyAlerts.length > 0) {
      const batchSpokenTexts = new Set<string>();
      for (const { sign } of nearbyAlerts) {
        if (announcedSignIdsRef.current.has(sign.id)) {
          continue;
        }
        announcedSignIdsRef.current.add(sign.id);

        const signName = sign.name || sign.signCode || 'Biển báo giao thông';
        const spokenText = `Phía trước có ${signName}`;
        const normalizedText = spokenText.trim().toLowerCase();
        if (batchSpokenTexts.has(normalizedText)) {
          continue;
        }
        batchSpokenTexts.add(normalizedText);

        speechService.speak(spokenText, {
          language: speechLanguage ?? 'vi-VN',
        });
      }
    }
  }, [isNavigating, nearbyAlerts, speechLanguage, ttsEnabled]);

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, []);

  return {
    activeAlert,
    clearAnnouncedSigns: () => announcedSignIdsRef.current.clear(),
  };
}
