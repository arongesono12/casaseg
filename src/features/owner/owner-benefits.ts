// Reglas de los beneficios del plan, compartidas con OwnerPlanBenefitsPanel de la
// web. El servidor vuelve a comprobarlas en set_property_featured y
// submit_owner_benefit_request: aquí solo deciden qué se ofrece en pantalla.

export type OwnerPlanSupportLevel = 'email' | 'priority' | 'vip';
export type OwnerBenefitType = 'support' | 'api_access' | 'marketing';

export type OwnerPlanCapabilities = {
  planType: string;
  planName: string;
  subscriptionStatus: string;
  maxProperties: number;
  searchPriority: number;
  featuredQuota: number;
  featuredUsed: number;
  supportLevel: OwnerPlanSupportLevel;
  apiAccess: boolean;
  marketingIncluded: boolean;
};

const MIN_SUBJECT_LENGTH = 3;
const MIN_MESSAGE_LENGTH = 10;

export const BENEFIT_SUBJECT_MAX_LENGTH = 140;
export const BENEFIT_MESSAGE_MAX_LENGTH = 3000;

export function mapOwnerPlanCapabilities(value: unknown): OwnerPlanCapabilities | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  return {
    planType: typeof row.planType === 'string' ? row.planType : 'free_tier',
    planName: typeof row.planName === 'string' ? row.planName : '',
    subscriptionStatus: typeof row.subscriptionStatus === 'string' ? row.subscriptionStatus : 'inactive',
    maxProperties: Number(row.maxProperties) || 0,
    searchPriority: Number(row.searchPriority) || 0,
    featuredQuota: Number(row.featuredQuota) || 0,
    featuredUsed: Number(row.featuredUsed) || 0,
    supportLevel: row.supportLevel === 'priority' || row.supportLevel === 'vip' ? row.supportLevel : 'email',
    apiAccess: row.apiAccess === true,
    marketingIncluded: row.marketingIncluded === true,
  };
}

/** Quitar un destacado siempre se permite; ponerlo depende del cupo que quede. */
export function canFeatureProperty(capabilities: OwnerPlanCapabilities | null, isFeatured: boolean): boolean {
  if (isFeatured) return true;
  return capabilities !== null && capabilities.featuredUsed < capabilities.featuredQuota;
}

export function showsFeaturedAction(capabilities: OwnerPlanCapabilities | null, isFeatured: boolean): boolean {
  return isFeatured || (capabilities?.featuredQuota ?? 0) > 0;
}

export function benefitRequestTypes(capabilities: OwnerPlanCapabilities | null): OwnerBenefitType[] {
  if (!capabilities) return [];
  return [
    'support',
    ...(capabilities.apiAccess ? ['api_access' as const] : []),
    ...(capabilities.marketingIncluded ? ['marketing' as const] : []),
  ];
}

export function isValidBenefitRequest(subject: string, message: string): boolean {
  return subject.trim().length >= MIN_SUBJECT_LENGTH && message.trim().length >= MIN_MESSAGE_LENGTH;
}
