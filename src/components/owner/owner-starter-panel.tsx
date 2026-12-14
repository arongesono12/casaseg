import { StyleSheet, Text, View } from 'react-native';

import { RouteScreen } from '@/components/route-screen';
import { Building2, ExternalLink } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { fontFamily, radius, textSize, typography } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const panelCopy = defineCopy({
  es: { title: 'Publica tu vivienda', body: 'Crea tu cuenta de propietario para publicar y gestionar tus viviendas.', cardTitle: 'Completa el alta en la web', cardBody: 'Se abre casaseg.com dentro de la app para elegir tu plan y pagarlo. Puede pedirte iniciar sesión la primera vez. Al cerrar el navegador verás aquí tu solicitud y tus pagos.', openWeb: 'Continuar en la web', webError: 'No se pudo abrir la web. Inténtalo de nuevo.', activate: 'Empezar gratis con una vivienda', loading: 'Comprobando tu cuenta', loadError: 'No pudimos cargar tu cuenta. Comprueba la conexión e inténtalo de nuevo.', retry: 'Reintentar', error: 'No pudimos activar tu cuenta. Comprueba la conexión e inténtalo de nuevo.', unavailable: 'El plan gratuito no está disponible para esta cuenta. Continúa en la web para elegir un plan.' },
  fr: { title: 'Publiez votre logement', body: 'Créez votre compte propriétaire pour publier et gérer vos logements.', cardTitle: 'Finalisez l’inscription sur le site', cardBody: 'casaseg.com s’ouvre dans l’application pour choisir et payer votre formule. Une connexion peut être demandée la première fois. En fermant le navigateur, vous verrez ici votre demande et vos paiements.', openWeb: 'Continuer sur le site', webError: 'Impossible d’ouvrir le site. Réessayez.', activate: 'Commencer gratuitement avec un logement', loading: 'Vérification de votre compte', loadError: 'Impossible de charger votre compte. Vérifiez la connexion et réessayez.', retry: 'Réessayer', error: 'Impossible d’activer votre compte. Vérifiez la connexion et réessayez.', unavailable: 'La formule gratuite n’est pas disponible pour ce compte. Continuez sur le site pour choisir une formule.' },
  en: { title: 'List your home', body: 'Create your owner account to list and manage your homes.', cardTitle: 'Finish signing up on the web', cardBody: 'casaseg.com opens inside the app so you can choose and pay for your plan. You may need to sign in the first time. When you close the browser, your request and payments appear here.', openWeb: 'Continue on the web', webError: 'Could not open the website. Try again.', activate: 'Start free with one home', loading: 'Checking your account', loadError: 'We could not load your account. Check your connection and try again.', retry: 'Try again', error: 'We could not activate your account. Check your connection and try again.', unavailable: 'The free plan is not available for this account. Continue on the web to choose a plan.' },
});

type OwnerStarterPanelProps = { ready: boolean; loadFailed: boolean; onRetry: () => void; busy: boolean; failed: boolean; unavailable: boolean; onActivate: () => void; webBusy: boolean; webFailed: boolean; onOpenWeb: () => void };

/** Alta de propietario en Android e iOS: el plan se elige y se paga en la web, en el navegador interno. */
export function OwnerStarterPanel({ ready, loadFailed, onRetry, busy, failed, unavailable, onActivate, webBusy, webFailed, onOpenWeb }: OwnerStarterPanelProps) {
  const { palette } = useAppTheme();
  const copy = useCopy(panelCopy);
  if (loadFailed) return (
    <RouteScreen title={copy.title} description={copy.body}>
      <Text accessibilityRole="alert" style={[typography.body, { color: palette.errorText }]}>{copy.loadError}</Text>
      <PremiumButton label={copy.retry} onPress={onRetry} />
    </RouteScreen>
  );
  if (!ready) return <RouteScreen title={copy.title} description={copy.body}><LoadingSkeleton variant="card" count={1} label={copy.loading} /></RouteScreen>;
  return (
    <RouteScreen title={copy.title} description={copy.body}>
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={[styles.icon, { backgroundColor: palette.subtle }]}><Building2 color={palette.text} size={24} /></View>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{copy.cardTitle}</Text>
        <Text style={[typography.body, { color: palette.textSecondary }]}>{copy.cardBody}</Text>
      </View>
      {failed ? <Text accessibilityRole="alert" style={[typography.body, { color: palette.errorText }]}>{copy.error}</Text> : null}
      {webFailed ? <Text accessibilityRole="alert" style={[typography.body, { color: palette.errorText }]}>{copy.webError}</Text> : null}
      <PremiumButton label={copy.openWeb} icon={ExternalLink} loading={webBusy} disabled={webBusy} onPress={onOpenWeb} />
      {unavailable
        ? <Text accessibilityLiveRegion="polite" style={[typography.body, { color: palette.textSecondary }]}>{copy.unavailable}</Text>
        : <PremiumButton variant="secondary" label={copy.activate} loading={busy} disabled={busy} onPress={onActivate} />}
    </RouteScreen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, borderCurve: 'continuous', padding: 20, gap: 10 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { ...textSize.lg, fontFamily: fontFamily.bold },
});
