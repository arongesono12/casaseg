import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
    ActivityIndicator,
    FlatList,
    Linking,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
    type ListRenderItem,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PropertyGallery } from "@/components/property/property-gallery";
import {
    AmenityChip,
    Badge,
    SecondaryButton,
    Section,
} from "@/components/property/detail/detail-parts";
import { detailCopy } from "@/components/property/detail/detail-copy";
import { ReservationCard } from "@/components/property/detail/reservation-card";
import { PropertyRatingSheet } from "@/components/property/detail/property-rating-sheet";
import { PropertyRatings } from "@/components/property/detail/property-ratings";
import { ratingCopy } from "@/components/property/detail/rating-copy";
import { CasasegLogo } from "@/components/ui/casaseg-logo";
import {
    ArrowLeft,
    ChevronRight,
    Clock,
    Heart,
    Home,
    MapPin,
    Share2,
    Star,
    TrendingUp,
} from "@/components/ui/icons";
import { PremiumButton } from "@/components/ui/premium";
import { UserAvatar } from "@/components/user-avatar";
import { colors, fontFamily, radius, textSize, touchTarget, typography, type AppPalette } from '@/constants/theme';
import { propertyKeys } from "@/features/properties/api/property.keys";
import { fetchFavorites } from "@/features/properties/api/property.queries";
import { useProfileId } from "@/features/auth/use-profile-id";
import { amenityLabel } from "@/features/properties/amenities";
import { useFavoriteMutation } from "@/features/properties/hooks/use-favorite-mutation";
import { useFavoritesUserId } from "@/features/properties/hooks/use-favorites-user-id";
import { useProperty } from "@/features/properties/hooks/use-properties";
import { AppErrorScreen } from "@/components/app-error-screen";
import { trackPropertyView } from "@/features/properties/property-views";
import { haptics } from "@/lib/haptics";
import { useAuth } from "@/providers/auth-context";
import { valuationCopy } from "@/features/properties/valuation-copy";
import { useCopy, useI18n } from "@/providers/i18n-context";
import { useAppTheme } from "@/providers/theme-context";
import { formatXaf } from "@/utils/formatters";

// Escala de espaciado de la pantalla: un solo margen lateral y un solo ritmo
// vertical entre bloques evitan que cada sección invente el suyo.
const gutter = 16;
const blockGap = 24;
const sheetOverlap = 28;

const blurhash = "LEHV6nWB2yk8pyo0adR*.7kCMdnj";
function normalizeImageUrl(value: string) {
  if (value.startsWith("//")) return `https:${value}`;
  return value.replace(/^http:/, "https:");
}

const HeroSlide = memo(function HeroSlide({
  uri,
  index,
  total,
  width,
  height,
  title,
  photosLabel,
  photoLabel,
  onOpen,
}: {
  uri: string;
  index: number;
  total: number;
  width: number;
  height: number;
  title: string;
  photosLabel: string;
  photoLabel: string;
  onOpen: (index: number) => void;
}) {
  const open = useCallback(() => onOpen(index), [index, onOpen]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${photosLabel} ${index + 1} / ${total}: ${title}`}
      onPress={open}
      style={{ width, height }}
    >
      <Image
        source={{ uri }}
        placeholder={{ blurhash }}
        cachePolicy="disk"
        contentFit="cover"
        transition={180}
        style={styles.heroImage}
        accessibilityLabel={`${title}, ${photoLabel}`}
      />
    </Pressable>
  );
});

export default function PropertyDetailScreen() {
  const { id, conversationId } = useLocalSearchParams<{
    id: string;
    conversationId?: string;
  }>();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette, resolvedMode } = useAppTheme();
  const { t, locale } = useI18n();
  const copy = detailCopy[locale];
  const ratingText = useCopy(ratingCopy);
  const valuationText = useCopy(valuationCopy);
  const { isAuthenticated } = useAuth();
  // owner_id guarda el uuid de Supabase; user.id es el id de Clerk.
  const profileId = useProfileId();
  const propertyQuery = useProperty(id);
  const property = propertyQuery.data;
  const propertyOwnerId = property?.ownerId;
  // Cuenta la visita en property_views igual que la web, una vez al día por visitante.
  useEffect(() => {
    if (!id || !propertyOwnerId) return;
    void trackPropertyView({ propertyId: id, ownerId: propertyOwnerId, viewerId: profileId });
  }, [id, profileId, propertyOwnerId]);
  const wide = width >= 900;
  const stackTrust = width < 360 || fontScale >= 1.5;
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [heroWidth, setHeroWidth] = useState(() =>
    Math.max(1, wide ? Math.min(width - 48, 760) : width),
  );
  const heroHeight = Math.round(wide ? heroWidth / (16 / 10) : Math.min(heroWidth / (4 / 3), height * 0.42));
  const favoritesUserId = useFavoritesUserId();
  const favorites = useQuery({
    queryKey: propertyKeys.favorites(favoritesUserId ?? "guest"),
    queryFn: () => fetchFavorites(favoritesUserId!),
    enabled: Boolean(favoritesUserId),
  });
  const favoriteMutation = useFavoriteMutation(favoritesUserId ?? "guest");
  const images = useMemo(() => {
    const uniqueImages = Array.from(
      new Set((property?.imageUrls ?? []).filter((uri) => uri.trim()).map(normalizeImageUrl)),
    );
    return uniqueImages;
  }, [property?.imageUrls]);
  const openGalleryAt = useCallback((index: number) => {
    setGalleryIndex(index);
    setGalleryVisible(true);
  }, []);
  const renderHeroImage = useCallback<ListRenderItem<string>>(
    ({ item, index }) => (
      <HeroSlide
        uri={item}
        index={index}
        total={images.length}
        width={heroWidth}
        height={heroHeight}
        title={property?.title ?? ""}
        photosLabel={t("photos")}
        photoLabel={t("photo", { count: String(index + 1) })}
        onOpen={openGalleryAt}
      />
    ),
    [heroHeight, heroWidth, images.length, openGalleryAt, property?.title, t],
  );

  if (propertyQuery.isLoading) {
    return <ScreenState palette={palette} label={t("loading")} loading />;
  }
  if (propertyQuery.isError) {
    return <AppErrorScreen kind="network" onRetry={() => void propertyQuery.refetch()} />;
  }
  if (!property) {
    return <AppErrorScreen kind="property" />;
  }

  const isFavorite = isAuthenticated && (favorites.data?.includes(property.id) ?? false);
  const isOwnProperty = Boolean(profileId) && profileId === property.ownerId;
  const numberLocale =
    locale === "fr" ? "fr-FR" : locale === "en" ? "en-US" : "es-GQ";
  const price = formatXaf(property.price, undefined, numberLocale);
  const priceUnit =
    property.priceType === "per_month"
      ? copy.perMonth
      : property.priceType === "per_night"
        ? copy.perNight
        : copy.salePrice;
  const category =
    property.priceType === "per_month"
      ? copy.longTerm
      : property.priceType === "per_night"
        ? copy.shortTerm
        : copy.sale;
  // Seguir una vivienda ocupada = tenerla en favoritos: al quedar libre llega el aviso.
  const actionLabel = isOwnProperty
    ? t("editProperty")
    : property.isOccupied
      ? isFavorite
        ? copy.notifyingWhenAvailable
        : copy.notifyWhenAvailable
      : copy.reserveVisit;
  const contactLabel = conversationId
    ? t("openConversation")
    : !isAuthenticated
      ? t("loginToContact")
      : copy.contactHost;

  const openPropertyChat = (intent?: 'visit') => router.push({
    pathname: "/chat/[conversationId]",
    params: { conversationId: conversationId ?? `property-${property.id}`, ...(intent ? { intent } : {}) },
  });

  const requestVisit = () => {
    if (!isAuthenticated) {
      router.push("/(auth)/login");
    } else if (isOwnProperty) {
      router.push({
        pathname: "/owner/property/[id]",
        params: { id: property.id },
      });
    } else if (property.isOccupied) {
      if (!isFavorite) toggleFavorite();
    } else {
      openPropertyChat('visit');
    }
  };

  const contactHost = () => {
    if (!isAuthenticated) router.push("/(auth)/login");
    else if (isOwnProperty)
      router.push({
        pathname: "/owner/property/[id]",
        params: { id: property.id },
      });
    else openPropertyChat();
  };

  const toggleFavorite = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    // Misma respuesta táctil que la tarjeta de propiedad: marcar favorito se
    // sentía distinto según se hiciera desde el listado o desde el detalle.
    const next = !isFavorite;
    haptics.toggle(next);
    favoriteMutation.mutate({ propertyId: property.id, favorite: next });
  };

  const shareProperty = () => {
    const webUrl = `https://casaseg.com/${locale}/property/${property.id}`;
    void Share.share({
      title: property.title,
      message: `${property.title}\n${webUrl}`,
      url: webUrl,
    });
  };

  const openMaps = () => {
    const query = property.coordinates
      ? `${property.coordinates.latitude},${property.coordinates.longitude}`
      : property.location;
    void Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    );
  };

  const verified = property.legalStatus === "verified";

  const updateHeroIndex = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setGalleryIndex(
      Math.min(
        Math.round(event.nativeEvent.contentOffset.x / heroWidth),
        images.length - 1,
      ),
    );
  };

  const reservationCard = (
    <ReservationCard
      palette={palette}
      price={price}
      priceUnit={priceUnit}
      property={property}
      showActions={wide}
      actionLabel={actionLabel}
      contactLabel={contactLabel}
      copy={copy}
      onAction={requestVisit}
      onContact={contactHost}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: wide ? 52 : 112 + insets.bottom },
        ]}
      >
        <View style={[styles.page, wide && styles.pageWide, wide && { paddingTop: insets.top + 12 }]}>
          <View style={[styles.content, wide && styles.contentWide]}>
            <View style={styles.mainColumn}>
              <View
                onLayout={(event) =>
                  setHeroWidth(Math.max(1, event.nativeEvent.layout.width))
                }
                style={[
                  styles.hero,
                  !wide && { height: heroHeight },
                  wide && styles.heroWide,
                  { backgroundColor: images.length ? palette.subtle : colors.brandDark },
                ]}
              >
                {images.length ? (
                  <FlatList
                    data={images}
                    style={StyleSheet.absoluteFill}
                    horizontal
                    pagingEnabled
                    bounces={false}
                    keyExtractor={(image) => image}
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={updateHeroIndex}
                    getItemLayout={(_, index) => ({
                      length: heroWidth,
                      offset: heroWidth * index,
                      index,
                    })}
                    renderItem={renderHeroImage}
                  />
                ) : (
                  <View style={styles.noPhoto}>
                    <Home color={colors.onBrand} size={38} />
                    <Text style={styles.noPhotoText}>{t('noPhotos')}</Text>
                  </View>
                )}
                {images.length > 0 && (
                  <LinearGradient
                    pointerEvents="none"
                    colors={["rgba(15,23,42,0.42)", "transparent"]}
                    style={styles.topShade}
                  />
                )}
                <HeroControls
                  top={wide ? 14 : insets.top + 8}
                  favorite={isFavorite}
                  favoritePending={favoriteMutation.isPending}
                  backLabel={t("back")}
                  shareLabel={copy.share}
                  favoriteLabel={!isAuthenticated ? `${t('saveProperty')}. ${t('signIn')}` : isFavorite ? t("removeFavorite") : t("saveProperty")}
                  onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/explore')}
                  onShare={shareProperty}
                  onFavorite={toggleFavorite}
                />
                {images.length > 0 && (
                  <View pointerEvents="none" style={[styles.imageCounter, !wide && styles.imageCounterOverSheet]}>
                    <Text style={styles.imageCounterText}>
                      {galleryIndex + 1} / {images.length}
                    </Text>
                  </View>
                )}
                {images.length > 1 && (
                  <View pointerEvents="none" style={[styles.dots, !wide && styles.dotsOverSheet]}>
                    {images.map((image, index) => (
                      <View
                        key={image}
                        style={[
                          styles.dot,
                          index === galleryIndex && styles.dotActive,
                        ]}
                      />
                    ))}
                  </View>
                )}
              </View>

              <View
                style={[
                  styles.sheet,
                  !wide && styles.sheetOverlap,
                  !wide && { backgroundColor: palette.background },
                ]}
              >
                <View style={styles.intro}>
                  <Text selectable style={[styles.title, { color: palette.text }]}>
                    {property.title}
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    {t("entireHome", { location: property.location })}
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    {t("beds", { count: String(property.bedrooms) })} ·{" "}
                    {t("baths", { count: String(property.bathrooms) })} ·{" "}
                    {property.area ? `${property.area} m²` : "—"}
                  </Text>
                  <View style={styles.badgeRow}>
                    <Badge
                      label={category}
                      backgroundColor={palette.brandSoft}
                      textColor={palette.brandText}
                    />
                    {property.isNew && (
                      <Badge
                        label={t("newBadge")}
                        backgroundColor={palette.brand}
                        textColor={colors.onBrand}
                      />
                    )}
                    <Badge
                      label={property.isOccupied ? t("occupied") : t("available")}
                      backgroundColor={
                        property.isOccupied
                          ? `${colors.warning}20`
                          : `${colors.success}1C`
                      }
                      textColor={property.isOccupied
                        ? (resolvedMode === 'dark' ? '#FCD34D' : '#92400E')
                        : (resolvedMode === 'dark' ? '#6EE7B7' : '#047857')}
                    />
                  </View>
                </View>

                {!wide && reservationCard}

                {/* Bloque de confianza del rediseño B: verificación, valoración y reseñas. */}
                <View style={[styles.trustSummary, stackTrust && styles.trustSummaryStacked, { borderColor: palette.border }]}>
                  <View style={[styles.trustCell, styles.trustCellWide, stackTrust && styles.trustCellStacked]}>
                    {verified ? (
                      <CasasegLogo width={26} />
                    ) : (
                      <Clock color={palette.textSecondary} size={20} />
                    )}
                    <Text style={[styles.trustLabel, { color: palette.text }]}>
                      {verified
                        ? t("verifiedByCasaseg")
                        : t(property.legalStatus === "pending" ? "legalPending" : "legalRestricted")}
                    </Text>
                  </View>
                  <View style={[styles.trustDivider, stackTrust && styles.trustDividerStacked, { backgroundColor: palette.border }]} />
                  {/* Tocar la estrella abre el formulario de valoración, como en la web. */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={ratingText.openRating}
                    onPress={() => setRatingOpen(true)}
                    style={({ pressed }) => [styles.trustCell, stackTrust && styles.trustCellStacked, pressed && styles.pressed]}
                  >
                    <Text style={[styles.trustValue, { color: palette.text }]}>
                      {property.reviewCount > 0 ? property.rating.toFixed(1) : ratingText.newListing}
                    </Text>
                    <View style={styles.stars}>
                      {[0, 1, 2, 3, 4].map((star) => (
                        <Star
                          key={star}
                          color={property.reviewCount > 0 ? colors.warning : palette.text}
                          fill={property.reviewCount > 0 && star < Math.round(property.rating) ? colors.warning : "transparent"}
                          size={11}
                        />
                      ))}
                    </View>
                  </Pressable>
                  <View style={[styles.trustDivider, stackTrust && styles.trustDividerStacked, { backgroundColor: palette.border }]} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={ratingText.openRating}
                    onPress={() => setRatingOpen(true)}
                    style={({ pressed }) => [styles.trustCell, stackTrust && styles.trustCellStacked, pressed && styles.pressed]}
                  >
                    <Text style={[styles.trustValue, { color: palette.text }]}>
                      {property.reviewCount}
                    </Text>
                    <Text style={[styles.trustLink, { color: palette.text }]}>
                      {t("reviewsLabel")}
                    </Text>
                  </Pressable>
                </View>

                <PropertyRatings propertyId={property.id} onRate={() => setRatingOpen(true)} />

                {/* Sin sello de "verificado": la app no guarda la verificación del propietario. */}
                <View style={[styles.hostRow, { borderBottomColor: palette.border }]}>
                  <UserAvatar
                    name={property.ownerName}
                    uri={property.ownerAvatar}
                    size={48}
                    onPress={() => router.push({ pathname: '/users/[id]', params: { id: property.ownerId } })}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={contactLabel}
                    onPress={contactHost}
                    style={({ pressed }) => [styles.hostContact, pressed && styles.pressed]}
                  >
                    <View style={styles.flex}>
                      <Text numberOfLines={1} style={[styles.hostName, { color: palette.text }]}>
                        {t("ownerBy", { name: property.ownerName })}
                      </Text>
                      <Text style={[styles.hostCaption, { color: palette.textSecondary }]}>
                        {contactLabel}
                      </Text>
                    </View>
                    <ChevronRight color={palette.textSecondary} size={22} />
                  </Pressable>
                </View>

                <Section title={t("description")} palette={palette}>
                  <Text
                    selectable
                    style={[styles.body, { color: palette.textSecondary }]}
                  >
                    {property.description || "—"}
                  </Text>
                </Section>

                <Section title={copy.amenities} palette={palette}>
                  {property.amenities.length ? (
                    <View style={styles.amenitiesGrid}>
                      {property.amenities.map((amenity) => (
                        <AmenityChip
                          key={amenity}
                          amenity={amenity}
                          label={amenityLabel(amenity, locale)}
                          palette={palette}
                        />
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.body, { color: palette.textSecondary }]}>
                      {copy.noAmenities}
                    </Text>
                  )}
                </Section>

                {/* La dirección ya aparece bajo el título: aquí solo la acción. */}
                <Section title={copy.locationTitle} palette={palette}>
                  <SecondaryButton
                    label={copy.maps}
                    onPress={openMaps}
                    palette={palette}
                    icon={<MapPin color={palette.brandIcon} size={19} />}
                  />
                  {/* Valoración automática (AVM) con comparables de la zona, como en la web. */}
                  <SecondaryButton
                    label={valuationText.open}
                    onPress={() => router.push({ pathname: "/property/valuation/[id]", params: { id: property.id } })}
                    palette={palette}
                    icon={<TrendingUp color={palette.brandIcon} size={19} />}
                  />
                  <Text style={[styles.valuationHint, { color: palette.textSecondary }]}>
                    {valuationText.openHint}
                  </Text>
                </Section>
              </View>
            </View>

            {wide && <View style={styles.aside}>{reservationCard}</View>}
          </View>
        </View>
      </ScrollView>

      {!wide && (
        <View
          style={[
            styles.ctaBar,
            {
              paddingBottom: Math.max(insets.bottom, 12),
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.ctaButtonWrap}>
            <PremiumButton label={actionLabel} onPress={requestVisit} />
          </View>
        </View>
      )}

      <PropertyGallery
        visible={galleryVisible}
        images={images}
        initialIndex={galleryIndex}
        title={property.title}
        onClose={() => setGalleryVisible(false)}
      />

      <PropertyRatingSheet
        visible={ratingOpen}
        property={property}
        onClose={() => setRatingOpen(false)}
      />
    </View>
  );
}

function ScreenState({
  palette,
  label,
  loading,
  actionLabel,
  onAction,
}: {
  palette: AppPalette;
  label: string;
  loading?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.center, { backgroundColor: palette.background }]}>
      {loading && <ActivityIndicator color={palette.brand} size="large" />}
      <Text selectable style={[styles.stateText, { color: palette.text }]}>
        {label}
      </Text>
      {actionLabel && onAction && (
        <SecondaryButton
          label={actionLabel}
          onPress={onAction}
          palette={palette}
        />
      )}
    </View>
  );
}

// Controles flotantes sobre la foto: claros en ambos temas porque se apoyan en
// la imagen, no en el fondo de la pantalla.
function HeroControls({
  top,
  favorite,
  favoritePending,
  backLabel,
  shareLabel,
  favoriteLabel,
  onBack,
  onShare,
  onFavorite,
}: {
  top: number;
  favorite: boolean;
  favoritePending: boolean;
  backLabel: string;
  shareLabel: string;
  favoriteLabel: string;
  onBack: () => void;
  onShare: () => void;
  onFavorite: () => void;
}) {
  return (
    <View style={[styles.controls, { top }]}>
      <GlassButton label={backLabel} onPress={onBack}>
        <ArrowLeft color={colors.text} size={22} />
      </GlassButton>
      <View style={styles.controlsEnd}>
        <GlassButton label={shareLabel} onPress={onShare}>
          <Share2 color={colors.text} size={21} />
        </GlassButton>
        <GlassButton label={favoriteLabel} onPress={onFavorite} disabled={favoritePending}>
          <Heart
            color={favorite ? colors.favorite : colors.text}
            fill={favorite ? colors.favorite : "transparent"}
            size={22}
          />
        </GlassButton>
      </View>
    </View>
  );
}

function GlassButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.glassButton,
        { opacity: disabled ? 0.6 : pressed ? 0.8 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  page: { width: "100%", maxWidth: 780, alignSelf: "center" },
  pageWide: { maxWidth: 1180, paddingHorizontal: 24 },
  content: { gap: 24 },
  contentWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 28,
    paddingBottom: 20,
  },
  mainColumn: { flex: 1, minWidth: 0 },
  hero: { overflow: "hidden" },
  heroWide: {
    aspectRatio: 16 / 10,
    borderRadius: radius.xl,
    borderCurve: "continuous",
  },
  heroImage: { width: "100%", height: "100%" },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  noPhotoText: { color: colors.onBrand, fontFamily: fontFamily.semibold, ...textSize.md },
  topShade: { position: "absolute", top: 0, left: 0, right: 0, height: 120 },
  controls: {
    position: "absolute",
    left: gutter,
    right: gutter,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlsEnd: { flexDirection: "row", alignItems: "center", gap: 10 },
  glassButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    boxShadow: "0 6px 16px rgba(15,23,42,0.18)",
  },
  imageCounter: {
    position: "absolute",
    right: 14,
    bottom: 14,
    minHeight: 30,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15,23,42,0.74)",
  },
  // En móvil la hoja de contenido tapa el borde inferior de la foto: se
  // elevan los indicadores para que no queden bajo ella.
  imageCounterOverSheet: { bottom: sheetOverlap + 14 },
  imageCounterText: {
    color: "white",
    ...textSize.xs,
    fontFamily: fontFamily.semibold,
    fontVariant: ["tabular-nums"],
  },
  dots: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 20,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dotsOverSheet: { bottom: sheetOverlap + 20 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.56)",
  },
  dotActive: { width: 20, backgroundColor: "white" },
  sheet: { paddingHorizontal: gutter, paddingTop: 16, gap: blockGap },
  sheetOverlap: {
    marginTop: -sheetOverlap,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderCurve: "continuous",
  },
  intro: { alignItems: "center", gap: 6 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 6 },
  title: { ...typography.title, textAlign: "center" },
  subtitle: { ...typography.body, textAlign: "center" },
  trustSummary: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  trustSummaryStacked: { flexDirection: "column", alignItems: "stretch" },
  trustCell: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4 },
  trustCellWide: { flex: 1.4 },
  trustCellStacked: { flex: 0, minHeight: 56, flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 8 },
  trustDivider: { width: StyleSheet.hairlineWidth, height: 38 },
  trustDividerStacked: { width: "100%", height: StyleSheet.hairlineWidth },
  trustLabel: { ...textSize.sm, fontFamily: fontFamily.semibold, textAlign: "center" },
  trustValue: { ...textSize.lg, fontFamily: fontFamily.bold, fontVariant: ["tabular-nums"] },
  trustLink: { fontFamily: fontFamily.regular, ...textSize.xs, textDecorationLine: "underline" },
  stars: { flexDirection: "row", gap: 1 },
  hostRow: { minHeight: 80, flexDirection: "row", alignItems: "center", gap: 14, borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 20 },
  hostContact: { flex: 1, minHeight: touchTarget, flexDirection: "row", alignItems: "center", gap: 8 },
  hostName: { ...textSize.md, fontFamily: fontFamily.semibold },
  hostCaption: { fontFamily: fontFamily.regular, ...textSize.sm },
  underline: { textDecorationLine: "underline" },
  pressed: { opacity: 0.72 },
  valuationHint: { fontFamily: fontFamily.regular, ...textSize.sm },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  location: { flex: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" },
  price: {
    ...textSize.xxl,
    fontFamily: fontFamily.extrabold,
    fontVariant: ["tabular-nums"],
  },
  priceUnit: { ...textSize.sm, fontFamily: fontFamily.semibold },
  facts: { flexDirection: "row", gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  body: { ...typography.body },
  amenitiesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 10,
    columnGap: 10,
  },
  aside: { width: 356 },
  ctaBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 78,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: gutter,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    boxShadow: "0 -8px 24px rgba(15,23,42,0.08)",
  },
  ctaButtonWrap: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 18,
  },
  stateText: {
    maxWidth: 420,
    textAlign: "center",
    ...textSize.md,
    fontFamily: fontFamily.bold,
  },
});
