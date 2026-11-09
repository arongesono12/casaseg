import { describe, expect, test } from 'bun:test';
import { dominioDeClavePublicable } from '../../scripts/migrate-users-to-clerk.mjs';

describe('destino de la migración de Clerk', () => {
  test('extrae el dominio de la instancia que usa Expo', () => {
    const key = `pk_test_${btoa('casaseg.clerk.accounts.dev$')}`;
    expect(dominioDeClavePublicable(key)).toEqual({ dominio: 'casaseg.clerk.accounts.dev', entorno: 'test' });
  });

  test('rechaza claves inválidas', () => {
    expect(() => dominioDeClavePublicable('pk_test_invalida')).toThrow();
    expect(() => dominioDeClavePublicable('sk_test_secreta')).toThrow();
  });
});
