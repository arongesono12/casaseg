import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Apple } from '@/components/ui/icons';
import { fontFamily, radius, textSize } from '@/constants/theme';

export type AppleAuthButtonProps = {
  accessibilityLabel?: string;
  backgroundColor: string;
  borderColor: string;
  colorScheme: 'light' | 'dark';
  disabled: boolean;
  label: string;
  /** Sustituye el logo por un spinner del mismo tamaño mientras se abre la sesión. */
  loading?: boolean;
  onPress: () => void;
  textColor: string;
};

/**
 * Botón de Apple con la misma forma que el de Google (píldora, superficie y borde
 * del tema). Vive aparte para que la variante de iOS pueda reutilizarlo: desde
 * `apple-auth-button.ios.tsx`, importar `./apple-auth-button` se resolvería a sí mismo.
 */
export function AppleAuthButtonBase({ accessibilityLabel, backgroundColor, borderColor, disabled, label, loading = false, onPress, textColor }: AppleAuthButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        // El botón que carga no se atenúa: es el que la persona está mirando.
        { backgroundColor, borderColor, opacity: disabled && !loading ? 0.5 : 1 },
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
    >
      <View style={styles.icon}>
        {loading ? <ActivityIndicator color={textColor} size="small" /> : <Apple color={textColor} fill={textColor} size={22} />}
      </View>
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    width: '100%',
  },
  icon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
});
