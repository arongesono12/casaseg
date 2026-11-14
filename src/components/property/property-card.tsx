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
  es: { badge: 'Destacada', sale: 'En venta' },
  fr: { badge: 'En vedette', sale: 'À vendre' },
  en: { badge: 'Featured', sale: 'For sale' },
});

const MAX_DOTS = 5;
const TITLE_LINES = 2;
const homeFallback = require('../../../assets/images/promotions/publish-home.jpg');
const interiorFallback = require('../../../assets/images/promotions/feature-home.jpg');

type PropertyCardProps = {
  property: Property;
  /** Quita el contenedor y deja que la fotografía ocupe toda la celda de Explorar. */
  borderless?: boolean;
  compact?: boolean;
  /** Fila de resultado para teléfonos; conserva el carrusel y el guardado. */
  horizontal?: boolean;
  /** Solo foto, título, precio con su modalidad y valoración: el resto está en el detalle. */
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
  const imageRadius = frame.width > 0 && frame.height > 0 ? Math.min(frame.width, frame.height) * 0.2 : radius.hero;
  const overlayInset = Math.ceil(imageRadius * 0.3) + 4;
  const amount = formatXaf(property.price, undefined, locale);
  const rentalUnit = formatXaf(property.price, property.priceType, locale).slice(amount.length);
  // La venta no lleva sufijo en el formateador; en la tarjeta mínima la modalidad tiene que verse.
  const unit = minimal && property.priceType === 'sale' ? ` · ${featured.sale}` : rentalUnit;
  const ratingLabel = `${property.reviewCount > 0 ? property.rating.toFixed(1) : '—'}${property.reviewCount && !compact ? ` (${property.reviewCount})` : ''}`;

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

          {!minimal && !horizontal && (property.isFeatured || property.legalStatus !== 'verified' || property.isOccupied) && (
            <View pointerEvents="none" style={styles.pill}>
              {property.isFeatured && (
                <View style={styles.featuredPill}>
                  <Star color="white" fill="white" size={12} />
                  <Text style={styles.featuredText}>{featured.badge}</Text>
                </View>
              )}
              {property.legalStatus !== 'verified' && (
                <LegalPill status={property.legalStatus} labels={{ verified: t('legalVerified'), pending: t('legalPending'), restricted: t('legalRestricted') }} />
              )}
              {property.isOccupied && (
                <View style={styles.occupiedPill}>
                  <Text style={styles.occupiedText}>{t('occupied')}</Text>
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

        {horizontal ? (
          <View style={styles.summaryHorizontal}>
            <Text numberOfLines={2} style={[styles.title, styles.titleHorizontal, { color: palette.text }]}>{property.title}</Text>
            <View style={styles.locationRating}>
              <Text numberOfLines={1} style={[styles.meta, styles.metaHorizontal, styles.locationHorizontal, { color: palette.textSecondary }]}>{property.location}</Text>
              <View style={styles.rating}>
                <Star color={palette.text} fill={palette.text} size={12} />
                <Text style={[styles.meta, styles.metaCompact, { color: palette.text }]}>{ratingLabel}</Text>
              </View>
            </View>
            <Text numberOfLines={1} style={[styles.meta, styles.metaHorizontal, { color: palette.textSecondary }]}>
              {t('beds', { count: String(property.bedrooms) })} · {property.area} m²
            </Text>
            {property.legalStatus !== 'verified' ? <LegalPill status={property.legalStatus} labels={{ verified: t('legalVerified'), pending: t('legalPending'), restricted: t('legalRestricted') }} /> : null}
            <Text numberOfLines={2} style={[styles.priceHorizontal, { color: palette.text }]}>{formatXaf(property.price, property.priceType, locale)}</Text>
          </View>
        ) : minimal ? (
          <View style={styles.summary}>
            {/* Siempre ocupa dos líneas: así precio y valoración quedan alineados en cada fila de la cuadrícula. */}
            <Text numberOfLines={2} style={[styles.title, styles.titleMinimal, compact && styles.titleCompact, { color: palette.text, minHeight: (compact ? textSize.sm : textSize.md).lineHeight * TITLE_LINES }]}>{property.title}</Text>
            <Text numberOfLines={1} style={[styles.meta, styles.priceMinimal, compact && styles.priceCompact, { color: palette.text }]}>
              <Text style={styles.priceAmount}>{amount}</Text>
              <Text style={{ color: palette.textSecondary }}>{unit}</Text>
            </Text>
            <View style={styles.rating}>
              <Star color={palette.text} fill={palette.text} size={compact ? 11 : 13} />
              <Text style={[styles.meta, compact && styles.metaCompact, { color: palette.text }]}>{ratingLabel}</Text>
            </View>
          </View>
        ) : <View style={styles.summary}>
          <View style={[styles.titleRow, compact && styles.titleRowCompact]}>
            <Text numberOfLines={2} style={[styles.title, compact && styles.titleCompact, { color: palette.text }]}>{property.title}</Text>
            <View style={styles.rating}>
              <Star color={palette.text} fill={palette.text} size={compact ? 11 : 13} />
              {/* En la cuadrícula de dos columnas el número de reseñas le quitaría sitio al título. */}
              <Text style={[styles.meta, compact && styles.metaCompact, { color: palette.text }]}>{ratingLabel}</Text>
            </View>
          </View>
          <Text numberOfLines={1} style={[styles.meta, compact && styles.metaCompact, { color: palette.textSecondary }]}>
            {t('beds', { count: String(property.bedrooms) })} · {t('baths', { count: String(property.bathrooms) })} · {property.area} m²
          </Text>
          {!compact && <Text numberOfLines={1} style={[styles.meta, { color: palette.textSecondary }]}>{property.location}</Text>}
          <Text numberOfLines={1} style={[styles.meta, styles.price, compact && styles.priceCompact, { color: palette.text }]}>
            <Text style={styles.priceAmount}>{amount}</Text>{unit}
          </Text>
        </View>}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={!onFavoriteChange ? `${t('saveProperty')}. ${t('signIn')}` : isSaved ? t('removeFavorite') : t('saveProperty')}
        accessibilityState={{ selected: isSaved }}
        android_ripple={iconRipple(48)}
        onPress={toggleSaved}
        style={({ pressed }) => [styles.favorite, horizontal ? { right: undefined, left: compact ? 70 : 90 } : { top: overlayInset, right: overlayInset }, { backgroundColor: palette.surface, opacity: pressed && !usesRipple ? 0.7 : 1 }]}
      >
        <Heart color={isSaved ? colors.favorite : palette.brandIcon} fill={isSaved ? colors.favorite : 'transparent'} filled={isSaved} size={22} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

export const PropertyCard = memo(PropertyCardComponent);

const styles = StyleSheet.create({
  cardShell: { position: 'relative', padding: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous' },
  cardShellBorderless: { padding: 0, borderWidth: 0, backgroundColor: 'transparent' },
  card: { gap: 8 },
  cardHorizontal: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  imageFrame: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.hero, borderCurve: 'continuous', overflow: 'hidden' },
  imageFrameCompact: { aspectRatio: 1 },
  imageFrameShort: { aspectRatio: 1.6 },
  imageFrameHorizontal: { width: 124, height: 160, aspectRatio: undefined },
  imageFrameHorizontalCompact: { width: 104, height: 156, aspectRatio: undefined },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  noPhotoText: { ...textSize.sm, fontFamily: fontFamily.medium },
  pill: { position: 'absolute', left: 12, top: 12, alignItems: 'flex-start', gap: 6 },
  featuredPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(3,7,18,0.82)' },
  featuredText: { ...textSize.xs, fontFamily: fontFamily.semibold, color: 'white' },
  occupiedPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.92)' },
  occupiedText: { ...textSize.xs, fontFamily: fontFamily.semibold, color: '#92400E' },
  favorite: { position: 'absolute', right: 12, top: 12, width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 9px rgba(13,46,73,0.13)' },
  verificationBadge: { position: 'absolute', width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', alignSelf: 'center', bottom: 12, flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { backgroundColor: 'white' },
  summary: { gap: 2, paddingHorizontal: 5, paddingBottom: 6 },
  summaryHorizontal: { flex: 1, minWidth: 0, paddingVertical: 7, paddingRight: 6, gap: 4 },
  locationRating: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  locationHorizontal: { flex: 1, minWidth: 0 },
  titleHorizontal: { flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch', ...textSize.md },
  metaHorizontal: { ...textSize.xs },
  priceHorizontal: { marginTop: 'auto', ...textSize.sm, fontFamily: fontFamily.bold, fontVariant: ['tabular-nums'] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // En la cuadrícula de dos columnas la valoración baja bajo el título: a su lado
  // dejaba tan poco ancho que las palabras se partían por la mitad.
  titleRowCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  title: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.semibold },
  titleCompact: { ...textSize.sm, flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' },
  titleMinimal: { flexGrow: 0, flexBasis: 'auto' },
  priceMinimal: { marginTop: 2, ...textSize.md },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontFamily: fontFamily.regular, ...textSize.sm, fontVariant: ['tabular-nums'] },
  metaCompact: { ...textSize.xs },
  price: { marginTop: 4, ...textSize.md },
  priceCompact: { ...textSize.sm },
  priceAmount: { fontFamily: fontFamily.bold },
});
