import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Fonts, Rounded, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CandidateCheckInResponse, ReviewerQuestClaim } from '@/types/bountyBoardType';

export interface ReviewGpsCheckInBarProps {
  checkIn: CandidateCheckInResponse | null;
  loading: boolean;
  claim?: ReviewerQuestClaim | null;
  onRefreshLocation: () => void;
  onNavigateToSign?: () => void;
}

export function formatClaimCountdown(
  expiresAtStr?: string,
  now: number = Date.now(),
): { text: string; isExpired: boolean } {
  if (!expiresAtStr) return { text: '', isExpired: false };
  const diff = new Date(expiresAtStr).getTime() - now;
  if (diff <= 0) return { text: 'Đã hết giờ', isExpired: true };

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    text: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    isExpired: false,
  };
}

/**
 * Tracks a live 1-second countdown string for a claimed quest expiration timestamp.
 */
export function useClaimCountdown(expiresAt?: string): { text: string; isExpired: boolean } {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  return useMemo(() => formatClaimCountdown(expiresAt, now), [expiresAt, now]);
}

export function ReviewGpsCheckInBar({
  checkIn,
  loading,
  claim,
  onRefreshLocation,
  onNavigateToSign,
}: ReviewGpsCheckInBarProps) {
  const theme = useTheme();
  const countdown = useClaimCountdown(claim?.expiresAt);

  if (loading && !checkIn) {
    return (
      <View
        style={[
          styles.container,
          styles.compactRow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.leftInline}>
          <ActivityIndicator color={theme.primary} size="small" />
          <Text numberOfLines={1} style={[styles.loadingText, { color: theme.placeholder }]}>
            Đang kiểm tra vị trí...
          </Text>
        </View>
      </View>
    );
  }

  // Claim expired state
  if (countdown.isExpired || claim?.status === 'EXPIRED') {
    return (
      <View style={[styles.container, styles.expiredContainer]}>
        <View style={styles.topRow}>
          <View style={styles.leftInline}>
            <MaterialCommunityIcons color="#DC2626" name="alert-circle" size={16} />
            <Text style={styles.expiredTitle}>Nhiệm vụ đã hết hạn</Text>
          </View>
        </View>
        <Text style={styles.expiredSubtitle}>
          {claim?.penaltyNotes?.trim() ||
            'Bị trừ điểm uy tín do không hoàn thành đúng thời gian quy định.'}
        </Text>
      </View>
    );
  }

  const isEligible = checkIn?.eligible ?? true;
  const distance = checkIn?.distanceMeters;
  const remaining = checkIn?.remainingDistanceMeters;
  const maxRadius = Math.round(checkIn?.maxGeofenceRadius ?? 50);

  if (isEligible) {
    return (
      <View style={[styles.container, styles.compactRow, styles.successContainer]}>
        <View style={styles.leftInline}>
          <MaterialCommunityIcons color="#059669" name="check-circle" size={16} />
          <Text numberOfLines={1} style={styles.successTitle}>
            {distance != null ? `Vị trí hợp lệ · ${Math.round(distance)}m` : 'Vị trí hợp lệ'}
          </Text>
        </View>

        <View style={styles.rightInline}>
          {claim && countdown.text ? (
            <View style={styles.timerChip}>
              <MaterialCommunityIcons color="#047857" name="clock-outline" size={12} />
              <Text style={styles.timerChipText}>{countdown.text}</Text>
            </View>
          ) : null}
          <Pressable
            accessibilityLabel="Lấy lại vị trí"
            hitSlop={8}
            onPress={onRefreshLocation}
            style={styles.refreshBtn}
          >
            <MaterialCommunityIcons color="#047857" name="refresh" size={16} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, styles.warningContainer]}>
      <View style={styles.topRow}>
        <View style={styles.leftInline}>
          <MaterialCommunityIcons color="#D97706" name="map-marker-alert" size={16} />
          <Text numberOfLines={1} style={styles.warningTitle}>
            Chưa đủ điều kiện vị trí
          </Text>
        </View>

        <View style={styles.rightInline}>
          {onNavigateToSign ? (
            <Pressable
              accessibilityLabel="Chỉ đường tới biển báo"
              onPress={onNavigateToSign}
              style={styles.actionBtn}
            >
              <Text style={styles.actionBtnText}>Chỉ đường</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel="Lấy lại vị trí"
            hitSlop={8}
            onPress={onRefreshLocation}
            style={styles.refreshBtn}
          >
            <MaterialCommunityIcons color="#B45309" name="refresh" size={16} />
          </Pressable>
        </View>
      </View>

      <View style={styles.warningBottomRow}>
        <Text style={styles.warningSubtitle}>
          {distance != null && remaining != null
            ? `Cách biển ${Math.round(distance)}m · Cần lại gần thêm ${Math.round(remaining)}m`
            : `Di chuyển vào phạm vi ${maxRadius}m để đánh giá`}
        </Text>
        {claim && countdown.text ? (
          <View style={styles.warningTimerInline}>
            <MaterialCommunityIcons color="#B45309" name="clock-outline" size={11} />
            <Text style={styles.warningTimerText}>{countdown.text}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '88%',
    maxWidth: 324,
    alignSelf: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
    marginBottom: 4,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    paddingVertical: 7,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  rightInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  successContainer: {
    backgroundColor: 'rgba(16, 185, 129, 0.09)',
    borderColor: 'rgba(16, 185, 129, 0.28)',
  },
  warningContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.09)',
    borderColor: 'rgba(245, 158, 11, 0.30)',
  },
  expiredContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.09)',
    borderColor: 'rgba(239, 68, 68, 0.28)',
  },
  loadingText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '500',
  },
  successTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Rounded.round,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  timerChipText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
  },
  warningTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  warningBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingLeft: 22,
  },
  warningSubtitle: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 11,
    color: '#B45309',
    lineHeight: 15,
  },
  warningTimerInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  warningTimerText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    color: '#B45309',
  },
  expiredTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  expiredSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    color: '#B91C1C',
    lineHeight: 15,
    paddingLeft: 22,
  },
  actionBtn: {
    backgroundColor: '#007B8B',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Rounded.sm,
  },
  actionBtnText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  refreshBtn: {
    padding: 2,
    borderRadius: Rounded.sm,
  },
});
