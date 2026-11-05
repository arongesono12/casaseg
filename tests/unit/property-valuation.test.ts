import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ValuationComparableSource, ValuationInput } from '../../src/features/properties/valuation';

const printed: string[] = [];
mock.module('@/lib/optional-native-modules', () => ({
  loadPrint: async () => ({ printAsync: async ({ html }: { html: string }) => { printed.push(html); } }),
}));
mock.module('@/lib/supabase', () => ({ isSupabaseConfigured: false, supabase: {} }));

const {
  compareListedPrice,
  distanceKm,
  estimatePropertyValue,
  predictPricePerSqm,
  validateValuationInput,
  valuationAdjustments,
  valuationReportFileName,
} = await import('../../src/features/properties/valuation');
const { detectExtras, toValuationInput, valuationFormFromProperty } = await import('../../src/features/properties/valuation-form');
const { formatAdjustments, inputErrorLabel, valuationCopy } = await import('../../src/features/properties/valuation-copy');
const { buildValuationReportHtml, openValuationReport } = await import('../../src/features/properties/valuation-report');
const { mapComparable, parseValuationPoint } = await import('../../src/features/properties/api/valuation.api');

// Misma batería que la web (tests/unit/property-valuation.test.ts): el AVM es
// una copia exacta y debe dar los mismos números en las dos plataformas.

const NOW = new Date('2026-10-30T12:00:00Z');
const MALABO = { lat: 3.7504, lng: 8.7371 };

const subject: ValuationInput = {
  priceType: 'per_month',
  location: 'Caracolas, Malabo',
  city: 'Malabo',
  coordinates: MALABO,
  builtArea: 100,
  bedrooms: 2,
  bathrooms: 1,
  extras: [],
  orientation: 'exterior',
  condition: 'good',
};

const listing = (overrides: Partial<ValuationComparableSource> & { id: string }): ValuationComparableSource => ({
  title: `Piso ${overrides.id}`,
  location: 'Caracolas, Malabo',
  city: 'Malabo',
  coordinates: MALABO,
  priceType: 'per_month',
  price: 200000,
  area: 100,
  bedrooms: 2,
  bathrooms: 1,
  createdAt: '2026-09-01T00:00:00Z',
  ...overrides,
});

const regressionPool = Array.from({ length: 8 }, (_, index) =>
  listing({
    id: `p${index}`,
    area: 60 + index * 20,
    bedrooms: 1 + (index % 3),
    bathrooms: 1 + (index % 2),
    price: (60 + index * 20) * (1900 + index * 30),
    createdAt: `2026-0${(index % 6) + 3}-15T00:00:00Z`,
  }),
);

describe('valoración automática (AVM)', () => {
  test('valida superficies, dormitorios y año', () => {
    expect(validateValuationInput({ ...subject, usableArea: 85, yearBuilt: 2010 }, NOW)).toEqual([]);
    expect(validateValuationInput({ ...subject, builtArea: 5, usableArea: 900, bedrooms: 1.5, yearBuilt: 2030 }, NOW))
      .toEqual(['builtArea', 'usableArea', 'bedrooms', 'yearBuilt']);
  });

  test('sin testigos del mismo tipo de precio no inventa un valor', () => {
    expect(estimatePropertyValue(subject, [listing({ id: 'v', priceType: 'sale' })], { now: NOW })).toBeNull();
  });

  test('con testigos idénticos el valor probable es su precio ajustado', () => {
    const result = estimatePropertyValue(subject, ['a', 'b', 'c'].map((id) => listing({ id })), { now: NOW })!;
    expect([result.probable, result.pricePerSqm, result.confidence, result.method]).toEqual([204000, 2040, 'medium', 'comparables']);
    expect(result.min < result.probable && result.max > result.probable).toBe(true);
  });

  test('excluye la propia vivienda y prioriza los testigos cercanos', () => {
    const pool = [
      listing({ id: 'self', price: 999999 }),
      listing({ id: 'near', price: 210000 }),
      listing({ id: 'far', price: 600000, coordinates: { lat: 1.86, lng: 9.77 }, location: 'Bata', city: 'Bata' }),
    ];
    const result = estimatePropertyValue(subject, pool, { excludeId: 'self', now: NOW })!;
    expect(result.comparables.map((item) => item.id)).not.toContain('self');
    expect(result.comparables[0].id).toBe('near');
  });

  test('ajustes por extras, orientación, estado y antigüedad', () => {
    expect(valuationAdjustments({ ...subject, extras: ['garage', 'elevator'], condition: 'needs_renovation', orientation: 'interior', yearBuilt: 1970 }, NOW))
      .toEqual([
        { key: 'elevator', factor: 0.03 },
        { key: 'garage', factor: 0.05 },
        { key: 'interior', factor: -0.03 },
        { key: 'needs_renovation', factor: -0.12 },
        { key: 'age', factor: -0.06 },
      ]);
  });

  test('con muestra suficiente mezcla la regresión y calcula la evolución', () => {
    const result = estimatePropertyValue(subject, regressionPool, { now: NOW })!;
    expect(result.method).toBe('comparables_regression');
    expect(result.trend.map((point) => point.month)).toEqual(['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08']);
    expect(predictPricePerSqm(subject, [listing({ id: 'a' })])).toBeNull();
  });

  test('utilidades compartidas con la web', () => {
    expect([150000, 200000, 260000].map((price) => compareListedPrice(price, { min: 180000, max: 230000 }))).toEqual(['below', 'within', 'above']);
    expect(Math.round(distanceKm(MALABO, { lat: 1.8636, lng: 9.7675 }) / 10)).toBe(24);
    expect(valuationReportFileName('Ático en Caracolas', '2026-10-30T12:00:00Z')).toBe('valoracion-atico-en-caracolas-2026-10-30.pdf');
  });

  // Solo donde la web está junto a la app (desarrollo local); en CI no hay copia que comparar.
  test('es una copia exacta del AVM de la web', () => {
    const body = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n').split('export type ValuationCondition')[1];
    let web: string | undefined;
    try {
      web = body(join(import.meta.dir, '../../../CasasEG-V1.5/src/utils/propertyValuation.ts'));
    } catch {
      return;
    }
    expect(body(join(import.meta.dir, '../../src/features/properties/valuation.ts'))).toBe(web);
  });
});

describe('formulario de valoración', () => {
  test('se precarga desde el anuncio y detecta extras en las comodidades', () => {
    const form = valuationFormFromProperty({ area: 120, bedrooms: 3, bathrooms: 2, amenities: ['Garaje privado', 'Balcón amplio', 'Ascensor'] });
    expect(form).toEqual({ builtArea: '120', usableArea: '', bedrooms: '3', bathrooms: '2', yearBuilt: '', extras: ['elevator', 'garage', 'terrace'], orientation: 'exterior', condition: 'good' });
    expect(detectExtras(['Wifi'])).toEqual([]);
  });

  test('convierte las coordenadas de la app y deja vacíos como «sin dato»', () => {
    const form = { ...valuationFormFromProperty({ area: 90, bedrooms: 2, bathrooms: 1, amenities: [] }), usableArea: '75,5' };
    const input = toValuationInput(form, { priceType: 'per_month', location: 'Ela Nguema', city: 'Malabo', coordinates: { latitude: 3.75, longitude: 8.78 } });
    expect([input.builtArea, input.usableArea, input.yearBuilt, input.coordinates]).toEqual([90, 75.5, undefined, { lat: 3.75, lng: 8.78 }]);
    expect(toValuationInput(form, { priceType: 'sale', location: 'Bata', city: 'Bata' }).coordinates).toBeUndefined();
    expect(inputErrorLabel(valuationCopy.es, 'usableArea')).toBe('La superficie útil no puede superar la construida.');
  });
});

describe('testigos desde Supabase', () => {
  test('acepta coordenadas { lat, lng } y { latitude, longitude } y descarta las inválidas', () => {
    expect(parseValuationPoint({ lat: 3.75, lng: 8.78 })).toEqual({ lat: 3.75, lng: 8.78 });
    expect(parseValuationPoint({ latitude: '3.75', longitude: '8.78' })).toEqual({ lat: 3.75, lng: 8.78 });
    expect([parseValuationPoint(null), parseValuationPoint([1, 2]), parseValuationPoint({ lat: 120, lng: 8 })]).toEqual([undefined, undefined, undefined]);
  });

  test('mapea la fila con números en texto', () => {
    expect(mapComparable({
      id: 'p1', title: null, location: 'Caracolas', city: null, coordinates: null, price: '250000', price_type: 'per_month',
      area: '100', bedrooms: 2, bathrooms: null, created_at: '2026-09-01T00:00:00Z',
    })).toEqual({
      id: 'p1', title: '', location: 'Caracolas', city: undefined, coordinates: undefined, priceType: 'per_month',
      price: 250000, area: 100, bedrooms: 2, bathrooms: 0, createdAt: '2026-09-01T00:00:00Z',
    });
  });
});

describe('informe PDF', () => {
  const input: ValuationInput = { ...subject, extras: ['garage'], yearBuilt: 2015 };
  const result = estimatePropertyValue(input, regressionPool, { now: NOW })!;
  const options = { locale: 'es-ES', propertyTitle: 'Piso <Caracolas>', listedPrice: 210000, priceSuffix: 'al mes' };

  test('incluye rango, gráficos, comparables, ajustes y aviso legal', () => {
    const html = buildValuationReportHtml(input, result, valuationCopy.es, options);
    expect(html).toContain('Piso &lt;Caracolas&gt;');
    expect(html).not.toContain('<Caracolas>');
    expect(html).toContain('Probable');
    expect(html.match(/<svg /g)?.length).toBe(2);
    expect(html).toContain('Piso p0');
    expect(html).toContain('Garaje +5%');
    expect(html).toContain('class="listed"');
    expect(html).toContain(valuationCopy.es.disclaimer);
    expect(html).toContain('casaseg.com');
  });

  test('sin precio publicado no dibuja el marcador', () => {
    const html = buildValuationReportHtml(input, result, valuationCopy.en, { ...options, listedPrice: 0 });
    expect(html).not.toContain('class="listed"');
    expect(html).toContain('Valuation report');
  });

  test('se abre en el diálogo de impresión del sistema', async () => {
    printed.length = 0;
    await openValuationReport(input, result, valuationCopy.fr, options);
    expect(printed.length).toBe(1);
    expect(printed[0]).toContain('Rapport d’estimation');
  });

  test('describe los ajustes con su signo', () => {
    expect(formatAdjustments([{ key: 'garage', factor: 0.05 }, { key: 'needs_renovation', factor: -0.12 }, { key: 'age', factor: -0.03 }], valuationCopy.es))
      .toBe('Garaje +5%  ·  A reformar -12%  ·  Antigüedad -3%');
    expect(formatAdjustments([], valuationCopy.es)).toBe('Sin ajustes');
  });
});
