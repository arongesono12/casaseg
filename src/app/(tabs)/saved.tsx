import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { PropertyCard } from '@/components/property/property-card';
import { ArrowLeft, Heart, Map } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
import { groupSavedByArea, type SavedCollection } from '@/features/properties/saved-collections';
import { useExplorerStore } from '@/stores/explorer-store';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { fetchFavorites } from '@/features/properties/api/property.queries';
import { useFavoriteMutation } from '@/features/properties/hooks/use-favorite-mutation';
import { useFavoritesUserId } from '@/features/properties/hooks/use-favorites-user-id';
import { useTabsLayout } from '@/hooks/use-tabs-layout';
import { PROPERTY_GRID, propertyGridLayout } from '@/lib/property-grid';
import { useProperties } from '@/features/properties/hooks/use-properties';
import { defaultPropertyFilters } from '@/features/properties/schemas/property-filters.schema';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { useProfileIdQuery } from '@/features/auth/use-profile-id';

const MAX_CONTENT_WIDTH = PROPERTY_GRID.maxWidth;
const LIST_PADDING = PROPERTY_GRID.gutter;
const GRID_GAP = PROPERTY_GRID.gap;
const COLLECTION_GAP = 24;

const savedCopy = defineCopy({
  es: { start: 'Tu colección empieza aquí', startBody: 'Guarda las viviendas que te interesen y vuelve a ellas cuando quieras.', homes: '{count} viviendas', home: '1 vivienda', other: 'Otras zonas', back: 'Volver a Guardados', map: 'Mapa' },
  fr: { start: 'Votre collection commence ici', startBody: 'Enregistrez les logements qui vous plaisent pour les retrouver quand vous le souhaitez.', homes: '{count} logements', home: '1 logement', other: 'Autres zones', back: 'Retour aux favoris', map: 'Carte' },
  en: { start: 'Your collection starts here', startBody: 'Save the homes you like and return to them whenever you want.', homes: '{count} homes', home: '1 home', other: 'Other areas', back: 'Back to Saved', map: 'Map' },
});

/** Fila de lista de la referencia (Wishlist): miniatura, nombre y recuento. */
function CollectionRow({ width, collection, label, caption, palette, onPress }: { width?: number; collection: SavedCollection; label: string; caption: string; palette: AppPalette; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${caption}`} onPress={onPress} style={({ pressed }) => [styles.collection, { width }, pressed && styles.pressed]}>
      <View style={[styles.collectionThumb, { backgroundColor: palette.subtle }]}>
        {collection.cover ? <Image source={{ uri: collection.cover }} cachePolicy="disk" contentFit="cover" style={StyleSheet.absoluteFill} /> : <Heart color={palette.textSecondary} size={24} />}
      </View>
      <View style={styles.collectionCopy}>
        <Text numberOfLines={1} style={[styles.collectionName, { color: palette.text }]}>{label}</Text>
        <Text style={[styles.collectionCaption, { color: palette.textSecondary }]}>{caption}</Text>
      </View>
    </Pressable>
  );
}

function PropertySeparator() {
  return <View style={styles.separator} />;
}

function CollectionSeparator() {
  return <View style={styles.collectionGap} />;
}

export default function SavedScreen() {
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { pastHero, onHeroLayout, onScroll } = useHeroScroll();
  const { t } = useI18n();
  const copy = useCopy(savedCopy);
  const { contentWidth, phoneGrid, fontScale } = useTabsLayout();
  const { columns, itemWidth } = propertyGridLayout(contentWidth, fontScale, phoneGrid);
  const collectionColumns = phoneGrid || fontScale > 1.3 ? 1 : contentWidth >= 1100 ? 3 : 2;
  const collectionWidth = Math.floor((Math.min(contentWidth, MAX_CONTENT_WIDTH) - LIST_PADDING * 2 - COLLECTION_GAP * (collectionColumns - 1)) / collectionColumns);
  // Ancho fijo por celda: con flex:1 una última fila de un solo elemento se estiraría a todo el ancho.
  const favoritesUserId = useFavoritesUserId();
  const userId = favoritesUserId ?? 'guest';
  const profile = useProfileIdQuery();
  const favorites = useQuery({ queryKey: propertyKeys.favorites(userId), queryFn: () => fetchFavorites(userId), enabled: Boolean(favoritesUserId) });
  const properties = useProperties(defaultPropertyFilters);
  const mutation = useFavoriteMutation(userId);
  const favoriteIds = useMemo(() => new Set(favorites.data ?? []), [favorites.data]);
  const saved = useMemo(() => (properties.data ?? []).filter((property) => favoriteIds.has(property.id)), [favoriteIds, properties.data]);
  // Sin colecciones en la base de datos, las listas son las zonas de los favoritos.
  const collections = useMemo(() => groupSavedByArea(saved), [saved]);
  const [openArea, setOpenArea] = useState<string | null>(null);
  const openCollection = collections.find((collection) => collection.area === openArea) ?? null;
  const applyFilters = useExplorerStore((state) => state.applyFilters);
  const setViewMode = useExplorerStore((state) => state.setViewMode);
  const areaLabel = (area: string) => area || copy.other;
  const countLabel = (count: number) => count === 1 ? copy.home : copy.homes.replace('{count}', String(count));
  const handleFavoriteChange = useCallback((propertyId: string, favorite: boolean) => mutation.mutate({ propertyId, favorite }), [mutation]);
  const renderProperty = useCallback<ListRenderItem<Property>>(
    ({ item }) => (
      <View style={[styles.gridItem, { width: itemWidth }]}>
        <PropertyCard borderless minimal={columns > 1} compact={columns > 1} property={item} isFavorite onFavoriteChange={handleFavoriteChange} />
      </View>
    ),
    [columns, handleFavoriteChange, itemWidth],
  );

  const listHeader = openCollection ? (
    <View style={[styles.header, { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 8 }]} onLayout={onHeroLayout}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.back} hitSlop={8} onPress={() => setOpenArea(null)} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <ArrowLeft color={palette.text} size={22} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{areaLabel(openCollection.area)}</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{countLabel(openCollection.items.length)}</Text>
    </View>
  ) : (
    <View style={[styles.header, { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 20 }]} onLayout={onHeroLayout}>
      <View style={styles.titleLine}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('saved')}</Text>
        {saved.length > 0 ? <View style={[styles.count, { backgroundColor: palette.brandSoft }]}><Text style={[styles.countText, { color: palette.brandText }]}>{saved.length}</Text></View> : null}
      </View>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{saved.length ? t('savedDetailFilled') : t('savedTitleEmpty')}</Text>
    </View>
  );

  if (!user) {
    return (
      <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
        <HeroStatusBar pastHero={false} />
        <ScrollView contentContainerStyle={[styles.guestScroll, Platform.OS === 'android' && styles.androidScrollEnd]} showsVerticalScrollIndicator={false}>
          <View style={[styles.header, styles.guestHeader, { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 20 }]}>
                  <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('saved')}</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{t('savedTitleEmpty')}</Text>
          </View>
          <View style={styles.guestContent}>
            <PremiumEmptyState icon={Heart} title={t('savedGuestTitle')} description={t('savedGuestBody')} actionLabel={t('signIn')} onAction={() => router.push('/(auth)/login')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Hasta saber quién es el usuario no se sabe qué ha guardado: sigue cargando, no está vacío.
  const isError = favorites.isError || properties.isError || (!favoritesUserId && profile.isError);
  const isLoading = !isError && (!favoritesUserId || favorites.isLoading || properties.isLoading);

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <HeroStatusBar pastHero={pastHero} />
      {openCollection ? (
        <FlatList
          key={`saved-grid-${columns}`}
          data={openCollection.items}
          keyExtractor={(item) => item.id}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
          contentContainerStyle={[styles.list, Platform.OS === 'android' && styles.androidScrollEnd]}
          onScroll={onScroll}
          scrollEventThrottle={16}
          renderItem={renderProperty}
          ItemSeparatorComponent={PropertySeparator}
          ListHeaderComponent={listHeader}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList
          key={`saved-collections-${collectionColumns}`}
          numColumns={collectionColumns}
          columnWrapperStyle={collectionColumns > 1 ? styles.collectionRow : undefined}
          data={isLoading || isError ? [] : collections}
          keyExtractor={(item) => item.area || 'other'}
          contentContainerStyle={[styles.list, Platform.OS === 'android' && styles.androidScrollEnd]}
          onScroll={onScroll}
          scrollEventThrottle={16}
          renderItem={({ item }) => <CollectionRow width={collectionColumns > 1 ? collectionWidth : undefined} collection={item} label={areaLabel(item.area)} caption={countLabel(item.items.length)} palette={palette} onPress={() => setOpenArea(item.area)} />}
          ItemSeparatorComponent={CollectionSeparator}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={isLoading
            ? <LoadingSkeleton variant="collection" label={t('savedLoadingTitle')} />
            : isError
              ? <PremiumErrorState title={t('savedErrorTitle')} description={t('savedErrorBody')} onRetry={() => { if (favoritesUserId) void favorites.refetch(); else void profile.refetch(); void properties.refetch(); }} />
              : <PremiumEmptyState icon={Heart} title={copy.start} description={copy.startBody} actionLabel={t('exploreProperties')} onAction={() => router.push('/(tabs)/explore')} />}
          showsVerticalScrollIndicator={false}
        />
      )}
      {openCollection ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.map}
          onPress={() => { applyFilters({ ...defaultPropertyFilters, location: openCollection.area }); setViewMode('map'); router.push('/map'); }}
          style={({ pressed }) => [styles.mapButton, { bottom: Platform.OS === 'ios' ? insets.bottom + 64 : 20 }, pressed && styles.pressed]}
        >
          <Text style={styles.mapText}>{copy.map}</Text>
          <Map color={colors.onBrand} size={18} />
        </Pressable>
      ) : null}
      {Platform.OS !== 'ios' && pastHero && <StatusBarScrim />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: LIST_PADDING, paddingBottom: 130, gap: 0 },
  guestScroll: { flexGrow: 1, paddingBottom: 100 },
  // NativeTabs ya reserva el área segura de la barra inferior en Android.
  androidScrollEnd: { paddingBottom: 24 },
  guestContent: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 20 },
  header: { paddingBottom: 24, gap: 6 },
  // Sin lista no hay padding lateral heredado: se alinea con el contenido de invitado.
  guestHeader: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 16 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...typography.display },
  count: { minWidth: 25, height: 25, borderRadius: 13, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  countText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  subtitle: { maxWidth: 530, ...typography.body },
  gridRow: { gap: GRID_GAP },
  gridItem: { minWidth: 0 },
  separator: { height: 28 },
  collectionRow: { gap: COLLECTION_GAP },
  collectionGap: { height: 16 },
  pressed: { opacity: 0.7 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  collection: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72 },
  collectionThumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  collectionCopy: { flex: 1, minWidth: 0, gap: 2 },
  collectionName: { ...textSize.md, fontFamily: fontFamily.semibold },
  collectionCaption: { ...textSize.sm, fontFamily: fontFamily.regular },
  mapButton: { position: 'absolute', alignSelf: 'center', minHeight: 44, borderRadius: radius.pill, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.brand, boxShadow: '0 4px 12px rgba(0,0,0,0.24)' },
  mapText: { color: colors.onBrand, ...textSize.md, fontFamily: fontFamily.semibold },
});
