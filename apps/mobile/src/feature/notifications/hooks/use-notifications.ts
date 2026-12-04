import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOptionalSession } from '@/context/session-provider';
import { UNAUTHENTICATED_MESSAGE } from '@/constants/message';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/api/notifications/notifications';
import type { NotificationItem, NotificationListResponse } from '@/types/notificationType';

export const notificationKeys = {
  all: (userId?: string) => ['notifications', userId] as const,
  unreadCount: (userId?: string) => ['notifications', userId, 'unread-count'] as const,
  list: (userId?: string, page = 1) => ['notifications', userId, 'list', page] as const,
};

/**
 * Hook to retrieve unread notification count for the badge on the map screen.
 */
export function useGetUnreadNotificationCount(enabled = true) {
  const session = useOptionalSession()?.session;
  const userId = session?.account.id;

  return useQuery<number>({
    queryKey: notificationKeys.unreadCount(userId),
    queryFn: session
      ? ({ signal }) => getUnreadNotificationCount(session.accessToken, signal)
      : skipToken,
    enabled: enabled && Boolean(session),
    staleTime: 15_000,
  });
}

/**
 * Hook to retrieve the list of notifications.
 */
export function useGetNotifications(page = 1, pageSize = 20, enabled = true) {
  const session = useOptionalSession()?.session;
  const userId = session?.account.id;

  return useQuery<NotificationListResponse>({
    queryKey: notificationKeys.list(userId, page),
    queryFn: session
      ? ({ signal }) => getNotifications(session.accessToken, page, pageSize, signal)
      : skipToken,
    enabled: enabled && Boolean(session),
    staleTime: 10_000,
  });
}

/**
 * Hook to mark a specific notification as read with optimistic cache updates.
 */
export function useMarkNotificationAsRead() {
  const session = useOptionalSession()?.session;
  const queryClient = useQueryClient();
  const userId = session?.account.id;

  return useMutation<
    NotificationItem,
    Error,
    string,
    {
      previousLists: [readonly unknown[], NotificationListResponse | undefined][];
      previousUnreadCount: number | undefined;
    }
  >({
    mutationFn: (notificationId: string) => {
      if (!session) throw new Error(UNAUTHENTICATED_MESSAGE);
      return markNotificationAsRead(notificationId, session.accessToken);
    },
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all(userId) });

      const previousLists = queryClient.getQueriesData<NotificationListResponse>({
        queryKey: ['notifications', userId, 'list'],
      });
      const previousUnreadCount = queryClient.getQueryData<number>(
        notificationKeys.unreadCount(userId),
      );

      let markedUnreadItem = false;
      for (const [key, listData] of previousLists) {
        if (!listData?.items) continue;
        let changedInPage = false;
        const nextItems = listData.items.map((item) => {
          if (item.id === notificationId && !item.isRead) {
            changedInPage = true;
            markedUnreadItem = true;
            return { ...item, isRead: true };
          }
          return item;
        });
        if (changedInPage) {
          queryClient.setQueryData<NotificationListResponse>(key, {
            ...listData,
            items: nextItems,
          });
        }
      }

      if (markedUnreadItem && typeof previousUnreadCount === 'number') {
        queryClient.setQueryData<number>(
          notificationKeys.unreadCount(userId),
          Math.max(0, previousUnreadCount - 1),
        );
      }

      return { previousLists, previousUnreadCount };
    },
    onError: (_err, _notificationId, context) => {
      if (!context) return;
      for (const [key, prevData] of context.previousLists) {
        queryClient.setQueryData(key, prevData);
      }
      if (context.previousUnreadCount !== undefined) {
        queryClient.setQueryData(
          notificationKeys.unreadCount(userId),
          context.previousUnreadCount,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
    },
  });
}

/**
 * Hook to mark all notifications as read.
 */
export function useMarkAllNotificationsAsRead() {
  const session = useOptionalSession()?.session;
  const queryClient = useQueryClient();
  const userId = session?.account.id;

  return useMutation<{ updated: boolean }, Error, void>({
    mutationFn: () => {
      if (!session) throw new Error(UNAUTHENTICATED_MESSAGE);
      return markAllNotificationsAsRead(session.accessToken);
    },
    onSuccess: () => {
      const cachedLists = queryClient.getQueriesData<NotificationListResponse>({
        queryKey: ['notifications', userId, 'list'],
      });
      for (const [key, listData] of cachedLists) {
        if (!listData?.items) continue;
        queryClient.setQueryData<NotificationListResponse>(key, {
          ...listData,
          items: listData.items.map((item) => (item.isRead ? item : { ...item, isRead: true })),
        });
      }
      queryClient.setQueryData(notificationKeys.unreadCount(userId), 0);
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
    },
  });
}
