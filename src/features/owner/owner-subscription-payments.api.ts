import {
  buildSubscriptionTicketHtml,
  canDownloadSubscriptionTicket,
  mapSubscriptionPayment,
  resolveSubscriptionAmount,
  type SubscriptionPayment,
  type SubscriptionTicketLabels,
} from '@/features/owner/owner-upgrade-ticket';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { exportPdf, pdfFileName, type PdfAction } from '@/lib/pdf-export';

// Pagos confirmados de la suscripción de propietario (alta y cambios de plan),
// los mismos que lista «Pagos de tu suscripción» en la web.

type Row = Record<string, unknown>;

export const ownerSubscriptionPaymentKeys = {
  list: (profileId: string) => ['owner-subscription-payments', profileId] as const,
};

export const subscriptionProviderLabels: Record<string, string> = {
  fondoseg: 'FondosEG',
  stripe: 'Tarjeta de Crédito',
  paypal: 'PayPal',
  ecobank: 'Ecobank Pay',
  visa: 'Visa',
};

export const subscriptionProviderLabel = (method: string): string => subscriptionProviderLabels[method] ?? method;

export async function fetchOwnerSubscriptionPayments(userId: string): Promise<SubscriptionPayment[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('owner_upgrade_requests')
    .select('id,plan_type,is_yearly,payment_method,payment_reference,payment_provider_reference,payment_status,payment_completed_at,payment_metadata,full_name,user_name,user_email,phone_number,created_at,updated_at')
    .eq('user_id', userId)
    .eq('payment_status', 'completed')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Row[]).map(mapSubscriptionPayment);
}

/** Precio vigente del plan: solo para pagos antiguos que no guardaron el importe. */
async function fetchPlanPrice(payment: SubscriptionPayment): Promise<{ amount: number; currency: string } | null> {
  const { data, error } = await supabase
    .from('owner_plans')
    .select('price_monthly,price_yearly,currency')
    .eq('type', payment.planType)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Row;
  return { amount: Number(payment.isYearly ? row.price_yearly : row.price_monthly) || 0, currency: String(row.currency ?? 'XAF') };
}

/** Ticket en PDF del pago, en el diálogo del sistema para guardarlo o compartirlo. */
export async function openSubscriptionTicket(
  payment: SubscriptionPayment,
  labels: SubscriptionTicketLabels,
  locale: string,
  action: PdfAction = 'view',
): Promise<void> {
  if (!canDownloadSubscriptionTicket(payment)) throw new Error('El ticket solo está disponible para pagos completados.');
  const amount = resolveSubscriptionAmount(payment, null) ?? resolveSubscriptionAmount(payment, await fetchPlanPrice(payment));
  if (!amount) throw new Error('No se pudo determinar el importe pagado.');
  await exportPdf(
    buildSubscriptionTicketHtml(payment, amount, labels, { methodLabel: subscriptionProviderLabel(payment.paymentMethod), locale }),
    action,
    pdfFileName('ticket-suscripcion', payment.id.slice(0, 8)),
  );
}
