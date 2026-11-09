import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExploreMenu } from '@/components/explore-menu';
import { FilterSheet, type FilterSheetHandle } from '@/components/filter-sheet';
import { NotificationDropdown } from '@/components/notification-dropdown';
import { PromoCarousel } from '@/components/promotions/promo-carousel';
import { PropertyCard } from '@/components/property/property-card';
import { UserAvatar } from '@/components/user-avatar';
import { Bell, Home, Map, Menu, Search, Sparkles } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { actionGradient, colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { propertyCategoryLabel, visibleCategoryFilters } from '@/features/properties/property-categories';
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
  es: { brand: 'CasasEG', search: 'Buscar viviendas, zonas o ciudad…', all: 'Ver todas' },
  fr: { brand: 'CasasEG', search: 'Chercher un logement, une zone ou une ville…', all: 'Tout voir' },
  en: { brand: 'CasasEG', search: 'Search homes, areas or cities…', all: 'View all' },
});

/** Filtro de texto; su anchura se adapta a categorías publicadas nuevas. */
const CategoryTab = memo(function CategoryTab({ category, label, accessibilityLabel, selected, palette, onSelect }: { category: string; label: string; accessibilityLabel: string; selected: boolean; palette: AppPalette; onSelect: (category: string) => void }) {
  const handlePress = () => {
    haptics.selection();
    onSelect(category);
  };

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      aria-selected={selected}
      android_ripple={pressRipple}
      onPress={handlePress}
      style={({ pressed }) => [styles.category, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: selected ? palette.brandSoft : palette.surface }, pressed && !usesRipple && styles.pressed]}>
      <Text numberOfLines={1} style={[styles.categoryText, { color: selected ? palette.brandText : palette.textSecondary }, selected && styles.categoryTextSelected]}>{label}</Text>
    </Pressable>
  );
});

const PropertyGridCard = memo(function PropertyGridCard({ property, compact, shortViewport, favorite, itemWidth, onFavoriteChange }: { property: Property; compact: boolean; shortViewport: boolean; favorite: boolean; itemWidth: number; onFavoriteChange?: (propertyId: string, favorite: boolean) => void }) {
  return (
    <View style={[styles.gridItem, { width: itemWidth }]}>
      <PropertyCard minimal compact={compact} shortViewport={shortViewport} property={property} isFavorite={favorite} onFavoriteChange={onFavoriteChange} />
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
  const { width, height, fontScale } = useWindowDimensions();
  const narrowViewport = width < 420;
  const shortViewport = height <= 640;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const displayName = currentProfile.data?.name ?? user?.name ?? '';
  // El Explore siempre es una cuadrícula de al menos dos tarjetas por fila, con cualquier
  // tamaño de texto del sistema y sea cual sea la vista guardada en Ajustes.
  const columns = Math.max(MIN_GRID_COLUMNS, responsiveGridColumns(width, MAX_CONTENT_WIDTH, LIST_PADDING, GRID_GAP, fontScale, 4, MIN_CARD_WIDTH));
  const useCompactCards = columns > 1;
  // Ancho fijo por celda: con flex:1 una última fila de un solo elemento se estiraría a todo el ancho.
  const itemWidth = Math.floor((Math.min(width, MAX_CONTENT_WIDTH) - LIST_PADDING * 2 - GRID_GAP * (columns - 1)) / columns);
  const filters = useExplorerStore((state) => state.filters);
  const showPromos = usesPublicCatalog(filters);
  const setCategory = useExplorerStore((state) => state.setCategory);
  const setViewMode = useExplorerStore((state) => state.setViewMode);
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

  const categoryKeys = useMemo(() => visibleCategoryFilters(categoriesQuery.data, filters.category), [categoriesQuery.data, filters.category]);
  const favoriteIds = useMemo(() => new Set(favoritesQuery.data ?? []), [favoritesQuery.data]);
  const handleFavoriteChange = useCallback((propertyId: string, favorite: boolean) => favoriteMutation.mutate({ propertyId, favorite }), [favoriteMutation]);
  const renderProperty = useCallback<ListRenderItem<Property>>(
    ({ item }) => <PropertyGridCard property={item} compact={useCompactCards} shortViewport={shortViewport && columns === 1} favorite={favoriteIds.has(item.id)} itemWidth={itemWidth} onFavoriteChange={user ? handleFavoriteChange : undefined} />,
    [columns, favoriteIds, handleFavoriteChange, itemWidth, shortViewport, useCompactCards, user],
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
    <SafeAreaView collapsable={false} edges={['top']} style={[styles.safe, { backgroundColor: colors.brand }]}>
      <LinearGradient colors={[colors.brand, colors.brandDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerRow}>
            {user ? <View style={styles.identity}>
              <UserAvatar name={displayName} uri={currentProfile.data?.avatar ?? user.avatar} size={44} accessibilityLabel={t('menu')} onPress={() => setIsMenuOpen(true)} />
              <View style={styles.greetingCopy}>
                <Text numberOfLines={1} style={styles.userName}>{t('greeting', { name: displayName.split(' ')[0] || displayName })}</Text>
                <Text numberOfLines={1} style={styles.greeting}>{t('guestGreeting')}</Text>
              </View>
            </View> : <View style={styles.identity}><Pressable
              accessibilityLabel={t('menu')}
              accessibilityRole="button"
              accessibilityState={{ expanded: isMenuOpen }}
              android_ripple={iconRipple(48)}
              onPress={() => setIsMenuOpen(true)}
              style={({ pressed }) => [styles.iconButton, styles.iconButtonOnHero, pressed && !usesRipple && styles.pressed]}
            ><Menu color={colors.onBrand} size={21} /></Pressable><Text style={styles.brandName}>{headerLabels.brand}</Text></View>}
            <View style={styles.headerActions}>
              {user ? <Pressable
                accessibilityLabel={t('notifications')}
                accessibilityRole="button"
                accessibilityState={{ expanded: isNotificationsOpen }}
                android_ripple={iconRipple(48)}
                onPress={() => setIsNotificationsOpen(true)}
                style={({ pressed }) => [styles.iconButton, styles.iconButtonOnHero, pressed && !usesRipple && styles.pressed]}
              ><Bell color={colors.onBrand} size={21} /></Pressable> : null}
            </View>
          </View>
          <Pressable accessibilityLabel={t('searchTitle')} accessibilityRole="button" onPress={() => sheetRef.current?.present()} style={({ pressed }) => [styles.searchField, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && styles.pressed]}>
            <Search color={palette.brandIcon} size={20} />
            <Text numberOfLines={1} style={[styles.searchPlaceholder, { color: palette.textSecondary }]}>{headerLabels.search}</Text>
          </Pressable>
          <ScrollView accessibilityRole="tablist" style={styles.categoriesScroller} contentContainerStyle={styles.categories} horizontal showsHorizontalScrollIndicator={false}>
            {categoryKeys.map((category) => (
              <CategoryTab key={category} category={category} label={propertyCategoryLabel(category, t, narrowViewport)} accessibilityLabel={propertyCategoryLabel(category, t)} selected={category === filters.category} palette={palette} onSelect={setCategory} />
            ))}
          </ScrollView>
        </View>
      </LinearGradient>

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
        // En el catálogo general, las novedades quedan visibles antes de la lista.
        // Las búsquedas y los filtros muestran primero sus resultados.
        ListHeaderComponent={showPromos || properties.length ? <>
          {showPromos ? <PromoCarousel gutter={LIST_PADDING} onOpenMap={openMap} /> : null}
          {properties.length ? <View style={styles.featuredHeading}><Text accessibilityRole="header" style={[styles.featuredTitle, { color: palette.text }]}>{t('featuredProperties')}</Text><Pressable accessibilityRole="button" onPress={() => sheetRef.current?.present()}><Text style={[styles.featuredAction, { color: palette.brandText }]}>{headerLabels.all}</Text></Pressable></View> : null}
        </> : undefined}
        ListEmptyComponent={propertyQuery.isLoading
          ? <PremiumEmptyState icon={Sparkles} title={t('exploreLoadingTitle')} description={t('exploreLoadingBody')} loading />
          : propertyQuery.isError
            ? <PremiumErrorState title={t('exploreErrorTitle')} description={t('propertyLoadError')} onRetry={() => void propertyQuery.refetch()} />
            : <PremiumEmptyState icon={Home} title={t('exploreEmptyTitle')} description={t('noPropertyResults')} actionLabel={t('changeFilters')} onAction={() => sheetRef.current?.present()} />}
        ListFooterComponent={propertyQuery.isFetchingNextPage ? <View style={styles.pageLoader}><ActivityIndicator color={palette.brandIcon} /><Text style={[styles.pageLoaderText, { color: palette.textSecondary }]}>{t('loadingMoreProperties')}</Text></View> : undefined}
        contentContainerStyle={[styles.listContent, { backgroundColor: palette.background, paddingBottom: Platform.OS === 'android' ? 88 : 140 }]}
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        contentInsetAdjustmentBehavior="automatic"
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.45}
        onRefresh={() => { void propertyQuery.refetch(); void refetchCategories(); }}
        refreshing={propertyQuery.isRefetching && !propertyQuery.isFetchingNextPage}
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
  header: { boxShadow: '0 8px 22px rgba(17,59,94,0.20)', zIndex: 2 },
  headerContent: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: HEADER_GUTTER, paddingTop: 12, paddingBottom: 14, gap: 10 },
  headerRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  greetingCopy: { flex: 1, minWidth: 0 },
  greeting: { fontFamily: fontFamily.medium, ...textSize.sm, color: 'rgba(255,255,255,0.84)' },
  userName: { fontFamily: fontFamily.bold, ...textSize.xl, color: colors.onBrand },
  brandName: { fontFamily: fontFamily.bold, ...textSize.lg, color: colors.onBrand },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 48, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  iconButtonOnHero: { borderColor: 'rgba(255,255,255,0.38)', backgroundColor: 'rgba(255,255,255,0.12)' },
  searchField: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: '0 5px 14px rgba(13,46,73,0.12)' },
  searchPlaceholder: { flex: 1, minWidth: 0, ...textSize.sm, fontFamily: fontFamily.regular },
  // La fila de categorías llega hasta los bordes de la pantalla: dentro del margen de la
  // cabecera, las píldoras y su sombra se cortaban en seco a 20 px de cada lado.
  // El relleno interior mantiene la primera y la última alineadas con el buscador.
  categoriesScroller: { marginHorizontal: -HEADER_GUTTER },
  categories: { flexDirection: 'row', gap: 8, paddingHorizontal: HEADER_GUTTER, paddingVertical: 4 },
  category: { minHeight: 44, minWidth: 68, maxWidth: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, borderWidth: 1, borderRadius: radius.pill, overflow: 'hidden', boxShadow: '0 3px 9px rgba(13,46,73,0.10)' },
  categoryText: { maxWidth: '100%', flexShrink: 1, ...textSize.xs, fontFamily: fontFamily.medium },
  categoryTextSelected: { fontFamily: fontFamily.bold },
  listContent: { flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: LIST_PADDING, paddingTop: 18 },
  featuredHeading: { minHeight: 36, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  featuredTitle: { ...textSize.lg, fontFamily: fontFamily.bold, flex: 1 },
  featuredAction: { ...textSize.xs, fontFamily: fontFamily.semibold },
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
