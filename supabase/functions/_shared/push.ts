// Notificaciones push vía Expo Push Service. Sin dependencias de Deno para
// poder probarlo con bun desde tests/unit.

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo acepta como máximo 100 mensajes por petición. */
export const EXPO_PUSH_BATCH = 100;

export type NotificationRow = {
  id: string;
  user_id: string;
  type: string | null;
  title: string | null;
  message: string | null;
  link: string | null;
  metadata: Record<string, unknown> | null;
};

export type PushSettings = {
  push_notifications: boolean | null;
  message_notifications: boolean | null;
} | null;

export type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
  sound: 'default';
  channelId: 'default';
  priority: 'high';
};

export type ExpoPushTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message?: string; details?: { error?: string } };

const TITLE_MAX = 80;
const BODY_MAX = 180;

function recortar(texto: string, max: number) {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  return limpio.length > max ? `${limpio.slice(0, max - 1)}…` : limpio;
}

function texto(valor: unknown) {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : undefined;
}

/**
 * Solo se omite lo que el usuario apagó explícitamente: sin fila de ajustes
 * (o con null) se envía, igual que el valor por defecto de la tabla.
 */
export function debeEnviarPush(tipo: string | null, ajustes: PushSettings) {
  if (ajustes?.push_notifications === false) return false;
  if (tipo === 'message' && ajustes?.message_notifications === false) return false;
  return true;
}

/**
 * Título, cuerpo y datos de navegación. `data` usa las mismas claves que lee la
 * app al pulsar la notificación (notificationRoute): conversationId,
 * propertyId y link.
 */
export function contenidoPush(notificacion: NotificationRow) {
  const metadata = notificacion.metadata ?? {};
  const title = recortar(texto(notificacion.title) ?? 'CasasEG', TITLE_MAX);
  const body = recortar(texto(notificacion.message) ?? '', BODY_MAX);

  const data: Record<string, string> = { notificationId: notificacion.id };
  if (notificacion.type) data.type = notificacion.type;
  const conversationId = texto(metadata.chatId);
  const propertyId = texto(metadata.propertyId);
  const link = texto(notificacion.link);
  if (conversationId) data.conversationId = conversationId;
  if (propertyId) data.propertyId = propertyId;
  if (link) data.link = link;

  return { title, body, data };
}

export function mensajesPush(notificacion: NotificationRow, tokens: string[]): ExpoPushMessage[] {
  const { title, body, data } = contenidoPush(notificacion);
  // Un mismo dispositivo puede estar registrado dos veces; se envía una.
  return [...new Set(tokens)]
    .filter((token) => /^Expo(nent)?PushToken\[.+\]$/.test(token))
    .map((to) => ({ to, title, body, data, sound: 'default', channelId: 'default', priority: 'high' }));
}

export function enLotes<T>(elementos: T[], tamano = EXPO_PUSH_BATCH): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < elementos.length; i += tamano) lotes.push(elementos.slice(i, i + tamano));
  return lotes;
}

/**
 * Tokens que Expo declara muertos. Los tickets llegan en el mismo orden que
 * los mensajes enviados.
 */
export function tokensARevocar(mensajes: ExpoPushMessage[], tickets: ExpoPushTicket[]) {
  return mensajes
    .filter((_, i) => {
      const ticket = tickets[i];
      return ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered';
    })
    .map((mensaje) => mensaje.to);
}
