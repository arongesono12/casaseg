import { describe, expect, test } from 'bun:test';

import {
  contenidoPush,
  debeEnviarPush,
  enLotes,
  mensajesPush,
  tokensARevocar,
  type NotificationRow,
} from '../../supabase/functions/_shared/push';

const base: NotificationRow = {
  id: 'n-1',
  user_id: 'u-1',
  type: 'message',
  title: 'Nuevo mensaje',
  message: 'Hola, ¿sigue disponible la casa?',
  link: null,
  metadata: { chatId: 'chat-9', propertyId: 'prop-3', actor_name: 'Ana' },
};

describe('debeEnviarPush', () => {
  test('envía sin ajustes o con valores null', () => {
    expect(debeEnviarPush('message', null)).toBe(true);
    expect(debeEnviarPush('message', { push_notifications: null, message_notifications: null })).toBe(true);
  });

  test('respeta push apagado para todo', () => {
    expect(debeEnviarPush('contract', { push_notifications: false, message_notifications: true })).toBe(false);
  });

  test('message_notifications solo afecta a mensajes', () => {
    const ajustes = { push_notifications: true, message_notifications: false };
    expect(debeEnviarPush('message', ajustes)).toBe(false);
    expect(debeEnviarPush('agreement', ajustes)).toBe(true);
  });
});

describe('contenidoPush', () => {
  test('mapea chatId a conversationId para abrir el chat', () => {
    expect(contenidoPush(base).data).toEqual({
      notificationId: 'n-1',
      type: 'message',
      conversationId: 'chat-9',
      propertyId: 'prop-3',
    });
  });

  test('incluye el link web de los avisos de pago', () => {
    const pago = { ...base, type: 'rental_payment_completed', metadata: {}, link: '/profile?tab=payments' };
    expect(contenidoPush(pago).data).toEqual({ notificationId: 'n-1', type: 'rental_payment_completed', link: '/profile?tab=payments' });
  });

  test('recorta textos largos y usa un título por defecto', () => {
    const largo = { ...base, title: '  ', message: 'x'.repeat(400) };
    const { title, body } = contenidoPush(largo);
    expect(title).toBe('CasasEG');
    expect(body.length).toBe(180);
    expect(body.endsWith('…')).toBe(true);
  });
});

describe('mensajesPush', () => {
  test('quita duplicados y tokens que no son de Expo', () => {
    const mensajes = mensajesPush(base, ['ExponentPushToken[a]', 'ExponentPushToken[a]', 'basura', 'ExpoPushToken[b]']);
    expect(mensajes.map((m) => m.to)).toEqual(['ExponentPushToken[a]', 'ExpoPushToken[b]']);
    expect(mensajes[0]?.channelId).toBe('default');
    expect(mensajes[0]?.sound).toBe('default');
    expect(mensajes[0]?.priority).toBe('high');
  });
});

describe('enLotes y tokensARevocar', () => {
  test('parte en lotes de 100', () => {
    expect(enLotes(Array.from({ length: 205 }, (_, i) => i)).map((l) => l.length)).toEqual([100, 100, 5]);
  });

  test('revoca solo DeviceNotRegistered, en el orden de los tickets', () => {
    const mensajes = mensajesPush(base, ['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]']);
    const revocar = tokensARevocar(mensajes, [
      { status: 'ok', id: '1' },
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
      { status: 'error', details: { error: 'MessageRateExceeded' } },
    ]);
    expect(revocar).toEqual(['ExponentPushToken[b]']);
  });
});
