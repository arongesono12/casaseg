/**
 * Traduce un error de red, de Supabase, de una Edge Function o de render al
 * tipo de pantalla de error que lo explica mejor. Es la misma regla que usa la
 * web (`classifyErrorForUI`), para que ambas digan lo mismo ante el mismo fallo.
 */

export type ClassifiedErrorKind = 'offline' | 'network' | 'limit' | 'timeout' | 'maintenance' | 'signIn' | 'access' | 'server' | 'update' | 'unexpected';

type AnyRecord = Record<string, unknown>;

function statusOf(error: unknown): number | null {
  const e = error as AnyRecord | null | undefined;
  if (!e || typeof e !== 'object') return null;
  const context = e.context as AnyRecord | undefined;
  const candidates = [e.status, e.statusCode, (e.response as AnyRecord | undefined)?.status, context?.status, (e.error as AnyRecord | undefined)?.status];
  for (const candidate of candidates) {
    const value = typeof candidate === 'number' ? candidate : typeof candidate === 'string' ? Number(candidate) : NaN;
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

function messageOf(error: unknown) {
  if (error instanceof Error) return `${error.name} ${error.message}`.toLowerCase();
  if (typeof error === 'string') return error.toLowerCase();
  const message = (error as AnyRecord | null)?.message;
  return typeof message === 'string' ? message.toLowerCase() : '';
}

/** Devuelve `null` si el error no dice nada útil y la pantalla debe usar su tipo propio. */
export function classifyError(error: unknown, options: { online?: boolean | null } = {}): ClassifiedErrorKind | null {
  if (error == null) return null;
  if (options.online === false) return 'offline';

  const status = statusOf(error);
  if (status === 429) return 'limit';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 503) return 'maintenance';
  if (status === 401) return 'signIn';
  if (status === 403) return 'access';
  if (status !== null && status >= 500) return 'server';

  const message = messageOf(error);
  // Tras publicar una versión web nueva, los trozos de JS antiguos ya no existen.
  if (/chunkloaderror|loading chunk|dynamically imported module|importing a module script failed/.test(message)) return 'update';
  if (/\b(?:timeout|timed out|etimedout|aborterror)\b/.test(message)) return 'timeout';
  if (/failed to fetch|networkerror|network request failed|econnrefused|load failed|fetch error|internet connection appears to be offline/.test(message)) return 'network';
  return null;
}
