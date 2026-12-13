import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Switch, Text, View } from 'react-native';

import { PropertyClassificationFields } from '@/components/owner/property-classification-fields';
import { TouristLicenseField, VerifyTouristLicense } from '@/components/owner/tourist-license';
import { FormField } from '@/components/form-field';
import { AppErrorScreen } from '@/components/app-error-screen';
import { PropertyLocationPicker } from '@/components/property-location-picker';
import { RouteScreen } from '@/components/route-screen';
import { Building2 } from '@/components/ui/icons';
import { PremiumButton, PremiumEmptyState } from '@/components/ui/premium';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { useProperty } from '@/features/properties/hooks/use-properties';
import { updateProperty } from '@/features/owner/update-property';
import { isValidFeeAmountInput } from '@/features/properties/pricing';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';

const editCopy = defineCopy({
  es: { occupied: 'Marcar como ocupada', contract: 'Un contrato activo con un pago mantiene la vivienda ocupada.', count: 'Introduce un número entero entre 0 y 50.', saved: 'Cambios guardados.' },
  fr: { occupied: 'Marquer comme occupé', contract: 'Un contrat actif avec un paiement maintient le logement occupé.', count: 'Saisissez un nombre entier de 0 à 50.', saved: 'Modifications enregistrées.' },
  en: { occupied: 'Mark as occupied', contract: 'An active contract with a payment keeps the property occupied.', count: 'Enter a whole number from 0 to 50.', saved: 'Changes saved.' },
});

type EditValues = {
  category: string;
  amenities: string[];
  touristLicenseNumber: string;
  touristLicenseAuthority: string;
  licenseJurisdiction: string;
  location: string;
  coordinates: NonNullable<Property['coordinates']> | null;
  bedrooms: string;
  bathrooms: string;
  manuallyOccupied: boolean;
  title: string;
  description: string;
  price: string;
  serviceFeeAmount: string;
  cleaningFeeAmount: string;
  taxAmount: string;
  securityDepositAmount: string;
  electricityFeeAmount: string;
  waterFeeAmount: string;
};

export default function EditPropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const property = useProperty(id);
  const { t } = useI18n();
  if (!id || (property.isSuccess && !property.data)) return <AppErrorScreen kind="property" />;
  if (property.isError) return <AppErrorScreen kind="network" error={property.error} onRetry={() => void property.refetch()} />;
  if (!property.data) return <RouteScreen title={t('editProperty')} description={t('loadingListing')}><PremiumEmptyState icon={Building2} title={t('loadingListing')} description="" loading /></RouteScreen>;
  return <EditForm property={property.data} />;
}

function EditForm({ property }: { property: Property }) {
  const client = useQueryClient();
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(editCopy);
  const { control, handleSubmit, setValue, reset, formState: { dirtyFields } } = useForm<EditValues>({
    defaultValues: {
      title: property.title,
      category: property.category,
      amenities: property.amenities,
      touristLicenseNumber: property.touristLicenseNumber ?? '',
      touristLicenseAuthority: property.touristLicenseAuthority ?? '',
      licenseJurisdiction: property.licenseJurisdiction ?? '',
      location: property.location,
      coordinates: property.coordinates ?? null,
      bedrooms: String(property.bedrooms),
      bathrooms: String(property.bathrooms),
      manuallyOccupied: property.manuallyOccupied ?? false,
      description: property.description,
      price: String(property.price),
      serviceFeeAmount: String(property.serviceFeeAmount ?? 0),
      cleaningFeeAmount: String(property.cleaningFeeAmount ?? 0),
      taxAmount: String(property.taxAmount ?? 0),
      securityDepositAmount: String(property.securityDepositAmount ?? 0),
      electricityFeeAmount: String(property.electricityFeeAmount ?? 0),
      waterFeeAmount: String(property.waterFeeAmount ?? 0),
    },
  });
  const [category, amenities, location] = useWatch({ control, name: ['category', 'amenities', 'location'] });
  const save = useMutation({
    mutationFn: (values: EditValues) => updateProperty(property.id, {
      title: values.title,
      category: dirtyFields.category ? values.category : undefined,
      amenities: dirtyFields.amenities ? values.amenities : undefined,
      touristLicenseNumber: dirtyFields.touristLicenseNumber ? values.touristLicenseNumber : undefined,
      touristLicenseAuthority: dirtyFields.touristLicenseAuthority ? values.touristLicenseAuthority : undefined,
      licenseJurisdiction: dirtyFields.licenseJurisdiction ? values.licenseJurisdiction : undefined,
      location: dirtyFields.location ? values.location : undefined,
      coordinates: dirtyFields.coordinates ? values.coordinates ?? undefined : undefined,
      bedrooms: dirtyFields.bedrooms ? Number(values.bedrooms) : undefined,
      bathrooms: dirtyFields.bathrooms ? Number(values.bathrooms) : undefined,
      manuallyOccupied: dirtyFields.manuallyOccupied ? values.manuallyOccupied : undefined,
      description: values.description,
      price: Number(values.price),
      serviceFeeAmount: Number(values.serviceFeeAmount),
      cleaningFeeAmount: Number(values.cleaningFeeAmount),
      taxAmount: Number(values.taxAmount),
      securityDepositAmount: Number(values.securityDepositAmount),
      electricityFeeAmount: Number(values.electricityFeeAmount),
      waterFeeAmount: Number(values.waterFeeAmount),
    }),
    onSuccess: async (_result, values) => {
      await client.invalidateQueries({ queryKey: propertyKeys.all });
      reset(values, { keepValues: true });
    },
  });

  return (
    <RouteScreen title={t('editProperty')} description={t('editPropertyNote')}>
      <Controller control={control} name="title" render={({ field }) => <FormField label={t('title')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} />} />
      <Controller control={control} name="description" render={({ field }) => <FormField label={t('description')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} multiline />} />
      <PropertyClassificationFields
        category={category}
        amenities={amenities}
        originalAmenities={property.amenities}
        disabled={save.isPending}
        onCategory={(value) => setValue('category', value, { shouldDirty: true })}
        onAmenities={(value) => setValue('amenities', value, { shouldDirty: true })}
      />
      <Controller control={control} name="touristLicenseNumber" render={({ field }) => (
        <TouristLicenseField value={field.value} onChange={field.onChange} editable={!save.isPending} />
      )} />
      <Controller control={control} name="touristLicenseAuthority" render={({ field }) => (
        <TouristLicenseField field="authority" value={field.value} onChange={field.onChange} editable={!save.isPending} />
      )} />
      <Controller control={control} name="licenseJurisdiction" render={({ field }) => (
        <TouristLicenseField field="jurisdiction" value={field.value} onChange={field.onChange} editable={!save.isPending} />
      )} />
      <VerifyTouristLicense
        propertyId={property.id}
        status={property.touristLicenseStatus}
        disabled={Boolean(dirtyFields.touristLicenseNumber || dirtyFields.touristLicenseAuthority || dirtyFields.licenseJurisdiction) || save.isPending}
        hasNumber={Boolean(property.touristLicenseNumber)}
      />
      <Controller control={control} name="location" render={({ field }) => <FormField label={t('location')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} editable={!save.isPending} />} />
      <Controller control={control} name="coordinates" render={({ field }) => (
        <PropertyLocationPicker
          value={field.value}
          onChange={(value) => { if (!save.isPending && value) field.onChange(value); }}
          location={location}
          onLocationChange={(value) => setValue('location', value, { shouldDirty: true })}
          disabled={save.isPending}
        />
      )} />
      {(['bedrooms', 'bathrooms'] as const).map((name) => (
        <Controller key={name} control={control} name={name}
          rules={{ validate: (value) => !dirtyFields[name] || (/^\d+$/.test(value) && Number(value) <= 50) || copy.count }}
          render={({ field, fieldState }) => <FormField label={t(name)} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} editable={!save.isPending} keyboardType="numeric" error={fieldState.error?.message} />}
        />
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ flex: 1, color: palette.text }}>{copy.occupied}</Text>
        <Controller control={control} name="manuallyOccupied" render={({ field }) => (
          <Switch accessibilityLabel={copy.occupied} value={field.value} disabled={save.isPending} onValueChange={field.onChange} />
        )} />
      </View>
      {property.contractOccupied ? <Text style={{ color: palette.textSecondary }}>{copy.contract}</Text> : null}
      <Controller control={control} name="price" render={({ field }) => <FormField label={t('price')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" />} />
      <Controller control={control} name="serviceFeeAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('serviceFee')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <Controller control={control} name="cleaningFeeAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('cleaningFee')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <Controller control={control} name="taxAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('taxes')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <Controller control={control} name="securityDepositAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('securityDeposit')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <Controller control={control} name="electricityFeeAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('electricityFee')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <Controller control={control} name="waterFeeAmount" rules={{ validate: (value) => isValidFeeAmountInput(value) || t('invalidFeeAmount') }} render={({ field, fieldState }) => <FormField label={`${t('waterFee')} (FCFA)`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="numeric" error={fieldState.error?.message} />} />
      <PremiumButton label={save.isPending ? t('saving') : t('saveChanges')} loading={save.isPending} onPress={() => void handleSubmit((values) => save.mutate(values))()} />
      {save.isSuccess ? <Text accessibilityLiveRegion="polite" style={{ color: palette.textSecondary }}>{copy.saved}</Text> : null}
      {save.error ? <Text accessibilityRole="alert" style={{ color: palette.errorText }}>{save.error.message}</Text> : null}
    </RouteScreen>
  );
}
