import { useMutation, useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { CheckCircle2, Download, ExternalLink } from '@/components/ui/icons';
import type { PdfAction } from '@/lib/pdf-export';
import { IconTile, PremiumButton, PremiumErrorState, SectionTitle } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import {
  fetchOwnerSubscriptionPayments,
  openSubscriptionTicket,
  ownerSubscriptionPaymentKeys,
  subscriptionProviderLabel,
} from '@/features/owner/owner-subscription-payments.api';
import {
  resolveSubscriptionAmount,
  subscriptionPlanLabel,
  subscriptionTicketLabels,
  type SubscriptionPayment,
} from '@/features/owner/owner-upgrade-ticket';
import { PAYMENT_TICKET_LOCALES } from '@/features/payments/payment-ticket';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { LoadingSkeleton } from '@/components/ui/skeleton';

// Mismos textos que ownerUpgradeTicket.history*/download* de la web.
const paymentsCopy = defineCopy({
  es: { title: 'Pagos de tu suscripción', description: 'Descarga el ticket en PDF de cada pago confirmado de tu plan.', empty: 'Todavía no tienes pagos de suscripción confirmados.', error: 'No pudimos cargar tus pagos de suscripción.', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', view: 'Ver PDF', download: 'Descargar ticket', downloading: 'Generando ticket…', downloadError: 'No se pudo generar el ticket.' },
  fr: { title: 'Paiements de votre abonnement', description: 'Téléchargez le reçu PDF de chaque paiement confirmé de votre formule.', empty: 'Aucun paiement d’abonnement confirmé pour le moment.', error: 'Impossible de charger vos paiements d’abonnement.', errorBody: 'Vérifiez la connexion et réessayez.', view: 'Voir le PDF', download: 'Télécharger le reçu', downloading: 'Génération du reçu…', downloadError: 'Impossible de générer le reçu.' },
  en: { title: 'Subscription payments', description: 'Download the PDF receipt for each confirmed payment of your plan.', empty: 'You have no confirmed subscription payments yet.', error: 'We could not load your subscription payments.', errorBody: 'Check your connection and try again.', view: 'View PDF', download: 'Download receipt', downloading: 'Generating receipt…', downloadError: 'The receipt could not be generated.' },
});

type SubscriptionPaymentsCardProps = { profileId: string };

export function SubscriptionPaymentsCard({ profileId }: SubscriptionPaymentsCardProps) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(paymentsCopy);
  const labels = subscriptionTicketLabels[locale];
  const formatLocale = PAYMENT_TICKET_LOCALES[locale];

  const payments = useQuery({
    queryKey: ownerSubscriptionPaymentKeys.list(profileId),
    queryFn: () => fetchOwnerSubscriptionPayments(profileId),
  });
  const download = useMutation({
    retry: false,
    mutationFn: ({ payment, action }: { payment: SubscriptionPayment; action: PdfAction }) => openSubscriptionTicket(payment, labels, formatLocale, action),
  });

  const formatAmount = (payment: SubscriptionPayment) => {
    const amount = resolveSubscriptionAmount(payment, null);
    return amount ? `${amount.amount.toLocaleString(formatLocale, { maximumFractionDigits: 2 })} ${amount.currency}` : '';
  };
  const formatDay = (iso: string) => {
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat(formatLocale, { dateStyle: 'medium' }).format(parsed);
  };

  return (
    <View style={styles.section}>
      <SectionTitle title={copy.title} />
      <Text style={[styles.description, { color: palette.textSecondary }]}>{copy.description}</Text>
      {payments.isLoading ? <LoadingSkeleton variant="card" count={2} label={copy.title} /> : null}
      {payments.isError ? <PremiumErrorState title={copy.error} description={copy.errorBody} onRetry={() => void payments.refetch()} /> : null}
      {payments.data && payments.data.length === 0 ? <Text style={[styles.description, { color: palette.textSecondary }]}>{copy.empty}</Text> : null}
      {payments.data?.map((payment) => {
        const busy = (action: PdfAction) => download.isPending && download.variables?.payment.id === payment.id && download.variables.action === action;
        const kind = payment.metadata.requestType === 'plan_change' ? labels.planChange : labels.upgrade;
        const billing = payment.isYearly ? labels.billing.yearly : labels.billing.monthly;
        const amount = formatAmount(payment);
        return (
          <View key={payment.id} style={[styles.payment, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <View style={styles.row}>
              <IconTile icon={CheckCircle2} tone={colors.success} size={32} />
              <View style={styles.copy}>
                <Text style={[styles.plan, { color: palette.text }]}>{labels.planName.replace('{plan}', subscriptionPlanLabel(labels, payment.planType))} · {billing}</Text>
                <Text style={[styles.meta, { color: palette.textSecondary }]}>{[kind, subscriptionProviderLabel(payment.paymentMethod), formatDay(payment.paidAt)].filter(Boolean).join(' · ')}</Text>
                <Text selectable style={[styles.meta, { color: palette.textSecondary }]}>{payment.paymentReference || payment.id}</Text>
              </View>
              {amount ? <Text selectable style={[styles.amount, { color: palette.text }]}>{amount}</Text> : null}
            </View>
            <View style={styles.actions}>
              <PremiumButton variant="secondary" label={copy.view} icon={ExternalLink} loading={busy('view')} disabled={download.isPending} onPress={() => download.mutate({ payment, action: 'view' })} style={styles.action} />
              <PremiumButton variant="secondary" label={busy('download') ? copy.downloading : copy.download} icon={Download} loading={busy('download')} disabled={download.isPending} onPress={() => download.mutate({ payment, action: 'download' })} style={styles.action} />
            </View>
          </View>
        );
      })}
      {download.error ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{copy.downloadError} {download.error.message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  description: { fontFamily: fontFamily.regular, ...textSize.sm },
  payment: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16, gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: 150, maxWidth: '100%', minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  plan: { ...textSize.md, fontFamily: fontFamily.bold },
  meta: { ...textSize.xs, fontFamily: fontFamily.regular },
  amount: { ...textSize.md, fontFamily: fontFamily.bold, fontVariant: ['tabular-nums'] },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
});
