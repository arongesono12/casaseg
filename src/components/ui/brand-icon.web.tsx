import Svg, { Path } from 'react-native-svg';

import glyphs from './brand-icon-paths.json';
import type { BrandIconProps } from './brand-icon.types';

// Font Awesome Free Brands © Fonticons, Inc. (CC BY 4.0).
// Contornos extraídos del mismo FontAwesome6_Brands.ttf que usa la app nativa.
// En web se dibujan como SVG para evitar la carga asíncrona de la fuente de iconos.
export function BrandIcon({ name, size, color }: BrandIconProps) {
  const glyph = glyphs[name];
  return (
    <Svg width={size} height={size} viewBox={glyph.viewBox}>
      <Path d={glyph.path} fill={color ?? 'currentColor'} />
    </Svg>
  );
}
