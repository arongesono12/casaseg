import { describe, expect, test } from 'bun:test';

import { isDisconnected, startupRetryDelay } from '../../src/features/auth/startup-recovery';

describe('arranque sin conexión', () => {
  test('espacia los reintentos para no cortar una red lenta', () => {
    expect([0, 1, 2, 3, 10].map(startupRetryDelay)).toEqual([12_000, 24_000, 48_000, 60_000, 60_000]);
  });

  test('solo avisa de «sin conexión» cuando es seguro', () => {
    expect(isDisconnected({ isConnected: false })).toBe(true);
    expect(isDisconnected({ isConnected: true })).toBe(false);
    expect(isDisconnected({})).toBe(false);
  });
});
