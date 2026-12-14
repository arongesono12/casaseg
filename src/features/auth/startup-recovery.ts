/** Espera antes de avisar y volver a intentarlo cuando hay red pero el acceso no carga. */
const FIRST_RETRY_MS = 12_000;
const MAX_RETRY_MS = 60_000;

/**
 * Cada espera dobla la anterior: en una red muy lenta, reiniciar siempre al
 * mismo ritmo cortaría un arranque que iba a terminar.
 */
export function startupRetryDelay(attempt: number): number {
  return Math.min(FIRST_RETRY_MS * 2 ** attempt, MAX_RETRY_MS);
}

type Connection = { isConnected?: boolean };

/** Solo `isConnected`: en Android `isInternetReachable` puede valer false un instante al arrancar. */
export const isDisconnected = (state: Connection) => state.isConnected === false;
