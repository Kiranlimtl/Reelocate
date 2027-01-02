import type { ConfigContext, ExpoConfig } from 'expo/config';
import { type ConfigPlugin, withGradleProperties, withMainActivity } from 'expo/config-plugins';

// AGP 9 strips default constructors that older libraries' keep rules don't name. WorkManager 2.9.1 (from
// react-native-maps) then crashes the release app at launch. ponytail: drop this once maps ships a newer WorkManager.
const withLenientKeepRules: ConfigPlugin = (config) =>
  withGradleProperties(config, (c) => {
    c.modResults.push({ type: 'property', key: 'android.r8.strictFullModeForKeepRules', value: 'false' });
    return c;
  });

// Two changes to MainActivity for the share sheet:
// 1. Android reopens the app from Recents, or after ending its process, with the share it was first started with.
//    Forget that share, or it would be submitted again and send the user out of the app.
// 2. Leaving the app keeps it in the background on every Android version, so a share doesn't lose the open tab.
const withShareActivity: ConfigPlugin = (config) =>
  withMainActivity(config, (c) => {
    const replace = (from: string, to: string) => {
      if (!c.modResults.contents.includes(from)) throw new Error(`MainActivity has no "${from}"`);
      c.modResults.contents = c.modResults.contents.replace(from, to);
    };
    replace(
      'super.onCreate(null)',
      `val fromHistory = intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (intent.type != null && (fromHistory || savedInstanceState != null)) {
      intent = android.content.Intent(android.content.Intent.ACTION_MAIN)
    }
    super.onCreate(null)`,
    );
    replace('if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {', 'if (true) {');
    return c;
  });

// Extends app.json to keep the Maps key out of git (EAS env var GOOGLE_MAPS_ANDROID_KEY).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    // The type omits plugin functions, which Expo accepts.
    withLenientKeepRules as unknown as string,
    withShareActivity as unknown as string,
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY }],
  ],
});
