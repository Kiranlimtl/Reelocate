# Design

## Context

See proposal.md for motivation and specs/ for behaviour. The app is Expo SDK 58 + Expo Router, Android only, and built on EAS. `places_within(lat, lng, radius_m)` already returns the caller's places with `latitude`, `longitude`, `category`, `rating`, `address`, `google_place_id` and `distance_m`, nearest first, under RLS. `reel_places` links reels to places (`confirmed`), and `reels.url` is the canonical Instagram URL. The Map tab is a placeholder (`app/app/(tabs)/index.tsx`).

## Goals / Non-Goals

**Goals:**
- Map tab built on the existing RPC, with no backend change.
- As few new dependencies as possible: two native ones, and nothing else.

**Non-Goals:**
- iOS / Apple Maps. The app ships Android only for now, so Directions opens Google Maps.
- Refetching while the user pans. The centre changes only through location, search or "my location".
- Pin colours per category. Filters and colours come with `m4-filters-list`.
- Removing the Inbox reel list. The map shows no queued, failed or needs-review reels, and Inbox is still where Paste link lives. `m3-review-inbox` reworks it.

## Decisions

1. **Map: `react-native-maps` (Google provider on Android).** It is in the MVP stack, and it has `Circle` and `Marker` built in. It needs a Maps SDK for Android key, passed as `androidGoogleMapsApiKey` to the `react-native-maps` config plugin. A small `app.config.ts` extends `app.json` and reads it from the EAS env var `GOOGLE_MAPS_ANDROID_KEY`, which keeps the key out of git. Use a key separate from the backend Places key, restricted to Maps SDK for Android plus the app's package and its signing SHA-1s (EAS dev/preview keystore). Alternative: MapLibre, rejected because it needs a tile source and more setup.

2. **Location and city search: `expo-location`.** `requestForegroundPermissionsAsync` and `getCurrentPositionAsync` give the centre. `geocodeAsync(text)` uses the platform geocoder (free, no key), and its first result becomes the new centre. Only switch to a Google Geocoding call if this proves bad in use (proposal).

3. **State lives in one screen.** `index.tsx` holds `centre`, `radiusKm`, `places`, `selected` and `message`. Places reload through `useFocusEffect` and whenever `centre` or `radius` changes: `supabase.rpc('places_within', { lat, lng, radius_m })`. On error, set the message and keep the old `places`. No store, no context.

4. **Radius persistence: AsyncStorage**, which is already installed for the session. One key, `radiusKm`, read on mount before the first fetch. Preset chips 1/2/5/10/25 in a row over the map. Changing the radius calls `animateToRegion` with a latitude delta of about `2.4 × radius / 111 km`, so the circle fits.

5. **Place sheet: a plain absolutely-positioned `View` at the bottom of the map,** not a bottom-sheet library. It needs no drag snap points or gestures for this step. A close button and a tap on the map clear `selected`. Upgrade to `@gorhom/bottom-sheet` only if the list in `m4-filters-list` needs a draggable sheet.

6. **Links with `Linking.openURL`, using universal URLs.** Android opens the app that claims each URL and falls back to the browser:
   - Google Maps: `https://www.google.com/maps/search/?api=1&query=<name>&query_place_id=<google_place_id>`
   - Directions: `https://www.google.com/maps/dir/?api=1&destination=<name, address>&destination_place_id=<google_place_id>` (not coordinates: Maps then names another business at the same address)
   - Instagram: the reel's canonical `url`, fetched when the button is tapped with `reel_places` → `reels` (`place_id = selected.id`, `confirmed = true`), sorted by `reels.created_at` descending, limit 1. Running the query on tap keeps it out of the RPC and out of every map load.

7. **Distance shown is `distance_m` from the RPC,** which measures from the current centre: user location or searched city. Format: under 1000 → `"640 m"`, otherwise `(m/1000).toFixed(1) + " km"`. This formatter and the region-delta maths are the only pure logic, kept in `app/lib/geo.ts` with an assert self-check.

8. **Permission denied** sets `centre = null`. The screen shows the search box focused over a world-view map, with no fetch until a search succeeds. "My location" retries the permission and, if it is still denied, shows "Location access is off. Turn it on in Settings."

## Risks / Trade-offs

- [The platform geocoder is weak or missing on some devices or emulators] → Test on the emulator and the phone. If results are poor, swap in the Google Geocoding API behind the same call (proposal).
- [The Maps key is not restricted to the right SHA-1, so the map shows a blank grey grid] → Add the EAS keystore SHA-1 (`npx eas-cli credentials`) to the key restriction, and document it in `docs/app.md`.
- [New native modules need a new development build] → Rebuild the dev client once, at the start (task 1).
- [The handmade sheet looks basic] → It is accepted for M2. The design pass happens later.
- [Many pins at 25 km] → Accepted. One user's saves are small. Clustering waits until someone has hundreds.
