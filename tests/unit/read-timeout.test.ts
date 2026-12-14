import { describe, expect, test } from 'bun:test';

import { createReadTimeoutFetch, withDeadline } from '../../src/lib/read-timeout';

const api = 'https://proyecto.supabase.co/rest/v1';

/** Red que nunca responde: solo termina si alguien cancela la petición. */
const lostNetwork = ((_input: unknown, init?: RequestInit) => new Promise((resolve, reject) => {
  init?.signal?.addEventListener('abort', () => reject(new Error('cancelada')));
  setTimeout(() => resolve('sin límite'), 60);
})) as unknown as typeof fetch;

async function outcome(url: string, init?: RequestInit) {
  return createReadTimeoutFetch(lostNetwork, 10)(url, init).then(String, (error: Error) => error.message);
}

describe('límite de espera de las lecturas', () => {
  test('una lectura perdida falla en vez de cargar para siempre', async () => {
    expect(await outcome(`${api}/properties`)).toBe('cancelada');
    expect(await outcome(`${api}/rpc/current_profile`, { method: 'POST' })).toBe('cancelada');
  });

  test('las escrituras y las funciones de pago no se cortan', async () => {
    expect(await outcome(`${api}/rpc/send_chat_message`, { method: 'POST' })).toBe('sin límite');
    expect(await outcome(`${api}/properties`, { method: 'PATCH' })).toBe('sin límite');
    expect(await outcome('https://proyecto.supabase.co/functions/v1/pagar', { method: 'POST' })).toBe('sin límite');
  });

  test('respeta la cancelación de la pantalla que pidió los datos', async () => {
    const controller = new AbortController();
    const request = createReadTimeoutFetch(lostNetwork, 1_000)(`${api}/properties`, { signal: controller.signal })
      .then(String, (error: Error) => error.message);
    controller.abort();
    expect(await request).toBe('cancelada');
  });

  test('withDeadline corta lo que no termina y deja pasar lo demás', async () => {
    expect(await withDeadline(Promise.resolve('listo'), 10, 'tarde')).toBe('listo');
    expect(await withDeadline(new Promise(() => {}), 10, 'tarde').catch((error: Error) => error.message)).toBe('tarde');
  });
});
