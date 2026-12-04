import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSegments } from 'expo-router';

import { useSession } from '@/context/session-provider';
import { getRevalidationEvidenceQueue, getRevalidationTask } from '@/api/revalidation/revalidation';
import { mapQuestReviewErrorMessage } from '@/feature/work/utils/quest-display';
import { useInvalidateWalletAndStats } from '@/feature/credits/hooks/use-wallet';
import {
  useGetRevalidationEvidenceQueue,
  useVoteOnRevalidationEvidence,
} from '@/feature/revalidation/hooks/use-revalidation';
import type { RevalDecision, RevalidationQueueEvidenceItem } from '@/types/revalidationType';
import { fetchFreshGpsLocation } from '@/feature/navigation/utils/gps';

export type RevalidationReviewAction =
  | 'STILL_ACTIVE'
  | 'REMOVED'
  | 'CHANGED'
  | 'UNCLEAR'
  | 'INVALID';

export type CompletedRevalidationReview = {
  action: RevalidationReviewAction;
  item: RevalidationQueueEvidenceItem;
  note?: string;
  suggestedSignTypeId?: number;
  userVerdict?: 'AGREE' | 'DECLINE' | 'SKIP' | 'REPORT';
};

export type RevalidationWorkflowContextValue = {
  beginEvidenceCheck: (targetIndex?: number) => void;
  cancelEvidenceCheck?: () => void;
  counts: Record<RevalidationReviewAction, number>;
  currentItem?: RevalidationQueueEvidenceItem;
  ensureTaskEvidenceInQueue?: (taskId: string) => Promise<'found' | 'no_evidence' | 'not_found'>;
  finishReviews: () => number;
  handleVote: (
    action: RevalidationReviewAction,
    note?: string,
    suggestedSignTypeId?: number,
    userVerdict?: 'AGREE' | 'DECLINE' | 'SKIP' | 'REPORT',
    questClaimId?: string,
  ) => Promise<boolean>;
  handleSkip: () => boolean;
  isCheckingEvidence: boolean;
  isLoading: boolean;
  isSubmittingVote?: boolean;
  jumpToEvidenceById?: (targetId: string) => void;
  keepCurrentEvidenceAndNext?: () => boolean;
  nextItem?: RevalidationQueueEvidenceItem;
  progressPercent: number;
  queueItems: RevalidationQueueEvidenceItem[];
  recheckingIndex?: number;
  recheckingPreviousReview?: CompletedRevalidationReview;
  refetchQueue: () => Promise<void>;
  resetWorkflow: () => void;
  reviewHistory: CompletedRevalidationReview[];
  reviewPosition: number;
  totalCount: number;
};

export const RevalidationWorkflowContext = createContext<
  RevalidationWorkflowContextValue | undefined
>(undefined);

export function RevalidationWorkflowProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const invalidateWalletAndStats = useInvalidateWalletAndStats();
  const { session } = useSession();

  const segments = useSegments();
  const rawSegments = (segments ?? []) as string[];
  const isRevalReviewActive =
    rawSegments.includes('revalidation-review') ||
    rawSegments.includes('revalidation-summary');

  const isReviewer = Boolean(session?.account?.roles?.includes('reviewer'));
  const isQueryEnabled = Boolean(session?.accessToken && isReviewer && isRevalReviewActive);

  const {
    data: queueResponse,
    isLoading,
    refetch,
  } = useGetRevalidationEvidenceQueue({ pageSize: 50 }, isQueryEnabled);

  const voteMutation = useVoteOnRevalidationEvidence();

  const [queueItems, setQueueItems] = useState<RevalidationQueueEvidenceItem[]>([]);
  const [reviewHistory, setReviewHistory] = useState<CompletedRevalidationReview[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isCheckingEvidence, setIsCheckingEvidence] = useState(false);
  const [recheckingIndex, setRecheckingIndex] = useState<number | undefined>(undefined);
  const [recheckingPreviousReview, setRecheckingPreviousReview] = useState<
    CompletedRevalidationReview | undefined
  >(undefined);
  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const inFlightVotesRef = useRef<Set<string>>(new Set());
  const hasInitializedRef = useRef(false);
  const lastSyncedQueueRef = useRef<RevalidationQueueEvidenceItem[] | undefined>(undefined);

  // Sync incoming queue items whenever queueResponse updates (including newly uploaded evidence)
  useEffect(() => {
    if (!isQueryEnabled) {
      if (reviewHistory.length === 0) {
        hasInitializedRef.current = false;
        lastSyncedQueueRef.current = undefined;
      }
      return;
    }

    if (!queueResponse?.items || lastSyncedQueueRef.current === queueResponse.items) {
      return;
    }
    lastSyncedQueueRef.current = queueResponse.items;

    const historyIds = new Set(reviewHistory.map((h) => h.item.evidenceId));
    const incomingItems = queueResponse.items;

    setQueueItems((prev) => {
      const existingIds = new Set(prev.map((it) => it.evidenceId));
      const brandNew = incomingItems.filter(
        (it) => !existingIds.has(it.evidenceId) && !historyIds.has(it.evidenceId),
      );

      if (!hasInitializedRef.current && reviewHistory.length === 0) {
        const incomingIdSet = new Set(incomingItems.map((it) => it.evidenceId));
        const preserved = prev.filter((it) => !incomingIdSet.has(it.evidenceId));
        return [...incomingItems, ...preserved];
      }

      if (brandNew.length > 0) {
        return [...brandNew, ...prev];
      }

      return prev;
    });

    setTotalCount((prev) =>
      Math.max(prev, queueResponse.total || incomingItems.length),
    );
    hasInitializedRef.current = true;
  }, [isQueryEnabled, queueResponse, reviewHistory]);

  const currentItem = queueItems[0];
  const nextItem = queueItems[1];

  const reviewPosition = Math.min(
    reviewHistory.length + (currentItem ? 1 : 0),
    Math.max(totalCount, 1),
  );
  const progressPercent = Math.min(100, (reviewPosition / Math.max(totalCount, 1)) * 100);

  const counts = useMemo(() => {
    return reviewHistory.reduce<Record<RevalidationReviewAction, number>>(
      (res, rev) => ({ ...res, [rev.action]: (res[rev.action] || 0) + 1 }),
      { STILL_ACTIVE: 0, REMOVED: 0, CHANGED: 0, UNCLEAR: 0, INVALID: 0 },
    );
  }, [reviewHistory]);

  const handleVote = useCallback(
    async (
      action: RevalidationReviewAction,
      note?: string,
      suggestedSignTypeId?: number,
      userVerdict: 'AGREE' | 'DECLINE' | 'SKIP' | 'REPORT' = 'AGREE',
      questClaimId?: string,
    ): Promise<boolean> => {
      if (!currentItem) return false;

      // Concurrency guard: avoid duplicate vote calls for the same evidence
      if (inFlightVotesRef.current.has(currentItem.evidenceId)) {
        console.warn(
          '[RevalidationWorkflow] Blocked duplicate vote in flight for:',
          currentItem.evidenceId,
        );
        return false;
      }
      inFlightVotesRef.current.add(currentItem.evidenceId);
      setIsSubmittingVote(true);

      const itemToVote = currentItem;
      const completesQueue = queueItems.length <= 1;

      // Include GPS data if available, omit if GPS is disabled or unavailable
      let gpsCoords: { latitude: number; longitude: number } | null = null;
      try {
        const freshLoc = await fetchFreshGpsLocation(2500);
        if (freshLoc && typeof freshLoc.latitude === 'number' && typeof freshLoc.longitude === 'number') {
          gpsCoords = { latitude: freshLoc.latitude, longitude: freshLoc.longitude };
        }
      } catch (e) {
        console.warn('[RevalidationWorkflow] Could not obtain GPS coordinates:', e);
      }

      const decisionMap: Record<RevalidationReviewAction, RevalDecision> = {
        STILL_ACTIVE: 'STILL_ACTIVE',
        REMOVED: 'REMOVED',
        CHANGED: 'CHANGED',
        UNCLEAR: 'UNCLEAR',
        INVALID: 'INVALID',
      };

      try {
        await voteMutation.mutateAsync({
          evidenceId: itemToVote.evidenceId,
          dto: {
            decision: decisionMap[action] || action,
            note: note?.trim() || undefined,
            suggestedSignTypeId:
              action === 'CHANGED' && suggestedSignTypeId ? suggestedSignTypeId : undefined,
            ...(questClaimId ? { questClaimId } : {}),
            ...(gpsCoords ? { latitude: gpsCoords.latitude, longitude: gpsCoords.longitude } : {}),
          },
        });

        // Only on successful API execution: advance queue state
        setQueueItems((prev) => prev.slice(1));
        setReviewHistory((prev) => {
          const next = [...prev];
          const newReview: CompletedRevalidationReview = {
            item: itemToVote,
            action,
            note,
            suggestedSignTypeId,
            userVerdict,
          };
          next.push(newReview);
          return next;
        });

        if (completesQueue) {
          setIsCheckingEvidence(false);
          setRecheckingIndex(undefined);
          setRecheckingPreviousReview(undefined);
        } else {
          const nextItem = queueItems[1];
          setRecheckingPreviousReview(
            (
              nextItem as RevalidationQueueEvidenceItem & {
                previousReview?: CompletedRevalidationReview;
              }
            )?.previousReview,
          );
        }

        return completesQueue;
      } catch (err) {
        console.warn('[RevalidationWorkflow] vote mutation error:', err);
        const mapped = mapQuestReviewErrorMessage(err);
        if (mapped.isClaimStateError) {
          void queryClient.invalidateQueries({ queryKey: ['bounty-board'] });
          void queryClient.invalidateQueries({ queryKey: ['revalidation-evidence-queue'] });
        }
        throw err;
      } finally {
        inFlightVotesRef.current.delete(itemToVote.evidenceId);
        setIsSubmittingVote(false);
      }
    },
    [currentItem, queueItems, voteMutation],
  );

  const handleSkip = useCallback((): boolean => {
    if (!currentItem) return false;
    const itemToSkip = currentItem;
    const completesQueue = queueItems.length <= 1;

    setQueueItems((prev) => prev.slice(1));
    setReviewHistory((prev) => {
      const next = [...prev];
      const newReview: CompletedRevalidationReview = {
        item: itemToSkip,
        action: 'UNCLEAR',
        note: 'Bỏ qua minh chứng (chưa xác định)',
        userVerdict: 'SKIP',
      };
      next.push(newReview);
      return next;
    });

    if (completesQueue) {
      setIsCheckingEvidence(false);
      setRecheckingIndex(undefined);
      setRecheckingPreviousReview(undefined);
    } else {
      const nextItem = queueItems[1];
      setRecheckingPreviousReview(
        (
          nextItem as RevalidationQueueEvidenceItem & {
            previousReview?: CompletedRevalidationReview;
          }
        )?.previousReview,
      );
    }

    return completesQueue;
  }, [currentItem, queueItems]);

  const beginEvidenceCheck = useCallback(
    (targetIndex?: number) => {
      if (targetIndex !== undefined && reviewHistory[targetIndex]) {
        const priorHistory = reviewHistory.slice(0, targetIndex);
        const recheckItems = reviewHistory.slice(targetIndex).map((h) => ({
          ...h.item,
          previousReview: h,
        }));
        setReviewHistory(priorHistory);
        setQueueItems(recheckItems);
        setTotalCount(reviewHistory.length);
        setIsCheckingEvidence(true);
        setRecheckingIndex(targetIndex);
        setRecheckingPreviousReview(reviewHistory[targetIndex]);
        return;
      }

      // Recheck all voted items from history
      const votedItems = reviewHistory.map((h) => ({
        ...h.item,
        previousReview: h,
      }));
      setQueueItems(votedItems);
      setTotalCount(votedItems.length);
      setReviewHistory([]);
      setIsCheckingEvidence(true);
      setRecheckingIndex(undefined);
      setRecheckingPreviousReview(reviewHistory[0]);
    },
    [reviewHistory],
  );

  const jumpToEvidenceById = useCallback(
    (targetId: string) => {
      if (!targetId) return;

      // 1. If already the current item, do nothing
      if (queueItems[0]?.evidenceId === targetId || queueItems[0]?.taskId === targetId) return;

      // 2. If present in remaining queue items, bring it to the front
      const queueIdx = queueItems.findIndex(
        (it) => it.evidenceId === targetId || it.taskId === targetId,
      );
      if (queueIdx > 0) {
        setQueueItems((prev) => {
          const target = prev[queueIdx];
          return [target, ...prev.slice(0, queueIdx), ...prev.slice(queueIdx + 1)];
        });
        setIsCheckingEvidence(false);
        setRecheckingIndex(undefined);
        setRecheckingPreviousReview(undefined);
        return;
      }

      // 3. If present in reviewHistory, start rechecking that history item
      const historyIdx = reviewHistory.findIndex(
        (h) => h.item.evidenceId === targetId || h.item.taskId === targetId,
      );
      if (historyIdx !== -1) {
        beginEvidenceCheck(historyIdx);
      }
    },
    [queueItems, reviewHistory, beginEvidenceCheck],
  );

  const ensureTaskEvidenceInQueue = useCallback(
    async (taskId: string): Promise<'found' | 'no_evidence' | 'not_found'> => {
      if (!taskId) return 'not_found';

      const inQueueOrHistory =
        queueItems.some((it) => it.taskId === taskId || it.evidenceId === taskId) ||
        reviewHistory.some((h) => h.item.taskId === taskId || h.item.evidenceId === taskId);

      if (inQueueOrHistory) {
        jumpToEvidenceById(taskId);
        return 'found';
      }

      if (!session?.accessToken) return 'not_found';

      try {
        const filteredQueue = await getRevalidationEvidenceQueue(
          { page: 1, pageSize: 20, taskId },
          undefined,
          session.accessToken,
        ).catch(() => null);

        if (filteredQueue?.items && filteredQueue.items.length > 0) {
          const targetItem = filteredQueue.items[0];
          setQueueItems((prev) => {
            if (prev.some((it) => it.evidenceId === targetItem.evidenceId)) {
              const idx = prev.findIndex((it) => it.evidenceId === targetItem.evidenceId);
              return idx > 0 ? [prev[idx], ...prev.slice(0, idx), ...prev.slice(idx + 1)] : prev;
            }
            return [targetItem, ...prev];
          });
          setTotalCount((prev) => Math.max(prev, queueItems.length + 1));
          setIsCheckingEvidence(false);
          setRecheckingIndex(undefined);
          setRecheckingPreviousReview(undefined);
          return 'found';
        }

        const task = await getRevalidationTask(taskId, undefined, session.accessToken);
        if (!task) return 'not_found';

        const currentUserId = session.account?.id || (session as any)?.userId;
        const evidences = Array.isArray(task.evidences) ? task.evidences : [];
        if (evidences.length === 0) return 'no_evidence';

        const sortedEvidences = [...evidences].sort((a, b) => {
          const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
          const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
          if (timeB !== timeA) return timeB - timeA;
          return Number(Boolean(b.mediaUrl)) - Number(Boolean(a.mediaUrl));
        });

        const candidateEvidence =
          sortedEvidences.find(
            (ev) => Boolean(ev.mediaUrl) && (!currentUserId || ev.surveyorId !== currentUserId),
          ) ??
          sortedEvidences.find((ev) => !currentUserId || ev.surveyorId !== currentUserId) ??
          sortedEvidences.find((ev) => Boolean(ev.mediaUrl)) ??
          sortedEvidences[0];

        if (!candidateEvidence) return 'no_evidence';

        const hydratedItem: RevalidationQueueEvidenceItem = {
          evidenceId: candidateEvidence.id,
          taskId: task.id,
          verifiedSign: {
            id: task.verifiedSignId,
            signCode: task.code || '',
            nameVi: task.name,
            signCropUrl: task.signCropUrl || task.historicalCropUrl,
            actualFrameUrl: task.actualFrameUrl || task.frameUrl || task.bestFrameUrl,
            frameUrl: task.frameUrl || task.actualFrameUrl || task.bestFrameUrl,
            bestFrameUrl: task.bestFrameUrl || task.frameUrl || task.actualFrameUrl,
            lastVerifiedAt: task.lastVerifiedDate,
            freshnessScore: task.currentTrustScore,
          },
          evidence: {
            id: candidateEvidence.id,
            surveyorId: candidateEvidence.surveyorId,
            mediaUrl: candidateEvidence.mediaUrl,
            evidenceType: candidateEvidence.evidenceType,
            submittedAt: candidateEvidence.submittedAt,
            latitude: task.latitude ?? task.location?.lat ?? 0,
            longitude: task.longitude ?? task.location?.lon ?? 0,
            distanceMeters: candidateEvidence.distanceMeters ?? null,
            suggestedSignTypeId: candidateEvidence.suggestedSignTypeId ?? undefined,
          },
          currentVoteCount: 0,
          taskStatus: String(task.status || 'EVALUATING'),
          rewardCredits: task.rewardCredits ?? task.bounty ?? 0,
        };

        setQueueItems((prev) => {
          if (prev.some((it) => it.evidenceId === hydratedItem.evidenceId)) {
            const idx = prev.findIndex((it) => it.evidenceId === hydratedItem.evidenceId);
            return idx > 0 ? [prev[idx], ...prev.slice(0, idx), ...prev.slice(idx + 1)] : prev;
          }
          return [hydratedItem, ...prev];
        });
        setTotalCount((prev) => Math.max(prev, queueItems.length + 1));
        setIsCheckingEvidence(false);
        setRecheckingIndex(undefined);
        setRecheckingPreviousReview(undefined);
        return 'found';
      } catch (err) {
        console.warn('[RevalidationWorkflow] Failed to load claimed task detail:', err);
        return 'not_found';
      }
    },
    [beginEvidenceCheck, jumpToEvidenceById, queueItems, reviewHistory, session],
  );

  const keepCurrentEvidenceAndNext = useCallback((): boolean => {
    if (!currentItem) return true;

    const prevReview =
      (
        currentItem as RevalidationQueueEvidenceItem & {
          previousReview?: CompletedRevalidationReview;
        }
      )?.previousReview ?? recheckingPreviousReview;

    const completesQueue = queueItems.length <= 1;

    if (prevReview) {
      setReviewHistory((prev) => [...prev, prevReview]);
    }

    setQueueItems((prev) => prev.slice(1));

    if (completesQueue) {
      setIsCheckingEvidence(false);
      setRecheckingIndex(undefined);
      setRecheckingPreviousReview(undefined);
    } else {
      const nextItem = queueItems[1];
      setRecheckingPreviousReview(
        (
          nextItem as RevalidationQueueEvidenceItem & {
            previousReview?: CompletedRevalidationReview;
          }
        )?.previousReview,
      );
    }

    return completesQueue;
  }, [currentItem, queueItems, recheckingPreviousReview]);

  const cancelEvidenceCheck = useCallback(() => {
    if (queueItems.length > 0) {
      const remainingReviews: CompletedRevalidationReview[] = queueItems
        .map((item) => {
          return (item as any)?.previousReview ?? recheckingPreviousReview;
        })
        .filter(Boolean) as CompletedRevalidationReview[];

      if (remainingReviews.length > 0) {
        setReviewHistory((prev) => [...prev, ...remainingReviews]);
        setQueueItems([]);
      }
    }
    setIsCheckingEvidence(false);
    setRecheckingIndex(undefined);
    setRecheckingPreviousReview(undefined);
  }, [recheckingPreviousReview, recheckingIndex]);

  const finishReviews = useCallback((): number => {
    inFlightVotesRef.current.clear();
    setIsSubmittingVote(false);
    const count = reviewHistory.length;
    void queryClient.invalidateQueries({ queryKey: ['revalidation-evidence-queue'] });
    void queryClient.invalidateQueries({ queryKey: ['revalidation-tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['reviewer-stats'] });
    void queryClient.invalidateQueries({ queryKey: ['wallet-balance'] });
    invalidateWalletAndStats();

    setReviewHistory([]);
    setQueueItems([]);
    setIsCheckingEvidence(false);
    setRecheckingIndex(undefined);
    setRecheckingPreviousReview(undefined);
    hasInitializedRef.current = false;
    return count;
  }, [invalidateWalletAndStats, queryClient, reviewHistory.length]);

  const resetWorkflow = useCallback(() => {
    inFlightVotesRef.current.clear();
    setIsSubmittingVote(false);
    setReviewHistory([]);
    setQueueItems([]);
    setIsCheckingEvidence(false);
    setRecheckingIndex(undefined);
    setRecheckingPreviousReview(undefined);
    hasInitializedRef.current = false;
    lastSyncedQueueRef.current = undefined;
    void refetch();
  }, [refetch]);

  const refetchQueue = useCallback(async () => {
    const res = await refetch();
    if (res.data?.items) {
      setQueueItems(res.data.items);
      setTotalCount(res.data.total || res.data.items.length);
    }
  }, [refetch]);

  const value: RevalidationWorkflowContextValue = useMemo(
    () => ({
      beginEvidenceCheck,
      cancelEvidenceCheck,
      counts,
      currentItem,
      ensureTaskEvidenceInQueue,
      finishReviews,
      handleVote,
      handleSkip,
      isCheckingEvidence,
      isLoading,
      isSubmittingVote,
      jumpToEvidenceById,
      keepCurrentEvidenceAndNext,
      nextItem,
      progressPercent,
      queueItems,
      recheckingIndex,
      recheckingPreviousReview,
      refetchQueue,
      resetWorkflow,
      reviewHistory,
      reviewPosition,
      totalCount,
    }),
    [
      beginEvidenceCheck,
      cancelEvidenceCheck,
      counts,
      currentItem,
      ensureTaskEvidenceInQueue,
      finishReviews,
      handleVote,
      handleSkip,
      isCheckingEvidence,
      isLoading,
      isSubmittingVote,
      jumpToEvidenceById,
      keepCurrentEvidenceAndNext,
      nextItem,
      progressPercent,
      queueItems,
      recheckingIndex,
      recheckingPreviousReview,
      refetchQueue,
      resetWorkflow,
      reviewHistory,
      reviewPosition,
      totalCount,
    ],
  );

  return (
    <RevalidationWorkflowContext.Provider value={value}>
      {children}
    </RevalidationWorkflowContext.Provider>
  );
}

const fallbackRevalidationWorkflowValue: RevalidationWorkflowContextValue = {
  beginEvidenceCheck: () => {},
  cancelEvidenceCheck: () => {},
  counts: { STILL_ACTIVE: 0, REMOVED: 0, CHANGED: 0, UNCLEAR: 0, INVALID: 0 },
  currentItem: undefined,
  finishReviews: () => 0,
  handleVote: async () => false,
  handleSkip: () => false,
  isCheckingEvidence: false,
  isLoading: false,
  isSubmittingVote: false,
  jumpToEvidenceById: () => {},
  keepCurrentEvidenceAndNext: () => false,
  nextItem: undefined,
  progressPercent: 0,
  queueItems: [],
  recheckingIndex: undefined,
  recheckingPreviousReview: undefined,
  refetchQueue: async () => {},
  resetWorkflow: () => {},
  reviewHistory: [],
  reviewPosition: 0,
  totalCount: 0,
};

export function useRevalidationWorkflow(): RevalidationWorkflowContextValue {
  const context = useContext(RevalidationWorkflowContext);
  return context ?? fallbackRevalidationWorkflowValue;
}
