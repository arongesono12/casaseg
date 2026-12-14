import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ArrowLeft, Building2, Calendar, ChevronRight, CreditCard, Crown, FileText } from '@/components/ui/icons';
import { CircleButton, LargeTitle, MetricCard, PremiumButton, StatusPill } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { brand, cardShadow, controlHeight, fontFamily, premiumScreenGradient, radius, spacing, textSize, type AppPalette } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import { fetchOwnerVisitRequests, visitRequestKeys, type VisitRequest } from '@/features/properties/api/visit-requests';
import { fetchOwnerDashboardStats, fetchOwnerRecentActivity, fetchOwnerSubscriptionState } from '@/features/owner/owner-dashboard.api';
import { daysUntil, ownerNextSteps, type OwnerNextStep } from '@/features/owner/owner-next-steps';
import { useOwnerProperties } from '@/features/owner/use-owner-properties';
import { useWindowSize } from '@/hooks/use-window-size';
import { pressRipple } from '@/lib/press-feedback';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { LoadingSkeleton, SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

const ownerHomeCopy = defineCopy({
  es: { propertiesDetail: 'Edita, publica y controla el estado de tus anuncios.', requestsDetail: 'Revisa y responde solicitudes de visita.', paymentsDetail: 'Consulta operaciones y cobros confirmados.', contractsDetail: 'Gestiona documentos, versiones y firmas.', subscriptionDetail: 'Mejora la visibilidad y tus herramientas.', professional: 'Profesional', properties: 'Propiedades', pendingVisits: 'Visitas pendientes', completedPayments: 'Pagos completados', newListing: 'Nueva publicación', createDetail: 'Crea un anuncio atractivo con fotos, características y precio.', hubTitle: 'Centro de gestión' },
  fr: { propertiesDetail: 'Modifiez, publiez et suivez le statut de vos annonces.', requestsDetail: 'Consultez les demandes de visite et répondez-y.', paymentsDetail: 'Consultez les opérations et encaissements confirmés.', contractsDetail: 'Gérez documents, versions et signatures.', subscriptionDetail: 'Améliorez votre visibilité et vos outils.', professional: 'Professionnel', properties: 'Logements', pendingVisits: 'Visites en attente', completedPayments: 'Paiements terminés', newListing: 'Nouvelle annonce', createDetail: 'Créez une annonce attrayante avec photos, caractéristiques et prix.', hubTitle: 'Centre de gestion' },
  en: { propertiesDetail: 'Edit, publish and track the status of your listings.', requestsDetail: 'Review and answer visit requests.', paymentsDetail: 'See transactions and confirmed payouts.', contractsDetail: 'Manage documents, versions and signatures.', subscriptionDetail: 'Boost your visibility and tools.', professional: 'Professional', properties: 'Properties', pendingVisits: 'Pending visits', completedPayments: 'Completed payments', newListing: 'New listing', createDetail: 'Create an attractive listing with photos, features and price.', hubTitle: 'Management hub' },
});

const statsCopy = defineCopy({
  es: { title: 'Actividad de tus viviendas', views: 'Vistas', contacts: 'Contactos', agreements: 'Acuerdos', trend: 'Últimos seis meses', properties: 'Anuncios', unavailable: 'No se pudieron cargar las estadísticas.', retry: 'Reintentar' },
  fr: { title: 'Activité de vos logements', views: 'Vues', contacts: 'Contacts', agreements: 'Accords', trend: 'Six derniers mois', properties: 'Annonces', unavailable: 'Impossible de charger les statistiques.', retry: 'Réessayer' },
  en: { title: 'Your property activity', views: 'Views', contacts: 'Contacts', agreements: 'Agreements', trend: 'Last six months', properties: 'Listings', unavailable: 'Could not load statistics.', retry: 'Retry' },
});

const activityCopy = defineCopy({
  es: { title: 'Actividades recientes', loading: 'Cargando actividades…', unavailable: 'No se pudieron cargar las actividades.', empty: 'Todavía no hay actividad reciente.' },
  fr: { title: 'Activités récentes', loading: 'Chargement des activités…', unavailable: 'Impossible de charger les activités.', empty: 'Aucune activité récente pour le moment.' },
  en: { title: 'Recent activity', loading: 'Loading activity…', unavailable: 'Could not load activity.', empty: 'There is no recent activity yet.' },
});

const nextStepsCopy = defineCopy({
  es: { title: 'Próximos pasos', none: 'No tienes acciones pendientes en tus viviendas.', publishFirst: 'Publica tu primera vivienda para empezar a recibir contactos.', reviewSuspended: 'Revisa tus viviendas suspendidas ({count}).', completeListings: 'Completa tus anuncios para que los interesados puedan encontrarlos y contactarte.', expiresToday: 'Tu plan vence hoy. Revisa su renovación.', expiresTomorrow: 'Tu plan vence mañana. Revisa su renovación.', expiresSoon: 'Tu plan vence en {days} días. Revisa su renovación.' },
  fr: { title: 'Prochaines étapes', none: 'Aucune action en attente sur vos logements.', publishFirst: 'Publiez votre premier logement pour commencer à recevoir des contacts.', reviewSuspended: 'Vérifiez vos logements suspendus ({count}).', completeListings: 'Complétez vos annonces pour que les intéressés puissent les trouver et vous contacter.', expiresToday: 'Votre formule expire aujourd’hui. Vérifiez son renouvellement.', expiresTomorrow: 'Votre formule expire demain. Vérifiez son renouvellement.', expiresSoon: 'Votre formule expire dans {days} jours. Vérifiez son renouvellement.' },
  en: { title: 'Next steps', none: 'You have no pending actions on your homes.', publishFirst: 'Publish your first home to start receiving contacts.', reviewSuspended: 'Review your suspended homes ({count}).', completeListings: 'Complete your listings so interested people can find and contact you.', expiresToday: 'Your plan expires today. Check its renewal.', expiresTomorrow: 'Your plan expires tomorrow. Check its renewal.', expiresSoon: 'Your plan expires in {days} days. Check its renewal.' },
});

type ManageLink = { label: string; href: Href; icon: typeof Building2; badge?: string };

function nextStepLink(step: OwnerNextStep, copy: (typeof nextStepsCopy)['es']): ManageLink {
  switch (step.kind) {
    case 'publishFirst':
      return { label: copy.publishFirst, href: '/owner/property/create', icon: Building2 };
    case 'reviewSuspended':
      return { label: interpolate(copy.reviewSuspended, { count: step.count }), href: '/owner/properties', icon: Building2 };
    case 'completeListings':
      return { label: copy.completeListings, href: '/owner/properties', icon: FileText };
    case 'planExpiring': {
      const label = step.days <= 0 ? copy.expiresToday : step.days === 1 ? copy.expiresTomorrow : interpolate(copy.expiresSoon, { days: step.days });
      return { label, href: '/owner/subscription', icon: Crown };
    }
  }
}

const isPending = (request: VisitRequest) => request.status === 'pending';
const isConfirmed = (request: VisitRequest) => request.status === 'accepted';

/** Panel de propietario del rediseño B: saludo, solicitudes en carrusel, viviendas y accesos. */
export default function OwnerHome() {
  const { user } = useAuth();
  const { palette, resolvedMode } = useAppTheme();
  const { t, locale } = useI18n();
  const copy = useCopy(ownerHomeCopy);
  const statsText = useCopy(statsCopy);
  const activityText = useCopy(activityCopy);
  const insets = useSafeAreaInsets();
  const { twoPanes } = useWindowSize();
  // agreements.owner_id guarda el uuid de public.users, no el id de Clerk.
  const profileId = useProfileId();
  const stats = useQuery({ queryKey: ['owner-dashboard', profileId], queryFn: () => fetchOwnerDashboardStats(profileId!), enabled: Boolean(profileId) });
  const recentActivity = useQuery({ queryKey: ['owner-dashboard-activity', profileId], queryFn: () => fetchOwnerRecentActivity(profileId!), enabled: Boolean(profileId) });
  const requests = useQuery({ queryKey: visitRequestKeys.owner(profileId ?? 'pending'), queryFn: () => fetchOwnerVisitRequests(profileId!), enabled: Boolean(profileId) });
  const nextStepsText = useCopy(nextStepsCopy);
  const ownerProperties = useOwnerProperties();
  // Sin suscripción legible solo se omite el aviso de vencimiento; los demás pasos siguen siendo válidos.
  const subscription = useQuery({ queryKey: ['owner-dashboard-subscription', profileId], queryFn: () => fetchOwnerSubscriptionState(profileId!), enabled: Boolean(profileId) });
  const nextSteps = ownerProperties.data && stats.data
    ? ownerNextSteps({
        totalProperties: ownerProperties.data.length,
        suspendedProperties: ownerProperties.data.filter((property) => property.status === 'suspended').length,
        contacts: stats.data.contacts,
        subscriptionStatus: subscription.data?.status ?? 'unknown',
        daysRemaining: daysUntil(subscription.data?.endDate),
      })
    : null;
  const [view, setView] = useState<'pending' | 'confirmed'>('pending');
  const pending = (requests.data ?? []).filter(isPending);
  const confirmed = (requests.data ?? []).filter(isConfirmed);
  const shown = view === 'pending' ? pending : confirmed;
  const firstName = user?.name.trim().split(/\s+/)[0] ?? '';

  // En dos columnas el ancho y el margen los pone el contenedor.
  const pageStyle = twoPanes ? styles.pageInColumn : styles.page;

  const links: ManageLink[] = [
    { label: t('myProperties'), href: '/owner/properties', icon: Building2 },
    { label: t('requests'), href: '/owner/requests' as Href, icon: Calendar },
    { label: t('payments'), href: '/owner/payments', icon: CreditCard },
    { label: t('contracts'), href: '/owner/contracts', icon: FileText },
    { label: t('subscription'), href: '/owner/subscription', icon: Crown, badge: copy.professional },
  ];

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <LinearGradient colors={resolvedMode === 'dark' ? [brand.dark.background, brand.dark.surface] : premiumScreenGradient} locations={resolvedMode === 'dark' ? [0, 1] : [0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={[styles.content, twoPanes && styles.contentWide, { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 12, paddingBottom: insets.bottom + 40 }]}>
        <View style={pageStyle}>
          <LargeTitle
            title={firstName ? t('greeting', { name: firstName }) : t('ownerPanel')}
            description={t('ownerPanelSubtitle')}
            leading={<CircleButton label={t('back')} onPress={() => router.back()}><ArrowLeft color={palette.text} size={21} /></CircleButton>}
            accessory={
              <View style={styles.mode}>
                <Text style={[styles.modeText, { color: palette.textSecondary }]}>{t('ownerMode')}</Text>
                {user ? <UserAvatar name={user.name} uri={user.avatar} size={36} onPress={() => router.push('/(tabs)/profile')} /> : null}
              </View>
            }
          />
        </View>

        <View style={twoPanes ? styles.columns : styles.content}>
        <View style={twoPanes ? styles.column : styles.content}>
        <View style={pageStyle}>
          <View style={styles.overviewMetrics}>
            <MetricCard loading={ownerProperties.isPending} label={t('myProperties')} value={ownerProperties.data?.length ?? 0} icon={Building2} />
            <MetricCard loading={requests.isPending} label={t('requests')} value={pending.length} icon={Calendar} tone={palette.brandIcon} />
            <MetricCard loading={stats.isLoading} label={t('contracts')} value={stats.data?.agreements ?? 0} icon={FileText} tone={palette.brandIcon} />
          </View>

          <View accessibilityRole="tablist" style={styles.segments}>
            {([['pending', t('pendingCount', { count: requests.isPending ? '…' : String(pending.length) })], ['confirmed', t('confirmedVisits')]] as const).map(([key, label]) => {
              const selected = view === key;
              return (
                <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }} android_ripple={pressRipple} onPress={() => setView(key)} style={({ pressed }) => [styles.segment, { borderColor: selected ? palette.brand : palette.border, backgroundColor: selected ? palette.brand : palette.surface }, pressed && styles.pressed]}>
                  <Text style={[styles.segmentText, { color: selected ? 'white' : palette.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
            {shown.length ? shown.map((request) => (
              <Pressable key={request.id} accessibilityRole="button" android_ripple={pressRipple} onPress={() => router.push('/owner/requests' as Href)} style={({ pressed }) => [styles.requestCard, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
                <Text style={[styles.requestKind, { color: palette.brandText }]}>{isPending(request) ? t('visitRequestLabel') : t('visitConfirmedLabel')}</Text>
                <Text numberOfLines={2} style={[styles.requestTitle, { color: palette.text }]}>{request.propertyTitle}</Text>
                <Text style={[styles.caption, { color: palette.textSecondary }]}>{formatDate(request.proposedAt, locale)}</Text>
              </Pressable>
            )) : requests.isPending ? [0, 1].map((key) => (
              <View key={key} style={[styles.requestCard, { borderColor: palette.border }]}>
                <SkeletonGroup label={t('loading')}><View style={styles.requestLoading}><SkeletonBlock width="50%" height={12} /><SkeletonBlock width="86%" height={16} /><SkeletonBlock width="64%" height={12} /></View></SkeletonGroup>
              </View>
            )) : (
              <View style={[styles.requestCard, styles.emptyCard, { borderColor: palette.border }]}>
                <Text style={[styles.caption, { color: palette.textSecondary }]}>{t('noVisitRequests')}</Text>
              </View>
            )}
          </ScrollView>
        </View>

        <View style={pageStyle}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{statsText.title}</Text>
          {stats.data ? <>
            <View style={styles.statsGrid}>
              {([[statsText.views, stats.data.views], [statsText.contacts, stats.data.contacts], [statsText.agreements, stats.data.agreements]] as const).map(([label, value]) => (
                <View key={label} style={[styles.statCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <Text style={[styles.statValue, { color: palette.text }]}>{value}</Text>
                  <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.trendCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.homeTitle, { color: palette.text }]}>{statsText.trend}</Text>
              {stats.data.trend.map((point) => {
                const max = Math.max(1, ...stats.data!.trend.map((item) => Math.max(item.contacts, item.properties)));
                return <View key={point.key} style={styles.trendRow}>
                  <Text style={[styles.caption, { color: palette.textSecondary, width: 56 }]}>{point.key.slice(5)}</Text>
                  <View style={[styles.trendTrack, { backgroundColor: palette.subtle }]}><View style={{ width: `${point.contacts / max * 100}%`, height: 8, borderRadius: 4, backgroundColor: palette.brand }} /></View>
                  <Text style={[styles.caption, { color: palette.text, minWidth: 36, textAlign: 'right' }]}>{point.contacts}</Text>
                </View>;
              })}
              <Text style={[styles.caption, { color: palette.textSecondary }]}>{statsText.contacts} · {statsText.properties}: {stats.data.trend.reduce((sum, item) => sum + item.properties, 0)}</Text>
            </View>
          </> : stats.isLoading ? <LoadingSkeleton variant="metrics" label={t('loading')} /> : <View style={styles.group}><Text style={[styles.caption, { color: palette.errorText }]}>{statsText.unavailable}</Text><PremiumButton variant="secondary" label={statsText.retry} onPress={() => void stats.refetch()} /></View>}
        </View>

        </View>
        <View style={twoPanes ? styles.column : styles.content}>
        {nextSteps ? (
          <View style={pageStyle}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{nextStepsText.title}</Text>
            {nextSteps.length ? (
              <View style={[styles.links, { borderColor: palette.border, backgroundColor: palette.surface }]}>
                {nextSteps.map((step, index) => <ManageRow key={step.kind} link={nextStepLink(step, nextStepsText)} palette={palette} first={index === 0} />)}
              </View>
            ) : (
              <Text style={[styles.caption, { color: palette.textSecondary }]}>{nextStepsText.none}</Text>
            )}
          </View>
        ) : null}

        <View style={pageStyle}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{activityText.title}</Text>
          <View style={[styles.activityList, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            {recentActivity.data?.length ? recentActivity.data.map((activity, index) => (
              <View key={activity.id} style={[styles.activityRow, index > 0 && { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <View style={[styles.activityDot, { backgroundColor: activity.type === 'contact' ? palette.brand : palette.textSecondary }]} />
                <View style={styles.flex}>
                  <Text style={[styles.homeTitle, { color: palette.text }]}>{activity.title}</Text>
                  <Text style={[styles.caption, { color: palette.textSecondary }]}>{activity.description}</Text>
                  <Text style={[styles.activityDate, { color: palette.textSecondary }]}>{formatDate(activity.timestamp, locale)}</Text>
                </View>
              </View>
            )) : recentActivity.isLoading ? (
              <LoadingSkeleton variant="notification" count={3} label={activityText.loading} />
            ) : recentActivity.isError ? (
              <View style={styles.group}><Text style={[styles.caption, { color: palette.errorText }]}>{activityText.unavailable}</Text><PremiumButton variant="secondary" label={statsText.retry} onPress={() => void recentActivity.refetch()} /></View>
            ) : (
              <Text style={[styles.caption, { color: palette.textSecondary }]}>{activityText.empty}</Text>
            )}
          </View>
        </View>

        <View style={pageStyle}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{copy.hubTitle}</Text>
          <View style={[styles.links, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            {links.map((link, index) => <ManageRow key={String(link.href)} link={link} palette={palette} first={index === 0} />)}
          </View>
        </View>
        </View>
        </View>
      </ScrollView>
      {Platform.OS !== 'ios' ? <StatusBarScrim /> : null}
    </SafeAreaView>
  );
}

function ManageRow({ link, palette, first }: { link: ManageLink; palette: AppPalette; first: boolean }) {
  const Icon = link.icon;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={link.label} android_ripple={pressRipple} onPress={() => router.push(link.href)} style={({ pressed }) => [styles.link, !first && { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: palette.subtle }]}>
      <Icon color={palette.text} size={22} />
      <View style={styles.linkCopy}>
        <Text style={[styles.linkText, { color: palette.text }]}>{link.label}</Text>
        {link.badge ? <StatusPill label={link.badge} tone={palette.brandIcon} /> : null}
      </View>
      <ChevronRight color={palette.textSecondary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  requestLoading: { gap: 10 },
  safe: { flex: 1 },
  content: { gap: spacing.lg },
  contentWide: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: spacing.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  column: { flex: 1, minWidth: 0, gap: spacing.lg },
  pageInColumn: { gap: spacing.lg },
  page: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.lg, gap: spacing.lg },
  group: { gap: 10 },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, minWidth: 0, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 12, gap: 3 },
  statValue: { ...textSize.xxl, fontFamily: fontFamily.bold },
  trendCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 16, gap: 10 },
  activityList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 4 },
  activityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 12 },
  activityDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  activityDate: { ...textSize.xs, fontFamily: fontFamily.medium, marginTop: 5 },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trendTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  mode: { maxWidth: '100%', flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(29,102,163,0.08)' },
  modeText: { minWidth: 0, flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  overviewMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: { maxWidth: '100%', minHeight: controlHeight.sm, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, justifyContent: 'center' },
  segmentText: { ...textSize.sm, fontFamily: fontFamily.semibold, flexShrink: 1, textAlign: 'center' },
  cards: { gap: 12 },
  requestCard: { width: 230, minHeight: 88, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 12, gap: 6, overflow: 'hidden', boxShadow: cardShadow },
  emptyCard: { justifyContent: 'center', boxShadow: 'none', borderStyle: 'dashed', borderWidth: 1 },
  requestKind: { ...textSize.sm, fontFamily: fontFamily.semibold },
  requestTitle: { ...textSize.lg, fontFamily: fontFamily.bold },
  caption: { fontFamily: fontFamily.regular, ...textSize.sm },
  sectionTitle: { ...textSize.xl, fontFamily: fontFamily.bold, marginTop: spacing.sm },
  homeTitle: { ...textSize.md, fontFamily: fontFamily.bold },
  links: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' },
  link: { minHeight: controlHeight.lg, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14 },
  linkCopy: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 4 },
  linkText: { fontFamily: fontFamily.regular, minWidth: 0, ...textSize.md },
  flex: { flex: 1, minWidth: 0, gap: 3 },
  pressed: { opacity: 0.76 },
});
