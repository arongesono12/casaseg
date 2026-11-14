import { showSuccessToast } from '@/stores/toast-store';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { addFavorite, removeFavorite } from '@/features/properties/api/property.mutations';
import { propertyKeys } from '@/features/properties/api/property.keys';

const favoriteCopy = defineCopy({
  es: { saved: 'Vivienda guardada', removed: 'Vivienda eliminada de guardados' },
  fr: { saved: 'Logement enregistré', removed: 'Logement retiré des favoris' },
  en: { saved: 'Property saved', removed: 'Property removed from saved homes' },
});

export function useFavoriteMutation(userId: string) {
  const queryClient = useQueryClient();
  const copy = useCopy(favoriteCopy);
  return useMutation({
    networkMode: 'offlineFirst',
    mutationFn: ({ propertyId, favorite }: { propertyId: string; favorite: boolean }) => favorite ? addFavorite(userId, propertyId) : removeFavorite(userId, propertyId),
    onMutate: async ({ propertyId, favorite }) => {
      const key = propertyKeys.favorites(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<string[]>(key) ?? [];
      queryClient.setQueryData<string[]>(key, favorite ? [...new Set([...previous, propertyId])] : previous.filter((id) => id !== propertyId));
      return { previous };
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(propertyKeys.favorites(userId), context?.previous ?? []),
    onSuccess: (_data, { favorite }) => showSuccessToast(favorite ? copy.saved : copy.removed),
    onSettled: () => queryClient.invalidateQueries({ queryKey: propertyKeys.favorites(userId) }),
  });
}
