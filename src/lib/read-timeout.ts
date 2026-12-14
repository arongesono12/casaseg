export const READ_TIMEOUT_MS = 20_000;

// Solo lecturas: cortar una escritura no dice si el servidor ya la aplicó, y
// repetirla podría duplicar un mensaje o un pago.
const READ_RPC = /\/rest\/v1\/rpc\/(current_profile|list_|get_|search_)/;

function isRead(url: string, method: string) {
  if (method === 'GET' || method === 'HEAD') return url.includes('/rest/v1/');
  return method === 'POST' && READ_RPC.test(url);
}

/**
 * En Android las peticiones de React Native no caducan nunca: si una se pierde
 * (por ejemplo, al arrancar con la pantalla apagada), su pantalla se queda
 * cargando para siempre. Con un límite, la consulta falla y se reintenta.
 */
export function createReadTimeoutFetch(baseFetch: typeof fetch, timeoutMs = READ_TIMEOUT_MS): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isRead(url, (init?.method ?? 'GET').toUpperCase())) return baseFetch(input, init);

    const controller = new AbortController();
    const caller = init?.signal;
    const abort = () => controller.abort();
    if (caller?.aborted) abort();
    else caller?.addEventListener('abort', abort);
    const timer = setTimeout(abort, timeoutMs);
    try {
      return await baseFetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      caller?.removeEventListener('abort', abort);
    }
  }) as typeof fetch;
}

/** Límite para una operación completa, incluida la obtención del token. */
export async function withDeadline<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeoutMs); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
