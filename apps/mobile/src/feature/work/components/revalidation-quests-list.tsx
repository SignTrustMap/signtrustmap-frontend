import { useCallback, useEffect, useMemo } from 'react';

import { useInfiniteRevalidationTasks } from '@/feature/revalidation/hooks/use-revalidation';
import { useResolvedQuestAddresses } from '@/feature/work/hooks/use-resolved-quest-addresses';
import { BountyQuestListView } from '@/feature/work/components/bounty-quest-list-view';
import {
  filterQuestsByLocation,
  revalidationTaskToBountyQuest,
  type BountyCoords,
} from '@/feature/work/utils/bounty-quest-helpers';
import type { BountyQuestItem } from '@/types/bountyBoardType';

export interface RevalidationQuestsListProps {
  coords: BountyCoords;
  searchQuery?: string;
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
  searchQuery,
  refreshSignal,
  claimingTargetId,
  onClaim,
  onRefreshLocation,
}: RevalidationQuestsListProps) {
  const queryParams = useMemo(
    () => ({
      pageSize: 20,
      status: 'OPEN',
    }),
    [],
  );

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

  const baseQuests = useMemo(() => {
    const seenIds = new Set<string>();
    const mapped: BountyQuestItem[] = [];

    for (const page of data?.pages ?? []) {
      for (const rawTask of page.items ?? []) {
        if (!rawTask?.id || seenIds.has(rawTask.id)) continue;
        seenIds.add(rawTask.id);
        mapped.push(revalidationTaskToBountyQuest(rawTask, coords));
      }
    }

    return mapped;
  }, [data?.pages, coords]);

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

  return (
    <BountyQuestListView
      claimingTargetId={claimingTargetId}
      emptySubtitle={
        hasSearchQuery
          ? `Không có biển cần kiểm tra lại nào khớp với "${trimmedSearch}". Hãy thử tên đường hoặc khu vực khác.`
          : 'Hiện chưa có biển báo nào cần kiểm tra lại. Vui lòng kéo xuống để tải lại danh sách.'
      }
      emptyTitle={
        hasSearchQuery ? 'Không tìm thấy nhiệm vụ phù hợp' : 'Không có biển báo cần kiểm tra lại'
      }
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
