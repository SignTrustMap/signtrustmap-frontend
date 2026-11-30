import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Fonts, Spacing } from '@/constants/theme';
import { useSession } from '@/context/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useGetMyReviewerStats, useGetReviewQueue } from '@/feature/review/hooks/use-review';
import { useGetRevalidationEvidenceQueue } from '@/feature/revalidation/hooks/use-revalidation';
import {
  useAvailableBountyQuests,
  useBountyBoardCoords,
  useMyBountyClaims,
} from '@/feature/work/hooks/use-bounty-board';
import { isActiveQuestClaim } from '@/feature/work/utils/quest-display';
import {
  getFallbackMissionsForRole,
  isTaskForRole,
  useGetMyTaskCompletions,
} from '@/feature/work/hooks/use-daily-tasks';
import type { ReviewerStatsResponse } from '@/types/reviewsType';
import { WorkActionBadge } from './work-action-badge';
import { ActiveQuestBanner } from './active-quest-banner';

export interface ReviewerWorkProps {
  availableQuestsCount?: number;
  reviewQueueTotal?: number;
  revalEvidenceCount?: number;
  reviewerStats?: ReviewerStatsResponse | null;
  incompleteMissionsCount?: number;
}

export function ReviewerWork({
  availableQuestsCount: propAvailableQuestsCount,
  reviewQueueTotal: propReviewQueueTotal,
  revalEvidenceCount: propRevalEvidenceCount,
  reviewerStats: propReviewerStats,
  incompleteMissionsCount: propMissionsCount,
}: ReviewerWorkProps = {}) {
  const router = useRouter();
  const theme = useTheme();
  const { session } = useSession();

  const isReviewer = Boolean(session?.account?.roles?.includes('reviewer'));

  // Reviewer queries live directly within the Reviewer component
  const { data: reviewerStatsData } = useGetMyReviewerStats(isReviewer);
  const { data: reviewQueueData } = useGetReviewQueue({ page: '1', pageSize: '20' }, isReviewer);
  const { data: revalEvidenceQueueData } = useGetRevalidationEvidenceQueue(
    { page: 1, pageSize: 1 },
    isReviewer,
  );
  const shouldLoadAvailableCount = isReviewer && propAvailableQuestsCount === undefined;
  const coordsQuery = useBountyBoardCoords?.(shouldLoadAvailableCount);
  const isCoordsReady = !shouldLoadAvailableCount || !coordsQuery || coordsQuery.isFetched;
  const availableQuestsParams = useMemo(
    () => ({
      ...(coordsQuery?.data
        ? { latitude: coordsQuery.data.latitude, longitude: coordsQuery.data.longitude }
        : {}),
      radiusKm: 15,
    }),
    [coordsQuery?.data],
  );
  const availableQuestsResult = useAvailableBountyQuests?.(
    availableQuestsParams,
    shouldLoadAvailableCount && isCoordsReady,
  );
  const myClaimsResult = useMyBountyClaims?.({ status: 'CLAIMED' }, isReviewer);
  const activeClaims = useMemo(
    () => (Array.isArray(myClaimsResult?.data) ? myClaimsResult.data.filter((c) => isActiveQuestClaim(c)) : []),
    [myClaimsResult?.data],
  );
  const activeCandidateClaims = useMemo(
    () => activeClaims.filter((c) => c.targetType === 'CANDIDATE_VALIDATION'),
    [activeClaims],
  );
  const activeRevalClaims = useMemo(
    () => activeClaims.filter((c) => c.targetType === 'REVALIDATION_TASK'),
    [activeClaims],
  );

  const reviewerStats = propReviewerStats ?? reviewerStatsData;
  const availableQuestsCount =
    propAvailableQuestsCount ??
    (Array.isArray(availableQuestsResult?.data) ? availableQuestsResult.data.length : 0);
  const reviewQueueTotal =
    propReviewQueueTotal ?? Math.max(reviewQueueData?.total ?? 0, activeCandidateClaims.length);
  const revalEvidenceCount =
    propRevalEvidenceCount ?? Math.max(revalEvidenceQueueData?.total ?? 0, activeRevalClaims.length);

  const handleOpenCandidateReview = () => {
    if (reviewQueueTotal <= 0 && activeCandidateClaims.length === 0) {
      router.push({
        pathname: '/work/bounty-board',
        params: { targetType: 'CANDIDATE_VALIDATION' },
      });
      return;
    }
    if (activeCandidateClaims.length === 1) {
      const claim = activeCandidateClaims[0];
      router.push({
        pathname: '/work/submission-review',
        params: {
          candidateId: claim.targetId,
          questClaimId: claim.id,
        },
      });
      return;
    }
    router.push('/work/submission-review');
  };

  const handleOpenRevalidationReview = () => {
    if (revalEvidenceCount <= 0 && activeRevalClaims.length === 0) {
      router.push({
        pathname: '/work/bounty-board',
        params: { targetType: 'REVALIDATION_TASK' },
      });
      return;
    }
    if (activeRevalClaims.length === 1) {
      const claim = activeRevalClaims[0];
      router.push({
        pathname: '/work/revalidation-review',
        params: {
          taskId: claim.targetId,
          questClaimId: claim.id,
        },
      });
      return;
    }
    router.push('/work/revalidation-review');
  };

  const { data: completionsData } = useGetMyTaskCompletions(
    undefined,
    isReviewer && propMissionsCount === undefined,
  );

  const incompleteMissionsCount = useMemo(() => {
    if (propMissionsCount !== undefined) return propMissionsCount;
    const rawList = Array.isArray(completionsData) ? completionsData : [];
    const matched = rawList.filter((item) => isTaskForRole(item.dailyTask, 'reviewer'));
    const items = matched.length > 0 ? matched : getFallbackMissionsForRole('reviewer');
    return items.filter((item) => !item.isCompleted && !item.claimed).length;
  }, [completionsData, propMissionsCount]);

  return (
    <View style={styles.container}>
      <ActiveQuestBanner />

      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Tính năng</Text>
        </View>
        <View style={styles.gridRow}>
          {/* Standout Action: Bounty Board */}
          <WorkActionBadge
            accessibilityLabel="Nhận nhiệm vụ thẩm định tại chỗ"
            accentColor={theme.primary}
            count={availableQuestsCount}
            icon="compass-outline"
            label="Nhiệm vụ thẩm định"
            onPress={() => router.push('/work/bounty-board')}
            testID="reviewer-work-bounty-badge"
          />

          {/* Standout Action for Reviewer: Pending Reviews */}
          <WorkActionBadge
            accessibilityLabel="Thẩm định các hồ sơ chờ xử lý"
            accentColor={theme.primary}
            badgeLabel={reviewQueueTotal > 0 ? `${reviewQueueTotal} MỚI` : undefined}
            count={reviewQueueTotal}
            icon="shield-check"
            label="Duyệt khảo sát"
            onPress={handleOpenCandidateReview}
          />

          {/* Action Badge: Pending Revalidation Evidence */}
          <WorkActionBadge
            accentColor={theme.primary}
            count={revalEvidenceCount}
            icon="clipboard-check-outline"
            label="Duyệt tái thẩm định"
            onPress={handleOpenRevalidationReview}
          />

          {/* Action Badge: Review History & Edit Votes */}
          <WorkActionBadge
            accessibilityLabel="Lịch sử thẩm định và sửa vote trong vòng 24 giờ"
            accentColor={theme.primary}
            icon="clipboard-edit-outline"
            label="Lịch sử thẩm định"
            onPress={() => router.push('/work/reviewer-history')}
            testID="reviewer-work-history-badge"
          />
        </View>
      </View>

      {/* Section 2: Nhiệm vụ và tiện ích */}
      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Nhiệm vụ và tiện ích</Text>
        </View>
        <View style={styles.gridRow}>
          {/* Missions */}
          <WorkActionBadge
            accentColor={theme.primary}
            count={incompleteMissionsCount > 0 ? incompleteMissionsCount : undefined}
            icon="trophy-outline"
            label="Nhiệm vụ"
            onPress={() =>
              router.push({
                pathname: '/work/missions',
                params: { role: 'reviewer' },
              })
            }
          />

          {/* Sign Catalog */}
          <WorkActionBadge
            accentColor={theme.primary}
            icon="database-search-outline"
            label="Tra cứu biển báo giao thông"
            onPress={() =>
              router.push({
                pathname: '/work/sign-catalog',
                params: { role: 'reviewer' },
              })
            }
          />

          {/* Reviewer Stats */}
          <WorkActionBadge
            accentColor={theme.primary}
            count={reviewerStats?.totalReviews}
            icon="chart-timeline-variant-shimmer"
            label="Thống kê của bạn"
            onPress={() => router.push('/work/reviewer-stats')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  sectionContainer: {
    gap: Spacing.two,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.two,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontWeight: '700',
    fontSize: 18,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.two,
  },
});
