const { withPodfile, withPodfileProperties } = require('expo/config-plugins');

// Stripe resolves its iOS SDK through Swift Package Manager.
module.exports = function withIosPods(config) {
  config = withPodfileProperties(config, (mod) => {
    mod.modResults['ios.useFrameworks'] = 'dynamic';
    return mod;
  });

  if (!['production', 'internal-production'].includes(process.env.EAS_BUILD_PROFILE)) {
    return config;
  }

  // The development launcher imports RCTCxxBridge, removed in React Native 0.88.
  return withPodfile(config, (mod) => {
    mod.modResults.contents = mod.modResults.contents.replace(
      /^( *)use_expo_modules!$/m,
      '$1use_expo_modules!(exclude: %w[expo-dev-client expo-dev-launcher expo-dev-menu])',
    );
    return mod;
  });
};
