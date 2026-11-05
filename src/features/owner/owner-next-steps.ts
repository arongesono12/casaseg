// Recomendaciones del panel de propietario, las mismas que NeuroAISection en la web.

const PLAN_EXPIRY_WARNING_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type OwnerNextStep =
  | { kind: 'publishFirst' }
  | { kind: 'reviewSuspended'; count: number }
  | { kind: 'completeListings' }
  | { kind: 'planExpiring'; days: number };

export type OwnerNextStepsInput = {
  totalProperties: number;
  suspendedProperties: number;
  contacts: number;
  subscriptionStatus: string;
  /** null si la suscripción no tiene fecha de fin conocida. */
  daysRemaining: number | null;
};

export function ownerNextSteps(input: OwnerNextStepsInput): OwnerNextStep[] {
  const { totalProperties, suspendedProperties, contacts, subscriptionStatus, daysRemaining } = input;
  return [
    ...(totalProperties === 0 ? [{ kind: 'publishFirst' as const }] : []),
    ...(suspendedProperties > 0 ? [{ kind: 'reviewSuspended' as const, count: suspendedProperties }] : []),
    ...(totalProperties > 0 && contacts === 0 ? [{ kind: 'completeListings' as const }] : []),
    ...(subscriptionStatus === 'active' && daysRemaining !== null && daysRemaining <= PLAN_EXPIRY_WARNING_DAYS
      ? [{ kind: 'planExpiring' as const, days: daysRemaining }]
      : []),
  ];
}

export function daysUntil(date: string | null | undefined, now = new Date()): number | null {
  if (!date) return null;
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.ceil((time - now.getTime()) / DAY_MS));
}
