import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { invokePaymentFunction } from '@/features/payments/payments.api';

/**
 * Los planes de propietario se eligen y se pagan en la web. En Android e iOS la
 * app abre casaseg.com en el navegador interno y, al volver, solo muestra el
 * plan y los pagos ya hechos: nunca precios ni formularios de pago propios.
 *
 * OJO antes de publicar: Apple (3.1.1) prohíbe este enlace fuera de EE. UU. y
 * Google solo lo admite donde no ofrece su sistema de cobro, como Guinea
 * Ecuatorial. El alquiler no entra aquí: es un servicio físico.
 */
export const planPurchasesEnabled = Platform.OS === 'web';

type PlanWebPage = 'onboarding' | 'manage';

/** Páginas de la web que procesan el alta y el cambio de plan. */
const PLAN_WEB_URLS: Record<PlanWebPage, string> = {
  onboarding: 'https://casaseg.com/owner/onboarding',
  manage: 'https://casaseg.com/owner',
};

/**
 * La web tiene su propio acceso, así que se pide un enlace de un solo uso para
 * entrar con la sesión de la app. Si el servidor no lo da, se abre la página
 * normal y la web pide iniciar sesión: el pago nunca queda bloqueado.
 */
async function planWebUrl(page: PlanWebPage): Promise<string> {
  try {
    const { url } = await invokePaymentFunction('web-session-link', { page }, 'No se pudo abrir la sesión en la web.');
    if (typeof url === 'string' && url.startsWith('https://casaseg.com/app-session#')) return url;
  } catch {
    // Se abre la página normal.
  }
  return PLAN_WEB_URLS[page];
}

/**
 * En iOS resuelve al cerrar el navegador; en Android, al abrirlo. Quien llama
 * debe refrescar también cuando la app vuelve a primer plano.
 */
export async function openPlanWebsite(page: PlanWebPage): Promise<void> {
  await WebBrowser.openBrowserAsync(await planWebUrl(page));
}
