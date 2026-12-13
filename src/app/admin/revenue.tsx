import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Switch } from 'react-native';

import { OperationCard, OperationListState, OperationPagination, OperationText, operationAmount, operationsCopy } from '@/components/admin/operation-list';
import { FormField } from '@/components/form-field';
import { RouteScreen } from '@/components/route-screen';
import { uiDensity } from '@/constants/theme';
import { CardColumns, WideLimit } from '@/components/ui/adaptive-layout';
import { PremiumButton, SectionTitle } from '@/components/ui/premium';
import { fetchRevenue, fetchRevenueAccount, operationsPageSize, saveRevenueAccount, transferRevenue, type RevenueAccount } from '@/features/admin/admin-operations.api';
import { confirmDestructive } from '@/lib/confirm';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { formatDate } from '@/utils/formatters';

const labels = defineCopy({
  es: { account: 'Cuenta receptora FondosEG', name: 'Titular', phone: 'Teléfono de la billetera', active: 'Cuenta activa', save: 'Guardar cuenta', saved: 'Cuenta guardada.', subscriptions: 'Suscripciones cobradas', transfer: 'Transferir ingreso', confirm: 'Confirma el ingreso de {amount} a la billetera {phone}.', activate: 'Confirma el guardado de la cuenta con la billetera {phone}.', unknown: 'Importe sin confirmar', attempts: 'Intentos: {count}', operationError: 'No se pudo completar la operación.' },
  fr: { account: 'Compte destinataire FondosEG', name: 'Titulaire', phone: 'Téléphone du portefeuille', active: 'Compte actif', save: 'Enregistrer le compte', saved: 'Compte enregistré.', subscriptions: 'Abonnements encaissés', transfer: 'Virer le revenu', confirm: 'Confirmez le virement de {amount} vers le portefeuille {phone}.', activate: 'Confirmez l’enregistrement du compte avec le portefeuille {phone}.', unknown: 'Montant à confirmer', attempts: 'Tentatives : {count}', operationError: 'Impossible de terminer l’opération.' },
  en: { account: 'FondosEG receiving account', name: 'Account holder', phone: 'Wallet phone number', active: 'Active account', save: 'Save account', saved: 'Account saved.', subscriptions: 'Paid subscriptions', transfer: 'Transfer revenue', confirm: 'Confirm the transfer of {amount} to wallet {phone}.', activate: 'Confirm saving the account with wallet {phone}.', unknown: 'Unconfirmed amount', attempts: 'Attempts: {count}', operationError: 'Could not complete the operation.' },
});

export default function RevenueScreen() {
  const { role, user } = useAuth();
  return role === 'superadmin' && user ? <RevenueContent key={user.id} userId={user.id} /> : null;
}

function RevenueContent({ userId }: { userId: string }) {
  const copy = useCopy(labels);
  const common = useCopy(operationsCopy);
  const { locale } = useI18n();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState<RevenueAccount | null>(null);
  const confirmation = useRef(false);
  const key = ['admin', 'revenue', userId] as const;
  const account = useQuery({ queryKey: [...key, 'account'], queryFn: ({ signal }) => fetchRevenueAccount(signal) });
  const revenue = useQuery({ queryKey: [...key, 'subscriptions', page], queryFn: ({ signal }) => fetchRevenue(page, signal) });
  const form = draft ?? account.data ?? { account_name: '', wallet_phone: '', is_active: false };
  const prefix = { queryKey: key };
  const save = useMutation({
    mutationFn: saveRevenueAccount,
    onSuccess: async () => {
      await client.invalidateQueries(prefix);
      setDraft(null);
    },
  });
  const transfer = useMutation({
    mutationFn: ({ id, phone, amount, currency }: { id: string; phone: string; amount: number; currency: string }) => transferRevenue(id, phone, amount, currency, copy.operationError),
    onSettled: () => client.invalidateQueries(prefix),
  });
  const busy = save.isPending || transfer.isPending;

  async function confirmAction(title: string, message: string, action: () => Promise<void>) {
    if (confirmation.current || busy) return;
    confirmation.current = true;
    try {
      if (await confirmDestructive({ title, message, confirmLabel: title, cancelLabel: common.cancel })) await action();
    } catch {
      // The mutation exposes the error in its own section.
    } finally {
      confirmation.current = false;
    }
  }

  return (
    <RouteScreen wideContent title={common.revenue} description={common.revenueBody} maxWidth={780}>
      <OperationListState pending={account.isPending} error={account.isError} empty={false} onRetry={() => void account.refetch()} />
      {account.isSuccess ? (
        <WideLimit maxWidth={560}><OperationCard title={copy.account}>
          <FormField label={copy.name} value={form.account_name} onChangeText={(account_name) => setDraft({ ...form, account_name })} editable={!busy} />
          <FormField label={copy.phone} value={form.wallet_phone} onChangeText={(wallet_phone) => setDraft({ ...form, wallet_phone })} keyboardType="phone-pad" editable={!busy} />
          <OperationText>{copy.active}</OperationText>
          <Switch accessibilityLabel={copy.active} value={form.is_active} onValueChange={(is_active) => setDraft({ ...form, is_active })} disabled={busy} />
          <PremiumButton label={copy.save} disabled={busy || !draft || form.account_name.trim().length < 2 || form.wallet_phone.replace(/\D/g, '').length < 8} loading={save.isPending}
            onPress={() => void confirmAction(copy.save, interpolate(copy.activate, { phone: form.wallet_phone }), () => save.mutateAsync(form))} />
          {save.isError ? <OperationText error>{save.error.message}</OperationText> : null}
          {save.isSuccess && !draft ? <OperationText>{copy.saved}</OperationText> : null}
        </OperationCard></WideLimit>
      ) : null}
      <SectionTitle title={copy.subscriptions} action={<PremiumButton size="sm" variant="secondary" label={common.refresh} disabled={busy || revenue.isFetching} onPress={() => void client.invalidateQueries(prefix)} />} />
      <OperationListState pending={revenue.isPending} error={revenue.isError} empty={revenue.data?.length === 0} onRetry={() => void revenue.refetch()} />
      <CardColumns gap={uiDensity.sectionGap}>
      {revenue.data?.slice(0, operationsPageSize).map((item) => {
        const movement = Array.isArray(item.platform_revenue_transfers) ? item.platform_revenue_transfers[0] : item.platform_revenue_transfers;
        const amount = Number(movement?.amount ?? item.payment_metadata?.fondosegAmount);
        const currency = String(movement?.currency ?? item.payment_metadata?.fondosegCurrency ?? 'XAF');
        const amountLabel = Number.isFinite(amount) && amount > 0 ? operationAmount(amount, currency, locale) : copy.unknown;
        const mayTransfer = Number.isFinite(amount) && amount > 0 && account.data?.is_active && !draft && movement?.status !== 'completed' && movement?.status !== 'processing';
        return (
          <OperationCard key={item.id} title={item.user_name || item.user_email || item.plan_type} status={movement?.status ?? 'pending'}>
            <OperationText>{item.plan_type} · {amountLabel}</OperationText>
            {item.payment_reference ? <OperationText>{item.payment_reference}</OperationText> : null}
            {item.payment_completed_at ? <OperationText>{formatDate(item.payment_completed_at, locale)}</OperationText> : null}
            {movement ? <OperationText>{interpolate(copy.attempts, { count: movement.attempts })}</OperationText> : null}
            {movement?.completed_at ? <OperationText>{formatDate(movement.completed_at, locale)}</OperationText> : null}
            {movement?.last_error ? <OperationText error>{movement.last_error}</OperationText> : null}
            {mayTransfer ? <PremiumButton label={copy.transfer} variant="secondary" disabled={busy} loading={transfer.isPending && transfer.variables?.id === item.id}
              onPress={() => void confirmAction(copy.transfer, interpolate(copy.confirm, { amount: amountLabel, phone: account.data!.wallet_phone }), () => transfer.mutateAsync({ id: item.id, phone: account.data!.wallet_phone, amount, currency }))} /> : null}
            {transfer.isError && transfer.variables?.id === item.id ? <OperationText error>{transfer.error.message}</OperationText> : null}
          </OperationCard>
        );
      })}
      </CardColumns>
      <OperationPagination page={page} hasNext={(revenue.data?.length ?? 0) > operationsPageSize} disabled={busy || revenue.isFetching} onPage={setPage} />
    </RouteScreen>
  );
}
