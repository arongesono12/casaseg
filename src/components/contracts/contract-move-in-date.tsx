import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Calendar } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize } from '@/constants/theme';
import { contractKeys, setContractMoveInDate, type LeaseContract } from '@/features/contracts/contracts.api';
import { canSetMoveInDate } from '@/features/contracts/lease-contract.model';
import { formatMoveInDate, isValidMoveInDate, moveInDateBounds } from '@/features/contracts/move-in-date';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

// Igual que la web: el propietario fija la entrada antes de firmar y CasasEG
// retiene el primer pago hasta 48 h después (política de reembolsos).
const moveInCopy = defineCopy({
  es: { label: 'Fecha de entrada', placeholder: 'AAAA-MM-DD', hint: 'El primer pago se abona 48 h después de esta fecha. Fíjala antes de firmar.', save: 'Guardar fecha', invalid: 'Usa el formato AAAA-MM-DD, entre {min} y {max}.', value: 'Entrada: {date}', unset: 'Entrada: sin fijar' },
  fr: { label: 'Date d’entrée', placeholder: 'AAAA-MM-JJ', hint: 'Le premier paiement est versé 48 h après cette date. Fixez-la avant de signer.', save: 'Enregistrer la date', invalid: 'Utilisez le format AAAA-MM-JJ, entre {min} et {max}.', value: 'Entrée : {date}', unset: 'Entrée : non fixée' },
  en: { label: 'Move-in date', placeholder: 'YYYY-MM-DD', hint: 'The first payment is paid out 48 h after this date. Set it before signing.', save: 'Save date', invalid: 'Use the YYYY-MM-DD format, between {min} and {max}.', value: 'Move-in: {date}', unset: 'Move-in: not set' },
});

type Props = { contract: LeaseContract; profileId?: string };

export function ContractMoveInDate({ contract, profileId }: Props) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(moveInCopy);
  const client = useQueryClient();
  const current = contract.snapshot?.agreement.moveInDate ?? '';
  const [draft, setDraft] = useState(current);
  const [formError, setFormError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => setContractMoveInDate(contract.id, draft.trim()),
    onSuccess: () => client.invalidateQueries({ queryKey: contractKeys.all }),
  });

  if (!canSetMoveInDate(contract, profileId)) {
    const label = formatMoveInDate(current, locale);
    return (
      <Text selectable style={[styles.value, { color: palette.textSecondary }]}>
        {label ? interpolate(copy.value, { date: label }) : copy.unset}
      </Text>
    );
  }

  const submit = () => {
    const value = draft.trim();
    if (!isValidMoveInDate(value)) {
      setFormError(interpolate(copy.invalid, moveInDateBounds()));
      return;
    }
    setFormError(null);
    save.mutate();
  };
  const error = formError ?? save.error?.message;

  return (
    <View style={styles.form}>
      <Text style={[styles.label, { color: palette.text }]}>{copy.label}</Text>
      <AppTextInput
        accessibilityLabel={copy.label}
        placeholder={copy.placeholder}
        placeholderTextColor={palette.muted}
        value={draft}
        onChangeText={(next) => { setDraft(next); setFormError(null); }}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        maxLength={10}
        style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
      />
      <Text style={[styles.hint, { color: palette.textSecondary }]}>{copy.hint}</Text>
      <PremiumButton
        variant="secondary"
        label={copy.save}
        icon={Calendar}
        loading={save.isPending}
        disabled={!draft.trim() || draft.trim() === current}
        onPress={submit}
      />
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8 },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
  value: { ...textSize.xs, fontFamily: fontFamily.semibold },
  hint: { ...textSize.xs, fontFamily: fontFamily.regular },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: textSize.input.fontSize, fontFamily: fontFamily.regular },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
});
