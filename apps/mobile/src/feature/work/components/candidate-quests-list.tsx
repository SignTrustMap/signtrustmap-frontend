import { useEffect, useMemo } from 'react';

import { useAvailableBountyQuests } from '@/feature/work/hooks/use-bounty-board';
import { BountyQuestListView } from '@/feature/work/components/bounty-quest-list-view';
import { sortQuestsByNearest, type BountyCoords } from '@/feature/work/utils/bounty-quest-helpers';
import type { BountyQuestItem } from '@/types/bountyBoardType';

export interface CandidateQuestsListProps {
  coords: BountyCoords;
  isCoordsReady: boolean;
  sortByNearest: boolean;
  refreshSignal: number;
  claimingTargetId?: string | null;
  onClaim: (quest: BountyQuestItem) => void;
  onRefreshLocation: () => void;
}

/**
 * Available candidate-validation quests list backed by /reviews/bounty-board/available.
 */
export function CandidateQuestsList({
  coords,
  isCoordsReady,
  sortByNearest,
  refreshSignal,
  claimingTargetId,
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

  const sortedQuests = useMemo(() => {
    const list = availableQuests ?? [];
    return sortByNearest ? sortQuestsByNearest(list, coords) : list;
  }, [availableQuests, coords, sortByNearest]);

  return (
    <BountyQuestListView
      claimingTargetId={claimingTargetId}
      emptySubtitle="Hiện chưa có biển báo mới nào cần xác thực trong phạm vi 15 km. Vui lòng kéo xuống để tìm lại."
      emptyTitle="Không có nhiệm vụ nào gần đây"
      isLoading={isLoading && !availableQuests}
      isRefetching={isRefetching}
      loadingMessage="Đang tìm nhiệm vụ gần bạn..."
      onClaim={onClaim}
      onRefresh={() => {
        onRefreshLocation();
        void refetch();
      }}
      quests={sortedQuests}
    />
  );
}
