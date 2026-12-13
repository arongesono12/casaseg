import { router, type Href } from 'expo-router';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorIllustration, type ErrorIllustrationVariant } from '@/components/error-illustration';
import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { AlertCircle, Building2, Calendar, Clock, CloudOff, CreditCard, FileText, Home, Hourglass, Lock, MessageCircle, RefreshCw, Search, Server, ShieldCheck, UserRound, WifiOff, Wrench, type AppIcon } from '@/components/ui/icons';
import { classifyError } from '@/features/errors/classify-error';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, textSize, typography } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

export type AppErrorKind = 'route' | 'property' | 'profile' | 'conversation' | 'visit' | 'meeting' | 'access' | 'signIn' | 'recovery' | 'accountVerification' | 'googleSignIn' | 'deviceIntegrity'
  | 'network' | 'offline' | 'server' | 'maintenance' | 'timeout' | 'limit' | 'update' | 'payment' | 'transaction' | 'unexpected';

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
  network: CloudOff,
  offline: WifiOff,
  server: Server,
  maintenance: Wrench,
  timeout: Clock,
  limit: Hourglass,
  update: RefreshCw,
  payment: CreditCard,
  transaction: FileText,
  unexpected: AlertCircle,
};

const illustrationVariant = (kind: AppErrorKind): ErrorIllustrationVariant =>
  kind === 'network' || kind === 'offline' ? 'connection' : kind === 'payment' ? 'payment' : kind === 'transaction' ? 'transaction' : 'general';

const statusCodes: Partial<Record<AppErrorKind, string>> = { route: '404', signIn: '401', access: '403', limit: '429', server: '500', maintenance: '503', timeout: '504', unexpected: '500' };

/** Tipos genéricos que se pueden afinar con el error real (un 429, un 503…). */
const refinableKinds: AppErrorKind[] = ['network', 'unexpected'];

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
    offlineTitle: 'Sin conexión a internet', offlineBody: 'Parece que has perdido la conexión. Comprueba tu red para seguir navegando.', offlineAction: 'Reintentar conexión', continueOffline: 'Continuar sin conexión',
    serverTitle: 'Error del servidor', serverBody: 'Nuestros servidores tuvieron un problema al procesar tu solicitud. Inténtalo de nuevo en unos instantes.',
    maintenanceTitle: 'Mantenimiento en curso', maintenanceBody: 'Estamos mejorando la plataforma para ti. Estaremos de vuelta en unos minutos.',
    timeoutTitle: 'La solicitud tardó demasiado', timeoutBody: 'El servidor no respondió a tiempo. Inténtalo de nuevo para continuar.',
    limitTitle: 'Demasiadas solicitudes', limitBody: 'Has hecho muchas solicitudes en poco tiempo. Por seguridad, espera unos momentos antes de continuar.', limitAction: 'Intentar ahora',
    updateTitle: 'Hay una versión nueva', updateBody: 'Una parte de la aplicación no se pudo cargar, normalmente tras una actualización. Actualiza para continuar.', updateAction: 'Actualizar',
    paymentTitle: 'No se pudo completar el pago', paymentBody: 'Revisa tus pagos antes de volver a intentarlo.',
    transactionTitle: 'La transacción no se completó', transactionBody: 'Revisa el estado de la operación en tus pagos.', paymentsAction: 'Ver mis pagos',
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
    offlineTitle: 'Pas de connexion internet', offlineBody: 'Vous semblez avoir perdu la connexion. Vérifiez votre réseau pour continuer.', offlineAction: 'Réessayer la connexion', continueOffline: 'Continuer hors ligne',
    serverTitle: 'Erreur du serveur', serverBody: 'Nos serveurs ont rencontré un problème en traitant votre demande. Réessayez dans quelques instants.',
    maintenanceTitle: 'Maintenance en cours', maintenanceBody: 'Nous améliorons la plateforme pour vous. Nous serons de retour dans quelques minutes.',
    timeoutTitle: 'La requête a pris trop de temps', timeoutBody: 'Le serveur n’a pas répondu à temps. Réessayez pour continuer.',
    limitTitle: 'Trop de demandes', limitBody: 'Vous avez fait beaucoup de demandes en peu de temps. Par sécurité, patientez quelques instants.', limitAction: 'Réessayer maintenant',
    updateTitle: 'Une nouvelle version est disponible', updateBody: 'Une partie de l’application n’a pas pu se charger, souvent après une mise à jour. Actualisez pour continuer.', updateAction: 'Actualiser',
    paymentTitle: 'Le paiement n’a pas abouti', paymentBody: 'Consultez vos paiements avant de réessayer.',
    transactionTitle: 'La transaction n’a pas abouti', transactionBody: 'Consultez le statut de l’opération dans vos paiements.', paymentsAction: 'Voir mes paiements',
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
    offlineTitle: 'No internet connection', offlineBody: 'It looks like you lost your connection. Check your network to keep browsing.', offlineAction: 'Retry connection', continueOffline: 'Continue offline',
    serverTitle: 'Server error', serverBody: 'Our servers had a problem processing your request. Please try again in a moment.',
    maintenanceTitle: 'Maintenance in progress', maintenanceBody: 'We are improving the platform for you. We will be back in a few minutes.',
    timeoutTitle: 'The request took too long', timeoutBody: 'The server did not respond in time. Try again to continue.',
    limitTitle: 'Too many requests', limitBody: 'You made many requests in a short time. For security, please wait a moment before continuing.', limitAction: 'Try now',
    updateTitle: 'A new version is available', updateBody: 'Part of the app could not load, usually after an update. Refresh to continue.', updateAction: 'Refresh',
    paymentTitle: 'The payment could not be completed', paymentBody: 'Check your payments before trying again.',
    transactionTitle: 'The transaction was not completed', transactionBody: 'Check the status of the operation in your payments.', paymentsAction: 'View my payments',
  },
});

type ErrorAction = { label: string; onPress: () => void };

type Props = {
  kind: AppErrorKind;
  title?: string;
  description?: string;
  onRetry?: () => void;
  homeHref?: Href;
  showNavigation?: boolean;
  /** Error real: afina `network`/`unexpected` (429 → límite, 503 → mantenimiento…). */
  error?: unknown;
  /** Sustituye el botón secundario (por ejemplo «Continuar sin conexión»). */
  secondaryAction?: ErrorAction;
};

const reloadWeb = () => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload(); };

/** Shared error illustration and actions for unknown routes, unavailable resources and failures. */
export function AppErrorContent({ kind: requestedKind, title, description, onRetry, homeHref = '/(tabs)/explore', showNavigation = true, error, secondaryAction }: Props) {
  const copy = useCopy(errorCopy);
  const { palette } = useAppTheme();
  const kind: AppErrorKind = refinableKinds.includes(requestedKind) ? classifyError(error) ?? requestedKind : requestedKind;
  // El texto propio de la pantalla solo vale para el tipo que pidió; si el error
  // real es otro (un 503, por ejemplo) se explica con el texto de ese tipo.
  const refined = kind !== requestedKind;
  const Icon = errorIcons[kind];
  const canGoBack = showNavigation && router.canGoBack();
  const goHome = () => router.replace(homeHref);
  const goPayments = () => router.replace('/owner/payments');
  const heading = (!refined && title) || copy[`${kind}Title`];
  const body = (!refined && description) || copy[`${kind}Body`];
  const signInRequired = kind === 'signIn' || kind === 'accountVerification' || kind === 'googleSignIn';
  const paymentKind = kind === 'payment' || kind === 'transaction';
  // Tras una actualización web solo una recarga completa trae los archivos nuevos.
  const retry = kind === 'update' && Platform.OS === 'web' ? reloadWeb : onRetry;
  const retryLabel = kind === 'offline' ? copy.offlineAction : kind === 'limit' ? copy.limitAction : kind === 'update' ? copy.updateAction : copy.retry;

  const primary: ErrorAction & { icon: AppIcon } = paymentKind
    ? { label: copy.paymentsAction, icon: CreditCard, onPress: goPayments }
    : retry
      ? { label: retryLabel, icon: RefreshCw, onPress: retry }
      : kind === 'recovery'
        ? { label: copy.recoveryAction, icon: RefreshCw, onPress: () => router.replace('/(auth)/forgot-password') }
        : signInRequired
          ? { label: copy.signInAction, icon: Lock, onPress: () => router.push('/(auth)/login') }
          : { label: copy.home, icon: Home, onPress: goHome };

  const secondary: ErrorAction | null = secondaryAction
    ?? (canGoBack
      ? { label: copy.back, onPress: () => router.back() }
      : (retry || signInRequired || paymentKind || kind === 'recovery') && showNavigation
        ? { label: copy.home, onPress: goHome }
        : null);
  const statusCode = statusCodes[kind] ?? null;

  return (
    <View style={styles.content}>
      <View style={styles.brand}><CasasegLogo width={31} /><Text style={[styles.brandName, { color: palette.text }]}>CasasEG</Text></View>
      <ErrorIllustration variant={illustrationVariant(kind)} icon={Icon} width={260} />
      {statusCode && <Text style={[styles.code, { color: palette.brandIcon }]}>{statusCode}</Text>}
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{heading}</Text>
      <Text style={[styles.description, { color: palette.textSecondary }]}>{body}</Text>
      <View style={styles.actions}>
        <PremiumButton label={primary.label} icon={primary.icon} onPress={primary.onPress} style={styles.action} />
        {secondary ? <PremiumButton label={secondary.label} variant="secondary" onPress={secondary.onPress} style={styles.action} /> : null}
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
  code: { fontFamily: fontFamily.extrabold, ...textSize.hero, letterSpacing: -2, marginTop: 4, marginBottom: 4 },
  title: { ...typography.title, textAlign: 'center' },
  description: { ...typography.body, textAlign: 'center', marginTop: 12, maxWidth: 360 },
  actions: { width: '100%', gap: 10, marginTop: 32 },
  action: { width: '100%' },
});
