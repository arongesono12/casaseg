import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExploreMenu } from '@/components/explore-menu';
import { SearchOverlay } from '@/components/explore/search-overlay';
import { FilterSheet, type FilterSheetHandle } from '@/components/filter-sheet';
import { NotificationSheet } from '@/components/notification-sheet';
import { PromoCarousel } from '@/components/promotions/promo-carousel';
import { PropertyCard } from '@/components/property/property-card';
import { BedDouble, Bell, Building2, Door, FilterHorizontal, Grid2X2, Home, Map, Menu, Search, Sparkles, type AppIcon } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { propertyCategoryLabel, visibleCategoryFilters } from '@/features/properties/property-categories';
import { formatXaf } from '@/utils/formatters';
import { fetchFavorites, usesPublicCatalog } from '@/features/properties/api/property.queries';
import { useFavoriteMutation } from '@/features/properties/hooks/use-favorite-mutation';
import { useProfileId } from '@/features/auth/use-profile-id';
import { fetchUserSettings } from '@/features/auth/user-settings';
import { useFavoritesUserId } from '@/features/properties/hooks/use-favorites-user-id';
import { useInfiniteProperties, usePropertyCategories } from '@/features/properties/hooks/use-properties';
import { useTabsLayout } from '@/hooks/use-tabs-layout';
import { haptics } from '@/lib/haptics';
import { iconRipple, onBrandRipple, usesRipple } from '@/lib/press-feedback';
import { PROPERTY_GRID, propertyGridLayout } from '@/lib/property-grid';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { useExplorerStore } from '@/stores/explorer-store';
import type { Property } from '@/types';

const MAX_CONTENT_WIDTH = PROPERTY_GRID.maxWidth;
const HEADER_GUTTER = 16;
const LIST_PADDING = PROPERTY_GRID.gutter;
const GRID_GAP = PROPERTY_GRID.gap;
const headerCopy = defineCopy({
  es: { search: '¿Dónde buscas casa?', all: 'Todas', anyType: 'Cualquier tipo', anyPrice: 'Cualquier precio', upTo: 'Hasta {price}', heading: 'Viviendas para ti' },
  fr: { search: 'Où cherchez-vous ?', all: 'Toutes', anyType: 'Tout type', anyPrice: 'Tout prix', upTo: "Jusqu'à {price}", heading: 'Logements pour vous' },
  en: { search: 'Where are you looking?', all: 'All', anyType: 'Any type', anyPrice: 'Any price', upTo: 'Up to {price}', heading: 'Homes for you' },
});

const categoryIcons: Record<string, AppIcon> = { Todos: Grid2X2, Apartamentos: Building2, Casas: Home, Estudios: Door, Habitaciones: BedDouble, Especiales: Sparkles };

/** Pestaña de categoría con icono y subrayado, como la tira de categorías de la referencia. */
const CategoryTab = memo(function CategoryTab({ label, icon: Icon, selected, palette, onPress }: { label: string; icon: AppIcon; selected: boolean; palette: AppPalette; onPress: () => void }) {
  const handlePress = () => {
    haptics.selection();
    onPress();
  };
  const tone = selected ? palette.brandIcon : palette.textSecondary;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={handlePress}
      style={({ pressed }) => [styles.category, { borderBottomColor: selected ? palette.brandIcon : 'transparent' }, pressed && styles.pressed]}>
      <Icon color={tone} size={24} strokeWidth={selected ? 1.9 : 1.5} />
      <Text numberOfLines={1} style={[styles.categoryText, { color: tone }, selected && styles.categoryTextSelected]}>{label}</Text>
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
  const profileId = useProfileId();
  const userSettings = useQuery({ queryKey: ['user-settings', profileId], queryFn: () => fetchUserSettings(profileId!), enabled: Boolean(profileId) });
  const { palette } = useAppTheme();
  const { locale, t } = useI18n();
  const headerLabels = useCopy(headerCopy);
  const { width } = useWindowDimensions();
  const { contentWidth, phoneGrid, fontScale } = useTabsLayout();
  const narrowViewport = width < 420;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  // Dos viviendas por fila en teléfono; en tablet y web hasta cuatro columnas.
  const { columns, itemWidth } = propertyGridLayout(contentWidth, fontScale, phoneGrid);
  const useCompactCards = columns > 1;
  // Ancho fijo por celda: con flex:1 una última fila de un solo elemento se estiraría a todo el ancho.
  const filters = useExplorerStore((state) => state.filters);
  const showPromos = usesPublicCatalog(filters);
  const applyFilters = useExplorerStore((state) => state.applyFilters);
  const setCategory = useExplorerStore((state) => state.setCategory);
  const setViewMode = useExplorerStore((state) => state.setViewMode);
  const [searchOpen, setSearchOpen] = useState(false);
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

  const categories = useMemo(() => visibleCategoryFilters(categoriesQuery.data, filters.category), [categoriesQuery.data, filters.category]);
  const searchSummary = [
    filters.category === 'Todos' ? headerLabels.anyType : propertyCategoryLabel(filters.category, t, narrowViewport),
    filters.maxPrice ? headerLabels.upTo.replace('{price}', formatXaf(Number(filters.maxPrice), undefined, locale)) : headerLabels.anyPrice,
  ].join(' · ');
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
            <Pressable
              accessibilityLabel={t('menu')}
              accessibilityRole="button"
              accessibilityState={{ expanded: isMenuOpen }}
              android_ripple={iconRipple(44)}
              onPress={() => setIsMenuOpen(true)}
              style={({ pressed }) => [styles.iconButton, pressed && !usesRipple && styles.pressed]}
            ><Menu color={palette.text} size={22} /></Pressable>
            <View style={[styles.searchField, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              {/* La barra abre la búsqueda a pantalla completa de la referencia. */}
              <Pressable
                accessibilityRole="search"
                accessibilityLabel={`${headerLabels.search} ${searchSummary}`}
                onPress={() => setSearchOpen(true)}
                style={({ pressed }) => [styles.searchOpen, pressed && styles.pressed]}
              >
                <Search color={palette.text} size={20} strokeWidth={2} />
                <View style={styles.searchCopy}>
                  <Text numberOfLines={1} style={[styles.searchInput, { color: palette.text }]}>{filters.location || headerLabels.search}</Text>
                  <Text numberOfLines={1} style={[styles.searchSummary, { color: palette.textSecondary }]}>{searchSummary}</Text>
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('filtersTitle')} android_ripple={iconRipple(40)} onPress={() => sheetRef.current?.present()} style={({ pressed }) => [styles.searchFilter, { borderColor: palette.border }, pressed && !usesRipple && styles.pressed]}>
                <FilterHorizontal color={palette.text} size={18} />
              </Pressable>
            </View>
            {user ? <Pressable
              accessibilityLabel={t('notifications')}
              accessibilityRole="button"
              accessibilityState={{ expanded: isNotificationsOpen }}
              android_ripple={iconRipple(44)}
              onPress={() => setIsNotificationsOpen(true)}
              style={({ pressed }) => [styles.iconButton, pressed && !usesRipple && styles.pressed]}
            ><Bell color={palette.text} size={22} /></Pressable> : null}
          </View>
          <ScrollView accessibilityRole="tablist" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
            {categories.map((category) => (
              <CategoryTab
                key={category}
                label={category === 'Todos' ? headerLabels.all : propertyCategoryLabel(category, t, narrowViewport)}
                icon={categoryIcons[category] ?? Home}
                selected={filters.category === category}
                palette={palette}
                onPress={() => setCategory(category)}
              />
            ))}
          </ScrollView>
        </View>
      </View>

      <FlatList<Property>
        key={`explore-grid-${columns}`}
        data={properties}
        numColumns={columns}
        style={{ backgroundColor: palette.background }}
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
        contentContainerStyle={[styles.listContent, { paddingBottom: Platform.OS === 'android' ? 88 : 140 }]}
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
        <View style={styles.mapFill}>
          <Text style={styles.mapText}>{t('map')}</Text>
          <Map color={colors.onBrand} size={18} />
        </View>
      </Pressable> : null}

      <FilterSheet ref={sheetRef} />
      <ExploreMenu onClose={() => setIsMenuOpen(false)} visible={isMenuOpen} />
      {user ? <NotificationSheet userId={user.id} visible={isNotificationsOpen} onClose={() => setIsNotificationsOpen(false)} /> : null}
      <SearchOverlay
        visible={searchOpen}
        filters={filters}
        categories={categories}
        onClose={() => setSearchOpen(false)}
        onApply={(next) => { applyFilters(next); setSearchOpen(false); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2, boxShadow: '0 1px 2px rgba(0,0,0,0.06)' },
  headerContent: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: HEADER_GUTTER, paddingTop: 10, gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // Píldora flotante del buscador: sombra suave en vez de borde marcado.
  searchField: { flex: 1, minWidth: 0, minHeight: 56, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingLeft: 18, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: '0 3px 12px rgba(0,0,0,0.10)' },
  searchOpen: { flex: 1, minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchCopy: { flex: 1, minWidth: 0 },
  searchInput: { minWidth: 0, paddingVertical: 0, ...textSize.base, fontFamily: fontFamily.semibold },
  searchSummary: { ...textSize.xs, fontFamily: fontFamily.regular },
  searchFilter: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  categories: { flexDirection: 'row', gap: 24, paddingHorizontal: 4 },
  category: { minHeight: 56, minWidth: 48, alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 4, paddingBottom: 8, borderBottomWidth: 2 },
  categoryText: { ...textSize.xs, fontFamily: fontFamily.medium },
  categoryTextSelected: { fontFamily: fontFamily.semibold },
  listContent: { flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: LIST_PADDING, paddingTop: 20 },
  featuredHeading: { minHeight: 36, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  featuredTitle: { ...textSize.xxl, fontFamily: fontFamily.semibold, letterSpacing: -0.2, flex: 1 },
  listFooter: { paddingTop: 24, gap: 12 },
  gridRow: { gap: GRID_GAP },
  gridItem: { minWidth: 0 },
  separator: { height: 28 },
  pageLoader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  pageLoaderText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  // Píldora negra flotante, como el botón «Map» de la referencia.
  mapButton: { position: 'absolute', alignSelf: 'center', borderRadius: radius.pill, overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.24)' },
  mapFill: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand },
  mapText: { color: colors.onBrand, ...textSize.md, fontFamily: fontFamily.semibold },
  pressed: { opacity: 0.78 },
});
