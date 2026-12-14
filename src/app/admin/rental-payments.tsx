import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminPaymentTicketSearch } from '@/components/admin-payment-ticket-search';
import { RouteScreen } from '@/components/route-screen';
import { CreditCard, Search, Wallet } from '@/components/ui/icons';
import { CardColumns } from '@/components/ui/adaptive-layout';
import { MetricCard, PremiumButton, PremiumEmptyState, PremiumErrorState, StatusPill } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import { fetchAdminRentalPayments, fetchAdminRentalPaymentsSummary } from '@/features/admin/admin-rental-payments.api';
import type { AdminRentalPayment } from '@/features/admin/admin-rental-payments.model';
import type { PaymentOrderStatus } from '@/features/payments/payment-order-state';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate, formatXaf } from '@/utils/formatters';
import { AppTextInput } from '@/components/ui/app-text-input';
import { LoadingSkeleton } from '@/components/ui/skeleton';

type StatusFilter = PaymentOrderStatus | 'all';
const statuses: StatusFilter[] = ['all', 'pending', 'awaiting_review', 'processing', 'completed', 'failed', 'cancelled', 'expired'];
const pageSize = 25;

const copy = defineCopy({
  es: { title: 'Pagos de alquiler', subtitle: 'Consulta los cobros de las viviendas bajo tu supervisión.', search: 'Vivienda, persona o referencia', all: 'Todos', pending: 'Pendiente', awaiting_review: 'En revisión', processing: 'En proceso', completed: 'Completado', failed: 'Fallido', cancelled: 'Cancelado', expired: 'Caducado', orders: 'Operaciones', collected: 'Cobrado', toCollect: 'Pendiente de cobro', loading: 'Cargando pagos', loadingBody: 'Consultando las operaciones de alquiler.', error: 'No pudimos cargar los pagos', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', empty: 'Sin pagos para esta búsqueda', emptyBody: 'Prueba otra referencia o estado.', retry: 'Reintentar', more: 'Ver más pagos', owner: 'Propietario', tenant: 'Inquilino', method: 'Método', reference: 'Referencia', proof: 'Comprobante', unknown: 'No indicado' },
  fr: { title: 'Paiements des loyers', subtitle: 'Consultez les encaissements des logements sous votre supervision.', search: 'Logement, personne ou référence', all: 'Tous', pending: 'En attente', awaiting_review: 'En examen', processing: 'En cours', completed: 'Terminé', failed: 'Échoué', cancelled: 'Annulé', expired: 'Expiré', orders: 'Opérations', collected: 'Encaissé', toCollect: 'À encaisser', loading: 'Chargement des paiements', loadingBody: 'Consultation des paiements de loyer.', error: 'Impossible de charger les paiements', errorBody: 'Vérifiez la connexion et réessayez.', empty: 'Aucun paiement trouvé', emptyBody: 'Essayez une autre référence ou un autre statut.', retry: 'Réessayer', more: 'Voir plus de paiements', owner: 'Propriétaire', tenant: 'Locataire', method: 'Moyen', reference: 'Référence', proof: 'Justificatif', unknown: 'Non indiqué' },
  en: { title: 'Rental payments', subtitle: 'Review collections for the homes you oversee.', search: 'Home, person or reference', all: 'All', pending: 'Pending', awaiting_review: 'Under review', processing: 'Processing', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled', expired: 'Expired', orders: 'Payments', collected: 'Collected', toCollect: 'Pending amount', loading: 'Loading payments', loadingBody: 'Fetching rental transactions.', error: 'Could not load payments', errorBody: 'Check your connection and try again.', empty: 'No matching payments', emptyBody: 'Try another reference or status.', retry: 'Retry', more: 'Load more payments', owner: 'Owner', tenant: 'Tenant', method: 'Method', reference: 'Reference', proof: 'Receipt', unknown: 'Not provided' },
});

function amountLabel(amount: number, currency: string, locale: string) {
  return currency === 'XAF' || currency === 'FCFA' ? formatXaf(amount, undefined, locale) : `${amount.toLocaleString(locale)} ${currency}`;
}

export default function AdminRentalPaymentsScreen() {
  const labels = useCopy(copy);
  const { locale } = useI18n();
  const { palette } = useAppTheme();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const summary = useQuery({ queryKey: ['admin', 'rental-payments-summary'], queryFn: fetchAdminRentalPaymentsSummary });
  const payments = useInfiniteQuery({
    queryKey: ['admin', 'rental-payments', debouncedSearch, status],
    queryFn: ({ pageParam }) => fetchAdminRentalPayments({ page: pageParam, search: debouncedSearch, status }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
      return loaded < lastPage.total && lastPage.items.length === pageSize ? pages.length : undefined;
    },
  });
  const items = payments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <RouteScreen wideContent title={labels.title} description={labels.subtitle} maxWidth={780}>
      <AdminPaymentTicketSearch />
      <View style={styles.metrics}>
        <MetricCard label={labels.orders} value={summary.data?.totalOrders ?? '—'} icon={CreditCard} />
        <MetricCard label={labels.collected} value={summary.data ? amountLabel(summary.data.collectedAmount, 'XAF', locale) : '—'} icon={Wallet} tone={colors.success} />
        <MetricCard label={labels.toCollect} value={summary.data ? amountLabel(summary.data.pendingAmount, 'XAF', locale) : '—'} icon={Wallet} tone={colors.warning} />
      </View>
      {summary.isError ? <PremiumErrorState title={labels.error} description={labels.errorBody} onRetry={() => void summary.refetch()} /> : null}

      <View style={[styles.searchField, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Search color={palette.brandIcon} size={20} />
        <AppTextInput accessibilityLabel={labels.search} value={search} onChangeText={setSearch} placeholder={labels.search} placeholderTextColor={palette.textSecondary} returnKeyType="search" style={[styles.searchInput, { color: palette.text }]} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {statuses.map((filter) => {
          const selected = status === filter;
          return <Pressable key={filter} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setStatus(filter)} style={[styles.filter, { backgroundColor: selected ? palette.brandIcon : palette.surface, borderColor: selected ? palette.brandIcon : palette.border }]}>
            <Text style={[styles.filterText, { color: selected ? colors.onBrand : palette.textSecondary }]}>{labels[filter]}</Text>
          </Pressable>;
        })}
      </ScrollView>

      {payments.isPending ? <LoadingSkeleton variant="card" label={labels.loading} /> : null}
      {payments.isError && !payments.data ? <PremiumErrorState title={labels.error} description={labels.errorBody} onRetry={() => void payments.refetch()} /> : null}
      {payments.isError && payments.data ? <PremiumErrorState title={labels.error} description={labels.errorBody} onRetry={() => void payments.refetch()} /> : null}
      {payments.isSuccess && !items.length ? <PremiumEmptyState icon={CreditCard} title={labels.empty} description={labels.emptyBody} /> : null}
      <CardColumns>{items.map((payment) => <PaymentCard key={payment.id} payment={payment} labels={labels} locale={locale} />)}</CardColumns>
      {payments.hasNextPage ? <PremiumButton variant="secondary" label={labels.more} loading={payments.isFetchingNextPage} disabled={payments.isFetchingNextPage} onPress={() => void payments.fetchNextPage()} /> : null}
    </RouteScreen>
  );
}

function PaymentCard({ payment, labels, locale }: { payment: AdminRentalPayment; labels: (typeof copy)['es']; locale: string }) {
  const { palette } = useAppTheme();
  const tone = payment.status === 'completed' ? colors.success : payment.status === 'failed' || payment.status === 'cancelled' || payment.status === 'expired' ? colors.error : colors.warning;
  const rows = [
    [labels.tenant, payment.tenantName], [labels.owner, payment.ownerName], [labels.method, payment.paymentMethod],
    [labels.reference, payment.paymentReference], ...(payment.proofStatus ? [[labels.proof, payment.proofStatus]] : []),
  ];
  return <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <View style={styles.cardHeader}>
      <Text numberOfLines={2} style={[styles.cardTitle, { color: palette.text }]}>{payment.propertyTitle ?? payment.contractNumber ?? labels.unknown}</Text>
      <StatusPill label={labels[payment.status]} tone={tone} />
    </View>
    {payment.propertyLocation ? <Text style={[styles.meta, { color: palette.textSecondary }]}>{payment.propertyLocation}</Text> : null}
    <Text style={[styles.amount, { color: palette.text }]}>{amountLabel(payment.totalDue, payment.currency, locale)}</Text>
    {rows.map(([label, value]) => <View key={label} style={styles.detailRow}>
      <Text style={[styles.meta, { color: palette.textSecondary }]}>{label}</Text>
      <Text selectable style={[styles.detailValue, { color: palette.text }]}>{value ?? labels.unknown}</Text>
    </View>)}
    {payment.createdAt ? <Text style={[styles.meta, { color: palette.textSecondary }]}>{formatDate(payment.createdAt, locale)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  searchField: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 0, ...textSize.md, fontFamily: fontFamily.regular },
  filters: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  filter: { minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill },
  filterText: { ...textSize.sm, fontFamily: fontFamily.medium },
  card: { padding: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitle: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.bold },
  amount: { ...textSize.lg, fontFamily: fontFamily.bold },
  meta: { ...textSize.xs, fontFamily: fontFamily.regular },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  detailValue: { flex: 1, minWidth: 0, textAlign: 'right', ...textSize.sm, fontFamily: fontFamily.medium },
});
