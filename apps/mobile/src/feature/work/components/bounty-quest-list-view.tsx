import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { BountyQuestCard } from '@/feature/work/components/bounty-quest-card';
import type { BountyQuestItem } from '@/types/bountyBoardType';

export interface BountyQuestListViewProps {
  quests: BountyQuestItem[];
  isLoading: boolean;
  isRefetching: boolean;
  isFetchingNextPage?: boolean;
  loadingMessage: string;
  emptyTitle: string;
  emptySubtitle: string;
  claimingTargetId?: string | null;
  isClaimLimitReached?: boolean;
  onClaim: (quest: BountyQuestItem) => void;
  onRefresh: () => void;
  onEndReached?: () => void;
}

/**
 * Shared FlatList layout for available bounty quests (candidate validations and revalidation tasks).
 */
export function BountyQuestListView({
  quests,
  isLoading,
  isRefetching,
  isFetchingNextPage = false,
  loadingMessage,
  emptyTitle,
  emptySubtitle,
  claimingTargetId,
  isClaimLimitReached = false,
  onClaim,
  onRefresh,
  onEndReached,
}: BountyQuestListViewProps) {
  const theme = useTheme();

  if (isLoading && quests.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
        <Text style={[styles.loadingText, { color: theme.placeholder }]}>{loadingMessage}</Text>
      </View>
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.listContent}
      data={quests}
      keyExtractor={(item) => `${item.targetType}-${item.targetId}`}
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            color={theme.placeholder}
            name="map-marker-question-outline"
            size={48}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>{emptyTitle}</Text>
          <Text style={[styles.emptySubtitle, { color: theme.placeholder }]}>{emptySubtitle}</Text>
        </View>
      }
      ListFooterComponent={
        isFetchingNextPage ? (
          <View style={styles.footerLoading}>
            <ActivityIndicator color={theme.primary} size="small" />
          </View>
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl
          colors={[theme.primary]}
          onRefresh={onRefresh}
          refreshing={isRefetching}
          tintColor={theme.primary}
        />
      }
      renderItem={({ item }) => (
        <BountyQuestCard
          claimDisabled={isClaimLimitReached}
          isClaiming={Boolean(claimingTargetId && claimingTargetId === item.targetId)}
          onClaim={onClaim}
          quest={item}
        />
      )}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: Spacing.three,
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  loadingText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  emptyTitle: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  footerLoading: {
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
});
