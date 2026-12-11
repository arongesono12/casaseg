import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize } from '@/constants/theme';
import { findAdminPaymentTickets } from '@/features/admin/admin-rental-payments.api';
import { normalizePaymentTicketCode } from '@/features/payments/payment-ticket';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

const copy = defineCopy({
  es: { title: 'Verificar ticket de pago', code: 'Código de verificación', search: 'Buscar ticket', loading: 'Buscando…', invalid: 'Introduce el código del ticket.', error: 'No se pudo consultar el ticket. Vuelve a intentarlo.', empty: 'No se encontraron pagos con ese código.', multiple: 'Varios pagos coinciden. Comprueba el titular y la referencia.', rental: 'Alquiler', subscription: 'Suscripción', pending: 'Pendiente', processing: 'En proceso', completed: 'Pagado', failed: 'Fallido', cancelled: 'Cancelado', expired: 'Vencido', refunded: 'Reembolsado', awaiting_review: 'En revisión', amountUnknown: 'Sin importe registrado' },
  fr: { title: 'Vérifier un reçu', code: 'Code de vérification', search: 'Rechercher le reçu', loading: 'Recherche…', invalid: 'Saisissez le code du reçu.', error: 'La recherche a échoué. Réessayez.', empty: 'Aucun paiement ne correspond à ce code.', multiple: 'Plusieurs paiements correspondent. Vérifiez le titulaire et la référence.', rental: 'Loyer', subscription: 'Abonnement', pending: 'En attente', processing: 'En cours', completed: 'Payé', failed: 'Échec', cancelled: 'Annulé', expired: 'Expiré', refunded: 'Remboursé', awaiting_review: 'En examen', amountUnknown: 'Montant non enregistré' },
  en: { title: 'Verify a payment receipt', code: 'Verification code', search: 'Find receipt', loading: 'Searching…', invalid: 'Enter the receipt code.', error: 'Could not find the receipt. Try again.', empty: 'No payments match this code.', multiple: 'Several payments match. Check the payer and reference.', rental: 'Rent', subscription: 'Subscription', pending: 'Pending', processing: 'Processing', completed: 'Paid', failed: 'Failed', cancelled: 'Cancelled', expired: 'Expired', refunded: 'Refunded', awaiting_review: 'Under review', amountUnknown: 'No recorded amount' },
});

export function AdminPaymentTicketSearch() {
  const labels = useCopy(copy);
  const { locale } = useI18n();
  const { palette } = useAppTheme();
  const [input, setInput] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const query = useQuery({
    queryKey: ['admin', 'payment-tickets', code],
    queryFn: ({ signal }) => code ? findAdminPaymentTickets(code, signal) : Promise.resolve([]),
    enabled: code !== null,
    gcTime: 0,
    retry: false,
  });

  const search = () => {
    const normalized = normalizePaymentTicketCode(input);
    setInvalid(!normalized);
    if (normalized && normalized === code) void query.refetch();
    else setCode(normalized);
  };
  const tickets = code ? query.data : undefined;
  const message = invalid ? labels.invalid : !code ? null : query.isFetching ? labels.loading :
    query.isError ? labels.error : tickets?.length === 0 ? labels.empty :
      tickets && tickets.length > 1 ? labels.multiple : null;

  return <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{labels.title}</Text>
    <AppTextInput
      accessibilityLabel={labels.code}
      placeholder={labels.code}
      placeholderTextColor={palette.textSecondary}
      autoCapitalize="characters"
      autoCorrect={false}
      maxLength={80}
      returnKeyType="search"
      value={input}
      onChangeText={(value) => { setInput(value); setCode(null); setInvalid(false); }}
      onSubmitEditing={search}
      style={[styles.input, { color: palette.text, borderColor: palette.border }]}
    />
    <PremiumButton variant="secondary" label={labels.search} onPress={search} />
    {message ? <Text accessibilityLiveRegion="polite" style={{ color: palette.textSecondary }}>{message}</Text> : null}
    {tickets?.map((ticket) => {
      const status = Object.hasOwn(labels, ticket.status) ? labels[ticket.status as keyof typeof labels] : ticket.status;
      const amount = ticket.amount === null ? labels.amountUnknown :
        [new Intl.NumberFormat(locale).format(ticket.amount), ticket.currency].filter(Boolean).join(' ');
      const details = [ticket.concept, ticket.payer_name, ticket.payer_email, amount,
        ticket.paid_at ? new Date(ticket.paid_at).toLocaleString(locale) : null,
        ticket.payment_method, ticket.payment_reference || ticket.payment_id, ticket.provider_reference];
      return <View key={ticket.code} style={[styles.result, { borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>{labels[ticket.payment_type]} · {status}</Text>
        {details.map((value, index) => value ?
          <Text key={index} selectable style={{ color: palette.textSecondary }}>{value}</Text> : null)}
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, gap: 10 },
  heading: { ...textSize.md, fontFamily: fontFamily.bold },
  input: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 14 },
  result: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 4 },
});
