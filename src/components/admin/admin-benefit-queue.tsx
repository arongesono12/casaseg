import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { PremiumButton, SectionTitle, StatusPill } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import type { AdminBenefitRequest, AdminBenefitStatusChange } from '@/features/admin/admin-reviews';
import { adminReviewKeys, fetchAdminBenefitRequests, updateAdminBenefitRequest } from '@/features/admin/admin-reviews.api';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const queueCopy = defineCopy({
  es: { title: 'Beneficios de planes por atender', detail: 'Soporte, API y campañas solicitadas por propietarios.', support: 'Soporte', api_access: 'API', marketing: 'Campaña', vip: 'VIP', priority: 'Prioritario', standard: 'Estándar', inProgress: 'En proceso', complete: 'Completar', reject: 'Rechazar', error: 'No se pudo actualizar la solicitud.', loadError: 'No se pudo cargar la cola de beneficios.' },
  fr: { title: 'Avantages des formules à traiter', detail: 'Assistance, API et campagnes demandées par les propriétaires.', support: 'Assistance', api_access: 'API', marketing: 'Campagne', vip: 'VIP', priority: 'Prioritaire', standard: 'Standard', inProgress: 'En cours', complete: 'Terminer', reject: 'Refuser', error: 'Impossible de mettre à jour la demande.', loadError: 'Impossible de charger la file des avantages.' },
  en: { title: 'Plan benefits to handle', detail: 'Support, API and campaigns requested by owners.', support: 'Support', api_access: 'API', marketing: 'Campaign', vip: 'VIP', priority: 'Priority', standard: 'Standard', inProgress: 'In progress', complete: 'Complete', reject: 'Reject', error: 'Could not update the request.', loadError: 'Could not load the benefits queue.' },
});

const priorityTone = { vip: colors.warning, priority: colors.brand, standard: colors.primary } as const;

/** Cola secundaria: si falla no debe ocultar las solicitudes de propietario. */
export function AdminBenefitQueue() {
  const { palette } = useAppTheme();
  const copy = useCopy(queueCopy);
  const queue = useQuery({ queryKey: adminReviewKeys.benefits(), queryFn: fetchAdminBenefitRequests });

  if (queue.isError) return <Text accessibilityRole="alert" style={[styles.message, { color: palette.errorText }]}>{copy.loadError}</Text>;
  if (!queue.data?.length) return null;
  return (
    <View style={styles.section}>
      <SectionTitle title={copy.title} detail={copy.detail} />
      {queue.data.map((request) => <BenefitCard key={request.id} request={request} />)}
    </View>
  );
}

function BenefitCard({ request }: { request: AdminBenefitRequest }) {
  const { palette } = useAppTheme();
  const copy = useCopy(queueCopy);
  const client = useQueryClient();
  const profileId = useProfileId();
  const update = useMutation({
    retry: false,
    mutationFn: (status: AdminBenefitStatusChange) => updateAdminBenefitRequest({ requestId: request.id, status, adminId: profileId! }),
    onSettled: () => client.invalidateQueries({ queryKey: adminReviewKeys.benefits() }),
  });
  const typeLabel = copy[request.benefitType] ?? request.benefitType;
  const disabled = update.isPending || !profileId;
  const inProgress = request.status === 'in_progress';

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.badges}>
        <StatusPill label={copy[request.priority]} tone={priorityTone[request.priority]} />
        <StatusPill label={typeLabel} tone={colors.primary} />
        {inProgress ? <StatusPill label={copy.inProgress} tone={colors.success} /> : null}
      </View>
      <Text style={[styles.subject, { color: palette.text }]}>{request.subject}</Text>
      <Text selectable style={[styles.message, { color: palette.textSecondary }]}>{request.message}</Text>
      <View style={styles.actions}>
        {!inProgress ? <PremiumButton variant="secondary" size="sm" label={copy.inProgress} disabled={disabled} loading={update.isPending && update.variables === 'in_progress'} onPress={() => update.mutate('in_progress')} /> : null}
        <PremiumButton variant="danger" size="sm" label={copy.reject} disabled={disabled} loading={update.isPending && update.variables === 'rejected'} onPress={() => update.mutate('rejected')} />
        <PremiumButton size="sm" label={copy.complete} disabled={disabled} loading={update.isPending && update.variables === 'completed'} onPress={() => update.mutate('completed')} />
      </View>
      {update.isError ? <Text accessibilityRole="alert" style={[styles.message, { color: palette.errorText }]}>{update.error.message || copy.error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  subject: { ...textSize.sm, fontFamily: fontFamily.semibold },
  message: { ...textSize.xs, fontFamily: fontFamily.regular },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
});
