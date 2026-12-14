import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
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
import { detailCopy } from "@/components/property/detail/detail-copy";
import { LegalInfo } from "@/components/property/detail/legal-info";
import { ReservationCard } from "@/components/property/detail/reservation-card";
import { PropertyRatingSheet } from "@/components/property/detail/property-rating-sheet";
import { PropertyRatings } from "@/components/property/detail/property-ratings";
import { ratingCopy } from "@/components/property/detail/rating-copy";
import { AmenityList, Divider, ExpandableText, Highlights, HostSummary, LinkRow, PhotoGrid, ReportListing, SectionHeading, useSectionCopy } from "@/components/property/detail/listing-sections";
import {
    ArrowLeft,
    Bath,
    BedDouble,
    Calendar,
    Clock,
    Heart,
    Home,
    Lock,
    MapPin,
    MessageCircle,
    Ruler,
    Share2,
    ShieldCheck,
    Sparkles,
    Star,
} from "@/components/ui/icons";
import { PremiumButton } from "@/components/ui/premium";
import { colors, fontFamily, radius, textSize, touchTarget, typography } from '@/constants/theme';
import { propertyKeys } from "@/features/properties/api/property.keys";
import { uniquePropertyImages } from "@/features/properties/property-images";
import { fetchFavorites } from "@/features/properties/api/property.queries";
import { useProfileId } from "@/features/auth/use-profile-id";
import { amenityLabel } from "@/features/properties/amenities";
import { useFavoriteMutation } from "@/features/properties/hooks/use-favorite-mutation";
import { useFavoritesUserId } from "@/features/properties/hooks/use-favorites-user-id";
import { useProperty } from "@/features/properties/hooks/use-properties";
import { AppErrorScreen } from "@/components/app-error-screen";
import { buildDirectionsUrl, resolveDirectionsAccess } from "@/features/properties/directions";
import { hasConfirmedEncounter } from "@/features/visits/chat-encounter.api";
import { trackPropertyView } from "@/features/properties/property-views";
import { haptics } from "@/lib/haptics";
import { useAuth } from "@/providers/auth-context";
import { valuationCopy } from "@/features/properties/valuation-copy";
import { interpolate, useCopy, useI18n } from "@/providers/i18n-context";
import { useAppTheme } from "@/providers/theme-context";
import { formatXaf } from "@/utils/formatters";
import { RemoteImage, SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

// Escala de espaciado de la pantalla: un solo margen lateral y un solo ritmo
// vertical entre bloques evitan que cada sección invente el suyo.
const gutter = 16;
const sheetOverlap = 0;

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
      <RemoteImage
        uri={uri}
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
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { t, locale } = useI18n();
  const copy = detailCopy[locale];
  const ratingText = useCopy(ratingCopy);
  const valuationText = useCopy(valuationCopy);
  const sectionText = useSectionCopy();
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
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [directionsState, setDirectionsState] = useState<'idle' | 'checking' | 'needs-encounter' | 'error'>('idle');
  const [ratingOpen, setRatingOpen] = useState(false);
  const [heroWidth, setHeroWidth] = useState(() =>
    Math.max(1, wide ? Math.min(width - 48, 860) : width),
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
    return uniquePropertyImages(property?.imageUrls ?? []);
  }, [property?.imageUrls]);
  // Tocar la foto abre la rejilla de la referencia; desde ella, cada foto se ve a
  // pantalla completa. Con una sola foto se salta la rejilla.
  const [gridVisible, setGridVisible] = useState(false);
  const openGalleryAt = useCallback((index: number) => {
    setGalleryIndex(index);
    if (images.length > 1) setGridVisible(true);
    else setGalleryVisible(true);
  }, [images.length]);
  const openFullscreenAt = useCallback((index: number) => {
    setGalleryIndex(index);
    setGridVisible(false);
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
    return <PropertyDetailSkeleton label={t("loading")} backLabel={t("back")} wide={wide} heroHeight={heroHeight} top={wide ? 14 : insets.top + 8} pageTop={wide ? insets.top + 12 : 0} onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/explore')} />;
  }
  if (propertyQuery.isError) {
    return <AppErrorScreen kind="network" error={propertyQuery.error} onRetry={() => void propertyQuery.refetch()} />;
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

  // El acuerdo se consulta al pulsar: puede haberse confirmado o cancelado hace un momento.
  const openMaps = async () => {
    if (directionsState === 'checking') return;
    setDirectionsState('checking');
    try {
      const access = await resolveDirectionsAccess({
        isAuthenticated,
        isOwner: isOwnProperty,
        hasConfirmedEncounter: () => {
          if (!profileId) throw new Error('Profile not ready');
          return hasConfirmedEncounter({ propertyId: property.id, clientId: profileId, ownerId: property.ownerId });
        },
      });
      if (access === 'needs-encounter') {
        setDirectionsState('needs-encounter');
        return;
      }
      if (access === 'login') router.push('/(auth)/login');
      else {
        const url = buildDirectionsUrl({ coordinates: property.coordinates, location: property.location }, 'driving');
        if (!url) throw new Error('Missing destination');
        await Linking.openURL(url);
      }
      setDirectionsState('idle');
    } catch {
      setDirectionsState('error');
    }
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
      ratingLabel={property.reviewCount > 0 ? property.rating.toFixed(2) : ratingText.newListing}
      ratingAccessibilityLabel={ratingText.openRating}
      categoryLabel={category}
      copy={copy}
      onAction={requestVisit}
      onContact={contactHost}
      onRate={() => setRatingOpen(true)}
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
                  {/* Valoración, reseñas y ubicación en una línea, como la referencia. */}
                  <View style={styles.metaRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={ratingText.openRating}
                      onPress={() => setRatingOpen(true)}
                      style={({ pressed }) => [styles.metaRating, pressed && styles.pressed]}
                    >
                      <Star color={colors.warning} fill={colors.warning} size={14} />
                      <Text style={[styles.metaStrong, { color: palette.text }]}>
                        {property.reviewCount > 0 ? property.rating.toFixed(2) : ratingText.newListing}
                      </Text>
                      {property.reviewCount > 0 && (
                        <Text style={[styles.metaStrong, { color: palette.text }]}>
                          · {property.reviewCount === 1 ? ratingText.ratingsCountOne : interpolate(ratingText.ratingsCount, { count: property.reviewCount })}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    {category} · {property.location}
                  </Text>
                </View>

                <Divider palette={palette} />

                <HostSummary
                  title={t("ownerBy", { name: property.ownerName })}
                  caption={`${t("beds", { count: String(property.bedrooms) })} · ${t("baths", { count: String(property.bathrooms) })}${property.area ? ` · ${property.area} m²` : ""}`}
                  facts={[
                    { icon: BedDouble, label: t("beds", { count: String(property.bedrooms) }) },
                    { icon: Bath, label: t("baths", { count: String(property.bathrooms) }) },
                    ...(property.area ? [{ icon: Ruler, label: `${property.area} m²` }] : []),
                  ]}
                  name={property.ownerName}
                  avatar={property.ownerAvatar}
                  palette={palette}
                  onPress={contactHost}
                  onAvatar={() => router.push({ pathname: '/users/[id]', params: { id: property.ownerId } })}
                />

                <Divider palette={palette} />

                <Highlights
                  palette={palette}
                  items={[
                    verified
                      ? { icon: ShieldCheck, title: t("verifiedByCasaseg"), caption: copy.hostVerified }
                      : { icon: Clock, title: t(property.legalStatus === "pending" ? "legalPending" : "legalRestricted") },
                    { icon: MapPin, title: property.location, caption: copy.locationTitle },
                    { icon: Calendar, title: property.isOccupied ? t("occupied") : t("available"), caption: property.isOccupied ? copy.occupiedHint : copy.noCharge },
                    { icon: Lock, title: copy.secureBooking, caption: copy.secureBookingBody },
                    { icon: MessageCircle, title: copy.communication, caption: copy.communicationBody },
                    ...(property.isNew ? [{ icon: Sparkles, title: t("newBadge") }] : []),
                  ]}
                />

                <Divider palette={palette} />

                <ExpandableText text={property.description || "—"} title={t("description")} palette={palette} />

                {!wide && reservationCard}

                <Divider palette={palette} />

                <View style={styles.block}>
                  <SectionHeading title={copy.amenities} palette={palette} />
                  <AmenityList
                    amenities={property.amenities}
                    labelFor={(amenity) => amenityLabel(amenity, locale)}
                    title={copy.amenities}
                    emptyLabel={copy.noAmenities}
                    palette={palette}
                  />
                </View>

                <Divider palette={palette} />

                <View style={styles.block}>
                  <SectionHeading title={copy.locationTitle} palette={palette} />
                  <Text style={[styles.metaStrong, { color: palette.text }]}>{property.location}</Text>
                  <PremiumButton
                    variant="secondary"
                    label={copy.maps}
                    icon={MapPin}
                    loading={directionsState === 'checking'}
                    onPress={() => void openMaps()}
                  />
                  {directionsState === 'needs-encounter' || directionsState === 'error' ? (
                    <Text accessibilityRole="alert" style={[styles.directionsNote, { color: directionsState === 'error' ? palette.errorText : palette.textSecondary }]}>
                      {directionsState === 'error' ? copy.mapsError : copy.mapsNeedsEncounter}
                    </Text>
                  ) : null}
                </View>

                <Divider palette={palette} />

                <LegalInfo property={property} palette={palette} />

                <Divider palette={palette} />

                <PropertyRatings propertyId={property.id} onRate={() => setRatingOpen(true)} />

                <Divider palette={palette} />

                <LinkRow
                  title={property.isOccupied ? t("occupied") : t("available")}
                  caption={contactLabel}
                  onPress={contactHost}
                  palette={palette}
                />
                <Divider palette={palette} />
                <LinkRow
                  title={valuationText.open}
                  caption={valuationText.openHint}
                  onPress={() => router.push({ pathname: "/property/valuation/[id]", params: { id: property.id } })}
                  palette={palette}
                />
                <Divider palette={palette} />
                <LinkRow
                  title={sectionText.refundPolicy}
                  caption={sectionText.refundCaption}
                  onPress={() => router.push("/legal/refund-policy")}
                  palette={palette}
                />
                <Divider palette={palette} />
                <LinkRow
                  title={sectionText.helpCenter}
                  caption={sectionText.helpCaption}
                  onPress={() => router.push("/legal/help")}
                  palette={palette}
                />
                <Divider palette={palette} />

                <ReportListing propertyId={property.id} propertyTitle={property.title} palette={palette} />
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
          {/* Barra de reserva de la referencia: precio a la izquierda y acción a la derecha. */}
          <View style={styles.ctaPrice}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.ctaAmount, { color: palette.text }]}>{price}</Text>
            <Text numberOfLines={1} style={[styles.ctaUnit, { color: palette.textSecondary }]}>{priceUnit}</Text>
          </View>
          <View style={styles.ctaButtonWrap}>
            <PremiumButton label={actionLabel} onPress={requestVisit} size="lg" />
          </View>
        </View>
      )}

      <PhotoGrid
        visible={gridVisible}
        images={images}
        title={property.title}
        onClose={() => setGridVisible(false)}
        onOpen={openFullscreenAt}
      />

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

/** Misma estructura que el detalle, para que nada salte al llegar los datos. Se puede volver sin esperar. */
function PropertyDetailSkeleton({ label, backLabel, wide, heroHeight, top, pageTop, onBack }: {
  label: string;
  backLabel: string;
  wide: boolean;
  heroHeight: number;
  top: number;
  pageTop: number;
  onBack: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={[styles.page, wide && styles.pageWide, { paddingTop: pageTop }]}>
        <View>
          <SkeletonGroup label={label}>
            <View style={wide && styles.contentWide}>
              <View style={wide && styles.mainColumn}>
                <SkeletonBlock round={wide ? radius.xl : 0} style={wide ? styles.heroWide : { height: heroHeight }} />
                <View style={[styles.sheet, styles.sheetLoading]}>
                  <SkeletonBlock width="86%" height={26} />
                  <SkeletonBlock width="54%" height={14} />
                  <SkeletonBlock width="40%" height={14} />
                  <View style={styles.hostLoading}>
                    <SkeletonBlock width={48} height={48} round={24} />
                    <View style={styles.hostLines}><SkeletonBlock width="52%" height={15} /><SkeletonBlock width="34%" height={12} /></View>
                  </View>
                  <SkeletonBlock height={13} />
                  <SkeletonBlock width="94%" height={13} />
                  <SkeletonBlock width="68%" height={13} />
                </View>
              </View>
              {wide ? <SkeletonBlock width={340} height={300} round={radius.xl} /> : null}
            </View>
          </SkeletonGroup>
          <View style={[styles.controls, { top }]}>
            <GlassButton label={backLabel} onPress={onBack}>
              <ArrowLeft color={colors.text} size={22} />
            </GlassButton>
          </View>
        </View>
      </View>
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
  // Hasta 900 va a sangre: con un tope menor quedaban franjas a los lados.
  page: { width: "100%", maxWidth: 900, alignSelf: "center" },
  pageWide: { maxWidth: 1280, paddingHorizontal: 16 },
  content: { gap: 16 },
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
  dotActive: { backgroundColor: "white" },
  sheet: { paddingHorizontal: gutter + 8, paddingTop: 24, gap: 24 },
  // La foto va a sangre y el contenido empieza debajo, sin hoja redondeada encima.
  sheetOverlap: { marginTop: -sheetOverlap },
  sheetLoading: { gap: 14 },
  hostLoading: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 14 },
  hostLines: { flex: 1, gap: 8 },
  intro: { alignItems: "flex-start", gap: 6 },
  block: { gap: 16 },
  directionsNote: { ...textSize.sm, fontFamily: fontFamily.regular },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  metaRating: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 28 },
  metaStrong: { ...textSize.sm, fontFamily: fontFamily.medium },
  title: { ...typography.title, ...textSize.headline, textAlign: "left" },
  subtitle: { ...typography.body, textAlign: "left" },
  trustSummary: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  pressed: { opacity: 0.72 },
  price: {
    ...textSize.xxl,
    fontFamily: fontFamily.semibold,
    fontVariant: ["tabular-nums"],
  },
  flex: { flex: 1, minWidth: 0 },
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
    minHeight: 64,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: gutter,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  ctaPrice: { flex: 1, minWidth: 0, gap: 2 },
  ctaAmount: { ...textSize.md, fontFamily: fontFamily.semibold, fontVariant: ["tabular-nums"] },
  ctaUnit: { ...textSize.xs, fontFamily: fontFamily.regular },
  ctaButtonWrap: { flexShrink: 0, maxWidth: "55%" },
});
