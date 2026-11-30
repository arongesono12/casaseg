import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { PremiumButton, PremiumErrorState } from '@/components/ui/premium';
import { fontFamily, radius, typography } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

type Review = { rating: number; comment: string; is_public: boolean };

const copyByLocale = defineCopy({
  es: { title: 'Valora CasasEG', comment: 'Comentario opcional', publish: 'Mostrar mi reseña públicamente', save: 'Guardar reseña', saved: 'Reseña guardada.', loading: 'Cargando reseña…', loadError: 'No se pudo cargar tu reseña.', saveError: 'No se pudo guardar tu reseña. Inténtalo de nuevo.', rating: 'Puntuación' },
  fr: { title: 'Évaluer CasasEG', comment: 'Commentaire facultatif', publish: 'Afficher mon avis publiquement', save: 'Enregistrer mon avis', saved: 'Avis enregistré.', loading: 'Chargement de votre avis…', loadError: 'Impossible de charger votre avis.', saveError: 'Impossible d’enregistrer votre avis. Réessayez.', rating: 'Note' },
  en: { title: 'Rate CasasEG', comment: 'Optional comment', publish: 'Show my review publicly', save: 'Save review', saved: 'Review saved.', loading: 'Loading your review…', loadError: 'Could not load your review.', saveError: 'Could not save your review. Try again.', rating: 'Rating' },
});

export function AppReviewCard({ profileId }: { profileId: string }) {
  const copy = useCopy(copyByLocale);
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const queryKey = ['app-review', profileId] as const;
  const [draft, setDraft] = useState<Review | null>(null);
  const review = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('app_reviews')
        .select('rating, comment, is_public')
        .eq('user_id', profileId)
        .abortSignal(signal)
        .maybeSingle<Review>();
      if (error) throw error;
      return data;
    },
  });
  const form = draft ?? review.data ?? { rating: 0, comment: '', is_public: false };
  const save = useMutation({
    mutationFn: async (value: Review) => {
      const { error } = await supabase.rpc('save_app_review', {
        p_rating: value.rating,
        p_comment: value.comment,
        p_is_public: value.is_public,
      });
      if (error) throw error;
      return value;
    },
    onSuccess: (value) => {
      queryClient.setQueryData(queryKey, value);
      setDraft(null);
    },
  });

  function update(patch: Partial<Review>) {
    save.reset();
    setDraft({ ...form, ...patch });
  }

  if (review.isPending) return <Text style={{ color: palette.textSecondary }}>{copy.loading}</Text>;
  if (review.isLoadingError) {
    return <PremiumErrorState title={copy.title} description={copy.loadError} onRetry={() => void review.refetch()} />;
  }

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{copy.title}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={copy.rating} style={styles.ratings}>
        {[1, 2, 3, 4, 5].map((rating) => (
          <Pressable
            key={rating}
            accessibilityRole="radio"
            accessibilityLabel={`${copy.rating} ${rating}/5`}
            accessibilityState={{ checked: form.rating === rating, disabled: save.isPending }}
            disabled={save.isPending}
            onPress={() => update({ rating })}
            style={[styles.rating, { backgroundColor: palette.surface, borderColor: form.rating === rating ? palette.text : palette.border }]}
          >
            <Text style={{ color: palette.text, fontFamily: form.rating === rating ? fontFamily.semibold : fontFamily.regular }}>{rating}</Text>
          </Pressable>
        ))}
      </View>
      <FormField
        label={copy.comment}
        accessibilityLabel={copy.comment}
        multiline
        maxLength={1000}
        value={form.comment}
        editable={!save.isPending}
        onChangeText={(comment) => update({ comment })}
      />
      <View style={styles.visibility}>
        <Text style={[styles.label, { color: palette.text }]}>{copy.publish}</Text>
        <Switch accessibilityLabel={copy.publish} value={form.is_public} disabled={save.isPending} onValueChange={(is_public) => update({ is_public })} />
      </View>
      <PremiumButton label={copy.save} variant="secondary" disabled={form.rating === 0 || !draft} loading={save.isPending} onPress={() => save.mutate({ ...form, comment: form.comment.trim() })} />
      {save.isSuccess && <Text accessibilityLiveRegion="polite" style={{ color: palette.textSecondary }}>{copy.saved}</Text>}
      {save.isError && <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{copy.saveError}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  title: { ...typography.body, fontFamily: fontFamily.semibold },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rating: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  visibility: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontFamily: fontFamily.regular },
});
