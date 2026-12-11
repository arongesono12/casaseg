import type { LeaseContract } from '@/features/contracts/lease-contract.model';
import type { PaymentOrder } from '@/features/payments/payment-order-state';
import { formatTicketDate, renderTicketHtml } from '@/features/payments/ticket-html';

/**
 * Ticket de pago de una orden de alquiler pagada: mismos datos y mismo diseño
 * que el PDF de la web (src/services/paymentTicketPdf.ts). Aquí se genera en
 * HTML y expo-print lo convierte en PDF. Sin React Native, para poder probarlo.
 */

export type PaymentTicketChargeKey = 'rent' | 'serviceFee' | 'cleaningFee' | 'tax' | 'securityDeposit' | 'electricity' | 'water';

export type PaymentTicketLine = { key: PaymentTicketChargeKey; amount: number };

export type PaymentTicketData = {
  ticketNumber: string;
  verificationCode: string;
  orderId: string;
  providerReference: string;
  paidAt: string;
  issuedAt: string;
  currency: string;
  total: number;
  lines: PaymentTicketLine[];
  tenant: { name: string; email: string };
  owner: { name: string; email: string };
  property: { title: string; location: string };
  contractNumber: string;
  rentPeriod: string;
};

export type PaymentTicketLabels = {
  documentTitle: string;
  subtitle: string;
  ticketNumber: string;
  issuedAt: string;
  paid: string;
  paidVia: string;
  amountPaid: string;
  tenant: string;
  owner: string;
  property: string;
  contract: string;
  rentPeriod: string;
  paymentDetails: string;
  method: string;
  paymentReference: string;
  providerReference: string;
  transactionId: string;
  paidAt: string;
  breakdown: string;
  concept: string;
  amount: string;
  total: string;
  charges: Record<PaymentTicketChargeKey, string>;
  periods: Record<string, string>;
  verificationCode: string;
  verificationNote: string;
  footerNote: string;
  notAvailable: string;
};

/** Textos del ticket: los mismos que `rentalPayments.ticket` de la web. */
export const paymentTicketLabels: Record<'es' | 'fr' | 'en', PaymentTicketLabels> = {
  es: {
    documentTitle: 'Ticket de pago',
    subtitle: 'Comprobante de pago de alquiler',
    ticketNumber: 'N.º de ticket',
    issuedAt: 'Emitido',
    paid: 'Pagado',
    paidVia: 'Pago confirmado por {method}',
    amountPaid: 'Importe pagado',
    tenant: 'Inquilino',
    owner: 'Propietario',
    property: 'Vivienda',
    contract: 'Contrato',
    rentPeriod: 'Periodo',
    paymentDetails: 'Detalle del pago',
    method: 'Método de pago',
    paymentReference: 'Referencia de pago',
    providerReference: 'Referencia del proveedor',
    transactionId: 'ID de transacción',
    paidAt: 'Fecha de pago',
    breakdown: 'Desglose de cargos',
    concept: 'Concepto',
    amount: 'Importe',
    total: 'Total pagado',
    charges: { rent: 'Alquiler', serviceFee: 'Gastos de servicio', cleaningFee: 'Limpieza', tax: 'Impuestos', securityDeposit: 'Fianza', electricity: 'Luz', water: 'Agua' },
    periods: { monthly: 'Mensual', weekly: 'Semanal', nightly: 'Por noche' },
    verificationCode: 'Código de verificación',
    verificationNote: 'Indica este código a soporte de CasasEG para verificar la autenticidad del ticket.',
    footerNote: 'Documento generado por CasasEG. Acredita el pago confirmado por el proveedor indicado.',
    notAvailable: 'No disponible',
  },
  fr: {
    documentTitle: 'Reçu de paiement',
    subtitle: 'Justificatif de paiement du loyer',
    ticketNumber: 'N° de reçu',
    issuedAt: 'Émis le',
    paid: 'Payé',
    paidVia: 'Paiement confirmé par {method}',
    amountPaid: 'Montant payé',
    tenant: 'Locataire',
    owner: 'Propriétaire',
    property: 'Logement',
    contract: 'Contrat',
    rentPeriod: 'Période',
    paymentDetails: 'Détails du paiement',
    method: 'Moyen de paiement',
    paymentReference: 'Référence de paiement',
    providerReference: 'Référence du prestataire',
    transactionId: 'ID de transaction',
    paidAt: 'Date du paiement',
    breakdown: 'Détail des frais',
    concept: 'Libellé',
    amount: 'Montant',
    total: 'Total payé',
    charges: { rent: 'Loyer', serviceFee: 'Frais de service', cleaningFee: 'Ménage', tax: 'Taxes', securityDeposit: 'Caution', electricity: 'Électricité', water: 'Eau' },
    periods: { monthly: 'Mensuel', weekly: 'Hebdomadaire', nightly: 'Par nuit' },
    verificationCode: 'Code de vérification',
    verificationNote: "Communiquez ce code au support CasasEG pour vérifier l'authenticité du reçu.",
    footerNote: 'Document généré par CasasEG. Il atteste le paiement confirmé par le prestataire indiqué.',
    notAvailable: 'Non disponible',
  },
  en: {
    documentTitle: 'Payment receipt',
    subtitle: 'Rent payment receipt',
    ticketNumber: 'Receipt no.',
    issuedAt: 'Issued',
    paid: 'Paid',
    paidVia: 'Payment confirmed by {method}',
    amountPaid: 'Amount paid',
    tenant: 'Tenant',
    owner: 'Owner',
    property: 'Property',
    contract: 'Contract',
    rentPeriod: 'Period',
    paymentDetails: 'Payment details',
    method: 'Payment method',
    paymentReference: 'Payment reference',
    providerReference: 'Provider reference',
    transactionId: 'Transaction ID',
    paidAt: 'Payment date',
    breakdown: 'Charges breakdown',
    concept: 'Item',
    amount: 'Amount',
    total: 'Total paid',
    charges: { rent: 'Rent', serviceFee: 'Service fee', cleaningFee: 'Cleaning', tax: 'Taxes', securityDeposit: 'Security deposit', electricity: 'Electricity', water: 'Water' },
    periods: { monthly: 'Monthly', weekly: 'Weekly', nightly: 'Per night' },
    verificationCode: 'Verification code',
    verificationNote: 'Give this code to CasasEG support to verify that this receipt is authentic.',
    footerNote: 'Document generated by CasasEG. It certifies the payment confirmed by the stated provider.',
    notAvailable: 'Not available',
  },
};

export const PAYMENT_TICKET_LOCALES: Record<'es' | 'fr' | 'en', string> = { es: 'es-ES', fr: 'fr-FR', en: 'en-GB' };

const ISO_CURRENCY: Record<string, string> = { FCFA: 'XAF', CFA: 'XAF', FCA: 'XAF' };

export function toTicketCurrency(currency: string): string {
  const code = String(currency || '').replace(/\s+/g, '').toUpperCase();
  return ISO_CURRENCY[code] ?? (code || 'XAF');
}

// Formato de payment_tickets.code en el backend compartido.
export function buildVerificationCode(paymentId: string, type: 'rental' | 'subscription'): string {
  return `${type === 'rental' ? 'R' : 'S'}${paymentId.replace(/-/g, '').toUpperCase()}`;
}

export function normalizePaymentTicketCode(value: string): string | null {
  const code = value.replace(/[\s-]/g, '').toUpperCase();
  return /^(?:[A-F0-9]{12}|[RS][A-F0-9]{32})$/.test(code) ? code : null;
}

/** El alquiler siempre se imprime; el resto de cargos solo si se cobraron. */
export function buildTicketLines(order: PaymentOrder): PaymentTicketLine[] {
  const charges: PaymentTicketLine[] = [
    { key: 'serviceFee', amount: order.serviceFeeAmount },
    { key: 'cleaningFee', amount: order.cleaningFeeAmount },
    { key: 'tax', amount: order.taxAmount },
    { key: 'securityDeposit', amount: order.securityDepositAmount },
    { key: 'electricity', amount: order.electricityFeeAmount },
    { key: 'water', amount: order.waterFeeAmount },
  ];
  return [{ key: 'rent', amount: order.amount }, ...charges.filter((line) => Number(line.amount) > 0)];
}

export function buildPaymentTicketData(order: PaymentOrder, contract: LeaseContract | null, issuedAt: Date = new Date()): PaymentTicketData {
  const snapshot = contract?.snapshot;
  // El snapshot guarda `rentPeriod` aunque el tipo de términos de la app aún no lo declare.
  const rentPeriod = (snapshot?.terms as { rentPeriod?: unknown } | undefined)?.rentPeriod;
  return {
    ticketNumber: order.paymentReference,
    verificationCode: buildVerificationCode(order.id, 'rental'),
    orderId: order.id,
    providerReference: order.providerReference ?? '',
    paidAt: order.completedAt ?? order.updatedAt ?? '',
    issuedAt: issuedAt.toISOString(),
    currency: toTicketCurrency(order.currency),
    total: order.totalDue,
    lines: buildTicketLines(order),
    tenant: { name: snapshot?.client.name ?? '', email: snapshot?.client.email ?? '' },
    owner: { name: snapshot?.owner.name ?? '', email: snapshot?.owner.email ?? '' },
    property: { title: snapshot?.property.title ?? contract?.propertyTitle ?? '', location: snapshot?.property.location ?? '' },
    contractNumber: contract?.contractNumber ?? '',
    rentPeriod: typeof rentPeriod === 'string' ? rentPeriod : '',
  };
}

/** Documento A4 listo para expo-print, con la misma composición que el PDF de la web. */
export function buildPaymentTicketHtml(
  data: PaymentTicketData,
  labels: PaymentTicketLabels,
  { methodLabel, locale }: { methodLabel: string; locale: string },
): string {
  const period = labels.periods[data.rentPeriod] ?? '';
  return renderTicketHtml({
    locale,
    currency: data.currency,
    notAvailable: labels.notAvailable,
    documentTitle: labels.documentTitle,
    subtitle: labels.subtitle,
    ticketNumberLabel: labels.ticketNumber,
    ticketNumber: data.ticketNumber,
    issuedAtLabel: labels.issuedAt,
    issuedAt: data.issuedAt,
    amountPaidLabel: labels.amountPaid,
    total: data.total,
    paidLabel: labels.paid,
    paidViaText: labels.paidVia.replace('{method}', methodLabel),
    paidAt: data.paidAt,
    parties: [
      { label: labels.tenant, title: data.tenant.name, detail: data.tenant.email },
      { label: labels.owner, title: data.owner.name, detail: data.owner.email },
    ],
    wideCard: {
      label: labels.property,
      title: data.property.title,
      detail: [
        data.property.location,
        data.contractNumber ? `${labels.contract}: ${data.contractNumber}` : '',
        period ? `${labels.rentPeriod}: ${period}` : '',
      ].filter(Boolean).join('  ·  '),
    },
    detailsTitle: labels.paymentDetails,
    details: [
      [labels.method, methodLabel],
      [labels.paymentReference, data.ticketNumber],
      [labels.providerReference, data.providerReference],
      [labels.transactionId, data.orderId],
      [labels.paidAt, formatTicketDate(data.paidAt, locale, labels.notAvailable)],
    ],
    breakdownTitle: labels.breakdown,
    conceptLabel: labels.concept,
    amountLabel: labels.amount,
    lines: data.lines.map((line) => ({ label: labels.charges[line.key], amount: line.amount })),
    totalLabel: labels.total,
    verificationLabel: labels.verificationCode,
    verificationCode: data.verificationCode,
    verificationNote: labels.verificationNote,
    footerNote: labels.footerNote,
  });
}
