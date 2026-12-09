import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/context/session-provider';
import { UNAUTHENTICATED_MESSAGE } from '@/constants/message';
import {
  getWallet,
  getTopUpPackages,
  postTopUp,
  postTopUpCustom,
  getPaymentMethods,
  type WalletResponse,
  type TopUpPackage,
  type PaymentMethod,
  type PaymentGatewayId,
  type TopUpOrderResponse,
} from '@/api/wallet/wallet';
import { reviewKeys } from '@/feature/review/hooks/use-review';

export const walletKeys = {
  all: (accountId: string | undefined) => ['wallet', accountId] as const,
  packages: (accountId?: string) => ['wallet', 'top-up-packages', accountId] as const,
  paymentMethods: (accountId: string | undefined) => ['wallet', 'payment-methods', accountId] as const,
};

// ─── Balance + transactions ───────────────────────────────────────────────────

/**
 * Fetches the authenticated user's real wallet balance and recent transactions.
 */
export function useGetWallet(
  optionsOrEnabled:
    | boolean
    | {
        enabled?: boolean;
        staleTime?: number;
        gcTime?: number;
        refetchOnMount?: boolean | 'always';
      } = true,
) {
  const options =
    typeof optionsOrEnabled === 'boolean'
      ? { enabled: optionsOrEnabled }
      : optionsOrEnabled;

  const { session } = useSession();
  const isEnabled = Boolean(session) && (options.enabled ?? true);
  return useQuery<WalletResponse>({
    queryKey: walletKeys.all(session?.account.id),
    queryFn: session
      ? ({ signal }) => getWallet(session.accessToken, signal)
      : skipToken,
    enabled: isEnabled,
    staleTime: options.staleTime ?? 30_000,
    gcTime: options.gcTime,
    refetchOnMount: options.refetchOnMount,
  });
}

// ─── Top-up packages ──────────────────────────────────────────────────────────

export function useGetTopUpPackages(enabled = true) {
  const { session } = useSession();
  return useQuery<TopUpPackage[]>({
    queryKey: walletKeys.packages(session?.account.id),
    queryFn: ({ signal }) => getTopUpPackages(session?.accessToken, signal),
    enabled,
    staleTime: 60_000 * 5, // packages rarely change — keep for 5 min
  });
}

// ─── Payment methods ──────────────────────────────────────────────────────────

export function useGetPaymentMethods(enabled = true) {
  const { session } = useSession();
  return useQuery<PaymentMethod[]>({
    queryKey: walletKeys.paymentMethods(session?.account.id),
    queryFn: session
      ? ({ signal }) => getPaymentMethods(session.accessToken, signal)
      : skipToken,
    enabled,
    staleTime: 30_000,
  });
}

// ─── Top-up mutations ─────────────────────────────────────────────────────────

/**
 * Purchase a predefined top-up package. Invalidates wallet balance on success.
 */
export function useTopUp() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  return useMutation<
    TopUpOrderResponse,
    Error,
    { packageId: number; gateway?: PaymentGatewayId | string; idempotencyKey?: string }
  >({
    mutationFn: ({ packageId, gateway = 'MOMO', idempotencyKey }) => {
      if (!session) throw new Error(UNAUTHENTICATED_MESSAGE);
      return idempotencyKey
        ? postTopUp(packageId, session.accessToken, gateway, undefined, idempotencyKey)
        : postTopUp(packageId, session.accessToken, gateway);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walletKeys.all(session?.account.id) });
    },
  });
}

/**
 * Top up with a custom credit amount. Invalidates wallet balance on success.
 */
export function useTopUpCustom() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  return useMutation<
    TopUpOrderResponse,
    Error,
    { amount: number; gateway?: PaymentGatewayId | string; idempotencyKey?: string }
  >({
    mutationFn: ({ amount, gateway = 'MOMO', idempotencyKey }) => {
      if (!session) throw new Error(UNAUTHENTICATED_MESSAGE);
      return idempotencyKey
        ? postTopUpCustom(amount, session.accessToken, gateway, undefined, idempotencyKey)
        : postTopUpCustom(amount, session.accessToken, gateway);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walletKeys.all(session?.account.id) });
    },
  });
}

// ─── Cache invalidation helper ────────────────────────────────────────────────

/**
 * Returns a function that invalidates both the wallet balance and reviewer stats.
 * Call this after submitting reviews to force a fresh credit-score + balance fetch.
 */
export function useInvalidateWalletAndStats() {
  const queryClient = useQueryClient();
  const { session } = useSession();
  return () => {
    const id = session?.account.id;
    queryClient.invalidateQueries({ queryKey: walletKeys.all(id) });
    queryClient.invalidateQueries({ queryKey: reviewKeys.stats(id) });
  };
}



