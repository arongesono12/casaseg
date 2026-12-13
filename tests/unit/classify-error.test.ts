import { describe, expect, test } from 'bun:test';

import { classifyError } from '@/features/errors/classify-error';

describe('classifyError', () => {
  test('sin error no cambia el tipo de la pantalla', () => {
    expect(classifyError(null)).toBeNull();
    expect(classifyError(new Error('row not found'))).toBeNull();
  });

  test('sin conexión gana a cualquier otro motivo', () => {
    expect(classifyError({ status: 500 }, { online: false })).toBe('offline');
  });

  test('traduce los códigos HTTP igual que la web', () => {
    expect(classifyError({ status: 429 })).toBe('limit');
    expect(classifyError({ status: 408 })).toBe('timeout');
    expect(classifyError({ status: 504 })).toBe('timeout');
    expect(classifyError({ status: 503 })).toBe('maintenance');
    expect(classifyError({ status: 401 })).toBe('signIn');
    expect(classifyError({ status: 403 })).toBe('access');
    expect(classifyError({ statusCode: '500' })).toBe('server');
  });

  test('lee el estado de las Edge Functions (context.status)', () => {
    expect(classifyError({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: 429 } })).toBe('limit');
  });

  test('reconoce cortes de red, tiempos agotados y versiones nuevas', () => {
    expect(classifyError(new TypeError('Network request failed'))).toBe('network');
    expect(classifyError(new TypeError('Failed to fetch'))).toBe('network');
    expect(classifyError(new Error('The operation timed out'))).toBe('timeout');
    expect(classifyError(new Error('Failed to fetch dynamically imported module: /_expo/x.js'))).toBe('update');
  });
});
