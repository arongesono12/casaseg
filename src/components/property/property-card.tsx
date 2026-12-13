import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Heart, Home, Star, Verified } from '@/components/ui/icons';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, type ListRenderItem, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { LegalPill } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import { uniquePropertyImages } from '@/features/properties/property-images';
import { haptics } from '@/lib/haptics';
import { iconRipple, usesRipple } from '@/lib/press-feedback';
import { useAppTheme } from '@/providers/theme-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import type { Property } from '@/types';
import { formatXaf } from '@/utils/formatters';

const featuredCopy = defineCopy({
  es: { badge: 'Destacada', sale: 'En venta', occupied: 'Ocupada' },
  fr: { badge: 'En vedette', sale: 'À vendre', occupied: 'Occupé' },
  en: { badge: 'Featured', sale: 'For sale', occupied: 'Occupied' },
});

const MAX_DOTS = 5;
const homeFallback = require('../../../assets/images/promotions/publish-home.jpg');
const interiorFallback = require('../../../assets/images/promotions/feature-home.jpg');

type PropertyCardProps = {
  property: Property;
  /** Quita el contenedor y deja que la fotografía ocupe toda la celda de Explorar. */
  borderless?: boolean;
  compact?: boolean;
  /** Fila de resultado para teléfonos; conserva el carrusel y el guardado. */
  horizontal?: boolean;
  /** Compact presentation with title, location and price. */
  minimal?: boolean;
  shortViewport?: boolean;
  isFavorite?: boolean;
  onFavoriteChange?: (propertyId: string, favorite: boolean) => void;
};
type PropertyImageItem = { id: string; uri: string };

const PropertyCardImage = memo(function PropertyCardImage({ image, width, height, title, fallbackSource }: { image: PropertyImageItem; width: number; height: number; title: string; fallbackSource: number }) {
  const { t } = useI18n();
  return (
    <View style={{ width, height }}>
      <Image source={fallbackSource} contentFit="cover" style={StyleSheet.absoluteFill} />
      <Image
        source={{ uri: image.uri }}
        cachePolicy="disk"
        contentFit="cover"
        transition={180}
        style={StyleSheet.absoluteFill}
        accessibilityLabel={t('propertyImageLabel', { title })}
      />
    </View>
  );
});

/** Tarjeta del rediseño B: la foto manda, el texto va debajo sin caja. */
function PropertyCardComponent({ property, borderless = false, compact = false, horizontal = false, minimal = false, shortViewport = false, isFavorite, onFavoriteChange }: PropertyCardProps) {
  const router = useRouter();
  const { palette, resolvedMode } = useAppTheme();
  const { locale, t } = useI18n();
  const featured = useCopy(featuredCopy);
  const [activeImage, setActiveImage] = useState(0);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const images = useMemo<PropertyImageItem[]>(() => {
    const uniqueUrls = uniquePropertyImages(property.imageUrls);
    return uniqueUrls.map((uri) => ({ id: uri, uri }));
  }, [property.imageUrls]);

  const isSaved = isFavorite ?? false;
  const isVerified = property.legalStatus === 'verified' && property.ownershipVerificationStatus === 'approved';
  const imageRadius = compact ? radius.lg : radius.md;
  const overlayInset = Math.ceil(imageRadius * 0.3) + 4;
  const amount = formatXaf(property.price, undefined, locale);
  const rentalUnit = formatXaf(property.price, property.priceType, locale).slice(amount.length);
  // La venta no lleva sufijo en el formateador; en la tarjeta mínima la modalidad tiene que verse.
  const unit = minimal && property.priceType === 'sale' ? ` · ${featured.sale}` : rentalUnit;

  const onMomentumScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!frame.width) return;
    setActiveImage(Math.round(event.nativeEvent.contentOffset.x / frame.width));
  }, [frame.width]);

  const toggleSaved = useCallback(() => {
    if (!onFavoriteChange) {
      router.push('/(auth)/login');
      return;
    }
    const next = !isSaved;
    haptics.toggle(next);
    onFavoriteChange(property.id, next);
  }, [isSaved, onFavoriteChange, property.id, router]);

  const renderImage = useCallback<ListRenderItem<PropertyImageItem>>(
    ({ item }) => <PropertyCardImage image={item} width={frame.width} height={frame.height} title={property.title} fallbackSource={property.id === 'malabo-modern-1' ? homeFallback : interiorFallback} />,
    [frame.height, frame.width, property.id, property.title],
  );

  // El corazón va fuera del Pressable de la tarjeta, superpuesto: anidar un
  // botón dentro de otro es HTML inválido en web y confunde a los lectores de pantalla.
  return (
    <View style={[styles.cardShell, borderless ? styles.cardShellBorderless : { backgroundColor: palette.surface, borderColor: palette.border, boxShadow: resolvedMode === 'dark' ? '0 6px 16px rgba(0,0,0,0.32)' : '0 6px 16px rgba(17,59,94,0.11)' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('viewProperty', { title: property.title })}${isVerified ? `. ${t('verifiedByCasaseg')}` : ''}`}
        onPress={() => router.push({ pathname: '/property/[id]', params: { id: property.id } })}
        style={({ pressed }) => [styles.card, horizontal && styles.cardHorizontal, { opacity: pressed ? 0.92 : 1 }]}
      >
        <View
          style={[styles.imageFrame, compact && styles.imageFrameCompact, shortViewport && styles.imageFrameShort, horizontal && (compact ? styles.imageFrameHorizontalCompact : styles.imageFrameHorizontal), { backgroundColor: palette.subtle, borderRadius: imageRadius }]}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setFrame((previous) => previous.width === width && previous.height === height ? previous : { width, height });
          }}
        >
          {images.length === 0 ? (
            <View style={styles.noPhoto} accessibilityLabel={t('noPhotos')}>
              <Home color={palette.brandIcon} size={32} />
              <Text style={[styles.noPhotoText, { color: palette.textSecondary }]}>{t('noPhotos')}</Text>
            </View>
          ) : frame.width > 0 && (
            <FlatList
              data={images}
              style={StyleSheet.absoluteFill}
              horizontal
              pagingEnabled
              bounces={false}
              keyExtractor={(item) => item.id}
              initialNumToRender={1}
              maxToRenderPerBatch={2}
              windowSize={3}
              onMomentumScrollEnd={onMomentumScrollEnd}
              showsHorizontalScrollIndicator={false}
              renderItem={renderImage}
            />
          )}

          {!horizontal && (property.isFeatured || (!minimal && property.legalStatus !== 'verified') || property.isOccupied) && (
            <View pointerEvents="none" style={[styles.pill, compact && styles.pillCompact]}>
              {property.isFeatured && (
                <View style={styles.featuredPill}>
                  <Text style={styles.featuredText}>{featured.badge}</Text>
                </View>
              )}
              {!minimal && property.legalStatus !== 'verified' && (
                <LegalPill status={property.legalStatus} labels={{ verified: t('legalVerified'), pending: t('legalPending'), restricted: t('legalRestricted') }} />
              )}
              {property.isOccupied && (
                <View style={styles.occupiedPill}>
                  <Text style={styles.occupiedText}>{compact ? featured.occupied : t('occupied')}</Text>
                </View>
              )}
            </View>
          )}

          {images.length > 1 && (
            <View pointerEvents="none" style={styles.dots}>
              {images.slice(0, MAX_DOTS).map((image, index) => <View key={image.id} style={[styles.dot, index === Math.min(activeImage, MAX_DOTS - 1) && styles.dotActive]} />)}
            </View>
          )}
          {isVerified ? <View pointerEvents="none" style={[styles.verificationBadge, { left: overlayInset, bottom: overlayInset, backgroundColor: palette.surface }]}>
            <Verified color={palette.brandIcon} size={20} />
          </View> : null}
        </View>

        <View style={horizontal ? styles.summaryHorizontal : [styles.summary, borderless && styles.summaryFlush]}>
          <View style={styles.titleRow}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.title, horizontal ? styles.titleHorizontal : styles.titleMinimal, compact && styles.titleCompact, { color: palette.text }]}>{property.title.replace(/\s+/g, ' ').trim()}</Text>
            {property.reviewCount > 0 ? <View style={styles.rating} accessibilityLabel={t('ratingLabel', { rating: property.rating.toFixed(2), count: String(property.reviewCount) })}>
              <Star color={colors.warning} fill={colors.warning} size={13} />
              <Text style={[styles.ratingText, { color: palette.text }]}>{compact ? property.rating.toFixed(1) : `${property.rating.toFixed(2)} (${property.reviewCount})`}</Text>
            </View> : null}
          </View>
          <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.meta, compact && styles.metaCompact, { color: palette.textSecondary }]}>{property.location.replace(/\s+/g, ' ').trim()}</Text>
          <Text numberOfLines={compact ? 2 : 1} ellipsizeMode="tail" style={[styles.meta, styles.price, compact && styles.priceCompact, { color: palette.text }]}>
            <Text style={styles.priceAmount}>{amount}</Text><Text style={{ color: palette.textSecondary }}>{unit}</Text>
          </Text>
        </View>
      </Pressable>
      <View style={[styles.favorite, horizontal ? { right: undefined, left: compact ? 70 : 90 } : { top: overlayInset - 6, right: overlayInset - 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={!onFavoriteChange ? `${t('saveProperty')}. ${t('signIn')}` : isSaved ? t('removeFavorite') : t('saveProperty')}
          accessibilityState={{ selected: isSaved }}
          android_ripple={{ ...iconRipple(44), borderless: false }}
          onPress={toggleSaved}
          style={({ pressed }) => [styles.favoriteButton, { opacity: pressed && !usesRipple ? 0.7 : 1 }]}
        >
          {/* Corazón sobre la foto, sin círculo: blanco con relleno translúcido para leerse en cualquier imagen. */}
          <Heart color={isSaved ? colors.favorite : 'white'} fill={isSaved ? colors.favorite : 'rgba(0,0,0,0.35)'} filled={isSaved} size={26} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

export const PropertyCard = memo(PropertyCardComponent);

const styles = StyleSheet.create({
  cardShell: { position: 'relative', padding: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous' },
  cardShellBorderless: { padding: 0, borderWidth: 0, backgroundColor: 'transparent' },
  card: { gap: 8 },
  cardHorizontal: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  imageFrame: { width: '100%', aspectRatio: 1.05, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' },
  imageFrameCompact: { aspectRatio: 1 },
  imageFrameShort: { aspectRatio: 1.6 },
  imageFrameHorizontal: { width: 124, height: 160, aspectRatio: undefined },
  imageFrameHorizontalCompact: { width: 104, height: 156, aspectRatio: undefined },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  noPhotoText: { ...textSize.sm, fontFamily: fontFamily.medium },
  pill: { position: 'absolute', left: 12, top: 12, alignItems: 'flex-start', gap: 6 },
  pillCompact: { left: 8, top: 8 },
  featuredPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(3,7,18,0.82)' },
  featuredText: { ...textSize.xs, fontFamily: fontFamily.semibold, color: 'white' },
  occupiedPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.92)' },
  occupiedText: { ...textSize.xs, fontFamily: fontFamily.semibold, color: '#92400E' },
  favorite: { position: 'absolute', right: 12, top: 12, width: 44, height: 44, borderRadius: 22 },
  favoriteButton: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  verificationBadge: { position: 'absolute', width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', alignSelf: 'center', bottom: 12, flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { backgroundColor: 'white' },
  summary: { gap: 2, paddingHorizontal: 5, paddingBottom: 6 },
  summaryFlush: { paddingHorizontal: 0, paddingTop: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  ratingText: { ...textSize.sm, fontFamily: fontFamily.regular, fontVariant: ['tabular-nums'] },
  summaryHorizontal: { flex: 1, minWidth: 0, justifyContent: 'center', paddingVertical: 7, paddingRight: 6, gap: 4 },
  titleHorizontal: { flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch', ...textSize.md },
  // Sin `flex: 1`: en nativo anula el `flexBasis: 'auto'` de las variantes y el título queda con ancho cero.
  title: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, ...textSize.base, fontFamily: fontFamily.semibold },
  titleCompact: { ...textSize.sm, flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' },
  titleMinimal: { flexGrow: 0, flexBasis: 'auto' },
  meta: { fontFamily: fontFamily.regular, ...textSize.sm, fontVariant: ['tabular-nums'] },
  metaCompact: { ...textSize.xs },
  price: { marginTop: 4, ...textSize.base },
  priceCompact: { ...textSize.sm },
  priceAmount: { fontFamily: fontFamily.semibold },
});
