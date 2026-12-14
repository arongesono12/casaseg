import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Send } from '@/components/ui/icons';
import { actionGradient, colors, fontFamily, radius, textSize } from '@/constants/theme';
import { onBrandRipple } from '@/lib/press-feedback';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

// En Android fija el alto: con 1, un texto largo solo dejaba ver su última línea. Sin él crece hasta `maxHeight`.
const COMPOSER_LINES = Platform.OS === 'web' ? 1 : undefined;

type MessageComposerProps = { value: string; onChange: (value: string) => void; onSend: () => void; canSend: boolean; backgroundColor: string };
export function MessageComposer({ value, onChange, onSend, canSend, backgroundColor }: MessageComposerProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  return <View style={[styles.composer, { backgroundColor }]}>
    <AppTextInput accessibilityLabel={t('writeMessage')} value={value} onChangeText={onChange} multiline numberOfLines={COMPOSER_LINES} maxLength={4000} placeholder={t('writeMessage')} placeholderTextColor={palette.textSecondary} style={[styles.input, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.border }]} />
    <Pressable accessibilityRole="button" accessibilityLabel={t('sendMessage')} accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={onSend} android_ripple={onBrandRipple} style={[styles.send, !canSend && styles.disabled]}>
      <LinearGradient colors={actionGradient} style={styles.sendFill}><Send color={colors.onBrand} size={18} /></LinearGradient>
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  composer: { paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  input: { flex: 1, minHeight: 44, maxHeight: 132, borderRadius: radius.image, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 10, ...textSize.input, fontFamily: fontFamily.regular, includeFontPadding: false, textAlignVertical: 'top' },
  send: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sendFill: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
