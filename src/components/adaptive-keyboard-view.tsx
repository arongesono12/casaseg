import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, type StyleProp, type ViewStyle } from 'react-native';

type AdaptiveKeyboardViewProps = PropsWithChildren<{
  keyboardVerticalOffset?: number;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Keeps focused fields and composers visible with equivalent behavior on both
 * native platforms. Both need padding: Android draws edge to edge, so the window
 * is no longer resized by adjustResize and the keyboard would cover the field.
 * If a device does resize it, the measured overlap is zero and nothing is added.
 */
export function AdaptiveKeyboardView({ children, keyboardVerticalOffset = 0, style }: AdaptiveKeyboardViewProps) {
  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS !== 'web'}
      keyboardVerticalOffset={keyboardVerticalOffset}
      style={style}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
