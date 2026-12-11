// Arreglos de @stripe/stripe-react-native para builds de release en Android.
//
// El SDK declara como compileOnly stripe-android-issuing-push-provisioning,
// que depende de com.google.android.gms:play-services-tapandpay: un artefacto
// privado de Google que no está en ningún repositorio público. CasaSeg no usa
// push provisioning (tarjetas emitidas a Google Wallet), así que:
//
// 1. lintVitalAnalyzeRelease intenta resolver ese classpath y rompe el build
//    ("Could not find play-services-tapandpay"). Se desactiva el lint de
//    release; no forma parte del APK.
// 2. R8 encuentra referencias a com.stripe.android.pushProvisioning.* sin sus
//    clases ("Missing class ..."). Se le indica que no avise: esas rutas solo
//    se alcanzan si se llama a la API de push provisioning.
const fs = require('node:fs');
const path = require('node:path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const MARCA_LINT = '// casaseg: disable-release-lint';
const MARCA_R8 = '# casaseg: stripe push provisioning';
const REGLAS_R8 = `\n${MARCA_R8}\n-dontwarn com.stripe.android.pushProvisioning.**\n`;

function withDisableReleaseLint(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(MARCA_LINT)) return mod;
    mod.modResults.contents = mod.modResults.contents.replace(
      /\nandroid\s*\{\n/,
      `\nandroid {\n    ${MARCA_LINT}\n    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }\n`,
    );
    if (!mod.modResults.contents.includes(MARCA_LINT)) {
      throw new Error('with-stripe-android-release: no se encontró el bloque android { } en app/build.gradle');
    }
    return mod;
  });
}

function withPushProvisioningProguard(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const archivo = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const actual = fs.existsSync(archivo) ? fs.readFileSync(archivo, 'utf8') : '';
      if (!actual.includes(MARCA_R8)) fs.writeFileSync(archivo, actual + REGLAS_R8);
      return mod;
    },
  ]);
}

module.exports = function withStripeAndroidRelease(config) {
  return withPushProvisioningProguard(withDisableReleaseLint(config));
};
