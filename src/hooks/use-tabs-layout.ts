import { useWindowDimensions } from 'react-native';

import { tabsLayout } from '@/lib/window-size';

/** Espacio disponible dentro de las pestañas, ya descontado el menú lateral. */
export function useTabsLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  return { ...tabsLayout(width, height, fontScale), fontScale };
}
