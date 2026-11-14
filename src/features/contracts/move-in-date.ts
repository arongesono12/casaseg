/**
 * Fecha de entrada del contrato (YYYY-MM-DD, hora de Guinea Ecuatorial).
 * Misma lógica que src/utils/moveInDate.ts de la web.
 *
 * Marca el fin de la retención del primer pago: CasasEG lo guarda hasta 48 h
 * después de la entrada (política de reembolsos). Los mismos límites que la
 * RPC `set_lease_contract_move_in_date`: desde hoy hasta dentro de un año.
 */

export const MOVE_IN_MAX_DAYS_AHEAD = 366;
const MOVE_IN_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
// Malabo no cambia de hora: UTC+1 fijo evita depender de los datos de zona de Hermes.
const MALABO_OFFSET_MS = 60 * 60 * 1000;

/** Hoy en Malabo, como YYYY-MM-DD. */
export function todayInMalabo(now: Date = new Date()): string {
  return new Date(now.getTime() + MALABO_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function moveInDateBounds(now: Date = new Date()): { min: string; max: string } {
  const min = todayInMalabo(now);
  return { min, max: addDays(min, MOVE_IN_MAX_DAYS_AHEAD) };
}

export function isValidMoveInDate(value: string, now: Date = new Date()): boolean {
  if (!MOVE_IN_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return false;
  const { min, max } = moveInDateBounds(now);
  return value >= min && value <= max;
}

/** "10 de diciembre de 2026"; null si no hay fecha válida. */
export function formatMoveInDate(value: string | null | undefined, locale = 'es'): string | null {
  if (!value || !MOVE_IN_DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
