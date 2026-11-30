import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Text, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { PremiumButton, StatusPill } from '@/components/ui/premium';
import { colors } from '@/constants/theme';
import { invokePaymentFunction } from '@/features/payments/payments.api';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const labels = defineCopy({
  es: { number: 'Número de licencia turística', authority: 'Autoridad emisora', jurisdiction: 'Jurisdicción', verify: 'Verificar licencia', error: 'No se pudo verificar la licencia.', verified: 'Verificada', pending: 'En revisión', rejected: 'Rechazada', expired: 'Caducada', not_required: 'No requerida' },
  fr: { number: 'Numéro de licence touristique', authority: 'Autorité émettrice', jurisdiction: 'Juridiction', verify: 'Vérifier la licence', error: 'Impossible de vérifier la licence.', verified: 'Vérifiée', pending: 'En cours de vérification', rejected: 'Refusée', expired: 'Expirée', not_required: 'Non requise' },
  en: { number: 'Tourist licence number', authority: 'Issuing authority', jurisdiction: 'Jurisdiction', verify: 'Verify licence', error: 'Could not verify the licence.', verified: 'Verified', pending: 'Under review', rejected: 'Rejected', expired: 'Expired', not_required: 'Not required' },
});

export function TouristLicenseField({ value, onChange, editable, field = 'number' }: { value: string; onChange: (value: string) => void; editable?: boolean; field?: 'number' | 'authority' | 'jurisdiction' }) {
  const copy = useCopy(labels);
  return <FormField label={copy[field]} value={value} onChangeText={onChange} editable={editable} maxLength={field === 'number' ? 120 : 160} autoCapitalize={field === 'number' ? 'characters' : 'words'} autoCorrect={false} />;
}

export function VerifyTouristLicense({ propertyId, status, disabled, hasNumber }: { propertyId: string; status?: string; disabled: boolean; hasNumber: boolean }) {
  const copy = useCopy(labels);
  const { palette } = useAppTheme();
  const client = useQueryClient();
  const verify = useMutation({
    mutationFn: async () => {
      const result = await invokePaymentFunction('property-license-verify', { propertyId }, copy.error);
      if (result.status === 'error') throw new Error(copy.error);
    },
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: propertyKeys.all }),
        client.invalidateQueries({ queryKey: ['admin', 'properties'] }),
      ]);
    },
  });

  if (!hasNumber) return null;
  const label = status === 'verified' || status === 'pending' || status === 'rejected' || status === 'expired' || status === 'not_required' ? copy[status] : undefined;
  return (
    <View style={{ gap: 8, alignItems: 'flex-start' }}>
      {label ? <StatusPill label={label} tone={status === 'verified' ? colors.success : colors.warning} /> : null}
      <PremiumButton label={copy.verify} variant="secondary" disabled={disabled} loading={verify.isPending} onPress={() => verify.mutate()} />
      {verify.error ? <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{verify.error.message}</Text> : null}
    </View>
  );
}
