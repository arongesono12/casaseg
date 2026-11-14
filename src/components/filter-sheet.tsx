import { zodResolver } from '@hookform/resolvers/zod';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { actionGradient, colors, controlHeight, fontFamily, radius, screenGutter, spacing, textSize, touchTarget } from '@/constants/theme';
import { defaultPropertyFilters, propertyFiltersSchema, type PropertyFilters } from '@/features/properties/schemas/property-filters.schema';
import { usePropertyCategories, usePropertyCount } from '@/features/properties/hooks/use-properties';
import { propertyCategoryLabel, visibleCategoryFilters } from '@/features/properties/property-categories';
import { haptics } from '@/lib/haptics';
import { onBrandRipple, pressRipple } from '@/lib/press-feedback';
import { useAppTheme } from '@/providers/theme-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import type { TranslationKey } from '@/providers/i18n-provider';
import { useExplorerStore } from '@/stores/explorer-store';

export type FilterSection = 'location' | 'price' | 'category' | 'more';
export type FilterSheetHandle = { present: (section?: FilterSection) => void; dismiss: () => void };
const sectionCopy = defineCopy({
  es: { more: 'Más opciones' },
  fr: { more: 'Plus d’options' },
  en: { more: 'More options' },
});
const availability: [PropertyFilters['availability'], TranslationKey][] = [['all', 'all'], ['available', 'availableOnly'], ['occupied', 'occupiedOnly']];
const sorting: [PropertyFilters['sort'], TranslationKey][] = [['recommended', 'recommended'], ['rating', 'sortRating'], ['price-asc', 'sortPriceAsc'], ['price-desc', 'sortPriceDesc'], ['newest', 'sortNewest']];

export const FilterSheet = forwardRef<FilterSheetHandle>(function FilterSheet(_, ref) {
  const modalRef = useRef<BottomSheetModal>(null);
  const scrollRef = useRef<React.ElementRef<typeof BottomSheetScrollView>>(null);
  const sectionOffsets = useRef<Partial<Record<FilterSection, number>>>({});
  const activeSection = useRef<FilterSection>('location');
  const pendingJump = useRef(false);
  const sheetOpen = useRef(false);
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const labels = useCopy(sectionCopy);
  const appliedFilters = useExplorerStore((state) => state.filters);
  const categoriesQuery = usePropertyCategories();
  const categories = visibleCategoryFilters(categoriesQuery.data, appliedFilters.category).map((category): [string, string] => [category, propertyCategoryLabel(category, t)]);
  const applyFilters = useExplorerStore((state) => state.applyFilters);
  const snapPoints = useMemo(() => ['85%'], []);
  const { control, handleSubmit, reset, formState: { errors } } = useForm<PropertyFilters>({ resolver: zodResolver(propertyFiltersSchema), defaultValues: appliedFilters });
  const draft = useWatch({ control });
  const { location, name, category, maxPrice, availability: availabilityValue, sort } = draft;
  const validDraft = useMemo(() => {
    const parsed = propertyFiltersSchema.safeParse({ location, name, category, maxPrice, availability: availabilityValue, sort });
    return parsed.success ? parsed.data : null;
  }, [location, name, category, maxPrice, availabilityValue, sort]);
  const [countFilters, setCountFilters] = useState<PropertyFilters | null>(appliedFilters);
  useEffect(() => {
    const timer = setTimeout(() => setCountFilters(validDraft), 300);
    return () => clearTimeout(timer);
  }, [validDraft]);
  const countQuery = usePropertyCount(countFilters);
  const countIsCurrent = validDraft && countFilters && JSON.stringify(validDraft) === JSON.stringify(countFilters);

  const scrollToSection = useCallback(() => {
    if (!sheetOpen.current || !pendingJump.current) return;
    const offset = sectionOffsets.current[activeSection.current];
    if (offset === undefined) return;
    scrollRef.current?.scrollTo({ y: activeSection.current === 'location' ? 0 : Math.max(0, offset - spacing.sm), animated: false });
    pendingJump.current = false;
  }, []);
  const captureSection = useCallback((section: FilterSection, offset: number) => {
    sectionOffsets.current[section] = offset;
    if (section === activeSection.current) requestAnimationFrame(scrollToSection);
  }, [scrollToSection]);
  const handleSheetChange = useCallback((index: number) => {
    sheetOpen.current = index >= 0;
    if (index >= 0) requestAnimationFrame(scrollToSection);
    else pendingJump.current = false;
  }, [scrollToSection]);

  useImperativeHandle(ref, () => ({
    present: (section = 'location') => {
      activeSection.current = section;
      pendingJump.current = true;
      reset(appliedFilters);
      modalRef.current?.present();
    },
    dismiss: () => modalRef.current?.dismiss(),
  }), [appliedFilters, reset]);

  const renderBackdrop = useCallback((props: React.ComponentProps<typeof BottomSheetBackdrop>) => <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />, []);
  const onValid = useCallback((values: PropertyFilters) => { haptics.tap(); applyFilters(values); modalRef.current?.dismiss(); }, [applyFilters]);

  return (
    <BottomSheetModal ref={modalRef} snapPoints={snapPoints} enableDynamicSizing={false} backdropComponent={renderBackdrop} keyboardBehavior="interactive" android_keyboardInputMode="adjustResize" onChange={handleSheetChange} backgroundStyle={{ backgroundColor: palette.surface }} handleIndicatorStyle={{ backgroundColor: palette.muted, width: 44 }}>
      <BottomSheetView style={styles.sheet}>
        <BottomSheetScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.headingRow}><View style={styles.headingCopy}><Text style={[styles.title, { color: palette.text }]}>{t('filtersTitle')}</Text><Text style={[styles.subtitle, { color: palette.textSecondary }]}>{t('filtersSubtitle')}</Text></View><Pressable accessibilityRole="button" onPress={() => reset(defaultPropertyFilters)} style={styles.reset}><Text style={[styles.resetText, { color: palette.brandText }]}>{t('reset')}</Text></Pressable></View>
          <View onLayout={(event) => captureSection('location', event.nativeEvent.layout.y)}><Field control={control} name="location" label={t('location')} placeholder="Malabo, Bata, Sipopo…" error={errors.location?.message} /></View>
          <View onLayout={(event) => captureSection('price', event.nativeEvent.layout.y)}><Field control={control} name="maxPrice" label={t('maxPrice')} placeholder="1200000" keyboardType="numeric" error={errors.maxPrice?.message} /></View>
          <View onLayout={(event) => captureSection('category', event.nativeEvent.layout.y)}><ChoiceField control={control} name="category" label={t('category')} options={categories} /></View>
          <View onLayout={(event) => captureSection('more', event.nativeEvent.layout.y)} style={styles.moreSection}>
            <Text accessibilityRole="header" style={[styles.moreTitle, { color: palette.text }]}>{labels.more}</Text>
            <ChoiceField control={control} name="availability" label={t('availability')} options={availability.map(([value, key]): [string, string] => [value, t(key)])} />
            <Field control={control} name="name" label={t('propertyName')} placeholder={t('propertyName')} error={errors.name?.message} />
            <ChoiceField control={control} name="sort" label={t('sort')} options={sorting.map(([value, key]): [string, string] => [value, t(key)])} />
          </View>
        </BottomSheetScrollView>
        <View style={[styles.footer, { borderColor: palette.border, backgroundColor: palette.surface }]}><Pressable accessibilityRole="button" android_ripple={onBrandRipple} onPress={() => void handleSubmit(onValid)()} style={styles.applyShell}><LinearGradient colors={actionGradient} style={styles.applyButton}><Text style={styles.applyText}>{t('showResults', { count: countIsCurrent && countQuery.data !== undefined ? String(countQuery.data) : '…' })}</Text></LinearGradient></Pressable></View>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

type FieldProps = { control: ReturnType<typeof useForm<PropertyFilters>>['control']; name: 'location' | 'name' | 'maxPrice'; label: string; placeholder: string; keyboardType?: 'default' | 'numeric'; error?: string };
function Field({ control, name, label, placeholder, keyboardType = 'default', error }: FieldProps) { const { palette } = useAppTheme(); return <View style={styles.fieldGroup}><Text style={[styles.label, { color: palette.text }]}>{label}</Text><Controller control={control} name={name} render={({ field: { value, onChange, onBlur } }) => <BottomSheetTextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={palette.muted} value={value} onBlur={onBlur} onChangeText={onChange} keyboardType={keyboardType} style={[styles.input, { backgroundColor: palette.subtle, borderColor: error ? colors.error : palette.border, color: palette.text }]} />} />{error && <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{error}</Text>}</View>; }

type ChoiceName = 'category' | 'availability' | 'sort';
function ChoiceField({ control, name, label, options }: { control: ReturnType<typeof useForm<PropertyFilters>>['control']; name: ChoiceName; label: string; options: [string, string][] }) {
  const { palette } = useAppTheme();
  return <View style={styles.fieldGroup}><Text style={[styles.label, { color: palette.text }]}>{label}</Text><Controller control={control} name={name} render={({ field: { value, onChange } }) => <View style={styles.choices}>{options.map(([option, optionLabel]) => { const selected = value === option; return <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }} android_ripple={pressRipple} onPress={() => { if (!selected) haptics.selection(); onChange(option); }} style={[styles.choice, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: selected ? palette.brandSoft : palette.surface }]}><Text numberOfLines={1} style={[styles.choiceText, { color: selected ? palette.brandText : palette.textSecondary }]}>{optionLabel}</Text></Pressable>; })}</View>} /></View>;
}

const styles = StyleSheet.create({ sheet: { flex: 1 }, content: { paddingHorizontal: screenGutter.regular, paddingBottom: spacing.xl, gap: spacing.lg }, headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md }, headingCopy: { flex: 1, gap: spacing.xs }, title: { ...textSize.xxl, fontFamily: fontFamily.bold }, subtitle: { fontFamily: fontFamily.regular, ...textSize.sm }, reset: { minHeight: touchTarget, borderRadius: radius.pill, justifyContent: 'center' }, resetText: { ...textSize.sm, fontFamily: fontFamily.semibold }, moreSection: { gap: spacing.lg, paddingTop: spacing.sm }, moreTitle: { ...textSize.lg, fontFamily: fontFamily.bold }, fieldGroup: { gap: spacing.sm }, label: { ...textSize.sm, fontFamily: fontFamily.semibold }, input: { fontFamily: fontFamily.regular, minHeight: controlHeight.md, borderRadius: radius.image, borderWidth: 1, paddingHorizontal: spacing.lg, fontSize: textSize.md.fontSize }, error: { fontFamily: fontFamily.regular, color: colors.error, ...textSize.sm }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, choice: { minHeight: touchTarget, maxWidth: '100%', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.lg, justifyContent: 'center', overflow: 'hidden' }, applyShell: { borderRadius: radius.pill, overflow: 'hidden' }, choiceText: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold }, footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: screenGutter.regular, paddingTop: spacing.md, paddingBottom: spacing.lg }, applyButton: { minHeight: controlHeight.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }, applyText: { color: 'white', ...textSize.md, fontFamily: fontFamily.bold } });
