## 1. Project and first build on the phone

- [x] 1.1 Create the app with `npx create-expo-app@latest app --template tabs`, remove the demo screens/components, rename tabs to Map, Inbox, Settings (each a placeholder text), add `expo-dev-client`, `@supabase/supabase-js`, `@react-native-async-storage/async-storage`, `expo-clipboard` with `npx expo install`; set app name "Reelocate" and Android package `com.reelocate.app` in `app.json`; verify `npx tsc --noEmit` passes in `app/`
- [x] 1.2 Add `app/.env.example` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`), create `app/.env` with the real values and make sure it is git-ignored; verify `git check-ignore app/.env` matches and `git status` doesn't list it
- [x] 1.3 User creates a free Expo account and runs `! npx eas-cli login`; then `npx eas-cli init` in `app/`, `eas.json` with `development` (APK, `developmentClient: true`) and `preview` (APK) profiles, and the two `EXPO_PUBLIC_*` vars as EAS env vars for both profiles; verify `npx eas-cli env:list` shows both names
- [x] 1.4 Build the development APK (`npx eas-cli build -p android --profile development`), install it on the phone, start `npx expo start` (or `--tunnel`) and open the project from the dev client; verify the three tabs show on the phone and an edit to a placeholder text appears after saving, without a rebuild

## 2. Sign-in

- [x] 2.1 User sets in the Supabase dashboard → Authentication: "Confirm email" off, minimum password length 8; verify with curl that `POST /auth/v1/signup` with a new test email returns an `access_token` (no confirmation step) and a 7-character password is rejected with `weak_password`; delete that test user afterwards
- [x] 2.2 `app/lib/supabase.ts`: client with AsyncStorage session, `AppState` auto-refresh (design decision 4); root layout auth gate showing the sign-in screen or the tabs (decision 5); sign-in screen with email, password, "Sign in" and "Create account", error messages as in decision 5, 8-character check before calling Supabase; verify `npx tsc --noEmit` passes
- [x] 2.3 Settings tab: signed-in email and "Sign out"; verify on the phone: create an account (lands in tabs), force-close and reopen (still signed in), sign out (sign-in screen; reopening stays signed out), wrong password (message, stays on sign-in), existing email on Create account (message, no second account), 7-character password (message, nothing sent)

## 3. Paste link and reel list

- [x] 3.1 Inbox tab: reel list (design decision 7) with status, fail reason and confirmed place names, newest first, pull-to-refresh and refetch on tab focus; verify on the phone signed in as `test-b@reelocate.test` that it shows that user's 20 reels from the backend's end-to-end run with the same statuses as `docs/backend.md`, and signed in as a new account shows an empty list
- [x] 3.2 "Paste link" button and message banner (design decision 6); verify on the phone each spec scenario: new reel (message, appears as queued/processing, becomes `saved` with its place after a pull within a minute), profile URL (invalid message, nothing added), same reel again in a variant form (Already saved + status + place name), empty clipboard (message, no request), airplane mode (try-again message)

## 4. Standalone APK

- [x] 4.1 Build the `preview` APK, install it (replacing or alongside the dev build), and run the whole loop without the dev server: sign in, copy a reel link in Instagram, paste in Reelocate, pull until it shows `saved` with its place. Write `docs/app.md`: how to run the dev build, how to make a preview APK, the dashboard auth settings, the EAS env vars, and the result of this check
