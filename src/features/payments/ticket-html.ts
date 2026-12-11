import { brand, colors } from '@/constants/brand';
import { TICKET_LOGO_DATA_URI } from '@/features/payments/ticket-logo';

/**
 * Composición común de los tickets de pago (alquiler y suscripción de
 * propietario), igual que ticketPdfKit de la web. Genera HTML A4 que
 * expo-print convierte en PDF. Sin React Native, para poder probarlo.
 */

export type TicketCardText = { label: string; title: string; detail: string };

export type TicketHtmlSpec = {
  locale: string;
  currency: string;
  notAvailable: string;
  documentTitle: string;
  subtitle: string;
  ticketNumberLabel: string;
  ticketNumber: string;
  issuedAtLabel: string;
  issuedAt: string;
  amountPaidLabel: string;
  total: number;
  paidLabel: string;
  paidViaText: string;
  paidAt: string;
  parties: [TicketCardText, TicketCardText];
  wideCard?: TicketCardText;
  detailsTitle: string;
  /** Texto plano: se escapa al componer. Las fechas van ya formateadas. */
  details: [string, string][];
  breakdownTitle: string;
  conceptLabel: string;
  amountLabel: string;
  lines: { label: string; amount: number }[];
  totalLabel: string;
  verificationLabel: string;
  verificationCode: string;
  verificationNote: string;
  footerNote: string;
};

export function escapeHtml(value: string | number | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Fecha larga con hora, o el texto de «no disponible». Sin escapar. */
export function formatTicketDate(iso: string, locale: string, notAvailable: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime())
    ? notAvailable
    : new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(parsed);
}

// `always`: es-ES no agrupa los miles de 4 cifras y la tabla mezclaría 5000 con 90.000.
const MONEY_FORMAT = { maximumFractionDigits: 2, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions;

export function renderTicketHtml(spec: TicketHtmlSpec): string {
  const { locale } = spec;
  const money = (value: number) => `${escapeHtml(Number(value || 0).toLocaleString(locale, MONEY_FORMAT))} ${escapeHtml(spec.currency)}`;
  const date = (iso: string) => escapeHtml(formatTicketDate(iso, locale, spec.notAvailable));
  const orDash = (value: string) => escapeHtml(value.trim() ? value : spec.notAvailable);
  const cardHtml = (content: TicketCardText, className: string) =>
    `<div class="${className}"><div class="caps section">${escapeHtml(content.label)}</div><div class="name">${orDash(content.title)}</div><div class="muted">${orDash(content.detail)}</div></div>`;
  const c = {
    brand: brand.logo.deep,
    brandDark: brand.blue[800],
    brandSoft: brand.blue[100],
    accent: brand.logo.sky,
    text: brand.logo.graphite,
    muted: brand.neutral[500],
    border: brand.neutral[200],
    surface: brand.neutral[50],
    success: colors.success,
  };

  return `<!doctype html>
<html lang="${escapeHtml(locale.slice(0, 2))}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(spec.documentTitle)} ${escapeHtml(spec.ticketNumber)}</title>
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: ${c.text}; background: #fff; }
.page { min-height: 297mm; display: flex; flex-direction: column; }
header { background: ${c.brand}; color: #fff; padding: 12mm 18mm 7mm; border-bottom: 1.4mm solid ${c.accent}; }
.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8mm; }
.mark { display: flex; align-items: center; gap: 4mm; }
.logo { width: 13mm; height: 13mm; border-radius: 3mm; background: #fff; display: flex; align-items: center; justify-content: center; }
.logo img { width: 10.6mm; height: 10.6mm; display: block; }
.brand-name { font-size: 22px; font-weight: 700; }
.soft { color: ${c.brandSoft}; font-size: 11px; }
.ticket { text-align: right; }
.ticket strong { display: block; font-size: 14px; margin: 1.5mm 0; color: #fff; }
.caps { text-transform: uppercase; letter-spacing: 0.08em; font-size: 9.5px; }
h1 { margin: 7mm 0 0; font-size: 28px; }
main { padding: 8mm 18mm 0; flex: 1; }
.card { border: 0.3mm solid ${c.border}; border-radius: 2.5mm; padding: 5mm; }
.hero { background: ${c.surface}; display: flex; justify-content: space-between; align-items: center; }
.label { color: ${c.muted}; font-weight: 700; }
.total { font-size: 32px; font-weight: 700; margin-top: 2mm; }
.right { text-align: right; color: ${c.muted}; font-size: 11px; line-height: 1.6; }
.pill { display: inline-block; background: ${c.success}22; color: ${c.success}; font-weight: 700; border-radius: 99px; padding: 1.6mm 4mm; margin-bottom: 2mm; }
.grid { display: flex; gap: 6mm; margin-top: 6mm; }
.grid .card { flex: 1; }
.section { color: ${c.brand}; font-weight: 700; }
.name { font-size: 14px; font-weight: 700; margin: 2mm 0 1mm; }
.muted { color: ${c.muted}; font-size: 11px; }
.block { margin-top: 6mm; }
table { width: 100%; border-collapse: collapse; margin-top: 2.5mm; font-size: 11.5px; }
td, th { padding: 1.8mm 4mm; }
td:last-child, th:last-child { text-align: right; }
.details tr:nth-child(odd) { background: ${c.surface}; }
.details td:first-child { color: ${c.muted}; }
.details td:last-child { font-weight: 700; }
.breakdown th { background: ${c.brandSoft}; color: ${c.brandDark}; text-align: left; }
.breakdown td { border-bottom: 0.2mm solid ${c.border}; }
.sum { margin-top: 1.5mm; background: ${c.brand}; color: #fff; border-radius: 1.5mm; display: flex; justify-content: space-between; padding: 3mm 4mm; font-weight: 700; font-size: 13px; }
.verify { margin-top: 7mm; background: ${c.surface}; display: flex; justify-content: space-between; align-items: center; gap: 6mm; }
.code { overflow-wrap: anywhere; color: ${c.brand}; font-size: 15px; font-weight: 700; letter-spacing: 0.12em; margin-top: 1mm; }
.verify .muted { max-width: 95mm; text-align: right; }
footer { margin: 8mm 18mm; padding-top: 3mm; border-top: 0.3mm solid ${c.border}; display: flex; justify-content: space-between; font-size: 9.5px; color: ${c.muted}; }
footer strong { color: ${c.brand}; }
</style></head>
<body><div class="page">
<header>
  <div class="head">
    <div class="mark"><div class="logo"><img src="${TICKET_LOGO_DATA_URI}" alt="CasasEG"></div><div><div class="brand-name">CasasEG</div><div class="soft">${escapeHtml(spec.subtitle)}</div></div></div>
    <div class="ticket soft"><span class="caps">${escapeHtml(spec.ticketNumberLabel)}</span><strong>${escapeHtml(spec.ticketNumber)}</strong>${escapeHtml(spec.issuedAtLabel)}: ${date(spec.issuedAt)}</div>
  </div>
  <h1>${escapeHtml(spec.documentTitle)}</h1>
</header>
<main>
  <div class="card hero">
    <div><div class="caps label">${escapeHtml(spec.amountPaidLabel)}</div><div class="total">${money(spec.total)}</div></div>
    <div class="right"><span class="pill caps">&#10003; ${escapeHtml(spec.paidLabel)}</span><br>${escapeHtml(spec.paidViaText)}<br>${date(spec.paidAt)}</div>
  </div>
  <div class="grid">
    ${spec.parties.map((party) => cardHtml(party, 'card')).join('\n    ')}
  </div>
  ${spec.wideCard ? cardHtml(spec.wideCard, 'card block') : ''}
  <div class="block"><div class="caps section">${escapeHtml(spec.detailsTitle)}</div>
    <table class="details">${spec.details.map(([key, value]) => `<tr><td>${escapeHtml(key)}</td><td>${orDash(value)}</td></tr>`).join('')}</table>
  </div>
  <div class="block"><div class="caps section">${escapeHtml(spec.breakdownTitle)}</div>
    <table class="breakdown"><tr><th>${escapeHtml(spec.conceptLabel)}</th><th>${escapeHtml(spec.amountLabel)}</th></tr>${spec.lines.map((line) => `<tr><td>${escapeHtml(line.label)}</td><td>${money(line.amount)}</td></tr>`).join('')}</table>
    <div class="sum"><span class="caps">${escapeHtml(spec.totalLabel)}</span><span>${money(spec.total)}</span></div>
  </div>
  <div class="card verify"><div><div class="caps label">${escapeHtml(spec.verificationLabel)}</div><div class="code">${escapeHtml(spec.verificationCode)}</div></div><div class="muted">${escapeHtml(spec.verificationNote)}</div></div>
</main>
<footer><span>${escapeHtml(spec.footerNote)}</span><strong>casaseg.com</strong></footer>
</div></body></html>`;
}
