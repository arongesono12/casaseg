export function canUseStripeCheckout(enabled: string | undefined): boolean {
  const key = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();
  return enabled === 'true' && Boolean(
    key?.startsWith('pk_live_') ||
    (process.env.EXPO_PUBLIC_ALLOW_STRIPE_TEST_CHECKOUT === 'true' && key?.startsWith('pk_test_')),
  );
}
