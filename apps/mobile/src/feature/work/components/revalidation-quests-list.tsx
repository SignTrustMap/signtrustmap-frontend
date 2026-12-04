import { useCallback, useEffect, useMemo } from 'react';

import { useInfiniteRevalidationTasks } from '@/feature/revalidation/hooks/use-revalidation';
import { BountyQuestListView } from '@/feature/work/components/bounty-quest-list-view';
import {
  revalidationTaskToBountyQuest,
  sortQuestsByNearest,
  type BountyCoords,
} from '@/feature/work/utils/bounty-quest-helpers';
import type { BountyQuestItem } from '@/types/bountyBoardType';

export interface RevalidationQuestsListProps {
  coords: BountyCoords;
  sortByNearest: boolean;
  refreshSignal: number;
  claimingTargetId?: string | null;
  onClaim: (quest: BountyQuestItem) => void;
  onRefreshLocation: () => void;
}

/**
 * Available revalidation tasks list backed directly by paginated GET /revalidation/tasks.
 * Displays all OPEN tasks (no radius cutoff) using the unified BountyQuestCard UI.
 */
export function RevalidationQuestsList({
  coords,
  sortByNearest,
  refreshSignal,
  claimingTargetId,
  onClaim,
  onRefreshLocation,
}: RevalidationQuestsListProps) {
  const queryParams = useMemo(() => {
    const hasCoords = coords.latitude != null && coords.longitude != null;
    if (sortByNearest && hasCoords) {
      return {
        pageSize: 20,
        status: 'OPEN',
        sort: 'distance' as const,
        lat: coords.latitude,
        lon: coords.longitude,
      };
    }
    return {
      pageSize: 20,
      status: 'OPEN',
    };
  }, [coords.latitude, coords.longitude, sortByNearest]);

  const {
    data,
    isLoading,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteRevalidationTasks(queryParams, true);

  useEffect(() => {
    if (refreshSignal > 0) {
      void refetch();
    }
  }, [refreshSignal, refetch]);

  const quests = useMemo(() => {
    const seenIds = new Set<string>();
    const mapped: BountyQuestItem[] = [];

    for (const page of data?.pages ?? []) {
      for (const rawTask of page.items ?? []) {
        if (!rawTask?.id || seenIds.has(rawTask.id)) continue;
        seenIds.add(rawTask.id);
        mapped.push(revalidationTaskToBountyQuest(rawTask, coords));
      }
    }

    return sortByNearest ? sortQuestsByNearest(mapped, coords) : mapped;
  }, [data?.pages, coords, sortByNearest]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <BountyQuestListView
      claimingTargetId={claimingTargetId}
      emptySubtitle="Hiện chưa có biển báo nào cần kiểm tra lại. Vui lòng kéo xuống để tải lại danh sách."
      emptyTitle="Không có biển báo cần kiểm tra lại"
      isFetchingNextPage={isFetchingNextPage}
      isLoading={isLoading && !data}
      isRefetching={isRefetching}
      loadingMessage="Đang tải danh sách biển cần kiểm tra lại..."
      onClaim={onClaim}
      onEndReached={handleEndReached}
      onRefresh={() => {
        onRefreshLocation();
        void refetch();
      }}
      quests={quests}
    />
  );
}
