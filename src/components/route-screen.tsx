import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft } from '@/components/ui/icons';
import { CircleButton, LargeTitle } from '@/components/ui/premium';
import type { ReactNode, RefObject } from 'react';
import { Platform, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdaptiveKeyboardView } from '@/components/adaptive-keyboard-view';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { useWindowSize } from '@/hooks/use-window-size';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { brand, premiumScreenGradient, screenGutter, uiDensity } from '@/constants/theme';

type RouteScreenProps = {
  title: string;
  description: string;
  children?: ReactNode;
  showBack?: boolean;
  /** false oculta el título cuando el contenido ya identifica la pantalla. */
  showHero?: boolean;
  headerContent?: ReactNode;
  maxWidth?: number;
  /** Pantallas de gestión: aprovecha el ancho de tabletas y escritorio. */
  wideContent?: boolean;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  keyboardDismissMode?: ScrollViewProps['keyboardDismissMode'];
  /**
   * Cabecera propia a sangre (sustituye al título). Se dibuja de borde a borde
   * desde el borde superior y debe reservar ella misma el inset superior.
   */
  topContent?: ReactNode;
  /** Posición vertical del contenido dentro del scroll (debajo de la cabecera), para hacer scrollTo a secciones. */
  onContentOffset?: (y: number) => void;
  /** NativeTabs ya aplica el inset inferior en la pestaña Android. */
  bottomInsetHandled?: boolean;
};

/**
 * Pantalla con scroll del rediseño B: botón circular de volver y título grande
 * sobre el fondo del tema. En iOS el área segura queda fuera del scroll:
 * el contenido no invade la barra de estado, que conserva su transparencia.
 */
export function RouteScreen({ title, description, children, showBack = true, showHero = true, headerContent, maxWidth = 720, wideContent = false, scrollRef, keyboardDismissMode, topContent, onContentOffset, bottomInsetHandled = false }: RouteScreenProps) {
  const router = useRouter();
  const { palette, resolvedMode } = useAppTheme();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const { expanded } = useWindowSize();
  const insets = useSafeAreaInsets();
  const back = showBack ? <CircleButton label={t('back')} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/explore')}><ArrowLeft color={palette.text} size={21} /></CircleButton> : undefined;

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <LinearGradient
        colors={resolvedMode === 'dark' ? [brand.dark.background, brand.dark.surface] : premiumScreenGradient}
        locations={resolvedMode === 'dark' ? [0, 1] : [0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />
      <AdaptiveKeyboardView style={styles.safe}>
      <ScrollView
        ref={scrollRef}
        keyboardDismissMode={keyboardDismissMode}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.container, { paddingBottom: CONTENT_PADDING + (bottomInsetHandled ? 0 : insets.bottom) }, !topContent && { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 12 }]}
      >
        {topContent}
        <View style={[styles.content, { maxWidth: wideContent && expanded ? WIDE_MAX_WIDTH : maxWidth }, compact && styles.contentCompact]}>
          {showHero && !topContent
            ? <LargeTitle title={title} description={description} leading={back} accessory={headerContent} />
            : !topContent && back ? <View style={styles.backOnly}>{back}</View> : null}
          <View onLayout={onContentOffset ? (event) => onContentOffset(event.nativeEvent.layout.y) : undefined} style={styles.children}>{children}</View>
        </View>
      </ScrollView>
      </AdaptiveKeyboardView>
      {Platform.OS !== 'ios' ? <StatusBarScrim /> : null}
    </SafeAreaView>
  );
}

const CONTENT_PADDING = 16;
const WIDE_MAX_WIDTH = 1240;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1 },
  content: { flexGrow: 1, width: '100%', alignSelf: 'center', paddingHorizontal: screenGutter.regular, paddingTop: 4, gap: uiDensity.sectionGap },
  contentCompact: { paddingHorizontal: screenGutter.compact, gap: 16 },
  children: { gap: uiDensity.sectionGap },
  backOnly: { alignItems: 'flex-start' },
});
