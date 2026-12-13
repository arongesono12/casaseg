import * as Network from 'expo-network';
import { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppErrorContent } from '@/components/app-error-screen';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const offlineCopy = defineCopy({
  es: { continueOffline: 'Continuar sin conexión' },
  fr: { continueOffline: 'Continuer hors ligne' },
  en: { continueOffline: 'Continue offline' },
});

// Solo `isConnected`: en Android `isInternetReachable` puede valer false un instante al arrancar.
const isOffline = (state: Network.NetworkState) => state.isConnected === false;

/**
 * Al perder la conexión se muestra la pantalla completa de «Sin conexión»
 * (igual que en la web). Si la persona elige seguir sin conexión, queda el
 * aviso pequeño arriba hasta que la red vuelva.
 */
export function NetworkStatusBanner() {
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const { t } = useI18n();
  const copy = useCopy(offlineCopy);
  const { palette } = useAppTheme();

  const apply = useCallback((state: Network.NetworkState) => {
    const next = isOffline(state);
    setOffline(next);
    // Cada corte nuevo vuelve a avisar con la pantalla completa.
    if (!next) setDismissed(false);
  }, []);

  useEffect(() => {
    void Network.getNetworkStateAsync().then(apply);
    const subscription = Network.addNetworkStateListener(apply);
    return () => subscription.remove();
  }, [apply]);

  const retry = useCallback(() => { void Network.getNetworkStateAsync().then(apply); }, [apply]);

  if (!offline) return null;
  if (!dismissed) {
    return (
      <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => setDismissed(true)}>
        <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
          <ScrollView contentContainerStyle={styles.scroll}>
            <AppErrorContent kind="offline" onRetry={retry} secondaryAction={{ label: copy.continueOffline, onPress: () => setDismissed(true) }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  }
  return <View accessibilityRole="alert" style={styles.banner}><Text style={styles.text}>{t('offline')}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 32 },
  banner: { position: 'absolute', zIndex: 100, left: 16, right: 16, top: 8, minHeight: 40, borderRadius: 20, backgroundColor: colors.warning, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  text: { color: '#3A2600', ...textSize.sm, fontFamily: fontFamily.semibold },
});
