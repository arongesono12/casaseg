import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppErrorScreen } from '@/components/app-error-screen';
import { FormField } from '@/components/form-field';
import { ArrowLeft, Download, ExternalLink, TrendingUp } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, spacing, textSize, typography, type AppPalette } from '@/constants/theme';
import { fetchValuationComparables } from '@/features/properties/api/valuation.api';
import { useProperty } from '@/features/properties/hooks/use-properties';
import {
  compareListedPrice,
  estimatePropertyValue,
  validateValuationInput,
  VALUATION_CONDITIONS,
  VALUATION_EXTRAS,
  VALUATION_ORIENTATIONS,
  type ValuationInput,
  type ValuationInputError,
  type ValuationResult,
} from '@/features/properties/valuation';
import {
  confidenceLabel,
  formatAdjustments,
  inputErrorLabel,
  methodLabel,
  optionLabel,
  valuationCopy,
  type ValuationCopy,
} from '@/features/properties/valuation-copy';
import { toValuationInput, valuationFormFromProperty, type ValuationFormState } from '@/features/properties/valuation-form';
import { openValuationReport } from '@/features/properties/valuation-report';
import type { PdfAction } from '@/lib/pdf-export';
import { haptics } from '@/lib/haptics';
import { iconRipple, pressRipple } from '@/lib/press-feedback';
import { useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';
import { AdaptiveKeyboardView } from '@/components/adaptive-keyboard-view';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const COMPARABLES_STALE_MS = 5 * 60 * 1000;
const VISIBLE_COMPARABLES = 5;
const TREND_BAR_MAX = 72;
const NUMBER_LOCALES = { es: 'es-GQ', fr: 'fr-FR', en: 'en-US' } as const;

type Outcome = { input: ValuationInput; result: ValuationResult | null };

/** Valoración automática (AVM) de una vivienda, como el modal de la web (PropertyValuationModal). */
export default function PropertyValuationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(valuationCopy);
  const property = useProperty(id);

  const header = (
    <View style={[styles.header, { borderBottomColor: palette.border }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.back} android_ripple={iconRipple(48)} hitSlop={6} onPress={() => router.back()} style={styles.iconButton}>
        <ArrowLeft color={palette.text} size={22} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: palette.text }]}>{copy.title}</Text>
      <View style={styles.iconButton} />
    </View>
  );

  if (!id) return <AppErrorScreen kind="property" />;
  if (property.isError) return <AppErrorScreen kind="network" error={property.error} onRetry={() => void property.refetch()} />;
  if (property.isPending) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
        {header}
        <View style={styles.loading}><LoadingSkeleton variant="media" count={1} label={t('loading')} /><LoadingSkeleton variant="form" label={t('loading')} /></View>
      </SafeAreaView>
    );
  }
  if (!property.data) return <AppErrorScreen kind="property" />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.surface }]}>
      {header}
      <AdaptiveKeyboardView style={styles.safe}>
        <ValuationContent key={property.data.id} property={property.data} copy={copy} palette={palette} />
      </AdaptiveKeyboardView>
    </SafeAreaView>
  );
}

function ValuationContent({ property, copy, palette }: { property: Property; copy: ValuationCopy; palette: AppPalette }) {
  const { locale } = useI18n();
  const queryClient = useQueryClient();
  const numberLocale = NUMBER_LOCALES[locale];
  const [form, setForm] = useState<ValuationFormState>(() => valuationFormFromProperty(property));
  const [errors, setErrors] = useState<ValuationInputError[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const priceSuffix = property.priceType === 'per_month' ? copy.perMonth : property.priceType === 'per_night' ? copy.perNight : undefined;

  const estimate = useMutation({
    mutationFn: async (input: ValuationInput): Promise<Outcome> => {
      const pool = await queryClient.fetchQuery({
        queryKey: ['valuation-comparables', input.priceType],
        queryFn: ({ signal }) => fetchValuationComparables(input.priceType, signal),
        staleTime: COMPARABLES_STALE_MS,
      });
      return { input, result: estimatePropertyValue(input, pool, { excludeId: property.id }) };
    },
    onSuccess: (value) => {
      haptics.success();
      setOutcome(value);
    },
    onError: () => haptics.error(),
  });
  const report = useMutation({
    mutationFn: ({ input, result, action }: { input: ValuationInput; result: ValuationResult; action: PdfAction }) =>
      openValuationReport(input, result, copy, { locale: numberLocale, propertyTitle: property.title, listedPrice: property.price, priceSuffix }, action),
  });

  const update = (patch: Partial<ValuationFormState>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors([]);
  };
  const calculate = () => {
    const input = toValuationInput(form, property);
    const found = validateValuationInput(input);
    setErrors(found);
    if (found.length) {
      haptics.error();
      return;
    }
    estimate.mutate(input);
  };
  const errorFor = (field: ValuationInputError) => (errors.includes(field) ? inputErrorLabel(copy, field) : undefined);
  const money = (value: number) => `${Math.round(value).toLocaleString(numberLocale)} XAF`;

  if (outcome?.result) {
    const { input, result } = outcome;
    return (
      <ResultView
        result={result}
        property={property}
        copy={copy}
        palette={palette}
        money={money}
        priceSuffix={priceSuffix}
        downloading={report.isPending ? report.variables.action : null}
        downloadFailed={report.isError}
        onDownload={(action) => report.mutate({ input, result, action })}
        onEdit={() => {
          report.reset();
          setOutcome(null);
        }}
      />
    );
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <Text style={[typography.heading, { color: palette.text }]}>{property.title}</Text>
          <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{copy.location}: {property.location}</Text>
          <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{copy.subtitle}</Text>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <FormField label={copy.builtArea} value={form.builtArea} onChangeText={(builtArea) => update({ builtArea })} keyboardType="decimal-pad" error={errorFor('builtArea')} />
          </View>
          <View style={styles.flex}>
            <FormField label={`${copy.usableArea} · ${copy.optional}`} value={form.usableArea} onChangeText={(usableArea) => update({ usableArea })} keyboardType="decimal-pad" error={errorFor('usableArea')} />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <FormField label={copy.bedrooms} value={form.bedrooms} onChangeText={(bedrooms) => update({ bedrooms })} keyboardType="number-pad" error={errorFor('bedrooms')} />
          </View>
          <View style={styles.flex}>
            <FormField label={copy.bathrooms} value={form.bathrooms} onChangeText={(bathrooms) => update({ bathrooms })} keyboardType="number-pad" error={errorFor('bathrooms')} />
          </View>
        </View>
        <FormField label={`${copy.yearBuilt} · ${copy.optional}`} value={form.yearBuilt} onChangeText={(yearBuilt) => update({ yearBuilt })} keyboardType="number-pad" maxLength={4} error={errorFor('yearBuilt')} />

        <ChipGroup title={copy.extras} palette={palette}>
          {VALUATION_EXTRAS.map((extra) => {
            const selected = form.extras.includes(extra);
            return (
              <Chip key={extra} label={optionLabel(copy, extra)} selected={selected} palette={palette} role="checkbox"
                onPress={() => update({ extras: selected ? form.extras.filter((item) => item !== extra) : [...form.extras, extra] })} />
            );
          })}
        </ChipGroup>
        <ChipGroup title={copy.orientation} palette={palette}>
          {VALUATION_ORIENTATIONS.map((orientation) => (
            <Chip key={orientation} label={optionLabel(copy, orientation)} selected={form.orientation === orientation} palette={palette} onPress={() => update({ orientation })} />
          ))}
        </ChipGroup>
        <ChipGroup title={copy.condition} palette={palette}>
          {VALUATION_CONDITIONS.map((condition) => (
            <Chip key={condition} label={optionLabel(copy, condition)} selected={form.condition === condition} palette={palette} onPress={() => update({ condition })} />
          ))}
        </ChipGroup>

        {estimate.isError ? (
          <Text accessibilityRole="alert" style={[typography.bodySmall, { color: palette.errorText }]}>{copy.loadError}</Text>
        ) : null}
        {outcome && !outcome.result ? (
          <Text accessibilityLiveRegion="polite" style={[typography.bodySmall, { color: palette.textSecondary }]}>{copy.noComparables}</Text>
        ) : null}
        <Text style={[typography.caption, { color: palette.muted }]}>{copy.disclaimer}</Text>
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: palette.border }]}>
        <PremiumButton
          label={estimate.isPending ? copy.calculating : estimate.isError ? copy.retry : copy.calculate}
          icon={TrendingUp}
          loading={estimate.isPending}
          onPress={calculate}
          style={styles.flex}
        />
      </View>
    </>
  );
}

type ResultProps = {
  result: ValuationResult;
  property: Property;
  copy: ValuationCopy;
  palette: AppPalette;
  money: (value: number) => string;
  priceSuffix?: string;
  downloading: PdfAction | null;
  downloadFailed: boolean;
  onDownload: (action: PdfAction) => void;
  onEdit: () => void;
};

function ResultView({ result, property, copy, palette, money, priceSuffix, downloading, downloadFailed, onDownload, onEdit }: ResultProps) {
  const span = result.max - result.min || 1;
  const position = (value: number) => Math.min(100, Math.max(0, ((value - (result.min - span * 0.1)) / (span * 1.2)) * 100));
  const listed = property.price > 0 ? compareListedPrice(property.price, result) : null;
  const listedNote = listed ? { below: copy.listedBelow, within: copy.listedWithin, above: copy.listedAbove }[listed] : null;
  const perSqm = (value: number) => `${money(value)}/m²`;
  const trendMax = Math.max(...result.trend.map((point) => point.medianPricePerSqm), 1);
  const metrics: [string, string][] = [
    [copy.pricePerSqm, perSqm(result.pricePerSqm)],
    [copy.confidence, confidenceLabel(copy, result.confidence)],
    [copy.method, methodLabel(copy, result.method)],
    [copy.marketMedian, perSqm(result.market.medianPricePerSqm)],
  ];

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { borderColor: palette.border, backgroundColor: palette.background }]}>
          <Text style={[styles.caps, { color: palette.brandText }]}>{copy.rangeProbable}</Text>
          <Text style={[styles.probable, { color: palette.text }]}>{money(result.probable)}</Text>
          {priceSuffix ? <Text style={[typography.caption, { color: palette.textSecondary }]}>{priceSuffix}</Text> : null}
          <View style={[styles.track, { backgroundColor: palette.subtle }]}>
            <View style={[styles.rangeFill, { left: `${position(result.min)}%`, right: `${100 - position(result.max)}%`, backgroundColor: palette.brand }]} />
            {listed ? <View style={[styles.listedMarker, { left: `${position(property.price)}%` }]} /> : null}
          </View>
          <View style={styles.rangeRow}>
            <RangeValue label={copy.rangeMin} value={money(result.min)} palette={palette} />
            <RangeValue label={copy.rangeMax} value={money(result.max)} palette={palette} alignEnd />
          </View>
          {listedNote ? (
            <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{copy.listedPrice}: {money(property.price)} — {listedNote}</Text>
          ) : null}
        </View>

        <View style={styles.metrics}>
          {metrics.map(([label, value]) => (
            <View key={label} style={[styles.metric, { borderColor: palette.border }]}>
              <Text style={[typography.caption, { color: palette.textSecondary }]}>{label}</Text>
              <Text style={[styles.metricValue, { color: palette.text }]}>{value}</Text>
            </View>
          ))}
        </View>

        <Section title={copy.trend} palette={palette}>
          {result.trend.length < 2 ? (
            <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{copy.noTrend}</Text>
          ) : (
            <View style={styles.trend}>
              {result.trend.map((point) => (
                <View key={point.month} style={styles.trendColumn} accessibilityLabel={`${point.month}: ${perSqm(point.medianPricePerSqm)}`}>
                  <View style={[styles.trendBar, { height: Math.max(4, (point.medianPricePerSqm / trendMax) * TREND_BAR_MAX), backgroundColor: palette.brand }]} />
                  <Text style={[styles.trendLabel, { color: palette.textSecondary }]}>{point.month.slice(5)}</Text>
                </View>
              ))}
            </View>
          )}
        </Section>

        <Section title={copy.comparables} palette={palette}>
          <Text style={[typography.caption, { color: palette.textSecondary }]}>
            {copy.sampleSize}: {result.market.sampleSize} · {copy.marketRange}: {perSqm(result.market.minPricePerSqm)} – {perSqm(result.market.maxPricePerSqm)}
          </Text>
          {result.comparables.slice(0, VISIBLE_COMPARABLES).map((item) => (
            <View key={item.id} style={[styles.comparable, { borderColor: palette.border }]}>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.comparableTitle, { color: palette.text }]}>{item.title}</Text>
                <Text numberOfLines={1} style={[typography.caption, { color: palette.textSecondary }]}>
                  {item.area} m² · {item.bedrooms}/{item.bathrooms} · {item.distanceKm === null ? item.location : `${item.distanceKm.toFixed(1)} km`}
                </Text>
              </View>
              <View style={styles.comparableValue}>
                <Text style={[styles.comparableTitle, { color: palette.text }]}>{perSqm(item.pricePerSqm)}</Text>
                <Text style={[typography.caption, { color: palette.textSecondary }]}>{copy.similarity} {item.similarity}%</Text>
              </View>
            </View>
          ))}
        </Section>

        <Section title={copy.adjustments} palette={palette}>
          <Text style={[typography.bodySmall, { color: palette.text }]}>{formatAdjustments(result.adjustments, copy)}</Text>
        </Section>

        <PremiumButton variant="secondary" label={copy.view} icon={ExternalLink} loading={downloading === 'view'} disabled={Boolean(downloading)} onPress={() => onDownload('view')} />
        {downloadFailed ? <Text accessibilityRole="alert" style={[typography.bodySmall, { color: palette.errorText }]}>{copy.downloadError}</Text> : null}
        <Text style={[typography.caption, { color: palette.muted }]}>{copy.disclaimer}</Text>
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: palette.border }]}>
        <Pressable accessibilityRole="button" android_ripple={pressRipple} onPress={onEdit} style={styles.edit}>
          <Text style={[styles.editText, { color: palette.brandText }]}>{copy.recalculate}</Text>
        </Pressable>
        <PremiumButton label={downloading === 'download' ? copy.downloading : copy.download} icon={Download} loading={downloading === 'download'} disabled={Boolean(downloading)} onPress={() => onDownload('download')} style={styles.flex} />
      </View>
    </>
  );
}

function RangeValue({ label, value, palette, alignEnd }: { label: string; value: string; palette: AppPalette; alignEnd?: boolean }) {
  return (
    <View style={alignEnd ? styles.alignEnd : undefined}>
      <Text style={[typography.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: palette.text }]}>{value}</Text>
    </View>
  );
}

function Section({ title, palette, children }: { title: string; palette: AppPalette; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[typography.subheading, { color: palette.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function ChipGroup({ title, palette, children }: { title: string; palette: AppPalette; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[typography.caption, { color: palette.text }]}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

type ChipProps = { label: string; selected: boolean; palette: AppPalette; onPress: () => void; role?: 'radio' | 'checkbox' };

function Chip({ label, selected, palette, onPress, role = 'radio' }: ChipProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { selected } : { checked: selected }}
      android_ripple={pressRipple}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: palette.brandSoft, borderColor: palette.brandIcon, borderWidth: 2 }
          : { backgroundColor: palette.surface, borderColor: palette.border },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? palette.brandText : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loading: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, gap: 24 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  iconButton: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', ...textSize.md, fontFamily: fontFamily.bold },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: spacing.xxl, gap: spacing.lg },
  intro: { gap: 4 },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', overflow: 'hidden' },
  chipText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  pressed: { opacity: 0.8 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.xxl, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 16 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  caps: { ...textSize.xs, fontFamily: fontFamily.semibold },
  probable: { ...textSize.display, fontFamily: fontFamily.extrabold, fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: radius.pill, marginTop: spacing.sm },
  rangeFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.pill },
  listedMarker: { position: 'absolute', top: -4, width: 4, height: 18, marginLeft: -2, borderRadius: 2, backgroundColor: colors.warning },
  rangeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  alignEnd: { alignItems: 'flex-end' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  metricValue: { ...textSize.md, fontFamily: fontFamily.bold, fontVariant: ['tabular-nums'] },
  trend: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: TREND_BAR_MAX + 20 },
  trendColumn: { flex: 1, alignItems: 'center', gap: 4 },
  trendBar: { width: '100%', maxWidth: 22, borderRadius: 4 },
  trendLabel: { ...textSize.xs, fontFamily: fontFamily.regular },
  comparable: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  comparableTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  comparableValue: { alignItems: 'flex-end' },
  edit: { minHeight: 48, borderRadius: radius.pill, justifyContent: 'center' },
  editText: { ...textSize.md, fontFamily: fontFamily.semibold },
});
