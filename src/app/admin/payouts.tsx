import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { OperationCard, OperationFilters, OperationListState, OperationPagination, OperationText, operationAmount, operationsCopy } from '@/components/admin/operation-list';
import { FormField } from '@/components/form-field';
import { RouteScreen } from '@/components/route-screen';
import { uiDensity } from '@/constants/theme';
import { CardColumns, WideLimit } from '@/components/ui/adaptive-layout';
import { PremiumButton } from '@/components/ui/premium';
import { fetchAdminPayouts, fetchPayoutAccounts, operationsPageSize, retryPayout, reviewPayoutAccount, settlePayouts, type PayoutAccount } from '@/features/admin/admin-operations.api';
import { confirmDestructive } from '@/lib/confirm';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { formatDate } from '@/utils/formatters';

const labels = defineCopy({
  es: { movements: 'Abonos', accounts: 'Cuentas receptoras', approve: 'Verificar cuenta', reject: 'Rechazar cuenta', disable: 'Desactivar cuenta', notes: 'Motivo del rechazo', retry: 'Reintentar abono', settle: 'Procesar abonos pendientes', confirm: 'Confirma esta acción para {target}.', unavailable: 'No se pudo completar la operación.', release: 'Liberación prevista: {date}', gross: 'Bruto: {amount}', fee: 'Comisión: {amount}', batch: 'Procesados: {processed} · Con errores: {errors}' },
  fr: { movements: 'Versements', accounts: 'Comptes bénéficiaires', approve: 'Vérifier le compte', reject: 'Refuser le compte', disable: 'Désactiver le compte', notes: 'Motif du refus', retry: 'Relancer le versement', settle: 'Traiter les versements en attente', confirm: 'Confirmez cette action pour {target}.', unavailable: 'Impossible de terminer l’opération.', release: 'Libération prévue : {date}', gross: 'Brut : {amount}', fee: 'Commission : {amount}', batch: 'Traités : {processed} · Erreurs : {errors}' },
  en: { movements: 'Payouts', accounts: 'Receiving accounts', approve: 'Verify account', reject: 'Reject account', disable: 'Disable account', notes: 'Reason for rejection', retry: 'Retry payout', settle: 'Process pending payouts', confirm: 'Confirm this action for {target}.', unavailable: 'Could not complete the operation.', release: 'Scheduled release: {date}', gross: 'Gross: {amount}', fee: 'Fee: {amount}', batch: 'Processed: {processed} · Errors: {errors}' },
});

type Action =
  | { type: 'retry'; id: string }
  | { type: 'settle'; id: string; account: PayoutAccount }
  | { type: 'verified' | 'rejected' | 'disabled'; id: string; reason?: string };

export default function PayoutsScreen() {
  const { user, role } = useAuth();
  return user && (role === 'admin' || role === 'superadmin') ? <PayoutContent key={user.id} userId={user.id} superadmin={role === 'superadmin'} /> : null;
}

function PayoutContent({ userId, superadmin }: { userId: string; superadmin: boolean }) {
  const copy = useCopy(labels);
  const common = useCopy(operationsCopy);
  const { locale } = useI18n();
  const client = useQueryClient();
  const [tab, setTab] = useState('movements');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [rejection, setRejection] = useState<{ id: string; reason: string }>();
  const confirmation = useRef(false);
  const key = ['admin', 'payouts', userId] as const;
  const payouts = useQuery({ queryKey: [...key, 'movements', status, page], enabled: tab === 'movements', queryFn: ({ signal }) => fetchAdminPayouts(page, status, signal) });
  const accounts = useQuery({ queryKey: [...key, 'accounts', status, page], enabled: tab === 'accounts', queryFn: ({ signal }) => fetchPayoutAccounts(page, status, signal) });
  const query = tab === 'accounts' ? accounts : payouts;
  const action = useMutation({
    mutationFn: async (input: Action) => {
      if (input.type === 'retry') return retryPayout(input.id, copy.unavailable);
      if (input.type === 'settle') return settlePayouts(input.account, copy.unavailable);
      await reviewPayoutAccount(input.id, input.type, input.reason);
    },
    onSuccess: () => setRejection(undefined),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });

  async function confirm(title: string, target: string, input: Action) {
    if (confirmation.current || action.isPending) return;
    confirmation.current = true;
    try {
      if (await confirmDestructive({ title, message: interpolate(copy.confirm, { target }), confirmLabel: title, cancelLabel: common.cancel })) await action.mutateAsync(input);
    } catch {
      // The selected operation keeps its inline error.
    } finally {
      confirmation.current = false;
    }
  }

  const statuses = tab === 'accounts'
    ? (['pending', 'verified', 'rejected', 'disabled'] as const)
    : (['pending', 'processing', 'held', 'completed', 'failed', 'manual_review'] as const);

  return (
    <RouteScreen wideContent title={common.payouts} description={common.payoutsBody} maxWidth={780}>
      <OperationFilters options={[[ 'movements', copy.movements ], [ 'accounts', copy.accounts ]]} value={tab}
        onChange={(value) => { if (value !== tab) { setTab(value); setStatus(''); setPage(0); } }} />
      <OperationFilters options={[[ '', common.all ], ...statuses.map((value): [string, string] => [value, common[value]])]} value={status}
        onChange={(value) => { setStatus(value); setPage(0); }} />
      <WideLimit><PremiumButton variant="secondary" label={common.refresh} disabled={query.isFetching || action.isPending} onPress={() => void query.refetch()} /></WideLimit>
      <OperationListState pending={query.isPending} error={query.isError} empty={query.data?.length === 0} onRetry={() => void query.refetch()} />
      <CardColumns gap={uiDensity.sectionGap}>
      {tab === 'movements' ? payouts.data?.slice(0, operationsPageSize).map((item) => {
        const amount = operationAmount(item.net_amount, item.currency, locale);
        const ready = (!item.release_at || Date.parse(item.release_at) <= payouts.dataUpdatedAt) && ['pending', 'failed', 'manual_review'].includes(item.status);
        return (
          <OperationCard key={item.id} title={item.property?.title ?? item.payout_reference} status={item.status}>
            {item.owner?.name ? <OperationText>{item.owner.name}</OperationText> : null}
            <OperationText>{amount} · {item.provider}</OperationText>
            <OperationText>{interpolate(copy.gross, { amount: operationAmount(item.gross_amount, item.currency, locale) })}</OperationText>
            <OperationText>{interpolate(copy.fee, { amount: operationAmount(item.fee_amount, item.currency, locale) })}</OperationText>
            <OperationText>{item.payout_reference} · {formatDate(item.created_at, locale)}</OperationText>
            {item.release_at && item.status !== 'completed' ? <OperationText>{interpolate(copy.release, { date: formatDate(item.release_at, locale) })}</OperationText> : null}
            {item.last_error ? <OperationText error>{item.last_error}</OperationText> : null}
            {ready ? <PremiumButton variant="secondary" label={copy.retry} disabled={action.isPending} loading={action.isPending && action.variables?.id === item.id}
              onPress={() => void confirm(copy.retry, `${item.payout_reference} · ${amount}`, { type: 'retry', id: item.id })} /> : null}
            {action.isError && action.variables?.id === item.id ? <OperationText error>{action.error.message}</OperationText> : null}
          </OperationCard>
        );
      }) : accounts.data?.slice(0, operationsPageSize).map((item) => {
        const target = `${item.account_name} · ${item.account_number || item.wallet_phone}`;
        const busy = action.isPending && action.variables?.id === item.id;
        return (
          <OperationCard key={item.id} title={item.account_name} status={item.status}>
            {item.owner?.name ? <OperationText>{item.owner.name}</OperationText> : null}
            <OperationText>{item.provider} · {item.account_number || item.wallet_phone}</OperationText>
            {item.destination_city ? <OperationText>{item.destination_city}</OperationText> : null}
            {item.rejection_reason ? <OperationText>{item.rejection_reason}</OperationText> : null}
            {superadmin && item.status !== 'verified' ? <PremiumButton label={copy.approve} variant="secondary" disabled={action.isPending} onPress={() => void confirm(copy.approve, target, { type: 'verified', id: item.id })} /> : null}
            {item.status === 'verified' ? <PremiumButton label={copy.settle} variant="secondary" disabled={action.isPending} onPress={() => void confirm(copy.settle, target, { type: 'settle', id: item.id, account: item })} /> : null}
            {item.status !== 'disabled' ? <PremiumButton label={copy.disable} variant="secondary" disabled={action.isPending} onPress={() => void confirm(copy.disable, target, { type: 'disabled', id: item.id })} /> : null}
            {item.status !== 'rejected' ? (
              <>
                {rejection?.id === item.id ? <FormField label={copy.notes} multiline maxLength={1000} editable={!busy} value={rejection.reason} onChangeText={(reason) => setRejection({ id: item.id, reason })} /> : null}
                <PremiumButton label={copy.reject} variant="danger" disabled={action.isPending || (rejection?.id === item.id && !rejection.reason.trim())} onPress={() => {
                  if (rejection?.id !== item.id) setRejection({ id: item.id, reason: '' });
                  else void confirm(copy.reject, target, { type: 'rejected', id: item.id, reason: rejection.reason });
                }} />
              </>
            ) : null}
            {busy ? <OperationText>{common.loading}</OperationText> : null}
            {action.isSuccess && action.variables?.id === item.id && action.data ? <OperationText>{interpolate(copy.batch, action.data)}</OperationText> : null}
            {action.isError && action.variables?.id === item.id ? <OperationText error>{action.error.message}</OperationText> : null}
          </OperationCard>
        );
      })}
      </CardColumns>
      <OperationPagination page={page} hasNext={(query.data?.length ?? 0) > operationsPageSize} disabled={query.isFetching || action.isPending} onPage={setPage} />
    </RouteScreen>
  );
}
