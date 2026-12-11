import { Platform, StyleSheet, View } from 'react-native';

import { AppleAuthButton } from '@/components/apple-auth-button';
import { GoogleAuthButton } from '@/components/google-auth-button';
import type { OAuthProvider } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

type Props = {
  /** `signIn` en el login, `signUp` en el registro: cambia solo el texto en Android. */
  intent: 'signIn' | 'signUp';
  pending: OAuthProvider | null;
  disabled?: boolean;
  onPress: (provider: OAuthProvider) => void;
};

/**
 * Botones de Google y Apple del login y el registro. Android muestra solo
 * Google a todo el ancho; iOS (y web) muestra Google y Apple lado a lado.
 */
export function OAuthButtons({ intent, pending, disabled = false, onPress }: Props) {
  const { palette, resolvedMode } = useAppTheme();
  const { t } = useI18n();
  const android = Platform.OS === 'android';
  const locked = disabled || pending !== null;

  const googleLabel = pending === 'google'
    ? (android ? t('oauthConnecting', { provider: 'Google' }) : t('oauthConnectingShort'))
    : android ? t(intent === 'signUp' ? 'continueWithGoogle' : 'signInWithGoogle') : 'Google';
  const appleLabel = pending === 'apple' ? t('oauthConnectingShort') : 'Apple';

  const shared = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    colorScheme: resolvedMode,
    textColor: palette.text,
  } as const;

  return (
    <View style={[styles.buttons, !android && styles.row]}>
      <View style={!android && styles.cell}>
        <GoogleAuthButton
          {...shared}
          accessibilityLabel={t(intent === 'signUp' ? 'continueWithGoogle' : 'signInWithGoogle')}
          disabled={locked}
          label={googleLabel}
          loading={pending === 'google'}
          onPress={() => onPress('google')}
        />
      </View>
      {!android ? (
        <View style={styles.cell}>
          <AppleAuthButton
            {...shared}
            accessibilityLabel={t(intent === 'signUp' ? 'continueWithApple' : 'signInWithApple')}
            disabled={locked}
            label={appleLabel}
            loading={pending === 'apple'}
            onPress={() => onPress('apple')}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: 10 },
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
});
