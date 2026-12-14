import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ListRenderItem,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UserAvatar } from '@/components/user-avatar';
import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { ArrowRight, Home, Layers3, UsersRound } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { brand, colors, fontFamily, radius, spacing, textSize, typography, withAlpha } from '@/constants/theme';
import { fetchOwnerPlans, ownerPlanKeys } from '@/features/owner/owner-plan.api';
import {
  fetchOnboardingCommunity,
  onboardingKeys,
  type OnboardingCommunity,
} from '@/features/onboarding/onboarding.queries';
import { useWindowSize } from '@/hooks/use-window-size';
import { appStorage } from '@/lib/local-storage';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { LoadingSkeleton } from '@/components/ui/skeleton';
const discoverArtworkLight = require('../../../assets/images/onboarding/onboarding-discover-stitch-blue.png');
const discoverArtworkDark = require('../../../assets/images/onboarding/onboarding-discover-stitch-dark.png');
const getStartedArtworkLight = require('../../../assets/images/onboarding/onboarding-get-started-stitch-blue.png');
const getStartedArtworkDark = require('../../../assets/images/onboarding/onboarding-get-started-stitch-dark.png');
const splashHome = require('../../../assets/images/promotions/publish-home.jpg');

/**
 * Estructura y reglas de datos del diseño de Stitch (stitch/casaseg-splash-screen):
 * splash → descubrir → comunidad → empezar. Las ilustraciones y la composición
 * siguen las revisiones azules de Stitch, con ilustraciones propias para claro
 * y oscuro. Las cifras y los avatares se consultan en Supabase.
 */

const slides = [
  { id: 'discover' },
  { id: 'community' },
  { id: 'get-started' },
] as const;

type Slide = (typeof slides)[number];

type MotionBlockProps = PropsWithChildren<{
  active: boolean;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}>;

type CommonSlideProps = {
  active: boolean;
  bottomInset: number;
  height: number;
  onNext: () => void;
  isWide: boolean;
  topInset: number;
  width: number;
};

/** Ancho máximo de lectura de las diapositivas en pantallas grandes. */
const WIDE_CONTENT = 640;

function useAccent() {
  // Texto grande en azul de marca, legible en claro y en oscuro (palette.brandText).
  return useAppTheme().palette.brandText;
}

function MotionBlock({ active, children, delay = 0, distance = 18, style }: MotionBlockProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    cancelAnimation(progress);
    if (!active) {
      progress.value = 0;
      return;
    }
    if (reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      delay,
      withSpring(1, { damping: 20, stiffness: 145, mass: 0.78 }),
    );
  }, [active, delay, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [distance, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.975, 1]) },
    ],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

function Brand({ centered = false, large = false, stacked = false, onHero = false }: { centered?: boolean; large?: boolean; stacked?: boolean; onHero?: boolean }) {
  const { palette, resolvedMode } = useAppTheme();
  return (
    <View style={[styles.brand, centered && styles.brandCentered, stacked && styles.brandStacked]}>
      <View style={onHero && styles.brandHeroMark}><CasasegLogo width={large ? 56 : 26} height={large ? 46 : 21} /></View>
      <Text style={[large ? styles.brandNameLarge : styles.brandName, { color: onHero ? colors.onBrand : resolvedMode === 'dark' ? palette.text : brand.blue[900] }]}>
        CasasEG
      </Text>
    </View>
  );
}

function SplashSpinner() {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    rotation.value = withRepeat(
      withTiming(1, { duration: 950, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(rotation);
  }, [reduceMotion, rotation]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value * 360}deg` }],
  }));

  return <Animated.View style={[styles.splashSpinner, animatedStyle]} />;
}

function SplashScreenView() {
  const { t } = useI18n();

  return (
    <View style={[styles.splash, { backgroundColor: brand.blue[800] }]}>
      <Image source={splashHome} contentFit="cover" contentPosition="center" style={styles.splashHome} />
      <LinearGradient colors={[brand.blue[800], brand.logo.deep, withAlpha(brand.logo.deep, 0.82), withAlpha(brand.logo.deep, 0.08)]} locations={[0, 0.35, 0.63, 1]} style={StyleSheet.absoluteFill} />
      <StatusBar style="light" />
      <MotionBlock active delay={80} distance={10} style={styles.splashCenter}>
        <View style={styles.splashBrand}>
          <Brand large stacked onHero />
          <Text style={[styles.splashSlogan, { color: colors.onBrand }]}>Conectando hogares en Guinea Ecuatorial</Text>
        </View>
        <SplashSpinner />
      </MotionBlock>
      <View accessibilityLabel={t('onboardingLoadingLabel')} style={styles.splashDots}>
        <View style={[styles.splashDot, styles.splashDotActive]} />
        <View style={[styles.splashDot, { backgroundColor: withAlpha(colors.onBrand, 0.48) }]} />
        <View style={[styles.splashDot, { backgroundColor: withAlpha(colors.onBrand, 0.48) }]} />
      </View>
    </View>
  );
}

function PageDot({ active }: { active: boolean }) {
  const { palette } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = reduceMotion
      ? Number(active)
      : withSpring(Number(active), { damping: 19, stiffness: 185 });
  }, [active, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.68, 1]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.84, 1.18]) }],
  }));

  return <Animated.View style={[styles.pageDot, { backgroundColor: active ? palette.brandIcon : palette.border }, animatedStyle]} />;
}

function Pagination({ current }: { current: number }) {
  const { t } = useI18n();

  return (
    <View
      accessibilityLabel={t('onboardingPageStatus', { current: String(current + 1), total: String(slides.length) })}
      style={styles.pagination}
    >
      {slides.map((slide, index) => <PageDot active={index === current} key={slide.id} />)}
    </View>
  );
}

function TextAction({ label, onPress, strong }: { label: string; onPress: () => void; strong?: string }) {
  const { palette } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}>
      <Text style={[styles.textActionLabel, { color: strong ? palette.text : palette.brandText }]}>
        {strong ? `${label} ` : label}
        {strong ? <Text style={[styles.textActionStrong, { color: palette.brandText }]}>{strong}</Text> : null}
      </Text>
    </Pressable>
  );
}

function finishOnboarding() {
  appStorage.setItem('casaseg.onboarding.seen', 'true');
  router.replace('/(tabs)/explore');
}

/**
 * Diapositiva para tabletas y escritorio: ilustración junto al texto en
 * horizontal y encima de él en vertical. El teléfono usa su propia composición.
 */
function WideSlide({ active, artwork, artworkLabel, aspectRatio, bottomInset, children, height, topInset, width }: PropsWithChildren<Omit<CommonSlideProps, 'isWide' | 'onNext'> & { artwork: number; artworkLabel: string; aspectRatio: number }>) {
  const side = width > height;
  const artworkWidth = side
    ? Math.min(width * 0.5, 760, (height - topInset - bottomInset - spacing.xxxl * 2) * aspectRatio)
    : Math.min(width - spacing.xxxl * 2, WIDE_CONTENT, height * 0.5 * aspectRatio);

  return (
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.widePage, side && styles.widePageSide, { minHeight: height, paddingBottom: bottomInset + spacing.xxxl, paddingTop: topInset + spacing.xxxl }]}
      showsVerticalScrollIndicator={false}
      style={{ width }}
    >
      <MotionBlock active={active} delay={60} distance={22}>
        <Image accessibilityLabel={artworkLabel} contentFit="cover" source={artwork} style={[styles.wideArtwork, { width: artworkWidth, height: artworkWidth / aspectRatio }]} transition={200} />
      </MotionBlock>
      <View style={[styles.wideCopy, { width: side ? Math.min(width * 0.36, 440) : artworkWidth }]}>{children}</View>
    </ScrollView>
  );
}

function DiscoverSlide({
  active,
  bottomInset,
  height,
  isWide,
  onNext,
  topInset,
  width,
}: CommonSlideProps) {
  const { t } = useI18n();
  const { palette, resolvedMode } = useAppTheme();
  const accent = useAccent();
  const artworkHeight = Math.min(width * 0.72, height * 0.34);

  if (isWide) {
    return (
      <WideSlide active={active} artwork={resolvedMode === 'dark' ? discoverArtworkDark : discoverArtworkLight} artworkLabel={t('onboardingDiscoverIllustrationAccessibility')} aspectRatio={4 / 3} bottomInset={bottomInset} height={height} topInset={topInset} width={width}>
        <MotionBlock active={active} delay={120}><Brand /></MotionBlock>
        <MotionBlock active={active} delay={180}>
          <Text accessibilityRole="header" style={[styles.title, { color: resolvedMode === 'dark' ? palette.text : brand.blue[900] }]}>
            {t('onboardingDiscoverTitlePrimary')}{'\n'}
            <Text style={{ color: accent }}>{t('onboardingDiscoverTitleAccent')}</Text>
          </Text>
        </MotionBlock>
        <MotionBlock active={active} delay={240}><Text style={[styles.body, { color: palette.text }]}>{t('onboardingDiscoverBody')}</Text></MotionBlock>
        <MotionBlock active={active} delay={300} style={styles.wideActions}>
          <PremiumButton label={t('onboardingNext')} onPress={onNext} style={styles.stitchCta} variant="brand" />
          <TextAction label={t('onboardingSkip')} onPress={finishOnboarding} />
        </MotionBlock>
      </WideSlide>
    );
  }

  return (
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.page, { minHeight: height, paddingBottom: Math.max(bottomInset, spacing.lg), paddingTop: topInset + spacing.md }]}
      showsVerticalScrollIndicator={false}
      style={{ width }}
    >
      <MotionBlock active={active} delay={20} distance={-8}>
        <Brand />
      </MotionBlock>

      <MotionBlock active={active} delay={90} distance={18} style={styles.discoverTitleBlock}>
        <Text accessibilityRole="header" style={[styles.title, { color: resolvedMode === 'dark' ? palette.text : brand.blue[900] }]}>
          {t('onboardingDiscoverTitlePrimary')}{'\n'}
          <Text style={{ color: accent }}>{t('onboardingDiscoverTitleAccent')}</Text>
        </Text>
      </MotionBlock>

      <MotionBlock active={active} delay={170} distance={28} style={styles.discoverVisual}>
        <View style={[styles.discoverArtworkFrame, { height: artworkHeight }]}>
          <Image
            accessibilityLabel={t('onboardingDiscoverIllustrationAccessibility')}
            contentFit="contain"
            source={resolvedMode === 'dark' ? discoverArtworkDark : discoverArtworkLight}
            style={styles.discoverArtwork}
            transition={200}
          />
        </View>
      </MotionBlock>

      <MotionBlock active={active} delay={260} distance={18}>
        <Text style={[styles.body, { color: palette.text }]}>{t('onboardingDiscoverBody')}</Text>
      </MotionBlock>

      <MotionBlock active={active} delay={340} distance={16} style={styles.actions}>
        <PremiumButton label={t('onboardingNext')} onPress={onNext} style={styles.stitchCta} variant="brand" />
        <TextAction label={t('onboardingSkip')} onPress={finishOnboarding} />
      </MotionBlock>
    </ScrollView>
  );
}

function CommunityContent({ active, community, error, loading, onRetry, planCount }: { active: boolean; community?: OnboardingCommunity; error: boolean; loading: boolean; onRetry: () => void; planCount?: number }) {
  const { t } = useI18n();
  const { palette } = useAppTheme();

  if (loading) {
    return (
      <View style={styles.communityState}>
        <View style={styles.communityLoading}><LoadingSkeleton variant="metrics" label={t('onboardingCommunityLoading')} /></View>
      </View>
    );
  }

  if (error || !community) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry} style={({ pressed }) => [styles.communityState, pressed && styles.pressed]}>
        <UsersRound color={palette.brandIcon} size={40} />
        <Text style={[styles.stateTitle, { color: palette.text }]}>{t('onboardingCommunityLoadError')}</Text>
        <Text style={[styles.stateText, { color: palette.brandText }]}>{t('onboardingTapToRetry')}</Text>
      </Pressable>
    );
  }

  const stats = [
    { Icon: Home, value: community.propertyCount, label: t('onboardingActiveProperties') },
    { Icon: UsersRound, value: community.ownerCount, label: t('onboardingPublishingOwners') },
    planCount === undefined
      ? { Icon: Layers3, value: community.memberCount, label: t('onboardingVerifiedMembers') }
      : { Icon: Layers3, value: planCount, label: t('onboardingAvailablePlans') },
  ];

  return (
    <>
      <View style={styles.stats}>
        {stats.map(({ Icon, label, value }, index) => (
          <MotionBlock
            active={active}
            delay={210 + index * 90}
            distance={18}
            key={label}
            style={[styles.stat, { backgroundColor: palette.brandSoft, borderColor: palette.border }]}
          >
            <Icon color={palette.brandIcon} size={22} />
            <Text style={[styles.statValue, { color: palette.brandText }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>{label}</Text>
          </MotionBlock>
        ))}
      </View>

      {community.members.length ? (
        <MotionBlock active={active} delay={520} distance={16} style={styles.members}>
          <View style={styles.avatarRow}>
            {community.members.map((member, index) => (
              <MotionBlock
                active={active}
                delay={580 + index * 80}
                distance={12}
                key={member.id}
                style={[styles.avatarBorder, { backgroundColor: palette.subtle, borderColor: palette.background, marginLeft: index === 0 ? 0 : -10, zIndex: community.members.length - index }]}
              >
                <UserAvatar name={member.name} size={44} uri={member.avatar} onPress={() => router.push({ pathname: '/users/[id]', params: { id: member.id } })} />
              </MotionBlock>
            ))}
          </View>
          <Text style={[styles.activeUsers, { color: palette.text }]}>{t('onboardingActiveUsers', { count: String(community.memberCount) })}</Text>
        </MotionBlock>
      ) : null}
    </>
  );
}

function CommunitySlide({
  active,
  bottomInset,
  community,
  communityError,
  communityLoading,
  height,
  isWide,
  onNext,
  onRetry,
  planCount,
  topInset,
  width,
}: CommonSlideProps & { community?: OnboardingCommunity; communityError: boolean; communityLoading: boolean; onRetry: () => void; planCount?: number }) {
  const { t } = useI18n();
  const { palette } = useAppTheme();

  return (
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.page, styles.communityPage, isWide && styles.communityPageWide, isWide && { paddingHorizontal: Math.max(spacing.xxl, (width - WIDE_CONTENT) / 2) }, { minHeight: height, paddingBottom: Math.max(bottomInset, spacing.lg), paddingTop: topInset + spacing.xl }]}
      showsVerticalScrollIndicator={false}
      style={{ width }}
    >
      <MotionBlock active={active} delay={20} distance={-8}>
        <Brand centered />
      </MotionBlock>
      <MotionBlock active={active} delay={90} distance={18} style={styles.communityTitleBlock}>
        <Text accessibilityRole="header" style={[styles.title, styles.centerText, { color: palette.text }]}>{t('onboardingCommunityTitle')}</Text>
        <Text style={[styles.body, styles.subtitle, styles.centerText, { color: palette.textSecondary }]}>{t('onboardingCommunitySubtitle')}</Text>
      </MotionBlock>

      <View style={[styles.communityData, isWide && styles.communityDataWide]}>
        <CommunityContent active={active} community={community} error={communityError} loading={communityLoading} onRetry={onRetry} planCount={planCount} />
      </View>

      <MotionBlock active={active} delay={690} distance={12} style={[styles.communityActions, isWide && styles.communityActionsWide]}>
        <Pagination current={1} />
        <TextAction label={t('onboardingNext')} onPress={onNext} />
      </MotionBlock>
    </ScrollView>
  );
}

function GetStartedSlide({ active, bottomInset, height, isWide, topInset, width }: Omit<CommonSlideProps, 'onNext'>) {
  const { t } = useI18n();
  const { palette, resolvedMode } = useAppTheme();
  const artworkHeight = Math.min(width * 0.95, height * 0.46);
  const overlay = ['transparent', 'transparent', palette.background] as const;

  if (isWide) {
    return (
      <WideSlide active={active} artwork={resolvedMode === 'dark' ? getStartedArtworkDark : getStartedArtworkLight} artworkLabel={t('onboardingIllustrationAccessibility')} aspectRatio={1339 / 1175} bottomInset={bottomInset} height={height} topInset={topInset} width={width}>
        <MotionBlock active={active} delay={120}><Brand /></MotionBlock>
        <MotionBlock active={active} delay={180}><Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('onboardingGetStartedTitle')}</Text></MotionBlock>
        <MotionBlock active={active} delay={240}><Text style={[styles.body, { color: palette.textSecondary }]}>{t('onboardingGetStartedBody')}</Text></MotionBlock>
        <MotionBlock active={active} delay={300} style={styles.wideActions}>
          <PremiumButton label={t('onboardingGetStartedCta')} onPress={finishOnboarding} trailingIcon={ArrowRight} style={styles.stitchCta} variant="brand" />
          <TextAction label={t('onboardingHaveAccount')} strong={t('signIn')} onPress={() => router.push('/(auth)/login')} />
        </MotionBlock>
      </WideSlide>
    );
  }

  return (
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.getStartedPage, { minHeight: height, paddingBottom: Math.max(bottomInset, spacing.lg), paddingTop: topInset + spacing.md }]}
      showsVerticalScrollIndicator={false}
      style={{ width }}
    >
      <MotionBlock active={active} delay={30} distance={-10} style={styles.getStartedBrand}>
        <Brand />
      </MotionBlock>

      <MotionBlock active={active} delay={90} distance={22} style={styles.getStartedArtworkBlock}>
        <View style={[styles.artworkCrop, { height: artworkHeight, width }]}>
          <Image
            accessibilityLabel={t('onboardingIllustrationAccessibility')}
            contentFit="cover"
            source={resolvedMode === 'dark' ? getStartedArtworkDark : getStartedArtworkLight}
            style={{ height: artworkHeight, width }}
            transition={200}
          />
          <LinearGradient colors={overlay} locations={[0, 0.8, 1]} style={StyleSheet.absoluteFill} />
        </View>
      </MotionBlock>

      <View style={styles.getStartedCopy}>
        <MotionBlock active={active} delay={150} distance={20}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('onboardingGetStartedTitle')}</Text>
        </MotionBlock>
        <MotionBlock active={active} delay={230} distance={18}>
          <Text style={[styles.body, styles.subtitleLeft, { color: palette.textSecondary }]}>{t('onboardingGetStartedBody')}</Text>
        </MotionBlock>
        <MotionBlock active={active} delay={310} distance={18} style={styles.actions}>
          <PremiumButton label={t('onboardingGetStartedCta')} onPress={finishOnboarding} trailingIcon={ArrowRight} style={styles.stitchCta} variant="brand" />
          <TextAction label={t('onboardingHaveAccount')} strong={t('signIn')} onPress={() => router.push('/(auth)/login')} />
        </MotionBlock>
      </View>
    </ScrollView>
  );
}

type SlideViewProps = CommonSlideProps & {
  community?: OnboardingCommunity;
  communityError: boolean;
  communityLoading: boolean;
  item: Slide;
  onRetryCommunity: () => void;
  planCount?: number;
};

function SlideView(props: SlideViewProps) {
  if (props.item.id === 'discover') {
    return (
      <DiscoverSlide
        active={props.active}
        bottomInset={props.bottomInset}
        height={props.height}
        isWide={props.isWide}
        onNext={props.onNext}
        topInset={props.topInset}
        width={props.width}
      />
    );
  }

  if (props.item.id === 'community') {
    return (
      <CommunitySlide
        active={props.active}
        bottomInset={props.bottomInset}
        community={props.community}
        communityError={props.communityError}
        communityLoading={props.communityLoading}
        height={props.height}
        isWide={props.isWide}
        onNext={props.onNext}
        onRetry={props.onRetryCommunity}
        planCount={props.planCount}
        topInset={props.topInset}
        width={props.width}
      />
    );
  }

  return <GetStartedSlide active={props.active} bottomInset={props.bottomInset} height={props.height} isWide={props.isWide} topInset={props.topInset} width={props.width} />;
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { palette, resolvedMode } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const { height, width } = useWindowDimensions();
  // Un teléfono girado conserva la columna estrecha de siempre.
  const isWide = useWindowSize().size !== 'compact';
  const pageWidth = isWide ? width : Math.min(width, 520);
  const [current, setCurrent] = useState(0);
  const [showSplash, setShowSplash] = useState(true);
  const list = useRef<FlatList<Slide>>(null);

  const communityQuery = useQuery({
    queryKey: onboardingKeys.community,
    queryFn: ({ signal }) => fetchOnboardingCommunity(signal),
    retry: 2,
    staleTime: 5 * 60 * 1000,
  });
  const plansQuery = useQuery({
    queryKey: ownerPlanKeys.plans,
    queryFn: fetchOwnerPlans,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const timeout = setTimeout(() => setShowSplash(false), reduceMotion ? 450 : 1350);
    return () => clearTimeout(timeout);
  }, [reduceMotion]);

  // Al girar cambia el ancho de página: se mantiene la diapositiva actual.
  const currentRef = useRef(0);
  useEffect(() => { currentRef.current = current; }, [current]);
  useEffect(() => {
    list.current?.scrollToOffset({ animated: false, offset: pageWidth * currentRef.current });
  }, [pageWidth]);

  const retryCommunity = useCallback(() => {
    void communityQuery.refetch();
  }, [communityQuery]);

  const next = useCallback(() => {
    const nextIndex = Math.min(current + 1, slides.length - 1);
    setCurrent(nextIndex);
    list.current?.scrollToIndex({ animated: true, index: nextIndex });
  }, [current]);

  const renderSlide = useCallback<ListRenderItem<Slide>>(({ item, index }) => (
    <SlideView
      active={current === index}
      bottomInset={insets.bottom}
      community={communityQuery.data}
      communityError={communityQuery.isError}
      communityLoading={communityQuery.isLoading}
      height={height}
      isWide={isWide}
      item={item}
      onNext={next}
      onRetryCommunity={retryCommunity}
      planCount={plansQuery.data?.length || undefined}
      topInset={insets.top}
      width={pageWidth}
    />
  ), [
    communityQuery.data,
    communityQuery.isError,
    communityQuery.isLoading,
    current,
    height,
    insets.bottom,
    insets.top,
    isWide,
    next,
    pageWidth,
    plansQuery.data,
    retryCommunity,
  ]);

  if (showSplash) return <SplashScreenView />;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <LinearGradient
        colors={resolvedMode === 'dark'
          ? [brand.dark.background, brand.dark.surface, brand.dark.background]
          : [brand.neutral[0], brand.blue[50], brand.blue[100]]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <FlatList
        bounces={false}
        data={slides}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({ index, length: pageWidth, offset: pageWidth * index })}
        horizontal
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={(event) => {
          setCurrent(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
        }}
        pagingEnabled
        ref={list}
        renderItem={renderSlide}
        showsHorizontalScrollIndicator={false}
        style={{ width: pageWidth }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.72 },

  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brandCentered: { alignSelf: 'center' },
  brandStacked: { flexDirection: 'column', gap: 8 },
  brandHeroMark: { width: 74, height: 74, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' },
  brandName: { ...textSize.md, fontFamily: fontFamily.bold },
  brandNameLarge: { ...textSize.display, fontFamily: fontFamily.extrabold, letterSpacing: -0.4 },

  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  splashHome: { position: 'absolute', bottom: 0, width: '100%', height: '54%' },
  splashCenter: { position: 'absolute', top: '22%', alignItems: 'center', gap: 28 },
  splashBrand: { alignItems: 'center', gap: 10 },
  splashSlogan: { fontFamily: fontFamily.medium, ...textSize.md, textAlign: 'center', paddingHorizontal: spacing.lg },
  splashSpinner: { width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: withAlpha(colors.onBrand, 0.32), borderTopColor: colors.onBrand },
  splashDots: { position: 'absolute', bottom: '8%', flexDirection: 'row', gap: 6 },
  splashDot: { width: 6, height: 6, borderRadius: 3 },
  splashDotActive: { backgroundColor: colors.onBrand, transform: [{ scale: 1.15 }] },

  pageDot: { width: 7, height: 7, borderRadius: 4 },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginBottom: spacing.sm },

  page: { flexGrow: 1, paddingHorizontal: spacing.xxl },
  title: typography.display,
  body: typography.body,
  subtitle: { marginTop: spacing.sm },
  subtitleLeft: { marginTop: spacing.sm, maxWidth: 340 },
  centerText: { textAlign: 'center' },
  actions: { marginTop: 'auto', paddingTop: spacing.xl, alignItems: 'stretch', gap: spacing.xs },
  stitchCta: { alignSelf: 'stretch', borderRadius: radius.pill },
  textAction: { minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  textActionLabel: { ...textSize.sm, fontFamily: fontFamily.medium, textAlign: 'center' },
  textActionStrong: { fontFamily: fontFamily.bold },

  discoverTitleBlock: { marginTop: spacing.xxl },
  discoverVisual: { marginTop: spacing.xl, marginBottom: spacing.lg, marginHorizontal: -spacing.md },
  discoverArtworkFrame: { width: '100%', overflow: 'hidden', borderRadius: radius.md },
  discoverArtwork: { width: '100%', height: '100%' },
  stateTitle: { ...textSize.md, fontFamily: fontFamily.bold, textAlign: 'center' },
  stateText: { fontFamily: fontFamily.regular, ...textSize.sm, textAlign: 'center' },

  communityPage: { alignItems: 'stretch' },
  communityTitleBlock: { marginTop: spacing.xxl, alignItems: 'center' },
  communityData: { flex: 1, justifyContent: 'center', minHeight: 210, paddingVertical: spacing.lg },
  // En pantallas altas el bloque va junto y centrado, sin huecos entre partes.
  communityPageWide: { justifyContent: 'center' },
  communityDataWide: { flex: 0, flexBasis: 'auto', paddingVertical: spacing.xxxl },
  communityActionsWide: { marginTop: 0 },
  communityLoading: { width: '100%' },
  communityState: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20 },
  stats: { width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: spacing.xs },
  stat: { flex: 1, minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm },
  statValue: { ...textSize.xxl, fontFamily: fontFamily.extrabold, fontVariant: ['tabular-nums'] },
  statLabel: { fontFamily: fontFamily.medium, ...textSize.xs, textAlign: 'center' },
  members: { alignItems: 'center', marginTop: spacing.xxl },
  avatarRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  avatarBorder: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, overflow: 'hidden' },
  activeUsers: { marginTop: spacing.sm, ...textSize.sm, fontFamily: fontFamily.medium },
  communityActions: { marginTop: 'auto', alignItems: 'stretch', gap: spacing.md },

  widePage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xxxl, paddingHorizontal: spacing.xxxl },
  widePageSide: { flexDirection: 'row-reverse', gap: spacing.xxxl * 2 },
  wideArtwork: { borderRadius: radius.xl },
  wideCopy: { gap: spacing.lg },
  wideActions: { marginTop: spacing.md, gap: spacing.xs },

  getStartedPage: { flexGrow: 1 },
  getStartedBrand: { paddingHorizontal: spacing.xxl },
  getStartedArtworkBlock: { marginTop: spacing.lg },
  artworkCrop: { overflow: 'hidden' },
  getStartedCopy: { flex: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.xs },
});
