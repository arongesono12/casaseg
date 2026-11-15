import { useQuery } from '@tanstack/react-query';
import { useProfileId } from '@/features/auth/use-profile-id';
import { fetchOwnerEntitlements, ownerPlanKeys } from '@/features/owner/owner-plan.api';
import { profileSubscriptionTier } from '@/features/profile/subscription-tier';
import { showSuccessToast } from '@/stores/toast-store';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModalSafeArea } from '@/components/modal-safe-area';
import { FormField } from '@/components/form-field';
import { RouteScreen } from '@/components/route-screen';
import { ActivityPanel } from '@/components/profile/activity-panel';
import { ProfileHeaderCard } from '@/components/profile/profile-header-card';
import { ProfileTabs, useProfileSectionLabel, type ProfileTab } from '@/components/profile/profile-tabs';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { ArrowLeft, Building2, Check, CheckCircle2, HomeCheck, Lock, LogOut, ShieldCheck } from '@/components/ui/icons';
import { PremiumButton, SectionTitle, SurfaceCard } from '@/components/ui/premium';
import { actionGradient, colors, controlHeight, fontFamily, radius, textSize, touchTarget, withAlpha, type AppPalette } from '@/constants/theme';
import { useCurrentProfile, useUpdateProfileExtras, useUpdateProfilePhone } from '@/features/auth/use-current-profile';
import { pickAndUploadProfileImage, removeUploadedProfileImage } from '@/features/auth/profile-media';
import { PhoneNumberField, useDetectedCallingCountry } from '@/components/phone-number-field';
import { RecoveryPhoneCard } from '@/components/profile/recovery-phone-card';
import { phoneWithCallingCode, splitPhoneNumber } from '@/features/auth/country-calling-codes';
import { isValidProfilePhone, normalizeProfilePhone } from '@/features/auth/profile-phone';
import { useRecoveryPhone } from '@/features/auth/use-recovery-phone';
import { socialFormFromLinks, socialLinksFromForm, socialNetworks, socialUrlPrefix, type SocialLinksForm, type SocialNetworkKey } from '@/features/profile/social-links';
import { isAdminRole, isOwnerRole } from '@/lib/access-control';
import { onBrandRipple, pressRipple, usesRipple } from '@/lib/press-feedback';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const PROFILE_MAX_WIDTH = 960;

const PROFILE_TABS: readonly ProfileTab[] = ['profile', 'activity', 'contracts', 'payments', 'settings'];
const isProfileTab = (value: unknown): value is ProfileTab => PROFILE_TABS.includes(value as ProfileTab);

const profileCopy = defineCopy({
  es: { myVisits: 'Mis visitas', myVisitsBody: 'Consulta y cancela las visitas que has solicitado.', superadmin: 'Superadministrador', admin: 'Administrador', adminEyebrow: 'Responsabilidad administrativa', adminPanel: 'Panel de administración', adminPanelBody: 'Supervisa usuarios, roles, publicaciones y revisiones pendientes.', saved: 'Tu perfil se ha actualizado correctamente.', saveFailed: 'No pudimos guardar todos los cambios. Comprueba el perfil e inténtalo de nuevo.', personalInfo: 'Información personal', nameRequired: 'Introduce tu nombre.', nameTooShort: 'Introduce al menos 2 caracteres.', fullName: 'Nombre completo', becomeOwner: 'Hazte propietario', becomeOwnerBody: 'Solicita publicar tus viviendas en CasasEG.' },
  fr: { myVisits: 'Mes visites', myVisitsBody: 'Consultez et annulez les visites demandées.', superadmin: 'Super-administrateur', admin: 'Administrateur', adminEyebrow: 'Responsabilité administrative', adminPanel: 'Panneau d’administration', adminPanelBody: 'Supervisez utilisateurs, rôles, annonces et vérifications en attente.', saved: 'Votre profil a bien été mis à jour.', saveFailed: 'Impossible d’enregistrer tous les changements. Vérifiez votre profil et réessayez.', personalInfo: 'Informations personnelles', nameRequired: 'Saisissez votre nom.', nameTooShort: 'Saisissez au moins 2 caractères.', fullName: 'Nom complet', becomeOwner: 'Devenez propriétaire', becomeOwnerBody: 'Demandez à publier vos logements sur CasasEG.' },
  en: { myVisits: 'My visits', myVisitsBody: 'Review and cancel the visits you requested.', superadmin: 'Super administrator', admin: 'Administrator', adminEyebrow: 'Admin responsibility', adminPanel: 'Admin dashboard', adminPanelBody: 'Oversee users, roles, listings and pending reviews.', saved: 'Your profile has been updated.', saveFailed: 'We could not save every change. Check your profile and try again.', personalInfo: 'Personal information', nameRequired: 'Enter your name.', nameTooShort: 'Enter at least 2 characters.', fullName: 'Full name', becomeOwner: 'Become an owner', becomeOwnerBody: 'Apply to list your homes on CasasEG.' },
});

const detailsCopy = defineCopy({
  es: { edit: 'Editar perfil', email: 'Correo electrónico', phone: 'Número de teléfono', phoneMissing: 'Sin añadir', phoneInvalid: 'Introduce un número válido de 7 a 15 cifras.', cancel: 'Cancelar', loading: 'Cargando información personal…', unavailable: 'No pudimos cargar tu información personal.', retry: 'Reintentar' },
  fr: { edit: 'Modifier le profil', email: 'E-mail', phone: 'Numéro de téléphone', phoneMissing: 'Non renseigné', phoneInvalid: 'Saisissez un numéro valide de 7 à 15 chiffres.', cancel: 'Annuler', loading: 'Chargement des informations personnelles…', unavailable: 'Impossible de charger vos informations personnelles.', retry: 'Réessayer' },
  en: { edit: 'Edit profile', email: 'Email', phone: 'Phone number', phoneMissing: 'Not added', phoneInvalid: 'Enter a valid number with 7 to 15 digits.', cancel: 'Cancel', loading: 'Loading personal information…', unavailable: 'We could not load your personal information.', retry: 'Retry' },
});

const mediaCopy = defineCopy({
  es: { changeAvatar: 'Cambiar foto', changeCover: 'Cambiar portada', updating: 'Actualizando…', failed: 'No pudimos actualizar la imagen.', about: 'Sobre mí', website: 'Sitio web', social: 'Redes sociales', socialHint: 'Escribe solo tu nombre de usuario; al guardar completamos el enlace.', usernamePlaceholder: 'usuario', websitePlaceholder: 'tusitio.com', socialFieldInvalid: 'Escribe solo tu usuario o pega un enlace de esta red.', socialInvalid: 'Revisa las redes sociales marcadas.' },
  fr: { changeAvatar: 'Changer la photo', changeCover: 'Changer la couverture', updating: 'Mise à jour…', failed: 'Impossible de modifier l’image.', about: 'À propos', website: 'Site web', social: 'Réseaux sociaux', socialHint: 'Saisissez seulement votre nom d’utilisateur ; le lien est complété à l’enregistrement.', usernamePlaceholder: 'utilisateur', websitePlaceholder: 'votresite.com', socialFieldInvalid: 'Saisissez seulement votre nom d’utilisateur ou collez un lien de ce réseau.', socialInvalid: 'Vérifiez les réseaux sociaux signalés.' },
  en: { changeAvatar: 'Change photo', changeCover: 'Change cover', updating: 'Updating…', failed: 'Could not update the image.', about: 'About me', website: 'Website', social: 'Social links', socialHint: 'Type just your username; we complete the link when you save.', usernamePlaceholder: 'username', websitePlaceholder: 'yoursite.com', socialFieldInvalid: 'Type just your username or paste a link from this network.', socialInvalid: 'Check the highlighted social links.' },
});

export default function ProfileScreen() {
  const { user, role, isRoleLoading, roleError, signOut, updateProfileName } = useAuth();
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(profileCopy);
  const media = useCopy(mediaCopy);
  const details = useCopy(detailsCopy);
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 760 && fontScale <= 1.3;
  const profile = useCurrentProfile();
  const profileId = useProfileId();
  const subscription = useQuery({ queryKey: ownerPlanKeys.entitlements(profileId ?? 'none'), queryFn: fetchOwnerEntitlements, enabled: Boolean(profileId) && isOwnerRole(role) });
  const subscriptionLoading = isRoleLoading || (isOwnerRole(role) && (profileId ? subscription.isPending : profile.isLoading));
  const subscriptionTier = isRoleLoading || roleError ? undefined : !isOwnerRole(role) ? 'free' as const : subscription.data ? profileSubscriptionTier(subscription.data) : undefined;
  const updatePhone = useUpdateProfilePhone();
  const updateExtras = useUpdateProfileExtras();
  const savedPhone = profile.data?.phone ?? null;
  const recovery = useRecoveryPhone(savedPhone);
  const insets = useSafeAreaInsets();
  const profileScrollRef = useRef<ScrollViewInstance>(null);
  const [editing, setEditing] = useState(false);
  const [mediaSaving, setMediaSaving] = useState<'avatars' | 'covers' | null>(null);
  const [mediaError, setMediaError] = useState<string>();
  // `?tab=payments` llega desde las notificaciones de pago (notificationRoute).
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: string }>();
  const routeTab = isProfileTab(requestedTab) ? requestedTab : 'profile';
  const [selection, setSelection] = useState<{ route: string | undefined; tab: ProfileTab }>(() => ({ route: requestedTab, tab: routeTab }));
  const tab = selection.route === requestedTab ? selection.tab : routeTab;
  const sectionLabel = useProfileSectionLabel(tab);

  // Links within a section must reveal their destination above the profile.
  useFocusEffect(useCallback(() => () => {
    setSelection({ route: requestedTab, tab: 'profile' });
  }, [requestedTab]));

  if (!user) return <Redirect href="/(auth)/login" />;
  // Keep notification links and bookmarks to the former profile sections working.
  if (tab === 'contracts') return <Redirect href="/owner/contracts" />;
  if (tab === 'payments') return <Redirect href="/owner/payments" />;

  // El formulario solo existe en «Información personal»: salir de ella cancela la edición.
  const changeTab = (next: ProfileTab) => {
    setEditing(false);
    setMediaError(undefined);
    setSelection({ route: requestedTab, tab: next });
  };
  const signOutButton = (
    <Pressable accessibilityRole="button" accessibilityLabel={t('signOut')} android_ripple={pressRipple} onPress={() => void signOut()} style={({ pressed }) => [styles.signOut, { backgroundColor: `${colors.error}0E`, borderColor: `${colors.error}26` }, pressed && !usesRipple && styles.pressed]}>
      <LogOut color={colors.error} size={17} />
      <Text style={[styles.signOutText, { color: palette.errorText }]}>{t('signOut')}</Text>
    </Pressable>
  );

  const roleLabel = isRoleLoading ? t('verifyingRole') : role === 'owner' ? t('owner') : role === 'client' ? t('client') : role === 'superadmin' ? copy.superadmin : role === 'admin' ? copy.admin : t('roleUnavailable');
  const roleTone = isAdminRole(role) ? colors.primary : isOwnerRole(role) ? colors.brand : role === 'client' ? colors.success : palette.muted;
  const RoleIcon = isAdminRole(role) ? ShieldCheck : isOwnerRole(role) ? Building2 : role === 'client' ? HomeCheck : Lock;
  const saveProfile = async ({ name, phone, about, socialLinks }: { name: string; phone: string | null; about: string; socialLinks: Record<string, string> }) => {
    if (phone !== savedPhone) {
      await updatePhone(phone);
      // El número anterior no debe seguir recibiendo el SMS de recuperación.
      await recovery?.removeStalePhones(phone);
    }
    if (name !== user.name.trim()) await updateProfileName(name);
    await updateExtras({ about: about.trim() || null, socialLinks });
  };
  const chooseProfileImage = async (kind: 'avatars' | 'covers') => {
    if (!editing || mediaSaving || !profile.data?.id) return;
    setMediaError(undefined);
    setMediaSaving(kind);
    let uploaded: { url: string; path: string } | null = null;
    try {
      uploaded = await pickAndUploadProfileImage(profile.data.id, kind);
      if (uploaded) await updateExtras(kind === 'avatars' ? { avatar: uploaded.url } : { coverPicture: uploaded.url });
    } catch (cause) {
      if (uploaded?.path) await removeUploadedProfileImage(uploaded.path).catch(() => undefined);
      setMediaError(cause instanceof Error ? cause.message : media.failed);
    } finally {
      setMediaSaving(null);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={0} style={styles.screen}>
      <RouteScreen
      scrollRef={profileScrollRef}
      keyboardDismissMode="on-drag"
      title={t('profile')}
      description={t('profileSubtitle')}
      showBack={false}
      showHero={false}
      maxWidth={PROFILE_MAX_WIDTH}
      bottomInsetHandled={Platform.OS === 'android'}
      topContent={(
        <ProfileHeaderCard
          subscriptionTier={subscriptionTier}
          subscriptionLoading={subscriptionLoading}
          name={user.name}
          email={user.email}
          avatar={profile.data?.avatar ?? user.avatar}
          profile={profile.data}
          profileLoading={profile.isLoading}
          roleLabel={roleLabel}
          roleTone={roleTone}
          roleIcon={RoleIcon}
          palette={palette}
          wide={wide}
          topInset={Platform.OS === 'ios' ? 0 : insets.top}
          contentMaxWidth={PROFILE_MAX_WIDTH}
          editLabel={details.edit}
          canEdit={Boolean(profile.data)}
          onEdit={() => { setEditing(true); setMediaError(undefined); }}
          onOpenSettings={() => changeTab('settings')}
          editing={editing && Boolean(profile.data)}
          mediaSaving={mediaSaving}
          avatarEditLabel={media.changeAvatar}
          coverEditLabel={media.changeCover}
          onChangeAvatar={() => void chooseProfileImage('avatars')}
          onChangeCover={() => void chooseProfileImage('covers')}
        />
      )}
    >
      {mediaError ? <Text accessibilityRole="alert" style={[styles.formNotice, { color: palette.errorText }]}>{mediaError}</Text> : null}
      {roleError ? (
        <View style={[styles.roleWarning, { backgroundColor: `${colors.error}0E`, borderColor: `${colors.error}26` }]}>
          <Lock color={colors.error} size={20} />
          <View style={styles.trustCopy}>
            <Text style={[styles.trustTitle, { color: palette.text }]}>{t('roleCheckFailed')}</Text>
            <Text style={[styles.trustDescription, { color: palette.textSecondary }]}>{t('roleCheckFailedBody')}</Text>
          </View>
        </View>
      ) : null}

        <>
          <ProfileDetailsForm
            key={user.id}
            initialName={user.name}
            email={user.email}
            initialPhone={profile.data?.phone ?? ''}
            initialAbout={profile.data?.about ?? ''}
            initialSocialLinks={profile.data?.socialLinks ?? {}}
            profileLoading={!profile.data && !profile.isError && !profile.isSuccess}
            profileUnavailable={!profile.data && (profile.isError || profile.isSuccess)}
            onRetry={() => void profile.refetch()}
            onSave={saveProfile}
            editing={editing}
            onEditingChange={(next) => {
              setEditing(next);
              setMediaError(undefined);
              if (next) requestAnimationFrame(() => profileScrollRef.current?.scrollTo({ y: 0, animated: true }));
            }}
            mediaSaving={Boolean(mediaSaving)}
            palette={palette}
            wide={wide}
          />

          <ProfileTabs onChange={changeTab} />

          {/* Solo un número internacional (E.164) puede verificarse por SMS en Clerk. */}
          {recovery && savedPhone && isValidProfilePhone(savedPhone) && !editing ? (
            <RecoveryPhoneCard key={savedPhone} phone={savedPhone} recovery={recovery} palette={palette} />
          ) : null}

          {isAdminRole(role) ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/admin' as Href)} android_ripple={onBrandRipple} style={({ pressed }) => [styles.ownerCta, pressed && !usesRipple && styles.pressed]}>
              <LinearGradient colors={actionGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ownerGradient}>
                <View style={styles.ownerCopy}>
                  <View style={styles.ownerEyebrow}><ShieldCheck color={colors.onBrandMuted} size={15} /><Text style={styles.ownerEyebrowText}>{copy.adminEyebrow}</Text></View>
                  <Text style={styles.ownerTitle}>{copy.adminPanel}</Text>
                  <Text style={styles.ownerDescription}>{copy.adminPanelBody}</Text>
                </View>
              </LinearGradient>
            </Pressable>
          ) : null}

          {signOutButton}
        </>

      {Platform.OS !== 'android' && <View style={styles.tabSpacer} />}
      </RouteScreen>
      <Modal visible={tab !== 'profile'} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => changeTab('profile')}>
        <ModalSafeArea backgroundColor={palette.background}>
          <View style={[styles.modalHeader, { borderColor: palette.border }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={() => changeTab('profile')} style={[styles.modalBack, { backgroundColor: palette.subtle }]}>
              <ArrowLeft color={palette.text} size={22} />
            </Pressable>
            <Text accessibilityRole="header" style={[styles.modalTitle, { color: palette.text }]}>{sectionLabel}</Text>
          </View>
          <ScrollView key={tab} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalContent}>
      {tab === 'activity' ? <ActivityPanel role={role} /> : null}

      {tab === 'settings' ? (
        <>
          <SectionTitle title={t('settings')} detail={t('settingsSubtitle')} />
          <SettingsPanel />
          {signOutButton}
        </>
      ) : null}
          </ScrollView>
        </ModalSafeArea>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ProfileDetailsForm({
  initialName,
  email,
  initialPhone,
  initialAbout,
  initialSocialLinks,
  profileLoading,
  profileUnavailable,
  onRetry,
  onSave,
  editing,
  onEditingChange,
  mediaSaving,
  palette,
  wide,
}: {
  initialName: string;
  email: string;
  initialPhone: string;
  initialAbout: string;
  initialSocialLinks: Record<string, string>;
  profileLoading: boolean;
  profileUnavailable: boolean;
  onRetry: () => void;
  onSave: (values: { name: string; phone: string | null; about: string; socialLinks: Record<string, string> }) => Promise<void>;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  mediaSaving: boolean;
  palette: AppPalette;
  wide: boolean;
}) {
  const { t } = useI18n();
  const copy = useCopy(profileCopy);
  const details = useCopy(detailsCopy);
  const media = useCopy(mediaCopy);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string }>();
  const [invalidSocial, setInvalidSocial] = useState<SocialNetworkKey[]>([]);
  const detectedCountry = useDetectedCallingCountry();
  // El valor del formulario debe coincidir con lo que enseña el desplegable: un
  // número antiguo sin prefijo se completa con el país detectado.
  const initialValues = useCallback(() => {
    const { country, nationalNumber } = splitPhoneNumber(initialPhone, detectedCountry);
    return { name: initialName, phone: phoneWithCallingCode(country, nationalNumber), about: initialAbout, ...socialFormFromLinks(initialSocialLinks) };
  }, [initialPhone, detectedCountry, initialName, initialAbout, initialSocialLinks]);
  const { control, handleSubmit, reset, formState: { isSubmitting } } = useForm<{ name: string; phone: string; about: string } & SocialLinksForm>({
    defaultValues: initialValues(),
  });

  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing && !wasEditing.current) {
      reset(initialValues());
      setFeedback(undefined);
      setInvalidSocial([]);
    }
    wasEditing.current = editing;
  }, [editing, initialValues, reset]);

  const cancelEditing = () => {
    Keyboard.dismiss();
    reset(initialValues());
    setFeedback(undefined);
    setInvalidSocial([]);
    onEditingChange(false);
  };

  const submit = handleSubmit(async ({ name, phone, about, ...socialForm }) => {
    Keyboard.dismiss();
    setFeedback(undefined);
    const { links, invalid } = socialLinksFromForm(socialForm);
    setInvalidSocial(invalid);
    if (invalid.length) {
      setFeedback({ tone: 'error', message: media.socialInvalid });
      return;
    }
    try {
      await onSave({ name: name.trim(), phone: normalizeProfilePhone(phone), about, socialLinks: links as Record<string, string> });
      onEditingChange(false);
      showSuccessToast(copy.saved);
    } catch {
      setFeedback({ tone: 'error', message: copy.saveFailed });
    }
  });

  if (!editing && !profileLoading && !profileUnavailable && !feedback) return null;

  return (
    <SurfaceCard style={styles.profileForm}>
      {editing ? <View style={styles.profileFormHeading}>
        <Text accessibilityRole="header" style={[styles.profileFormTitle, { color: palette.text }]}>{copy.personalInfo}</Text>
        {editing ? (
          <Pressable accessibilityRole="button" accessibilityLabel={details.cancel} disabled={isSubmitting || mediaSaving} android_ripple={pressRipple} onPress={cancelEditing} style={({ pressed }) => [styles.editButton, { backgroundColor: palette.subtle }, pressed && !usesRipple && styles.pressed]}>
            <Text style={[styles.editButtonText, { color: palette.textSecondary }]}>{details.cancel}</Text>
          </Pressable>
        ) : null}
      </View> : null}

      {profileLoading ? <Text style={[styles.formNotice, { color: palette.textSecondary }]}>{details.loading}</Text> : null}
      {profileUnavailable ? (
        <View style={styles.unavailable}>
          <Text style={[styles.formNotice, { color: palette.textSecondary }]}>{details.unavailable}</Text>
          <PremiumButton label={details.retry} variant="secondary" onPress={onRetry} style={styles.retryButton} />
        </View>
      ) : null}

      {editing ? (
        <>
          <View style={[styles.formFields, wide && styles.formFieldsWide]}>
            <View style={styles.formField}>
              <Controller
                control={control}
                name="name"
                rules={{ required: copy.nameRequired, validate: (value) => value.trim().length >= 2 || copy.nameTooShort }}
                render={({ field, fieldState }) => (
                  <FormField
                    label={copy.fullName}
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                    textContentType="name"
                    value={field.value}
                    onBlur={field.onBlur}
                    onChangeText={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </View>
            <View style={styles.formField}>
              <Controller
                control={control}
                name="phone"
                rules={{ validate: (value) => isValidProfilePhone(value) || details.phoneInvalid }}
                render={({ field, fieldState }) => (
                  <PhoneNumberField
                    label={details.phone}
                    initialValue={initialPhone}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </View>
          </View>
          <View style={[styles.emailReadOnly, { backgroundColor: palette.subtle }]}>
            <Text style={[styles.infoLabel, { color: palette.muted }]}>{details.email}</Text>
            <Text selectable style={[styles.infoValue, { color: palette.textSecondary }]}>{email}</Text>
          </View>
          <Controller control={control} name="about" render={({ field }) => <FormField label={media.about} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} multiline numberOfLines={3} maxLength={500} />} />
          <Text style={[styles.infoLabel, { color: palette.muted }]}>{media.social}</Text>
          <Text style={[styles.formNotice, { color: palette.textSecondary }]}>{media.socialHint}</Text>
          {socialNetworks.map(({ key, label }) => (
            <Controller
              key={key}
              control={control}
              name={key}
              render={({ field }) => (
                <FormField
                  label={key === 'website' ? media.website : `${label} · ${socialUrlPrefix[key]}`}
                  placeholder={key === 'website' ? media.websitePlaceholder : media.usernamePlaceholder}
                  value={field.value}
                  onChangeText={(value) => {
                    field.onChange(value);
                    setInvalidSocial((current) => current.filter((item) => item !== key));
                  }}
                  onBlur={field.onBlur}
                  error={invalidSocial.includes(key) ? media.socialFieldInvalid : undefined}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType={key === 'website' ? 'url' : 'default'}
                  maxLength={240}
                />
              )}
            />
          ))}
        </>
      ) : null}

      {feedback ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.feedback,
            {
              backgroundColor: feedback.tone === 'success' ? `${colors.success}10` : `${colors.error}10`,
              borderColor: feedback.tone === 'success' ? `${colors.success}30` : `${colors.error}30`,
            },
          ]}
        >
          {feedback.tone === 'success' ? <CheckCircle2 color={colors.success} size={19} /> : <Lock color={colors.error} size={19} />}
          <Text selectable style={[styles.feedbackText, { color: feedback.tone === 'success' ? colors.success : colors.error }]}>{feedback.message}</Text>
        </View>
      ) : null}
      {editing ? (
        <View style={styles.formActions}>
          <PremiumButton label={isSubmitting ? t('saving') : t('saveChanges')} icon={Check} loading={isSubmitting} disabled={mediaSaving} onPress={() => void submit()} style={styles.saveButton} />
        </View>
      ) : null}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  modalBack: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  modalTitle: { flex: 1, ...textSize.xl, fontFamily: fontFamily.bold },
  modalContent: { width: '100%', maxWidth: PROFILE_MAX_WIDTH, alignSelf: 'center', padding: 14, gap: 16, paddingBottom: 32 },
  profileForm: { padding: 16, gap: 12 },
  profileFormHeading: { minHeight: 38, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  profileFormTitle: { minWidth: 0, flexShrink: 1, ...textSize.xl, fontFamily: fontFamily.bold, letterSpacing: -0.3 },
  editButton: { maxWidth: '100%', minHeight: touchTarget, borderRadius: radius.pill, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  editButtonText: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold, textAlign: 'center' },
  infoLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  infoValue: { minWidth: 0, flexShrink: 1, ...textSize.md, fontFamily: fontFamily.semibold },
  emailReadOnly: { borderRadius: radius.md, padding: 16, gap: 4 },
  formNotice: { ...textSize.sm, fontFamily: fontFamily.regular },
  unavailable: { gap: 12 },
  retryButton: { maxWidth: 200 },
  formFields: { gap: 14 },
  formFieldsWide: { flexDirection: 'row' },
  formField: { flex: 1, minWidth: 0 },
  formActions: { width: '100%', maxWidth: 320, gap: 10 },
  feedback: { minHeight: 46, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  feedbackText: { flex: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  saveButton: { width: '100%' },
  roleWarning: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  trustCopy: { flex: 1, gap: 3 },
  trustTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  trustDescription: { fontFamily: fontFamily.regular, ...textSize.sm },
  ownerCta: { borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', boxShadow: `0 14px 30px ${withAlpha(colors.brand, 0.20)}` },
  ownerGradient: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 16 },
  ownerCopy: { flex: 1, minWidth: 0, gap: 8 },
  ownerEyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ownerEyebrowText: { minWidth: 0, flexShrink: 1, color: colors.onBrandMuted, ...textSize.xs, fontFamily: fontFamily.semibold },
  ownerTitle: { color: 'white', ...textSize.lg, fontFamily: fontFamily.extrabold },
  ownerDescription: { fontFamily: fontFamily.regular, color: colors.onBrandMuted, ...textSize.sm },
  signOut: { maxWidth: '100%', minHeight: controlHeight.lg, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, borderCurve: 'continuous', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' },
  signOutText: { minWidth: 0, flexShrink: 1, textAlign: 'center', ...textSize.md, fontFamily: fontFamily.bold },
  pressed: { opacity: 0.76, transform: [{ scale: 0.992 }] },
  tabSpacer: { height: 12 },
});
