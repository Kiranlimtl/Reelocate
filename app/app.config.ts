import type { ConfigContext, ExpoConfig } from 'expo/config';
import { type ConfigPlugin, withGradleProperties } from 'expo/config-plugins';

// AGP 9 strips default constructors that older libraries' keep rules don't name. WorkManager 2.9.1 (from
// react-native-maps) then crashes the release app at launch. ponytail: drop this once maps ships a newer WorkManager.
const withLenientKeepRules: ConfigPlugin = (config) =>
  withGradleProperties(config, (c) => {
    c.modResults.push({ type: 'property', key: 'android.r8.strictFullModeForKeepRules', value: 'false' });
    return c;
  });

// Extends app.json to keep the Maps key out of git (EAS env var GOOGLE_MAPS_ANDROID_KEY).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    withLenientKeepRules as unknown as string, // the type omits plugin functions, which Expo accepts
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY }],
  ],
});
