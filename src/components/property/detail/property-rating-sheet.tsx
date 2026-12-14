import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ineligibleLabel, levelLabel, ratingCopy, type RatingCopy } from '@/components/property/detail/rating-copy';
import { CheckCircle2, Star, X } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, controlHeight, radius, typography, type AppPalette } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import { fetchOwnPropertyRating, propertyRatingKeys, submitPropertyRating } from '@/features/properties/api/property-rating.api';
import { propertyKeys } from '@/features/properties/api/property.keys';
import {
  getRatingEligibility,
  isRatingLevel,
  RATING_COMMENT_MAX_LENGTH,
  RATING_LEVELS,
  ratingProgress,
} from '@/features/properties/property-rating';
import { haptics } from '@/lib/haptics';
import { useAuth } from '@/providers/auth-context';
import { interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';
import { AppTextInput } from '@/components/ui/app-text-input';
import { LoadingSkeleton } from '@/components/ui/skeleton';

type RatingProperty = Pick<Property, 'id' | 'ownerId' | 'status' | 'title'>;

type Props = {
  visible: boolean;
  property: RatingProperty;
  onClose: () => void;
};

/** Color de la barra de progreso: rojo para notas bajas, ámbar en medio, verde arriba. */
function progressColor(value: number, palette: AppPalette): string {
  if (value >= 4) return colors.success;
  if (value === 3) return colors.warning;
  return palette.errorText;
}

/**
 * Formulario corto de valoración (1-5 estrellas + comentario) que se abre al
 * tocar la estrella de la ficha, como el modal de la web
 * (src/components/property/PropertyRatingModal.tsx).
 */
export function PropertyRatingSheet({ visible, property, onClose }: Props) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const copy = useCopy(ratingCopy);

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.backdrop} />
        <View style={[styles.sheet, { backgroundColor: palette.surface, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text accessibilityRole="header" style={[typography.heading, { color: palette.text }]}>{copy.rateThisHome}</Text>
              <Text numberOfLines={1} style={[typography.bodySmall, { color: palette.textSecondary }]}>{property.title}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={copy.close} hitSlop={8} onPress={onClose}
              style={({ pressed }) => [styles.close, { backgroundColor: palette.subtle, opacity: pressed ? 0.7 : 1 }]}>
              <X size={20} color={palette.text} />
            </Pressable>
          </View>
          {/* Se monta de nuevo cada vez que se abre: el formulario empieza limpio. */}
          {visible ? <RatingBody property={property} copy={copy} palette={palette} onClose={onClose} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function RatingBody({ property, copy, palette, onClose }: { property: RatingProperty; copy: RatingCopy; palette: AppPalette; onClose: () => void }) {
  const { t } = useI18n();
  const { isAuthenticated, role, isRoleLoading } = useAuth();
  const profileId = useProfileId();
  const client = useQueryClient();
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const eligibility = getRatingEligibility(isAuthenticated && profileId ? { id: profileId, role } : null, property);
  const resolving = isAuthenticated && (isRoleLoading || !profileId);

  const own = useQuery({
    queryKey: propertyRatingKeys.own(property.id, profileId ?? 'guest'),
    queryFn: ({ signal }) => fetchOwnPropertyRating(property.id, profileId!, signal),
    enabled: eligibility.canRate && Boolean(profileId),
  });
  const selected = rating ?? own.data?.rating ?? 0;
  const text = comment ?? own.data?.comment ?? '';

  const save = useMutation({
    mutationFn: () => submitPropertyRating({ propertyId: property.id, rating: selected, comment: text }),
    onSuccess: async () => {
      haptics.success();
      setDone(true);
      await Promise.all([
        client.invalidateQueries({ queryKey: propertyRatingKeys.list(property.id) }),
        client.invalidateQueries({ queryKey: propertyKeys.all }),
      ]);
    },
    onError: () => haptics.error(),
  });

  if (resolving) return <View style={styles.body}><LoadingSkeleton variant="form" count={2} label={t('loading')} /></View>;

  if (!eligibility.canRate) {
    const login = eligibility.reason === 'not_authenticated';
    return (
      <View style={styles.body}>
        <Text style={[typography.body, { color: palette.textSecondary }]}>{ineligibleLabel(copy, eligibility.reason!)}</Text>
        <PremiumButton
          label={login ? copy.loginAction : copy.close}
          variant={login ? 'primary' : 'secondary'}
          onPress={() => {
            onClose();
            if (login) router.push('/(auth)/login');
          }}
        />
      </View>
    );
  }

  if (done) {
    return (
      <View style={[styles.body, styles.center]} accessibilityLiveRegion="polite">
        <CheckCircle2 size={32} color={colors.success} />
        <Text style={[typography.subheading, { color: palette.text, textAlign: 'center' }]}>{copy.thanksTitle}</Text>
        <Text style={[typography.bodySmall, { color: palette.textSecondary, textAlign: 'center' }]}>{copy.thanksBody}</Text>
        <StarRow value={selected} size={22} palette={palette} />
        <PremiumButton label={copy.done} onPress={onClose} />
      </View>
    );
  }

  if (own.isPending) return <View style={styles.body}><LoadingSkeleton variant="form" count={2} label={t('loading')} /></View>;
  if (own.isError) {
    return (
      <View style={styles.body}>
        <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{copy.loadError}</Text>
        <PremiumButton label={copy.retry} variant="secondary" onPress={() => void own.refetch()} />
      </View>
    );
  }

  const level = isRatingLevel(selected) ? selected : null;
  const accent = progressColor(selected, palette);
  return (
    <View style={styles.body}>
      <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{own.data ? copy.editHint : copy.rateHint}</Text>
      <View accessibilityRole="radiogroup" style={styles.stars}>
        {RATING_LEVELS.map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={interpolate(copy.starLabel, { value })}
            accessibilityState={{ checked: selected === value, disabled: save.isPending }}
            disabled={save.isPending}
            onPress={() => {
              haptics.selection();
              setRating(value);
              save.reset();
            }}
            style={({ pressed }) => [styles.star, { backgroundColor: palette.subtle, transform: [{ scale: pressed ? 0.92 : 1 }] }]}
          >
            <Star size={28} color={selected >= value ? colors.warning : palette.muted} fill={selected >= value ? colors.warning : 'transparent'} />
          </Pressable>
        ))}
      </View>
      <View style={styles.progressRow}>
        <Text style={[typography.subheading, { color: level ? palette.text : palette.textSecondary }]}>
          {level ? levelLabel(copy, level) : copy.selectRating}
        </Text>
        <Text style={[typography.caption, { color: palette.textSecondary }]}>{interpolate(copy.progress, { value: selected })}</Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: ratingProgress(selected) }}
        style={[styles.track, { backgroundColor: palette.subtle }]}
      >
        <View style={[styles.fill, { width: `${ratingProgress(selected)}%`, backgroundColor: accent }]} />
      </View>
      <Text style={[typography.caption, { color: palette.text }]}>{copy.commentLabel}</Text>
      <AppTextInput
        accessibilityLabel={copy.commentLabel}
        placeholder={copy.commentPlaceholder}
        placeholderTextColor={palette.muted}
        value={text}
        onChangeText={(value) => {
          setComment(value);
          save.reset();
        }}
        maxLength={RATING_COMMENT_MAX_LENGTH}
        multiline
        editable={!save.isPending}
        style={[styles.input, typography.body, { color: palette.text, borderColor: palette.border, backgroundColor: palette.background }]}
      />
      <Text style={[typography.caption, styles.counter, { color: palette.textSecondary }]}>
        {interpolate(copy.charactersLeft, { count: RATING_COMMENT_MAX_LENGTH - text.length })}
      </Text>
      {save.isError ? <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{copy.submitError}</Text> : null}
      <PremiumButton
        label={own.data ? copy.update : copy.submit}
        onPress={() => save.mutate()}
        loading={save.isPending}
        disabled={!level}
      />
    </View>
  );
}

/** Fila de estrellas de solo lectura (media, votos de la lista). */
export function StarRow({ value, size = 14, palette }: { value: number; size?: number; palette: AppPalette }) {
  return (
    <View style={styles.starRow} accessibilityLabel={`${value}/5`}>
      {RATING_LEVELS.map((level) => (
        <Star key={level} size={size} color={value >= level - 0.25 ? colors.warning : palette.muted}
          fill={value >= level - 0.25 ? colors.warning : 'transparent'} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: 14, gap: 16, maxHeight: '92%' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  close: { width: controlHeight.sm, height: controlHeight.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12 },
  center: { alignItems: 'center' },
  stars: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  star: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  input: { minHeight: 96, maxHeight: 160, padding: 16, borderWidth: 1, borderRadius: radius.md, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end' },
  starRow: { flexDirection: 'row', gap: 2 },
});
