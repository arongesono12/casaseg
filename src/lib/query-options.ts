import type { DefaultOptions } from '@tanstack/react-query';

/**
 * Las consultas no se pausan sin red. Android avisa a veces de que no hay
 * internet al arrancar aunque la haya; con la pausa por defecto la consulta no
 * está «cargando» ni en error y las pantallas mostraban listas vacías falsas.
 * Así siempre se intenta: se ve la carga y, si falla, el error con reintento.
 */
export const defaultQueryOptions: DefaultOptions = {
  // `always` desactiva por defecto la recarga al volver la red: se pide aquí.
  queries: { networkMode: 'always', refetchOnReconnect: true, staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
  mutations: { networkMode: 'offlineFirst', retry: 1 },
};
