import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { InfoSheet } from '@/components/property/detail/listing-sections';

import { StarRow } from '@/components/property/detail/property-rating-sheet';
import { ratingCopy } from '@/components/property/detail/rating-copy';
import { Search, ShieldCheck, Star } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import { fetchPropertyRatings, propertyRatingKeys, toRatingVotes } from '@/features/properties/api/property-rating.api';
import { formatRatingAverage, RATING_LEVELS, summarizeRatings } from '@/features/properties/property-rating';
import { interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { AppTextInput } from '@/components/ui/app-text-input';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const MAX_COMMENTS = 10;

/**
 * Media, reparto 5→1 y comentarios de la vivienda: votos de clientes
 * (public.reviews) y reseñas de estancia verificada (property_reviews), como
 * PropertyRatingSummary de la web. «Valorar» abre el formulario de estrellas.
 */
export function PropertyRatings({ propertyId, onRate }: { propertyId: string; onRate: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale >= 1.5;
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(ratingCopy);
  const ratings = useQuery({
    queryKey: propertyRatingKeys.list(propertyId),
    queryFn: ({ signal }) => fetchPropertyRatings(propertyId, signal),
  });
  const summary = summarizeRatings(toRatingVotes(ratings.data ?? []));
  const average = formatRatingAverage(summary.average, summary.total);
  const allCommented = (ratings.data ?? []).filter((entry) => entry.comment);
  const commented = allCommented.slice(0, MAX_COMMENTS);
  const [allOpen, setAllOpen] = useState(false);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const matching = needle ? allCommented.filter((entry) => entry.comment?.toLowerCase().includes(needle)) : allCommented;
  const countLabel = summary.total === 1 ? copy.ratingsCountOne : interpolate(copy.ratingsCount, { count: summary.total });

  const bars = (
          <View style={[styles.flex, styles.bars]}>
      {[...RATING_LEVELS].reverse().map((level) => {
        const count = summary.distribution[level];
        const share = summary.total ? (count / summary.total) * 100 : 0;
        return (
          <View key={level} style={styles.barRow} accessibilityLabel={`${level}/5: ${count}`}>
            <Text style={[typography.caption, styles.barLabel, { color: palette.textSecondary }]}>{level}</Text>
            <View style={[styles.track, { backgroundColor: palette.subtle }]}>
              <View style={[styles.fill, { width: `${share}%`, backgroundColor: palette.brandIcon }]} />
            </View>
            <Text style={[typography.caption, styles.barCount, { color: palette.textSecondary }]}>{count}</Text>
          </View>
        );
      })}
    </View>
  );
  const reviewBody = (entry: (typeof allCommented)[number], full: boolean) => (
    <>
      <View style={styles.reviewHeader}>
        <StarRow value={entry.rating} palette={palette} />
        <Text style={[typography.caption, { color: palette.textSecondary }]}>{formatDate(entry.createdAt, locale)}</Text>
      </View>
      <Text selectable numberOfLines={full ? undefined : 6} style={[typography.body, { color: palette.text }]}>{entry.comment}</Text>
      {entry.verified ? (
        <View style={styles.badge}>
          <ShieldCheck size={14} color={palette.textSecondary} />
          <Text style={[typography.caption, { color: palette.textSecondary }]}>{copy.verifiedStay}</Text>
        </View>
      ) : null}
    </>
  );

  return (
    <View style={styles.card}>
      <View style={[styles.titleRow, stacked && styles.titleRowStacked]}>
        <View style={[styles.flex, styles.heading]}>
          <Star color={colors.warning} fill={summary.total ? colors.warning : 'transparent'} size={20} />
          <Text accessibilityRole="header" style={[styles.headingText, stacked && styles.headingStacked, { color: palette.text }]}>
            {summary.total ? `${average} · ${countLabel}` : copy.sectionTitle}
          </Text>
        </View>
        <PremiumButton label={copy.rateAction} icon={Star} onPress={onRate} variant="secondary" size="sm" />
      </View>

      {ratings.isPending ? <LoadingSkeleton variant="notification" count={2} label={copy.sectionTitle} /> : null}
      {ratings.isError ? (
        <View style={styles.gap}>
          <Text style={{ color: palette.errorText }}>{copy.loadRatingsError}</Text>
          <PremiumButton label={copy.retry} variant="ghost" size="sm" onPress={() => void ratings.refetch()} />
        </View>
      ) : null}

      {ratings.isSuccess ? (
        <View style={[styles.summary, stacked && styles.summaryStacked]}>
          {!summary.total ? <Text style={[typography.caption, { color: palette.textSecondary }]}>{copy.noRatings}</Text> : null}
          {bars}
        </View>
      ) : null}

      {commented.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reviews}>
          {commented.map((entry) => (
            <View key={`${entry.verified ? 'v' : 'r'}-${entry.id}`} style={[styles.review, { width: Math.min(300, width - 64), borderColor: palette.border }]}>
              {reviewBody(entry, false)}
            </View>
          ))}
        </ScrollView>
      ) : null}

      {allCommented.length ? (
        <PremiumButton variant="secondary" label={interpolate(copy.showAllRatings, { count: allCommented.length })} onPress={() => setAllOpen(true)} />
      ) : null}

      {/* Página «todas las reseñas» de la referencia: buscador, barras y lista completa. */}
      <InfoSheet visible={allOpen} onClose={() => { setAllOpen(false); setQuery(''); }}>
        <View style={styles.heading}>
          <Star color={colors.warning} fill={colors.warning} size={24} />
          <Text accessibilityRole="header" style={[styles.sheetHeading, { color: palette.text }]}>{`${average} · ${countLabel}`}</Text>
        </View>
        <View style={[styles.search, { backgroundColor: palette.subtle }]}>
          <Search color={palette.text} size={18} />
          <AppTextInput value={query} onChangeText={setQuery} placeholder={copy.searchRatings} accessibilityLabel={copy.searchRatings} placeholderTextColor={palette.textSecondary} style={[styles.searchInput, { color: palette.text }]} />
        </View>
        {bars}
        {matching.map((entry) => (
          <View key={`all-${entry.verified ? 'v' : 'r'}-${entry.id}`} style={[styles.fullReview, { borderBottomColor: palette.border }]}>{reviewBody(entry, true)}</View>
        ))}
        {!matching.length ? <Text style={[typography.body, { color: palette.textSecondary }]}>{copy.noMatchingRatings}</Text> : null}
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 20 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headingText: { flexShrink: 1, ...textSize.xl, fontFamily: fontFamily.semibold },
  reviews: { gap: 12, paddingRight: 8 },
  sheetHeading: { flexShrink: 1, ...textSize.headline, fontFamily: fontFamily.semibold },
  search: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  fullReview: { gap: 8, paddingBottom: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  headingStacked: { flex: 0, ...textSize.xl },
  flex: { flex: 1, minWidth: 0 },
  gap: { gap: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  summaryStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // Ancho fijo: un texto largo aquí dejaba las barras sin espacio en un teléfono.
  average: { alignItems: 'center', gap: 4, width: 120 },
  averageStacked: { width: '100%' },
  averageCaption: { textAlign: 'center' },
  averageValue: { ...textSize.display, fontFamily: fontFamily.bold },
  bars: { gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 10, textAlign: 'right' },
  barCount: { width: 22 },
  track: { flex: 1, height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  review: { gap: 10, padding: 16, borderWidth: 1, borderRadius: radius.md },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
