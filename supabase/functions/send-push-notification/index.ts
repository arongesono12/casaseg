import { createClient } from 'npm:@supabase/supabase-js@2.110.0';
import { jsonResponse } from '../_shared/http.ts';
import {
  EXPO_PUSH_URL,
  debeEnviarPush,
  enLotes,
  mensajesPush,
  tokensARevocar,
  type ExpoPushTicket,
  type NotificationRow,
  type PushSettings,
} from '../_shared/push.ts';

/**
 * Envía como push cada fila nueva de public.notifications.
 *
 * La llama el trigger `notifications_send_push` (pg_net) con solo el id de la
 * notificación y la cabecera x-casaseg-push-secret. El contenido se relee aquí
 * con el service role: el cuerpo de la petición nunca decide qué se envía ni a
 * quién.
 *
 * Despliegue (la autenticación la hace la propia función):
 *   supabase functions deploy send-push-notification --no-verify-jwt
 *
 * Secreto opcional, si se activa "Enhanced push security" en Expo:
 *   supabase secrets set EXPO_ACCESS_TOKEN=...
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function servicio() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) throw new Error('SERVER_CONFIG');
  return createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function enviarAExpo(mensajes: ReturnType<typeof mensajesPush>) {
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  const tickets: ExpoPushTicket[] = [];
  for (const lote of enLotes(mensajes)) {
    const respuesta = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(lote),
    });
    if (!respuesta.ok) {
      throw new Error(`Expo Push respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`);
    }
    const cuerpo = await respuesta.json() as { data?: ExpoPushTicket[] };
    tickets.push(...(cuerpo.data ?? lote.map(() => ({ status: 'error' as const, message: 'Sin ticket' }))));
  }
  return tickets;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  try {
    const supabase = servicio();

    // El secreto vive en Supabase Vault; solo el service role puede comprobarlo.
    const secreto = request.headers.get('x-casaseg-push-secret') ?? '';
    const { data: valido, error: secretoError } = await supabase.rpc('push_webhook_secret_valid', { p_secret: secreto });
    if (secretoError) throw secretoError;
    if (valido !== true) return jsonResponse({ error: 'No autorizado.' }, 401);

    const { notificationId } = await request.json().catch(() => ({})) as { notificationId?: unknown };
    if (typeof notificationId !== 'string' || !UUID.test(notificationId)) {
      return jsonResponse({ error: 'notificationId no válido.' }, 400);
    }

    const { data: notificacion, error: notificacionError } = await supabase
      .from('notifications')
      .select('id, user_id, type, title, message, link, metadata')
      .eq('id', notificationId)
      .maybeSingle<NotificationRow>();
    if (notificacionError) throw notificacionError;
    if (!notificacion) return jsonResponse({ enviado: false, motivo: 'notificacion_inexistente' });

    const { data: ajustes, error: ajustesError } = await supabase
      .from('user_settings')
      .select('push_notifications, message_notifications')
      .eq('user_id', notificacion.user_id)
      .maybeSingle<NonNullable<PushSettings>>();
    if (ajustesError) throw ajustesError;
    if (!debeEnviarPush(notificacion.type, ajustes)) return jsonResponse({ enviado: false, motivo: 'desactivado_por_usuario' });

    const { data: dispositivos, error: dispositivosError } = await supabase
      .from('device_tokens')
      .select('expo_push_token')
      .eq('user_id', notificacion.user_id)
      .is('revoked_at', null);
    if (dispositivosError) throw dispositivosError;

    const mensajes = mensajesPush(notificacion, (dispositivos ?? []).map((d) => d.expo_push_token as string));
    if (!mensajes.length) return jsonResponse({ enviado: false, motivo: 'sin_dispositivos' });

    const tickets = await enviarAExpo(mensajes);
    const revocar = tokensARevocar(mensajes, tickets);
    if (revocar.length) {
      const { error } = await supabase
        .from('device_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .eq('user_id', notificacion.user_id)
        .in('expo_push_token', revocar);
      if (error) console.error('send-push-notification: no se pudieron revocar tokens:', error);
    }

    const ok = tickets.filter((t) => t.status === 'ok').length;
    const errores = tickets
      .filter((t): t is Extract<ExpoPushTicket, { status: 'error' }> => t.status === 'error')
      .map((t) => t.details?.error ?? t.message ?? 'desconocido');
    if (errores.length) console.warn('send-push-notification: tickets con error:', errores);

    return jsonResponse({ enviado: ok > 0, dispositivos: mensajes.length, ok, revocados: revocar.length, errores });
  } catch (causa) {
    console.error('send-push-notification:', causa);
    return jsonResponse({ error: causa instanceof Error ? causa.message : 'Error interno.' }, 500);
  }
});
