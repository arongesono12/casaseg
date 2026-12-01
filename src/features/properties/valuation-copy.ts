import { defineCopy } from '@/providers/i18n-context';
import type {
  ValuationAdjustment,
  ValuationCondition,
  ValuationConfidence,
  ValuationExtra,
  ValuationInputError,
  ValuationMethod,
  ValuationOrientation,
} from '@/features/properties/valuation';

/** Textos de la valoración automática; los mismos que la web (propertyValuation). */
export const valuationCopy = defineCopy({
  es: {
    open: 'Estimar valor de mercado', openHint: 'Rango de precio calculado con viviendas comparables de la zona.',
    title: 'Valoración automática', subtitle: 'Estimación por comparables (AVM) con los anuncios activos de CasasEG.',
    location: 'Ubicación', builtArea: 'Superficie construida (m²)', usableArea: 'Superficie útil (m²)', bedrooms: 'Dormitorios', bathrooms: 'Baños', yearBuilt: 'Año de construcción', optional: 'opcional',
    extras: 'Extras', orientation: 'Orientación', condition: 'Estado',
    elevator: 'Ascensor', garage: 'Garaje', terrace: 'Terraza', storage: 'Trastero', exterior: 'Exterior', interior: 'Interior',
    new: 'Obra nueva', renovated: 'Reformada', good: 'Buen estado', needs_renovation: 'A reformar', age: 'Antigüedad',
    calculate: 'Calcular valoración', calculating: 'Calculando...', recalculate: 'Cambiar datos',
    errorBuiltArea: 'Indica entre 10 y 10.000 m².', errorUsableArea: 'La superficie útil no puede superar la construida.', errorBedrooms: 'Número entero entre 0 y 30.', errorBathrooms: 'Número entero entre 0 y 30.', errorYearBuilt: 'Año entre 1900 y el actual.',
    loadError: 'No pudimos obtener viviendas comparables. Inténtalo de nuevo.', retry: 'Reintentar', noComparables: 'Todavía no hay viviendas comparables suficientes para estimar un valor.',
    estimatedValue: 'Valor estimado', rangeMin: 'Mínimo', rangeProbable: 'Probable', rangeMax: 'Máximo', pricePerSqm: 'Precio por m²', listedPrice: 'Precio publicado',
    listedBelow: 'El precio publicado está por debajo del rango estimado.', listedWithin: 'El precio publicado está dentro del rango estimado.', listedAbove: 'El precio publicado está por encima del rango estimado.',
    confidence: 'Fiabilidad', high: 'Alta', medium: 'Media', low: 'Baja', method: 'Método', comparablesMethod: 'Comparables ponderados', regressionMethod: 'Comparables + regresión',
    comparables: 'Viviendas comparables (testigos)', similarity: 'Similitud', distance: 'Distancia', marketStats: 'Mercado de la zona', marketMedian: 'Mediana por m²', marketRange: 'Rango por m²', sampleSize: 'Muestra',
    trend: 'Evolución del precio por m²', noTrend: 'Sin datos suficientes para mostrar la evolución.', adjustments: 'Ajustes aplicados', noAdjustments: 'Sin ajustes',
    view: 'Ver informe PDF', download: 'Descargar informe PDF', downloading: 'Generando PDF...', downloadError: 'No se pudo generar el informe.',
    disclaimer: 'Estimación orientativa calculada con anuncios publicados en CasasEG; no sustituye una tasación oficial.',
    reportTitle: 'Informe de valoración', reportSubtitle: 'Valoración automática por comparables', generatedAt: 'Generado', property: 'Vivienda', back: 'Volver', notFound: 'No encontramos esta vivienda.', perMonth: 'al mes', perNight: 'por noche',
  },
  fr: {
    open: 'Estimer la valeur de marché', openHint: 'Fourchette de prix calculée avec des logements comparables du quartier.',
    title: 'Estimation automatique', subtitle: 'Estimation par comparables (AVM) avec les annonces actives de CasasEG.',
    location: 'Emplacement', builtArea: 'Surface construite (m²)', usableArea: 'Surface habitable (m²)', bedrooms: 'Chambres', bathrooms: 'Salles de bain', yearBuilt: 'Année de construction', optional: 'facultatif',
    extras: 'Équipements', orientation: 'Orientation', condition: 'État',
    elevator: 'Ascenseur', garage: 'Garage', terrace: 'Terrasse', storage: 'Débarras', exterior: 'Extérieur', interior: 'Intérieur',
    new: 'Neuf', renovated: 'Rénové', good: 'Bon état', needs_renovation: 'À rénover', age: 'Ancienneté',
    calculate: 'Calculer l’estimation', calculating: 'Calcul en cours...', recalculate: 'Modifier les données',
    errorBuiltArea: 'Indiquez entre 10 et 10 000 m².', errorUsableArea: 'La surface habitable ne peut pas dépasser la surface construite.', errorBedrooms: 'Nombre entier entre 0 et 30.', errorBathrooms: 'Nombre entier entre 0 et 30.', errorYearBuilt: 'Année entre 1900 et l’année en cours.',
    loadError: 'Impossible d’obtenir des logements comparables. Réessayez.', retry: 'Réessayer', noComparables: 'Il n’y a pas encore assez de logements comparables pour estimer une valeur.',
    estimatedValue: 'Valeur estimée', rangeMin: 'Minimum', rangeProbable: 'Probable', rangeMax: 'Maximum', pricePerSqm: 'Prix au m²', listedPrice: 'Prix affiché',
    listedBelow: 'Le prix affiché est inférieur à la fourchette estimée.', listedWithin: 'Le prix affiché est dans la fourchette estimée.', listedAbove: 'Le prix affiché est supérieur à la fourchette estimée.',
    confidence: 'Fiabilité', high: 'Élevée', medium: 'Moyenne', low: 'Faible', method: 'Méthode', comparablesMethod: 'Comparables pondérés', regressionMethod: 'Comparables + régression',
    comparables: 'Logements comparables', similarity: 'Similarité', distance: 'Distance', marketStats: 'Marché du quartier', marketMedian: 'Médiane au m²', marketRange: 'Fourchette au m²', sampleSize: 'Échantillon',
    trend: 'Évolution du prix au m²', noTrend: 'Pas assez de données pour afficher l’évolution.', adjustments: 'Ajustements appliqués', noAdjustments: 'Aucun ajustement',
    view: 'Voir le rapport PDF', download: 'Télécharger le rapport PDF', downloading: 'Génération du PDF...', downloadError: 'Le rapport n’a pas pu être généré.',
    disclaimer: 'Estimation indicative calculée avec les annonces publiées sur CasasEG ; elle ne remplace pas une expertise officielle.',
    reportTitle: 'Rapport d’estimation', reportSubtitle: 'Estimation automatique par comparables', generatedAt: 'Généré', property: 'Logement', back: 'Retour', notFound: 'Logement introuvable.', perMonth: 'par mois', perNight: 'par nuit',
  },
  en: {
    open: 'Estimate market value', openHint: 'Price range calculated from comparable homes in the area.',
    title: 'Automated valuation', subtitle: 'Comparable-based estimate (AVM) using active CasasEG listings.',
    location: 'Location', builtArea: 'Built area (m²)', usableArea: 'Usable area (m²)', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms', yearBuilt: 'Year built', optional: 'optional',
    extras: 'Extras', orientation: 'Orientation', condition: 'Condition',
    elevator: 'Elevator', garage: 'Garage', terrace: 'Terrace', storage: 'Storage room', exterior: 'Exterior', interior: 'Interior',
    new: 'New build', renovated: 'Renovated', good: 'Good condition', needs_renovation: 'Needs renovation', age: 'Building age',
    calculate: 'Calculate valuation', calculating: 'Calculating...', recalculate: 'Edit details',
    errorBuiltArea: 'Enter between 10 and 10,000 m².', errorUsableArea: 'Usable area cannot exceed built area.', errorBedrooms: 'Whole number between 0 and 30.', errorBathrooms: 'Whole number between 0 and 30.', errorYearBuilt: 'Year between 1900 and the current one.',
    loadError: 'We could not fetch comparable homes. Please try again.', retry: 'Retry', noComparables: 'There are not enough comparable homes yet to estimate a value.',
    estimatedValue: 'Estimated value', rangeMin: 'Minimum', rangeProbable: 'Most likely', rangeMax: 'Maximum', pricePerSqm: 'Price per m²', listedPrice: 'Listed price',
    listedBelow: 'The listed price is below the estimated range.', listedWithin: 'The listed price is within the estimated range.', listedAbove: 'The listed price is above the estimated range.',
    confidence: 'Confidence', high: 'High', medium: 'Medium', low: 'Low', method: 'Method', comparablesMethod: 'Weighted comparables', regressionMethod: 'Comparables + regression',
    comparables: 'Comparable homes', similarity: 'Similarity', distance: 'Distance', marketStats: 'Local market', marketMedian: 'Median per m²', marketRange: 'Range per m²', sampleSize: 'Sample',
    trend: 'Price per m² over time', noTrend: 'Not enough data to show the trend.', adjustments: 'Adjustments applied', noAdjustments: 'No adjustments',
    view: 'View PDF report', download: 'Download PDF report', downloading: 'Generating PDF...', downloadError: 'The report could not be generated.',
    disclaimer: 'Indicative estimate based on listings published on CasasEG; it does not replace an official appraisal.',
    reportTitle: 'Valuation report', reportSubtitle: 'Automated comparable-based valuation', generatedAt: 'Generated', property: 'Home', back: 'Back', notFound: 'We could not find this home.', perMonth: 'per month', perNight: 'per night',
  },
});

export type ValuationCopy = (typeof valuationCopy)['es'];

export const optionLabel = (copy: ValuationCopy, key: ValuationExtra | ValuationOrientation | ValuationCondition | 'age'): string => copy[key];

export const confidenceLabel = (copy: ValuationCopy, confidence: ValuationConfidence): string => copy[confidence];

export const methodLabel = (copy: ValuationCopy, method: ValuationMethod): string =>
  method === 'comparables' ? copy.comparablesMethod : copy.regressionMethod;

const ERROR_KEYS: Record<ValuationInputError, keyof ValuationCopy> = {
  builtArea: 'errorBuiltArea',
  usableArea: 'errorUsableArea',
  bedrooms: 'errorBedrooms',
  bathrooms: 'errorBathrooms',
  yearBuilt: 'errorYearBuilt',
};

export const inputErrorLabel = (copy: ValuationCopy, error: ValuationInputError): string => copy[ERROR_KEYS[error]];

export function formatAdjustments(adjustments: ValuationAdjustment[], copy: ValuationCopy): string {
  const applied = adjustments.filter((item) => item.factor !== 0);
  if (!applied.length) return copy.noAdjustments;
  return applied
    .map((item) => `${optionLabel(copy, item.key)} ${item.factor > 0 ? '+' : ''}${Math.round(item.factor * 100)}%`)
    .join('  ·  ');
}
