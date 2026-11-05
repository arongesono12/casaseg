import type { PriceType } from '@/types';

/**
 * Valoración automática (AVM) de una vivienda por el método comparativo:
 * elige «testigos» parecidos entre los anuncios activos de CasasEG, los pondera
 * por cercanía, tamaño, distribución y antigüedad del anuncio, y lo combina con
 * una regresión ridge del precio por m² cuando hay muestra suficiente.
 * Sin dependencias de React ni de Supabase. Copia exacta de la web
 * (CasasEG-V1.5/src/utils/propertyValuation.ts): cualquier cambio, en las dos.
 */

export type ValuationCondition = 'new' | 'renovated' | 'good' | 'needs_renovation';
export type ValuationOrientation = 'exterior' | 'interior';
export type ValuationExtra = 'elevator' | 'garage' | 'terrace' | 'storage';
export type ValuationConfidence = 'high' | 'medium' | 'low';
export type ValuationMethod = 'comparables' | 'comparables_regression';
export type ValuationAdjustmentKey = ValuationExtra | ValuationCondition | ValuationOrientation | 'age';
export type ValuationInputError =
  | 'builtArea'
  | 'usableArea'
  | 'bedrooms'
  | 'bathrooms'
  | 'yearBuilt';

export interface ValuationPoint {
  lat: number;
  lng: number;
}

export interface ValuationInput {
  priceType: PriceType;
  location: string;
  city?: string;
  coordinates?: ValuationPoint;
  builtArea: number;
  usableArea?: number;
  bedrooms: number;
  bathrooms: number;
  yearBuilt?: number;
  extras: readonly ValuationExtra[];
  orientation: ValuationOrientation;
  condition: ValuationCondition;
}

export interface ValuationComparableSource {
  id: string;
  title: string;
  location: string;
  city?: string;
  coordinates?: ValuationPoint;
  priceType: PriceType;
  price: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  createdAt?: string;
}

export interface ValuationComparable extends ValuationComparableSource {
  pricePerSqm: number;
  distanceKm: number | null;
  /** 0-100: parecido por zona, tamaño y distribución. */
  similarity: number;
  weight: number;
}

export interface ValuationAdjustment {
  key: ValuationAdjustmentKey;
  factor: number;
}

export interface ValuationTrendPoint {
  month: string;
  medianPricePerSqm: number;
  count: number;
}

export interface ValuationMarketStats {
  sampleSize: number;
  medianPricePerSqm: number;
  minPricePerSqm: number;
  maxPricePerSqm: number;
}

export interface ValuationResult {
  priceType: PriceType;
  currency: 'XAF';
  min: number;
  probable: number;
  max: number;
  pricePerSqm: number;
  comparablePricePerSqm: number;
  regressionPricePerSqm: number | null;
  method: ValuationMethod;
  confidence: ValuationConfidence;
  adjustments: ValuationAdjustment[];
  comparables: ValuationComparable[];
  market: ValuationMarketStats;
  trend: ValuationTrendPoint[];
  generatedAt: string;
}

export const VALUATION_EXTRAS: readonly ValuationExtra[] = ['elevator', 'garage', 'terrace', 'storage'];
export const VALUATION_CONDITIONS: readonly ValuationCondition[] = ['new', 'renovated', 'good', 'needs_renovation'];
export const VALUATION_ORIENTATIONS: readonly ValuationOrientation[] = ['exterior', 'interior'];

/** Ajuste sobre el precio por m² de los testigos, que no traen estos datos. */
export const VALUATION_COEFFICIENTS: Readonly<Record<Exclude<ValuationAdjustmentKey, 'age'>, number>> = {
  elevator: 0.03,
  garage: 0.05,
  terrace: 0.04,
  storage: 0.02,
  exterior: 0.02,
  interior: -0.03,
  new: 0.08,
  renovated: 0.05,
  good: 0,
  needs_renovation: -0.12,
};

const MAX_COMPARABLES = 8;
const DISTANCE_SCALE_KM = 2;
const SIZE_SENSITIVITY = 1.5;
const RECENCY_SCALE_MONTHS = 12;
const REGRESSION_MIN_SAMPLE = 6;
const REGRESSION_BLEND = 0.3;
const REGRESSION_MAX_DEVIATION = 2;
const RIDGE_LAMBDA = 1;
const MIN_SPREAD = 0.08;
const MAX_SPREAD = 0.35;
const SMALL_SAMPLE_SPREAD = 0.1;
const ROUND_TO = 1000;
const TREND_MONTHS = 12;
const ZONE_SIMILARITY = 40;
const MIN_ZONE_SAMPLE = 3;
const EARTH_RADIUS_KM = 6371;
const MS_PER_MONTH = 30.44 * 24 * 60 * 60 * 1000;

const LIMITS = {
  area: { min: 10, max: 10000 },
  rooms: { min: 0, max: 30 },
  year: { min: 1900 },
} as const;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const validateValuationInput = (
  input: ValuationInput,
  now: Date = new Date(),
): ValuationInputError[] => {
  const errors: ValuationInputError[] = [];
  const { area, rooms, year } = LIMITS;
  const inRange = (value: number, min: number, max: number) => isFiniteNumber(value) && value >= min && value <= max;

  if (!inRange(input.builtArea, area.min, area.max)) errors.push('builtArea');
  if (
    input.usableArea !== undefined &&
    (!inRange(input.usableArea, area.min, area.max) || input.usableArea > input.builtArea)
  ) {
    errors.push('usableArea');
  }
  if (!inRange(input.bedrooms, rooms.min, rooms.max) || !Number.isInteger(input.bedrooms)) errors.push('bedrooms');
  if (!inRange(input.bathrooms, rooms.min, rooms.max) || !Number.isInteger(input.bathrooms)) errors.push('bathrooms');
  if (input.yearBuilt !== undefined && !inRange(input.yearBuilt, year.min, now.getFullYear())) {
    errors.push('yearBuilt');
  }
  return errors;
};

export const distanceKm = (a: ValuationPoint, b: ValuationPoint): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
};

const normalizeText = (value?: string) =>
  (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const tokens = (value: string) =>
  new Set(normalizeText(value).split(/[^a-z0-9]+/).filter((token) => token.length > 2));

/** 0-1: misma zona. Con coordenadas manda la distancia; si no, el texto. */
const locationAffinity = (
  input: ValuationInput,
  item: ValuationComparableSource,
): { affinity: number; km: number | null } => {
  if (input.coordinates && item.coordinates) {
    const km = distanceKm(input.coordinates, item.coordinates);
    return { affinity: 1 / (1 + km / DISTANCE_SCALE_KM), km };
  }
  const subject = tokens(`${input.location} ${input.city ?? ''}`);
  const other = tokens(`${item.location} ${item.city ?? ''}`);
  const shared = [...subject].filter((token) => other.has(token)).length;
  const union = new Set([...subject, ...other]).size || 1;
  const sameCity = Boolean(input.city) && normalizeText(input.city) === normalizeText(item.city);
  if (shared === 0) return { affinity: sameCity ? 0.6 : 0.25, km: null };
  return { affinity: Math.max(sameCity ? 0.6 : 0, 0.4 + 0.6 * (shared / union)), km: null };
};

const recencyWeight = (createdAt: string | undefined, now: Date) => {
  const time = createdAt ? Date.parse(createdAt) : Number.NaN;
  if (Number.isNaN(time)) return 0.5;
  const months = Math.max(0, (now.getTime() - time) / MS_PER_MONTH);
  return 1 / (1 + months / RECENCY_SCALE_MONTHS);
};

const weightedQuantile = (values: number[], weights: number[], q: number): number => {
  const pairs = values
    .map((value, index) => ({ value, weight: weights[index] }))
    .sort((a, b) => a.value - b.value);
  const total = pairs.reduce((sum, pair) => sum + pair.weight, 0);
  let cumulative = 0;
  for (const pair of pairs) {
    cumulative += pair.weight;
    if (cumulative >= total * q) return pair.value;
  }
  return pairs[pairs.length - 1]?.value ?? 0;
};

const median = (values: number[]) => weightedQuantile(values, values.map(() => 1), 0.5);

const weightedCv = (values: number[], weights: number[]) => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!total) return MAX_SPREAD;
  const mean = values.reduce((sum, value, index) => sum + value * weights[index], 0) / total;
  const variance = values.reduce((sum, value, index) => sum + weights[index] * (value - mean) ** 2, 0) / total;
  return mean > 0 ? Math.sqrt(variance) / mean : MAX_SPREAD;
};

/** Resuelve A·x = b por Gauss-Jordan con pivoteo parcial; null si es singular. */
const solveLinear = (matrix: number[][], vector: number[]): number[] | null => {
  const n = vector.length;
  const rows = matrix.map((row, index) => [...row, vector[index]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    }
    if (Math.abs(rows[pivot][col]) < 1e-9) return null;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = rows[row][col] / rows[col][col];
      rows[row] = rows[row].map((value, k) => value - factor * rows[col][k]);
    }
  }
  return rows.map((row, index) => row[n] / row[index]);
};

const regressionFeatures = (area: number, bedrooms: number, bathrooms: number) => [1, area / 100, bedrooms, bathrooms];

/** Regresión ridge del precio por m² (sin penalizar el término independiente). */
export const predictPricePerSqm = (
  input: Pick<ValuationInput, 'builtArea' | 'bedrooms' | 'bathrooms'>,
  sample: readonly Pick<ValuationComparableSource, 'area' | 'bedrooms' | 'bathrooms' | 'price'>[],
): number | null => {
  if (sample.length < REGRESSION_MIN_SAMPLE) return null;
  const size = 4;
  const rows = sample.map((item) => ({
    x: regressionFeatures(item.area, item.bedrooms, item.bathrooms),
    y: item.price / item.area,
  }));
  const xtx = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) =>
      rows.reduce((sum, row) => sum + row.x[i] * row.x[j], 0) + (i === j && i > 0 ? RIDGE_LAMBDA : 0),
    ),
  );
  const xty = Array.from({ length: size }, (_, i) => rows.reduce((sum, row) => sum + row.x[i] * row.y, 0));
  const beta = solveLinear(xtx, xty);
  if (!beta) return null;
  const x = regressionFeatures(input.builtArea, input.bedrooms, input.bathrooms);
  const prediction = x.reduce((sum, value, index) => sum + value * beta[index], 0);
  return Number.isFinite(prediction) && prediction > 0 ? prediction : null;
};

export const valuationAdjustments = (input: ValuationInput, now: Date = new Date()): ValuationAdjustment[] => {
  const extras: ValuationAdjustment[] = VALUATION_EXTRAS
    .filter((extra) => input.extras.includes(extra))
    .map((extra) => ({ key: extra, factor: VALUATION_COEFFICIENTS[extra] }));
  const condition = VALUATION_COEFFICIENTS[input.condition];
  const age = input.yearBuilt === undefined ? null : now.getFullYear() - input.yearBuilt;
  const ageFactor = age === null ? 0 : age < 5 ? 0.03 : age > 40 ? -0.06 : age > 20 ? -0.03 : 0;

  return [
    ...extras,
    { key: input.orientation, factor: VALUATION_COEFFICIENTS[input.orientation] },
    ...(condition !== 0 ? [{ key: input.condition, factor: condition }] : []),
    ...(ageFactor !== 0 ? [{ key: 'age' as const, factor: ageFactor }] : []),
  ];
};

const buildTrend = (items: ValuationComparable[], now: Date): ValuationTrendPoint[] => {
  const firstMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (TREND_MONTHS - 1), 1);
  const byMonth = items.reduce((months, item) => {
    const time = item.createdAt ? Date.parse(item.createdAt) : Number.NaN;
    if (Number.isNaN(time) || time < firstMonth) return months;
    const month = new Date(time).toISOString().slice(0, 7);
    return new Map(months).set(month, [...(months.get(month) ?? []), item.pricePerSqm]);
  }, new Map<string, number[]>());
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => ({ month, medianPricePerSqm: Math.round(median(values)), count: values.length }));
};

const roundMoney = (value: number) => Math.max(ROUND_TO, Math.round(value / ROUND_TO) * ROUND_TO);

const scoreComparables = (
  input: ValuationInput,
  pool: readonly ValuationComparableSource[],
  options: { excludeId?: string; now: Date },
): ValuationComparable[] =>
  pool
    .filter((item) => item.id !== options.excludeId && item.priceType === input.priceType)
    .filter((item) => isFiniteNumber(item.price) && item.price > 0 && isFiniteNumber(item.area) && item.area > 0)
    .map((item) => {
      const { affinity, km } = locationAffinity(input, item);
      const size = Math.exp(-Math.abs(Math.log(item.area / input.builtArea)) * SIZE_SENSITIVITY);
      const rooms =
        1 / (1 + Math.abs(item.bedrooms - input.bedrooms) * 0.5 + Math.abs(item.bathrooms - input.bathrooms) * 0.3);
      const similarity = affinity * size * rooms;
      return {
        ...item,
        pricePerSqm: item.price / item.area,
        distanceKm: km === null ? null : Math.round(km * 10) / 10,
        similarity: Math.round(similarity * 100),
        weight: similarity * recencyWeight(item.createdAt, options.now),
      };
    })
    .sort((a, b) => b.weight - a.weight);

const marketStats = (sample: ValuationComparable[]): ValuationMarketStats => {
  const values = sample.map((item) => item.pricePerSqm);
  return {
    sampleSize: sample.length,
    medianPricePerSqm: Math.round(median(values)),
    minPricePerSqm: Math.round(Math.min(...values)),
    maxPricePerSqm: Math.round(Math.max(...values)),
  };
};

/**
 * Estima el valor (renta o venta, según `priceType`) a partir de `pool`.
 * Devuelve null si no hay ningún testigo del mismo tipo de precio.
 */
export const estimatePropertyValue = (
  input: ValuationInput,
  pool: readonly ValuationComparableSource[],
  options: { excludeId?: string; now?: Date } = {},
): ValuationResult | null => {
  const now = options.now ?? new Date();
  const scored = scoreComparables(input, pool, { excludeId: options.excludeId, now });
  if (scored.length === 0) return null;

  const comparables = scored.slice(0, MAX_COMPARABLES);
  const values = comparables.map((item) => item.pricePerSqm);
  const weights = comparables.map((item) => item.weight || Number.EPSILON);
  const comparablePricePerSqm = weightedQuantile(values, weights, 0.5);

  const regression = predictPricePerSqm(input, scored);
  const regressionUsable =
    regression !== null &&
    regression <= comparablePricePerSqm * REGRESSION_MAX_DEVIATION &&
    regression >= comparablePricePerSqm / REGRESSION_MAX_DEVIATION;
  const basePricePerSqm = regressionUsable
    ? comparablePricePerSqm * (1 - REGRESSION_BLEND) + regression * REGRESSION_BLEND
    : comparablePricePerSqm;

  const adjustments = valuationAdjustments(input, now);
  const pricePerSqm = adjustments.reduce((value, adjustment) => value * (1 + adjustment.factor), basePricePerSqm);
  const cv = weightedCv(values, weights);
  const spread = clamp(cv + SMALL_SAMPLE_SPREAD / Math.sqrt(comparables.length), MIN_SPREAD, MAX_SPREAD);
  const probable = roundMoney(pricePerSqm * input.builtArea);

  const zone = scored.filter(
    (item) => item.similarity >= ZONE_SIMILARITY || (item.distanceKm ?? Infinity) <= DISTANCE_SCALE_KM * 2,
  );
  const marketSample = zone.length >= MIN_ZONE_SAMPLE ? zone : scored;

  return {
    priceType: input.priceType,
    currency: 'XAF',
    min: roundMoney(probable * (1 - spread)),
    probable,
    max: roundMoney(probable * (1 + spread)),
    pricePerSqm: Math.round(pricePerSqm),
    comparablePricePerSqm: Math.round(comparablePricePerSqm),
    regressionPricePerSqm: regressionUsable ? Math.round(regression) : null,
    method: regressionUsable ? 'comparables_regression' : 'comparables',
    confidence: comparables.length >= 5 && cv <= 0.2 ? 'high' : comparables.length >= 3 ? 'medium' : 'low',
    adjustments,
    comparables,
    market: marketStats(marketSample),
    trend: buildTrend(marketSample, now),
    generatedAt: now.toISOString(),
  };
};

/** Dónde cae el precio publicado respecto al rango estimado. */
export const compareListedPrice = (
  listedPrice: number,
  result: Pick<ValuationResult, 'min' | 'max'>,
): 'below' | 'within' | 'above' =>
  listedPrice < result.min ? 'below' : listedPrice > result.max ? 'above' : 'within';

export const valuationReportFileName = (title: string, generatedAt: string): string => {
  const slug = normalizeText(title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'vivienda';
  return `valoracion-${slug}-${generatedAt.slice(0, 10)}.pdf`;
};
