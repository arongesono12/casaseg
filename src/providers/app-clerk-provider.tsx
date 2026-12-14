import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { StatusBar } from 'expo-status-bar';
import { type PropsWithChildren, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppErrorScreen } from '@/components/app-error-screen';
import { useStartupRecovery } from '@/features/auth/use-startup-recovery';
import { useAppTheme } from '@/providers/theme-context';

function ClerkLoadProbe({ onLoaded }: { onLoaded: () => void }) {
  const { isLoaded } = useAuth();
  useEffect(() => {
    if (isLoaded) onLoaded();
  }, [isLoaded, onLoaded]);
  return null;
}

export function AppClerkProvider({ children, publishableKey }: PropsWithChildren<{ publishableKey: string }>) {
  const { mounted, notice, restart, onLoaded } = useStartupRecovery();
  const { resolvedMode } = useAppTheme();
  return (
    <>
      {mounted ? (
        <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache} telemetry={false}>
          <ClerkLoadProbe onLoaded={onLoaded} />
          {children}
        </ClerkProvider>
      ) : null}
      {notice ? (
        <View style={StyleSheet.absoluteFill}>
          <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
          <AppErrorScreen kind={notice} onRetry={restart} showNavigation={false} />
        </View>
      ) : null}
    </>
  );
}
