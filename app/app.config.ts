import type { ConfigContext, ExpoConfig } from 'expo/config';

// Extends app.json only to keep the Maps key out of git (EAS env var GOOGLE_MAPS_ANDROID_KEY).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY }],
  ],
});
