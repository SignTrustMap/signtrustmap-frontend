import { useCallback, useEffect, useMemo } from 'react';

import { isValidCoordinate } from '@/feature/navigation/utils/geo';
import {
  useGetRevalidationEvidenceQueue,
  useInfiniteRevalidationTasks,
} from '@/feature/revalidation/hooks/use-revalidation';
import { useAvailableBountyQuests } from '@/feature/work/hooks/use-bounty-board';
import { useResolvedQuestAddresses } from '@/feature/work/hooks/use-resolved-quest-addresses';
import { BountyQuestListView } from '@/feature/work/components/bounty-quest-list-view';
import {
  filterQuestsByLocation,
  revalidationEvidenceToBountyQuest,
  revalidationTaskToBountyQuest,
  type BountyCoords,
} from '@/feature/work/utils/bounty-quest-helpers';
import type { BountyQuestItem } from '@/types/bountyBoardType';

const REVALIDATION_RADIUS_METERS = 15_000;

export interface RevalidationQuestsListProps {
  coords: BountyCoords;
  isCoordsReady?: boolean;
  searchQuery?: string;
  refreshSignal: number;
  claimingTargetId?: string | null;
  isClaimLimitReached?: boolean;
  onClaim: (quest: BountyQuestItem) => void;
  onRefreshLocation: () => void;
}

function mergeQuestEntry(existing: BountyQuestItem | undefined, incoming: BountyQuestItem): BountyQuestItem {
  if (!existing) return incoming;
  return {
    ...incoming,
    ...existing,
    signCropUrl: existing.signCropUrl || incoming.signCropUrl,
    bestFrameUrl: existing.bestFrameUrl || incoming.bestFrameUrl,
    signCode: existing.signCode || incoming.signCode,
    signName: existing.signName || incoming.signName,
    roadName: existing.roadName || incoming.roadName,
    displayAddress: existing.displayAddress || incoming.displayAddress,
    nearestLocation: existing.nearestLocation || incoming.nearestLocation,
    distanceMeters: existing.distanceMeters ?? incoming.distanceMeters,
    timeLimitMinutes: existing.timeLimitMinutes ?? incoming.timeLimitMinutes,
    createdAt: existing.createdAt ?? incoming.createdAt ?? null,
    capturedAt: existing.capturedAt ?? incoming.capturedAt ?? null,
    isPromoted: existing.isPromoted || incoming.isPromoted,
    totalRewardCredits: Math.max(existing.totalRewardCredits, incoming.totalRewardCredits),
  };
}

/**
 * Available revalidation tasks list for reviewers.
 * Combines pending submitted evidence (/revalidation/evidence/queue),
 * nearby bounty quests (/reviews/bounty-board/available?targetType=REVALIDATION_TASK),
 * and nearby spatial tasks (/revalidation/tasks with sort=distance & radiusMeters=15000).
 */
export function RevalidationQuestsList({
  coords,
  isCoordsReady = true,
  searchQuery,
  refreshSignal,
  claimingTargetId,
  isClaimLimitReached = false,
  onClaim,
  onRefreshLocation,
}: RevalidationQuestsListProps) {
  const hasCoords =
    coords.latitude != null &&
    coords.longitude != null &&
    isValidCoordinate([coords.longitude, coords.latitude]);

  const queryParams = useMemo(() => {
    if (hasCoords) {
      return {
        pageSize: 20,
        sort: 'distance' as const,
        lat: coords.latitude,
        lon: coords.longitude,
        radiusMeters: REVALIDATION_RADIUS_METERS,
      };
    }
    return {
      pageSize: 20,
    };
  }, [coords.latitude, coords.longitude, hasCoords]);

  const {
    data,
    isLoading,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteRevalidationTasks(queryParams, true);

  const evidenceQueueQuery = useGetRevalidationEvidenceQueue?.({ page: 1, pageSize: 50 }, true);

  const availableRevalParams = useMemo(
    () => ({
      latitude: coords.latitude,
      longitude: coords.longitude,
      radiusKm: 15,
      targetType: 'REVALIDATION_TASK' as const,
    }),
    [coords.latitude, coords.longitude],
  );
  const availableRevalQuery = useAvailableBountyQuests?.(
    availableRevalParams,
    Boolean(isCoordsReady),
  );

  useEffect(() => {
    if (refreshSignal > 0) {
      void refetch();
      void evidenceQueueQuery?.refetch?.();
      void availableRevalQuery?.refetch?.();
    }
  }, [refreshSignal, refetch, evidenceQueueQuery, availableRevalQuery]);

  const baseQuests = useMemo(() => {
    const questMap = new Map<string, BountyQuestItem>();

    // 1. Prioritize newly submitted revalidation evidences awaiting review
    for (const evItem of evidenceQueueQuery?.data?.items ?? []) {
      if (!evItem?.taskId) continue;
      const mapped = revalidationEvidenceToBountyQuest(evItem, coords);
      questMap.set(evItem.taskId, mergeQuestEntry(questMap.get(evItem.taskId), mapped));
    }

    // 2. Merge nearby REVALIDATION_TASK quests from bounty-board/available
    for (const quest of availableRevalQuery?.data ?? []) {
      if (!quest?.targetId || quest.targetType !== 'REVALIDATION_TASK') continue;
      questMap.set(quest.targetId, mergeQuestEntry(questMap.get(quest.targetId), quest));
    }

    // 3. Merge nearby OPEN/EVALUATING tasks from /revalidation/tasks (exclude CLOSED/EXPIRED)
    for (const page of data?.pages ?? []) {
      for (const rawTask of page.items ?? []) {
        if (!rawTask?.id) continue;
        const statusUpper = String(rawTask.status ?? 'OPEN').toUpperCase();
        if (statusUpper.includes('CLOSE') || statusUpper.includes('EXPIR')) continue;
        const mapped = revalidationTaskToBountyQuest(rawTask, coords);
        questMap.set(rawTask.id, mergeQuestEntry(questMap.get(rawTask.id), mapped));
      }
    }

    const filteredByRadius = Array.from(questMap.values()).filter((quest) => {
      if (!hasCoords || quest.distanceMeters == null) return true;
      return quest.distanceMeters <= REVALIDATION_RADIUS_METERS;
    });

    const hasEvidencePhoto = (quest: BountyQuestItem) =>
      Boolean(quest.bestFrameUrl) ||
      String(quest.targetStatus ?? '').toUpperCase().includes('EVALUAT');

    return filteredByRadius.sort((a, b) => {
      const evDiff = Number(hasEvidencePhoto(b)) - Number(hasEvidencePhoto(a));
      if (evDiff !== 0) return evDiff;
      const distA =
        typeof a.distanceMeters === 'number' ? a.distanceMeters : Number.POSITIVE_INFINITY;
      const distB =
        typeof b.distanceMeters === 'number' ? b.distanceMeters : Number.POSITIVE_INFINITY;
      return distA - distB;
    });
  }, [
    evidenceQueueQuery?.data?.items,
    availableRevalQuery?.data,
    data?.pages,
    coords,
    hasCoords,
  ]);

  const resolvedQuests = useResolvedQuestAddresses(baseQuests);

  const quests = useMemo(
    () => filterQuestsByLocation(resolvedQuests, searchQuery),
    [resolvedQuests, searchQuery],
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const trimmedSearch = searchQuery?.trim() ?? '';
  const hasSearchQuery = trimmedSearch.length > 0;
  const hasAnyData = Boolean(
    data || evidenceQueueQuery?.data || availableRevalQuery?.data,
  );

  return (
    <BountyQuestListView
      claimingTargetId={claimingTargetId}
      isClaimLimitReached={isClaimLimitReached}
      emptySubtitle={
        hasSearchQuery
          ? `Không có biển cần kiểm tra lại nào khớp với "${trimmedSearch}". Hãy thử tên đường hoặc khu vực khác.`
          : 'Hiện chưa có biển báo nào cần kiểm tra lại trong phạm vi 15 km. Vui lòng kéo xuống để tải lại danh sách.'
      }
      emptyTitle={
        hasSearchQuery ? 'Không tìm thấy nhiệm vụ phù hợp' : 'Không có biển báo cần kiểm tra lại'
      }
      isFetchingNextPage={isFetchingNextPage}
      isLoading={Boolean(
        (isLoading || evidenceQueueQuery?.isLoading || availableRevalQuery?.isLoading) &&
          !hasAnyData,
      )}
      isRefetching={Boolean(
        isRefetching || evidenceQueueQuery?.isRefetching || availableRevalQuery?.isRefetching,
      )}
      loadingMessage="Đang tải danh sách biển cần kiểm tra lại..."
      onClaim={onClaim}
      onEndReached={handleEndReached}
      onRefresh={() => {
        onRefreshLocation();
        void refetch();
        void evidenceQueueQuery?.refetch?.();
        void availableRevalQuery?.refetch?.();
      }}
      quests={quests}
    />
  );
}
