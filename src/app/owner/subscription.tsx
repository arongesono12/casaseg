import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlanBenefitsCard } from '@/components/owner/plan-benefits-card';
import { SubscriptionPaymentsCard } from '@/components/payments/subscription-payments-card';
import { RouteScreen } from '@/components/route-screen';
import { Check, Clock, CreditCard, Crown, ExternalLink, ShieldCheck, Sparkles } from '@/components/ui/icons';
import { PremiumButton, PremiumErrorState, SectionTitle, StatusPill } from '@/components/ui/premium';
import { useWindowSize } from '@/hooks/use-window-size';
import { colors, fontFamily, radius, textSize, touchTarget, typography, uiDensity, withAlpha } from '@/constants/theme';
import { useProfileId } from '@/features/auth/use-profile-id';
import {
  cancelOwnerPlanChangeCheckout,
  captureOwnerPlanChangePaypalOrder,
  createOwnerPlanChangeCheckout,
  createOwnerPlanChangeRequest,
  confirmOwnerPlanChangeFondosEg,
  confirmOwnerPlanChangeVisa,
  fetchPendingOwnerPlanChange,
  ownerPlanChangeKeys,
  paypalPaymentsEnabled,
  stripePaymentsEnabled,
  syncStripeOwnerPlanChange,
  type OwnerPlanChangeProvider,
  type OwnerPlanChangeRequest,
} from '@/features/owner/owner-plan-change.api';
import { ownerSubscriptionPaymentKeys } from '@/features/owner/owner-subscription-payments.api';
import { fetchOwnerEntitlements, fetchOwnerPlans, ownerPlanKeys } from '@/features/owner/owner-plan.api';
import { openPlanWebsite, planPurchasesEnabled } from '@/features/owner/plan-purchases';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatXaf } from '@/utils/formatters';
import { openVisaCheckout, visaPaymentsEnabled } from '@/features/payments/visa-checkout';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const subscriptionCopy = defineCopy({
  es: { current: 'Tu plan actual', noPlan: 'Sin plan activo', usage: '{used} de {max} viviendas publicadas', canPublish: 'Puedes publicar', limitReached: 'Límite alcanzado', plansTitle: 'Amplía tu capacidad', monthly: 'Mensual', yearly: 'Anual', properties: 'Hasta {count} viviendas', perMonth: '{price} al mes', perYear: '{price} al año', payment: 'Método de pago', fondoseg: 'FondosEG', stripe: 'Tarjeta bancaria', paypal: 'PayPal', visa: 'Visa', terms: 'Acepto las condiciones de suscripción y el importe indicado para el plan seleccionado.', readTerms: 'Leer condiciones', selectPlan: 'Elige un plan para continuar', pay: 'Pagar {price}', noMethods: 'Los pagos en línea no están habilitados todavía.', pendingTitle: 'Cambio de plan pendiente', pendingBody: 'El plan se actualizará cuando el proveedor confirme el pago. Puedes continuar con el pago o cancelar este intento.', resume: 'Continuar pago', cancel: 'Cancelar intento', changeNote: 'El nuevo cupo se activa al confirmarse el pago en el servidor.', loading: 'Cargando planes', error: 'No pudimos cargar los planes', errorBody: 'Comprueba la conexión y vuelve a intentarlo.', noUpgrade: 'Ya tienes el plan con mayor capacidad disponible.', noCurrent: 'No encontramos un plan activo para tu cuenta. Contacta con soporte para revisar tu suscripción.' },
  fr: { current: 'Votre formule actuelle', noPlan: 'Aucune formule active', usage: '{used} sur {max} logements publiés', canPublish: 'Publication possible', limitReached: 'Limite atteinte', plansTitle: 'Augmentez votre capacité', monthly: 'Mensuel', yearly: 'Annuel', properties: 'Jusqu’à {count} logements', perMonth: '{price} par mois', perYear: '{price} par an', payment: 'Moyen de paiement', fondoseg: 'FondosEG', stripe: 'Carte bancaire', paypal: 'PayPal', visa: 'Visa', terms: 'J’accepte les conditions d’abonnement et le montant indiqué pour la formule choisie.', readTerms: 'Lire les conditions', selectPlan: 'Choisissez une formule pour continuer', pay: 'Payer {price}', noMethods: 'Les paiements en ligne ne sont pas encore activés.', pendingTitle: 'Changement de formule en attente', pendingBody: 'La formule sera mise à jour après confirmation du paiement. Vous pouvez reprendre le paiement ou annuler cette tentative.', resume: 'Reprendre le paiement', cancel: 'Annuler la tentative', changeNote: 'La nouvelle capacité sera activée après confirmation du paiement par le serveur.', loading: 'Chargement des formules', error: 'Impossible de charger les formules', errorBody: 'Vérifiez la connexion et réessayez.', noUpgrade: 'Vous avez déjà la formule offrant la plus grande capacité.', noCurrent: 'Aucune formule active trouvée. Contactez le support pour vérifier votre abonnement.' },
  en: { current: 'Your current plan', noPlan: 'No active plan', usage: '{used} of {max} properties published', canPublish: 'You can publish', limitReached: 'Limit reached', plansTitle: 'Increase your capacity', monthly: 'Monthly', yearly: 'Yearly', properties: 'Up to {count} properties', perMonth: '{price} per month', perYear: '{price} per year', payment: 'Payment method', fondoseg: 'FondosEG', stripe: 'Bank card', paypal: 'PayPal', visa: 'Visa', terms: 'I accept the subscription terms and the displayed price for the selected plan.', readTerms: 'Read the terms', selectPlan: 'Choose a plan to continue', pay: 'Pay {price}', noMethods: 'Online payments are not enabled yet.', pendingTitle: 'Plan change pending', pendingBody: 'Your plan will update after the provider confirms payment. You can continue checkout or cancel this attempt.', resume: 'Continue payment', cancel: 'Cancel attempt', changeNote: 'The new capacity becomes active after the server confirms payment.', loading: 'Loading plans', error: 'We could not load plans', errorBody: 'Check your connection and try again.', noUpgrade: 'You already have the plan with the highest capacity.', noCurrent: 'No active plan was found. Contact support to review your subscription.' },
});

// En Android e iOS la pantalla muestra el plan y los pagos hechos; el cambio de plan se hace en la web.
const planInfoCopy = defineCopy({
  es: { subtitle: 'Consulta tu plan y las viviendas que puedes publicar.', starter: 'Plan inicial', manage: 'Gestionar plan en la web', manageHint: 'Se abre casaseg.com dentro de la app. Puede pedirte iniciar sesión la primera vez.', manageError: 'No se pudo abrir la web. Inténtalo de nuevo.' },
  fr: { subtitle: 'Consultez votre formule et le nombre de logements que vous pouvez publier.', starter: 'Formule de départ', manage: 'Gérer la formule sur le site', manageHint: 'casaseg.com s’ouvre dans l’application. Une connexion peut être demandée la première fois.', manageError: 'Impossible d’ouvrir le site. Réessayez.' },
  en: { subtitle: 'See your plan and how many homes you can list.', starter: 'Starter plan', manage: 'Manage plan on the web', manageHint: 'casaseg.com opens inside the app. You may need to sign in the first time.', manageError: 'Could not open the website. Try again.' },
});

export default function Subscription() {
  const { palette } = useAppTheme();
  const { t, locale } = useI18n();
  const copy = useCopy(subscriptionCopy);
  const info = useCopy(planInfoCopy);
  const { twoPanes: wide } = useWindowSize();
  const { user } = useAuth();
  const profileId = useProfileId();
  const queryClient = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isYearly, setIsYearly] = useState(false);
  const [provider, setProvider] = useState<OwnerPlanChangeProvider | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const plans = useQuery({ queryKey: ownerPlanKeys.plans, queryFn: fetchOwnerPlans });
  const entitlements = useQuery({ queryKey: ownerPlanKeys.entitlements(profileId ?? 'none'), queryFn: fetchOwnerEntitlements, enabled: Boolean(profileId) });
  // Un cambio pendiente con tarjeta se comprueba en Stripe antes de mostrarlo:
  // si ya se cobró (o caducó), el servidor lo resuelve y deja de bloquear.
  const pending = useQuery({
    queryKey: ownerPlanChangeKeys.pending(profileId ?? 'none'),
    queryFn: async () => {
      const request = await fetchPendingOwnerPlanChange(profileId!);
      if (request?.paymentMethod !== 'stripe' || request.paymentStatus === 'completed') return request;
      const status = await syncStripeOwnerPlanChange(request.id).catch(() => 'pending');
      if (status === 'pending') return request;
      await queryClient.invalidateQueries({ queryKey: ownerPlanKeys.entitlements(profileId ?? 'none') });
      return fetchPendingOwnerPlanChange(profileId!);
    },
    enabled: Boolean(profileId),
  });
  const refetchPending = pending.refetch;
  // Al volver del navegador, el plan y los pagos pueden haber cambiado en la web.
  const refreshAfterWeb = useCallback(() => Promise.all([
    refetchPending(),
    ...(planPurchasesEnabled ? [] : [
      queryClient.invalidateQueries({ queryKey: ownerPlanKeys.entitlements(profileId ?? 'none') }),
      queryClient.invalidateQueries({ queryKey: ownerPlanKeys.capabilities(profileId ?? 'none') }),
      queryClient.invalidateQueries({ queryKey: ownerSubscriptionPaymentKeys.list(profileId ?? 'none') }),
    ]),
  ]), [profileId, queryClient, refetchPending]);
  useEffect(() => {
    if (!profileId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshAfterWeb();
    });
    return () => subscription.remove();
  }, [profileId, refreshAfterWeb]);
  const manageOnWeb = useMutation({
    retry: false,
    mutationFn: () => openPlanWebsite('manage'),
    onSettled: () => void refreshAfterWeb(),
  });
  const current = entitlements.data;
  const currentPlan = plans.data?.find((plan) => plan.type === current?.planType);
  const upgradePlans = plans.data?.filter((plan) => plan.maxProperties > (currentPlan?.maxProperties ?? 0)) ?? [];
  // Con el plan máximo no hay nada que elegir: la segunda columna quedaría vacía.
  const twoPanes = planPurchasesEnabled && wide && upgradePlans.length > 0;
  const selectedPlan = upgradePlans.find((plan) => plan.id === selectedPlanId) ?? null;
  const providers: OwnerPlanChangeProvider[] = [
    'fondoseg',
    ...(stripePaymentsEnabled ? ['stripe' as const] : []),
    ...(paypalPaymentsEnabled ? ['paypal' as const] : []),
    ...(visaPaymentsEnabled ? ['visa' as const] : []),
  ];

  const refreshSubscription = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ownerPlanKeys.entitlements(profileId ?? 'none') }),
      queryClient.invalidateQueries({ queryKey: ownerPlanChangeKeys.pending(profileId ?? 'none') }),
    ]);
  };

  const openCheckout = async (checkoutProvider: OwnerPlanChangeProvider, requestId: string) => {
    const checkout = await createOwnerPlanChangeCheckout(checkoutProvider, requestId);
    if (checkoutProvider === 'visa') {
      await openVisaCheckout(checkout.checkoutUrl, '/owner/subscription');
      await confirmOwnerPlanChangeVisa(requestId).catch(() => undefined);
      await refreshSubscription();
      return;
    }
    await WebBrowser.openBrowserAsync(checkout.checkoutUrl);
    if (checkoutProvider === 'fondoseg') {
      await confirmOwnerPlanChangeFondosEg(requestId).catch(() => undefined);
    } else if (checkoutProvider === 'stripe') {
      await syncStripeOwnerPlanChange(requestId).catch(() => undefined);
    } else if (checkoutProvider === 'paypal' && checkout.orderId) {
      await captureOwnerPlanChangePaypalOrder(requestId, checkout.orderId).catch(() => undefined);
    }
    await refreshSubscription();
  };

  const startChange = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!user || !profileId || !currentPlan || !selectedPlan || !provider || !acceptedTerms) throw new Error('Completa la selección del plan, el método de pago y las condiciones.');
      const requestId = await createOwnerPlanChangeRequest({
        user: { id: profileId, name: user.name, email: user.email },
        currentPlanType: currentPlan.type,
        planType: selectedPlan.type,
        isYearly,
        provider,
      });
      try {
        await openCheckout(provider, requestId);
        return requestId;
      } catch (error) {
        await cancelOwnerPlanChangeCheckout(provider, requestId).catch(() => undefined);
        throw error;
      }
    },
    onSettled: refreshSubscription,
  });

  const resumeChange = useMutation({
    retry: false,
    mutationFn: async (request: OwnerPlanChangeRequest) => openCheckout(request.paymentMethod, request.id),
    onSettled: refreshSubscription,
  });
  const cancelChange = useMutation({
    retry: false,
    mutationFn: (request: OwnerPlanChangeRequest) => cancelOwnerPlanChangeCheckout(request.paymentMethod, request.id),
    onSettled: refreshSubscription,
  });

  const option = (selected: boolean, label: string, onPress: () => void, detail?: string) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.option, { borderColor: selected ? colors.brand : palette.border, backgroundColor: selected ? withAlpha(colors.brand, 0.1) : palette.surface }]}>
      <Text style={[styles.optionLabel, { color: palette.text }]}>{label}</Text>
      {detail ? <Text style={[styles.optionDetail, { color: palette.textSecondary }]}>{detail}</Text> : null}
    </Pressable>
  );

  const pendingRequest = pending.data;
  const errorMessage = startChange.error?.message ?? resumeChange.error?.message ?? cancelChange.error?.message;

  return (
    <RouteScreen wideContent={twoPanes} title={t('subscription')} description={planPurchasesEnabled ? t('subscriptionSubtitle') : info.subtitle}>
      <View style={twoPanes ? styles.columns : styles.group}>
      <View style={twoPanes ? styles.column : styles.group}>
      {/* Tarjeta plana de la referencia: borde fino, texto en tinta, sin degradado. */}
      <View style={[styles.plan, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.planTop}>
          <View style={[styles.crown, { backgroundColor: palette.subtle }]}><Crown color={palette.text} size={26} /></View>
          {current ? <StatusPill label={current.canPublish ? copy.canPublish : copy.limitReached} tone={current.canPublish ? colors.success : colors.warning} icon={Sparkles} /> : null}
        </View>
        <View style={styles.planCopy}>
          <Text style={[styles.eyebrow, { color: palette.textSecondary }]}>{copy.current}</Text>
          <Text style={[styles.name, { color: palette.text }]}>{currentPlan?.name ?? (current?.planType === 'free_tier' ? info.starter : copy.noPlan)}</Text>
          {current ? <Text style={[styles.planDescription, { color: palette.textSecondary }]}>{interpolate(copy.usage, { used: current.usedProperties, max: current.maxProperties })}</Text> : null}
        </View>
      </View>

      {pending.isLoading ? <LoadingSkeleton variant="card" count={1} label={copy.loading} /> : null}
      {pendingRequest ? (
        <View style={[styles.pendingCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <StatusPill label={copy.pendingTitle} tone={colors.warning} icon={Clock} />
          <Text style={[styles.pendingBody, { color: palette.textSecondary }]}>{copy.pendingBody}</Text>
          {pendingRequest.paymentStatus !== 'completed' ? (
            <>
              <PremiumButton label={copy.resume} icon={CreditCard} loading={resumeChange.isPending} disabled={resumeChange.isPending || cancelChange.isPending} onPress={() => resumeChange.mutate(pendingRequest)} />
              <PremiumButton variant="secondary" label={copy.cancel} loading={cancelChange.isPending} disabled={cancelChange.isPending || resumeChange.isPending} onPress={() => cancelChange.mutate(pendingRequest)} />
            </>
          ) : null}
        </View>
      ) : null}

      {!planPurchasesEnabled && !pendingRequest ? (
        <View style={styles.benefits}>
          <PremiumButton label={info.manage} icon={ExternalLink} loading={manageOnWeb.isPending} disabled={manageOnWeb.isPending} onPress={() => manageOnWeb.mutate()} />
          <Text style={[styles.noteText, { color: palette.textSecondary }]}>{info.manageHint}</Text>
          {manageOnWeb.isError ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{info.manageError}</Text> : null}
        </View>
      ) : null}

      {profileId ? <PlanBenefitsCard profileId={profileId} /> : null}

      </View>
      {planPurchasesEnabled ? <View style={twoPanes ? styles.column : styles.group}>
      <SectionTitle title={copy.plansTitle} />
      {plans.isLoading ? <LoadingSkeleton variant="card" label={copy.loading} /> : null}
      {plans.isError ? <PremiumErrorState title={copy.error} description={copy.errorBody} onRetry={() => void plans.refetch()} /> : null}
      {!currentPlan && !plans.isLoading && !plans.isError ? <Text style={[styles.noteText, { color: palette.textSecondary }]}>{copy.noCurrent}</Text> : null}
      {currentPlan && upgradePlans.length === 0 && !pendingRequest ? <Text style={[styles.noteText, { color: palette.textSecondary }]}>{copy.noUpgrade}</Text> : null}

      {currentPlan && upgradePlans.length > 0 && !pendingRequest ? (
        <>
          <View style={styles.row}>
            {option(!isYearly, copy.monthly, () => setIsYearly(false))}
            {option(isYearly, copy.yearly, () => setIsYearly(true))}
          </View>
          <View style={styles.benefits}>
            {upgradePlans.map((plan) => option(
              selectedPlan?.id === plan.id,
              plan.name,
              () => setSelectedPlanId(plan.id),
              `${interpolate(copy.properties, { count: plan.maxProperties })} · ${interpolate(isYearly ? copy.perYear : copy.perMonth, { price: formatXaf(isYearly ? plan.priceYearly : plan.priceMonthly, undefined, locale) })}`,
            ))}
          </View>
          <SectionTitle title={copy.payment} />
          <View style={styles.row}>
            {providers.map((method) => option(provider === method, method === 'fondoseg' ? copy.fondoseg : method === 'stripe' ? copy.stripe : method === 'visa' ? copy.visa : copy.paypal, () => setProvider(method)))}
          </View>
          {providers.length === 0 ? <Text style={[styles.noteText, { color: palette.textSecondary }]}>{copy.noMethods}</Text> : null}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: acceptedTerms }} onPress={() => setAcceptedTerms((value) => !value)} style={styles.consent}>
            {acceptedTerms ? <Check color={colors.success} size={20} /> : <View style={[styles.checkbox, { borderColor: palette.border }]} />}
            <Text style={[styles.noteText, styles.flex, { color: palette.textSecondary }]}>{copy.terms}</Text>
          </Pressable>
          <PremiumButton variant="secondary" label={copy.readTerms} onPress={() => router.push('/legal/terms' as Href)} />
          <PremiumButton
            label={selectedPlan ? interpolate(copy.pay, { price: formatXaf(isYearly ? selectedPlan.priceYearly : selectedPlan.priceMonthly, undefined, locale) }) : copy.selectPlan}
            icon={CreditCard}
            loading={startChange.isPending}
            disabled={!selectedPlan || !provider || !acceptedTerms || providers.length === 0 || startChange.isPending || !profileId}
            onPress={() => startChange.mutate()}
          />
        </>
      ) : null}

      </View> : null}
      </View>
      {errorMessage ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{errorMessage}</Text> : null}
      {planPurchasesEnabled ? <View style={[styles.guarantee, { backgroundColor: `${colors.success}0D`, borderColor: `${colors.success}25` }]}>
        <ShieldCheck color={colors.success} size={23} />
        <Text style={[styles.guaranteeText, { color: palette.textSecondary }]}>{copy.changeNote}</Text>
      </View> : null}
      {profileId ? <SubscriptionPaymentsCard profileId={profileId} /> : null}
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: uiDensity.sectionGap },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  column: { flex: 1, minWidth: 0, gap: uiDensity.sectionGap },
  plan: { borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, padding: 20, gap: 16, boxShadow: '0 2px 10px rgba(0,0,0,0.08)' },
  planTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  crown: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  planCopy: { gap: 6 },
  eyebrow: { ...textSize.xs, fontFamily: fontFamily.semibold },
  name: { ...textSize.display, fontFamily: fontFamily.semibold, letterSpacing: -0.6 },
  planDescription: { ...typography.body },
  benefits: { gap: 10 },
  option: { minHeight: touchTarget, borderWidth: 1, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center', gap: 3, flexGrow: 1, flexBasis: 145 },
  optionLabel: { ...textSize.sm, fontFamily: fontFamily.semibold },
  optionDetail: { ...textSize.xs, fontFamily: fontFamily.regular },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pendingCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 16, gap: 10 },
  pendingBody: { ...typography.body },
  noteText: { ...typography.body },
  consent: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: { width: 20, height: 20, borderWidth: 1.5, borderRadius: 6 },
  flex: { flex: 1 },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
  guarantee: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  guaranteeText: { flex: 1, ...typography.body },
});




