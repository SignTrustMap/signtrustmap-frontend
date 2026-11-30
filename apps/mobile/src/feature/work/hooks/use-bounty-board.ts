import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  abandonQuest,
  checkInCandidate,
  claimQuest,
  getAvailableQuests,
  getMyClaims,
} from '@/api/reviews/bounty-board';
import { useSession } from '@/context/session-provider';
import { fetchFreshGpsLocation } from '@/feature/navigation/utils/gps';
import type {
  ClaimQuestDto,
  QueryAvailableQuestsParams,
  QueryMyClaimsParams,
  ReviewerQuestClaim,
} from '@/types/bountyBoardType';

export function isActiveQuestClaim(
  claim?: ReviewerQuestClaim | null,
  nowMs = Date.now(),
): claim is ReviewerQuestClaim {
  if (!claim || claim.status !== 'CLAIMED' || claim.isExpired) return false;
  if (typeof claim.remainingSeconds === 'number' && claim.remainingSeconds <= 0) return false;
  if (!claim.expiresAt) return true;
  const expiresAtMs = new Date(claim.expiresAt).getTime();
  return Number.isFinite(expiresAtMs) ? expiresAtMs > nowMs : true;
}

export const bountyKeys = {
  all: (accountId?: string) => ['bounty-board', accountId] as const,
  coords: () => ['bounty-board', 'device-coords'] as const,
  available: (accountId: string | undefined, params: QueryAvailableQuestsParams) =>
    [...bountyKeys.all(accountId), 'available', params] as const,
  myClaims: (accountId?: string, params?: QueryMyClaimsParams) =>
    [...bountyKeys.all(accountId), 'my-claims', params] as const,
};

export function useBountyBoardCoords(enabled = true) {
  return useQuery({
    queryKey: bountyKeys.coords(),
    queryFn: async () => {
      try {
        const loc = await fetchFreshGpsLocation(3500);
        return loc ? { latitude: loc.latitude, longitude: loc.longitude } : null;
      } catch {
        return null;
      }
    },
    enabled,
    staleTime: 30_000,
    gcTime: 60_000,
    retry: false,
  });
}

export function useAvailableBountyQuests(
  params: QueryAvailableQuestsParams,
  enabled = true,
) {
  const { session } = useSession();
  return useQuery({
    queryKey: bountyKeys.available(session?.account.id, params),
    queryFn: session
      ? ({ signal }) => getAvailableQuests(params, session.accessToken, signal)
      : skipToken,
    enabled: Boolean(session) && enabled,
    staleTime: 15_000,
  });
}

export function useMyBountyClaims(
  paramsOrEnabled?: QueryMyClaimsParams | boolean,
  enabledParam = true,
) {
  const { session } = useSession();
  const params = typeof paramsOrEnabled === 'object' ? paramsOrEnabled : undefined;
  const enabled = typeof paramsOrEnabled === 'boolean' ? paramsOrEnabled : enabledParam;

  return useQuery({
    queryKey: bountyKeys.myClaims(session?.account.id, params),
    queryFn: session
      ? ({ signal }) => getMyClaims(session.accessToken, params, signal)
      : skipToken,
    enabled: Boolean(session) && enabled,
    refetchInterval: 30_000,
  });
}

export function useClaimBountyQuest() {
  const { session } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: ClaimQuestDto) => {
      if (!session) throw new Error('Vui lòng đăng nhập để nhận nhiệm vụ');
      return claimQuest(dto, session.accessToken);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bountyKeys.all(session?.account.id) });
      queryClient.invalidateQueries({ queryKey: ['reviews', session?.account.id] });
      queryClient.invalidateQueries({ queryKey: ['revalidation-evidence-queue'] });
    },
  });
}

export function useAbandonBountyQuest() {
  const { session } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ claimId, reason }: { claimId: string; reason?: string }) => {
      if (!session) throw new Error('Vui lòng đăng nhập để thực hiện');
      return abandonQuest(claimId, reason, session.accessToken);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bountyKeys.all(session?.account.id) });
      queryClient.invalidateQueries({ queryKey: ['reviews', session?.account.id] });
      queryClient.invalidateQueries({ queryKey: ['revalidation-evidence-queue'] });
    },
  });
}

export function useCheckInCandidate() {
  const { session } = useSession();

  return useMutation({
    mutationFn: ({
      candidateId,
      coords,
    }: {
      candidateId: string;
      coords: { lat: number; lon: number; accuracyMeters?: number };
    }) => {
      if (!session) throw new Error('Vui lòng đăng nhập để kiểm tra vị trí');
      return checkInCandidate(candidateId, coords, session.accessToken);
    },
  });
}
