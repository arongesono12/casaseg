import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { z } from 'zod';
import { AdaptiveKeyboardView } from '@/components/adaptive-keyboard-view';
import { AuthSessionOverlay } from '@/components/auth-session-overlay';
import { FormField } from '@/components/form-field';
import { NativeActionButton } from '@/components/native-action-button';
import { OAuthButtons } from '@/components/oauth-buttons';
import { PhoneNumberField } from '@/components/phone-number-field';
import { ArrowLeft, Check, Eye, EyeOff, ShieldCheck } from '@/components/ui/icons';
import { colors, fontFamily, radius, screenGutter, textSize, touchTarget, typography } from '@/constants/theme';
import { registerSchema } from '@/features/auth/auth.schemas';
import { oauthProviderName, useOAuthSignIn } from '@/features/auth/use-oauth-sign-in';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

type RegisterValues = z.infer<typeof registerSchema>;

const consentCopy = defineCopy({
  es: { beforeTerms: 'He leído y acepto los ', beforePrivacy: ' y la ', privacy: 'Política de privacidad', oauthBeforeTerms: 'Al continuar, aceptas los ' },
  fr: { beforeTerms: 'J’ai lu et j’accepte les ', beforePrivacy: ' et la ', privacy: 'Politique de confidentialité', oauthBeforeTerms: 'En continuant, vous acceptez les ' },
  en: { beforeTerms: 'I have read and accept the ', beforePrivacy: ' and the ', privacy: 'Privacy Policy', oauthBeforeTerms: 'By continuing, you accept the ' },
});

export default function RegisterScreen() {
  const { signUp } = useAuth();
  // Se llega aquí desde el login cuando ese correo no tiene cuenta: volver a
  // pedirlo sería reclamar dos veces el mismo dato.
  const { email: emailInicial } = useLocalSearchParams<{ email?: string }>();
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const consent = useCopy(consentCopy);
  const consentLabel = `${consent.beforeTerms}${t('termsAndConditions')}${consent.beforePrivacy}${consent.privacy}.`;
  const [submitError, setSubmitError] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const { height, width, fontScale } = useWindowDimensions();
  const compact = height < 760 || width < 380;
  const stackedRoles = width < 360 || fontScale >= 1.5;
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: emailInicial ?? '', phone: '', password: '', role: 'client', acceptedTerms: false },
  });
  const rolElegido = useWatch({ control, name: 'role' });
  // Con Google o Apple, el tipo de cuenta elegido viaja como requestedRole,
  // igual que en el registro por correo.
  const oauth = useOAuthSignIn({ requestedRole: rolElegido, onSignedIn: () => router.replace('/(tabs)/explore') });
  const oauthBusy = oauth.pending !== null;

  const submit = handleSubmit(async (values) => {
    try {
      setSubmitError('');
      await signUp({ name: values.name, email: values.email, phone: values.phone, password: values.password, role: values.role });
      router.push({ pathname: '/(auth)/verify', params: { email: values.email } });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('connectionError'));
    }
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
      <AdaptiveKeyboardView style={styles.safe}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, compact && styles.contentCompact]}
        >
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('back')}
              hitSlop={8}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login'))}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <ArrowLeft color={palette.text} size={21} />
            </Pressable>
          </View>

          <View style={styles.heading}>
            <Text style={[styles.title, compact && styles.titleCompact, { color: palette.text }]}>{t('registerTitle')}</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{t('registerSubtitle')}</Text>
          </View>

          <View style={styles.roleSection}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('accountType')}</Text>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <View accessibilityRole="radiogroup" style={[styles.roles, stackedRoles && styles.rolesStacked]}>
                  <RoleCard
                    description={t('clientRoleDescription')}
                    label={t('client')}
                    onPress={() => field.onChange('client')}
                    palette={palette}
                    selected={field.value === 'client'}
                  />
                  <RoleCard
                    description={t('ownerRoleDescription')}
                    label={t('owner')}
                    onPress={() => field.onChange('owner')}
                    palette={palette}
                    selected={field.value === 'owner'}
                  />
                </View>
              )}
            />
          </View>

          <View style={styles.oauthSection}>
            <OAuthButtons intent="signUp" pending={oauth.pending} disabled={isSubmitting} onPress={(provider) => { setSubmitError(''); void oauth.start(provider); }} />
            {oauth.error ? (
              <View accessibilityRole="alert" style={styles.errorBanner}>
                <Text style={[styles.errorText, { color: palette.errorText }]}>{oauth.error}</Text>
                {oauth.browserRetry ? (
                  <Pressable accessibilityRole="button" hitSlop={8} disabled={oauthBusy} onPress={() => void oauth.start(oauth.browserRetry!, { browser: true })}>
                    <Text style={[styles.signInLink, { color: palette.brandText }]}>{t('oauthTryBrowser', { provider: oauthProviderName(oauth.browserRetry) })}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <Text style={[styles.oauthConsent, { color: palette.textSecondary }]}>
              {consent.oauthBeforeTerms}
              <Text accessibilityRole="link" onPress={() => router.push('/legal/terms')} style={[styles.legalLink, { color: palette.brandText }]}>{t('termsAndConditions')}</Text>
              {consent.beforePrivacy}
              <Text accessibilityRole="link" onPress={() => router.push('/legal/privacy')} style={[styles.legalLink, { color: palette.brandText }]}>{consent.privacy}</Text>.
            </Text>
          </View>

          <View accessibilityRole="none" style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
            <Text style={[styles.dividerText, { color: palette.textSecondary }]}>{t('orSignUpWithEmail')}</Text>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
          </View>

          <View style={styles.formFields}>
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <FormField
                  label={t('name')}
                  placeholder={t('namePlaceholder')}
                  autoCapitalize="words"
                  autoComplete="name"
                  returnKeyType="next"
                  textContentType="name"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.name?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="email"
              render={({ field }) => (
                <FormField
                  label={t('email')}
                  placeholder={t('emailPlaceholder')}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType="next"
                  textContentType="emailAddress"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.email?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <PhoneNumberField
                  label={t('phone')}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.phone?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field }) => (
                <FormField
                  label={t('password')}
                  placeholder={t('newPasswordPlaceholder')}
                  autoCapitalize="none"
                  autoComplete="new-password"
                  returnKeyType="done"
                  secureTextEntry={!passwordVisible}
                  textContentType="newPassword"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.password?.message}
                  rightAccessory={(
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={passwordVisible ? t('hidePassword') : t('showPassword')}
                      hitSlop={8}
                      onPress={() => setPasswordVisible((visible) => !visible)}
                      style={styles.eyeButton}
                    >
                      {passwordVisible ? <EyeOff color={palette.textSecondary} size={22} /> : <Eye color={palette.textSecondary} size={22} />}
                    </Pressable>
                  )}
                />
              )}
            />
            <View style={styles.passwordHint}>
              <ShieldCheck color={colors.success} size={16} />
              <Text style={[styles.passwordHintText, { color: palette.textSecondary }]}>{t('passwordRequirement')}</Text>
            </View>
          </View>

          <View style={styles.consentSection}>
            <View style={styles.consentControl}>
              <Controller
                control={control}
                name="acceptedTerms"
                render={({ field }) => (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={consentLabel}
                    accessibilityState={{ checked: field.value }}
                    onPress={() => field.onChange(!field.value)}
                    onBlur={field.onBlur}
                    style={styles.checkboxTouch}
                  >
                    <View style={[styles.checkbox, { borderColor: field.value ? palette.brandIcon : palette.border, backgroundColor: field.value ? palette.brandIcon : 'transparent' }]}>
                      {field.value ? <Check color={colors.onBrand} size={16} /> : null}
                    </View>
                  </Pressable>
                )}
              />
              <Text style={[styles.consentText, { color: palette.text }]}>
                {consent.beforeTerms}
                <Text accessibilityRole="link" onPress={() => router.push('/legal/terms')} style={[styles.legalLink, { color: palette.brandText }]}>{t('termsAndConditions')}</Text>
                {consent.beforePrivacy}
                <Text accessibilityRole="link" onPress={() => router.push('/legal/privacy')} style={[styles.legalLink, { color: palette.brandText }]}>{consent.privacy}</Text>.
              </Text>
            </View>
            {errors.acceptedTerms?.message ? <Text accessibilityRole="alert" style={[styles.consentError, { color: palette.errorText }]}>{errors.acceptedTerms.message}</Text> : null}
          </View>

          {submitError ? <View accessibilityRole="alert" style={styles.errorBanner}><Text style={[styles.errorText, { color: palette.errorText }]}>{submitError}</Text></View> : null}

          <NativeActionButton
            disabled={isSubmitting || oauthBusy}
            label={isSubmitting ? t('creatingAccount') : t('createAccount')}
            onPress={() => void submit()}
            style={styles.primaryShadow}
          />

          <View style={styles.signInRow}>
            <Text style={[styles.signInPrompt, { color: palette.textSecondary }]}>{t('alreadyHaveAccount')}</Text>
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace('/(auth)/login')}><Text style={[styles.signInLink, { color: palette.brandText }]}>{t('signIn')}</Text></Pressable>
          </View>
        </ScrollView>
      </AdaptiveKeyboardView>
      <AuthSessionOverlay visible={oauthBusy} title={t('oauthSignUpTitle')} detail={t('oauthSessionDetail')} />
    </SafeAreaView>
  );
}

function RoleCard({ description, label, onPress, palette, selected }: {
  description: string;
  label: string;
  onPress: () => void;
  palette: ReturnType<typeof useAppTheme>['palette'];
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.role,
        { backgroundColor: selected ? palette.brandSoft : palette.surface, borderColor: selected ? palette.brandIcon : palette.border, borderWidth: selected ? 2 : 1 },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.roleTop}>
        <Text style={[styles.roleTitle, { color: palette.text }]}>{label}</Text>
        <View style={[styles.roleCheck, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: selected ? palette.brandIcon : 'transparent' }]}>
          {selected && <Check color={colors.onBrand} size={12} />}
        </View>
      </View>
      <Text numberOfLines={2} style={[styles.roleDescription, { color: palette.textSecondary }]}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', justifyContent: 'flex-start', paddingHorizontal: screenGutter.regular, paddingVertical: 16, gap: 16 },
  contentCompact: { justifyContent: 'flex-start', paddingHorizontal: screenGutter.compact, paddingVertical: 8, gap: 6 },
  topBar: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  backButton: { width: touchTarget, height: touchTarget, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  heading: { alignItems: 'flex-start', gap: 5, marginBottom: 4 },
  title: { ...textSize.display, fontFamily: fontFamily.semibold, letterSpacing: -0.6, textAlign: 'left' },
  titleCompact: { ...textSize.xxl },
  subtitle: { ...typography.body, textAlign: 'left' },
  roleSection: { gap: 6 },
  sectionTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  roles: { flexDirection: 'row', gap: 9 },
  rolesStacked: { flexDirection: 'column' },
  role: { flex: 1, minWidth: 0, minHeight: 60, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
  roleTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleCheck: { width: 18, height: 18, borderWidth: 1.5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  roleTitle: { flex: 1, minWidth: 0, ...textSize.sm, fontFamily: fontFamily.semibold },
  roleDescription: { fontFamily: fontFamily.regular, marginTop: 3, ...textSize.xs },
  oauthSection: { gap: 8 },
  oauthConsent: { ...typography.bodySmall, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  formFields: { gap: 10 },
  eyeButton: { width: touchTarget, height: touchTarget, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  passwordHint: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: -2 },
  passwordHintText: { flex: 1, ...typography.bodySmall },
  consentSection: { gap: 2 },
  consentControl: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkboxTouch: { width: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 22, height: 22, borderWidth: 1.5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  consentText: { flex: 1, ...typography.body },
  consentError: { marginLeft: touchTarget + 10, fontFamily: fontFamily.semibold, ...textSize.xs },
  errorBanner: { borderWidth: 1, borderColor: 'rgba(239,68,68,0.24)', borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'rgba(239,68,68,0.08)' },
  errorText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  primaryShadow: { borderRadius: radius.pill, boxShadow: 'none' },
  signInRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 5, paddingTop: 2 },
  signInPrompt: { fontFamily: fontFamily.regular, ...textSize.sm },
  signInLink: { ...textSize.sm, fontFamily: fontFamily.semibold, textDecorationLine: 'underline', paddingVertical: 6 },
  legalLink: { fontFamily: fontFamily.semibold, textDecorationLine: 'underline' },
  pressed: { opacity: 0.78 },
});
