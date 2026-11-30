import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { PremiumButton, SectionTitle } from '@/components/ui/premium';
import { colors, fontFamily, radius } from '@/constants/theme';
import { amenityLabel, amenityOptions } from '@/features/properties/amenities';
import { ownerPropertyCategories, propertyCategoryLabel } from '@/features/properties/property-categories';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const copy = defineCopy({
  es: { custom: 'Otra característica', add: 'Añadir característica' },
  fr: { custom: 'Autre équipement', add: 'Ajouter un équipement' },
  en: { custom: 'Other amenity', add: 'Add amenity' },
});

type Props = {
  category: string;
  amenities: string[];
  originalAmenities: string[];
  disabled: boolean;
  onCategory: (value: string) => void;
  onAmenities: (value: string[]) => void;
};

export function PropertyClassificationFields({ category, amenities, originalAmenities, disabled, onCategory, onAmenities }: Props) {
  const { locale, t } = useI18n();
  const labels = useCopy(copy);
  const [custom, setCustom] = useState('');
  const option = custom.trim();
  const canAdd = Boolean(option) && amenities.length < 50 && !amenities.some((value) => value.toLocaleLowerCase(locale) === option.toLocaleLowerCase(locale));

  function addAmenity() {
    if (!canAdd || disabled) return;
    onAmenities([...amenities, option]);
    setCustom('');
  }
  const categories = [...new Set([category, ...ownerPropertyCategories])];
  const options = [...new Set([...amenityOptions, ...originalAmenities, ...amenities])];

  return (
    <>
      <SectionTitle title={t('category')} />
      <View style={styles.group}>
        {categories.map((value) => (
          <Choice key={value} label={propertyCategoryLabel(value, t)} selected={category === value} disabled={disabled} onPress={() => onCategory(value)} />
        ))}
      </View>
      <SectionTitle title={t('amenities')} />
      <View style={styles.group}>
        {options.map((value) => (
          <Choice key={value} label={amenityLabel(value, locale)} selected={amenities.includes(value)} disabled={disabled}
            onPress={() => onAmenities(amenities.includes(value) ? amenities.filter((item) => item !== value) : [...amenities, value])} />
        ))}
      </View>
      <FormField label={labels.custom} value={custom} onChangeText={setCustom} maxLength={80} editable={!disabled} onSubmitEditing={addAmenity} />
      <PremiumButton label={labels.add} variant="secondary" disabled={disabled || !canAdd} onPress={addAmenity} />
    </>
  );
}

function Choice({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled: boolean; onPress: () => void }) {
  const { palette } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={[styles.choice, { borderColor: selected ? colors.brand : palette.border, backgroundColor: selected ? palette.brandSoft : palette.surface }]}>
      <Text style={{ color: selected ? palette.brandText : palette.text, fontFamily: fontFamily.bold }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8 },
});
