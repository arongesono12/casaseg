import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import type { FormFieldProps } from './form-field.types';
import { colors, controlHeight, fontFamily, radius, textSize, touchTarget, withAlpha } from '@/constants/theme';
import { useAppTheme } from '@/providers/theme-context';

/** React Native fallback for web and controls not yet covered safely by Expo UI. */
export function FallbackFormField({ label, error, inputRef, rightAccessory, ...inputProps }: FormFieldProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <View style={styles.inputContainer}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={palette.muted}
          ref={inputRef}
          {...inputProps}
          // Android dibuja un fondo nativo con padding propio; al quitarlo,
          // el cursor respeta el margen definido por nuestro campo.
          underlineColorAndroid="transparent"
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          style={[
            styles.input,
            Platform.OS === 'android' && styles.androidInput,
            inputProps.multiline && styles.multiline,
            rightAccessory ? styles.inputWithAccessory : undefined,
            {
              backgroundColor: inputProps.editable === false ? palette.subtle : palette.surface,
              borderColor: error ? colors.error : focused ? colors.brand : palette.border,
              color: inputProps.editable === false ? palette.textSecondary : palette.text,
            },
            focused && styles.focused,
            inputProps.style,
          ]}
        />
        {rightAccessory && <View style={styles.rightAccessory}>{rightAccessory}</View>}
      </View>
      {error && <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 5 },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
  inputContainer: { position: 'relative' },
  input: { fontFamily: fontFamily.regular, width: '100%', minHeight: controlHeight.md, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: textSize.input.fontSize },
  androidInput: { paddingLeft: 12, paddingRight: 12, textAlignVertical: 'center' },
  multiline: { minHeight: 88, borderRadius: radius.md, paddingTop: 12, textAlignVertical: 'top' },
  inputWithAccessory: { paddingRight: 48 },
  rightAccessory: { position: 'absolute', right: 0, top: 0, width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
  focused: { boxShadow: `0 0 0 3px ${withAlpha(colors.primary, 0.30)}` },
});
