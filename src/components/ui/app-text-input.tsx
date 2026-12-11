import { useState, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, type TextInputInstance, type TextInputProps, type TextStyle } from 'react-native';

import { radius, textSize } from '@/constants/theme';
import { useAppTheme } from '@/providers/theme-context';

/**
 * Campo de texto de la app. Igual que TextInput, pero con la forma y el color
 * de CasaSeg en todos los formularios:
 * - si el campo dibuja su propio borde, se redondea (píldora en una línea,
 *   20 px en varias líneas) y el borde se vuelve azul al enfocarlo;
 * - el cursor y la selección usan el azul de la marca.
 * Los campos sin borde (dentro de una caja que ya lo tiene) solo toman el color.
 */
export function AppTextInput({ style, onFocus, onBlur, multiline, ref, ...props }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const flat = StyleSheet.flatten(style) ?? {};
  const bordered = Boolean(flat.borderWidth);
  return (
    <TextInput
      ref={ref}
      multiline={multiline}
      cursorColor={palette.brandIcon}
      selectionColor={palette.brandIcon}
      underlineColorAndroid="transparent"
      {...props}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[
        style,
        bordered && { borderRadius: multiline ? radius.textArea : radius.input, paddingHorizontal: Math.max(Number(flat.paddingHorizontal ?? flat.paddingLeft ?? 0), multiline ? 16 : 18) },
        bordered && focused && { borderColor: palette.brandIcon },
        // El navegador dibuja su propio contorno al enfocar; el borde azul ya lo indica.
        Platform.OS === 'web' && styles.noOutline,
        // Safari de iOS amplía la página al enfocar un campo de menos de 16 px.
        Platform.OS === 'web' && Number(flat.fontSize ?? 0) < textSize.input.fontSize && { fontSize: textSize.input.fontSize },
      ]}
    />
  );
}

// react-native-web acepta «none», aunque los tipos de React Native no lo declaren.
const styles = StyleSheet.create({ noOutline: { outlineStyle: 'none' } as unknown as TextStyle });
