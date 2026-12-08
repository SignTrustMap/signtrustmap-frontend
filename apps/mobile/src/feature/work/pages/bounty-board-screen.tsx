import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Fonts, Rounded, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useDebounce } from '@/hooks/use-debounce';
import { AppInput } from '@/components/input';
import { AppToast } from '@/components/toast';
import { moderateScale, moderateVerticalScale } from '@/utils/responsive';
import { fetchFreshGpsLocation } from '@/feature/navigation/utils/gps';
import {
  useAbandonBountyQuest,
  useBountyBoardCoords,
  useClaimBountyQuest,
  useMyBountyClaims,
} from '@/feature/work/hooks/use-bounty-board';
import { CandidateQuestsList } from '@/feature/work/components/candidate-quests-list';
import { RevalidationQuestsList } from '@/feature/work/components/revalidation-quests-list';
import { ActiveQuestItemCard } from '@/feature/work/components/active-quest-item-card';
import { QuestClaimConfirmModal } from '@/feature/work/components/quest-claim-confirm-modal';
import type { BountyQuestItem, ReviewerQuestClaim } from '@/types/bountyBoardType';

type TabKey = 'available' | 'my-claims';
type FilterKey = 'CANDIDATE_VALIDATION' | 'REVALIDATION_TASK';

export function BountyBoardScreen() {
  const theme = useTheme();
  const router = useRouter();
  let searchParams = useLocalSearchParams<{ tab?: string; targetType?: string }>();
  if (typeof searchParams !== 'object' || searchParams === null) {
    searchParams = {};
  }

  const initialTab: TabKey = searchParams?.tab === 'my-claims' ? 'my-claims' : 'available';
  const initialFilter: FilterKey =
    searchParams?.targetType === 'REVALIDATION_TASK'
      ? 'REVALIDATION_TASK'
      : 'CANDIDATE_VALIDATION';

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [targetTypeFilter, setTargetTypeFilter] = useState<FilterKey>(initialFilter);
  const [locationSearch, setLocationSearch] = useState('');
  const debouncedLocationSearch = useDebounce(locationSearch.trim(), 350);
  const [availableRefreshSignal, setAvailableRefreshSignal] = useState(0);
  const [selectedQuestToClaim, setSelectedQuestToClaim] = useState<BountyQuestItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const coordsQuery = useBountyBoardCoords?.();
  const [manualCoords, setManualCoords] = useState<{ latitude?: number; longitude?: number }>();
  const [isManualLocating, setIsManualLocating] = useState(false);

  const coords = useMemo(
    () => manualCoords ?? coordsQuery?.data ?? {},
    [manualCoords, coordsQuery?.data],
  );
  const isLocating = isManualLocating || Boolean(coordsQuery?.isFetching);
  const isCoordsReady = manualCoords !== undefined || !coordsQuery || coordsQuery.isFetched;

  // Fetch fresh location
  const refreshLocation = useCallback(async () => {
    setIsManualLocating(true);
    try {
      const loc = await fetchFreshGpsLocation(3500);
      if (loc) {
        setManualCoords({ latitude: loc.latitude, longitude: loc.longitude });
      }
      if (coordsQuery?.refetch) {
        await coordsQuery.refetch();
      }
    } catch {
      // ignore
    } finally {
      setIsManualLocating(false);
    }
  }, [coordsQuery]);

  useEffect(() => {
    // Only run local GPS fetch when shared useBountyBoardCoords hook isn't active (e.g. unit test mocks)
    if (coordsQuery) return;
    let active = true;
    void (async () => {
      setIsManualLocating(true);
      try {
        const loc = await fetchFreshGpsLocation(3500);
        if (active && loc) {
          setManualCoords({ latitude: loc.latitude, longitude: loc.longitude });
        }
      } catch {
        // ignore
      } finally {
        if (active) {
          setIsManualLocating(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [coordsQuery]);

  // My claims query
  const myClaimsParams = useMemo(() => {
    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
  }, [coords.latitude, coords.longitude]);

  const {
    data: myClaims,
    isLoading: isLoadingClaims,
    isRefetching: isRefetchingClaims,
    refetch: refetchClaims,
  } = useMyBountyClaims(myClaimsParams);

  const activeClaims = useMemo(() => {
    if (!myClaims) return [];
    return myClaims.filter((c) => c.status === 'CLAIMED');
  }, [myClaims]);
  const hasReachedClaimLimit = activeClaims.length >= 3;

  // Mutations
  const claimMutation = useClaimBountyQuest();
  const abandonMutation = useAbandonBountyQuest();

  const handleConfirmClaim = async () => {
    if (!selectedQuestToClaim) return;
    try {
      await claimMutation.mutateAsync({
        targetType: selectedQuestToClaim.targetType,
        targetId: selectedQuestToClaim.targetId,
      });
      setSelectedQuestToClaim(null);
      setToastMessage('Đã nhận nhiệm vụ thành công');
      setActiveTab('my-claims');
    } catch (err: any) {
      setToastMessage(err?.message || 'Không thể nhận nhiệm vụ lúc này');
    }
  };

  const handleAbandonClaim = async (claim: ReviewerQuestClaim) => {
    try {
      await abandonMutation.mutateAsync({
        claimId: claim.id,
        reason: 'Người thẩm định hủy nhiệm vụ',
      });
      setToastMessage('Đã hủy nhiệm vụ');
    } catch (err: any) {
      setToastMessage(err?.message || 'Không thể hủy nhiệm vụ');
    }
  };

  const handleRefresh = () => {
    void refreshLocation();
    if (activeTab === 'available') {
      setAvailableRefreshSignal((prev) => prev + 1);
    } else {
      void refetchClaims();
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <MaterialCommunityIcons color={theme.text} name="arrow-left" size={24} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: theme.text }]}>Nhiệm vụ thẩm định</Text>

        <Pressable
          accessibilityLabel="Làm mới vị trí"
          disabled={isLocating}
          onPress={handleRefresh}
          style={styles.locationRefreshButton}
        >
          <MaterialCommunityIcons
            color={isLocating ? theme.placeholder : theme.primary}
            name="crosshairs-gps"
            size={22}
          />
        </Pressable>
      </View>

      {/* Tabs */}
      <View style={[styles.tabBar, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => setActiveTab('available')}
          style={[
            styles.tabItem,
            activeTab === 'available' && [
              styles.activeTabItem,
              { borderBottomColor: theme.primary },
            ],
          ]}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'available' ? theme.primary : theme.placeholder },
            ]}
          >
            Có thể nhận
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('my-claims')}
          style={[
            styles.tabItem,
            activeTab === 'my-claims' && [
              styles.activeTabItem,
              { borderBottomColor: theme.primary },
            ],
          ]}
        >
          <View style={styles.tabBadgeRow}>
            <Text
              style={[
                styles.tabText,
                { color: activeTab === 'my-claims' ? theme.primary : theme.placeholder },
              ]}
            >
              Đang thực hiện
            </Text>
            {activeClaims.length > 0 && (
              <View style={[styles.badgeCount, { backgroundColor: theme.primary }]}>
                <Text style={styles.badgeCountText}>{activeClaims.length}</Text>
              </View>
            )}
          </View>
        </Pressable>
      </View>

      {/* Sub-filter chips for available tab */}
      {activeTab === 'available' && (
        <View style={styles.filterContainer}>
          <ScrollView
            contentContainerStyle={styles.filterRow}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
          >
          <Pressable
            onPress={() => setTargetTypeFilter('CANDIDATE_VALIDATION')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  targetTypeFilter === 'CANDIDATE_VALIDATION'
                    ? theme.primary
                    : theme.backgroundElement,
                borderColor:
                  targetTypeFilter === 'CANDIDATE_VALIDATION' ? theme.primary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: targetTypeFilter === 'CANDIDATE_VALIDATION' ? '#FFFFFF' : theme.text },
              ]}
            >
              Biển báo mới
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTargetTypeFilter('REVALIDATION_TASK')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  targetTypeFilter === 'REVALIDATION_TASK'
                    ? theme.primary
                    : theme.backgroundElement,
                borderColor:
                  targetTypeFilter === 'REVALIDATION_TASK' ? theme.primary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: targetTypeFilter === 'REVALIDATION_TASK' ? '#FFFFFF' : theme.text },
              ]}
            >
              Biển cần kiểm tra lại
            </Text>
          </Pressable>
          </ScrollView>

          <View style={styles.searchContainer}>
            <AppInput
              accessibilityLabel="Tìm kiếm nhiệm vụ theo địa điểm"
              containerStyle={[
                styles.searchInputShell,
                { backgroundColor: theme.backgroundElement },
              ]}
              leadingIcon={
                <MaterialCommunityIcons color={theme.placeholder} name="magnify" size={18} />
              }
              onChangeText={setLocationSearch}
              placeholder="Tìm theo tên đường, phường, khu vực..."
              returnKeyType="search"
              testID="bounty-location-search-input"
              trailingIcon={
                locationSearch.length > 0 ? (
                  <Pressable
                    accessibilityLabel="Xóa tìm kiếm địa điểm"
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => setLocationSearch('')}
                  >
                    <MaterialCommunityIcons
                      color={theme.placeholder}
                      name="close-circle"
                      size={18}
                    />
                  </Pressable>
                ) : undefined
              }
              type="search"
              value={locationSearch}
            />
          </View>
          {hasReachedClaimLimit ? (
            <View
              accessibilityRole="alert"
              style={styles.claimLimitWarning}
              testID="claim-limit-warning"
            >
              <Text style={styles.claimLimitWarningText}>
                Chỉ có thể nhận tối đa 3 nhiệm vụ cùng 1 lúc
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Content list */}
      {activeTab === 'available' ? (
        targetTypeFilter === 'CANDIDATE_VALIDATION' ? (
          <CandidateQuestsList
            claimingTargetId={claimMutation.isPending ? selectedQuestToClaim?.targetId : null}
            coords={coords}
            isClaimLimitReached={hasReachedClaimLimit}
            isCoordsReady={isCoordsReady}
            onClaim={(q) => {
              if (!hasReachedClaimLimit) {
                setSelectedQuestToClaim(q);
              }
            }}
            onRefreshLocation={refreshLocation}
            refreshSignal={availableRefreshSignal}
            searchQuery={debouncedLocationSearch}
          />
        ) : (
          <RevalidationQuestsList
            claimingTargetId={claimMutation.isPending ? selectedQuestToClaim?.targetId : null}
            coords={coords}
            isClaimLimitReached={hasReachedClaimLimit}
            isCoordsReady={isCoordsReady}
            onClaim={(q) => {
              if (!hasReachedClaimLimit) {
                setSelectedQuestToClaim(q);
              }
            }}
            onRefreshLocation={refreshLocation}
            refreshSignal={availableRefreshSignal}
            searchQuery={debouncedLocationSearch}
          />
        )
      ) : isLoadingClaims && !myClaims ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
          <Text style={[styles.loadingText, { color: theme.placeholder }]}>
            Đang tải nhiệm vụ của bạn...
          </Text>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={activeClaims}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                color={theme.placeholder}
                name="clipboard-text-outline"
                size={48}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Chưa có nhiệm vụ đang làm
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.placeholder }]}>
                Hãy chuyển sang thẻ Có thể nhận để chọn biển báo bạn muốn đến xác thực.
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              colors={[theme.primary]}
              onRefresh={handleRefresh}
              refreshing={isRefetchingClaims}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item }) => (
            <ActiveQuestItemCard
              claim={item}
              isAbandoning={abandonMutation.isPending}
              onAbandon={handleAbandonClaim}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Confirmation Modal */}
      <QuestClaimConfirmModal
        loading={claimMutation.isPending}
        onClose={() => setSelectedQuestToClaim(null)}
        onConfirm={handleConfirmClaim}
        quest={selectedQuestToClaim}
        visible={Boolean(selectedQuestToClaim)}
      />

      {toastMessage && <AppToast message={toastMessage} onDismiss={() => setToastMessage(null)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    minHeight: moderateVerticalScale(52),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '700',
  },
  locationRefreshButton: {
    padding: 6,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    minHeight: moderateVerticalScale(44),
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.one,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabItem: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '700',
  },
  tabBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Rounded.round,
  },
  badgeCountText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  filterContainer: {
    flexShrink: 0,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: moderateVerticalScale(Spacing.two),
    paddingBottom: moderateVerticalScale(Spacing.one),
    gap: Spacing.one,
  },
  searchContainer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: moderateVerticalScale(Spacing.two),
  },
  claimLimitWarning: {
    marginHorizontal: Spacing.three,
    marginBottom: moderateVerticalScale(Spacing.two),
    paddingHorizontal: Spacing.three,
    paddingVertical: moderateVerticalScale(Spacing.two),
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  claimLimitWarningText: {
    fontFamily: Fonts.body,
    fontSize: 13,
    fontWeight: '600',
    color: '#B45309',
  },
  searchInputShell: {
    minHeight: moderateVerticalScale(42),
    borderRadius: Rounded.md,
  },
  chip: {
    paddingHorizontal: moderateScale(Spacing.two),
    paddingVertical: moderateVerticalScale(6),
    borderRadius: Rounded.round,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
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
});
