import { buildVerificationCode, toTicketCurrency } from '@/features/payments/payment-ticket';
import { formatTicketDate, renderTicketHtml } from '@/features/payments/ticket-html';

/**
 * Ticket del pago de la suscripción de propietario (alta o cambio de plan):
 * mismos datos y diseño que la web (src/utils/ownerUpgradeTicket.ts y
 * src/services/ownerUpgradeTicketPdf.ts). Sin React Native, para probarlo.
 */

export type SubscriptionPayment = {
  id: string;
  planType: string;
  isYearly: boolean;
  paymentMethod: string;
  paymentReference: string;
  providerReference: string;
  paymentStatus: string;
  paidAt: string;
  createdAt: string;
  fullName: string;
  email: string;
  phone: string;
  metadata: Record<string, unknown>;
};

export type TicketAmount = { amount: number; currency: string };

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function mapSubscriptionPayment(row: Row): SubscriptionPayment {
  const metadata = row.payment_metadata && typeof row.payment_metadata === 'object' && !Array.isArray(row.payment_metadata)
    ? row.payment_metadata as Record<string, unknown>
    : {};
  return {
    id: String(row.id),
    planType: text(row.plan_type),
    isYearly: row.is_yearly === true,
    paymentMethod: text(row.payment_method),
    paymentReference: text(row.payment_reference),
    providerReference: text(row.payment_provider_reference),
    paymentStatus: text(row.payment_status),
    paidAt: text(row.payment_completed_at) || text(row.updated_at) || text(row.created_at),
    createdAt: text(row.created_at),
    fullName: text(row.full_name) || text(row.user_name),
    email: text(row.user_email),
    phone: text(row.phone_number),
    metadata,
  };
}

export const canDownloadSubscriptionTicket = (payment: Pick<SubscriptionPayment, 'paymentStatus'>): boolean =>
  payment.paymentStatus === 'completed';

const positiveNumber = (value: unknown): number | null => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

/** Importe que guardó el proveedor (FondosEG, PayPal, Stripe, Ecobank); si no, el precio del plan. */
export function resolveSubscriptionAmount(
  payment: Pick<SubscriptionPayment, 'metadata'>,
  planPrice: TicketAmount | null,
): TicketAmount | null {
  const { metadata } = payment;
  const stored: [unknown, unknown][] = [
    [metadata.fondosegAmount, metadata.fondosegCurrency],
    [metadata.paypalAmount, metadata.paypalCurrency],
    [metadata.amount, metadata.currency],
  ];
  for (const [amount, currency] of stored) {
    const value = positiveNumber(amount);
    if (value !== null) return { amount: value, currency: toTicketCurrency(String(currency ?? '')) };
  }
  return planPrice && positiveNumber(planPrice.amount) !== null
    ? { amount: planPrice.amount, currency: toTicketCurrency(planPrice.currency) }
    : null;
}

export type SubscriptionTicketLabels = {
  documentTitle: string;
  subtitle: string;
  ticketNumber: string;
  issuedAt: string;
  paid: string;
  paidVia: string;
  amountPaid: string;
  holder: string;
  subscription: string;
  upgrade: string;
  planChange: string;
  planChangeFrom: string;
  planName: string;
  billing: { monthly: string; yearly: string };
  plans: Record<string, string>;
  paymentDetails: string;
  method: string;
  paymentReference: string;
  providerReference: string;
  requestId: string;
  paidAt: string;
  breakdown: string;
  concept: string;
  amount: string;
  conceptLine: string;
  total: string;
  verificationCode: string;
  verificationNote: string;
  footerNote: string;
  notAvailable: string;
};

/** Textos del ticket: los mismos que `ownerUpgradeTicket` de la web. */
export const subscriptionTicketLabels: Record<'es' | 'fr' | 'en', SubscriptionTicketLabels> = {
  es: {
    documentTitle: 'Ticket de pago',
    subtitle: 'Comprobante de suscripción de propietario',
    ticketNumber: 'N.º de ticket',
    issuedAt: 'Emitido',
    paid: 'Pagado',
    paidVia: 'Pago confirmado por {method}',
    amountPaid: 'Importe pagado',
    holder: 'Titular',
    subscription: 'Suscripción',
    upgrade: 'Alta como propietario',
    planChange: 'Cambio de plan',
    planChangeFrom: 'Antes: plan {plan}',
    planName: 'Plan {plan}',
    billing: { monthly: 'Mensual', yearly: 'Anual' },
    plans: { normal: 'Normal', advanced: 'Avanzado', premium: 'Premium' },
    paymentDetails: 'Detalle del pago',
    method: 'Método de pago',
    paymentReference: 'Referencia de pago',
    providerReference: 'Referencia del proveedor',
    requestId: 'ID de solicitud',
    paidAt: 'Fecha de pago',
    breakdown: 'Desglose',
    concept: 'Concepto',
    amount: 'Importe',
    conceptLine: 'Suscripción plan {plan} ({billing})',
    total: 'Total pagado',
    verificationCode: 'Código de verificación',
    verificationNote: 'Indica este código a soporte de CasasEG para verificar la autenticidad del ticket.',
    footerNote: 'Documento generado por CasasEG. Acredita el pago confirmado por el proveedor indicado.',
    notAvailable: 'No disponible',
  },
  fr: {
    documentTitle: 'Reçu de paiement',
    subtitle: "Reçu d'abonnement propriétaire",
    ticketNumber: 'N° de reçu',
    issuedAt: 'Émis',
    paid: 'Payé',
    paidVia: 'Paiement confirmé par {method}',
    amountPaid: 'Montant payé',
    holder: 'Titulaire',
    subscription: 'Abonnement',
    upgrade: 'Inscription propriétaire',
    planChange: 'Changement de formule',
    planChangeFrom: 'Avant : formule {plan}',
    planName: 'Formule {plan}',
    billing: { monthly: 'Mensuel', yearly: 'Annuel' },
    plans: { normal: 'Normal', advanced: 'Avancé', premium: 'Premium' },
    paymentDetails: 'Détail du paiement',
    method: 'Moyen de paiement',
    paymentReference: 'Référence de paiement',
    providerReference: 'Référence du prestataire',
    requestId: 'ID de la demande',
    paidAt: 'Date de paiement',
    breakdown: 'Détail',
    concept: 'Libellé',
    amount: 'Montant',
    conceptLine: 'Abonnement formule {plan} ({billing})',
    total: 'Total payé',
    verificationCode: 'Code de vérification',
    verificationNote: "Communiquez ce code au support CasasEG pour vérifier l'authenticité du reçu.",
    footerNote: 'Document généré par CasasEG. Il atteste le paiement confirmé par le prestataire indiqué.',
    notAvailable: 'Non disponible',
  },
  en: {
    documentTitle: 'Payment receipt',
    subtitle: 'Owner subscription receipt',
    ticketNumber: 'Receipt no.',
    issuedAt: 'Issued',
    paid: 'Paid',
    paidVia: 'Payment confirmed by {method}',
    amountPaid: 'Amount paid',
    holder: 'Account holder',
    subscription: 'Subscription',
    upgrade: 'Owner sign-up',
    planChange: 'Plan change',
    planChangeFrom: 'Previously: {plan} plan',
    planName: '{plan} plan',
    billing: { monthly: 'Monthly', yearly: 'Yearly' },
    plans: { normal: 'Normal', advanced: 'Advanced', premium: 'Premium' },
    paymentDetails: 'Payment details',
    method: 'Payment method',
    paymentReference: 'Payment reference',
    providerReference: 'Provider reference',
    requestId: 'Request ID',
    paidAt: 'Payment date',
    breakdown: 'Breakdown',
    concept: 'Item',
    amount: 'Amount',
    conceptLine: '{plan} plan subscription ({billing})',
    total: 'Total paid',
    verificationCode: 'Verification code',
    verificationNote: 'Give this code to CasasEG support to verify that the receipt is authentic.',
    footerNote: 'Document generated by CasasEG. It certifies the payment confirmed by the provider shown.',
    notAvailable: 'Not available',
  },
};

export const subscriptionPlanLabel = (labels: SubscriptionTicketLabels, planType: string): string =>
  labels.plans[planType] ?? planType;

/** Documento A4 listo para expo-print, con la misma composición que el PDF de la web. */
export function buildSubscriptionTicketHtml(
  payment: SubscriptionPayment,
  amount: TicketAmount,
  labels: SubscriptionTicketLabels,
  { methodLabel, locale, issuedAt = new Date() }: { methodLabel: string; locale: string; issuedAt?: Date },
): string {
  const plan = subscriptionPlanLabel(labels, payment.planType);
  const billing = payment.isYearly ? labels.billing.yearly : labels.billing.monthly;
  const isPlanChange = payment.metadata.requestType === 'plan_change';
  const previousPlan = typeof payment.metadata.currentPlanType === 'string' ? payment.metadata.currentPlanType : '';
  const ticketNumber = payment.paymentReference || payment.id;
  return renderTicketHtml({
    locale,
    currency: amount.currency,
    notAvailable: labels.notAvailable,
    documentTitle: labels.documentTitle,
    subtitle: labels.subtitle,
    ticketNumberLabel: labels.ticketNumber,
    ticketNumber,
    issuedAtLabel: labels.issuedAt,
    issuedAt: issuedAt.toISOString(),
    amountPaidLabel: labels.amountPaid,
    total: amount.amount,
    paidLabel: labels.paid,
    paidViaText: labels.paidVia.replace('{method}', methodLabel),
    paidAt: payment.paidAt,
    parties: [
      { label: labels.holder, title: payment.fullName, detail: [payment.email, payment.phone].filter(Boolean).join('  ·  ') },
      {
        label: labels.subscription,
        title: `${labels.planName.replace('{plan}', plan)}  ·  ${billing}`,
        detail: isPlanChange
          ? [labels.planChange, previousPlan ? labels.planChangeFrom.replace('{plan}', subscriptionPlanLabel(labels, previousPlan)) : ''].filter(Boolean).join('  ·  ')
          : labels.upgrade,
      },
    ],
    detailsTitle: labels.paymentDetails,
    details: [
      [labels.method, methodLabel],
      [labels.paymentReference, ticketNumber],
      [labels.providerReference, payment.providerReference],
      [labels.requestId, payment.id],
      [labels.paidAt, formatTicketDate(payment.paidAt, locale, labels.notAvailable)],
    ],
    breakdownTitle: labels.breakdown,
    conceptLabel: labels.concept,
    amountLabel: labels.amount,
    lines: [{ label: labels.conceptLine.replace('{plan}', plan).replace('{billing}', billing.toLowerCase()), amount: amount.amount }],
    totalLabel: labels.total,
    verificationLabel: labels.verificationCode,
    verificationCode: buildVerificationCode(payment.id, 'subscription'),
    verificationNote: labels.verificationNote,
    footerNote: labels.footerNote,
  });
}
