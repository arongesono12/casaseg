/** Pestañas del módulo de pagos del propietario (mismas que la web: OwnerPaymentsSectionTabs). */
export type OwnerPaymentsSection = 'payout-methods' | 'rental-payments' | 'account-movements';

export const OWNER_PAYMENTS_SECTIONS: readonly OwnerPaymentsSection[] = ['payout-methods', 'rental-payments', 'account-movements'];

export const DEFAULT_OWNER_PAYMENTS_SECTION: OwnerPaymentsSection = 'payout-methods';

/**
 * El propietario ve solo la pestaña activa. El resto de usuarios no tiene
 * pestañas: ve monedero y pagos, pero nunca los movimientos de la cuenta del propietario.
 */
export function isPaymentsSectionVisible(
  section: OwnerPaymentsSection,
  { isOwner, active }: { isOwner: boolean; active: OwnerPaymentsSection },
): boolean {
  if (isOwner) return section === active;
  return section !== 'account-movements';
}
