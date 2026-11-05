import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExploreMenu } from '@/components/explore-menu';
import { FilterSheet, type FilterSheetHandle } from '@/components/filter-sheet';
import { NotificationDropdown } from '@/components/notification-dropdown';
import { PromoCarousel } from '@/components/promotions/promo-carousel';
import { PropertyCard } from '@/components/property/property-card';
import { UserAvatar } from '@/components/user-avatar';
import { BedDouble, Bell, Building2, Grid2X2, Home, Map, Menu, Search, Sparkles } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { actionGradient, colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { fetchFavorites, usesPublicCatalog } from '@/features/properties/api/property.queries';
import { useFavoriteMutation } from '@/features/properties/hooks/use-favorite-mutation';
import { useProfileId } from '@/features/auth/use-profile-id';
import { useCurrentProfile } from '@/features/auth/use-current-profile';
import { fetchUserSettings } from '@/features/auth/user-settings';
import { useFavoritesUserId } from '@/features/properties/hooks/use-favorites-user-id';
import { useInfiniteProperties } from '@/features/properties/hooks/use-properties';
import { haptics } from '@/lib/haptics';
import { iconRipple, onBrandRipple, pressRipple, usesRipple } from '@/lib/press-feedback';
import { responsiveGridColumns } from '@/lib/responsive-grid';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { useExplorerStore } from '@/stores/explorer-store';
import type { Property } from '@/types';

const categoryKeys = ['Todos', 'Apartamentos', 'Casas', 'Estudios'] as const;
type CategoryKey = (typeof categoryKeys)[number];
const categoryIcons = { Todos: Grid2X2, Apartamentos: Building2, Casas: Home, Estudios: BedDouble } as const;

const MAX_CONTENT_WIDTH = 1180;
const LIST_PADDING = 20;
const GRID_GAP = 16;
const headerCopy = defineCopy({
  es: { greeting: 'Hola,' },
  fr: { greeting: 'Bonjour,' },
  en: { greeting: 'Hello,' },
});

/** Pestaña de categoría del rediseño B: icono sobre la etiqueta y subrayado de marca. */
const CategoryTab = memo(function CategoryTab({ category, label, accessibilityLabel, selected, palette, onSelect, narrow }: { category: CategoryKey; label: string; accessibilityLabel: string; selected: boolean; palette: AppPalette; onSelect: (category: CategoryKey) => void; narrow: boolean }) {
  const Icon = categoryIcons[category];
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
      style={({ pressed }) => [styles.category, narrow && styles.categoryNarrow, { borderBottomColor: selected ? palette.brandIcon : 'transparent' }, pressed && !usesRipple && styles.pressed]}>
      <Icon color={selected ? palette.text : palette.textSecondary} size={22} />
      <Text style={[styles.categoryText, { color: selected ? palette.text : palette.textSecondary }, selected && styles.categoryTextSelected]}>{label}</Text>
    </Pressable>
  );
});

const PropertyGridCard = memo(function PropertyGridCard({ property, compact, shortViewport, favorite, itemWidth, onFavoriteChange }: { property: Property; compact: boolean; shortViewport: boolean; favorite: boolean; itemWidth: number; onFavoriteChange?: (propertyId: string, favorite: boolean) => void }) {
  return (
    <View style={[styles.gridItem, { width: itemWidth }]}>
      <PropertyCard compact={compact} shortViewport={shortViewport} property={property} isFavorite={favorite} onFavoriteChange={onFavoriteChange} />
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
  const narrowViewport = width <= 360;
  const shortViewport = height <= 640;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const displayName = currentProfile.data?.name ?? user?.name ?? '';
  const columns = userSettings.data?.defaultView === 'list' ? 1 : responsiveGridColumns(width, MAX_CONTENT_WIDTH, LIST_PADDING, GRID_GAP, fontScale, 4);
  const useCompactCards = columns > 1;
  // Ancho fijo por celda: con flex:1 una última fila de un solo elemento se estiraría a todo el ancho.
  const itemWidth = Math.floor((Math.min(width, MAX_CONTENT_WIDTH) - LIST_PADDING * 2 - GRID_GAP * (columns - 1)) / columns);
  const filters = useExplorerStore((state) => state.filters);
  const setCategory = useExplorerStore((state) => state.setCategory);
  const setViewMode = useExplorerStore((state) => state.setViewMode);
  const propertyQuery = useInfiniteProperties(filters, userSettings.data?.propertiesPerPage ?? 12);
  const favoritesUserId = useFavoritesUserId();
  const favoritesQuery = useQuery({ queryKey: propertyKeys.favorites(favoritesUserId ?? 'guest'), queryFn: () => fetchFavorites(favoritesUserId!), enabled: Boolean(favoritesUserId) });
  const favoriteMutation = useFavoriteMutation(favoritesUserId ?? 'guest');
  const properties = useMemo(() => propertyQuery.data?.pages.flatMap((page) => page.items) ?? [], [propertyQuery.data?.pages]);

  const categoryLabels = useMemo<Record<CategoryKey, string>>(
    () => ({ Todos: t('all'), Apartamentos: narrowViewport ? t('apartmentsShort') : t('apartments'), Casas: t('houses'), Estudios: t('studios') }),
    [narrowViewport, t],
  );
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
    <SafeAreaView collapsable={false} edges={['top']} style={[styles.safe, { backgroundColor: palette.surface }]}>
      <View style={[styles.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <View style={styles.headerContent}>
          <View style={styles.headerRow}>
            {user ? <View style={styles.identity}>
              <UserAvatar name={displayName} uri={currentProfile.data?.avatar ?? user.avatar} size={44} accessibilityLabel={t('menu')} onPress={() => setIsMenuOpen(true)} />
              <View style={styles.greetingCopy}>
                <Text style={[styles.greeting, { color: palette.textSecondary }]}>{headerLabels.greeting}</Text>
                <Text numberOfLines={1} style={[styles.userName, { color: palette.text }]}>{displayName}</Text>
              </View>
            </View> : <Pressable
              accessibilityLabel={t('menu')}
              accessibilityRole="button"
              accessibilityState={{ expanded: isMenuOpen }}
              android_ripple={iconRipple(48)}
              onPress={() => setIsMenuOpen(true)}
              style={({ pressed }) => [styles.iconButton, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && !usesRipple && styles.pressed]}
            ><Menu color={palette.text} size={21} /></Pressable>}
            <View style={styles.headerActions}>
              <Pressable
                accessibilityLabel={t('searchTitle')}
                accessibilityRole="button"
                android_ripple={iconRipple(48)}
                onPress={() => sheetRef.current?.present()}
                style={({ pressed }) => [styles.iconButton, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && !usesRipple && styles.pressed]}
              ><Search color={palette.text} size={21} /></Pressable>
              {user ? <Pressable
                accessibilityLabel={t('notifications')}
                accessibilityRole="button"
                accessibilityState={{ expanded: isNotificationsOpen }}
                android_ripple={iconRipple(48)}
                onPress={() => setIsNotificationsOpen(true)}
                style={({ pressed }) => [styles.iconButton, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && !usesRipple && styles.pressed]}
              ><Bell color={palette.text} size={21} /></Pressable> : null}
            </View>
          </View>
          <ScrollView accessibilityRole="tablist" contentContainerStyle={[styles.categories, narrowViewport && styles.categoriesNarrow]} horizontal showsHorizontalScrollIndicator={narrowViewport}>
            {categoryKeys.map((category) => (
              <CategoryTab key={category} category={category} label={categoryLabels[category]} accessibilityLabel={category === 'Apartamentos' ? t('apartments') : categoryLabels[category]} selected={category === filters.category} palette={palette} onSelect={setCategory} narrow={narrowViewport} />
            ))}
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
        // Con una búsqueda o un filtro activos, lo primero deben ser los resultados.
        ListHeaderComponent={usesPublicCatalog(filters) ? <PromoCarousel gutter={LIST_PADDING} onOpenMap={openMap} /> : undefined}
        ListEmptyComponent={propertyQuery.isLoading
          ? <PremiumEmptyState icon={Sparkles} title={t('exploreLoadingTitle')} description={t('exploreLoadingBody')} loading />
          : propertyQuery.isError
            ? <PremiumErrorState title={t('exploreErrorTitle')} description={t('propertyLoadError')} onRetry={() => void propertyQuery.refetch()} />
            : <PremiumEmptyState icon={Home} title={t('exploreEmptyTitle')} description={t('noPropertyResults')} actionLabel={t('changeFilters')} onAction={() => sheetRef.current?.present()} />}
        ListFooterComponent={propertyQuery.isFetchingNextPage ? <View style={styles.pageLoader}><ActivityIndicator color={palette.brandIcon} /><Text style={[styles.pageLoaderText, { color: palette.textSecondary }]}>{t('loadingMoreProperties')}</Text></View> : undefined}
        contentContainerStyle={[styles.listContent, { backgroundColor: palette.surface, paddingBottom: Platform.OS === 'android' ? 88 : 140 }]}
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        contentInsetAdjustmentBehavior="automatic"
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.45}
        onRefresh={() => void propertyQuery.refetch()}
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
  header: { borderBottomWidth: StyleSheet.hairlineWidth, boxShadow: '0 6px 12px -10px rgba(15,23,42,0.35)', zIndex: 2 },
  headerContent: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8 },
  headerRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  greetingCopy: { flex: 1, minWidth: 0 },
  greeting: { fontFamily: fontFamily.regular, ...textSize.xs },
  userName: { fontFamily: fontFamily.bold, ...textSize.md },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 48, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  categories: { flexGrow: 1, flexDirection: 'row', justifyContent: 'space-around', paddingTop: 8 },
  categoriesNarrow: { justifyContent: 'space-around' },
  // El desplazamiento horizontal conserva las etiquetas completas con texto grande y en francés.
  category: { flexGrow: 1, minWidth: 88, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 2, overflow: 'hidden' },
  categoryNarrow: { minWidth: 68, paddingHorizontal: 8 },
  categoryText: { ...textSize.sm, fontFamily: fontFamily.medium },
  categoryTextSelected: { fontFamily: fontFamily.bold },
  listContent: { flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: LIST_PADDING, paddingTop: 16 },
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
