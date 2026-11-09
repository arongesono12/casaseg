import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { createElement } from 'react';

import type { BrandIconProps } from './brand-icon.types';

export function BrandIcon({ name, size, color }: BrandIconProps) {
  return createElement(FontAwesome6, { name, brand: true, size, color });
}
