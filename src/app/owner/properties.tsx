import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RouteScreen } from '@/components/route-screen';
import { ArrowRight, Building2, CheckCircle2, Clock, FileText, MapPin, Plus, ShieldCheck, Star } from '@/components/ui/icons';
import { CardColumns, WideLimit } from '@/components/ui/adaptive-layout';
import { HeroBadge, PremiumButton, PremiumEmptyState, PremiumErrorState, StatusPill } from '@/components/ui/premium';
import { cardShadow, colors, fontFamily, radius, textSize } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import { canFeatureProperty, showsFeaturedAction } from '@/features/owner/owner-benefits';
import { setPropertyFeatured } from '@/features/owner/owner-benefits.api';
import { fetchOwnerPlanCapabilities, ownerPlanKeys } from '@/features/owner/owner-plan.api';
import { latestVerificationByProperty, ownershipStatusSummary } from '@/features/owner/property-ownership';
import { fetchOwnPropertyOwnershipVerifications, ownershipKeys } from '@/features/owner/property-ownership.api';
import { ownershipCopy, ownershipToneColor, ownershipToneIcon } from '@/features/owner/property-ownership-copy';
import { useOwnerProperties } from '@/features/owner/use-owner-properties';
import { propertyKeys } from '@/features/properties/api/property.keys';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';
import { formatXaf } from '@/utils/formatters';

const featuredCopy = defineCopy({
  es: { featured: 'Destacada', feature: 'Destacar', unfeature: 'Quitar destacado', updating: 'Actualizando…', usage: '{used} de {quota} destacadas utilizadas', quotaReached: 'Has utilizado todos los destacados de tu plan.', error: 'No se pudo actualizar el destacado. Comprueba el cupo de tu plan.' },
  fr: { featured: 'En vedette', feature: 'Mettre en vedette', unfeature: 'Retirer de la vedette', updating: 'Mise à jour…', usage: '{used} sur {quota} logements en vedette utilisés', quotaReached: 'Vous avez utilisé tous les logements en vedette de votre formule.', error: 'Impossible de mettre à jour la mise en vedette. Vérifiez le quota de votre formule.' },
  en: { featured: 'Featured', feature: 'Feature', unfeature: 'Remove featured', updating: 'Updating…', usage: '{used} of {quota} featured homes used', quotaReached: 'You have used all the featured homes in your plan.', error: 'Could not update the featured status. Check your plan quota.' },
});

const ownerPropertiesCopy = defineCopy({
  es: { count: '{count} viviendas', loadingTitle: 'Cargando viviendas', loadingBody: 'Estamos preparando tu cartera de publicaciones.', errorTitle: 'No pudimos cargar tus viviendas', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', emptyTitle: 'Tu primera vivienda empieza aquí', emptyBody: 'Crea una publicación completa con fotos, precio y características para llegar a nuevos clientes.', editLabel: 'Editar {title}', verified: 'Verificada', inReview: 'En revisión', template: 'Plantilla de contrato' },
  fr: { count: '{count} logements', loadingTitle: 'Chargement des logements', loadingBody: 'Nous préparons votre portefeuille d’annonces.', errorTitle: 'Impossible de charger vos logements', errorBody: 'Vérifiez la connexion et réessayez.', emptyTitle: 'Votre premier logement commence ici', emptyBody: 'Créez une annonce complète avec photos, prix et caractéristiques pour toucher de nouveaux clients.', editLabel: 'Modifier {title}', verified: 'Vérifié', inReview: 'En cours de vérification', template: 'Modèle de contrat' },
  en: { count: '{count} homes', loadingTitle: 'Loading homes', loadingBody: 'We are preparing your listing portfolio.', errorTitle: 'We could not load your homes', errorBody: 'Check your connection and try again.', emptyTitle: 'Your first home starts here', emptyBody: 'Create a complete listing with photos, price and features to reach new clients.', editLabel: 'Edit {title}', verified: 'Verified', inReview: 'Under review', template: 'Contract template' },
});

export default function OwnerProperties() {
  const { palette } = useAppTheme();
  const { locale, t } = useI18n();
  const copy = useCopy(ownerPropertiesCopy);
  const properties = useOwnerProperties();
  const ownership = useCopy(ownershipCopy);
  const profileId = useProfileId();
  // Sin la migración de verificación la consulta falla: la lista se muestra igual, sin el estado.
  const verifications = useQuery({ queryKey: ownershipKeys.own(profileId ?? 'none'), queryFn: () => fetchOwnPropertyOwnershipVerifications(profileId!), enabled: Boolean(profileId), retry: false });
  const latestByProperty = latestVerificationByProperty(verifications.data ?? []);
  const featured = useCopy(featuredCopy);
  const client = useQueryClient();
  const capabilitiesKey = ownerPlanKeys.capabilities(profileId ?? 'none');
  // Sin capacidades solo se oculta la acción de destacar; el resto de la lista sigue disponible.
  const capabilities = useQuery({ queryKey: capabilitiesKey, queryFn: fetchOwnerPlanCapabilities, enabled: Boolean(profileId) });
  const plan = capabilities.data ?? null;
  const toggleFeatured = useMutation({
    retry: false,
    mutationFn: (property: Property) => setPropertyFeatured(property.id, !property.isFeatured),
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: propertyKeys.all }),
      client.invalidateQueries({ queryKey: capabilitiesKey }),
    ]),
  });

  return (
    <RouteScreen wideContent
      title={t('myProperties')}
      description={t('myPropertiesSubtitle')}
      headerContent={properties.data?.length ? <HeroBadge label={interpolate(copy.count, { count: properties.data.length })} icon={Building2} /> : undefined}
    >
      <WideLimit><PremiumButton label={t('createProperty')} icon={Plus} onPress={() => router.push('/owner/property/create')} /></WideLimit>

      {plan && plan.featuredQuota > 0 ? (
        <Text style={[styles.featuredUsage, { color: palette.textSecondary }]}>
          {interpolate(featured.usage, { used: plan.featuredUsed, quota: plan.featuredQuota })}
          {plan.featuredUsed >= plan.featuredQuota ? ` ${featured.quotaReached}` : ''}
        </Text>
      ) : null}
      {toggleFeatured.isError ? <Text accessibilityRole="alert" style={[styles.featuredUsage, { color: palette.errorText }]}>{featured.error}</Text> : null}

      {properties.isPending ? <PremiumEmptyState icon={Building2} title={copy.loadingTitle} description={copy.loadingBody} loading /> : null}
      {properties.isError ? <PremiumErrorState title={copy.errorTitle} description={copy.errorBody} onRetry={() => void properties.refetch()} /> : null}
      {!properties.isPending && !properties.isError && !properties.data?.length ? <PremiumEmptyState icon={Building2} title={copy.emptyTitle} description={copy.emptyBody} actionLabel={t('createProperty')} onAction={() => router.push('/owner/property/create')} /> : null}

      <CardColumns>
        {properties.data?.map((property) => {
          const verified = property.legalStatus === 'verified';
          const summary = property.ownershipVerificationStatus ? ownershipStatusSummary(property, latestByProperty.get(property.id)) : null;
          const isFeatured = property.isFeatured === true;
          const updatingFeatured = toggleFeatured.isPending && toggleFeatured.variables?.id === property.id;
          return (
            <View key={property.id} style={styles.item}>
            <Pressable accessibilityRole="button" accessibilityLabel={interpolate(copy.editLabel, { title: property.title })} onPress={() => router.push({ pathname: '/owner/property/[id]', params: { id: property.id } })} style={({ pressed }) => [styles.card, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
              <View style={[styles.imageWrap, { backgroundColor: palette.subtle }]}>
                {property.imageUrls[0] ? (
                  <Image source={{ uri: property.imageUrls[0] }} contentFit="cover" cachePolicy="disk" transition={180} style={styles.image} />
                ) : (
                  <View style={styles.noPhoto}>
                    <Building2 color={palette.brandIcon} size={28} />
                    <Text style={[styles.noPhotoText, { color: palette.textSecondary }]}>{t('noPhotos')}</Text>
                  </View>
                )}
              </View>
              <View style={styles.copy}>
                <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>{property.title}</Text>
                <View style={styles.status}>
                  <StatusPill label={verified ? copy.verified : copy.inReview} tone={verified ? colors.success : colors.warning} icon={verified ? CheckCircle2 : Clock} />
                  {isFeatured ? <StatusPill label={featured.featured} tone={colors.warning} /> : null}
                </View>
                <View style={styles.meta}><MapPin color={palette.textSecondary} size={15} /><Text numberOfLines={1} style={[styles.location, { color: palette.textSecondary }]}>{property.location}</Text></View>
                <Text style={[styles.price, { color: palette.text }]}>{formatXaf(property.price, property.priceType, locale)}</Text>
                <View style={styles.editRow}><Text style={[styles.edit, { color: palette.brandText }]}>{t('editPublication')}</Text><ArrowRight color={palette.brandIcon} size={18} /></View>
              </View>
            </Pressable>
            {summary ? (
              <View style={styles.ownership}>
                <StatusPill label={ownership[`status_${summary.key}`]} tone={ownershipToneColor[summary.tone]} icon={ownershipToneIcon[summary.tone]} />
                {summary.canSubmit ? <PremiumButton size="md" variant={summary.tone === 'neutral' ? 'secondary' : 'primary'} icon={ShieldCheck} label={ownership.verify} onPress={() => router.push(`/owner/property/ownership/${property.id}` as Href)} /> : null}
              </View>
            ) : null}
            {showsFeaturedAction(plan, isFeatured) ? (
              <PremiumButton
                variant="secondary"
                icon={Star}
                label={updatingFeatured ? featured.updating : isFeatured ? featured.unfeature : featured.feature}
                loading={updatingFeatured}
                disabled={toggleFeatured.isPending || !canFeatureProperty(plan, isFeatured)}
                onPress={() => toggleFeatured.mutate(property)}
              />
            ) : null}
            <PremiumButton variant="secondary" icon={FileText} label={copy.template} onPress={() => router.push(`/owner/contract-template/${property.id}` as Href)} />
            </View>
          );
        })}
      </CardColumns>
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  item: { gap: 8 },
  ownership: { gap: 8, alignItems: 'flex-start' },
  card: { width: '100%', minHeight: 88, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: cardShadow },
  imageWrap: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden' },
  image: { width: 72, height: 72 },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5 },
  noPhotoText: { ...textSize.xs, fontFamily: fontFamily.medium, textAlign: 'center' },
  status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 6 },
  featuredUsage: { ...textSize.sm, fontFamily: fontFamily.regular },
  copy: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 7 },
  title: { ...textSize.md, fontFamily: fontFamily.bold },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  location: { fontFamily: fontFamily.regular, flex: 1, ...textSize.sm },
  price: { ...textSize.md, fontFamily: fontFamily.bold },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  edit: { color: colors.brand, ...textSize.xs, fontFamily: fontFamily.semibold },
  pressed: { opacity: 0.76, transform: [{ scale: 0.992 }] },
});
