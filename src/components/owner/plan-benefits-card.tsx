import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { Check, Star } from '@/components/ui/icons';
import { PremiumButton, SectionTitle } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import {
  BENEFIT_MESSAGE_MAX_LENGTH,
  BENEFIT_SUBJECT_MAX_LENGTH,
  benefitRequestTypes,
  isValidBenefitRequest,
  type OwnerBenefitType,
} from '@/features/owner/owner-benefits';
import { fetchOwnerBenefitRequests, ownerBenefitKeys, submitOwnerBenefitRequest } from '@/features/owner/owner-benefits.api';
import { fetchOwnerPlanCapabilities, ownerPlanKeys } from '@/features/owner/owner-plan.api';
import { defineCopy, interpolate, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const benefitsCopy = defineCopy({
  es: {
    title: 'Beneficios de tu plan', error: 'No se pudieron cargar los beneficios de tu plan.', retry: 'Reintentar',
    support_email: 'Soporte por correo', support_priority: 'Soporte prioritario', support_vip: 'Soporte VIP',
    visibility: 'Mayor visibilidad en búsquedas', featured: 'Hasta {count} viviendas destacadas', featuredUsage: '{used} de {quota} destacadas utilizadas', manageFeatured: 'Gestionar destacadas',
    request_support: 'Contactar con soporte', request_api_access: 'Solicitar acceso API', request_marketing: 'Solicitar campaña',
    subject: 'Asunto', message: 'Describe lo que necesitas', invalid: 'Completa el asunto y una descripción de al menos 10 caracteres.', cancel: 'Cancelar', send: 'Enviar solicitud',
    sent: 'Solicitud enviada al equipo de CasasEG.', sendError: 'No se pudo enviar la solicitud.', lastRequest: 'Última solicitud: {subject} · {status}',
    status_open: 'Pendiente', status_in_progress: 'En curso', status_completed: 'Completada', status_rejected: 'Rechazada',
  },
  fr: {
    title: 'Avantages de votre formule', error: 'Impossible de charger les avantages de votre formule.', retry: 'Réessayer',
    support_email: 'Assistance par e-mail', support_priority: 'Assistance prioritaire', support_vip: 'Assistance VIP',
    visibility: 'Meilleure visibilité dans les recherches', featured: 'Jusqu’à {count} logements en vedette', featuredUsage: '{used} sur {quota} logements en vedette utilisés', manageFeatured: 'Gérer les logements en vedette',
    request_support: 'Contacter l’assistance', request_api_access: 'Demander l’accès API', request_marketing: 'Demander une campagne',
    subject: 'Objet', message: 'Décrivez votre besoin', invalid: 'Renseignez l’objet et une description d’au moins 10 caractères.', cancel: 'Annuler', send: 'Envoyer la demande',
    sent: 'Demande envoyée à l’équipe CasasEG.', sendError: 'Impossible d’envoyer la demande.', lastRequest: 'Dernière demande : {subject} · {status}',
    status_open: 'En attente', status_in_progress: 'En cours', status_completed: 'Terminée', status_rejected: 'Refusée',
  },
  en: {
    title: 'Your plan benefits', error: 'Could not load your plan benefits.', retry: 'Retry',
    support_email: 'Email support', support_priority: 'Priority support', support_vip: 'VIP support',
    visibility: 'Higher visibility in search', featured: 'Up to {count} featured homes', featuredUsage: '{used} of {quota} featured homes used', manageFeatured: 'Manage featured homes',
    request_support: 'Contact support', request_api_access: 'Request API access', request_marketing: 'Request a campaign',
    subject: 'Subject', message: 'Describe what you need', invalid: 'Fill in the subject and a description of at least 10 characters.', cancel: 'Cancel', send: 'Send request',
    sent: 'Request sent to the CasasEG team.', sendError: 'Could not send the request.', lastRequest: 'Latest request: {subject} · {status}',
    status_open: 'Pending', status_in_progress: 'In progress', status_completed: 'Completed', status_rejected: 'Rejected',
  },
});

/** Lo que incluye el plan activo y las solicitudes al equipo (OwnerPlanBenefitsPanel en la web). */
export function PlanBenefitsCard({ profileId }: { profileId: string }) {
  const { palette } = useAppTheme();
  const copy = useCopy(benefitsCopy);
  const client = useQueryClient();
  const [requestType, setRequestType] = useState<OwnerBenefitType | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [showInvalid, setShowInvalid] = useState(false);

  const capabilities = useQuery({ queryKey: ownerPlanKeys.capabilities(profileId), queryFn: fetchOwnerPlanCapabilities });
  const requests = useQuery({ queryKey: ownerBenefitKeys.requests(profileId), queryFn: () => fetchOwnerBenefitRequests(profileId) });

  const closeForm = () => {
    setRequestType(null);
    setSubject('');
    setMessage('');
    setShowInvalid(false);
  };

  const submit = useMutation({
    retry: false,
    mutationFn: submitOwnerBenefitRequest,
    onSuccess: () => {
      closeForm();
      return client.invalidateQueries({ queryKey: ownerBenefitKeys.requests(profileId) });
    },
  });

  const send = () => {
    if (!requestType || !isValidBenefitRequest(subject, message)) {
      setShowInvalid(true);
      return;
    }
    submit.mutate({ benefitType: requestType, subject, message });
  };

  if (capabilities.isError) {
    return (
      <View style={styles.errorBlock}>
        <Text accessibilityRole="alert" style={[styles.note, { color: palette.errorText }]}>{copy.error}</Text>
        <PremiumButton variant="secondary" label={copy.retry} onPress={() => void capabilities.refetch()} />
      </View>
    );
  }

  const plan = capabilities.data;
  if (!plan) return null;

  const benefits = [
    copy[`support_${plan.supportLevel}`],
    ...(plan.searchPriority > 0 ? [copy.visibility] : []),
    ...(plan.featuredQuota > 0 ? [interpolate(copy.featured, { count: plan.featuredQuota })] : []),
  ];
  const lastRequest = requests.data?.[0];

  return (
    <View style={styles.section}>
      <SectionTitle title={copy.title} />
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.benefits}>
          {benefits.map((benefit) => (
            <View key={benefit} style={styles.benefit}>
              <Check color={colors.success} size={18} />
              <Text style={[styles.note, styles.flex, { color: palette.text }]}>{benefit}</Text>
            </View>
          ))}
        </View>

        {plan.featuredQuota > 0 ? (
          <>
            <Text style={[styles.note, { color: palette.textSecondary }]}>{interpolate(copy.featuredUsage, { used: plan.featuredUsed, quota: plan.featuredQuota })}</Text>
            <PremiumButton variant="secondary" icon={Star} label={copy.manageFeatured} onPress={() => router.push('/owner/properties')} />
          </>
        ) : null}

        {requestType ? (
          <View style={styles.form}>
            <Text accessibilityRole="header" style={[styles.formTitle, { color: palette.text }]}>{copy[`request_${requestType}`]}</Text>
            <FormField label={copy.subject} value={subject} onChangeText={setSubject} maxLength={BENEFIT_SUBJECT_MAX_LENGTH} />
            <FormField label={copy.message} value={message} onChangeText={setMessage} maxLength={BENEFIT_MESSAGE_MAX_LENGTH} multiline numberOfLines={4} error={showInvalid ? copy.invalid : undefined} />
            {submit.isError ? <Text accessibilityRole="alert" style={[styles.note, { color: palette.errorText }]}>{copy.sendError}</Text> : null}
            <PremiumButton label={copy.send} loading={submit.isPending} disabled={submit.isPending} onPress={send} />
            <PremiumButton variant="ghost" label={copy.cancel} disabled={submit.isPending} onPress={closeForm} />
          </View>
        ) : (
          <View style={styles.actions}>
            {benefitRequestTypes(plan).map((type) => (
              <PremiumButton key={type} variant="secondary" label={copy[`request_${type}`]} onPress={() => { submit.reset(); setRequestType(type); }} />
            ))}
          </View>
        )}

        {submit.isSuccess && !requestType ? <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.text }]}>{copy.sent}</Text> : null}
        {lastRequest ? <Text style={[styles.caption, { color: palette.textSecondary }]}>{interpolate(copy.lastRequest, { subject: lastRequest.subject, status: copy[`status_${lastRequest.status}`] })}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  errorBlock: { gap: 10 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 16, gap: 14 },
  benefits: { gap: 8 },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flex: { flex: 1 },
  note: { ...typography.body },
  caption: { ...textSize.xs, fontFamily: fontFamily.medium },
  actions: { gap: 8 },
  form: { gap: 10 },
  formTitle: { ...textSize.md, fontFamily: fontFamily.bold },
});
