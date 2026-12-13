import { useWindowDimensions } from 'react-native';

import { cardColumns, windowSize } from '@/lib/window-size';

/** Para las pantallas que ocupan toda la ventana (fuera de las pestañas). */
export function useWindowSize() {
  const { width, height, fontScale } = useWindowDimensions();
  const size = windowSize(width, height);
  return { size, expanded: size === 'expanded', twoPanes: size === 'expanded' && fontScale <= 1.3, columns: cardColumns(width, height, fontScale) };
}
