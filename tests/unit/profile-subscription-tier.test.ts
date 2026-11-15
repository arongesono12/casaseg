import { describe, expect, test } from 'bun:test';
import { profileSubscriptionTier } from '../../src/features/profile/subscription-tier';

describe('profile subscription badge', () => {
  test('resolves active and administrator-granted plans', () => {
    for (const subscriptionStatus of ['active', 'admin_assigned']) {
      for (const planType of ['normal', 'advanced', 'premium'] as const) {
        expect(profileSubscriptionTier({ planType, subscriptionStatus })).toBe(planType);
      }
    }
  });

  test('does not present pending or expired subscriptions as paid', () => {
    for (const subscriptionStatus of ['pending', 'inactive', 'expired', 'cancelled']) {
      expect(profileSubscriptionTier({ planType: 'premium', subscriptionStatus })).toBe('free');
    }
    expect(profileSubscriptionTier({ planType: 'free_tier', subscriptionStatus: 'active' })).toBe('free');
    expect(profileSubscriptionTier({ planType: 'unknown', subscriptionStatus: 'active' })).toBe('free');
    expect(profileSubscriptionTier(null)).toBe('free');
  });
});
