import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Wallet } from '@/components/ui/icons';
import { PremiumButton, PremiumEmptyState, PremiumErrorState, StatusPill } from '@/components/ui/premium';
import { colors, radius, typography } from '@/constants/theme';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatXaf } from '@/utils/formatters';
import { LoadingSkeleton } from '@/components/ui/skeleton';

export const operationsCopy = defineCopy({
  es: { revenue: 'Ingresos de plataforma', revenueBody: 'Cuenta receptora y cobros de suscripciones por FondosEG.', payouts: 'Liquidaciones', payoutsBody: 'Cuentas receptoras y abonos a propietarios.', audit: 'Auditoría', auditBody: 'Actividad administrativa registrada en la plataforma.', contracts: 'Auditoría de contratos', contractsBody: 'Contratos de alquiler y documentos firmados.', loading: 'Cargando', empty: 'Sin resultados', error: 'No se pudieron cargar los datos', retryBody: 'Comprueba la conexión y vuelve a intentarlo.', more: 'Ver más', refresh: 'Actualizar', cancel: 'Cancelar', all: 'Todos', pending: 'Pendiente', processing: 'En proceso', completed: 'Completado', failed: 'Fallido', held: 'Retenido', manual_review: 'Revisión manual', verified: 'Verificada', rejected: 'Rechazada', disabled: 'Desactivada' },
  fr: { revenue: 'Revenus de la plateforme', revenueBody: 'Compte destinataire et abonnements payés via FondosEG.', payouts: 'Versements', payoutsBody: 'Comptes bénéficiaires et versements aux propriétaires.', audit: 'Audit', auditBody: 'Activité administrative enregistrée sur la plateforme.', contracts: 'Audit des contrats', contractsBody: 'Contrats de location et documents signés.', loading: 'Chargement', empty: 'Aucun résultat', error: 'Impossible de charger les données', retryBody: 'Vérifiez la connexion et réessayez.', more: 'Afficher plus', refresh: 'Actualiser', cancel: 'Annuler', all: 'Tous', pending: 'En attente', processing: 'En cours', completed: 'Terminé', failed: 'Échoué', held: 'Retenu', manual_review: 'Vérification manuelle', verified: 'Vérifié', rejected: 'Refusé', disabled: 'Désactivé' },
  en: { revenue: 'Platform revenue', revenueBody: 'Receiving account and subscriptions paid through FondosEG.', payouts: 'Payouts', payoutsBody: 'Receiving accounts and payouts to owners.', audit: 'Audit log', auditBody: 'Administrative activity recorded on the platform.', contracts: 'Contract audit', contractsBody: 'Rental contracts and signed documents.', loading: 'Loading', empty: 'No results', error: 'Could not load the data', retryBody: 'Check your connection and try again.', more: 'Load more', refresh: 'Refresh', cancel: 'Cancel', all: 'All', pending: 'Pending', processing: 'Processing', completed: 'Completed', failed: 'Failed', held: 'Held', manual_review: 'Manual review', verified: 'Verified', rejected: 'Rejected', disabled: 'Disabled' },
});

export function operationAmount(amount: number, currency: string, locale: string) {
  return currency === 'XAF' || currency === 'FCFA' ? formatXaf(amount, undefined, locale) : `${Number(amount).toLocaleString(locale)} ${currency}`;
}

export function OperationCard({ title, status, children }: { title: string; status?: string; children: ReactNode }) {
  const copy = useCopy(operationsCopy);
  const { palette } = useAppTheme();
  const tone = status === 'verified' || status === 'completed' ? colors.success : status === 'failed' || status === 'rejected' ? colors.error : colors.warning;
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text accessibilityRole="header" style={[typography.subheading, { color: palette.text }]}>{title}</Text>
      {status ? <View style={{ alignItems: 'flex-start' }}><StatusPill label={copy[status as keyof typeof copy] ?? status} tone={tone} /></View> : null}
      {children}
    </View>
  );
}

export function OperationText({ children, error = false }: { children: ReactNode; error?: boolean }) {
  const { palette } = useAppTheme();
  return <Text selectable accessibilityRole={error ? 'alert' : undefined} style={[typography.body, { color: error ? palette.errorText : palette.textSecondary }]}>{children}</Text>;
}

export function OperationFilters({ options, value, onChange }: { options: readonly [string, string][]; value: string; onChange: (value: string) => void }) {
  const { palette } = useAppTheme();
  return <View style={styles.filters}>{options.map(([key, label]) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }} onPress={() => onChange(key)}
      style={[styles.filter, { borderColor: key === value ? palette.brandText : palette.border, backgroundColor: key === value ? palette.brandSoft : palette.surface }]}>
      <Text style={[typography.body, { color: key === value ? palette.brandText : palette.text }]}>{label}</Text>
    </Pressable>
  ))}</View>;
}

export function OperationListState({ pending, error, empty, onRetry }: { pending: boolean; error: boolean; empty: boolean; onRetry: () => void }) {
  const copy = useCopy(operationsCopy);
  if (error) return <PremiumErrorState title={copy.error} description={copy.retryBody} onRetry={onRetry} />;
  if (pending) return <LoadingSkeleton variant="card" label={copy.loading} />;
  if (empty) return <PremiumEmptyState icon={Wallet} title={copy.empty} description="" />;
  return null;
}

export function OperationPagination({ page, hasNext, disabled, onPage }: { page: number; hasNext: boolean; disabled: boolean; onPage: (page: number) => void }) {
  const copy = useCopy(operationsCopy);
  const { t } = useI18n();
  return <View style={styles.filters}>
    {page > 0 ? <PremiumButton variant="secondary" label={t('back')} disabled={disabled} onPress={() => onPage(page - 1)} /> : null}
    {hasNext ? <PremiumButton variant="secondary" label={copy.more} disabled={disabled} onPress={() => onPage(page + 1)} /> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 8, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1 },
});
