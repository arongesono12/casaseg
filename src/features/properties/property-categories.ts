import type { I18nContextValue } from '@/providers/i18n-context';

export const ownerPropertyCategories = ['Apartamentos', 'Casas', 'Estudios'] as const;
export type OwnerPropertyCategory = (typeof ownerPropertyCategories)[number];

const knownOrder = new Map<string, number>(ownerPropertyCategories.map((category, index) => [category, index]));

export function propertyCategoryLabel(category: string, t: I18nContextValue['t'], compact = false) {
  if (category === 'Todos') return t('all');
  if (category === 'Apartamentos') return t(compact ? 'apartmentsShort' : 'apartments');
  if (category === 'Casas') return t('houses');
  if (category === 'Estudios') return t('studios');
  return category;
}

export function visibleCategoryFilters(available: readonly string[] | undefined, selected = 'Todos') {
  const categories = new Set((available ?? []).map((category) => category.trim()).filter((category) => category && category !== 'Todos'));
  if (selected !== 'Todos' && selected.trim()) categories.add(selected.trim());
  return ['Todos', ...[...categories].sort((left, right) => {
    const leftOrder = knownOrder.get(left) ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = knownOrder.get(right) ?? Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder || left.localeCompare(right);
  })];
}
