import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PropertyCard } from '@/components/property/property-card';
import { AppErrorScreen } from '@/components/app-error-screen';
import { CoverSocialLinks } from '@/components/profile/cover-social-links';
import { RouteScreen } from '@/components/route-screen';
import { Building2 } from '@/components/ui/icons';
import { PremiumButton, StatusPill } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { fontFamily, radius, textSize, uiDensity } from '@/constants/theme';
import { useWindowSize } from '@/hooks/use-window-size';
import { fetchVisibleUserProfile, fetchVisibleUserProperties } from '@/features/profile/public-profile.api';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { PropertyGridSkeleton, RemoteImage, SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

const copy = defineCopy({
  es: { title: 'Perfil público', subtitle: 'Conoce a la persona detrás de cada conversación.', loading: 'Cargando perfil…', unavailable: 'Perfil no disponible', unavailableBody: 'Este perfil no existe o su propietario decidió mantenerlo privado.', error: 'No pudimos abrir el perfil', errorBody: 'Comprueba tu conexión e inténtalo de nuevo.', retry: 'Reintentar', about: 'Sobre esta persona', listings: 'Viviendas publicadas', noListings: 'Este usuario todavía no tiene viviendas publicadas.', memberSince: 'Miembro desde', owner: 'Propietario', client: 'Cliente', admin: 'Equipo CasasEG' },
  fr: { title: 'Profil public', subtitle: 'Découvrez la personne derrière chaque conversation.', loading: 'Chargement du profil…', unavailable: 'Profil indisponible', unavailableBody: 'Ce profil n’existe pas ou son propriétaire a choisi de le garder privé.', error: 'Impossible d’ouvrir le profil', errorBody: 'Vérifiez votre connexion et réessayez.', retry: 'Réessayer', about: 'À propos', listings: 'Logements publiés', noListings: 'Cet utilisateur n’a pas encore publié de logement.', memberSince: 'Membre depuis', owner: 'Propriétaire', client: 'Client', admin: 'Équipe CasasEG' },
  en: { title: 'Public profile', subtitle: 'Meet the person behind the conversation.', loading: 'Loading profile…', unavailable: 'Profile unavailable', unavailableBody: 'This profile does not exist or its owner chose to keep it private.', error: 'Could not open profile', errorBody: 'Check your connection and try again.', retry: 'Retry', about: 'About', listings: 'Published homes', noListings: 'This user has not published any homes yet.', memberSince: 'Member since', owner: 'Owner', client: 'Client', admin: 'CasasEG team' },
});

export default function VisibleUserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = typeof id === 'string' ? id : '';
  const { locale } = useI18n();
  const text = useCopy(copy);
  const { palette } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const { twoPanes } = useWindowSize();
  const profile = useQuery({
    queryKey: ['visible-user-profile', userId],
    queryFn: () => fetchVisibleUserProfile(userId),
    enabled: Boolean(userId),
  });
  const listings = useQuery({
    queryKey: ['visible-user-properties', userId],
    queryFn: () => fetchVisibleUserProperties(userId),
    enabled: Boolean(profile.data?.id),
  });
  const user = profile.data;
  const roleLabel = user?.role === 'owner' ? text.owner : user?.role === 'admin' || user?.role === 'superadmin' ? text.admin : text.client;
  const wide = width >= 720;
  const twoColumns = wide || fontScale <= 1.3;
  const cardWidth = twoColumns ? '48%' : '100%';
  const coverImage = user?.coverPicture || listings.data?.[0]?.imageUrls[0];

  if (!userId || (profile.isSuccess && !user)) return <AppErrorScreen kind="profile" />;
  if (profile.isError && !user) return <AppErrorScreen kind="network" error={profile.error} onRetry={() => void profile.refetch()} />;

  return (
    <RouteScreen title={text.title} description={text.subtitle} maxWidth={760} wideContent>
      {!user ? (
        <View style={styles.group}>
          <SkeletonGroup label={text.loading}>
            <View style={[styles.profileCard, { borderColor: palette.border }]}>
              <SkeletonBlock round={0} style={styles.cover} />
              <View style={[styles.identity, styles.identityLoading]}>
                <SkeletonBlock width={96} height={96} round={48} style={{ borderWidth: 4, borderColor: palette.background }} />
                <SkeletonBlock width={96} height={22} round={radius.pill} />
                <SkeletonBlock width="58%" height={22} />
                <SkeletonBlock width="40%" height={12} />
              </View>
            </View>
          </SkeletonGroup>
          <PropertyGridSkeleton label={text.loading} columns={twoColumns ? 2 : 1} itemWidth={cardWidth} count={2} />
        </View>
      ) : (
        <View style={twoPanes ? styles.columns : styles.group}>
          <View style={twoPanes ? styles.identityColumn : styles.group}>
          <View style={[styles.profileCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <View style={[styles.cover, { backgroundColor: palette.subtle }]}>
              {coverImage ? <RemoteImage uri={coverImage} style={StyleSheet.absoluteFill} /> : null}
              <CoverSocialLinks links={user.socialLinks} />
            </View>
            <View style={styles.identity}>
              <View style={[styles.avatarFrame, { borderColor: palette.surface }]}>
                <UserAvatar name={user.name} uri={user.avatar} size={88} />
              </View>
              <StatusPill label={roleLabel} tone={palette.brandIcon} />
              <Text selectable style={[styles.name, { color: palette.text }]}>{user.name}</Text>
              {user.createdAt ? (
                <Text style={[styles.memberSince, { color: palette.textSecondary }]}>{text.memberSince} {formatDate(user.createdAt, locale)}</Text>
              ) : null}
            </View>
          </View>

          {user.about ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>{text.about}</Text>
              <Text selectable style={[styles.about, { color: palette.textSecondary }]}>{user.about}</Text>
            </View>
          ) : null}

          </View>
          <View style={twoPanes ? styles.listingsColumn : styles.group}>
          {listings.isError ? (
            <View style={styles.section}>
              <Text style={[styles.about, { color: palette.textSecondary }]}>{text.errorBody}</Text>
              <PremiumButton label={text.retry} variant="secondary" size="sm" onPress={() => void listings.refetch()} />
            </View>
          ) : listings.data?.length ? (
            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Building2 color={palette.brandIcon} size={22} />
                <Text style={[styles.sectionTitle, { color: palette.text }]}>{text.listings}</Text>
              </View>
              <View style={styles.listings}>
                {listings.data.map((property) => (
                  <View key={property.id} style={{ width: cardWidth }}>
                    <PropertyCard property={property} borderless={!wide} minimal={twoColumns && !wide} compact={twoColumns} />
                  </View>
                ))}
              </View>
            </View>
          ) : listings.isLoading ? (
            <PropertyGridSkeleton label={text.listings} columns={twoColumns ? 2 : 1} itemWidth={cardWidth} count={2} />
          ) : listings.isSuccess && user.role === 'owner' ? (
            <Text style={[styles.about, { color: palette.textSecondary }]}>{text.noListings}</Text>
          ) : null}
          </View>
        </View>
      )}
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: uiDensity.sectionGap },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  identityColumn: { flex: 4, minWidth: 0, gap: uiDensity.sectionGap },
  listingsColumn: { flex: 7, minWidth: 0, gap: uiDensity.sectionGap },
  profileCard: { borderWidth: 1, borderRadius: radius.xl, overflow: 'hidden' },
  cover: { height: 160 },
  identity: { alignItems: 'flex-start', paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  identityLoading: { marginTop: -48 },
  avatarFrame: { marginTop: -48, borderWidth: 4, borderRadius: 50 },
  name: { fontFamily: fontFamily.extrabold, ...textSize.xxl },
  memberSince: { fontFamily: fontFamily.regular, ...textSize.sm },
  section: { gap: 14 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { fontFamily: fontFamily.bold, ...textSize.xl },
  about: { fontFamily: fontFamily.regular, ...textSize.md },
  listings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 24 },
});
