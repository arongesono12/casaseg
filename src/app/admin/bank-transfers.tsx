import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ReviewDecisionPanel } from '@/components/admin/review-decision-panel';
import { RouteScreen } from '@/components/route-screen';
import { ExternalLink, Inbox, Wallet } from '@/components/ui/icons';
import { CardColumns } from '@/components/ui/adaptive-layout';
import { HeroBadge, PremiumButton, PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { cardShadow, fontFamily, radius, textSize } from '@/constants/theme';
import type { AdminBankTransferProof, ReviewDecision } from '@/features/admin/admin-reviews';
import { adminReviewKeys, fetchPendingBankTransferProofs, openBankTransferReceipt, reviewBankTransferProof } from '@/features/admin/admin-reviews.api';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate, formatXaf } from '@/utils/formatters';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const transfersCopy = defineCopy({
  es: { title: 'Transferencias bancarias', subtitle: 'Comprueba cada comprobante con el extracto del banco antes de confirmar el ingreso.', count: '{count} por revisar', loadingTitle: 'Cargando comprobantes', loadingBody: 'Estamos consultando los comprobantes pendientes.', errorTitle: 'No pudimos cargar los comprobantes', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', emptyTitle: 'No hay comprobantes pendientes', emptyBody: 'Los nuevos comprobantes aparecerán aquí.', amountUnknown: 'Importe no disponible', sender: 'Ordenante', reference: 'Referencia bancaria', paymentReference: 'Referencia del pago', transferredAt: 'Fecha de la transferencia', tenant: 'Inquilino', owner: 'Propietario', file: 'Archivo', unknown: 'No indicado', openReceipt: 'Ver comprobante', receiptError: 'No se pudo abrir el comprobante.', approve: 'Aprobar ingreso', confirm: 'Confirmar el ingreso de {amount} con referencia {reference}. El pago quedará completado y se iniciará la liquidación al propietario.', reviewError: 'No se pudo revisar el comprobante.' },
  fr: { title: 'Virements bancaires', subtitle: 'Vérifiez chaque justificatif avec le relevé bancaire avant de confirmer l’encaissement.', count: '{count} à examiner', loadingTitle: 'Chargement des justificatifs', loadingBody: 'Nous consultons les justificatifs en attente.', errorTitle: 'Impossible de charger les justificatifs', errorBody: 'Vérifiez la connexion et réessayez.', emptyTitle: 'Aucun justificatif en attente', emptyBody: 'Les nouveaux justificatifs apparaîtront ici.', amountUnknown: 'Montant indisponible', sender: 'Donneur d’ordre', reference: 'Référence bancaire', paymentReference: 'Référence du paiement', transferredAt: 'Date du virement', tenant: 'Locataire', owner: 'Propriétaire', file: 'Fichier', unknown: 'Non indiqué', openReceipt: 'Voir le justificatif', receiptError: 'Impossible d’ouvrir le justificatif.', approve: 'Approuver l’encaissement', confirm: 'Confirmer l’encaissement de {amount}, référence {reference}. Le paiement sera terminé et le versement au propriétaire sera lancé.', reviewError: 'Impossible d’examiner le justificatif.' },
  en: { title: 'Bank transfers', subtitle: 'Check each receipt against the bank statement before confirming the deposit.', count: '{count} to review', loadingTitle: 'Loading receipts', loadingBody: 'We are fetching the pending receipts.', errorTitle: 'We could not load the receipts', errorBody: 'Check your connection and try again.', emptyTitle: 'No pending receipts', emptyBody: 'New receipts will appear here.', amountUnknown: 'Amount unavailable', sender: 'Sender', reference: 'Bank reference', paymentReference: 'Payment reference', transferredAt: 'Transfer date', tenant: 'Tenant', owner: 'Owner', file: 'File', unknown: 'Not provided', openReceipt: 'View receipt', receiptError: 'Could not open the receipt.', approve: 'Approve deposit', confirm: 'Confirm the deposit of {amount} with reference {reference}. The payment will be completed and the owner payout will start.', reviewError: 'Could not review the receipt.' },
});

function amountLabel(proof: AdminBankTransferProof, locale: string): string | null {
  if (proof.amount === null) return null;
  if (proof.currency === 'XAF' || proof.currency === 'FCFA') return formatXaf(proof.amount, undefined, locale);
  return `${proof.amount} ${proof.currency}`;
}

export default function AdminBankTransfers() {
  const copy = useCopy(transfersCopy);
  const queue = useQuery({ queryKey: adminReviewKeys.bankProofs(), queryFn: fetchPendingBankTransferProofs });

  return (
    <RouteScreen wideContent title={copy.title} description={copy.subtitle} headerContent={queue.data ? <HeroBadge label={interpolate(copy.count, { count: queue.data.length })} icon={Wallet} /> : undefined}>
      {queue.isLoading ? <LoadingSkeleton variant="card" label={copy.loadingTitle} /> : null}
      {queue.isError ? <PremiumErrorState title={copy.errorTitle} description={copy.errorBody} onRetry={() => void queue.refetch()} /> : null}
      {queue.data && !queue.data.length ? <PremiumEmptyState icon={Inbox} title={copy.emptyTitle} description={copy.emptyBody} /> : null}
      <CardColumns>
        {queue.data?.map((proof) => <ProofCard key={proof.id} proof={proof} />)}
      </CardColumns>
    </RouteScreen>
  );
}

function ProofCard({ proof }: { proof: AdminBankTransferProof }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(transfersCopy);
  const client = useQueryClient();
  const [receiptFailed, setReceiptFailed] = useState(false);
  const review = useMutation({
    // Reintentar podría repetir una aprobación ya aplicada a medias en el servidor.
    retry: false,
    mutationFn: ({ decision, notes }: { decision: ReviewDecision; notes: string }) => reviewBankTransferProof({ proofId: proof.id, decision, notes }),
    // También tras un error: el servidor responde con error si aprueba pero no concilia.
    onSettled: () => client.invalidateQueries({ queryKey: adminReviewKeys.all }),
  });
  const amount = amountLabel(proof, locale);
  const openReceipt = () => {
    setReceiptFailed(false);
    openBankTransferReceipt(proof.receiptPath).catch(() => setReceiptFailed(true));
  };
  const rows: [string, string][] = [
    [copy.sender, proof.senderName || copy.unknown],
    [copy.reference, proof.bankReference || copy.unknown],
    [copy.paymentReference, proof.paymentReference || copy.unknown],
    [copy.transferredAt, proof.transferredAt ? formatDate(proof.transferredAt, locale) : copy.unknown],
    [copy.tenant, [proof.tenantName, proof.tenantEmail].filter(Boolean).join(' · ') || copy.unknown],
    [copy.owner, proof.ownerName ?? copy.unknown],
    [copy.file, proof.originalFileName || copy.unknown],
  ];

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.title, { color: palette.text }]}>{proof.propertyTitle ?? proof.paymentReference}</Text>
      <Text selectable style={[styles.amount, { color: amount ? palette.text : palette.errorText }]}>{amount ?? copy.amountUnknown}</Text>
      <View style={styles.rows}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
            <Text selectable style={[styles.value, { color: palette.text }]}>{value}</Text>
          </View>
        ))}
      </View>
      <PremiumButton variant="secondary" size="md" icon={ExternalLink} label={copy.openReceipt} onPress={openReceipt} />
      {receiptFailed ? <Text accessibilityRole="alert" style={[styles.label, { color: palette.errorText }]}>{copy.receiptError}</Text> : null}
      <ReviewDecisionPanel
        approveLabel={copy.approve}
        confirmMessage={interpolate(copy.confirm, { amount: amount ?? copy.amountUnknown, reference: proof.bankReference })}
        approveDisabled={amount === null}
        pendingDecision={review.isPending ? review.variables.decision : undefined}
        error={review.error ? review.error.message || copy.reviewError : null}
        onDecide={(decision, notes) => review.mutate({ decision, notes })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 16, gap: 10, boxShadow: cardShadow },
  title: { ...textSize.md, fontFamily: fontFamily.bold },
  amount: { ...textSize.lg, fontFamily: fontFamily.bold },
  rows: { gap: 8 },
  row: { gap: 2 },
  label: { ...textSize.xs, fontFamily: fontFamily.regular },
  value: { ...textSize.sm, fontFamily: fontFamily.medium },
});
