import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DocumentPickerResult } from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { OwnerStarterPanel } from '@/components/owner/owner-starter-panel';
import { PlanCard } from '@/components/owner/plan-card';
import { SubscriptionPaymentsCard } from '@/components/payments/subscription-payments-card';
import { PaymentProviderLogo, type PaymentProviderWithLogo } from '@/components/payments/payment-provider-logo';
import { RouteScreen } from '@/components/route-screen';
import { Calendar, CheckCircle2, Clock, FileText } from '@/components/ui/icons';
import { PremiumButton, StatusPill } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, touchTarget, typography } from '@/constants/theme';
import { useProfileIdQuery } from '@/features/auth/use-profile-id';
import { startKycVerification } from '@/features/compliance/compliance.api';
import { ownerSubscriptionPaymentKeys } from '@/features/owner/owner-subscription-payments.api';
import { IDENTITY_DOCUMENT_TYPES, parseDisplayDate } from '@/features/owner/identity-documents';
import { fetchOwnerPlans, ownerPlanKeys, startOwnerStarterPlan, type OwnerPlanType } from '@/features/owner/owner-plan.api';
import {
  cancelOwnerUpgradeRequest,
  completeOwnerUpgradeAfterVerification,
  fetchPendingUpgradeRequest,
  canResumeOwnerCheckout,
  ownerUpgradePaymentMethods,
  ownerUpgradeCardEnabled,
  resumeOwnerUpgradeCheckout,
  syncOwnerUpgradeStripePayment,
  submitOwnerUpgradeRequest,
  validateOwnerUpgradeInput,
  type OwnerDocumentType,
  type OwnerUpgradeInput,
  type OwnerUpgradePaymentMethod,
  type PickedPdf,
} from '@/features/owner/owner-upgrade.api';
import { openPlanWebsite, planPurchasesEnabled } from '@/features/owner/plan-purchases';
import { loadDocumentPicker } from '@/lib/optional-native-modules';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, interpolate, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const onboardingCopy = defineCopy({
  es: { title: 'Hazte propietario', step: 'Paso {current} de {total}', plan: 'Elige tu plan', monthly: 'Mensual', yearly: 'Anual', properties: 'Hasta {count} propiedades', payment: 'Método de pago', paymentNote: 'Administración confirma el pago antes de activar tu cuenta de propietario.', fondoseg: 'FondosEG · pago seguro', muni_dinero: 'Muni Dinero', bank_transfer: 'Transferencia bancaria', visa: 'Visa · pago con tarjeta', stripe: 'Tarjeta de Crédito', stripeUnavailable: 'Próximamente', paypal: 'PayPal', ecobank: 'Ecobank Pay', phone: 'Teléfono de contacto', personal: 'Datos personales', ownerType: 'Tipo de propietario', individual: 'Particular', agency: 'Agencia inmobiliaria', fullName: 'Nombre completo', residence: 'Lugar de residencia', nationality: 'Nacionalidad', dni: 'DIP', passport: 'Pasaporte', residence_card: 'Tarjeta de residencia', documentNumber: 'Número de documento', documentExpiresAt: 'Fecha de caducidad (DD/MM/AAAA)', documentExpiresHint: 'No aceptamos documentos caducados.', titlePdf: 'Título de propiedad (PDF, máx. 10 MB)', pickPdf: 'Elegir PDF', terms: 'Términos', acceptTerms: 'Acepto los términos, la política de privacidad y las condiciones de suscripción.', readTerms: 'Leer los términos', back: 'Atrás', next: 'Continuar', submit: 'Enviar solicitud', sentTitle: 'Solicitud enviada', sentBody: 'Revisaremos tus datos y el pago. Te avisaremos cuando tu cuenta de propietario esté activa.', pendingTitle: 'Solicitud en revisión', pendingBody: 'Ya tienes una solicitud pendiente. Te avisaremos cuando administración la revise.', loading: 'Cargando planes', ownerOnly: 'Ya tienes una cuenta de propietario.', backToProfile: 'Volver al perfil' },
  fr: { title: 'Devenez propriétaire', step: 'Étape {current} sur {total}', plan: 'Choisissez votre formule', monthly: 'Mensuel', yearly: 'Annuel', properties: 'Jusqu’à {count} logements', payment: 'Moyen de paiement', paymentNote: 'L’administration confirme le paiement avant d’activer votre compte propriétaire.', fondoseg: 'FondosEG · paiement sécurisé', muni_dinero: 'Muni Dinero', bank_transfer: 'Virement bancaire', visa: 'Visa · paiement par carte', stripe: 'Carte de crédit', stripeUnavailable: 'Bientôt disponible', paypal: 'PayPal', ecobank: 'Ecobank Pay', phone: 'Téléphone de contact', personal: 'Données personnelles', ownerType: 'Type de propriétaire', individual: 'Particulier', agency: 'Agence immobilière', fullName: 'Nom complet', residence: 'Lieu de résidence', nationality: 'Nationalité', dni: 'Carte d’identité', passport: 'Passeport', residence_card: 'Carte de résident', documentNumber: 'Numéro du document', documentExpiresAt: 'Date d’expiration (JJ/MM/AAAA)', documentExpiresHint: 'Les documents expirés ne sont pas acceptés.', titlePdf: 'Titre de propriété (PDF, 10 Mo max.)', pickPdf: 'Choisir un PDF', terms: 'Conditions', acceptTerms: 'J’accepte les conditions, la politique de confidentialité et les conditions d’abonnement.', readTerms: 'Lire les conditions', back: 'Retour', next: 'Continuer', submit: 'Envoyer la demande', sentTitle: 'Demande envoyée', sentBody: 'Nous vérifierons vos données et le paiement. Nous vous préviendrons quand votre compte propriétaire sera actif.', pendingTitle: 'Demande en cours d’examen', pendingBody: 'Vous avez déjà une demande en attente. Nous vous préviendrons après son examen.', loading: 'Chargement des formules', ownerOnly: 'Vous avez déjà un compte propriétaire.', backToProfile: 'Retour au profil' },
  en: { title: 'Become an owner', step: 'Step {current} of {total}', plan: 'Choose your plan', monthly: 'Monthly', yearly: 'Yearly', properties: 'Up to {count} properties', payment: 'Payment method', paymentNote: 'Administration confirms the payment before activating your owner account.', fondoseg: 'FondosEG · secure checkout', muni_dinero: 'Muni Dinero', bank_transfer: 'Bank transfer', visa: 'Visa · card payment', stripe: 'Credit card', stripeUnavailable: 'Coming soon', paypal: 'PayPal', ecobank: 'Ecobank Pay', phone: 'Contact phone', personal: 'Personal details', ownerType: 'Owner type', individual: 'Individual', agency: 'Real estate agency', fullName: 'Full name', residence: 'Place of residence', nationality: 'Nationality', dni: 'ID card', passport: 'Passport', residence_card: 'Residence card', documentNumber: 'Document number', documentExpiresAt: 'Expiry date (DD/MM/YYYY)', documentExpiresHint: 'Expired documents are not accepted.', titlePdf: 'Property title deed (PDF, max 10 MB)', pickPdf: 'Choose PDF', terms: 'Terms', acceptTerms: 'I accept the terms, the privacy policy and the subscription conditions.', readTerms: 'Read the terms', back: 'Back', next: 'Continue', submit: 'Send request', sentTitle: 'Request sent', sentBody: 'We will review your details and the payment, and let you know when your owner account is active.', pendingTitle: 'Request under review', pendingBody: 'You already have a pending request. We will let you know once it has been reviewed.', loading: 'Loading plans', ownerOnly: 'You already have an owner account.', backToProfile: 'Back to profile' },
});

const pendingCopy = defineCopy({
  es: { cancel: 'Cancelar solicitud', cancelError: 'No se pudo cancelar la solicitud.', resume: 'Continuar pago con FondosEG', resumeVisa: 'Continuar pago con Visa', resumeStripe: 'Continuar pago con tarjeta', resumePaypal: 'Continuar pago con PayPal', verify: 'Verificar identidad', manual: 'Tu verificación se ha enviado para revisión manual.' },
  fr: { cancel: 'Annuler la demande', cancelError: 'Impossible d’annuler la demande.', resume: 'Continuer le paiement avec FondosEG', resumeVisa: 'Continuer le paiement avec Visa', resumeStripe: 'Continuer le paiement par carte', resumePaypal: 'Continuer le paiement avec PayPal', verify: 'Vérifier votre identité', manual: 'Votre vérification a été envoyée pour examen manuel.' },
  en: { cancel: 'Cancel request', cancelError: 'Could not cancel the request.', resume: 'Continue payment with FondosEG', resumeVisa: 'Continue payment with Visa', resumeStripe: 'Continue card payment', resumePaypal: 'Continue payment with PayPal', verify: 'Verify identity', manual: 'Your verification was submitted for manual review.' },
});
const starterCopy = defineCopy({
  es: { title: 'Empieza con una vivienda gratis', action: 'Activar plan inicial', unavailable: 'El plan inicial no está disponible para esta cuenta. Puedes elegir un plan de propietario.', error: 'No pudimos activar el plan inicial. Inténtalo de nuevo.' },
  fr: { title: 'Commencez avec un logement gratuit', action: 'Activer la formule de départ', unavailable: 'La formule de départ n’est pas disponible pour ce compte. Vous pouvez choisir une formule propriétaire.', error: 'Impossible d’activer la formule de départ. Réessayez.' },
  en: { title: 'Start with one free listing', action: 'Activate starter plan', unavailable: 'The starter plan is unavailable for this account. You can choose an owner plan.', error: 'Could not activate the starter plan. Please try again.' },
});

const frequencyCopy = defineCopy({
  es: { monthly: 'Flexibilidad para comenzar a publicar.', yearly: 'Una renovación para todo el año.' },
  fr: { monthly: 'De la souplesse pour commencer à publier.', yearly: 'Un renouvellement pour toute l’année.' },
  en: { monthly: 'Flexible billing to start publishing.', yearly: 'One renewal for the whole year.' },
});


// Logo oficial de cada pasarela de pago (la tarjeta conserva el texto sin logo).
const paymentMethodLogos: Partial<Record<OwnerUpgradePaymentMethod, PaymentProviderWithLogo>> = {
  fondoseg: 'fondoseg',
  muni_dinero: 'muni_dinero',
  ecobank: 'ecobank_pay',
};

function resumeLabelFor(method: string, text: { resume: string; resumeVisa: string; resumeStripe: string; resumePaypal: string }): string {
  const labels: Record<string, string> = { visa: text.resumeVisa, stripe: text.resumeStripe, paypal: text.resumePaypal };
  return labels[method] ?? text.resume;
}

const approvalCopy = defineCopy({
  es: { title: 'Aprobada · verifica tu correo', body: 'Tu solicitud está aprobada. Verifica tu correo y activa tu espacio de propietario.', activate: 'Activar cuenta de propietario' },
  fr: { title: 'Approuvée · vérifiez votre e-mail', body: 'Votre demande est approuvée. Vérifiez votre e-mail et activez votre espace propriétaire.', activate: 'Activer le compte propriétaire' },
  en: { title: 'Approved · verify your email', body: 'Your request is approved. Verify your email and activate your owner account.', activate: 'Activate owner account' },
});

const steps = ['plan', 'payment', 'personal', 'terms'] as const;
type Step = (typeof steps)[number];

export default function OwnerOnboarding() {
  const { palette } = useAppTheme();
  const copy = useCopy(onboardingCopy);
  const frequency = useCopy(frequencyCopy);
  const starterText = useCopy(starterCopy);
  const pendingText = useCopy(pendingCopy);
  const approvalText = useCopy(approvalCopy);
  const queryClient = useQueryClient();
  const { user, role } = useAuth();
  const profile = useProfileIdQuery();
  const profileId = profile.data;

  const [step, setStep] = useState<Step>('plan');
  const [planType, setPlanType] = useState<OwnerPlanType | null>(null);
  const [isYearly, setIsYearly] = useState(false);
  const [ownerType, setOwnerType] = useState<'individual' | 'agency'>('individual');
  const [paymentMethod, setPaymentMethod] = useState<OwnerUpgradePaymentMethod>('muni_dinero');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [residenceLocation, setResidenceLocation] = useState('');
  const [nationality, setNationality] = useState('');
  const [documentType, setDocumentType] = useState<OwnerDocumentType>('dni');
  const [documentNumber, setDocumentNumber] = useState('');
  const [documentExpiresText, setDocumentExpiresText] = useState('');
  const [titlePdf, setTitlePdf] = useState<PickedPdf | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const plans = useQuery({ queryKey: ownerPlanKeys.plans, queryFn: fetchOwnerPlans, enabled: planPurchasesEnabled });
  const pending = useQuery({
    queryKey: ['owner-upgrade', 'pending', profileId ?? 'none'],
    queryFn: async () => {
      const request = await fetchPendingUpgradeRequest(profileId!);
      if (request?.paymentMethod !== 'stripe' || request.paymentStatus === 'completed') return request;
      await syncOwnerUpgradeStripePayment(request.id).catch(() => undefined);
      return fetchPendingUpgradeRequest(profileId!);
    },
    enabled: Boolean(profileId),
  });
  const starter = useMutation({
    mutationFn: startOwnerStarterPlan,
    retry: false,
    networkMode: 'online',
    onSuccess: async (activated) => {
      if (activated) await queryClient.invalidateQueries({ queryKey: ['auth', 'database-role', user?.id ?? 'guest'] });
    },
  });
  useEffect(() => {
    if (starter.data && role === 'owner') router.replace('/owner');
  }, [starter.data, role]);
  const refetchPending = pending.refetch;
  const userId = user?.id ?? 'guest';
  // Al volver del navegador: la solicitud, el rol y los pagos pueden haber cambiado en la web.
  const refreshAfterWeb = useCallback(() => Promise.all([
    refetchPending(),
    queryClient.invalidateQueries({ queryKey: ['auth', 'database-role', userId] }),
    queryClient.invalidateQueries({ queryKey: ownerSubscriptionPaymentKeys.list(profileId ?? 'none') }),
  ]), [profileId, queryClient, refetchPending, userId]);
  useEffect(() => {
    if (!profileId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshAfterWeb();
    });
    return () => subscription.remove();
  }, [profileId, refreshAfterWeb]);
  const openWeb = useMutation({
    retry: false,
    mutationFn: () => openPlanWebsite('onboarding'),
    onSettled: () => void refreshAfterWeb(),
  });
  const cancelRequest = useMutation({
    mutationFn: () => cancelOwnerUpgradeRequest(pending.data!.id),
    onSuccess: () => void pending.refetch(),
  });
  const completeRequest = useMutation({
    retry: false,
    mutationFn: () => completeOwnerUpgradeAfterVerification(pending.data!.id, profileId!),
    onSuccess: async () => {
      await Promise.all([
        pending.refetch(),
        queryClient.invalidateQueries({ queryKey: ['auth', 'database-role', user?.id ?? 'guest'] }),
      ]);
    },
  });
  const resumePayment = useMutation({
    retry: false,
    mutationFn: () => resumeOwnerUpgradeCheckout(pending.data!),
    onSettled: () => void pending.refetch(),
  });
  const input: OwnerUpgradeInput | null = planType ? { planType, ownerType, isYearly, paymentMethod, phoneNumber, fullName, residenceLocation, nationality, documentType, documentNumber, documentExpiresAt: parseDisplayDate(documentExpiresText) } : null;
  const submit = useMutation({
    retry: false,
    mutationFn: () => {
      if (!input || !titlePdf || !profileId || !user) throw new Error(copy.loading);
      return submitOwnerUpgradeRequest({ user: { id: profileId, name: user.name, email: user.email }, input, titlePdf });
    },
  });

  if (role && role !== 'client') return <Finished title={copy.title} body={copy.ownerOnly} action={copy.backToProfile} />;
  if (submit.data) return <Finished title={copy.sentTitle} body={copy.sentBody} action={copy.backToProfile} showKyc />;
  if (pending.data) return <Finished
    title={pending.data.status === 'approved_pending_verification' ? approvalText.title : copy.pendingTitle}
    body={pending.data.status === 'approved_pending_verification' ? approvalText.body : copy.pendingBody}
    action={copy.backToProfile}
    showKyc
    activateLabel={pending.data.status === 'approved_pending_verification' ? approvalText.activate : undefined}
    onActivate={() => completeRequest.mutate()}
    activateBusy={completeRequest.isPending}
    activateError={completeRequest.error?.message}
    cancelLabel={pending.data.status === 'pending' && pending.data.paymentStatus !== 'completed' ? pendingText.cancel : undefined}
    onCancel={() => cancelRequest.mutate()}
    cancelBusy={cancelRequest.isPending}
    cancelError={cancelRequest.error?.message}
    resumeLabel={canResumeOwnerCheckout(pending.data) ? resumeLabelFor(pending.data.paymentMethod, pendingText) : undefined}
    onResume={canResumeOwnerCheckout(pending.data) ? () => resumePayment.mutate() : undefined}
    resumeBusy={resumePayment.isPending}
    resumeError={resumePayment.error?.message}
    paymentsProfileId={planPurchasesEnabled ? undefined : profileId}
  />;

  if (!planPurchasesEnabled) return <OwnerStarterPanel
    ready={Boolean(profileId) && !pending.isPending}
    loadFailed={profile.isError && !profile.isFetching}
    onRetry={() => void profile.refetch()}
    busy={starter.isPending || starter.data === true}
    failed={starter.isError}
    unavailable={starter.data === false}
    onActivate={() => starter.mutate()}
    webBusy={openWeb.isPending}
    webFailed={openWeb.isError}
    onOpenWeb={() => openWeb.mutate()}
  />;

  const index = steps.indexOf(step);
  const field = (value: string, onChange: (next: string) => void, label: string, keyboardType: 'default' | 'phone-pad' = 'default') => (
    <AppTextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={label} placeholderTextColor={palette.muted} keyboardType={keyboardType} style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]} />
  );
  const option = (selected: boolean, label: string, onPress: () => void, detail?: string, disabled = false, leading?: ReactNode) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={[styles.option, leading ? styles.optionWithLeading : null, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: selected ? palette.brandSoft : palette.surface }, selected && styles.selectedBorder]}>
      {leading}
      <View style={styles.optionCopy}>
        <Text style={[styles.optionLabel, { color: palette.text }]}>{label}</Text>
        {detail ? <Text style={[styles.hint, { color: palette.textSecondary }]}>{detail}</Text> : null}
      </View>
    </Pressable>
  );

  const pickPdf = async () => {
    setStepError(null);
    let result: DocumentPickerResult;
    try {
      const DocumentPicker = await loadDocumentPicker();
      result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    } catch (error) {
      return setStepError(error instanceof Error ? error.message : copy.pickPdf);
    }
    if (result.canceled) return;
    const asset = result.assets[0];
    setTitlePdf({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? undefined, size: asset.size ?? undefined });
  };

  const next = () => {
    setStepError(null);
    if (step === 'plan' && !planType) return;
    if (step === 'personal' && input) {
      const error = validateOwnerUpgradeInput(input);
      if (error) return setStepError(error);
      if (!titlePdf) return setStepError(copy.titlePdf);
    }
    if (step === 'terms') return submit.mutate();
    setStep(steps[index + 1]);
  };

  return (
    <RouteScreen title={copy.title} description={interpolate(copy.step, { current: index + 1, total: steps.length })}>
      <View style={[styles.progressTrack, { backgroundColor: palette.subtle }]}>
        <View style={[styles.progress, { width: `${((index + 1) / steps.length) * 100}%` }]} />
      </View>

      {step === 'plan' ? (
        <View style={styles.group}>
          {profileId && pending.isSuccess && (
            <View style={styles.group}>
              <Text accessibilityRole="header" style={[styles.label, { color: palette.text }]}>{starterText.title}</Text>
              <PremiumButton variant="secondary" label={starterText.action} loading={starter.isPending} disabled={starter.isPaused || starter.data !== undefined} onPress={() => starter.mutate()} />
              {starter.isError && <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{starterText.error}</Text>}
              {starter.data === false && <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: palette.textSecondary }]}>{starterText.unavailable}</Text>}
            </View>
          )}
          <Text style={[styles.label, { color: palette.text }]}>{copy.plan}</Text>
          <View style={styles.billingChoices}>{([
            [false, copy.monthly, frequency.monthly],
            [true, copy.yearly, frequency.yearly],
          ] as const).map(([yearly, label, detail]) => {
            const selected = isYearly === yearly;
            return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setIsYearly(yearly)} style={[styles.billingCard, selected && styles.selectedBorder, { borderColor: selected ? palette.brandIcon : palette.border, backgroundColor: palette.surface }]}>
              <View style={[styles.billingRadio, { borderColor: selected ? colors.brand : palette.muted }]}>{selected ? <View style={styles.billingRadioDot} /> : null}</View>
              <View style={[styles.billingIcon, { backgroundColor: palette.subtle }]}><Calendar color={palette.text} size={21} /></View>
              <View style={styles.billingCopy}><Text style={[styles.optionLabel, { color: palette.text }]}>{label}</Text><Text style={[styles.billingDetail, { color: palette.textSecondary }]}>{detail}</Text></View>
            </Pressable>;
          })}</View>
          {plans.isLoading ? <LoadingSkeleton variant="card" label={copy.loading} /> : null}
          {plans.data?.map((plan) => <PlanCard key={plan.id} plan={plan} isYearly={isYearly} selected={planType === plan.type} onSelect={setPlanType} />)}
        </View>
      ) : null}

      {step === 'payment' ? (
        <View style={styles.group}>
          <Text style={[styles.label, { color: palette.text }]}>{copy.payment}</Text>
          {ownerUpgradePaymentMethods.map((method) => {
            const logo = paymentMethodLogos[method];
            return option(paymentMethod === method, method === 'stripe' && !ownerUpgradeCardEnabled ? [copy[method], copy.stripeUnavailable].join(' · ') : copy[method], () => setPaymentMethod(method), undefined, method === 'stripe' && !ownerUpgradeCardEnabled, logo ? <PaymentProviderLogo provider={logo} size={36} /> : undefined);
          })}
          {field(phoneNumber, setPhoneNumber, copy.phone, 'phone-pad')}
          <Text style={[styles.hint, { color: palette.textSecondary }]}>{copy.paymentNote}</Text>
        </View>
      ) : null}

      {step === 'personal' ? (
        <View style={styles.group}>
          <Text style={[styles.label, { color: palette.text }]}>{copy.personal}</Text>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{copy.ownerType}</Text>
          <View style={styles.row}>{[
            option(ownerType === 'individual', copy.individual, () => setOwnerType('individual')),
            option(ownerType === 'agency', copy.agency, () => setOwnerType('agency')),
          ]}</View>
          {field(fullName, setFullName, copy.fullName)}
          {field(residenceLocation, setResidenceLocation, copy.residence)}
          {field(nationality, setNationality, copy.nationality)}
          <View style={styles.row}>{IDENTITY_DOCUMENT_TYPES.map((type) => option(documentType === type, copy[type], () => setDocumentType(type)))}</View>
          {field(documentNumber, setDocumentNumber, copy.documentNumber)}
          {field(documentExpiresText, setDocumentExpiresText, copy.documentExpiresAt)}
          <Text style={[styles.hint, { color: palette.textSecondary }]}>{copy.documentExpiresHint}</Text>
          <Text style={[styles.hint, { color: palette.textSecondary }]}>{copy.titlePdf}</Text>
          <PremiumButton variant="secondary" icon={titlePdf ? CheckCircle2 : FileText} label={titlePdf ? titlePdf.name : copy.pickPdf} onPress={() => void pickPdf()} />
        </View>
      ) : null}

      {step === 'terms' ? (
        <View style={styles.group}>
          <Text style={[styles.label, { color: palette.text }]}>{copy.terms}</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: termsAccepted }} onPress={() => setTermsAccepted((value) => !value)} style={styles.consent}>
            {termsAccepted ? <CheckCircle2 color={colors.success} size={20} /> : <View style={[styles.checkbox, { borderColor: palette.border }]} />}
            <Text style={[styles.hint, styles.flex, { color: palette.textSecondary }]}>{copy.acceptTerms}</Text>
          </Pressable>
          <PremiumButton variant="secondary" label={copy.readTerms} onPress={() => router.push('/legal/terms' as Href)} />
        </View>
      ) : null}

      {stepError || submit.error ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{stepError ?? submit.error?.message}</Text> : null}

      <View style={styles.actions}>
        {index > 0 ? <PremiumButton variant="secondary" label={copy.back} onPress={() => setStep(steps[index - 1])} style={styles.action} /> : null}
        <PremiumButton
          label={step === 'terms' ? copy.submit : copy.next}
          loading={submit.isPending}
          disabled={(step === 'plan' && !planType) || (step === 'terms' && !termsAccepted) || submit.isPending}
          onPress={next}
          style={styles.action}
        />
      </View>
    </RouteScreen>
  );
}

function Finished({ title, body, action, cancelLabel, onCancel, cancelBusy, cancelError, resumeLabel, onResume, resumeBusy, resumeError, showKyc, activateLabel, onActivate, activateBusy, activateError, paymentsProfileId }: { paymentsProfileId?: string | null; title: string; body: string; action: string; cancelLabel?: string; onCancel?: () => void; cancelBusy?: boolean; cancelError?: string; resumeLabel?: string; onResume?: () => void; resumeBusy?: boolean; resumeError?: string; showKyc?: boolean; activateLabel?: string; onActivate?: () => void; activateBusy?: boolean; activateError?: string }) {
  const { palette } = useAppTheme();
  const pendingText = useCopy(pendingCopy);
  const [kycNote, setKycNote] = useState('');
  const verify = useMutation({
    mutationFn: startKycVerification,
    retry: false,
    onSuccess: async (result) => {
      if (result.session_url) await WebBrowser.openBrowserAsync(result.session_url);
      else setKycNote(pendingText.manual);
    },
  });
  return (
    <RouteScreen title={title} description={body}>
      <View style={[styles.finished, { backgroundColor: palette.surface }]}>
        <StatusPill label={title} tone={colors.brand} icon={Clock} />
        <Text style={[styles.hint, { color: palette.textSecondary }]}>{body}</Text>
      </View>
      {resumeLabel && onResume ? <PremiumButton label={resumeLabel} icon={FileText} loading={resumeBusy} onPress={onResume} /> : null}
      {resumeError ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{resumeError}</Text> : null}
      <PremiumButton label={action} onPress={() => router.replace('/profile' as Href)} />
      {activateLabel && onActivate ? <PremiumButton label={activateLabel} loading={activateBusy} disabled={activateBusy} onPress={onActivate} /> : null}
      {activateError ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{activateError}</Text> : null}
      {showKyc ? <PremiumButton variant="secondary" label={pendingText.verify} loading={verify.isPending} disabled={verify.isPending} onPress={() => verify.mutate()} /> : null}
      {kycNote ? <Text style={[styles.hint, { color: palette.textSecondary }]}>{kycNote}</Text> : null}
      {verify.error ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{verify.error.message}</Text> : null}
      {cancelLabel && onCancel ? <PremiumButton variant="secondary" label={cancelLabel} loading={cancelBusy} disabled={cancelBusy} onPress={onCancel} /> : null}
      {cancelError ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{cancelError}</Text> : null}
      {paymentsProfileId ? <SubscriptionPaymentsCard profileId={paymentsProfileId} /> : null}
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  progress: { height: 7, backgroundColor: colors.brand },
  group: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  billingChoices: { gap: 10 },
  billingCard: { minHeight: 64, borderWidth: 1, borderRadius: radius.lg, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  selectedBorder: { borderWidth: 2 },
  billingRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  billingRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
  billingIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  billingCopy: { flex: 1, minWidth: 0, gap: 4 },
  billingDetail: { ...textSize.xs, fontFamily: fontFamily.regular },
  label: { ...textSize.lg, fontFamily: fontFamily.bold },
  option: { minHeight: touchTarget, borderWidth: 1, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center', gap: 2 },
  optionWithLeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionCopy: { flex: 1, minWidth: 0, gap: 2 },
  optionLabel: { ...textSize.sm, fontFamily: fontFamily.semibold },
  input: { fontFamily: fontFamily.regular, minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, fontSize: textSize.input.fontSize },
  hint: { ...typography.body },
  consent: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5 },
  flex: { flex: 1 },
  finished: { borderRadius: radius.lg, padding: 16, gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flex: 1, minWidth: 140 },
});
