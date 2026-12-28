# Tasks

## 1. Setup

- [x] 1.1 Create a Maps SDK for Android key in Google Cloud (separate from the Places key), restricted to Maps SDK for Android, package `com.reelocate.app` and the EAS keystore SHA-1 (`npx eas-cli credentials`). Add it as EAS env var `GOOGLE_MAPS_ANDROID_KEY` for `development` and `preview`. Verify with `npx eas-cli env:list --environment preview`
- [x] 1.2 Install `react-native-maps` and `expo-location` with `npx expo install`. Add `app.config.ts` (extends `app.json`) passing `GOOGLE_MAPS_ANDROID_KEY` to the `react-native-maps` plugin, and the `expo-location` plugin with permission text. Verify that `npx expo config --type public` shows the plugin and that `npx tsc --noEmit` passes
- [x] 1.3 Rebuild the development APK, install it, and verify that the app still opens and signs in through the dev server

## 2. Map, radius and location

- [x] 2.1 Add `app/lib/geo.ts`, with `formatDistance(m)` and `regionFor(lat, lng, radiusKm)` and an assert self-check. Verify that the self-check passes (`npx tsx app/lib/geo.ts` or equivalent): 640 → "640 m", 2340 → "2.3 km", 999 → "999 m", 1000 → "1.0 km"
- [x] 2.2 Map tab: request location, centre on it, draw the radius circle, fetch `places_within` on focus and on centre or radius change, and show pins. Verify on the phone as test-b, or with a place seeded near the device: pins inside the radius only, and a reel saved since the last view appears after switching tabs
- [x] 2.3 Radius chips 1/2/5/10/25 km, saved in AsyncStorage, with the circle fitted on change. Verify: picking 5 km grows the circle and pins, and 5 km is still set after a force-close. A fresh install starts at 1 km
- [x] 2.4 Empty state ("Nothing saved within N km" plus widen to the next preset, hidden at 25 km) and the server-unreachable message that keeps old pins. Verify both on the phone (airplane mode for the second)

## 3. Search and permission

- [x] 3.1 City search box using `geocodeAsync`, recentring with the same radius, with a "No place found" message. Then the "my location" button. Verify: search "Tokyo" or a city with saved places, return with "my location", and search gibberish, after which the map stays put
- [x] 3.2 Permission denied: start on the search box, and "my location" explains that location access is off. Verify by denying the permission on a fresh install (or `adb shell pm revoke com.reelocate.app android.permission.ACCESS_FINE_LOCATION`)

## 4. Place sheet

- [x] 4.1 Tapping a pin shows the sheet with name, category, ★ rating (hidden when null), address and formatted distance. A close button or a tap on the map dismisses it. Verify on a rated and an unrated place
- [ ] 4.2 Google Maps, Instagram (most recent confirmed reel, queried on tap) and Directions buttons via `Linking.openURL`. Verify that each one opens the right place, reel or route on the phone, and check the "most recent reel" query against a place linked to two reels (test-b data or a seeded second link)

## 5. Release check and docs

- [ ] 5.1 Build a `preview` APK, install it and run the loop without the dev server: open the map, see nearby pins, change radius, search a city, tap a pin, and open each of the three links. Update `docs/app.md` with the Maps key setup (restrictions, SHA-1, EAS var) and the result of this check
