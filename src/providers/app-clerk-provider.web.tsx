import { Clerk } from '@clerk/clerk-js';
import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import type { PropsWithChildren } from 'react';

// @clerk/expo uses the browser global when it is already available. Initialize
// it before React renders so its provider and hooks share one context.
const browserPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
if (typeof window !== 'undefined' && browserPublishableKey && !window.Clerk) {
  window.Clerk = new Clerk(browserPublishableKey);
}

export function AppClerkProvider({ children, publishableKey }: PropsWithChildren<{ publishableKey: string }>) {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache} prefetchUI={false}>
      {children}
    </ClerkProvider>
  );
}
