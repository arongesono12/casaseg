import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { identityDocumentExpiryError, IDENTITY_DOCUMENT_TYPES, type IdentityDocumentType } from '@/features/owner/identity-documents';
import {
  cancelOwnerPlanChangeCheckout,
  captureOwnerPlanChangePaypalOrder,
  createOwnerPlanChangeCheckout,
  paypalPaymentsEnabled,
  stripePaymentsEnabled,
} from '@/features/owner/owner-plan-change.api';
import type { OwnerPlanType } from '@/features/owner/owner-plan.api';
import { openVisaCheckout, visaPaymentsEnabled } from '@/features/payments/visa-checkout';
import { readLocalFile } from '@/lib/read-local-file';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { FunctionsHttpError } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

// Solicitud de un cliente para ser propietario, igual que OwnerUpgradeForm
// de la web: plan, método de pago, datos personales, título de propiedad en PDF
// (bucket privado `documents`) y aceptación de términos. La solicitud queda
// pendiente y administración la aprueba con approve_owner_upgrade_request.
//
// FondosEG, Visa, Stripe y PayPal ofrecen checkout alojado y Ecobank se cobra en el
// servidor; las credenciales nunca salen de Supabase.

export const OWNER_DOCUMENT_BUCKET = 'documents';
export const MAX_OWNER_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const TERMS_VERSION = 'v1.0';
const OWNER_UPGRADE_RETURN_URL = 'https://casaseg.com/upgrade-request/success';

export type OwnerUpgradePaymentMethod = 'fondoseg' | 'muni_dinero' | 'stripe' | 'visa' | 'paypal' | 'bank_transfer' | 'ecobank';

/** Mismos métodos y orden que PaymentMethodSelector de la web. */
export function resolveOwnerUpgradeMethods(enabled: { stripe: boolean; visa: boolean; paypal: boolean }): readonly OwnerUpgradePaymentMethod[] {
  return [
    'fondoseg',
    'muni_dinero',
    ...(enabled.stripe ? ['stripe' as const] : []),
    ...(enabled.visa ? ['visa' as const] : []),
    ...(enabled.paypal ? ['paypal' as const] : []),
    'bank_transfer',
    'ecobank',
  ];
}

export const ownerUpgradePaymentMethods = resolveOwnerUpgradeMethods({
  stripe: stripePaymentsEnabled,
  visa: visaPaymentsEnabled,
  paypal: paypalPaymentsEnabled,
});
export type OwnerDocumentType = IdentityDocumentType;

export type OwnerUpgradeInput = {
  ownerType?: 'individual' | 'agency';
  planType: OwnerPlanType;
  isYearly: boolean;
  paymentMethod: OwnerUpgradePaymentMethod;
  phoneNumber: string;
  fullName: string;
  residenceLocation: string;
  nationality: string;
  documentType: OwnerDocumentType;
  documentNumber: string;
  /** YYYY-MM-DD: el servidor rechaza solicitudes sin caducidad o con el documento caducado. */
  documentExpiresAt: string;
};

export type PickedPdf = { uri: string; name: string; mimeType?: string; size?: number };

export type OwnerUpgradeRequest = { id: string; planType: string; paymentMethod: string; status: string; paymentStatus: string; createdAt: string };

type OwnerFunction = 'owner-upgrade-fondoseg-checkout' | 'owner-upgrade-visa-checkout' | 'ecobank-billpay';
type OwnerCheckoutAction = 'create' | 'confirm' | 'cancel';

async function invokeOwnerFunction(name: OwnerFunction, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  let { data, error } = await supabase.functions.invoke(name, { body });
  if (error instanceof FunctionsHttpError && error.context.status === 401) {
    const { refreshClerkToken } = await import('@/lib/supabase');
    await refreshClerkToken();
    ({ data, error } = await supabase.functions.invoke(name, { body }));
  }
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.clone().json().catch(() => null) as { error?: string } | null;
      if (payload?.error) throw new Error(payload.error);
    }
    throw error;
  }
  if (!data || typeof data !== 'object') throw new Error('El proveedor de pago no devolvió una respuesta válida.');
  return data as Record<string, unknown>;
}

const invokeFondosEgOwnerCheckout = (action: OwnerCheckoutAction, requestId: string) => invokeOwnerFunction('owner-upgrade-fondoseg-checkout', { action, requestId });
const invokeVisaOwnerCheckout = (action: OwnerCheckoutAction, requestId: string) => invokeOwnerFunction('owner-upgrade-visa-checkout', { action, requestId });

export async function startFondosEgOwnerUpgradeCheckout(requestId: string): Promise<boolean> {
  const checkout = await invokeFondosEgOwnerCheckout('create', requestId);
  if (typeof checkout.checkoutUrl !== 'string') throw new Error('FondosEG no devolvió un enlace de pago válido.');
  await WebBrowser.openBrowserAsync(checkout.checkoutUrl);
  const confirmation = await invokeFondosEgOwnerCheckout('confirm', requestId);
  return confirmation.confirmed === true;
}

export async function startVisaOwnerUpgradeCheckout(requestId: string): Promise<boolean> {
  const checkout = await invokeVisaOwnerCheckout('create', requestId);
  if (checkout.confirmed === true) return true;
  if (typeof checkout.checkoutUrl !== 'string') throw new Error('Visa no devolvió un enlace de pago válido.');
  await openVisaCheckout(checkout.checkoutUrl, '/become-owner');
  // Si esta consulta falla el cobro no se pierde: visa-reconcile lo registrará.
  const confirmation = await invokeVisaOwnerCheckout('confirm', requestId).catch(() => null);
  return confirmation?.confirmed === true;
}

/**
 * El webhook del proveedor confirma el pago, así que devuelve siempre `false`.
 * La captura de PayPal es solo un intento: falla si el pago no se aprobó.
 */
async function startProviderOwnerUpgradeCheckout(provider: 'stripe' | 'paypal', requestId: string): Promise<boolean> {
  const checkout = await createOwnerPlanChangeCheckout(provider, requestId, OWNER_UPGRADE_RETURN_URL);
  // openBrowserAsync resuelve en Android al abrir la pestaña, antes de pagar.
  await WebBrowser.openAuthSessionAsync(checkout.checkoutUrl, Linking.createURL('/become-owner'));
  if (provider === 'paypal' && checkout.orderId) {
    await captureOwnerPlanChangePaypalOrder(requestId, checkout.orderId).catch(() => undefined);
  }
  return false;
}

const RESUMABLE_WHILE_UNPAID = ['visa', 'stripe', 'paypal'];

export function canResumeOwnerCheckout(request: OwnerUpgradeRequest): boolean {
  if (request.paymentMethod === 'fondoseg') return true;
  return RESUMABLE_WHILE_UNPAID.includes(request.paymentMethod) && request.status === 'pending' && request.paymentStatus !== 'completed';
}

export function resumeOwnerUpgradeCheckout(request: OwnerUpgradeRequest): Promise<boolean> {
  if (request.paymentMethod === 'visa') return startVisaOwnerUpgradeCheckout(request.id);
  if (request.paymentMethod === 'stripe' || request.paymentMethod === 'paypal') return startProviderOwnerUpgradeCheckout(request.paymentMethod, request.id);
  return startFondosEgOwnerUpgradeCheckout(request.id);
}

/** Ecobank cobra en el servidor, que crea la solicitud solo si aceptó el pago. */
async function submitEcobankOwnerUpgrade(input: OwnerUpgradeInput, documentPath: string): Promise<OwnerUpgradeRequest> {
  const data = await invokeOwnerFunction('ecobank-billpay', {
    ownerType: input.ownerType ?? 'individual',
    planType: input.planType,
    isYearly: input.isYearly,
    fullName: input.fullName.trim(),
    phoneNumber: digitsOnly(input.phoneNumber),
    residenceLocation: input.residenceLocation.trim(),
    nationality: input.nationality.trim(),
    documentNumber: input.documentNumber.trim(),
    documentType: input.documentType,
    identityDocumentExpiresAt: input.documentExpiresAt,
    propertyTitleDocumentUrl: documentPath,
  });
  const application = data.application as Record<string, unknown> | undefined;
  if (!application?.id) throw new Error(String(data.error ?? data.details ?? 'Ecobank no devolvió una respuesta válida para el pago.'));
  return {
    id: String(application.id),
    planType: String(application.planType ?? input.planType),
    paymentMethod: 'ecobank',
    status: String(application.status ?? 'pending'),
    paymentStatus: String(application.paymentStatus ?? 'completed'),
    createdAt: String(application.createdAt ?? ''),
  };
}

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];
const MIN_TEXT_LENGTH = 3;
const MUNI_PHONE_DIGITS = 9;

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Número de documento que acepta el trigger de owner_upgrade_requests (migración 073). */
const DOCUMENT_NUMBER_PATTERN = /^[A-Za-z0-9._/-]{3,80}$/;

/** Mismas reglas que el formulario web y el trigger de la tabla. */
export function validateOwnerUpgradeInput(input: OwnerUpgradeInput): string | null {
  const phoneDigits = digitsOnly(input.phoneNumber);
  if (input.paymentMethod === 'fondoseg' && phoneDigits.length < 8) return 'Introduce un número de teléfono válido.';
  if (input.paymentMethod === 'muni_dinero' && phoneDigits.length !== MUNI_PHONE_DIGITS) return 'Introduce un número de Muni Dinero de 9 dígitos.';
  if (phoneDigits.length < 8 || phoneDigits.length > 15) return 'Introduce un número de teléfono válido.';
  if (input.fullName.trim().length < MIN_TEXT_LENGTH) return 'Introduce tu nombre completo.';
  if (input.residenceLocation.trim().length < MIN_TEXT_LENGTH) return 'Introduce tu lugar de residencia.';
  if (input.nationality.trim().length < 2) return 'Introduce tu nacionalidad.';
  if (!DOCUMENT_NUMBER_PATTERN.test(input.documentNumber.trim())) return 'Introduce el número de tu documento (solo letras, números, puntos o guiones).';
  if (!IDENTITY_DOCUMENT_TYPES.includes(input.documentType)) return 'Elige el tipo de documento de identidad.';
  return identityDocumentExpiryError(input.documentExpiresAt);
}

/** El título debe ser un PDF real (firma %PDF-) de 10 MB como máximo. */
export function validateTitlePdf(file: PickedPdf, bytes: ArrayBuffer): string | null {
  if (file.mimeType !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return 'El título de propiedad debe ser un archivo PDF.';
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_OWNER_DOCUMENT_BYTES) return 'El PDF debe pesar como máximo 10 MB.';
  const head = new Uint8Array(bytes.slice(0, PDF_SIGNATURE.length));
  if (!PDF_SIGNATURE.every((byte, index) => head[index] === byte)) return 'El archivo seleccionado no contiene una firma PDF válida.';
  return null;
}

export async function fetchPendingUpgradeRequest(userId: string): Promise<OwnerUpgradeRequest | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('owner_upgrade_requests')
    .select('id,plan_type,payment_method,status,payment_status,created_at')
    .eq('user_id', userId)
    // El trigger también bloquea una solicitud aprobada que espera verificación.
    .in('status', ['pending', 'approved_pending_verification'])
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { id: String(data.id), planType: String(data.plan_type), paymentMethod: String(data.payment_method), status: String(data.status), paymentStatus: String(data.payment_status ?? 'pending'), createdAt: String(data.created_at) };
}

export async function cancelOwnerUpgradeRequest(requestId: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La cancelación requiere conexión con el servidor.');
  const { data: request, error: requestError } = await supabase.from('owner_upgrade_requests')
    .select('payment_method').eq('id', requestId).maybeSingle();
  if (requestError) throw requestError;
  if (request?.payment_method === 'fondoseg') {
    const result = await invokeFondosEgOwnerCheckout('cancel', requestId);
    if (result.cancelled !== true) throw new Error(typeof result.error === 'string' ? result.error : 'No se pudo cancelar el pago de FondosEG.');
    return;
  }
  if (request?.payment_method === 'stripe' || request?.payment_method === 'paypal') {
    await cancelOwnerPlanChangeCheckout(request.payment_method, requestId);
    return;
  }
  if (request?.payment_method === 'visa') {
    const result = await invokeVisaOwnerCheckout('cancel', requestId);
    if (result.cancelled !== true) throw new Error('Este pago con Visa ya está cobrado y no se puede cancelar.');
    return;
  }
  const { data, error } = await supabase.rpc('cancel_owner_upgrade_request', { p_request_id: requestId });
  if (error) throw error;
  if (data !== true) throw new Error('No se pudo cancelar la solicitud.');
}

export async function completeOwnerUpgradeAfterVerification(requestId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La activación requiere conexión con el servidor.');
  const { data, error } = await supabase.rpc('complete_owner_upgrade_after_verification', {
    p_request_id: requestId,
    p_user_id: userId,
  });
  if (error) throw error;
  if (data !== true) throw new Error('No se pudo activar la cuenta de propietario.');
}

async function uploadTitlePdf(userId: string, file: PickedPdf): Promise<string> {
  const bytes = await readLocalFile(file.uri);
  const validationError = validateTitlePdf(file, bytes);
  if (validationError) throw new Error(validationError);
  const path = `${userId}/property-titles/${Crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage.from(OWNER_DOCUMENT_BUCKET).upload(path, bytes, { contentType: 'application/pdf', upsert: false });
  if (error) throw error;
  return path;
}

/**
 * Sube el título, registra los términos y crea la solicitud. Si algo falla
 * antes de crear la solicitud se borra el PDF subido, como hace la web.
 */
export async function submitOwnerUpgradeRequest(params: {
  user: { id: string; name: string; email: string };
  input: OwnerUpgradeInput;
  titlePdf: PickedPdf;
}): Promise<OwnerUpgradeRequest> {
  if (!isSupabaseConfigured) throw new Error('La solicitud requiere conexión con el servidor de CasasEG.');
  const { user, input } = params;
  const validationError = validateOwnerUpgradeInput(input);
  if (validationError) throw new Error(validationError);
  const pendingRequest = await fetchPendingUpgradeRequest(user.id);
  if (pendingRequest) {
    if (canResumeOwnerCheckout(pendingRequest)) {
      await resumeOwnerUpgradeCheckout(pendingRequest);
      return pendingRequest;
    }
    throw new Error('Ya tienes una solicitud pendiente. Por favor espera a que sea revisada.');
  }

  const documentPath = await uploadTitlePdf(user.id, params.titlePdf);
  let requestWasCreated = false;
  try {
    const { error: termsError } = await supabase.rpc('record_terms_acceptance', {
      p_user_id: user.id,
      p_terms_version: TERMS_VERSION,
      p_terms_accepted: true,
      p_privacy_accepted: true,
      p_subscription_terms_accepted: true,
      p_ip_address: null,
      p_user_agent: `CasasEG Expo (${Platform.OS} ${String(Platform.Version)})`,
    });
    if (termsError) throw termsError;

    if (input.paymentMethod === 'ecobank') {
      const application = await submitEcobankOwnerUpgrade(input, documentPath);
      requestWasCreated = true;
      return application;
    }

    const { data, error } = await supabase
      .from('owner_upgrade_requests')
      .insert({
        user_id: user.id,
        user_name: user.name,
        user_email: user.email,
        plan_type: input.planType,
        owner_type: input.ownerType ?? 'individual',
        is_yearly: input.isYearly,
        payment_method: input.paymentMethod,
        payment_status: 'pending',
        payment_metadata: { source: 'casaseg_expo' },
        status: 'pending',
        full_name: input.fullName.trim(),
        phone_number: digitsOnly(input.phoneNumber),
        residence_location: input.residenceLocation.trim(),
        nationality: input.nationality.trim(),
        document_number: input.documentNumber.trim(),
        document_type: input.documentType,
        identity_document_expires_at: input.documentExpiresAt,
        property_title_document_url: documentPath,
      })
      .select('id,plan_type,payment_method,status,payment_status,created_at')
      .single();
    if (error) throw error;
    requestWasCreated = true;
    const result = { id: String(data.id), planType: String(data.plan_type), paymentMethod: String(data.payment_method), status: String(data.status), paymentStatus: String(data.payment_status ?? 'pending'), createdAt: String(data.created_at) };
    if (canResumeOwnerCheckout(result)) await resumeOwnerUpgradeCheckout(result);
    return result;
  } catch (error) {
    if (!requestWasCreated) await supabase.storage.from(OWNER_DOCUMENT_BUCKET).remove([documentPath]);
    throw error;
  }
}
