import { afterEach, expect, test } from 'bun:test';
import { onlineManager, QueryClient, QueryObserver } from '@tanstack/react-query';

import { defaultQueryOptions } from '../../src/lib/query-options';

afterEach(() => onlineManager.setOnline(true));

function observe(queryFn: () => Promise<string[]>) {
  const client = new QueryClient({ defaultOptions: defaultQueryOptions });
  client.mount(); // como hace el proveedor de la app
  const observer = new QueryObserver(client, { queryKey: ['lista'], queryFn, retry: false });
  const stop = observer.subscribe(() => undefined);
  return { observer, stop: () => { stop(); client.unmount(); client.clear(); } };
}

test('sin red la consulta figura como cargando, no como lista vacía', () => {
  onlineManager.setOnline(false);
  const { observer, stop } = observe(() => new Promise(() => undefined));
  expect(observer.getCurrentResult().isPaused).toBe(false);
  expect(observer.getCurrentResult().isLoading).toBe(true);
  stop();
});

test('si el aviso de «sin red» era falso, los datos llegan igual', async () => {
  onlineManager.setOnline(false);
  const { observer, stop } = observe(async () => ['a']);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(observer.getCurrentResult().data).toEqual(['a']);
  stop();
});

test('sin red de verdad se ve el error y se recarga al volver', async () => {
  onlineManager.setOnline(false);
  let online = false;
  const { observer, stop } = observe(async () => { if (!online) throw new Error('Network request failed'); return ['a']; });
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(observer.getCurrentResult().isError).toBe(true);
  online = true;
  onlineManager.setOnline(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(observer.getCurrentResult().data).toEqual(['a']);
  stop();
});
