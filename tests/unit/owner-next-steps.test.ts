import { describe, expect, test } from 'bun:test';

import { daysUntil, ownerNextSteps } from '../../src/features/owner/owner-next-steps';

const base = { totalProperties: 3, suspendedProperties: 0, contacts: 2, subscriptionStatus: 'active', daysRemaining: 30 };

describe('próximos pasos del propietario', () => {
  test('sin nada pendiente no sugiere nada', () => {
    expect(ownerNextSteps(base)).toEqual([]);
  });

  test('sin viviendas pide publicar la primera, no completar anuncios', () => {
    expect(ownerNextSteps({ ...base, totalProperties: 0, contacts: 0 }).map((step) => step.kind)).toEqual(['publishFirst']);
  });

  test('avisa de las viviendas suspendidas con su número', () => {
    expect(ownerNextSteps({ ...base, suspendedProperties: 2 })).toEqual([{ kind: 'reviewSuspended', count: 2 }]);
  });

  test('con viviendas y sin contactos sugiere completar los anuncios', () => {
    expect(ownerNextSteps({ ...base, contacts: 0 }).map((step) => step.kind)).toEqual(['completeListings']);
  });

  test('avisa de un plan activo que vence en siete días o menos', () => {
    expect(ownerNextSteps({ ...base, daysRemaining: 7 })).toEqual([{ kind: 'planExpiring', days: 7 }]);
    expect(ownerNextSteps({ ...base, daysRemaining: 8 })).toEqual([]);
    expect(ownerNextSteps({ ...base, daysRemaining: 3, subscriptionStatus: 'expired' })).toEqual([]);
  });

  test('sin fecha de fin no inventa un vencimiento', () => {
    expect(ownerNextSteps({ ...base, daysRemaining: null })).toEqual([]);
  });
});

describe('días hasta el vencimiento', () => {
  const now = new Date('2026-11-05T12:00:00Z');

  test('redondea hacia arriba y no baja de cero', () => {
    expect(daysUntil('2026-11-06T13:00:00Z', now)).toBe(2);
    expect(daysUntil('2026-11-01T00:00:00Z', now)).toBe(0);
  });

  test('sin fecha válida devuelve null', () => {
    expect(daysUntil(null, now)).toBeNull();
    expect(daysUntil('no-es-fecha', now)).toBeNull();
  });
});
