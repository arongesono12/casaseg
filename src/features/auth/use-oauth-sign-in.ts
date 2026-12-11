import { useCallback, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useAuth, type OAuthOptions, type OAuthProvider } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';

export const oauthProviderName = (provider: OAuthProvider) => (provider === 'google' ? 'Google' : 'Apple');

/**
 * Acceso con Google o Apple compartido por el login y el registro.
 *
 * `pending` sigue puesto tras abrir la sesión: la pantalla navega y se
 * desmonta con la capa de transición aún visible, en lugar de volver a
 * mostrar el formulario un instante antes de saltar.
 */
export function useOAuthSignIn({ onSignedIn, requestedRole }: {
  onSignedIn: () => void;
  requestedRole?: OAuthOptions['requestedRole'];
}) {
  const auth = useAuth();
  const { t } = useI18n();
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState('');
  const [browserRetry, setBrowserRetry] = useState<OAuthProvider | null>(null);
  // Evita dos flujos a la vez si se pulsa dos veces antes de que React pinte.
  const running = useRef(false);

  const start = useCallback(async (provider: OAuthProvider, options?: { browser?: boolean }) => {
    if (running.current) return;
    running.current = true;
    Keyboard.dismiss();
    setPending(provider);
    setError('');
    setBrowserRetry(null);
    let signedIn = false;
    try {
      const result = await auth.signInWithOAuth(provider, { ...options, requestedRole });
      if (result === 'signedIn') {
        signedIn = true;
        haptics.success();
        onSignedIn();
      } else if (result === 'nativeIncomplete') {
        // El selector nativo volvió sin cuenta: puede ser un cierre o un rechazo
        // de Google. Se explica y se ofrece el navegador, que no depende de él.
        haptics.error();
        setError(t('oauthNativeIncomplete', { provider: oauthProviderName(provider) }));
        setBrowserRetry(provider);
      }
    } catch (causa) {
      haptics.error();
      setError(causa instanceof Error ? causa.message : t('connectionError'));
    } finally {
      running.current = false;
      if (!signedIn) setPending(null);
    }
  }, [auth, onSignedIn, requestedRole, t]);

  const clear = useCallback(() => {
    setError('');
    setBrowserRetry(null);
  }, []);

  return { pending, error, browserRetry, start, clear };
}
