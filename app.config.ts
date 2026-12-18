import type { ConfigContext, ExpoConfig } from 'expo/config';

// EAS project IDs are public identifiers and must be available before EAS can
// load environment variables or attempt to update this dynamic config.
const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '7f3eebdd-5f27-4702-8fcc-10cce996380b';

// Local runs keep working with a partial .env so the offline demo mode stays
// usable. Remote builds must fail loudly instead: a missing EXPO_PUBLIC_* value
// is inlined as `undefined` and produces an installable app whose Supabase and
// Google clients are silently dead.
// EAS en la nube pone EAS_BUILD=true; `eas build --local` pone EAS_BUILD=1.
// Aceptar solo 'true' dejaba los builds locales sin validar y un APK sin el
// client ID de Google llegó a producción.
const isRemoteBuild = process.env.EAS_BUILD === 'true' || process.env.EAS_BUILD === '1';
const buildPlatform = process.env.EAS_BUILD_PLATFORM;
const sharedGoogleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
const androidGoogleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() || sharedGoogleMapsApiKey;
const iosGoogleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() || sharedGoogleMapsApiKey;

function requireBuildEnv(name: string, hint: string) {
  const value = process.env[name]?.trim();
  if (value) return value;
  throw new Error(
    `[casaseg] Falta ${name} en el build de EAS. ${hint}\n` +
      `Créala con: eas env:create --name ${name} --environment <development|preview|production> --visibility plaintext`,
  );
}

if (isRemoteBuild) {
  const clerkKey = requireBuildEnv('EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY', 'Sin ella no se puede inicializar Clerk.');
  const supabaseUrl = requireBuildEnv('EXPO_PUBLIC_SUPABASE_URL', 'Sin ella el cliente apunta a un host inexistente.');
  const profile = process.env.EAS_BUILD_PROFILE;
  const isProductionProfile = profile === 'production' || profile === 'internal-production';
  const productionHost = 'oxyvtdmlkkirsjntttod.supabase.co';
  const usesProductionBackend = new URL(supabaseUrl).hostname === productionHost;

  if (isProductionProfile && (!usesProductionBackend || !clerkKey.startsWith('pk_live_'))) {
    throw new Error('[casaseg] Este perfil requiere Clerk Production y el proyecto Supabase de producción de CasasEG.');
  }

  if ((profile === 'preview' || profile === 'development') && (usesProductionBackend || !clerkKey.startsWith('pk_test_'))) {
    throw new Error('[casaseg] Preview y development requieren Clerk de pruebas y un Supabase separado de producción.');
  }
  requireBuildEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'Sin ella no hay sesión posible.');
  requireBuildEnv('EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID', 'Debe ser el client ID de tipo "Web application".');
  if (buildPlatform === 'android' && !androidGoogleMapsApiKey) {
    requireBuildEnv('EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY', 'Se requiere para mostrar mapas en Android.');
  }
  if (buildPlatform === 'ios' && !iosGoogleMapsApiKey) {
    requireBuildEnv('EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY', 'Se requiere para mostrar mapas en iOS.');
  }
}

const googleIosClientSuffix = '.apps.googleusercontent.com';
const googleIosClientId =
  isRemoteBuild && buildPlatform === 'ios'
    ? requireBuildEnv('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', 'Sin ella el plugin nativo de Google no registra el URL scheme y el login iOS no puede volver a la app.')
    : process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

if (googleIosClientId && !googleIosClientId.endsWith(googleIosClientSuffix)) {
  throw new Error(
    `[casaseg] EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID debe terminar en "${googleIosClientSuffix}". ` +
      'Copia el client ID del cliente OAuth de tipo iOS en Google Cloud Console.',
  );
}

const googleIosUrlScheme = googleIosClientId
  ? `com.googleusercontent.apps.${googleIosClientId.slice(0, -googleIosClientSuffix.length)}`
  : undefined;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'CasaSeg',
  slug: config.slug ?? 'casaseg',
  scheme: 'casaseg',
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { iosGoogleMapsApiKey, androidGoogleMapsApiKey }],
    './plugins/with-ios-pods',
    // Obligatorio aunque solo usemos Clerk desde JavaScript: el autolinking de
    // Expo compila igualmente su módulo nativo (@clerk/expo trae
    // expo-module.config.json), y sin este plugin falta la exclusión de
    // 'META-INF/versions/9/OSGI-INF/MANIFEST.MF' que okhttp y jspecify duplican,
    // lo que rompe :app:mergeDebugJavaResource.
    '@clerk/expo',
    // Modulo nativo de Google para Clerk. Registra el URL scheme en Info.plist
    // leyendo EXPO_PUBLIC_CLERK_GOOGLE_IOS_URL_SCHEME, que se rellena mas abajo
    // en `extra` a partir del client ID de iOS.
    '@clerk/expo-google-signin',
    // Stripe en release: sin lintVital (tapandpay es privado) y reglas R8
    // para las clases de push provisioning que no se incluyen.
    './plugins/with-stripe-android-release',
  ],
  runtimeVersion: { policy: 'appVersion' },
  updates: {
    ...config.updates,
    url: `https://u.expo.dev/${easProjectId}`,
  },
  ios: {
    ...config.ios,
    deploymentTarget: '17.0', // Required by ClerkExpo.
    bundleIdentifier: 'com.casaseg.mobile',
    supportsTablet: true,
    usesAppleSignIn: true,
    config: {
      ...config.ios?.config,
      usesNonExemptEncryption: false,
    },
    infoPlist: {
      ...config.ios?.infoPlist,
      ITSAppUsesNonExemptEncryption: false,
      NSLocationWhenInUseUsageDescription: 'CasaSeg usa tu ubicación solo cuando lo solicitas para mostrar viviendas cercanas o marcar en el mapa la vivienda que publicas.',
      NSPhotoLibraryUsageDescription: 'CasaSeg necesita acceso a tus fotos para publicar imágenes de una propiedad.',
    },
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
      ],
    },
  },
  android: {
    ...config.android,
    package: 'com.casaseg.mobile',
    softwareKeyboardLayoutMode: 'resize',
    // Firebase (FCM) para push en Android. En EAS llega como variable de tipo
    // archivo (GOOGLE_SERVICES_JSON); en local se usa el archivo de la raíz,
    // que está en .gitignore.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    config: {
      ...config.android?.config,
      googleMaps: { apiKey: androidGoogleMapsApiKey },
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'POST_NOTIFICATIONS'],
  },
  extra: {
    ...config.extra,
    eas: { projectId: easProjectId },
    // useSignInWithGoogle busca EXACTAMENTE estos tres nombres en `extra` o en
    // process.env. Se derivan de las variables que el proyecto ya define para
    // no mantener dos juegos del mismo valor: el client ID web es el mismo que
    // usa el flujo OAuth, y el scheme sale del client ID de iOS.
    EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID,
    EXPO_PUBLIC_CLERK_GOOGLE_IOS_CLIENT_ID: googleIosClientId,
    EXPO_PUBLIC_CLERK_GOOGLE_IOS_URL_SCHEME: googleIosUrlScheme,
  },
});
