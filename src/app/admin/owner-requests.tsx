import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminBenefitQueue } from '@/components/admin/admin-benefit-queue';
import { ReviewDecisionPanel } from '@/components/admin/review-decision-panel';
import { RouteScreen } from '@/components/route-screen';
import { UserAvatar } from '@/components/user-avatar';
import { AlertCircle, CheckCircle2, Clock, Crown, ExternalLink, Inbox, XCircle } from '@/components/ui/icons';
import { CardColumns } from '@/components/ui/adaptive-layout';
import { HeroBadge, PremiumButton, PremiumEmptyState, PremiumErrorState, StatusPill } from '@/components/ui/premium';
import { cardShadow, colors, fontFamily, radius, textSize, touchTarget } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import { filterOwnerRequests, filterOwnerRequestsByKind, ownerApprovalBlock, ownerRequestDocuments, ownerRequestKinds, ownerRequestStatuses, type OwnerRequestKindFilter, type OwnerRequestStatus, type OwnerUpgradeApplication, type ReviewDecision } from '@/features/admin/admin-reviews';
import { adminReviewKeys, fetchOwnerUpgradeApplications, resolveOwnerUpgradeRequest } from '@/features/admin/admin-reviews.api';
import { formatDisplayDate, isIdentityDocumentExpired } from '@/features/owner/identity-documents';
import { openOwnershipDocument } from '@/features/owner/property-ownership.api';
import { paymentProviderLabels, type PaymentProvider } from '@/features/payments/payments.api';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { AppTextInput } from '@/components/ui/app-text-input';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const requestsCopy = defineCopy({
  es: {
    title: 'Solicitudes de propietario', subtitle: 'Revisa los datos, el pago y los documentos de quien quiere publicar viviendas.', count: '{count} solicitudes', search: 'Buscar por nombre o correo', statusFilter: 'Filtrar por estado', all: 'Todas',
    pending: 'Pendientes', approved_pending_verification: 'Aprobadas · verificando', approved: 'Aprobadas', rejected: 'Rechazadas', cancelled: 'Canceladas',
    loadingTitle: 'Cargando solicitudes', loadingBody: 'Estamos consultando la cola de solicitudes.', errorTitle: 'No pudimos cargar las solicitudes', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', emptyTitle: 'No se encontraron solicitudes', emptyBody: 'Prueba con otro estado o con otra búsqueda.',
    review: 'Revisar', hide: 'Ocultar detalle', received: 'Recibida el {date}', fullName: 'Nombre completo', phone: 'Teléfono', residence: 'Residencia', nationality: 'Nacionalidad', documentType: 'Documento de identidad', documentNumber: 'Número de documento', expiry: 'Caducidad del documento', noExpiry: 'No indicada (solicitud anterior)', expiredTag: 'Caducado', plan: 'Plan', billing: 'Facturación', yearly: 'Anual', monthly: 'Mensual', method: 'Método de pago', paymentDone: 'Pago confirmado', paymentFailed: 'Pago fallido', paymentPending: 'Pago pendiente', reference: 'Referencia', providerReference: 'Referencia del proveedor', paymentCompletedAt: 'Pago completado', unknown: 'No indicado',
    dni: 'DIP', passport: 'Pasaporte', residence_card: 'Tarjeta de residencia', identity_front: 'Documento: cara frontal', identity_back: 'Documento: cara trasera', passport_data: 'Pasaporte: página de datos', property_title: 'Título de propiedad', viewDocument: 'Ver documento', noDocument: 'La solicitud no incluye este documento', documentError: 'No se pudo abrir el documento.',
    provider_pending: 'El proveedor todavía no confirmó el pago; la aprobación permanece bloqueada.', document_expired: 'El documento de identidad ha caducado: no se puede aprobar hasta que el solicitante aporte uno vigente.', superadminOnly: 'Solo el superadmin puede aprobar o rechazar solicitudes.', approve: 'Aprobar solicitud', confirm: '¿Aprobar a {name} con el plan {plan}? La cuenta pasará a verificación pendiente.', resolution: 'Resolución: {notes}', resolveError: 'No se pudo actualizar la solicitud.',
    kindFilter: 'Filtrar por tipo', kindAll: 'Todos los tipos', owner_signup: 'Altas de propietario', plan_change: 'Cambios de plan', ownerSignupTag: 'Alta de propietario', planChangeTag: 'Cambio de plan', details: 'Ver detalle', previousPlan: 'Plan anterior', newPlan: 'Plan nuevo', planChangeApplied: 'Plan aplicado', planChangeAwaitingPayment: 'Esperando el pago', planChangeInfo: 'Los cambios de plan se aplican automáticamente al confirmarse el pago; no requieren aprobación.', planChangePendingInfo: 'El propietario aún no ha completado el pago. El nuevo plan se aplicará solo cuando se confirme.',
  },
  fr: {
    title: 'Demandes de propriétaire', subtitle: 'Vérifiez les données, le paiement et les documents de ceux qui veulent publier des logements.', count: '{count} demandes', search: 'Rechercher par nom ou e-mail', statusFilter: 'Filtrer par statut', all: 'Toutes',
    pending: 'En attente', approved_pending_verification: 'Approuvées · vérification', approved: 'Approuvées', rejected: 'Refusées', cancelled: 'Annulées',
    loadingTitle: 'Chargement des demandes', loadingBody: 'Nous consultons la file des demandes.', errorTitle: 'Impossible de charger les demandes', errorBody: 'Vérifiez la connexion et réessayez.', emptyTitle: 'Aucune demande trouvée', emptyBody: 'Essayez un autre statut ou une autre recherche.',
    review: 'Examiner', hide: 'Masquer le détail', received: 'Reçue le {date}', fullName: 'Nom complet', phone: 'Téléphone', residence: 'Résidence', nationality: 'Nationalité', documentType: 'Pièce d’identité', documentNumber: 'Numéro du document', expiry: 'Expiration du document', noExpiry: 'Non indiquée (demande ancienne)', expiredTag: 'Expiré', plan: 'Formule', billing: 'Facturation', yearly: 'Annuelle', monthly: 'Mensuelle', method: 'Moyen de paiement', paymentDone: 'Paiement confirmé', paymentFailed: 'Paiement échoué', paymentPending: 'Paiement en attente', reference: 'Référence', providerReference: 'Référence du fournisseur', paymentCompletedAt: 'Paiement terminé', unknown: 'Non indiqué',
    dni: 'DIP', passport: 'Passeport', residence_card: 'Carte de résident', identity_front: 'Document : recto', identity_back: 'Document : verso', passport_data: 'Passeport : page de données', property_title: 'Titre de propriété', viewDocument: 'Voir le document', noDocument: 'La demande ne contient pas ce document', documentError: 'Impossible d’ouvrir le document.',
    provider_pending: 'Le fournisseur n’a pas encore confirmé le paiement ; l’approbation reste bloquée.', document_expired: 'La pièce d’identité a expiré : impossible d’approuver tant que le demandeur n’en fournit pas une valide.', superadminOnly: 'Seul le super-administrateur peut approuver ou refuser les demandes.', approve: 'Approuver la demande', confirm: 'Approuver {name} avec la formule {plan} ? Le compte passera en attente de vérification.', resolution: 'Décision : {notes}', resolveError: 'Impossible de mettre à jour la demande.',
    kindFilter: 'Filtrer par type', kindAll: 'Tous les types', owner_signup: 'Inscriptions de propriétaire', plan_change: 'Changements de formule', ownerSignupTag: 'Inscription de propriétaire', planChangeTag: 'Changement de formule', details: 'Voir le détail', previousPlan: 'Formule précédente', newPlan: 'Nouvelle formule', planChangeApplied: 'Formule appliquée', planChangeAwaitingPayment: 'En attente du paiement', planChangeInfo: 'Les changements de formule s’appliquent automatiquement une fois le paiement confirmé ; aucune approbation n’est nécessaire.', planChangePendingInfo: 'Le propriétaire n’a pas encore terminé le paiement. La nouvelle formule s’appliquera dès sa confirmation.',
  },
  en: {
    title: 'Owner requests', subtitle: 'Review the details, payment and documents of people who want to list homes.', count: '{count} requests', search: 'Search by name or email', statusFilter: 'Filter by status', all: 'All',
    pending: 'Pending', approved_pending_verification: 'Approved · verifying', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled',
    loadingTitle: 'Loading requests', loadingBody: 'We are fetching the request queue.', errorTitle: 'We could not load the requests', errorBody: 'Check your connection and try again.', emptyTitle: 'No requests found', emptyBody: 'Try another status or search.',
    review: 'Review', hide: 'Hide details', received: 'Received on {date}', fullName: 'Full name', phone: 'Phone', residence: 'Residence', nationality: 'Nationality', documentType: 'Identity document', documentNumber: 'Document number', expiry: 'Document expiry', noExpiry: 'Not provided (older request)', expiredTag: 'Expired', plan: 'Plan', billing: 'Billing', yearly: 'Yearly', monthly: 'Monthly', method: 'Payment method', paymentDone: 'Payment confirmed', paymentFailed: 'Payment failed', paymentPending: 'Payment pending', reference: 'Reference', providerReference: 'Provider reference', paymentCompletedAt: 'Payment completed', unknown: 'Not provided',
    dni: 'DIP', passport: 'Passport', residence_card: 'Residence card', identity_front: 'Document: front', identity_back: 'Document: back', passport_data: 'Passport: data page', property_title: 'Property title', viewDocument: 'View document', noDocument: 'The request does not include this document', documentError: 'Could not open the document.',
    provider_pending: 'The provider has not confirmed the payment yet; approval remains blocked.', document_expired: 'The identity document has expired: it cannot be approved until the applicant provides a valid one.', superadminOnly: 'Only the super administrator can approve or reject requests.', approve: 'Approve request', confirm: 'Approve {name} on the {plan} plan? The account will move to pending verification.', resolution: 'Decision: {notes}', resolveError: 'Could not update the request.',
    kindFilter: 'Filter by type', kindAll: 'All types', owner_signup: 'Owner sign-ups', plan_change: 'Plan changes', ownerSignupTag: 'Owner sign-up', planChangeTag: 'Plan change', details: 'View details', previousPlan: 'Previous plan', newPlan: 'New plan', planChangeApplied: 'Plan applied', planChangeAwaitingPayment: 'Awaiting payment', planChangeInfo: 'Plan changes apply automatically once the payment is confirmed; no approval is needed.', planChangePendingInfo: 'The owner has not completed the payment yet. The new plan will apply as soon as it is confirmed.',
  },
});

type StatusFilter = OwnerRequestStatus | 'all';
const statusFilters: readonly StatusFilter[] = [...ownerRequestStatuses, 'all'];
const statusTone: Record<OwnerRequestStatus, string> = { pending: colors.warning, approved_pending_verification: colors.brand, approved: colors.success, rejected: colors.error, cancelled: colors.primary };
const statusIcon = { pending: Clock, approved_pending_verification: Clock, approved: CheckCircle2, rejected: XCircle, cancelled: XCircle } as const;

const kindFilters: readonly OwnerRequestKindFilter[] = ['all', ...ownerRequestKinds];
type RequestsCopy = (typeof requestsCopy)['es'];

// Como en la web: un cambio de plan no se aprueba, se aplica al confirmarse el pago.
function requestStatusLabel(request: OwnerUpgradeApplication, copy: RequestsCopy): string {
  if (request.kind !== 'plan_change') return copy[request.status];
  if (request.status === 'approved' || request.status === 'approved_pending_verification') return copy.planChangeApplied;
  return request.status === 'pending' ? copy.planChangeAwaitingPayment : copy[request.status];
}

function planLabel(request: OwnerUpgradeApplication): string {
  const next = request.planType.toUpperCase();
  return request.kind === 'plan_change' && request.previousPlanType ? `${request.previousPlanType.toUpperCase()} → ${next}` : next;
}

function paymentMethodLabel(method: string): string {
  if (method === 'stripe') return 'Stripe';
  if (method === 'paypal') return 'PayPal';
  return paymentProviderLabels[method as PaymentProvider] ?? method;
}

export default function AdminOwnerRequests() {
  const { palette } = useAppTheme();
  const copy = useCopy(requestsCopy);
  // "Todas" por defecto: los cambios de plan nunca quedan pendientes de revisión.
  const [status, setStatus] = useState<StatusFilter>('all');
  const [kind, setKind] = useState<OwnerRequestKindFilter>('all');
  const [search, setSearch] = useState('');
  const queue = useQuery({ queryKey: adminReviewKeys.ownerRequests(status), queryFn: () => fetchOwnerUpgradeApplications(status) });
  const visible = filterOwnerRequests(filterOwnerRequestsByKind(queue.data ?? [], kind), search);

  return (
    <RouteScreen wideContent title={copy.title} description={copy.subtitle} headerContent={queue.data ? <HeroBadge label={interpolate(copy.count, { count: visible.length })} icon={Crown} /> : undefined}>
      <AdminBenefitQueue />
      <AppTextInput accessibilityLabel={copy.search} placeholder={copy.search} placeholderTextColor={palette.muted} value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} style={[styles.search, { borderColor: palette.border, color: palette.text, backgroundColor: palette.surface }]} />
      <ScrollView horizontal accessibilityLabel={copy.statusFilter} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {statusFilters.map((item) => {
          const selected = item === status;
          return <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setStatus(item)} style={[styles.filter, { backgroundColor: selected ? colors.brand : palette.surface, borderColor: selected ? colors.brand : palette.border }]}><Text style={[styles.filterText, { color: selected ? 'white' : palette.textSecondary }]}>{copy[item]}</Text></Pressable>;
        })}
      </ScrollView>
      <ScrollView horizontal accessibilityLabel={copy.kindFilter} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {kindFilters.map((item) => {
          const selected = item === kind;
          return <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setKind(item)} style={[styles.filter, { backgroundColor: selected ? colors.brand : palette.surface, borderColor: selected ? colors.brand : palette.border }]}><Text style={[styles.filterText, { color: selected ? 'white' : palette.textSecondary }]}>{item === 'all' ? copy.kindAll : copy[item]}</Text></Pressable>;
        })}
      </ScrollView>
      {queue.isLoading ? <LoadingSkeleton variant="card" label={copy.loadingTitle} /> : null}
      {queue.isError ? <PremiumErrorState title={copy.errorTitle} description={copy.errorBody} onRetry={() => void queue.refetch()} /> : null}
      {queue.data && !visible.length ? <PremiumEmptyState icon={Inbox} title={copy.emptyTitle} description={copy.emptyBody} /> : null}
      <CardColumns>
        {visible.map((request) => <RequestCard key={request.id} request={request} />)}
      </CardColumns>
    </RouteScreen>
  );
}

function RequestCard({ request }: { request: OwnerUpgradeApplication }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(requestsCopy);
  const [open, setOpen] = useState(false);
  const paymentLabel = request.paymentStatus === 'completed' ? copy.paymentDone : request.paymentStatus === 'failed' ? copy.paymentFailed : copy.paymentPending;

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.identity}>
        <UserAvatar name={request.userName || request.fullName || request.userEmail || '?'} uri={request.userAvatar} size={44} />
        <View style={styles.identityText}>
          <Text style={[styles.title, { color: palette.text }]}>{request.userName || request.fullName || copy.unknown}</Text>
          <Text selectable style={[styles.meta, { color: palette.textSecondary }]}>{request.userEmail}</Text>
        </View>
      </View>
      <View style={styles.badges}>
        <StatusPill label={request.kind === 'plan_change' ? copy.planChangeTag : copy.ownerSignupTag} tone={request.kind === 'plan_change' ? colors.primary : colors.brand} />
        <StatusPill label={requestStatusLabel(request, copy)} tone={statusTone[request.status]} icon={statusIcon[request.status]} />
        <StatusPill label={planLabel(request)} tone={colors.brand} />
        <StatusPill label={`${paymentMethodLabel(request.paymentMethod)} · ${paymentLabel}`} tone={request.paymentStatus === 'completed' ? colors.success : request.paymentStatus === 'failed' ? colors.error : colors.warning} />
      </View>
      <Text style={[styles.meta, { color: palette.textSecondary }]}>{interpolate(copy.received, { date: request.createdAt ? formatDate(request.createdAt, locale) : copy.unknown })}</Text>
      <PremiumButton variant="secondary" size="md" label={open ? copy.hide : request.kind === 'plan_change' ? copy.details : copy.review} onPress={() => setOpen((value) => !value)} />
      {open ? (request.kind === 'plan_change' ? <PlanChangeDetail request={request} /> : <RequestDetail request={request} />) : null}
    </View>
  );
}

/** Cambio de plan: sin documentos ni decisión, solo el plan y el pago. */
function PlanChangeDetail({ request }: { request: OwnerUpgradeApplication }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(requestsCopy);
  const rows: [string, string | undefined][] = [
    [copy.previousPlan, request.previousPlanType?.toUpperCase()],
    [copy.newPlan, request.planType.toUpperCase()],
    [copy.billing, request.isYearly ? copy.yearly : copy.monthly],
    [copy.method, paymentMethodLabel(request.paymentMethod)],
    [copy.reference, request.paymentReference],
    [copy.providerReference, request.paymentProviderReference],
    [copy.paymentCompletedAt, request.paymentCompletedAt ? formatDate(request.paymentCompletedAt, locale) : undefined],
  ];
  return (
    <View style={styles.detail}>
      <View style={styles.rows}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={[styles.meta, { color: palette.textSecondary }]}>{label}</Text>
            <Text selectable style={[styles.value, { color: palette.text }]}>{value || copy.unknown}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.meta, { color: palette.textSecondary }]}>{request.status === 'pending' ? copy.planChangePendingInfo : copy.planChangeInfo}</Text>
    </View>
  );
}

function RequestDetail({ request }: { request: OwnerUpgradeApplication }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const { role } = useAuth();
  const copy = useCopy(requestsCopy);
  const client = useQueryClient();
  const profileId = useProfileId();
  const [documentFailed, setDocumentFailed] = useState(false);
  const resolve = useMutation({
    retry: false,
    mutationFn: ({ decision, notes }: { decision: ReviewDecision; notes: string }) => resolveOwnerUpgradeRequest({ requestId: request.id, adminId: profileId!, decision, notes }),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: adminReviewKeys.all }), client.invalidateQueries({ queryKey: ['admin', 'overview'] })]),
  });
  const block = ownerApprovalBlock(request);
  const expired = isIdentityDocumentExpired(request.identityDocumentExpiresAt);
  const expiry = request.identityDocumentExpiresAt ? `${formatDisplayDate(request.identityDocumentExpiresAt)}${expired ? ` · ${copy.expiredTag}` : ''}` : copy.noExpiry;
  const rows: [string, string | undefined][] = [
    [copy.fullName, request.fullName],
    [copy.phone, request.phoneNumber],
    [copy.residence, request.residenceLocation],
    [copy.nationality, request.nationality],
    [copy.documentType, copy[request.documentType]],
    [copy.documentNumber, request.documentNumber],
    [copy.expiry, expiry],
    [copy.plan, request.planType.toUpperCase()],
    [copy.billing, request.isYearly ? copy.yearly : copy.monthly],
    [copy.method, paymentMethodLabel(request.paymentMethod)],
    [copy.reference, request.paymentReference],
    [copy.providerReference, request.paymentProviderReference],
    [copy.paymentCompletedAt, request.paymentCompletedAt ? formatDate(request.paymentCompletedAt, locale) : undefined],
  ];
  const openDocument = (path: string) => {
    setDocumentFailed(false);
    openOwnershipDocument(path).catch(() => setDocumentFailed(true));
  };

  return (
    <View style={styles.detail}>
      <View style={styles.rows}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={[styles.meta, { color: palette.textSecondary }]}>{label}</Text>
            <Text selectable style={[styles.value, { color: palette.text }]}>{value || copy.unknown}</Text>
          </View>
        ))}
      </View>
      {ownerRequestDocuments(request).map((document) => (
        <View key={document.kind} style={[styles.document, { borderColor: palette.border }]}>
          <Text style={[styles.value, { color: palette.text }]}>{copy[document.kind]}</Text>
          {document.path ? <PremiumButton variant="ghost" size="sm" icon={ExternalLink} label={copy.viewDocument} onPress={() => openDocument(document.path as string)} /> : <Text style={[styles.meta, { color: palette.textSecondary }]}>{copy.noDocument}</Text>}
        </View>
      ))}
      {documentFailed ? <Text accessibilityRole="alert" style={[styles.meta, { color: palette.errorText }]}>{copy.documentError}</Text> : null}
      {request.status !== 'pending' && request.adminNotes ? <Text selectable style={[styles.value, { color: palette.text }]}>{interpolate(copy.resolution, { notes: request.adminNotes })}</Text> : null}
      {request.status === 'pending' && block ? (
        <View accessibilityRole="alert" style={styles.notice}>
          <AlertCircle color={colors.warning} size={18} />
          <Text style={[styles.meta, styles.noticeText, { color: palette.text }]}>{copy[block]}</Text>
        </View>
      ) : null}
      {request.status === 'pending' && role !== 'superadmin' ? <Text style={[styles.meta, { color: palette.textSecondary }]}>{copy.superadminOnly}</Text> : null}
      {request.status === 'pending' && role === 'superadmin' ? (
        <ReviewDecisionPanel
          approveLabel={copy.approve}
          confirmMessage={interpolate(copy.confirm, { name: request.fullName ?? request.userName, plan: request.planType.toUpperCase() })}
          approveDisabled={Boolean(block) || !profileId}
          pendingDecision={resolve.isPending ? resolve.variables.decision : undefined}
          error={resolve.error ? resolve.error.message || copy.resolveError : null}
          onDecide={(decision, notes) => resolve.mutate({ decision, notes })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { minHeight: touchTarget, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, fontSize: textSize.md.fontSize, fontFamily: fontFamily.regular },
  filters: { gap: 8 },
  filter: { minHeight: touchTarget, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  filterText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 16, gap: 8, boxShadow: cardShadow },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identityText: { flex: 1, minWidth: 0 },
  title: { ...textSize.md, fontFamily: fontFamily.bold },
  meta: { ...textSize.xs, fontFamily: fontFamily.regular },
  value: { ...textSize.sm, fontFamily: fontFamily.medium },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  detail: { gap: 10 },
  rows: { gap: 8 },
  row: { gap: 2 },
  document: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: 12, gap: 6 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  noticeText: { flex: 1 },
});
