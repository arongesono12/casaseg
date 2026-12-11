import { FunctionsHttpError } from '@supabase/supabase-js';

/**
 * Mensaje que una Edge Function devolvió en `{ error }`. supabase-js solo expone
 * «Edge Function returned a non-2xx status code»; el motivo real (un campo
 * inválido, el límite del plan…) viaja en el cuerpo de la respuesta.
 */
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body: unknown = await (error.context as Response).clone().json();
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error.trim()) return body.error;
    } catch {
      // Cuerpo no JSON: se usa el mensaje genérico.
    }
  }
  return fallback;
}
