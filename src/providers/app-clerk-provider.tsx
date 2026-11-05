import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import type { PropsWithChildren } from 'react';

export function AppClerkProvider({ children, publishableKey }: PropsWithChildren<{ publishableKey: string }>) {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache} telemetry={false}>
      {children}
    </ClerkProvider>
  );
}
