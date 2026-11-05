import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

/**
 * Solo decide si se muestra la opción. El servidor valida cada pago aparte con
 * ENABLE_VISA_PAYMENTS, igual que VITE_VISA_PAYMENTS_ENABLED en la web.
 */
export const visaPaymentsEnabled = process.env.EXPO_PUBLIC_VISA_PAYMENTS_ENABLED === 'true';

export function withVisa<Method extends string>(
  methods: readonly Method[],
  enabled: boolean = visaPaymentsEnabled,
): readonly (Method | 'visa')[] {
  return enabled ? [...methods, 'visa'] : methods;
}

/**
 * `return=app` va en el fragmento, junto al token: así no llega a ningún
 * servidor y la página sabe que debe volver por `casaseg://`.
 */
export function visaCheckoutUrlForApp(checkoutUrl: string): string {
  if (!checkoutUrl.startsWith('https://') || !checkoutUrl.includes('#t=')) {
    throw new Error('Visa no devolvió un enlace de pago válido.');
  }
  return checkoutUrl.includes('&return=app') ? checkoutUrl : `${checkoutUrl}&return=app`;
}

/**
 * Abre la página de pago y resuelve al volver a la app. El resultado no se lee
 * de aquí: quien llama debe confirmar el cobro con el servidor.
 */
export async function openVisaCheckout(checkoutUrl: string, returnPath: string): Promise<void> {
  await WebBrowser.openAuthSessionAsync(visaCheckoutUrlForApp(checkoutUrl), Linking.createURL(returnPath));
}
