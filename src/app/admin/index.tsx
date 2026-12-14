import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { operationsCopy } from '@/components/admin/operation-list';
import { RouteScreen } from '@/components/route-screen';
import { UserAvatar } from '@/components/user-avatar';
import { AlertCircle, ArrowRight, Building2, Clock, Crown, RefreshCw, ShieldCheck, UsersRound, Wallet } from '@/components/ui/icons';
import { CardColumns } from '@/components/ui/adaptive-layout';
import { HeroBadge, IconTile, MetricCard, PremiumEmptyState, SectionTitle, StatusPill } from '@/components/ui/premium';
import { cardShadow, colors, fontFamily, radius, textSize } from '@/constants/theme';
import { fetchAdminOverview } from '@/features/admin/admin.api';
import { adminReviewKeys, fetchAdminPendingCounts } from '@/features/admin/admin-reviews.api';
import { useAuth } from '@/providers/auth-context';
import { roleLabel, statusLabel } from '@/features/admin/admin-copy';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const dashboardCopy = defineCopy({
  es: { title: 'Panel de administración', subtitle: 'Supervisa usuarios, propiedades y señales que requieren atención.', superadmin: 'Superadministrador', admin: 'Administrador', usersTitle: 'Gestión de usuarios', usersBody: 'Consulta roles, estados y solicitudes de propietario.', propertiesTitle: 'Supervisión de propiedades', propertiesBody: 'Revisa publicaciones pendientes, verificadas o restringidas.', ownershipTitle: 'Verificación de propiedad', ownershipBody: 'Revisa los documentos que acreditan cada vivienda.', loadingTitle: 'Preparando el panel', loadingBody: 'Estamos validando métricas y responsabilidades administrativas.', partialTitle: 'Datos parcialmente actualizados', partialBody: 'Las herramientas siguen disponibles. Puedes reintentar la sincronización sin salir del panel.', retrySync: 'Reintentar sincronización', users: 'Usuarios', properties: 'Propiedades', pendingReviews: 'Revisiones pendientes', toReviewTitle: 'Publicaciones por revisar', toReviewDetail: 'Propiedades cuya verificación legal sigue pendiente.', upToDateTitle: 'Revisión al día', upToDateBody: 'No hay propiedades pendientes de verificación en este momento.', recentUsers: 'Usuarios recientes', recentUsersDetail: 'Últimas cuentas visibles para tu rol.', viewAll: 'Ver todos' },
  fr: { title: 'Panneau d’administration', subtitle: 'Supervisez utilisateurs, logements et signaux qui demandent votre attention.', superadmin: 'Super-administrateur', admin: 'Administrateur', usersTitle: 'Gestion des utilisateurs', usersBody: 'Consultez rôles, statuts et demandes de propriétaire.', propertiesTitle: 'Supervision des logements', propertiesBody: 'Examinez les annonces en attente, vérifiées ou restreintes.', ownershipTitle: 'Vérification de propriété', ownershipBody: 'Examinez les documents qui prouvent chaque logement.', loadingTitle: 'Préparation du panneau', loadingBody: 'Nous validons les statistiques et les responsabilités administratives.', partialTitle: 'Données partiellement à jour', partialBody: 'Les outils restent disponibles. Vous pouvez relancer la synchronisation sans quitter le panneau.', retrySync: 'Relancer la synchronisation', users: 'Utilisateurs', properties: 'Logements', pendingReviews: 'Vérifications en attente', toReviewTitle: 'Annonces à vérifier', toReviewDetail: 'Logements dont la vérification légale est encore en attente.', upToDateTitle: 'Vérifications à jour', upToDateBody: 'Aucun logement n’attend de vérification pour le moment.', recentUsers: 'Utilisateurs récents', recentUsersDetail: 'Derniers comptes visibles pour votre rôle.', viewAll: 'Tout voir' },
  en: { title: 'Admin dashboard', subtitle: 'Oversee users, properties and signals that need attention.', superadmin: 'Super administrator', admin: 'Administrator', usersTitle: 'User management', usersBody: 'Check roles, statuses and owner requests.', propertiesTitle: 'Property oversight', propertiesBody: 'Review pending, verified or restricted listings.', ownershipTitle: 'Ownership verification', ownershipBody: 'Review the documents that prove each home.', loadingTitle: 'Preparing the dashboard', loadingBody: 'We are validating metrics and admin responsibilities.', partialTitle: 'Partially updated data', partialBody: 'The tools are still available. You can retry the sync without leaving the dashboard.', retrySync: 'Retry sync', users: 'Users', properties: 'Properties', pendingReviews: 'Pending reviews', toReviewTitle: 'Listings to review', toReviewDetail: 'Properties whose legal verification is still pending.', upToDateTitle: 'Reviews up to date', upToDateBody: 'No properties are waiting for verification right now.', recentUsers: 'Recent users', recentUsersDetail: 'Latest accounts visible to your role.', viewAll: 'View all' },
});

const reviewQueuesCopy = defineCopy({
  es: { ownerRequestsTitle: 'Solicitudes de propietario', ownerRequestsBody: 'Revisa datos, pago y documentos antes de aprobar.', transfersTitle: 'Transferencias bancarias', transfersBody: 'Confirma o rechaza los comprobantes de pago.', rentalPaymentsTitle: 'Pagos de alquiler', rentalPaymentsBody: 'Consulta cobros y estados de las operaciones.', pendingCount: '{count} pendientes' },
  fr: { ownerRequestsTitle: 'Demandes de propriétaire', ownerRequestsBody: 'Vérifiez données, paiement et documents avant d’approuver.', transfersTitle: 'Virements bancaires', transfersBody: 'Confirmez ou refusez les justificatifs de paiement.', rentalPaymentsTitle: 'Paiements des loyers', rentalPaymentsBody: 'Consultez les encaissements et leur statut.', pendingCount: '{count} en attente' },
  en: { ownerRequestsTitle: 'Owner requests', ownerRequestsBody: 'Check details, payment and documents before approving.', transfersTitle: 'Bank transfers', transfersBody: 'Confirm or reject payment receipts.', rentalPaymentsTitle: 'Rental payments', rentalPaymentsBody: 'Review collections and payment status.', pendingCount: '{count} pending' },
});

export default function AdminDashboard() {
  const { role } = useAuth();
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(dashboardCopy);
  const queuesText = useCopy(reviewQueuesCopy);
  const operations = useCopy(operationsCopy);
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: fetchAdminOverview });
  // Sin contadores los accesos siguen disponibles; solo se omite el aviso.
  const pendingCounts = useQuery({ queryKey: adminReviewKeys.pendingCounts(), queryFn: fetchAdminPendingCounts });
  const pendingBadge = (count: number | undefined) => (count ? interpolate(queuesText.pendingCount, { count }) : undefined);
  const metrics = overview.data?.metrics;
  const unavailableSections = overview.data?.unavailableSections ?? [];
  const usersAvailable = !unavailableSections.includes('users');
  const propertiesAvailable = !unavailableSections.includes('properties');
  const pendingProperties = overview.data?.properties.filter((property) => property.legalStatus === 'pending').slice(0, 3) ?? [];
  const recentUsers = overview.data?.users.slice(0, 3) ?? [];

  return (
    <RouteScreen wideContent
      title={copy.title}
      description={copy.subtitle}
      headerContent={<HeroBadge label={role === 'superadmin' ? copy.superadmin : copy.admin} icon={ShieldCheck} />}
    >

      <CardColumns gap={10}>
        <AdminAction icon={Crown} title={queuesText.ownerRequestsTitle} description={queuesText.ownerRequestsBody} tone={colors.warning} badge={pendingBadge(pendingCounts.data?.ownerRequests)} onPress={() => router.push('/admin/owner-requests' as Href)} />
        <AdminAction icon={Wallet} title={queuesText.transfersTitle} description={queuesText.transfersBody} tone={colors.success} badge={pendingBadge(pendingCounts.data?.bankProofs)} onPress={() => router.push('/admin/bank-transfers' as Href)} />
        <AdminAction icon={Wallet} title={queuesText.rentalPaymentsTitle} description={queuesText.rentalPaymentsBody} tone={colors.primary} onPress={() => router.push('/admin/rental-payments' as Href)} />
        <AdminAction icon={Wallet} title={operations.payouts} description={operations.payoutsBody} tone={colors.success} onPress={() => router.push('/admin/payouts' as Href)} />
        <AdminAction icon={ShieldCheck} title={operations.contracts} description={operations.contractsBody} tone={colors.primary} onPress={() => router.push('/admin/contracts' as Href)} />
        {role === 'superadmin' ? <AdminAction icon={Wallet} title={operations.revenue} description={operations.revenueBody} tone={colors.success} onPress={() => router.push('/admin/revenue' as Href)} /> : null}
        {role === 'superadmin' ? <AdminAction icon={ShieldCheck} title={operations.audit} description={operations.auditBody} tone={colors.brand} onPress={() => router.push('/admin/audit' as Href)} /> : null}
        <AdminAction icon={UsersRound} title={copy.usersTitle} description={copy.usersBody} tone={colors.brand} onPress={() => router.push('/admin/users')} />
        <AdminAction icon={Building2} title={copy.propertiesTitle} description={copy.propertiesBody} tone={colors.primary} onPress={() => router.push('/admin/properties')} />
        {role === 'superadmin' ? <AdminAction icon={ShieldCheck} title={copy.ownershipTitle} description={copy.ownershipBody} tone={colors.success} onPress={() => router.push('/admin/ownership' as Href)} /> : null}
      </CardColumns>

      {overview.isLoading ? <LoadingSkeleton variant="metrics" label={copy.loadingTitle} /> : null}
      {overview.isError || unavailableSections.length ? (
        <View style={[styles.syncNotice, { backgroundColor: `${colors.warning}0E`, borderColor: `${colors.warning}2B` }]}>
          <AlertCircle color={colors.warning} size={22} />
          <View style={styles.syncCopy}>
            <Text style={[styles.syncTitle, { color: palette.text }]}>{copy.partialTitle}</Text>
            <Text style={[styles.syncDescription, { color: palette.textSecondary }]}>{copy.partialBody}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.retrySync} onPress={() => void overview.refetch()} style={styles.syncButton}>
            <RefreshCw color={colors.warning} size={19} />
          </Pressable>
        </View>
      ) : null}

      {overview.data ? (
        <>
          <View style={styles.metrics}>
            <MetricCard label={copy.users} value={metrics?.users ?? 0} icon={UsersRound} />
            <MetricCard label={copy.properties} value={metrics?.properties ?? 0} icon={Building2} tone={colors.primary} />
            <MetricCard label={copy.pendingReviews} value={metrics?.pendingProperties ?? 0} icon={AlertCircle} tone={colors.warning} />
          </View>

          {propertiesAvailable ? <SectionTitle title={copy.toReviewTitle} detail={copy.toReviewDetail} /> : null}
          {propertiesAvailable && pendingProperties.length ? (
            <CardColumns gap={9}>
              {pendingProperties.map((property) => (
                <Pressable key={property.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/property/[id]', params: { id: property.id } })} style={({ pressed }) => [styles.previewRow, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
                  <IconTile icon={Building2} tone={colors.warning} size={32} />
                  <View style={styles.previewCopy}><Text numberOfLines={1} style={[styles.previewTitle, { color: palette.text }]}>{property.title}</Text><Text numberOfLines={1} style={[styles.previewDetail, { color: palette.textSecondary }]}>{property.location}</Text></View>
                  <StatusPill label={statusLabel('pending', locale)} tone={colors.warning} icon={Clock} />
                </Pressable>
              ))}
            </CardColumns>
          ) : propertiesAvailable ? <PremiumEmptyState icon={ShieldCheck} title={copy.upToDateTitle} description={copy.upToDateBody} /> : null}

          {usersAvailable ? <SectionTitle title={copy.recentUsers} detail={copy.recentUsersDetail} action={<Pressable accessibilityRole="button" onPress={() => router.push('/admin/users')}><Text style={[styles.viewAll, { color: palette.brandText }]}>{copy.viewAll}</Text></Pressable>} /> : null}
          {usersAvailable ? <CardColumns gap={9}>
            {recentUsers.map((user) => (
              <View key={user.id} style={[styles.previewRow, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <UserAvatar name={user.name} uri={user.avatar} size={44} onPress={() => router.push({ pathname: '/users/[id]', params: { id: user.id } })} />
                <View style={styles.previewCopy}><Text numberOfLines={1} style={[styles.previewTitle, { color: palette.text }]}>{user.name}</Text><Text numberOfLines={1} style={[styles.previewDetail, { color: palette.textSecondary }]}>{user.email}</Text></View>
                <StatusPill label={roleLabel(user.role, locale)} tone={user.role === 'owner' ? colors.primary : user.role === 'client' ? colors.success : colors.brand} />
              </View>
            ))}
          </CardColumns> : null}
        </>
      ) : null}
    </RouteScreen>
  );
}

function AdminAction({ icon: Icon, title, description, tone, badge, onPress }: { icon: typeof UsersRound; title: string; description: string; tone: string; badge?: string; onPress: () => void }) {
  const { palette } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.action, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
      <View style={styles.actionHeading}>
        <Icon color={tone} size={18} />
        <Text style={[styles.actionTitle, { color: palette.text }]}>{title}</Text>
        <ArrowRight color={palette.muted} size={18} />
      </View>
      <Text style={[styles.actionDescription, { color: palette.textSecondary }]}>{description}</Text>
      {badge ? <View style={styles.actionBadge}><StatusPill label={badge} tone={colors.warning} icon={Clock} /></View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  syncNotice: { minHeight: 60, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  syncCopy: { flex: 1, minWidth: 0, gap: 3 },
  syncTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  syncDescription: { fontFamily: fontFamily.regular, ...textSize.xs },
  syncButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: `${colors.warning}16` },
  action: { minHeight: 64, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 12, gap: 6, boxShadow: cardShadow },
  actionHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  actionTitle: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.bold },
  actionDescription: { fontFamily: fontFamily.regular, ...textSize.xs },
  actionBadge: { alignItems: 'flex-start', marginTop: 4 },
  previewRow: { minHeight: 60, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  previewCopy: { flex: 1, minWidth: 0, gap: 3 },
  previewTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  previewDetail: { fontFamily: fontFamily.regular, ...textSize.xs },
  viewAll: { color: colors.brand, ...textSize.sm, fontFamily: fontFamily.semibold, paddingVertical: 8 },
  pressed: { opacity: 0.76, transform: [{ scale: 0.992 }] },
});
