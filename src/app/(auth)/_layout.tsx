import { Stack } from 'expo-router/stack';
import { Platform, StyleSheet, View } from 'react-native';

import { AuthSidePanel } from '@/components/auth-side-panel';
import { useWindowSize } from '@/hooks/use-window-size';
import { useAppTheme } from '@/providers/theme-context';

export default function AuthLayout() {
  const { palette } = useAppTheme();
  const { expanded } = useWindowSize();

  return (
    // El formulario mantiene su sitio en el árbol: girar no borra lo escrito.
    <View style={styles.row}>
      {expanded ? <AuthSidePanel /> : null}
      <View style={styles.form}>
        <Stack
          screenOptions={{
            animation: process.env.EXPO_OS === 'android' ? 'fade_from_bottom' : 'default',
            contentStyle: { backgroundColor: palette.background },
            fullScreenGestureEnabled: process.env.EXPO_OS === 'ios',
            gestureEnabled: true,
            headerShown: false,
            keyboardHandlingEnabled: Platform.OS !== 'web',
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  form: { flex: 1, minWidth: 0 },
});
