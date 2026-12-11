import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { ReviewPlacePicker } from '@/components/settings/review-place-picker';
import { MapPin, Star } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, typography } from '@/constants/theme';
import { regionName } from '@/features/auth/country-calling-codes';
import { personalReviewKey, publicReviewsKey, publishReview, type ReviewDraft } from '@/features/reviews/app-reviews.api';
import { reviewsCopy } from '@/features/reviews/app-reviews-copy';
import { interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const emptyReview: ReviewDraft = { rating: 0, comment: '', responsibility: '', place: null };

export function AppReviewCard({ profileId }: { profileId: string }) {
  const copy = useCopy(reviewsCopy);
  const { locale } = useI18n();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const queryKey = personalReviewKey(profileId);
  const [form, setForm] = useState(emptyReview);
  const [pickingPlace, setPickingPlace] = useState(false);
  const save = useMutation({
    mutationFn: publishReview,
    networkMode: 'online',
    retry: false,
    onSuccess: () => {
      void queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, true);
      void queryClient.invalidateQueries({ queryKey: publicReviewsKey });
    },
  });

  function update(patch: Partial<ReviewDraft>) {
    save.reset();
    setForm((current) => ({ ...current, ...patch }));
  }

  const place = form.place;
  const placeLabel = place ? `${place.city}, ${regionName(place.country, locale)}` : copy.place;

  return (
    <View style={styles.group}>
      <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: palette.text }]}>
        {form.rating > 0 ? interpolate(copy.stars, { rating: form.rating }) : copy.rating}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={copy.rating} style={styles.ratings}>
        {[1, 2, 3, 4, 5].map((rating) => (
          <Pressable
            key={rating}
            accessibilityRole="radio"
            accessibilityLabel={interpolate(copy.stars, { rating })}
            accessibilityState={{ checked: form.rating === rating, disabled: save.isPending }}
            disabled={save.isPending}
            onPress={() => update({ rating })}
            style={[styles.rating, { backgroundColor: rating <= form.rating ? palette.brandSoft : palette.surface, borderColor: rating === form.rating ? palette.brandIcon : palette.border }]}
          >
            <Star size={22} color={rating <= form.rating ? colors.warning : palette.textSecondary} fill={rating <= form.rating ? colors.warning : 'transparent'} />
          </Pressable>
        ))}
      </View>
      <PremiumButton label={placeLabel} icon={MapPin} variant="secondary" disabled={save.isPending} onPress={() => setPickingPlace(true)} />
      {pickingPlace && <ReviewPlacePicker value={place} onClose={() => setPickingPlace(false)} onSelect={(nextPlace) => { update({ place: nextPlace }); setPickingPlace(false); }} />}
      <FormField label={copy.responsibility} maxLength={100} value={form.responsibility} editable={!save.isPending} onChangeText={(responsibility) => update({ responsibility })} />
      <FormField label={copy.comment} multiline maxLength={1000} value={form.comment} editable={!save.isPending} onChangeText={(comment) => update({ comment })} />
      <Text style={[styles.notice, { color: palette.textSecondary }]}>{copy.privacy}</Text>
      <PremiumButton label={copy.publish} disabled={form.rating === 0 || !place || save.isPaused} loading={save.isPending} onPress={() => { if (place) save.mutate({ ...form, place }); }} />
      {save.isError && <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{copy.saveError}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 14 },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rating: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  notice: { ...typography.body, fontFamily: fontFamily.regular },
});
