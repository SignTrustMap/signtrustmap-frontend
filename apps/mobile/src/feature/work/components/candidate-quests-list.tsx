import { useEffect, useMemo } from 'react';

import { useAvailableBountyQuests } from '@/feature/work/hooks/use-bounty-board';
import { BountyQuestListView } from '@/feature/work/components/bounty-quest-list-view';
import {
  filterQuestsByLocation,
  type BountyCoords,
} from '@/feature/work/utils/bounty-quest-helpers';
import type { BountyQuestItem } from '@/types/bountyBoardType';

export interface CandidateQuestsListProps {
  coords: BountyCoords;
  isCoordsReady: boolean;
  searchQuery?: string;
  refreshSignal: number;
  claimingTargetId?: string | null;
  isClaimLimitReached?: boolean;
  onClaim: (quest: BountyQuestItem) => void;
  onRefreshLocation: () => void;
}

/**
 * Available candidate-validation quests list backed by /reviews/bounty-board/available.
 */
export function CandidateQuestsList({
  coords,
  isCoordsReady,
  searchQuery,
  refreshSignal,
  claimingTargetId,
  isClaimLimitReached = false,
  onClaim,
  onRefreshLocation,
}: CandidateQuestsListProps) {
  const availableParams = useMemo(
    () => ({
      latitude: coords.latitude,
      longitude: coords.longitude,
      radiusKm: 15,
      targetType: 'CANDIDATE_VALIDATION' as const,
    }),
    [coords.latitude, coords.longitude],
  );

  const {
    data: availableQuests,
    isLoading,
    isRefetching,
    refetch,
  } = useAvailableBountyQuests(availableParams, isCoordsReady);

  useEffect(() => {
    if (refreshSignal > 0) {
      void refetch();
    }
  }, [refreshSignal, refetch]);

  const filteredQuests = useMemo(
    () => filterQuestsByLocation(availableQuests ?? [], searchQuery),
    [availableQuests, searchQuery],
  );

  const trimmedSearch = searchQuery?.trim() ?? '';
  const hasSearchQuery = trimmedSearch.length > 0;

  return (
    <BountyQuestListView
      claimingTargetId={claimingTargetId}
      isClaimLimitReached={isClaimLimitReached}
      emptySubtitle={
        hasSearchQuery
          ? `Không có biển báo nào tại "${trimmedSearch}". Hãy thử từ khóa địa điểm khác.`
          : 'Hiện chưa có biển báo mới nào cần xác thực trong phạm vi 15 km. Vui lòng kéo xuống để tìm lại.'
      }
      emptyTitle={hasSearchQuery ? 'Không tìm thấy nhiệm vụ phù hợp' : 'Không có nhiệm vụ nào gần đây'}
      isLoading={isLoading && !availableQuests}
      isRefetching={isRefetching}
      loadingMessage="Đang tìm nhiệm vụ gần bạn..."
      onClaim={onClaim}
      onRefresh={() => {
        onRefreshLocation();
        void refetch();
      }}
      quests={filteredQuests}
    />
  );
}
