import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/button';
import { Fonts, Rounded, Spacing } from '@/constants/theme';
import { NavigationMapView } from '@/feature/navigation/components/navigation-map-view';
import { useTheme } from '@/hooks/use-theme';
import type { MapCoordinate } from '@/types/navigationType';
import {
  degreesToCardinalDirection,
  extractDirectionFromNote,
  getCardinalDirectionLabel,
  normalizeBearingDegrees,
  normalizeCardinalDirection,
  resolveSignHeadingDegrees,
} from '@/utils/cardinal-direction';

export type ResolvedReviewSignDirection = {
  directionDegrees?: number;
  cardinalDirection: string | null;
};

/**
 * Resolves the sign direction chosen by the surveyor from candidate details,
 * active quest claim metadata, queued candidate payload, or legacy note tags.
 */
export function resolveReviewSignDirection(sources: {
  candidateDetails?: any;
  claim?: {
    trafficDirection?: number | null;
    cardinalDirection?: unknown;
  } | null;
  rawCandidate?: any;
}): ResolvedReviewSignDirection {
  const detailsLoc = sources.candidateDetails?.locationContext;
  const rawLoc = sources.rawCandidate?.locationContext;
  const detailsSub = sources.candidateDetails?.submission;
  const rawSub = sources.rawCandidate?.submission;

  const rawCardinal =
    normalizeCardinalDirection(detailsLoc?.cardinalDirection) ??
    normalizeCardinalDirection(sources.claim?.cardinalDirection) ??
    normalizeCardinalDirection(rawLoc?.cardinalDirection) ??
    normalizeCardinalDirection(rawSub?.cardinalDirection);

  const noteDirection = extractDirectionFromNote(detailsSub?.note ?? rawSub?.note);
  const rawNumeric =
    detailsLoc?.direction ?? sources.claim?.trafficDirection ?? rawLoc?.direction ?? noteDirection;

  const numericHeading =
    rawNumeric != null && Number.isFinite(Number(rawNumeric)) ? Number(rawNumeric) : undefined;

  const resolvedDegrees = resolveSignHeadingDegrees(numericHeading, rawCardinal);
  const normalizedDegrees = normalizeBearingDegrees(resolvedDegrees);
  const cardinalDirection =
    rawCardinal ??
    (normalizedDegrees !== undefined
      ? (degreesToCardinalDirection(normalizedDegrees) ?? null)
      : null);

  return {
    directionDegrees: normalizedDegrees,
    cardinalDirection,
  };
}

function isValidLatLng(lat?: number | null, lon?: number | null): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

type SignDirectionPreviewModalProps = {
  visible: boolean;
  onClose: () => void;
  latitude?: number | null;
  longitude?: number | null;
  directionDegrees?: number;
  cardinalDirection?: string | null;
  signTitle?: string;
  locationLabel?: string;
};

/**
 * Compact modal displaying a map centered on the sign location together with
 * the traffic/facing direction cone selected by the surveyor.
 */
export function SignDirectionPreviewModal({
  visible,
  onClose,
  latitude,
  longitude,
  directionDegrees,
  cardinalDirection,
  signTitle,
  locationLabel,
}: SignDirectionPreviewModalProps) {
  const theme = useTheme();

  if (!visible) return null;

  const hasCoords = isValidLatLng(latitude, longitude);
  const mapCoordinate: MapCoordinate | undefined = hasCoords
    ? [longitude as number, latitude as number]
    : undefined;
  const hasDirection = directionDegrees !== undefined && Number.isFinite(directionDegrees);
  const displayDegrees = hasDirection ? normalizeBearingDegrees(directionDegrees) : undefined;
  const directionLabel =
    displayDegrees !== undefined ? getCardinalDirectionLabel(displayDegrees) : null;
  const resolvedCardinal =
    normalizeCardinalDirection(cardinalDirection) ??
    (displayDegrees !== undefined ? (degreesToCardinalDirection(displayDegrees) ?? null) : null);

  const summaryText =
    displayDegrees !== undefined && directionLabel
      ? `${displayDegrees}° (${directionLabel}${resolvedCardinal ? ` · ${resolvedCardinal}` : ''})`
      : 'Chưa chọn hướng biển báo';

  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.overlay} testID="sign-direction-modal">
        <Pressable
          accessibilityLabel="Đóng bản đồ hướng biển báo"
          onPress={onClose}
          style={styles.backdrop}
        />
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconBadge, { backgroundColor: theme.backgroundSelected }]}>
                <MaterialCommunityIcons color={theme.primary} name="compass-outline" size={20} />
              </View>
              <View style={styles.headerCopy}>
                <Text style={[styles.title, { color: theme.text }]}>Hướng biển báo</Text>
                {signTitle ? (
                  <Text numberOfLines={1} style={[styles.subtitle, { color: theme.textSecondary }]}>
                    {signTitle}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable
              accessibilityLabel="Đóng modal hướng biển báo"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={styles.closeIconButton}
              testID="close-sign-direction-modal-icon"
            >
              <MaterialCommunityIcons color={theme.textSecondary} name="close" size={22} />
            </Pressable>
          </View>

          {/* Direction Summary Pill */}
          <View
            style={[
              styles.directionSummaryBox,
              {
                backgroundColor: displayDegrees !== undefined ? '#E0F2FE' : theme.backgroundElement,
                borderColor: displayDegrees !== undefined ? '#7DD3FC' : theme.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              color={displayDegrees !== undefined ? '#0284C7' : theme.placeholder}
              name={
                displayDegrees !== undefined ? 'navigation-variant-outline' : 'compass-off-outline'
              }
              size={18}
            />
            <Text
              style={[
                styles.directionSummaryText,
                { color: displayDegrees !== undefined ? '#0369A1' : theme.textSecondary },
              ]}
              testID="sign-direction-summary-text"
            >
              {summaryText}
            </Text>
          </View>

          {/* Mini Map with Direction Overlay */}
          <View
            style={[
              styles.mapWrapper,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            {mapCoordinate ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <NavigationMapView
                  focusCoordinate={mapCoordinate}
                  focusRequestId={1}
                  interactive={false}
                  isNavigatingFeature={false}
                  locationPin={mapCoordinate}
                  showCurrentLocation={false}
                  showFocusPin={displayDegrees === undefined}
                />

                <View pointerEvents="none" style={styles.directionOverlayCenter}>
                  {displayDegrees !== undefined ? (
                    <View
                      style={[
                        styles.directionConeContainer,
                        { transform: [{ rotate: `${displayDegrees}deg` }] },
                      ]}
                      testID="review-direction-arrow-cone"
                    >
                      <View style={styles.directionArrowHead} />
                      <View style={styles.directionBeam} />
                    </View>
                  ) : null}

                  <View style={styles.centerCompassHub}>
                    <MaterialCommunityIcons color="#FFFFFF" name="traffic-light" size={18} />
                  </View>
                </View>

                {displayDegrees !== undefined && directionLabel ? (
                  <View style={styles.floatingAngleBadge}>
                    <Text style={styles.floatingAngleText}>
                      {displayDegrees}° {directionLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.emptyMapState} testID="sign-direction-no-coords">
                <MaterialCommunityIcons
                  color={theme.placeholder}
                  name="map-marker-off-outline"
                  size={28}
                />
                <Text style={[styles.emptyMapText, { color: theme.placeholder }]}>
                  Chưa có tọa độ GPS để hiển thị bản đồ hướng biển báo.
                </Text>
              </View>
            )}
          </View>

          {locationLabel ? (
            <View style={styles.locationRow}>
              <MaterialCommunityIcons color={theme.primary} name="map-marker-outline" size={15} />
              <Text numberOfLines={2} style={[styles.locationText, { color: theme.textSecondary }]}>
                {locationLabel}
              </Text>
            </View>
          ) : null}

          <AppButton
            accessibilityLabel="Đóng"
            label="Đóng"
            onPress={onClose}
            style={styles.closeButton}
            testID="close-sign-direction-modal-button"
            variant="surface"
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: Rounded.xlg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  headerIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontFamily: Fonts.title,
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: 12,
    marginTop: 2,
  },
  closeIconButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  directionSummaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.two,
    paddingVertical: 8,
    borderRadius: Rounded.md,
    borderWidth: 1,
  },
  directionSummaryText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 13,
    fontWeight: '700',
  },
  mapWrapper: {
    height: 240,
    borderRadius: Rounded.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  directionOverlayCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  directionConeContainer: {
    position: 'absolute',
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  directionArrowHead: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#0284C7',
    marginBottom: -2,
  },
  directionBeam: {
    width: 6,
    height: 48,
    backgroundColor: '#0284C7',
    borderRadius: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  centerCompassHub: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0284C7',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  floatingAngleBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 20,
  },
  floatingAngleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.body,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyMapState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.one,
  },
  emptyMapText: {
    fontFamily: Fonts.body,
    fontSize: 13,
    textAlign: 'center',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  locationText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 16,
  },
  closeButton: {
    minHeight: 42,
    height: 42,
    paddingVertical: 0,
  },
});
