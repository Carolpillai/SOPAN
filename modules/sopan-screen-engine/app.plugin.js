const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin for SopanScreenEngine.
 * Registers the SopanAccessibilityService in AndroidManifest.xml during CNG prebuild.
 */
module.exports = function withSopanScreenEngine(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    app.service = app.service || [];
    const serviceName = 'expo.modules.sopanscreenengine.SopanAccessibilityService';
    const alreadyRegistered = app.service.some(
      (s) => s.$?.['android:name'] === serviceName
    );

    if (!alreadyRegistered) {
      app.service.push({
        $: {
          'android:name': serviceName,
          'android:label': 'SOPAN Screen Guidance',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.accessibilityservice.AccessibilityService',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/accessibility_service_config',
            },
          },
        ],
      });
    }

    return modConfig;
  });
};
