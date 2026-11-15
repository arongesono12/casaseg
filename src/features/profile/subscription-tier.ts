export type ProfileSubscriptionTier = 'free' | 'normal' | 'advanced' | 'premium';

/** Resolve effective entitlements, including plans granted by an administrator. */
export function profileSubscriptionTier(entitlements: { planType: string; subscriptionStatus: string } | null | undefined): ProfileSubscriptionTier {
  if (entitlements?.subscriptionStatus !== 'active' && entitlements?.subscriptionStatus !== 'admin_assigned') return 'free';
  const tier = entitlements.planType;
  return tier === 'normal' || tier === 'advanced' || tier === 'premium' ? tier : 'free';
}
