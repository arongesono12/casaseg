import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useWindowSize } from '@/hooks/use-window-size';

/**
 * Lista de tarjetas: una columna en teléfono, dos o tres en pantallas anchas.
 * Las tarjetas no cambian de padre al girar, así que conservan lo que se esté
 * escribiendo en ellas.
 */
export function CardColumns({ children, gap = 12, maxColumns = 3 }: { children: ReactNode; gap?: number; maxColumns?: number }) {
  const columns = Math.min(useWindowSize().columns, maxColumns);
  if (!Children.toArray(children).length) return null;
  const gutter = columns > 1 ? gap / 2 : 0;
  return (
    <View style={[styles.grid, { rowGap: gap, marginHorizontal: -gutter }]}>
      {Children.map(children, (child) => child === null || child === undefined || typeof child === 'boolean'
        ? null
        : <View style={{ width: `${Math.floor(10000 / columns) / 100}%`, paddingHorizontal: gutter }}>{child}</View>)}
    </View>
  );
}

/** Evita que botones y campos se estiren a todo el ancho de una pantalla grande. */
export function WideLimit({ children, maxWidth = 360 }: { children: ReactNode; maxWidth?: number }) {
  const { expanded } = useWindowSize();
  return <View style={[styles.limit, expanded && { maxWidth }]}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  limit: { width: '100%' },
});
