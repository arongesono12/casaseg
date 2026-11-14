import { ToastHost } from '@/components/toast-host';
import type { PropsWithChildren } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

/** A native modal has its own safe-area frame, which can change on rotation. */
export function ModalSafeArea({ children, backgroundColor }: PropsWithChildren<{ backgroundColor: string }>) {
  return (
    <SafeAreaProvider style={[styles.frame, { backgroundColor }]}>
      <SafeAreaView style={styles.content} edges={['top', 'bottom', 'left', 'right']}>
        {children}
        <ToastHost priority={1} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { flex: 1, paddingTop: Platform.OS === 'ios' ? 12 : 0 },
});
