const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Leanback reads the launcher banner from the activity that handles
 * LEANBACK_LAUNCHER. Application-level android:banner is not always enough
 * on Android TV / Google TV, which then falls back to the circular icon.
 */
function withLeanbackActivityBanner(config) {
  return withAndroidManifest(config, (config) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(
      config.modResults,
    );

    mainActivity.$['android:banner'] = '@drawable/tv_banner';

    if (mainActivity.$['android:roundIcon']) {
      delete mainActivity.$['android:roundIcon'];
    }

    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults,
    );
    mainApplication.$['android:banner'] = '@drawable/tv_banner';
    if (mainApplication.$['android:roundIcon']) {
      delete mainApplication.$['android:roundIcon'];
    }

    return config;
  });
}

module.exports = withLeanbackActivityBanner;
