import { Host, TextInput, useNativeState, type ObservableState } from '@expo/ui';
import { useEffect, useState } from 'react';
import type { StyleProp, TextInputBlurEvent, TextInputFocusEvent, ViewStyle } from 'react-native';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { FallbackFormField } from './form-field-base';
import type { FormFieldProps } from './form-field.types';
import { colors, controlHeight, fontFamily, radius, textSize } from '@/constants/theme';
import { useAppTheme } from '@/providers/theme-context';

/**
 * Empuja el valor controlado desde React al estado nativo del campo. El estado
 * nativo es un sistema externo, así que se sincroniza desde un efecto; la
 * escritura vive fuera del componente porque el tipo universal de @expo/ui solo
 * expone `.value` (sin los `get()`/`set()` del módulo nativo).
 */
function syncNativeText(state: ObservableState<string>, value: string) {
  if (state.value !== value) state.value = value;
}

/** SDK 58's universal input renders SwiftUI on iOS and Compose on Android. */
export function FormField({ error, inputRef, label, rightAccessory, ...inputProps }: FormFieldProps) {
  const { palette, resolvedMode } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const value = typeof inputProps.value === 'string' ? inputProps.value : undefined;
  const text = useNativeState(value ?? inputProps.defaultValue ?? '');
  // Preserve React Native ref and accessory contracts for authentication fields.
  // Compose no expone un inset fiable para el cursor. En Android usamos el
  // TextInput de RN, con el borde y padding controlados en un solo lugar.
  const useFallback = Platform.OS === 'android' || fontScale > 1.2 || Boolean(inputRef || rightAccessory || inputProps.autoComplete || inputProps.textContentType || inputProps.secureTextEntry || inputProps.editable === false);

  useEffect(() => {
    if (!useFallback && value !== undefined) syncNativeText(text, value);
  }, [text, useFallback, value]);

  if (useFallback) {
    return <FallbackFormField error={error} inputRef={inputRef} label={label} rightAccessory={rightAccessory} {...inputProps} />;
  }

  const emitFocus = (nextFocused: boolean) => {
    setFocused(nextFocused);
    if (nextFocused) inputProps.onFocus?.({} as TextInputFocusEvent);
    else inputProps.onBlur?.({} as TextInputBlurEvent);
  };

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <Host colorScheme={resolvedMode} matchContents={{ vertical: true }} style={[styles.host, inputProps.style as StyleProp<ViewStyle>]}>
        <TextInput
          value={text}
          autoCapitalize={inputProps.autoCapitalize}
          autoCorrect={inputProps.autoCorrect}
          autoFocus={inputProps.autoFocus}
          keyboardType={inputProps.keyboardType}
          maxLength={inputProps.maxLength}
          multiline={inputProps.multiline}
          numberOfLines={inputProps.numberOfLines}
          returnKeyType={inputProps.returnKeyType}
          placeholder={inputProps.placeholder}
          placeholderTextColor={palette.muted}
          testID={inputProps.testID}
          onBlur={() => emitFocus(false)}
          onFocus={() => emitFocus(true)}
          onChangeText={inputProps.onChangeText}
          onSubmitEditing={(submittedValue) => inputProps.onSubmitEditing?.({ nativeEvent: { text: submittedValue } } as never)}
          style={{ width: '100%', height: inputProps.multiline ? 88 : controlHeight.md, paddingHorizontal: inputProps.multiline ? 16 : 18, paddingVertical: 10, borderWidth: 1, borderRadius: inputProps.multiline ? radius.textArea : radius.input, borderColor: error ? colors.error : focused ? palette.brandIcon : palette.border, backgroundColor: palette.surface }}
          textStyle={{ fontFamily: fontFamily.regular, color: palette.text, fontSize: textSize.input.fontSize }}
        />
      </Host>
      {error && <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 5 },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
  host: { width: '100%' },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
});
