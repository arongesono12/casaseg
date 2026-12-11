import { router, type Href } from 'expo-router';
import { createElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Bell, Building2, Calendar, ChartLine, ChevronRight, FileText, HelpCircle, Home, Lock, Settings, ShieldCheck, UserRound, type AppIcon,
} from '@/components/ui/icons';
import { UserAvatar } from '@/components/user-avatar';
import { fontFamily, radius, textSize, typography } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

/*
 * Perfil de la referencia (Profile 5.1): avatar, nombre y «Mostrar perfil»;
 * una tarjeta para publicar o gestionar viviendas; y la configuración como
 * lista de filas con icono, separadas por una línea fina.
 */

const menuCopy = defineCopy({
  es: {
    showProfile: 'Mostrar perfil', accountSettings: 'Configuración de la cuenta', support: 'Asistencia', legal: 'Legal',
    personalInfo: 'Información personal', activity: 'Actividad reciente', visits: 'Mis visitas', notifications: 'Notificaciones', settings: 'Ajustes y privacidad',
    help: 'Centro de ayuda', terms: 'Términos de servicio', privacy: 'Política de privacidad', signOut: 'Cerrar sesión',
    hostTitle: 'Gana dinero con tu vivienda', hostBody: 'Publica tu casa o piso en CasasEG.', hostAction: 'Más información',
    ownerTitle: 'Panel de propietario', ownerBody: 'Tus viviendas, solicitudes, contratos y pagos.', ownerAction: 'Abrir panel',
    admin: 'Panel de administración',
  },
  fr: {
    showProfile: 'Afficher le profil', accountSettings: 'Paramètres du compte', support: 'Assistance', legal: 'Mentions légales',
    personalInfo: 'Informations personnelles', activity: 'Activité récente', visits: 'Mes visites', notifications: 'Notifications', settings: 'Paramètres et confidentialité',
    help: 'Centre d’aide', terms: 'Conditions d’utilisation', privacy: 'Politique de confidentialité', signOut: 'Se déconnecter',
    hostTitle: 'Gagnez de l’argent avec votre logement', hostBody: 'Publiez votre maison ou appartement sur CasasEG.', hostAction: 'En savoir plus',
    ownerTitle: 'Espace propriétaire', ownerBody: 'Vos logements, demandes, contrats et paiements.', ownerAction: 'Ouvrir',
    admin: 'Panneau d’administration',
  },
  en: {
    showProfile: 'Show profile', accountSettings: 'Account settings', support: 'Support', legal: 'Legal',
    personalInfo: 'Personal information', activity: 'Recent activity', visits: 'My visits', notifications: 'Notifications', settings: 'Settings and privacy',
    help: 'Help center', terms: 'Terms of service', privacy: 'Privacy policy', signOut: 'Sign out',
    hostTitle: 'Earn money from your home', hostBody: 'List your house or flat on CasasEG.', hostAction: 'Learn more',
    ownerTitle: 'Owner dashboard', ownerBody: 'Your homes, requests, contracts and payments.', ownerAction: 'Open dashboard',
    admin: 'Admin dashboard',
  },
});

export function ProfileSummaryHeader({ name, avatar, roleLabel, topInset, onShowProfile }: { name: string; avatar?: string; roleLabel: string; topInset: number; onShowProfile: () => void }) {
  const { palette } = useAppTheme();
  const copy = useCopy(menuCopy);
  return (
    <View style={[styles.header, { paddingTop: topInset + 24 }]}>
      <UserAvatar name={name} uri={avatar} size={64} onPress={onShowProfile} />
      <Text accessibilityRole="header" numberOfLines={2} style={[typography.display, { color: palette.text }]}>{name}</Text>
      <View style={styles.headerMeta}>
        <Pressable accessibilityRole="button" onPress={onShowProfile} hitSlop={8}>
          <Text style={[styles.link, { color: palette.brandText }]}>{copy.showProfile}</Text>
        </Pressable>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>· {roleLabel}</Text>
      </View>
    </View>
  );
}

type Row = { key: string; icon: AppIcon; label: string; onPress: () => void };

function MenuRows({ title, rows }: { title?: string; rows: Row[] }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.group}>
      {title ? <Text accessibilityRole="header" style={[styles.groupTitle, { color: palette.text }]}>{title}</Text> : null}
      <View>
        {rows.map((row) => (
          <Pressable key={row.key} accessibilityRole="button" accessibilityLabel={row.label} onPress={row.onPress} style={({ pressed }) => [styles.row, { borderBottomColor: palette.border }, pressed && styles.pressed]}>
            {createElement(row.icon, { color: palette.text, size: 24, strokeWidth: 1.6 })}
            <Text style={[styles.rowLabel, { color: palette.text }]}>{row.label}</Text>
            <ChevronRight color={palette.text} size={20} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function ProfileMenu({ isOwner, isAdmin, onPersonalInfo, onActivity, onSettings, onSignOut }: {
  isOwner: boolean; isAdmin: boolean; onPersonalInfo: () => void; onActivity: () => void; onSettings: () => void; onSignOut: () => void;
}) {
  const { palette } = useAppTheme();
  const copy = useCopy(menuCopy);
  const go = (href: string) => () => router.push(href as Href);
  return (
    <View style={styles.menu}>
      <Pressable accessibilityRole="button" onPress={go(isOwner ? '/owner' : '/become-owner')} style={({ pressed }) => [styles.promo, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && styles.pressed]}>
        <View style={styles.promoCopy}>
          <Text style={[styles.promoTitle, { color: palette.text }]}>{isOwner ? copy.ownerTitle : copy.hostTitle}</Text>
          <Text style={[styles.caption, { color: palette.textSecondary }]}>{isOwner ? copy.ownerBody : copy.hostBody}</Text>
          <Text style={[styles.link, { color: palette.brandText }]}>{isOwner ? copy.ownerAction : copy.hostAction}</Text>
        </View>
        <View style={[styles.promoIcon, { backgroundColor: palette.subtle }]}>
          {createElement(isOwner ? Building2 : Home, { color: palette.text, size: 30, strokeWidth: 1.4 })}
        </View>
      </Pressable>

      <MenuRows
        title={copy.accountSettings}
        rows={[
          { key: 'info', icon: UserRound, label: copy.personalInfo, onPress: onPersonalInfo },
          { key: 'activity', icon: ChartLine, label: copy.activity, onPress: onActivity },
          { key: 'visits', icon: Calendar, label: copy.visits, onPress: go('/visits') },
          { key: 'notifications', icon: Bell, label: copy.notifications, onPress: go('/notifications') },
          { key: 'settings', icon: Settings, label: copy.settings, onPress: onSettings },
          ...(isAdmin ? [{ key: 'admin', icon: ShieldCheck, label: copy.admin, onPress: go('/admin') }] : []),
        ]}
      />
      <MenuRows
        title={copy.support}
        rows={[{ key: 'help', icon: HelpCircle, label: copy.help, onPress: go('/legal/help') }]}
      />
      <MenuRows
        title={copy.legal}
        rows={[
          { key: 'terms', icon: FileText, label: copy.terms, onPress: go('/legal/terms') },
          { key: 'privacy', icon: Lock, label: copy.privacy, onPress: go('/legal/privacy') },
        ]}
      />

      <Pressable accessibilityRole="button" onPress={onSignOut} hitSlop={8} style={styles.signOut}>
        <Text style={[styles.link, { color: palette.brandText }]}>{copy.signOut}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  header: { width: '100%', maxWidth: 960, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
  headerMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  link: { ...textSize.md, fontFamily: fontFamily.semibold, textDecorationLine: 'underline' },
  caption: { ...textSize.sm, fontFamily: fontFamily.regular },
  menu: { gap: 32 },
  promo: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderRadius: radius.lg, padding: 16, boxShadow: '0 2px 10px rgba(0,0,0,0.08)' },
  promoCopy: { flex: 1, minWidth: 0, gap: 4 },
  promoTitle: { ...textSize.md, fontFamily: fontFamily.semibold },
  promoIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 4 },
  groupTitle: { ...textSize.xxl, fontFamily: fontFamily.semibold, marginBottom: 4 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  signOut: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
});
