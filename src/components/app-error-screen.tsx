import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { AlertCircle, Building2, Calendar, Home, Lock, MessageCircle, RefreshCw, Search, ShieldCheck, UserRound, Wifi, type AppIcon } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize, typography } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

export type AppErrorKind = 'route' | 'property' | 'profile' | 'conversation' | 'visit' | 'meeting' | 'access' | 'signIn' | 'recovery' | 'accountVerification' | 'googleSignIn' | 'deviceIntegrity' | 'network' | 'unexpected';

const errorIcons: Record<AppErrorKind, AppIcon> = {
  route: Search,
  property: Building2,
  profile: UserRound,
  conversation: MessageCircle,
  visit: Calendar,
  meeting: Calendar,
  access: Lock,
  signIn: Lock,
  recovery: Lock,
  accountVerification: ShieldCheck,
  googleSignIn: UserRound,
  deviceIntegrity: ShieldCheck,
  network: Wifi,
  unexpected: AlertCircle,
};

const errorCopy = defineCopy({
  es: {
    routeTitle: 'Esta página no existe', routeBody: 'El enlace puede estar incompleto o la página pudo cambiar de dirección.',
    propertyTitle: 'Vivienda no disponible', propertyBody: 'La vivienda ya no está publicada o el enlace ha dejado de estar disponible.',
    profileTitle: 'Perfil no disponible', profileBody: 'Este perfil no existe o su propietario ha decidido mantenerlo privado.',
    conversationTitle: 'Conversación no disponible', conversationBody: 'No encontramos esta conversación o ya no tienes acceso a ella.',
    visitTitle: 'Visita no disponible', visitBody: 'No encontramos la vivienda de esta visita. Puedes explorar otras opciones.',
    meetingTitle: 'Encuentro no disponible', meetingBody: 'No encontramos este encuentro o ya no puedes consultarlo.',
    accessTitle: 'Acceso restringido', accessBody: 'Tu cuenta no tiene permiso para abrir este contenido.',
    signInTitle: 'Inicia sesión para continuar', signInBody: 'Tu cuenta es necesaria para consultar este contenido.',
    recoveryTitle: 'El enlace o código ha caducado', recoveryBody: 'Solicita un código nuevo para recuperar el acceso a tu cuenta.',
    accountVerificationTitle: 'No se pudo verificar tu cuenta', accountVerificationBody: 'Vuelve a iniciar sesión para repetir la verificación.',
    googleSignInTitle: 'No se pudo iniciar sesión con Google', googleSignInBody: 'Vuelve a intentarlo desde la pantalla de acceso.',
    deviceIntegrityTitle: 'No pudimos verificar el dispositivo', deviceIntegrityBody: 'Abre CasasEG desde una versión oficial de la aplicación.',
    signInAction: 'Iniciar sesión', recoveryAction: 'Solicitar un código nuevo',
    networkTitle: 'No pudimos cargar esta página', networkBody: 'Comprueba tu conexión e inténtalo de nuevo.',
    unexpectedTitle: 'Algo ha fallado', unexpectedBody: 'La pantalla no se pudo mostrar. Inténtalo de nuevo.',
    home: 'Ir al inicio', back: 'Volver', retry: 'Reintentar',
  },
  fr: {
    routeTitle: 'Cette page n’existe pas', routeBody: 'Le lien est peut-être incomplet ou la page a changé d’adresse.',
    propertyTitle: 'Logement indisponible', propertyBody: 'Ce logement n’est plus publié ou le lien n’est plus disponible.',
    profileTitle: 'Profil indisponible', profileBody: 'Ce profil n’existe pas ou son propriétaire a choisi de le garder privé.',
    conversationTitle: 'Conversation indisponible', conversationBody: 'Nous ne trouvons pas cette conversation ou vous n’y avez plus accès.',
    visitTitle: 'Visite indisponible', visitBody: 'Nous ne trouvons pas le logement de cette visite. Vous pouvez découvrir d’autres options.',
    meetingTitle: 'Rencontre indisponible', meetingBody: 'Nous ne trouvons pas cette rencontre ou vous ne pouvez plus la consulter.',
    accessTitle: 'Accès restreint', accessBody: 'Votre compte n’a pas accès à ce contenu.',
    signInTitle: 'Connectez-vous pour continuer', signInBody: 'Vous devez être connecté pour accéder à ce contenu.',
    recoveryTitle: 'Le lien ou le code a expiré', recoveryBody: 'Demandez un nouveau code pour récupérer l’accès à votre compte.',
    accountVerificationTitle: 'Impossible de vérifier votre compte', accountVerificationBody: 'Reconnectez-vous pour relancer la vérification.',
    googleSignInTitle: 'Impossible de se connecter avec Google', googleSignInBody: 'Réessayez depuis l’écran de connexion.',
    deviceIntegrityTitle: 'Impossible de vérifier l’appareil', deviceIntegrityBody: 'Ouvrez une version officielle de l’application CasasEG.',
    signInAction: 'Se connecter', recoveryAction: 'Demander un nouveau code',
    networkTitle: 'Impossible de charger cette page', networkBody: 'Vérifiez votre connexion et réessayez.',
    unexpectedTitle: 'Une erreur est survenue', unexpectedBody: 'Impossible d’afficher cet écran. Réessayez.',
    home: 'Aller à l’accueil', back: 'Retour', retry: 'Réessayer',
  },
  en: {
    routeTitle: 'This page does not exist', routeBody: 'The link may be incomplete or the page may have moved.',
    propertyTitle: 'Home unavailable', propertyBody: 'This home is no longer listed or its link is unavailable.',
    profileTitle: 'Profile unavailable', profileBody: 'This profile does not exist or its owner has chosen to keep it private.',
    conversationTitle: 'Conversation unavailable', conversationBody: 'We could not find this conversation or you no longer have access to it.',
    visitTitle: 'Visit unavailable', visitBody: 'We could not find the home for this visit. You can explore other options.',
    meetingTitle: 'Meeting unavailable', meetingBody: 'We could not find this meeting or you can no longer view it.',
    accessTitle: 'Access restricted', accessBody: 'Your account cannot open this content.',
    signInTitle: 'Sign in to continue', signInBody: 'Sign in to your account to open this content.',
    recoveryTitle: 'This link or code has expired', recoveryBody: 'Request a new code to regain access to your account.',
    accountVerificationTitle: 'Could not verify your account', accountVerificationBody: 'Sign in again to restart verification.',
    googleSignInTitle: 'Could not sign in with Google', googleSignInBody: 'Try again from the sign-in screen.',
    deviceIntegrityTitle: 'We could not verify this device', deviceIntegrityBody: 'Open CasasEG from an official version of the app.',
    signInAction: 'Sign in', recoveryAction: 'Request a new code',
    networkTitle: 'Could not load this page', networkBody: 'Check your connection and try again.',
    unexpectedTitle: 'Something went wrong', unexpectedBody: 'This screen could not be shown. Please try again.',
    home: 'Go to home', back: 'Go back', retry: 'Try again',
  },
});

type Props = {
  kind: AppErrorKind;
  title?: string;
  description?: string;
  onRetry?: () => void;
  homeHref?: Href;
  showNavigation?: boolean;
};

/** Shared error illustration and actions for unknown routes and unavailable resources. */
export function AppErrorContent({ kind, title, description, onRetry, homeHref = '/(tabs)/explore', showNavigation = true }: Props) {
  const copy = useCopy(errorCopy);
  const { palette } = useAppTheme();
  const Icon = errorIcons[kind];
  const canGoBack = showNavigation && router.canGoBack();
  const goHome = () => router.replace(homeHref);
  const heading = title ?? copy[`${kind}Title`];
  const body = description ?? copy[`${kind}Body`];
  const signInRequired = kind === 'signIn' || kind === 'accountVerification' || kind === 'googleSignIn';
  const primaryLabel = onRetry ? copy.retry : kind === 'recovery' ? copy.recoveryAction : signInRequired ? copy.signInAction : copy.home;
  const primaryAction = onRetry ?? (kind === 'recovery'
    ? () => router.replace('/(auth)/forgot-password')
    : signInRequired ? () => router.push('/(auth)/login') : goHome);
  const statusCode = kind === 'route' ? '404' : kind === 'signIn' ? '401' : kind === 'access' ? '403' : kind === 'unexpected' ? '500' : null;

  return (
    <View style={styles.content}>
      <View style={styles.brand}><CasasegLogo width={31} /><Text style={[styles.brandName, { color: palette.text }]}>CasasEG</Text></View>
      <View style={[styles.iconFrame, { backgroundColor: palette.brandSoft, borderColor: palette.border }]}>
        <Icon color={palette.brandIcon} size={42} strokeWidth={1.7} />
      </View>
      {statusCode && <Text style={[styles.code, { color: palette.brandIcon }]}>{statusCode}</Text>}
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{heading}</Text>
      <Text style={[styles.description, { color: palette.textSecondary }]}>{body}</Text>
      <View style={styles.actions}>
        <PremiumButton label={primaryLabel} icon={onRetry || kind === 'recovery' ? RefreshCw : signInRequired ? Lock : Home} onPress={primaryAction} style={styles.action} />
        {canGoBack ? <PremiumButton label={copy.back} variant="secondary" onPress={() => router.back()} style={styles.action} /> : (onRetry || signInRequired || kind === 'recovery') && showNavigation ? <PremiumButton label={copy.home} variant="secondary" onPress={goHome} style={styles.action} /> : null}
      </View>
    </View>
  );
}

export function AppErrorScreen(props: Props) {
  const { palette } = useAppTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <AppErrorContent {...props} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 32 },
  content: { width: '100%', maxWidth: 460, alignSelf: 'center', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 36 },
  brandName: { fontFamily: fontFamily.bold, ...textSize.md },
  iconFrame: { width: 104, height: 104, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  code: { fontFamily: fontFamily.extrabold, ...textSize.hero, letterSpacing: -2, marginBottom: 4 },
  title: { ...typography.title, textAlign: 'center' },
  description: { ...typography.body, textAlign: 'center', marginTop: 12, maxWidth: 360 },
  actions: { width: '100%', gap: 10, marginTop: 32 },
  action: { width: '100%' },
});
