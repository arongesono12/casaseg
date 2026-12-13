import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, FlatList, Platform, Pressable, StyleSheet, Text, View, type ListRenderItem, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { normalizeImageUrl } from '@/features/properties/property-images';
import { ArrowRight, Building2, Crown, HelpCircle, Map } from '@/components/ui/icons';
import type { IconComponent } from '@/components/ui/premium';
import { colors, fontFamily, radius, spacing, textSize } from '@/constants/theme';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { fetchPromotedProperties } from '@/features/properties/api/property.queries';
import { buildPromoSlides, type AppSlideId, type PromoAudience, type PromoSlide } from '@/features/promotions/promo-slides';
import { useTabsLayout } from '@/hooks/use-tabs-layout';
import { PROPERTY_GRID } from '@/lib/property-grid';
import { isAdminRole, isOwnerRole } from '@/lib/access-control';
import { onBrandRipple, rippleClip, usesRipple } from '@/lib/press-feedback';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatXaf } from '@/utils/formatters';

const CARD_GAP = spacing.md;
/** Parte visible de la tarjeta siguiente: indica que se puede deslizar. */
const NEXT_CARD_PEEK = 32;
const MAX_CARD_WIDTH = 340;
const CARD_MIN_HEIGHT = 144;
const AUTO_ADVANCE_MS = 5000;
const PLACEHOLDER_CARDS = [0, 1];
const SCRIM_COLORS = ['rgba(0,0,0,0)', 'rgba(0,0,0,0.78)'] as const;
const APP_IMAGE_SCRIM = ['rgba(13,46,73,0.38)', 'rgba(13,46,73,0.08)', 'rgba(13,46,73,0)'] as const;

// El texto se dibuja en la app para conservar accesibilidad y traducciones.
const appSlideImages = {
  publish: require('../../../assets/images/promotions/publish-home.jpg'),
  feature: require('../../../assets/images/promotions/feature-home.jpg'),
  map: require('../../../assets/images/promotions/search-map.jpg'),
  help: require('../../../assets/images/promotions/get-help.jpg'),
} as const;

const promoCopy = defineCopy({
  es: {
    title: 'Ofertas y novedades', featured: 'Destacada', fresh: 'Novedad',
    publishTitle: 'Publica tu vivienda', publishBody: 'Llega a quienes buscan casa en Guinea Ecuatorial.', publishAction: 'Empezar',
    featureTitle: 'Destaca tu vivienda', featureBody: 'Consulta los destacados que incluye cada plan de propietario.', featureAction: 'Ver planes',
    mapTitle: 'Busca en el mapa', mapBody: 'Encuentra viviendas cerca de la zona que te interesa.', mapAction: 'Abrir mapa',
    helpTitle: '¿Tienes dudas?', helpBody: 'Resuelve tus dudas sobre visitas, guardados y alquileres.', helpAction: 'Ver ayuda',
  },
  fr: {
    title: 'Offres et nouveautés', featured: 'En vedette', fresh: 'Nouveauté',
    publishTitle: 'Publiez votre logement', publishBody: 'Touchez ceux qui cherchent un logement en Guinée équatoriale.', publishAction: 'Commencer',
    featureTitle: 'Valorisez votre bien', featureBody: 'Consultez les mises en avant incluses dans chaque formule.', featureAction: 'Voir les formules',
    mapTitle: 'Cherchez sur la carte', mapBody: 'Trouvez des logements près de la zone qui vous intéresse.', mapAction: 'Ouvrir la carte',
    helpTitle: 'Une question ?', helpBody: 'Des réponses sur les visites, favoris et locations.', helpAction: 'Voir l’aide',
  },
  en: {
    title: 'Offers and news', featured: 'Featured', fresh: 'New',
    publishTitle: 'List your home', publishBody: 'Reach people looking for a home in Equatorial Guinea.', publishAction: 'Get started',
    featureTitle: 'Feature your home', featureBody: 'See the featured listings included in each owner plan.', featureAction: 'See plans',
    mapTitle: 'Search on the map', mapBody: 'Find homes near the area you are interested in.', mapAction: 'Open map',
    helpTitle: 'Have a question?', helpBody: 'Answers about visits, saved homes and renting.', helpAction: 'Get help',
  },
});

type PromoCopy = (typeof promoCopy)['es'];

const appSlideIcons: Record<AppSlideId, IconComponent> = { publish: Building2, feature: Crown, map: Map, help: HelpCircle };

function appSlideText(id: AppSlideId, copy: PromoCopy) {
  if (id === 'publish') return { title: copy.publishTitle, body: copy.publishBody, action: copy.publishAction };
  if (id === 'feature') return { title: copy.featureTitle, body: copy.featureBody, action: copy.featureAction };
  if (id === 'map') return { title: copy.mapTitle, body: copy.mapBody, action: copy.mapAction };
  return { title: copy.helpTitle, body: copy.helpBody, action: copy.helpAction };
}

function PropertySlide({ slide, width, copy, onPress }: { slide: Extract<PromoSlide, { type: 'property' }>; width: number; copy: PromoCopy; onPress: () => void }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const { property, badge } = slide;
  // La misma vivienda suele salir justo debajo: otra foto evita ver dos veces la misma imagen.
  const photos = property.imageUrls.filter((uri) => uri.trim());
  const photo = photos[1] ?? photos[0] ?? '';
  const badgeLabel = badge === 'featured' ? copy.featured : copy.fresh;
  const price = formatXaf(property.price, property.priceType, locale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${badgeLabel}: ${property.title}, ${property.location}, ${price}`}
      android_ripple={onBrandRipple}
      onPress={onPress}
      style={({ pressed }) => [styles.card, rippleClip, { width, backgroundColor: palette.subtle }, pressed && !usesRipple && styles.pressed]}
    >
      <Image source={property.id === 'malabo-modern-1' ? appSlideImages.feature : appSlideImages.publish} contentFit="cover" style={StyleSheet.absoluteFill} />
      <Image source={{ uri: normalizeImageUrl(photo) }} cachePolicy="disk" contentFit="cover" transition={180} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={SCRIM_COLORS} locations={[0.25, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.cardContent}>
        <View style={[styles.badge, { backgroundColor: palette.surface }]}><Text style={[styles.badgeText, { color: palette.text }]}>{badgeLabel}</Text></View>
        <View style={styles.photoCopy}>
          <Text numberOfLines={2} style={styles.cardTitle}>{property.title}</Text>
          <Text numberOfLines={1} style={styles.photoMeta}>{property.location}</Text>
          <Text numberOfLines={1} style={styles.photoPrice}>{price}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function AppSlide({ id, width, copy, onPress }: { id: AppSlideId; width: number; copy: PromoCopy; onPress: () => void }) {
  const Icon = appSlideIcons[id];
  const text = appSlideText(id, copy);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text.title}. ${text.body}`}
      android_ripple={onBrandRipple}
      onPress={onPress}
      style={({ pressed }) => [styles.card, rippleClip, { width }, pressed && !usesRipple && styles.pressed]}
    >
      <Image source={appSlideImages[id]} contentFit="cover" contentPosition="left center" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={APP_IMAGE_SCRIM} locations={[0, 0.66, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={styles.editorialContent}>
        <Icon color={colors.onBrand} size={24} />
        <View style={[styles.appCopy, { maxWidth: width * 0.64, alignSelf: 'flex-start' }]}>
          <Text numberOfLines={1} style={styles.cardTitle}>{text.title}</Text>
          <Text numberOfLines={3} style={styles.appBody}>{text.body}</Text>
          <View style={styles.appAction}>
            <Text numberOfLines={1} style={styles.appActionText}>{text.action}</Text>
            <ArrowRight color={colors.onBrand} size={16} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Ofertas y novedades de Explorar: viviendas de los clientes y avisos de la propia app. */
export function PromoCarousel({ gutter, onOpenMap }: { gutter: number; onOpenMap: () => void }) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const { palette } = useAppTheme();
  const { contentWidth } = useTabsLayout();
  // La lista de Explorar no crece más que la rejilla de viviendas.
  const width = Math.min(contentWidth, PROPERTY_GRID.maxWidth);
  const { isAuthenticated, role } = useAuth();
  const copy = useCopy(promoCopy);
  const promoted = useQuery({ queryKey: propertyKeys.promoted(), queryFn: ({ signal }) => fetchPromotedProperties(signal) });
  const listRef = useRef<FlatList<PromoSlide>>(null);
  const activeIndexRef = useRef(0);
  const autoDirectionRef = useRef(1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasManuallyScrolled, setHasManuallyScrolled] = useState(false);
  const [appIsActive, setAppIsActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);

  const audience: PromoAudience = !isAuthenticated ? 'guest' : isAdminRole(role) ? 'admin' : isOwnerRole(role) ? 'owner' : 'member';
  // Si la consulta falla, el carrusel sigue útil con los avisos de la app.
  const slides = useMemo(() => buildPromoSlides(promoted.data ?? [], audience), [audience, promoted.data]);
  const cardWidth = Math.min(width - gutter * 2 - NEXT_CARD_PEEK, MAX_CARD_WIDTH);
  const interval = cardWidth + CARD_GAP;
  const canScroll = gutter * 2 + slides.length * interval - CARD_GAP > width;
  const slideIds = slides.map((slide) => slide.id).join('|');

  useEffect(() => {
    const appStateSubscription = AppState.addEventListener('change', (state) => setAppIsActive(state === 'active'));
    const screenReaderSubscription = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReaderEnabled);
    void AccessibilityInfo.isScreenReaderEnabled().then(setScreenReaderEnabled).catch(() => {});
    return () => {
      appStateSubscription.remove();
      screenReaderSubscription.remove();
    };
  }, []);

  // La consulta o el perfil pueden cambiar la cantidad y el orden de las tarjetas.
  useEffect(() => {
    activeIndexRef.current = 0;
    autoDirectionRef.current = 1;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    const frame = requestAnimationFrame(() => setActiveIndex(0));
    return () => cancelAnimationFrame(frame);
  }, [slideIds]);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: activeIndexRef.current * interval, animated: false });
  }, [interval]);

  useEffect(() => {
    // En web AccessibilityInfo puede reportar un lector sin que exista uno.
    // La preferencia de movimiento reducido sí se respeta en todas las plataformas.
    const pauseForScreenReader = Platform.OS !== 'web' && screenReaderEnabled;
    if (promoted.isPending || !canScroll || slides.length < 2 || !isFocused || !appIsActive || reduceMotion || pauseForScreenReader || hasManuallyScrolled) return;
    const timer = setInterval(() => {
      let nextIndex = activeIndexRef.current + autoDirectionRef.current;
      if (nextIndex >= slides.length || nextIndex < 0) {
        autoDirectionRef.current *= -1;
        nextIndex = activeIndexRef.current + autoDirectionRef.current;
      }
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      listRef.current?.scrollToOffset({ offset: nextIndex * interval, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [appIsActive, canScroll, hasManuallyScrolled, interval, isFocused, promoted.isPending, reduceMotion, screenReaderEnabled, slides.length]);

  const openAppSlide = useCallback((id: AppSlideId) => {
    if (id === 'map') onOpenMap();
    else if (id === 'help') router.push('/legal/help');
    else if (id === 'feature') router.push('/owner/subscription');
    else router.push(audience === 'guest' ? '/(auth)/register' : '/become-owner');
  }, [audience, onOpenMap, router]);

  const renderSlide = useCallback<ListRenderItem<PromoSlide>>(({ item }) => (
    item.type === 'property'
      ? <PropertySlide slide={item} width={cardWidth} copy={copy} onPress={() => router.push({ pathname: '/property/[id]', params: { id: item.property.id } })} />
      : <AppSlide id={item.id} width={cardWidth} copy={copy} onPress={() => openAppSlide(item.id)} />
  ), [cardWidth, copy, openAppSlide, router]);

  const onScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.max(0, Math.min(slides.length - 1, Math.round(event.nativeEvent.contentOffset.x / interval)));
    activeIndexRef.current = index;
    setActiveIndex(index);
  }, [interval, slides.length]);

  return (
    <View style={[styles.section, { marginHorizontal: -gutter }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text, paddingHorizontal: gutter }]}>{copy.title}</Text>
      {promoted.isPending ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.placeholders, { paddingHorizontal: gutter }]}>
          {PLACEHOLDER_CARDS.map((card) => <View key={card} style={[styles.placeholder, { width: cardWidth, backgroundColor: palette.subtle }]} />)}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={slides}
          horizontal
          keyExtractor={(slide) => slide.id}
          renderItem={renderSlide}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: CARD_GAP }}
          snapToInterval={interval}
          decelerationRate="fast"
          disableIntervalMomentum
          onScrollBeginDrag={() => setHasManuallyScrolled(true)}
          onScrollEndDrag={onScrollEnd}
          onMomentumScrollEnd={onScrollEnd}
          showsHorizontalScrollIndicator={false}
        />
      )}
      {!promoted.isPending && canScroll ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.dots}>
          {slides.map((slide, index) => <View key={slide.id} style={[styles.dot, { backgroundColor: index === activeIndex ? palette.brandIcon : palette.border }]} />)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginBottom: spacing.xl },
  title: { ...textSize.lg, fontFamily: fontFamily.bold },
  placeholders: { flexDirection: 'row', gap: CARD_GAP, overflow: 'hidden' },
  placeholder: { minHeight: CARD_MIN_HEIGHT, borderRadius: radius.lg, borderCurve: 'continuous' },
  card: { minHeight: CARD_MIN_HEIGHT, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  pressed: { opacity: 0.88 },
  cardContent: { flex: 1, padding: spacing.lg, justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  editorialContent: { flex: 1, padding: spacing.lg, justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.xs },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: spacing.xs },
  badgeText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  photoCopy: { alignSelf: 'stretch' },
  cardTitle: { ...textSize.md, fontFamily: fontFamily.bold, color: colors.onBrand },
  photoMeta: { ...textSize.xs, fontFamily: fontFamily.regular, color: colors.onBrand },
  photoPrice: { ...textSize.sm, fontFamily: fontFamily.semibold, color: colors.onBrand, marginTop: spacing.xs },
  appCopy: { alignSelf: 'stretch', gap: spacing.xs },
  appBody: { ...textSize.xs, fontFamily: fontFamily.regular, color: colors.onBrand },
  appAction: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  appActionText: { ...textSize.sm, fontFamily: fontFamily.semibold, color: colors.onBrand },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
