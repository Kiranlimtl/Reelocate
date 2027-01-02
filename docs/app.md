# App (M1 skeleton)

Expo SDK 58 + TypeScript + Expo Router in `app/`. Android only, built on EAS (project `@kiranlimtl/reelocate`, package `com.reelocate.app`).

- `app/lib/supabase.ts`: Supabase client, session in AsyncStorage, token refresh only while foregrounded.
- `app/app/_layout.tsx`: auth gate. No session shows `components/SignIn.tsx`, a session shows the tabs.
- Tabs: Map, Inbox (Paste link + reels to review, pull to refresh), Settings (email + sign out).
- Inbox: lists reels that are processing, need review or failed. The tab badge counts the last two. Tapping one opens `components/ReviewCard.tsx`: confirm a match, search for the place, or discard the reel. Needs the backend from "Review inbox" in `docs/backend.md`.

## Config

`app/.env` (git-ignored, copy `app/.env.example`):

```
EXPO_PUBLIC_SUPABASE_URL=https://rpzmkdbrlitczhkyhunz.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<legacy anon JWT>
```

Use the legacy `anon` JWT, not `sb_publishable_…` (see `docs/backend.md` on the edge gateway and new keys). Get it from the dashboard or `npx supabase projects api-keys --remote=rpzmkdbrlitczhkyhunz`.

EAS builds don't read `.env`. The same two vars are EAS env vars (plain text, project scope) for the `development` and `preview` environments:

```
npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value <url> --environment development --environment preview --visibility plaintext --scope project
npx eas-cli env:list --environment preview
```

### Google Maps key

The map needs a Maps SDK for Android key, separate from the backend's Places key. In Google Cloud, restrict it to **Maps SDK for Android**, package `com.reelocate.app` and the EAS keystore's SHA-1 (`npx eas-cli credentials`). Store it as the EAS env var `GOOGLE_MAPS_ANDROID_KEY` for `development` and `preview`. `app.config.ts` passes it to the `react-native-maps` plugin. A blank grey map usually means the SHA-1 restriction is wrong.

## Supabase dashboard auth settings

Authentication → Sign In / Providers → Email:
- **Confirm email: off**, so sign-up signs in immediately.
- **Minimum password length: 8**. The app checks this too, before calling Supabase.

Set these in the dashboard, not with `supabase config push`. A push would overwrite hosted settings with local `config.toml` defaults.

Checked 2026-12-05 with curl: sign-up with an 8+ character password returns an `access_token`, and a 7-character password returns `weak_password`.

## Development build

Rebuild only when a native dependency or `app.json` changes:

```
cd app
npx eas-cli build -p android --profile development
```

Install the APK from the build page on the phone. Then, on the same Wi-Fi:

```
npx expo start --dev-client      # or --tunnel if the phone can't reach the PC
```

Open Reelocate on the phone and pick the server, or enter `http://<PC LAN IP>:8081`. Saving a file reloads the app.

## Preview (standalone) APK

```
cd app
npx eas-cli build -p android --profile preview
```

The JS is bundled in, so it needs no dev server. It installs alongside the dev build only if the package differs. Here both use `com.reelocate.app`, so installing one replaces the other.

## Test accounts

`test-b@reelocate.test` has the backend's 20 end-to-end reels (15 saved, 2 needs_review, 2 failed `no_place_found`, 1 failed `scrape_failed`). Its password was reset on 2026-12-05 through the admin API. Reset it again the same way if lost.

## Verification (2026-12-05)

On a real Android phone with the dev build:
- Three tabs, and an edit appears on save without a rebuild.
- Sign-in: create account, persist across force-close, sign out (and stays signed out), wrong password, existing email, 7-character password. All behave as specified.
- Inbox as test-b shows the 20 reels with the statuses above. A new account shows an empty list.
- Paste link: new reel (queued, then `saved` with its place after a pull), profile URL (invalid), variant of a saved reel (Already saved + status + place), empty clipboard (no request), airplane mode (try again).

The list doesn't update by itself. Pull to refresh (design non-goal; polling while queued/processing is a later option).

Preview APK (2026-12-09): EAS build `6cc2742d` (preview profile, 2026-12-07; no app source changes since) installed with `adb install -r` on an Android emulator (`sdk_gphone64_x86_64`), with no dev server running. Created a new account `preview-1209@reelocate.test`, put `https://www.instagram.com/reel/DfzWNtDJ0xz/` on the clipboard, and tapped Paste link. The reel showed `queued`. After one pull to refresh about 40 s later it showed `saved` with the place **Bao Er Cafe**. Instagram isn't installed on the emulator, so the link was copied from a text field instead of from the Instagram share sheet.

## Verification (2026-12-31): review inbox and place links

On the Android emulator (API 36) in Expo Go 58, against the hosted backend, with a temporary account seeded with one reel of each kind (deleted afterwards). Not checked on a real phone.

- Badge: shows on the Map before the Inbox is opened, drops with each resolved reel, ignores reels still processing, keeps its number offline and disappears at zero.
- Review card: one-tap confirm, offline confirm (error, candidate kept), search (real result, gibberish, nothing sent while typing), list reel with two candidates, discard with Cancel and confirm, back button.
- Paste link: a discarded reel says so, and a new reel shows "Finding location…".
- Place sheet: Instagram opens the newer of two reels that saved the place, Google Maps opens the exact place, and Directions goes to the right branch of a chain. Directions first sent coordinates, and Maps named another business at the same address. It now sends the name and address with the place ID.

To run in Expo Go: `npx expo start --go --android`. If it hangs on "Downloading", run `adb reverse tcp:8081 tcp:8081` and open `exp://127.0.0.1:8081`.

Preview APK (2027-01-02): EAS build `04741383` (commit `6cfc64d`) on the same emulator, with no dev server. Sign-in, map, radius, city search and pins work. Confirming one reel, resolving one by search and discarding one took the badge from 4 to 1, and the pins appeared. Instagram, Google Maps and Directions each opened the right target.

The build before it (`5220a20a`) crashed at launch: release builds are shrunk by R8, and AGP 9 dropped a constructor that WorkManager 2.9.1 (from `react-native-maps`) needs. `app.config.ts` sets `android.r8.strictFullModeForKeepRules=false` to fix it. Expo Go and development builds are not shrunk, so always open a preview APK after adding a native library.

## Share sheet (2027-01-02)

Android only. `expo-share-intent` adds Reelocate to the share sheet for any shared text. `lib/useShare.ts` submits the link, shows the result as a toast and returns to the app the user shared from. Needs a development build or an APK, because Expo Go doesn't contain the library.

`app.config.ts` changes two things in `MainActivity`: a share is forgotten when Android reopens the app from Recents or after ending its process, and leaving the app keeps it in the background instead of closing it. If a later Expo version changes the template, the build stops with "MainActivity has no …".

Checked with preview build `bdbdcf9a` (commit `ffe8c29`) on the Android emulator (API 36), sharing over Chrome with `adb shell am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '<text>' -n com.reelocate.app/.MainActivity`, with a temporary account (deleted afterwards):

- App closed: new reel, same reel again, link inside other text, YouTube link, text without a link, offline and then again online. Each shows its message and returns to Chrome in about 1 to 2 seconds.
- App running: new, already saved and discarded reels, and a second share right after the first.
- Signed out: the sign-in screen says the reel will be saved, and after sign-in the latest shared reel is saved and the app stays open.
- Reopened from Recents and from the icon, including after Android ended the process: the app stays open and the reel exists once.
- With the Inbox or the Map open, the shared reel's entry or pin is there on return, on the same tab.

Two shares within a fraction of a second while the app is still starting keep only the first. The share sheet can't be used that fast.

The project owner then tested the same build and reported it working (2027-01-02). Which device was used, whether the share came from the Instagram app, and the times were not noted.
