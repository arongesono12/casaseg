import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExploreMenu } from '@/components/explore-menu';
import { FilterSheet, type FilterSheetHandle } from '@/components/filter-sheet';
import { NotificationDropdown } from '@/components/notification-dropdown';
import { PromoCarousel } from '@/components/promotions/promo-carousel';
import { PropertyCard } from '@/components/property/property-card';
import { UserAvatar } from '@/components/user-avatar';
import { Bell, FilterHorizontal, Home, Map, Menu, Search, Sparkles } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { actionGradient, colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { propertyCategoryLabel } from '@/features/properties/property-categories';
import { fetchFavorites, usesPublicCatalog } from '@/features/properties/api/property.queries';
import { useFavoriteMutation } from '@/features/properties/hooks/use-favorite-mutation';
import { useProfileId } from '@/features/auth/use-profile-id';
import { useCurrentProfile } from '@/features/auth/use-current-profile';
import { fetchUserSettings } from '@/features/auth/user-settings';
import { useFavoritesUserId } from '@/features/properties/hooks/use-favorites-user-id';
import { useInfiniteProperties, usePropertyCategories } from '@/features/properties/hooks/use-properties';
import { haptics } from '@/lib/haptics';
import { iconRipple, onBrandRipple, pressRipple, usesRipple } from '@/lib/press-feedback';
import { responsiveGridColumns } from '@/lib/responsive-grid';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { useExplorerStore } from '@/stores/explorer-store';
import type { Property } from '@/types';

const MAX_CONTENT_WIDTH = 1180;
const HEADER_GUTTER = 20;
const LIST_PADDING = 20;
const GRID_GAP = 16;
// Ancho mínimo de tarjeta compacta; en tablet decide cuántas columnas caben (hasta 4).
const MIN_CARD_WIDTH = 150;
const MIN_GRID_COLUMNS = 2;
const headerCopy = defineCopy({
  es: { brand: 'CasasEG', search: 'Ciudad o zona', all: 'Todas', price: 'Precio', type: 'Tipo', more: 'Más', results: 'Viviendas disponibles', heading: 'Viviendas para ti' },
  fr: { brand: 'CasasEG', search: 'Ville ou quartier', all: 'Toutes', price: 'Prix', type: 'Type', more: 'Plus', results: 'Logements disponibles', heading: 'Logements pour vous' },
  en: { brand: 'CasasEG', search: 'City or area', all: 'All', price: 'Price', type: 'Type', more: 'More', results: 'Available homes', heading: 'Homes for you' },
});

/** Accesos a filtros frecuentes; la hoja mantiene los criterios avanzados. */
const QuickFilter = memo(function QuickFilter({ label, selected, palette, onPress }: { label: string; selected: boolean; palette: AppPalette; onPress: () => void }) {
  const handlePress = () => {
    haptics.selection();
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      android_ripple={pressRipple}
      onPress={handlePress}
      style={({ pressed }) => [styles.category, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: selected ? palette.brandSoft : palette.surface }, pressed && !usesRipple && styles.pressed]}>
      <Text numberOfLines={1} style={[styles.categoryText, { color: selected ? palette.brandText : palette.textSecondary }, selected && styles.categoryTextSelected]}>{label}</Text>
    </Pressable>
  );
});

const PropertyGridCard = memo(function PropertyGridCard({ property, compact, favorite, itemWidth, onFavoriteChange }: { property: Property; compact: boolean; favorite: boolean; itemWidth: number; onFavoriteChange?: (propertyId: string, favorite: boolean) => void }) {
  return (
    <View style={[styles.gridItem, { width: itemWidth }]}>
      <PropertyCard borderless minimal={compact} compact={compact} property={property} isFavorite={favorite} onFavoriteChange={onFavoriteChange} />
    </View>
  );
});

function PropertySeparator() {
  return <View style={styles.separator} />;
}

export default function ExploreScreen() {
  const router = useRouter();
  const sheetRef = useRef<FilterSheetHandle>(null);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const currentProfile = useCurrentProfile();
  const profileId = useProfileId();
  const userSettings = useQuery({ queryKey: ['user-settings', profileId], queryFn: () => fetchUserSettings(profileId!), enabled: Boolean(profileId) });
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const headerLabels = useCopy(headerCopy);
  const { width, fontScale } = useWindowDimensions();
  const narrowViewport = width < 420;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const displayName = currentProfile.data?.name ?? user?.name ?? '';
  // Dos viviendas por fila en teléfono; en tablet y web se adapta hasta cuatro columnas.
  const columns = width < 600 ? 2 : Math.max(MIN_GRID_COLUMNS, responsiveGridColumns(width, MAX_CONTENT_WIDTH, LIST_PADDING, GRID_GAP, fontScale, 4, MIN_CARD_WIDTH));
  const useCompactCards = columns > 1;
  // Ancho fijo por celda: con flex:1 una última fila de un solo elemento se estiraría a todo el ancho.
  const itemWidth = Math.floor((Math.min(width, MAX_CONTENT_WIDTH) - LIST_PADDING * 2 - GRID_GAP * (columns - 1)) / columns);
  const filters = useExplorerStore((state) => state.filters);
  const showPromos = usesPublicCatalog(filters);
  const applyFilters = useExplorerStore((state) => state.applyFilters);
  const resetFilters = useExplorerStore((state) => state.resetFilters);
  const setCategory = useExplorerStore((state) => state.setCategory);
  const setViewMode = useExplorerStore((state) => state.setViewMode);
  const [searchText, setSearchText] = useState(filters.location);
  useEffect(() => {
    return useExplorerStore.subscribe((state, previous) => {
      if (state.filters.location !== previous.filters.location) setSearchText(state.filters.location);
    });
  }, []);
  useEffect(() => {
    const value = searchText.trim();
    if (value === filters.location) return;
    const timer = setTimeout(() => applyFilters({ ...filters, location: value }), 350);
    return () => clearTimeout(timer);
  }, [applyFilters, filters, searchText]);
  const propertyQuery = useInfiniteProperties(filters, userSettings.data?.propertiesPerPage ?? 12);
  const categoriesQuery = usePropertyCategories();
  const { refetch: refetchCategories } = categoriesQuery;
  const hasFocused = useRef(false);
  useFocusEffect(useCallback(() => {
    if (hasFocused.current) void refetchCategories();
    else hasFocused.current = true;
  }, [refetchCategories]));
  useEffect(() => {
    if (categoriesQuery.isSuccess && filters.category !== 'Todos' && !categoriesQuery.data.includes(filters.category)) setCategory('Todos');
  }, [categoriesQuery.data, categoriesQuery.isSuccess, filters.category, setCategory]);
  const favoritesUserId = useFavoritesUserId();
  const favoritesQuery = useQuery({ queryKey: propertyKeys.favorites(favoritesUserId ?? 'guest'), queryFn: () => fetchFavorites(favoritesUserId!), enabled: Boolean(favoritesUserId) });
  const favoriteMutation = useFavoriteMutation(favoritesUserId ?? 'guest');
  const properties = useMemo(() => propertyQuery.data?.pages.flatMap((page) => page.items) ?? [], [propertyQuery.data?.pages]);

  const categoryLabel = filters.category === 'Todos' ? headerLabels.type : propertyCategoryLabel(filters.category, t, narrowViewport);
  const favoriteIds = useMemo(() => new Set(favoritesQuery.data ?? []), [favoritesQuery.data]);
  const handleFavoriteChange = useCallback((propertyId: string, favorite: boolean) => favoriteMutation.mutate({ propertyId, favorite }), [favoriteMutation]);
  const renderProperty = useCallback<ListRenderItem<Property>>(
    ({ item }) => <PropertyGridCard property={item} compact={useCompactCards} favorite={favoriteIds.has(item.id)} itemWidth={itemWidth} onFavoriteChange={user ? handleFavoriteChange : undefined} />,
    [favoriteIds, handleFavoriteChange, itemWidth, useCompactCards, user],
  );
  const openMap = useCallback(() => {
    setViewMode('map');
    router.push('/map');
  }, [router, setViewMode]);
  const didApplyMapPreference = useRef(false);
  useEffect(() => {
    if (didApplyMapPreference.current || !userSettings.data) return;
    didApplyMapPreference.current = true;
    if (userSettings.data.showMapByDefault) openMap();
  }, [openMap, userSettings.data]);
  const loadNextPage = useCallback(() => {
    if (propertyQuery.hasNextPage && !propertyQuery.isFetchingNextPage) void propertyQuery.fetchNextPage();
  }, [propertyQuery]);

  // La barra de pestañas nativa de iOS es translúcida y el contenido pasa por debajo.
  const mapBottom = Platform.OS === 'ios' ? insets.bottom + 64 : 20;

  return (
    <SafeAreaView collapsable={false} edges={['top']} style={[styles.safe, { backgroundColor: palette.surface }]}>
      <View style={[styles.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <View style={styles.headerContent}>
          <View style={styles.headerRow}>
            <View style={styles.identity}>
              {user ? <UserAvatar name={displayName} uri={currentProfile.data?.avatar ?? user.avatar} size={44} accessibilityLabel={t('menu')} onPress={() => setIsMenuOpen(true)} /> : <Pressable
              accessibilityLabel={t('menu')}
              accessibilityRole="button"
              accessibilityState={{ expanded: isMenuOpen }}
              android_ripple={iconRipple(48)}
              onPress={() => setIsMenuOpen(true)}
              style={({ pressed }) => [styles.iconButton, { borderColor: palette.border }, pressed && !usesRipple && styles.pressed]}
            ><Menu color={palette.brandIcon} size={21} /></Pressable>}
              <View style={styles.brandCopy}>
                <Text numberOfLines={1} style={[styles.brandName, { color: palette.text }]}>{headerLabels.brand}</Text>
                <Text numberOfLines={1} style={[styles.resultsLabel, { color: palette.textSecondary }]}>{headerLabels.results}</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              {user ? <Pressable
                accessibilityLabel={t('notifications')}
                accessibilityRole="button"
                accessibilityState={{ expanded: isNotificationsOpen }}
                android_ripple={iconRipple(48)}
                onPress={() => setIsNotificationsOpen(true)}
                style={({ pressed }) => [styles.iconButton, { borderColor: palette.border }, pressed && !usesRipple && styles.pressed]}
              ><Bell color={palette.brandIcon} size={21} /></Pressable> : null}
            </View>
          </View>
          <View style={[styles.searchField, { borderColor: palette.border, backgroundColor: palette.background }]}>
            <Search color={palette.brandIcon} size={20} />
            <TextInput
              accessibilityLabel={headerLabels.search}
              value={searchText}
              onChangeText={setSearchText}
              placeholder={headerLabels.search}
              placeholderTextColor={palette.textSecondary}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              style={[styles.searchInput, { color: palette.text }]}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={t('filtersTitle')} onPress={() => sheetRef.current?.present('location')} style={styles.searchFilter}>
              <FilterHorizontal color={palette.brandIcon} size={22} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickFilters}>
            <QuickFilter label={headerLabels.all} selected={showPromos} palette={palette} onPress={resetFilters} />
            <QuickFilter label={headerLabels.price} selected={Boolean(filters.maxPrice)} palette={palette} onPress={() => sheetRef.current?.present('price')} />
            <QuickFilter label={categoryLabel} selected={filters.category !== 'Todos'} palette={palette} onPress={() => sheetRef.current?.present('category')} />
            <QuickFilter label={headerLabels.more} selected={filters.availability !== 'all' || filters.sort !== 'recommended' || Boolean(filters.name)} palette={palette} onPress={() => sheetRef.current?.present('more')} />
          </ScrollView>
        </View>
      </View>

      <FlatList<Property>
        key={`explore-grid-${columns}`}
        data={properties}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        renderItem={renderProperty}
        ItemSeparatorComponent={PropertySeparator}
        initialNumToRender={3}
        maxToRenderPerBatch={4}
        windowSize={5}
        ListHeaderComponent={showPromos || properties.length ? <View>
          {showPromos ? <PromoCarousel gutter={LIST_PADDING} onOpenMap={openMap} /> : null}
          {properties.length ? <View style={styles.featuredHeading}><Text accessibilityRole="header" style={[styles.featuredTitle, { color: palette.text }]}>{headerLabels.heading}</Text></View> : null}
        </View> : undefined}
        ListEmptyComponent={propertyQuery.isLoading
          ? <PremiumEmptyState icon={Sparkles} title={t('exploreLoadingTitle')} description={t('exploreLoadingBody')} loading />
          : propertyQuery.isError
            ? <PremiumErrorState title={t('exploreErrorTitle')} description={t('propertyLoadError')} onRetry={() => void propertyQuery.refetch()} />
            : <PremiumEmptyState icon={Home} title={t('exploreEmptyTitle')} description={t('noPropertyResults')} actionLabel={t('changeFilters')} onAction={() => sheetRef.current?.present()} />}
        ListFooterComponent={propertyQuery.isFetchingNextPage ? <View style={styles.listFooter}>
          <View style={styles.pageLoader}><ActivityIndicator color={palette.brandIcon} /><Text style={[styles.pageLoaderText, { color: palette.textSecondary }]}>{t('loadingMoreProperties')}</Text></View>
        </View> : undefined}
        contentContainerStyle={[styles.listContent, { backgroundColor: palette.background, paddingBottom: Platform.OS === 'android' ? 88 : 140 }]}
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        contentInsetAdjustmentBehavior="automatic"
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.45}
        onRefresh={() => { void propertyQuery.refetch(); void refetchCategories(); }}
        refreshing={propertyQuery.isRefetching && !propertyQuery.isFetchingNextPage}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />

      {properties.length > 0 ? <Pressable accessibilityLabel={t('map')} accessibilityRole="button" android_ripple={onBrandRipple} onPress={openMap} style={({ pressed }) => [styles.mapButton, { bottom: mapBottom }, pressed && !usesRipple && styles.pressed]}>
        <LinearGradient colors={actionGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.mapGradient}>
          <Text style={styles.mapText}>{t('map')}</Text>
          <Map color={colors.onBrand} size={18} />
        </LinearGradient>
      </Pressable> : null}

      <FilterSheet ref={sheetRef} />
      <ExploreMenu onClose={() => setIsMenuOpen(false)} visible={isMenuOpen} />
      {user ? <NotificationDropdown userId={user.id} visible={isNotificationsOpen} onClose={() => setIsNotificationsOpen(false)} anchorRight={Math.max(LIST_PADDING, (width - MAX_CONTENT_WIDTH) / 2 + LIST_PADDING)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2 },
  headerContent: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: HEADER_GUTTER, paddingTop: 12, paddingBottom: 14, gap: 10 },
  headerRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandCopy: { flex: 1, minWidth: 0, gap: 1 },
  brandName: { fontFamily: fontFamily.bold, ...textSize.lg },
  resultsLabel: { fontFamily: fontFamily.regular, ...textSize.xs },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 48, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  searchField: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 0, ...textSize.md, fontFamily: fontFamily.regular },
  searchFilter: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  quickFilters: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  category: { minHeight: 44, minWidth: 68, maxWidth: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, borderWidth: 1, borderRadius: radius.pill, overflow: 'hidden' },
  categoryText: { maxWidth: '100%', flexShrink: 1, ...textSize.xs, fontFamily: fontFamily.medium },
  categoryTextSelected: { fontFamily: fontFamily.bold },
  listContent: { flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: LIST_PADDING, paddingTop: 18 },
  featuredHeading: { minHeight: 36, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  featuredTitle: { ...textSize.lg, fontFamily: fontFamily.bold, flex: 1 },
  listFooter: { paddingTop: 24, gap: 12 },
  gridRow: { gap: GRID_GAP },
  gridItem: { minWidth: 0 },
  separator: { height: 20 },
  pageLoader: { minHeight: 74, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  pageLoaderText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  mapButton: { position: 'absolute', alignSelf: 'center', borderRadius: radius.pill, overflow: 'hidden', boxShadow: '0 6px 16px rgba(15,23,42,0.28)' },
  mapGradient: { height: 48, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mapText: { color: colors.onBrand, ...textSize.md, fontFamily: fontFamily.bold },
  pressed: { opacity: 0.78 },
});
