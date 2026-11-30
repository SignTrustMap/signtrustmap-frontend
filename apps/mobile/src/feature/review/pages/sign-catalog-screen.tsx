import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/button';
import { ImageInspectionModal } from '@/components/image-inspection-modal';
import { VirtualList } from '@/components/virtual-list';
import { Fonts, Rounded, Spacing } from '@/constants/theme';
import { useGetCatalog, useRefreshCatalog } from '@/feature/review/hooks/use-review';
import { ReviewBottomTabs } from '@/feature/review/components/review-bottom-tabs';
import { type CatalogSign } from '@/api/reviews/catalog';
import {
  getCanonicalSignFallbackUrl,
  resolveCatalogSignImageUrl,
} from '@/api/reviews/review-workflow';
import { useBackButton } from '@/hooks/use-back-button';
import { useTheme } from '@/hooks/use-theme';
import { useWorkRoute } from '@/hooks/use-work-route';

type CatalogFilter = 'all' | number;

function categoryColor(code: string) {
  const normalized = code.toUpperCase();
  if (normalized.includes('WARN') || normalized.includes('DANGER')) {
    return { background: '#FDE8E7', text: '#B42318' };
  }
  if (normalized.includes('GUIDE') || normalized.includes('INFO')) {
    return { background: '#DCFCE7', text: '#167A3D' };
  }
  if (normalized.includes('PROHIB')) return { background: '#FEE2E2', text: '#B91C1C' };
  if (normalized.includes('REGUL')) return { background: '#DDEBFF', text: '#175CD3' };
  return { background: '#F0E7FE', text: '#6938B8' };
}

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function SignCard({
  sign,
  onInspect,
}: {
  sign: CatalogSign;
  onInspect?: (url: string, title: string, subtitle?: string) => void;
}) {
  const theme = useTheme();
  const colors = categoryColor(sign.category?.code || sign.signCode || '');
  const [imageError, setImageError] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);

  const primaryUrl = resolveCatalogSignImageUrl(sign.representativeImageKey, sign.signCode);
  const fallbackUrl = getCanonicalSignFallbackUrl(sign.signCode);
  const activeUrl = triedFallback ? fallbackUrl : primaryUrl;
  const hasValidUrl = Boolean(activeUrl) && !imageError;

  useEffect(() => {
    setImageError(false);
    setTriedFallback(false);
  }, [sign.id, sign.representativeImageKey, sign.signCode]);

  const handleImageError = () => {
    if (!triedFallback && fallbackUrl && primaryUrl !== fallbackUrl) {
      setTriedFallback(true);
    } else {
      setImageError(true);
    }
  };

  const handlePress = () => {
    if (hasValidUrl && onInspect) {
      onInspect(
        activeUrl,
        sign.nameVi || sign.nameEn,
        [sign.signCode, sign.nameEn || sign.description].filter(Boolean).join(' · '),
      );
    }
  };

  const secondaryText =
    (sign.nameEn && sign.nameEn !== sign.nameVi ? sign.nameEn : '') ||
    sign.description ||
    sign.signCode;

  return (
    <Pressable
      accessibilityLabel={`Xem biển báo ${sign.nameVi || sign.nameEn}`}
      accessibilityRole="button"
      onPress={handlePress}
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
    >
      <View style={[styles.imageShell, { backgroundColor: theme.neutral }]}>
        {hasValidUrl ? (
          <Image
            accessibilityLabel={`${sign.nameVi || sign.nameEn} ví dụ`}
            contentFit="contain"
            onError={handleImageError}
            recyclingKey={`${sign.id}:${activeUrl}`}
            source={{ uri: activeUrl }}
            style={styles.signImage}
          />
        ) : null}
      </View>
      <View style={styles.cardCopy}>
        <View style={styles.badgeRow}>
          {sign.signCode ? (
            <View style={styles.codeBadge}>
              <Text style={styles.codeBadgeLabel}>{sign.signCode}</Text>
            </View>
          ) : null}
          <View style={[styles.categoryBadge, { backgroundColor: colors.background }]}>
            <Text style={[styles.categoryBadgeLabel, { color: colors.text }]} numberOfLines={1}>
              {((sign.category as any)?.nameVi || sign.category?.nameEn || '').toUpperCase()}
            </Text>
          </View>
        </View>
        <Text numberOfLines={2} style={[styles.signName, { color: theme.text }]}>
          {sign.nameVi || sign.nameEn}
        </Text>
        <Text numberOfLines={2} style={[styles.signDescription, { color: theme.textSecondary }]}>
          {secondaryText}
        </Text>
      </View>
    </Pressable>
  );
}

export function SignCatalogScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const targetRole = role === 'surveyor' || role === 'reviewer' ? role : 'driver';
  const targetWorkRoute = useWorkRoute('/work', { currentRole: targetRole });
  useBackButton(targetWorkRoute);

  const [activeCategory, setActiveCategory] = useState<CatalogFilter>('all');
  const [search, setSearch] = useState('');
  const [inspectPhoto, setInspectPhoto] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const { data: catalog, isPending: isLoading, error: catalogError } = useGetCatalog();
  const { mutateAsync: refreshCatalog, isPending: isRefreshing } = useRefreshCatalog();
  const didSyncOnMountRef = useRef(false);
  const categories = catalog?.categories ?? [];
  const catalogSigns = useMemo(
    () => (catalog?.signs ?? []).filter((s) => s.isActive !== false),
    [catalog],
  );
  const error = catalogError?.message;

  useEffect(() => {
    if (didSyncOnMountRef.current || !refreshCatalog) return;
    didSyncOnMountRef.current = true;
    void Promise.resolve(refreshCatalog()).catch(() => {});
  }, [refreshCatalog]);

  const handleRefresh = async () => {
    try {
      await refreshCatalog();
    } catch {
      // Handled by query client state
    }
  };

  const filteredSigns = useMemo(() => {
    const query = normalizeSearch(search);

    return catalogSigns
      .filter((sign) => {
        const matchesCategory = activeCategory === 'all' || sign.categoryId === activeCategory;
        const searchableText = normalizeSearch(
          `${sign.signCode ?? ''} ${sign.nameVi ?? ''} ${sign.nameEn ?? ''} ${sign.description ?? ''}`,
        );

        return matchesCategory && (!query || searchableText.includes(query));
      })
      .sort((a, b) => (a.signCode || '').localeCompare(b.signCode || ''));
  }, [activeCategory, catalogSigns, search]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View
          style={[
            styles.header,
            { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border },
          ]}
        >
          <AppButton
            accessibilityLabel="Quay lại"
            hitSlop={Spacing.one}
            onPress={() => router.replace(targetWorkRoute)}
            style={styles.backButton}
            variant="ghost"
          >
            <SymbolView
              name={{ android: 'arrow_back', ios: 'chevron.left', web: 'arrow_back' }}
              size={22}
              tintColor={theme.text}
            />
          </AppButton>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Tra cứu biển báo</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.container}>
          <View style={styles.controlsShell}>
            <View
              style={[
                styles.searchShell,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            >
              <SymbolView
                name={{ android: 'search', ios: 'magnifyingglass', web: 'search' }}
                size={19}
                tintColor={theme.placeholder}
              />
              <TextInput
                accessibilityLabel="Tìm kiếm biển báo"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setSearch}
                placeholder="Tìm kiếm biển báo..."
                placeholderTextColor={theme.placeholder}
                returnKeyType="search"
                style={[styles.searchInput, { color: theme.text }]}
                value={search}
              />
            </View>

            <ScrollView
              contentContainerStyle={styles.filters}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {[
                { id: 'all' as const, label: 'Tất cả biển báo' },
                ...categories.map((c) => ({
                  id: c.id,
                  label: (c as any).nameVi || c.nameEn,
                })),
              ].map((category) => {
                const selected = activeCategory === category.id;

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={category.id}
                    onPress={() => setActiveCategory(category.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: selected ? theme.primary : theme.backgroundElement,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.filterLabel, { color: selected ? theme.onPrimary : theme.text }]}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <VirtualList<CatalogSign>
            contentContainerStyle={styles.listContent}
            data={filteredSigns}
            emptyDescription="Thử tìm theo tên, mô tả hoặc danh mục khác."
            emptyTitle="Không tìm thấy biển báo"
            estimatedItemSize={270}
            isLoading={isLoading}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              error ? (
                <View style={styles.emptyState}>
                  <Text accessibilityRole="alert" style={[styles.emptyTitle, { color: theme.text }]}>
                    Không thể tải danh mục
                  </Text>
                  <Text style={[styles.emptyCopy, { color: theme.textSecondary }]}>{error}</Text>
                </View>
              ) : undefined
            }
            numColumns={2}
            refreshControl={
              <RefreshControl
                colors={[theme.primary]}
                onRefresh={handleRefresh}
                refreshing={isRefreshing}
                tintColor={theme.primary}
              />
            }
            renderItem={({ item }) => (
              <SignCard
                onInspect={(url, title, subtitle) => setInspectPhoto({ url, title, subtitle })}
                sign={item}
              />
            )}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </SafeAreaView>
      {!role || role === 'reviewer' ? <ReviewBottomTabs activeTab="catalog" /> : null}
      <ImageInspectionModal
        imageUrl={inspectPhoto?.url}
        onClose={() => setInspectPhoto(null)}
        subtitle={inspectPhoto?.subtitle}
        title={inspectPhoto?.title}
        visible={Boolean(inspectPhoto)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.half,
  },
  backButton: { width: 48, height: 48, minHeight: 48, paddingHorizontal: 0, paddingVertical: 0 },
  headerTitle: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 18,
    fontWeight: 800,
    lineHeight: 24,
    textAlign: 'center',
  },
  headerSpacer: { width: 48 },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  controlsShell: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
  },
  listContent: {
    paddingHorizontal: Spacing.half,
    paddingBottom: Spacing.six,
  },
  searchShell: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Rounded.lg,
    paddingHorizontal: Spacing.two,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.one,
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  filters: { gap: Spacing.one, paddingRight: Spacing.two },
  filterChip: {
    minHeight: 34,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 17,
    paddingHorizontal: Spacing.two,
  },
  filterLabel: { fontFamily: Fonts.body, fontSize: 11, fontWeight: 700 },
  card: {
    flex: 1,
    margin: Spacing.half,
    minHeight: 262,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: Rounded.lg,
    padding: Spacing.one,
    shadowColor: '#0C5963',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  imageShell: {
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: Rounded.md,
  },
  signImage: { width: '100%', height: '100%' },
  cardCopy: { gap: Spacing.half, paddingTop: Spacing.one },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  codeBadge: {
    borderRadius: Rounded.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#FEE2E2',
  },
  codeBadgeLabel: {
    fontFamily: Fonts.body,
    fontSize: 9,
    fontWeight: 900,
    color: '#B91C1C',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    borderRadius: Rounded.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
    flexShrink: 1,
  },
  categoryBadgeLabel: { fontFamily: Fonts.body, fontSize: 8, fontWeight: 900, letterSpacing: 0.35 },
  signName: { fontFamily: Fonts.body, fontSize: 15, fontWeight: 800, lineHeight: 20 },
  signDescription: { fontFamily: Fonts.body, fontSize: 11, fontWeight: 500, lineHeight: 15 },
  emptyState: { alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.six },
  loading: { paddingVertical: Spacing.six },
  emptyTitle: { fontFamily: Fonts.body, fontSize: 18, fontWeight: 800 },
  emptyCopy: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
