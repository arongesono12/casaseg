import { brand, colors } from '@/constants/brand';
import { exportPdf, pdfFileName, type PdfAction } from '@/lib/pdf-export';
import type { ValuationInput, ValuationResult } from '@/features/properties/valuation';
import { compareListedPrice } from '@/features/properties/valuation';
import {
  confidenceLabel,
  formatAdjustments,
  methodLabel,
  optionLabel,
  type ValuationCopy,
} from '@/features/properties/valuation-copy';

/**
 * Informe de valoración: mismo contenido que el PDF de la web
 * (src/services/valuationReportPdf.ts). Aquí se genera en HTML con gráficos
 * SVG y expo-print lo convierte en PDF. Sin React Native, para poder probarlo.
 */

export type ValuationReportOptions = {
  locale: string;
  propertyTitle: string;
  listedPrice?: number;
  priceSuffix?: string;
};

const CHART_WIDTH = 500;
const BAR_HEIGHT = 16;
const BAR_GAP = 6;
const LABEL_WIDTH = 150;
const TREND_HEIGHT = 140;
const TREND_PADDING = 24;
const TITLE_MAX = 26;

// `always`: es-ES no agrupa los miles de 4 cifras.
const NUMBER_FORMAT = { maximumFractionDigits: 0, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions;

function escapeHtml(value: string | number | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const truncate = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);

function comparablesChart(result: ValuationResult, format: (value: number) => string): string {
  const items = result.comparables;
  const maxValue = Math.max(result.pricePerSqm, ...items.map((item) => item.pricePerSqm), 1);
  const barArea = CHART_WIDTH - LABEL_WIDTH - 70;
  const height = items.length * (BAR_HEIGHT + BAR_GAP) + BAR_GAP;
  const markerX = LABEL_WIDTH + (result.pricePerSqm / maxValue) * barArea;
  const bars = items.map((item, index) => {
    const y = BAR_GAP + index * (BAR_HEIGHT + BAR_GAP);
    const width = Math.max(2, (item.pricePerSqm / maxValue) * barArea);
    return `<text x="0" y="${y + 12}" font-size="9" fill="${brand.neutral[500]}">${escapeHtml(truncate(item.title, TITLE_MAX))}</text>`
      + `<rect x="${LABEL_WIDTH}" y="${y}" width="${width.toFixed(1)}" height="${BAR_HEIGHT}" rx="3" fill="${brand.blue[300]}"/>`
      + `<text x="${(LABEL_WIDTH + width + 4).toFixed(1)}" y="${y + 12}" font-size="9" fill="${brand.logo.graphite}">${escapeHtml(format(item.pricePerSqm))}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${CHART_WIDTH} ${height}" width="100%" xmlns="http://www.w3.org/2000/svg">${bars}`
    + `<line x1="${markerX.toFixed(1)}" x2="${markerX.toFixed(1)}" y1="0" y2="${height}" stroke="${brand.logo.deep}" stroke-width="1.5" stroke-dasharray="4 3"/></svg>`;
}

function trendChart(result: ValuationResult, copy: ValuationCopy, locale: string, format: (value: number) => string): string {
  const points = result.trend;
  if (points.length < 2) return `<p class="muted">${escapeHtml(copy.noTrend)}</p>`;
  const values = points.map((point) => point.medianPricePerSqm);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const innerWidth = CHART_WIDTH - TREND_PADDING * 2;
  const innerHeight = TREND_HEIGHT - TREND_PADDING * 2;
  const coords = points.map((point, index) => ({
    x: TREND_PADDING + (index / (points.length - 1)) * innerWidth,
    y: TREND_PADDING + innerHeight - ((point.medianPricePerSqm - min) / range) * innerHeight,
    point,
  }));
  const monthLabel = (month: string) => {
    const parsed = new Date(`${month}-01T00:00:00Z`);
    return Number.isNaN(parsed.getTime())
      ? month
      : new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(parsed);
  };
  const path = coords.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const dots = coords.map(({ x, y, point }) =>
    `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${brand.logo.deep}"/>`
    + `<text x="${x.toFixed(1)}" y="${(y - 7).toFixed(1)}" font-size="8" text-anchor="middle" fill="${brand.logo.graphite}">${escapeHtml(format(point.medianPricePerSqm))}</text>`
    + `<text x="${x.toFixed(1)}" y="${TREND_HEIGHT - 6}" font-size="8" text-anchor="middle" fill="${brand.neutral[500]}">${escapeHtml(monthLabel(point.month))}</text>`,
  ).join('');
  return `<svg viewBox="0 0 ${CHART_WIDTH} ${TREND_HEIGHT}" width="100%" xmlns="http://www.w3.org/2000/svg">`
    + `<line x1="${TREND_PADDING}" x2="${CHART_WIDTH - TREND_PADDING}" y1="${TREND_HEIGHT - TREND_PADDING}" y2="${TREND_HEIGHT - TREND_PADDING}" stroke="${brand.neutral[200]}"/>`
    + `<path d="${path}" fill="none" stroke="${brand.logo.mid}" stroke-width="2"/>${dots}</svg>`;
}

/** Posición (0-100) de `value` en una barra que va de min-10% a max+10%. */
function rangePosition(value: number, result: ValuationResult): number {
  const span = result.max - result.min || 1;
  const start = result.min - span * 0.1;
  return Math.min(100, Math.max(0, ((value - start) / (span * 1.2)) * 100));
}

/** Documento A4 listo para expo-print con la misma composición que el PDF de la web. */
export function buildValuationReportHtml(
  input: ValuationInput,
  result: ValuationResult,
  copy: ValuationCopy,
  { locale, propertyTitle, listedPrice, priceSuffix }: ValuationReportOptions,
): string {
  const number = (value: number) => Number(value || 0).toLocaleString(locale, NUMBER_FORMAT);
  const money = (value: number) => `${number(value)} ${result.currency}`;
  const perSqm = (value: number) => `${number(value)} ${result.currency}/m²`;
  const suffix = priceSuffix ? ` <span class="muted">${escapeHtml(priceSuffix)}</span>` : '';
  const generated = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(result.generatedAt));
  const hasListed = typeof listedPrice === 'number' && listedPrice > 0;
  const listedNote = hasListed
    ? { below: copy.listedBelow, within: copy.listedWithin, above: copy.listedAbove }[compareListedPrice(listedPrice, result)]
    : '';
  const facts = [
    `${input.builtArea} m²`,
    input.usableArea ? `${copy.usableArea}: ${input.usableArea} m²` : '',
    `${copy.bedrooms}: ${input.bedrooms}`,
    `${copy.bathrooms}: ${input.bathrooms}`,
    input.yearBuilt ? `${copy.yearBuilt}: ${input.yearBuilt}` : '',
    optionLabel(copy, input.orientation),
    optionLabel(copy, input.condition),
    ...input.extras.map((extra) => optionLabel(copy, extra)),
  ].filter(Boolean).join('  ·  ');
  const metrics: [string, string][] = [
    [copy.pricePerSqm, perSqm(result.pricePerSqm)],
    [copy.confidence, confidenceLabel(copy, result.confidence)],
    [copy.method, methodLabel(copy, result.method)],
    [copy.marketMedian, perSqm(result.market.medianPricePerSqm)],
  ];
  const rows = result.comparables.map((item) => `<tr><td>${escapeHtml(item.title)}<div class="muted">${escapeHtml(item.location)}</div></td>`
    + `<td>${escapeHtml(money(item.price))}</td><td>${item.area} m²</td><td>${item.bedrooms}/${item.bathrooms}</td>`
    + `<td>${escapeHtml(perSqm(item.pricePerSqm))}</td><td>${item.distanceKm === null ? '—' : `${item.distanceKm.toFixed(1)} km`}</td><td>${item.similarity}%</td></tr>`).join('');
  const c = { brand: brand.logo.deep, soft: brand.blue[100], text: brand.logo.graphite, muted: brand.neutral[500], border: brand.neutral[200], surface: brand.neutral[50] };

  return `<!doctype html>
<html lang="${escapeHtml(locale.slice(0, 2))}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(copy.reportTitle)} · ${escapeHtml(propertyTitle)}</title>
<style>
@page { size: A4; margin: 12mm 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: ${c.text}; background: #fff; font-size: 11px; }
header { background: ${c.brand}; color: #fff; padding: 10mm 16mm 7mm; border-bottom: 1.4mm solid ${brand.logo.sky}; }
header .soft { color: ${c.soft}; }
h1 { margin: 4mm 0 0; font-size: 24px; }
main { padding: 6mm 16mm; }
.card { border: 0.3mm solid ${c.border}; border-radius: 2.5mm; padding: 4.5mm; margin-top: 5mm; page-break-inside: avoid; }
.caps { text-transform: uppercase; letter-spacing: 0.08em; font-size: 9px; font-weight: 700; }
.section { color: ${c.brand}; }
.muted { color: ${c.muted}; font-size: 10px; }
.name { font-size: 14px; font-weight: 700; margin: 1.5mm 0; }
.range { display: flex; justify-content: space-between; text-align: center; margin-top: 3mm; }
.range div { flex: 1; }
.range strong { display: block; font-size: 13px; margin-top: 1mm; }
.range .probable strong { font-size: 22px; color: ${c.brand}; }
.bar { position: relative; height: 3mm; border-radius: 2mm; background: ${c.soft}; margin: 5mm 0 2mm; }
.bar .fill { position: absolute; top: 0; bottom: 0; border-radius: 2mm; background: ${brand.logo.mid}; }
.bar .listed { position: absolute; top: -1.5mm; width: 1mm; height: 6mm; background: ${colors.warning}; border-radius: 0.5mm; }
.metrics { display: flex; gap: 3mm; margin-top: 5mm; }
.metrics .card { flex: 1; margin: 0; background: ${c.surface}; }
.metrics strong { display: block; font-size: 12px; margin-top: 1.5mm; }
table { width: 100%; border-collapse: collapse; margin-top: 2.5mm; font-size: 9.5px; }
th { background: ${c.soft}; color: ${brand.blue[800]}; text-align: left; padding: 1.8mm 2mm; }
td { padding: 1.8mm 2mm; border-bottom: 0.2mm solid ${c.border}; vertical-align: top; }
tr { page-break-inside: avoid; }
footer { margin: 6mm 16mm 0; padding-top: 3mm; border-top: 0.3mm solid ${c.border}; display: flex; justify-content: space-between; gap: 6mm; font-size: 9px; color: ${c.muted}; }
footer strong { color: ${c.brand}; }
</style></head>
<body>
<header>
  <div class="caps soft">CasasEG · ${escapeHtml(copy.reportSubtitle)}</div>
  <h1>${escapeHtml(copy.reportTitle)}</h1>
  <div class="soft">${escapeHtml(copy.generatedAt)}: ${escapeHtml(generated)}</div>
</header>
<main>
  <div class="card"><div class="caps section">${escapeHtml(copy.property)}</div><div class="name">${escapeHtml(propertyTitle)}</div>
    <div class="muted">${escapeHtml(input.location)}</div><div class="muted">${escapeHtml(facts)}</div></div>
  <div class="card"><div class="caps section">${escapeHtml(copy.estimatedValue)}</div>
    <div class="range">
      <div><span class="muted">${escapeHtml(copy.rangeMin)}</span><strong>${escapeHtml(money(result.min))}</strong></div>
      <div class="probable"><span class="caps">${escapeHtml(copy.rangeProbable)}</span><strong>${escapeHtml(money(result.probable))}</strong>${suffix}</div>
      <div><span class="muted">${escapeHtml(copy.rangeMax)}</span><strong>${escapeHtml(money(result.max))}</strong></div>
    </div>
    <div class="bar"><div class="fill" style="left:${rangePosition(result.min, result).toFixed(1)}%;right:${(100 - rangePosition(result.max, result)).toFixed(1)}%"></div>${hasListed ? `<div class="listed" style="left:${rangePosition(listedPrice, result).toFixed(1)}%"></div>` : ''}</div>
    ${hasListed ? `<div class="muted">${escapeHtml(copy.listedPrice)}: <strong>${escapeHtml(money(listedPrice))}</strong> — ${escapeHtml(listedNote)}</div>` : ''}
  </div>
  <div class="metrics">${metrics.map(([label, value]) => `<div class="card"><div class="muted">${escapeHtml(label)}</div><strong>${escapeHtml(value)}</strong></div>`).join('')}</div>
  <div class="card"><div class="caps section">${escapeHtml(copy.marketStats)} · ${escapeHtml(copy.pricePerSqm)}</div>
    <div class="muted">${escapeHtml(copy.sampleSize)}: ${result.market.sampleSize} · ${escapeHtml(copy.marketRange)}: ${escapeHtml(perSqm(result.market.minPricePerSqm))} – ${escapeHtml(perSqm(result.market.maxPricePerSqm))}</div>
    ${comparablesChart(result, number)}</div>
  <div class="card"><div class="caps section">${escapeHtml(copy.trend)}</div>${trendChart(result, copy, locale, number)}</div>
  <div class="card"><div class="caps section">${escapeHtml(copy.comparables)}</div>
    <table><tr><th>${escapeHtml(copy.property)}</th><th>${escapeHtml(copy.listedPrice)}</th><th>m²</th><th>${escapeHtml(copy.bedrooms)}/${escapeHtml(copy.bathrooms)}</th><th>${escapeHtml(copy.pricePerSqm)}</th><th>${escapeHtml(copy.distance)}</th><th>${escapeHtml(copy.similarity)}</th></tr>${rows}</table></div>
  <div class="card"><div class="caps section">${escapeHtml(copy.adjustments)}</div><div>${escapeHtml(formatAdjustments(result.adjustments, copy))}</div></div>
</main>
<footer><span>${escapeHtml(copy.disclaimer)}</span><strong>casaseg.com</strong></footer>
</body></html>`;
}

/** Abre el diálogo del sistema con el informe en PDF, como «Descargar informe» de la web. */
export async function openValuationReport(
  input: ValuationInput,
  result: ValuationResult,
  copy: ValuationCopy,
  options: ValuationReportOptions,
  action: PdfAction = 'view',
): Promise<void> {
  await exportPdf(buildValuationReportHtml(input, result, copy, options), action, pdfFileName('informe-valoracion', options.propertyTitle));
}
