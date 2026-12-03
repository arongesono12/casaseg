import { canUseStripeCheckout } from '@/features/payments/stripe-checkout-access';
import { FunctionsHttpError } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import type { LeaseContract } from '@/features/contracts/lease-contract.model';
import { exportPdf, pdfFileName, type PdfAction } from '@/lib/pdf-export';
import { isSupabaseConfigured, refreshClerkToken, supabase } from '@/lib/supabase';
import { canDownloadPaymentTicket, mapPaymentOrder, ORDER_COLUMNS, type PaymentOrder } from '@/features/payments/payment-order-state';
import { buildPaymentTicketData, buildPaymentTicketHtml, type PaymentTicketLabels } from '@/features/payments/payment-ticket';
import { openVisaCheckout } from '@/features/payments/visa-checkout';

export {
  canDownloadPaymentTicket,
  canTenantCancelPayment,
  canTenantHidePayment,
  isCancellablePaymentStatus,
  isHiddenByTenant,
  isOpenPaymentStatus,
  mapPaymentOrder,
  paymentReturnOutcome,
  showsInsufficientFunds,
  type PaymentFailureReason,
  type PaymentOrder,
  type PaymentOrderStatus,
  type PaymentReturnOutcome,
} from '@/features/payments/payment-order-state';

/**
 * Métodos que acepta create_rental_payment_order para órdenes nuevas (migraciones
 * 038/039/051 de la web). `mtn_money` y `orange_money` solo existen en datos
 * históricos; `stripe` depende de ENABLE_STRIPE_RENTAL_PAYMENTS en el servidor,
 * y se muestra deshabilitado hasta que se active también en el cliente.
 */
export type PaymentProvider = 'fondoseg' | 'stripe' | 'muni_dinero' | 'bank_transfer' | 'ecobank' | 'visa';
export const paymentProviders: readonly PaymentProvider[] = ['fondoseg', 'stripe', 'muni_dinero', 'ecobank'];
export const stripeRentalPaymentsEnabled = canUseStripeCheckout(process.env.EXPO_PUBLIC_STRIPE_RENTAL_PAYMENTS_ENABLED);

export const paymentProviderLabels: Record<PaymentProvider, string> = {
  fondoseg: 'FondosEG',
  stripe: 'Tarjeta de Crédito',
  muni_dinero: 'Muni Dinero',
  bank_transfer: 'Transferencia',
  ecobank: 'Ecobank Pay',
  visa: 'Visa',
};

/** rental-payment-initiate exige teléfono solo para estos métodos. */
export function providerRequiresPhone(provider: PaymentProvider): boolean {
  return provider === 'muni_dinero' || provider === 'ecobank';
}

export const paymentKeys = {
  all: ['payment-orders'] as const,
  order: (orderId: string) => ['payment-orders', orderId] as const,
};

/** Mismo texto que SESSION_EXPIRED_MESSAGE de la web. */
export const SESSION_EXPIRED_MESSAGE = 'Tu sesión ha caducado o se cerró en otro dispositivo. Inicia sesión de nuevo para continuar con el pago.';

type PaymentOrderRow = Record<string, unknown>;

/** Órdenes donde el perfil es arrendatario o propietario; RLS filtra el resto. */
export async function fetchPaymentOrders(): Promise<PaymentOrder[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('rental_payment_orders').select(ORDER_COLUMNS).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data as PaymentOrderRow[]).map(mapPaymentOrder);
}

/**
 * Oculta (o vuelve a mostrar) un intento fallido, cancelado o caducado del
 * historial del inquilino. set_rental_payment_order_hidden lo comprueba en el
 * servidor; el propietario y la auditoría siguen viendo la orden.
 */
export async function setRentalPaymentOrderHidden(orderId: string, hidden: boolean): Promise<PaymentOrder> {
  if (!isSupabaseConfigured) throw new Error('Esta acción requiere conexión con el servidor de CasasEG.');
  const { data, error } = await supabase.rpc('set_rental_payment_order_hidden', { p_order_id: orderId, p_hidden: hidden });
  if (error) throw error;
  return mapPaymentOrder(data as PaymentOrderRow);
}

/**
 * Estado leído de la base de datos. Lo mueven el callback del proveedor,
 * rental-payment-confirm y la revisión administrativa; volver del navegador
 * nunca lo da por pagado.
 */
export async function fetchPaymentOrder(orderId: string): Promise<PaymentOrder> {
  const { data, error } = await supabase.from('rental_payment_orders').select(ORDER_COLUMNS).eq('id', orderId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('La orden de pago no existe.');
  return mapPaymentOrder(data as PaymentOrderRow);
}

async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body: unknown = await error.context.clone().json();
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') return body.error;
    } catch {
      // Cuerpo no JSON: se usa el mensaje genérico.
    }
  }
  return fallback;
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof FunctionsHttpError && (error.context as Response | undefined)?.status === 401;
}

/**
 * Invoca una Edge Function de pagos. Ante un 401 renueva el token de Clerk una
 * vez y reintenta, como `invokePaymentFunction` de la web con refreshSession().
 */
export async function invokePaymentFunction(name: string, body: Record<string, unknown>, fallback: string): Promise<Record<string, unknown>> {
  let { data, error } = await supabase.functions.invoke(name, { body });
  if (error && isUnauthorized(error)) {
    await refreshClerkToken();
    ({ data, error } = await supabase.functions.invoke(name, { body }));
    if (error && isUnauthorized(error)) throw new Error(SESSION_EXPIRED_MESSAGE);
  }
  if (error) throw new Error(await functionErrorMessage(error, fallback));
  if (!data || typeof data !== 'object') throw new Error(fallback);
  return data as Record<string, unknown>;
}

function orderFrom(data: Record<string, unknown>, fallback: string): PaymentOrder {
  if (!data.order || typeof data.order !== 'object') throw new Error(typeof data.error === 'string' ? data.error : fallback);
  return mapPaymentOrder(data.order as PaymentOrderRow);
}

export type InitiatePaymentResult = { order: PaymentOrder; requiresRedirect: boolean; message: string };

/**
 * Mismo contrato que initiateRentalPayment de la web: la Edge Function
 * rental-payment-initiate crea la orden con create_rental_payment_order, inicia
 * el cobro con el proveedor y registra la aceptación de cargos y cancelación.
 *
 * La clave de idempotencia se genera una vez por intento: si la red reintenta,
 * el servidor devuelve la misma orden en lugar de cobrar dos veces.
 *
 * No se envía `returnUrl`: el servidor solo reenvía URLs https al proveedor y
 * descartaría `casaseg://`. Sin ella, el proveedor usa PAYMENT_RETURN_URL y la
 * app confirma el pago al cerrarse el navegador (openPaymentCheckout).
 */
export async function initiateRentalPayment(input: {
  contractId: string;
  provider: PaymentProvider;
  phoneNumber?: string;
  chargesAccepted: boolean;
  cleaningAccepted?: boolean;
  cancellationPolicyAccepted: boolean;
  idempotencyKey?: string;
}): Promise<InitiatePaymentResult> {
  if (!isSupabaseConfigured) throw new Error('Configura Supabase para crear órdenes reales.');
  if (providerRequiresPhone(input.provider) && !input.phoneNumber?.trim()) throw new Error('Este método necesita un número de teléfono.');
  if (!input.chargesAccepted || !input.cancellationPolicyAccepted) throw new Error('Debes aceptar el desglose de cargos y la política de cancelación antes de pagar.');

  const fallback = 'No se pudo iniciar el pago del alquiler.';
  const data = await invokePaymentFunction('rental-payment-initiate', {
    contractId: input.contractId,
    paymentMethod: input.provider,
    phoneNumber: input.phoneNumber?.trim() || undefined,
    idempotencyKey: input.idempotencyKey ?? Crypto.randomUUID(),
    chargesAccepted: true,
    cleaningAccepted: input.cleaningAccepted === true,
    cancellationPolicyAccepted: true,
    userAgent: `CasasEG Expo (${Platform.OS} ${String(Platform.Version)})`,
  }, fallback);
  return {
    order: orderFrom(data, 'El proveedor no devolvió una orden de pago válida.'),
    requiresRedirect: Boolean(data.requiresRedirect),
    message: String(data.message ?? 'Orden de pago creada.'),
  };
}

export type PaymentConfirmation = { order: PaymentOrder; confirmed: boolean; pendingConfirmation: boolean };

/**
 * rental-payment-confirm: el servidor consulta al proveedor y, si ya cobró,
 * completa la orden (idempotente con el webhook). Mismo contrato que
 * `confirmRentalPayment` de la web.
 */
export async function confirmRentalPayment(orderId: string): Promise<PaymentConfirmation> {
  const data = await invokePaymentFunction('rental-payment-confirm', { orderId }, 'No se pudo confirmar el pago.');
  const order = orderFrom(data, 'No se pudo confirmar el pago.');
  return { order, confirmed: Boolean(data.confirmed), pendingConfirmation: Boolean(data.pendingConfirmation) };
}

/**
 * Confirmación al volver del proveedor. Un fallo aquí no es fatal: el webhook
 * completará la orden igualmente, así que se devuelve el estado de la base de
 * datos marcado como pendiente de confirmar.
 */
export async function confirmPaymentAfterReturn(orderId: string): Promise<PaymentConfirmation> {
  try {
    return await confirmRentalPayment(orderId);
  } catch (error) {
    // Con la sesión caducada tampoco se podría leer la orden: mejor decirlo.
    if (error instanceof Error && error.message === SESSION_EXPIRED_MESSAGE) throw error;
    const order = await fetchPaymentOrder(orderId);
    return { order, confirmed: order.status === 'completed', pendingConfirmation: true };
  }
}

/**
 * Abre el checkout del proveedor y confirma al volver.
 *
 * Stripe vuelve al sitio HTTPS y usa el navegador normal; la confirmación
 * puede llegar al reactivar la app. Otros proveedores usan la sesión de
 * navegador con deep link.
 */
export async function openPaymentCheckout(order: PaymentOrder): Promise<PaymentConfirmation> {
  if (!order.checkoutUrl) throw new Error('El proveedor no devolvió una URL de pago.');
  if (order.provider === 'visa') await openVisaCheckout(order.checkoutUrl, '/payment/success');
  else if (order.provider === 'stripe') await WebBrowser.openBrowserAsync(order.checkoutUrl);
  else await WebBrowser.openAuthSessionAsync(order.checkoutUrl, Linking.createURL('/payment/success'));
  return confirmPaymentAfterReturn(order.id);
}

/**
 * Ticket de pago en PDF de una orden pagada, como «Descargar ticket» de la web.
 * Se abre en el diálogo del sistema, desde donde se guarda o comparte el PDF.
 */
export async function openPaymentTicket(
  order: PaymentOrder,
  contract: LeaseContract | null,
  labels: PaymentTicketLabels,
  options: { methodLabel: string; locale: string },
  action: PdfAction = 'view',
): Promise<void> {
  if (!canDownloadPaymentTicket(order)) throw new Error('El ticket solo está disponible para pagos completados.');
  await exportPdf(buildPaymentTicketHtml(buildPaymentTicketData(order, contract), labels, options), action, pdfFileName('ticket', order.id.slice(0, 8)));
}

/**
 * rental-payment-cancel: solo el inquilino y solo órdenes `pending` o
 * `processing`. El servidor retira antes la solicitud en el proveedor; los 409
 * (comprobante en revisión, ya cobrado) llegan con su mensaje.
 */
export async function cancelRentalPayment(orderId: string): Promise<{ order: PaymentOrder; message: string }> {
  const fallback = 'No se pudo anular el pago.';
  const data = await invokePaymentFunction('rental-payment-cancel', { orderId }, fallback);
  return { order: orderFrom(data, fallback), message: String(data.message ?? 'Pago anulado.') };
}
