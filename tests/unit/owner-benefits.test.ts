import { describe, expect, test } from 'bun:test';

import {
  benefitRequestTypes,
  canFeatureProperty,
  isValidBenefitRequest,
  mapOwnerPlanCapabilities,
  showsFeaturedAction,
  type OwnerPlanCapabilities,
} from '../../src/features/owner/owner-benefits';

function capabilities(overrides: Partial<OwnerPlanCapabilities> = {}): OwnerPlanCapabilities {
  return {
    planType: 'advanced',
    planName: 'Avanzado',
    subscriptionStatus: 'active',
    maxProperties: 16,
    searchPriority: 1,
    featuredQuota: 4,
    featuredUsed: 1,
    supportLevel: 'priority',
    apiAccess: false,
    marketingIncluded: false,
    ...overrides,
  };
}

describe('capacidades del plan', () => {
  test('normaliza la respuesta del RPC y tolera campos ausentes', () => {
    const mapped = mapOwnerPlanCapabilities({ planType: 'premium', planName: 'Premium', featuredQuota: '10', featuredUsed: 2, supportLevel: 'vip', apiAccess: true });
    expect(mapped?.planType).toBe('premium');
    expect(mapped?.featuredQuota).toBe(10);
    expect(mapped?.featuredUsed).toBe(2);
    expect(mapped?.supportLevel).toBe('vip');
    expect(mapped?.apiAccess).toBe(true);
    expect(mapped?.marketingIncluded).toBe(false);

    const empty = mapOwnerPlanCapabilities({});
    expect(empty?.featuredQuota).toBe(0);
    expect(empty?.supportLevel).toBe('email');
    expect(empty?.searchPriority).toBe(0);
  });

  test('sin datos del servidor no hay capacidades', () => {
    expect(mapOwnerPlanCapabilities(null)).toBeNull();
    expect(mapOwnerPlanCapabilities('no-es-un-objeto')).toBeNull();
  });
});

describe('destacar viviendas', () => {
  test('permite destacar mientras quede cupo', () => {
    expect(canFeatureProperty(capabilities({ featuredUsed: 3 }), false)).toBe(true);
    expect(canFeatureProperty(capabilities({ featuredUsed: 4 }), false)).toBe(false);
  });

  test('una vivienda destacada siempre se puede quitar, aunque ya no quede cupo', () => {
    expect(canFeatureProperty(capabilities({ featuredUsed: 4 }), true)).toBe(true);
    expect(canFeatureProperty(capabilities({ featuredQuota: 0, featuredUsed: 1 }), true)).toBe(true);
    expect(canFeatureProperty(null, true)).toBe(true);
  });

  test('sin capacidades conocidas no se ofrece destacar', () => {
    expect(canFeatureProperty(null, false)).toBe(false);
  });

  test('un plan sin destacados oculta la acción salvo que la vivienda ya lo esté', () => {
    expect(showsFeaturedAction(capabilities({ featuredQuota: 0 }), false)).toBe(false);
    expect(showsFeaturedAction(capabilities({ featuredQuota: 0 }), true)).toBe(true);
    expect(showsFeaturedAction(capabilities(), false)).toBe(true);
    expect(showsFeaturedAction(null, false)).toBe(false);
  });
});

describe('solicitudes del plan', () => {
  test('soporte siempre; API y campañas solo si el plan las incluye', () => {
    expect(benefitRequestTypes(capabilities())).toEqual(['support']);
    expect(benefitRequestTypes(capabilities({ apiAccess: true, marketingIncluded: true }))).toEqual(['support', 'api_access', 'marketing']);
    expect(benefitRequestTypes(null)).toEqual([]);
  });

  test('exige asunto y descripción con los mínimos de la web', () => {
    expect(isValidBenefitRequest('  ab ', 'Descripción suficiente')).toBe(false);
    expect(isValidBenefitRequest('Asunto', '  corta   ')).toBe(false);
    expect(isValidBenefitRequest('Asunto', 'Descripción suficiente')).toBe(true);
  });
});
