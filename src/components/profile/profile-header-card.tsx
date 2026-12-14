import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Camera, Check, Clock, Crown, Settings, ShieldCheck, Star, UserRound } from '@/components/ui/icons';
import { CoverSocialLinks } from '@/components/profile/cover-social-links';
import { StatusPill, type IconComponent } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { actionGradient, colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { subscriptionBadgeColors } from '@/constants/brand';
import type { ProfileSubscriptionTier } from '@/features/profile/subscription-tier';
import { pressRipple } from '@/lib/press-feedback';
import type { CurrentProfile } from '@/features/auth/use-current-profile';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

const headerCopy = defineCopy({
  es: { phone: 'Teléfono', memberSince: 'Miembro desde', notAdded: 'Sin añadir', verified: 'Verificado', pending: 'Sin verificar', loading: 'Cargando…' },
  fr: { phone: 'Téléphone', memberSince: 'Membre depuis', notAdded: 'Non renseigné', verified: 'Vérifié', pending: 'Non vérifié', loading: 'Chargement…' },
  en: { phone: 'Phone', memberSince: 'Member since', notAdded: 'Not added', verified: 'Verified', pending: 'Unverified', loading: 'Loading…' },
});

const AVATAR_SIZE = 76;
const AVATAR_RING = 3;
const PROFILE_COVER_HEIGHT = 180;

type ProfileHeaderCardProps = {
  subscriptionTier?: ProfileSubscriptionTier;
  subscriptionLoading?: boolean;
  name: string;
  email: string;
  avatar?: string;
  profile?: CurrentProfile | null;
  profileLoading: boolean;
  roleLabel: string;
  roleTone: string;
  roleIcon: IconComponent;
  palette: AppPalette;
  wide: boolean;
  topInset: number;
  contentMaxWidth: number;
  editing: boolean;
  mediaSaving: 'avatars' | 'covers' | null;
  avatarEditLabel: string;
  coverEditLabel: string;
  editLabel: string;
  canEdit: boolean;
  onEdit: () => void;
  onOpenSettings: () => void;
  onChangeAvatar: () => void;
  onChangeCover: () => void;
};

function formatMemberSince(value: string | undefined, locale: string) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function DetailSkeleton({ label }: { label: string }) {
  return <SkeletonGroup label={label}><SkeletonBlock width={104} height={textSize.sm.lineHeight} /></SkeletonGroup>;
}

/** Identidad primero; los datos secundarios quedan en una fila compacta. */
export function ProfileHeaderCard({ subscriptionTier, subscriptionLoading = false, name, email, avatar, profile, profileLoading, roleLabel, roleTone, roleIcon, palette, wide, topInset, contentMaxWidth, editing, mediaSaving, avatarEditLabel, coverEditLabel, onChangeAvatar, onChangeCover, editLabel, canEdit, onEdit, onOpenSettings }: ProfileHeaderCardProps) {
  const { locale, t } = useI18n();
  const { fontScale } = useWindowDimensions();
  const compactDetails = fontScale > 1.3;
  const copy = useCopy(headerCopy);
  const emailVerified = profile?.emailVerified ?? true;
  const badgeIcons = { free: UserRound, normal: ShieldCheck, advanced: Star, premium: Crown };
  const BadgeIcon = subscriptionTier ? badgeIcons[subscriptionTier] : Clock;
  const planLabels = { es: { free: 'Gratis', normal: 'Normal', advanced: 'Avanzado', premium: 'Premium', unavailable: 'Plan no disponible' }, fr: { free: 'Gratuit', normal: 'Normal', advanced: 'Avancé', premium: 'Premium', unavailable: 'Forfait indisponible' }, en: { free: 'Free', normal: 'Normal', advanced: 'Advanced', premium: 'Premium', unavailable: 'Plan unavailable' } };
  const planCopy = planLabels[locale as keyof typeof planLabels] ?? planLabels.es;
  const planLabel = subscriptionLoading ? copy.loading : subscriptionTier ? planCopy[subscriptionTier] : planCopy.unavailable;
  const memberSince = formatMemberSince(profile?.createdAt, locale);

  return (
    <View>
      <View style={[styles.cover, { height: PROFILE_COVER_HEIGHT + topInset }]}>
        {profile?.coverPicture
          ? <Image source={{ uri: profile.coverPicture }} contentFit="cover" cachePolicy="disk" transition={180} style={StyleSheet.absoluteFill} />
          : <LinearGradient colors={actionGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
        {editing ? (
          <Pressable accessibilityRole="button" accessibilityLabel={coverEditLabel} disabled={Boolean(mediaSaving)} onPress={onChangeCover} style={styles.coverEditTarget}>
            <View style={styles.coverEditBadge}>
              {mediaSaving === 'covers' ? <ActivityIndicator color="white" size="small" /> : <Camera color="white" size={16} />}
              <Text style={styles.coverEditText}>{coverEditLabel}</Text>
            </View>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings')}
          onPress={onOpenSettings}
          android_ripple={{ color: 'rgba(255,255,255,0.20)' }}
          style={({ pressed }) => [styles.settingsButton, { top: topInset + 12, opacity: pressed ? 0.75 : 1 }]}
        >
          <Settings color="white" size={20} />
        </Pressable>
      </View>

      <View style={[styles.body, { maxWidth: contentMaxWidth }]}>
        <View style={styles.topLine}>
          <View style={[styles.avatarRing, { backgroundColor: palette.background }]}>
            <UserAvatar name={name} uri={avatar} size={AVATAR_SIZE} />
            <View accessible accessibilityLabel={planLabel} style={[styles.verifiedDot, editing && styles.verifiedDotEditing, { backgroundColor: subscriptionTier ? subscriptionBadgeColors[subscriptionTier] : subscriptionBadgeColors.free, borderColor: palette.background }]}>
              {subscriptionLoading ? <ActivityIndicator color="white" size={12} /> : <BadgeIcon color="white" size={13} />}
            </View>
            {editing ? (
              <Pressable accessibilityRole="button" accessibilityLabel={avatarEditLabel} disabled={Boolean(mediaSaving)} onPress={onChangeAvatar} style={styles.avatarEditTarget}>
                <View style={styles.avatarEditBadge}>
                  {mediaSaving === 'avatars' ? <ActivityIndicator color="white" size="small" /> : <Camera color="white" size={16} />}
                </View>
              </Pressable>
            ) : null}
          </View>
          {canEdit && !editing ? (
            <Pressable accessibilityRole="button" accessibilityLabel={editLabel} hitSlop={{ top: 7, bottom: 7, left: 4, right: 4 }} onPress={onEdit} android_ripple={pressRipple} style={({ pressed }) => [styles.editButton, { backgroundColor: palette.brandSoft, opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.editText, { color: palette.brandText }]}>{editLabel}</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.identity}>
          <View style={styles.nameLine}>
            <Text selectable style={[styles.name, { color: palette.text }]}>{name}</Text>
            <StatusPill label={roleLabel} tone={roleTone} icon={roleIcon} />
          </View>
          <View style={styles.emailLine}>
            <Text selectable style={[styles.email, { color: palette.textSecondary }]}>{email}</Text>
            {profile ? <View accessible accessibilityLabel={emailVerified ? copy.verified : copy.pending}>{emailVerified ? <Check color={colors.success} size={13} /> : <Clock color={colors.warning} size={13} />}</View> : null}
          </View>
          {profile?.about ? <Text numberOfLines={wide ? 3 : 2} style={[styles.about, { color: palette.textSecondary }]}>{profile.about}</Text> : null}
          {!editing ? <CoverSocialLinks links={profile?.socialLinks} inline /> : null}
        </View>

        <View style={[styles.details, compactDetails && styles.detailsCompact, { borderColor: palette.border }]}>
          <View style={styles.detail}>
            <Text style={[styles.detailLabel, { color: palette.muted }]}>{copy.phone}</Text>
            <View style={styles.detailValueLine}>
              {!profile && profileLoading ? <DetailSkeleton label={copy.loading} /> : <Text selectable style={[styles.detailValue, { color: profile?.phone ? palette.text : palette.textSecondary }]}>{profile?.phone ?? copy.notAdded}</Text>}
            </View>
            {profile?.phone ? <Text style={[styles.phoneStatus, { color: profile.phoneVerified ? colors.success : colors.warning }]}>{profile.phoneVerified ? copy.verified : copy.pending}</Text> : null}
          </View>
          <View style={[styles.detail, styles.memberDetail, compactDetails && styles.memberDetailCompact, { borderColor: palette.border }]}>
            <Text style={[styles.detailLabel, { color: palette.muted }]}>{copy.memberSince}</Text>
            {!profile && profileLoading ? <DetailSkeleton label={copy.loading} /> : <Text style={[styles.detailValue, { color: memberSince ? palette.text : palette.textSecondary }]}>{memberSince ?? '—'}</Text>}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: colors.brand },
  settingsButton: { position: 'absolute', right: 16, width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.52)', overflow: 'hidden' },
  coverEditTarget: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 12, backgroundColor: 'rgba(0,0,0,0.12)' },
  coverEditBadge: { maxWidth: '100%', minHeight: 34, borderRadius: radius.pill, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.62)' },
  coverEditText: { flexShrink: 1, color: 'white', ...textSize.xs, fontFamily: fontFamily.semibold, textAlign: 'center' },
  body: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  topLine: { marginTop: -(AVATAR_SIZE / 2 + AVATAR_RING), flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  avatarRing: { padding: AVATAR_RING, borderRadius: AVATAR_SIZE / 2 + AVATAR_RING },
  avatarEditTarget: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'flex-end', justifyContent: 'flex-end', borderRadius: AVATAR_SIZE / 2 + AVATAR_RING },
  avatarEditBadge: { width: 29, height: 29, borderRadius: 15, backgroundColor: colors.brand, borderWidth: 2, borderColor: 'white', alignItems: 'center', justifyContent: 'center' },
  verifiedDot: { position: 'absolute', right: 2, bottom: 4, width: 24, height: 24, borderRadius: 12, borderWidth: 2, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  verifiedDotEditing: { right: undefined, left: 2 },
  editButton: { maxWidth: '65%', minHeight: 30, paddingVertical: 5, borderRadius: radius.pill, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  editText: { flexShrink: 1, ...textSize.xs, fontFamily: fontFamily.semibold },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  identity: { marginTop: 10, gap: 3 },
  name: { maxWidth: '100%', flexShrink: 1, ...textSize.display, fontFamily: fontFamily.semibold, letterSpacing: -0.4 },
  emailLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  email: { minWidth: 0, flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.medium },
  about: { marginTop: 5, ...textSize.sm, fontFamily: fontFamily.regular },
  details: { marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row' },
  detailsCompact: { flexDirection: 'column', gap: 12 },
  detail: { flex: 1, minWidth: 0, gap: 4 },
  memberDetail: { borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: 16, marginLeft: 16 },
  memberDetailCompact: { borderLeftWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingLeft: 0, paddingTop: 12, marginLeft: 0 },
  detailLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  detailValueLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  detailValue: { minWidth: 0, flexShrink: 1, ...textSize.md, fontFamily: fontFamily.semibold },
  phoneStatus: { ...textSize.xs, fontFamily: fontFamily.semibold },
});
