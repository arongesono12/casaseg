import { useFonts } from 'expo-font';
import * as Network from 'expo-network';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';

import { appFonts } from '@/constants/app-fonts';
import { isDisconnected, startupRetryDelay } from '@/features/auth/startup-recovery';

/**
 * Clerk carga una sola vez: si arranca sin red, se queda parado aunque la
 * conexión vuelva. Aquí se vigila ese arranque, se avisa y se vuelve a montar
 * el proveedor, que es lo que hace que Clerk cargue de nuevo.
 */
export function useStartupRecovery() {
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mounted, setMounted] = useState(true);
  const [offline, setOffline] = useState(false);
  const [slow, setSlow] = useState(false);
  const [fontsLoaded, fontError] = useFonts(appFonts);

  // Desmontar y montar en dos pasos: Clerk libera su instancia al desmontar.
  const restart = useCallback(() => {
    setMounted(false);
    setAttempt((current) => current + 1);
  }, []);
  useEffect(() => {
    if (mounted) return;
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, [mounted]);

  useEffect(() => {
    if (loaded) return;
    let wasOffline = false;
    let active = true;
    const apply = (state: Network.NetworkState) => {
      if (!active) return;
      const next = isDisconnected(state);
      setOffline(next);
      if (wasOffline && !next) restart();
      wasOffline = next;
    };
    const subscription = Network.addNetworkStateListener(apply);
    void Network.getNetworkStateAsync().then(apply).catch(() => undefined);
    return () => { active = false; subscription.remove(); };
  }, [loaded, restart]);

  useEffect(() => {
    if (loaded || offline) return;
    const timer = setTimeout(() => {
      setSlow(true);
      restart();
    }, startupRetryDelay(attempt));
    return () => clearTimeout(timer);
  }, [attempt, loaded, offline, restart]);

  const notice = loaded || (!fontsLoaded && !fontError) ? null : offline ? 'offline' as const : slow ? 'timeout' as const : null;

  // El splash tapa la app hasta que Clerk carga, y taparía también el aviso.
  useEffect(() => {
    if (notice) void SplashScreen.hideAsync();
  }, [notice]);

  const onLoaded = useCallback(() => setLoaded(true), []);
  return { mounted, notice, restart, onLoaded };
}
