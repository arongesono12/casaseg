import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorIllustration } from '@/components/error-illustration';
import { RouteScreen } from '@/components/route-screen';
import { CheckCircle2, Clock, CreditCard, RefreshCw, ShieldCheck } from '@/components/ui/icons';
import { IconTile, PremiumButton, StatusPill } from '@/components/ui/premium';
import { cardShadow, colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import { confirmPaymentAfterReturn, fetchPaymentOrder, isOpenPaymentStatus, paymentKeys } from '@/features/payments/payments.api';
import { defineCopy, interpolate, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const successCopy = defineCopy({
  es: { confirmedTitle: 'Pago confirmado', failedTitle: 'No se completó el pago', checkingTitle: 'Verificando el pago', confirmedBody: 'El proveedor ha confirmado la operación de forma segura.', failedBody: 'El proveedor no confirmó ningún cobro.', checkingBody: 'Estamos consultando el estado directamente con el proveedor.', confirmed: 'Confirmado', notCompleted: 'No completado', checking: 'Comprobando', reference: 'Referencia #{id}', security: 'CasasEG no considera un pago válido hasta recibir la confirmación del servidor.', error: 'No se pudo consultar el estado. Puedes reintentarlo o revisar el historial.', checkAgain: 'Comprobar de nuevo', history: 'Ver historial de pagos' },
  fr: { confirmedTitle: 'Paiement confirmé', failedTitle: 'Le paiement n’a pas abouti', checkingTitle: 'Vérification du paiement', confirmedBody: 'Le prestataire a confirmé l’opération en toute sécurité.', failedBody: 'Le prestataire n’a confirmé aucun débit.', checkingBody: 'Nous vérifions le statut directement auprès du prestataire.', confirmed: 'Confirmé', notCompleted: 'Non abouti', checking: 'Vérification', reference: 'Référence n° {id}', security: 'CasasEG ne considère un paiement comme valide qu’après confirmation du serveur.', error: 'Impossible de consulter le statut. Réessayez ou consultez l’historique.', checkAgain: 'Vérifier à nouveau', history: 'Voir l’historique des paiements' },
  en: { confirmedTitle: 'Payment confirmed', failedTitle: 'The payment was not completed', checkingTitle: 'Verifying the payment', confirmedBody: 'The provider has securely confirmed the transaction.', failedBody: 'The provider did not confirm any charge.', checkingBody: 'We are checking the status directly with the provider.', confirmed: 'Confirmed', notCompleted: 'Not completed', checking: 'Checking', reference: 'Reference #{id}', security: 'CasasEG only treats a payment as valid once the server confirms it.', error: 'We could not check the status. Try again or review the history.', checkAgain: 'Check again', history: 'View payment history' },
});

export default function PaymentSuccess() {
  // rental-payment-initiate devuelve `order` en la URL de retorno; las rutas internas usan `orderId`.
  const params = useLocalSearchParams<{ orderId?: string; order?: string }>();
  const orderId = params.orderId ?? params.order;
  const { palette } = useAppTheme();
  const copy = useCopy(successCopy);
  // La primera lectura (y "Comprobar de nuevo") pide al servidor que consulte al
  // proveedor; el sondeo posterior solo relee la base de datos para no llamar
  // al proveedor cada pocos segundos.
  const askProvider = useRef(true);
  const verification = useQuery({
    queryKey: paymentKeys.order(orderId ?? 'none'),
    queryFn: async () => {
      if (!askProvider.current) return fetchPaymentOrder(orderId!);
      askProvider.current = false;
      return (await confirmPaymentAfterReturn(orderId!)).order;
    },
    enabled: Boolean(orderId),
    refetchInterval: (query) => query.state.data && isOpenPaymentStatus(query.state.data.status) ? 3000 : false,
  });
  const checkAgain = () => {
    askProvider.current = true;
    void verification.refetch();
  };
  const completed = verification.data?.status === 'completed';
  const failed = verification.data?.status === 'failed' || verification.data?.status === 'cancelled' || verification.data?.status === 'expired';
  const title = completed ? copy.confirmedTitle : failed ? copy.failedTitle : copy.checkingTitle;
  const description = completed ? copy.confirmedBody : failed ? copy.failedBody : copy.checkingBody;
  const Icon = completed ? CheckCircle2 : failed ? CreditCard : Clock;
  const tone = completed ? colors.success : failed ? colors.error : colors.warning;

  return (
    <RouteScreen title={title} description={description}>
      <View style={[styles.result, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {failed ? <ErrorIllustration variant="transaction" width={200} /> : <View style={[styles.resultIcon, { backgroundColor: `${tone}12` }]}><Icon color={tone} size={36} /></View>}
        <StatusPill label={completed ? copy.confirmed : failed ? copy.notCompleted : copy.checking} tone={tone} icon={Icon} />
        <Text style={[styles.resultTitle, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.resultText, { color: palette.textSecondary }]}>{description}</Text>
        {orderId ? <Text selectable style={[styles.reference, { color: palette.textSecondary }]}>{interpolate(copy.reference, { id: orderId.slice(0, 12).toUpperCase() })}</Text> : null}
      </View>
      <View style={[styles.security, { backgroundColor: `${colors.success}0D`, borderColor: `${colors.success}25` }]}>
        <IconTile icon={ShieldCheck} tone={colors.success} size={42} />
        <Text style={[styles.securityText, { color: palette.textSecondary }]}>{copy.security}</Text>
      </View>
      {verification.isError ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{copy.error}</Text> : null}
      {orderId && !completed && !failed ? <PremiumButton variant="secondary" label={copy.checkAgain} icon={RefreshCw} loading={verification.isFetching} onPress={checkAgain} /> : null}
      <PremiumButton label={copy.history} icon={CreditCard} onPress={() => router.replace('/owner/payments')} />
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  result: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous', padding: 14, alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: cardShadow },
  resultIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  resultTitle: { ...textSize.xl, fontFamily: fontFamily.bold, textAlign: 'center' },
  resultText: { ...typography.body, maxWidth: 400, textAlign: 'center' },
  reference: { ...textSize.xs, fontFamily: fontFamily.semibold },
  security: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  securityText: { flex: 1, ...typography.body },
  error: { fontFamily: fontFamily.regular, ...textSize.sm, textAlign: 'center' },
});
