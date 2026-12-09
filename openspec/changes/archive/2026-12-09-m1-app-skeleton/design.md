# Design

## Context

The backend from `m1-backend-pipeline` is live (`docs/backend.md`). `POST /functions/v1/reels` takes `{url}` with a user JWT and answers `201 queued`, `200 already_saved` (with `status`, `place_ids`), `400 invalid_url` or `401 unauthorized`. RLS lets a user read their own `reels`, `reel_places` and `places` directly. There is no app yet. The development machine runs Windows and the only target device is an Android phone (proposal: Decided).

## Goals / Non-Goals

**Goals:**
- An installable APK on a real Android phone, with a fast edit-reload loop during development.
- Every app feature talks to Supabase with the user's session only. No keys beyond the public anon key ship in the app.

**Non-Goals:**
- iOS builds, Expo web, Apple/Google sign-in, password reset, email verification.
- The map (M2), the review inbox UI (M3), the share sheet (M3).
- Live updates of reel status. Pull-to-refresh is enough to watch the pipeline.

## Decisions

1. **Expo SDK (latest) + TypeScript + Expo Router, in `app/`.** Created from the `tabs` template, demo screens removed. Expo Router gives the tab bar and the signed-in/signed-out split as files. Alternative: bare React Navigation, which means more wiring for the same result. Alternative: the app at the repo root, which mixes the app's `package.json` with `supabase/` and `spike/`.

2. **Builds on EAS (Expo's cloud), Android APK only.** `eas.json` has two profiles:
   - `development`: APK with `expo-dev-client`. Installed once, it loads JS from `npx expo start` over the LAN (or `--tunnel`), so most changes need no rebuild. Rebuild only when a native dependency changes.
   - `preview`: a standalone APK with the JS bundled, for the final on-phone check and day-to-day use.

   Alternative: local Gradle builds. They need the Android SDK and a JDK on Windows, which is heavy setup for one developer. Alternative: Expo Go. It needs no build at all, but M3's share sheet needs a dev build anyway, and the proposal asks to prove the real build path early. The free EAS tier's monthly build allowance is plenty at this pace.

3. **Email + password via Supabase Auth.** `signUp` and `signInWithPassword` from `@supabase/supabase-js`. In the hosted project (dashboard → Authentication), set "Confirm email" **off** so sign-up signs in immediately, and minimum password length to **8**. These are dashboard settings, not `config.toml` + `supabase config push`. Pushing would also overwrite hosted settings with local defaults such as `site_url = http://127.0.0.1:3000`. Alternative: a magic link or email code. That needs deep links or a custom email template, plus Supabase's built-in mailer, which is limited to a few emails an hour.

4. **Session storage in AsyncStorage**, as in Supabase's React Native guide: `createClient(url, anonKey, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })`, plus `startAutoRefresh`/`stopAutoRefresh` on `AppState` changes. Alternative: `expo-secure-store`, which is encrypted but caps values at 2 KB, and Supabase sessions can exceed that. A session on a personal phone in app-private storage is acceptable.

5. **Auth gate in the root layout.** It subscribes to `onAuthStateChange` and renders the sign-in screen when there's no session, or the `(tabs)` group when there is one. One sign-in screen with two buttons, "Sign in" and "Create account", handles both. Supabase messages are mapped to the spec's wording: `invalid_credentials` → "Email or password is wrong", `user_already_exists` → "That email is already registered", `weak_password` → "Password must be at least 8 characters". The 8-character rule is also checked in the app before calling Supabase.

6. **Paste link lives on the Inbox tab, above the reel list.** The Map tab stays a placeholder until M2, and the Inbox becomes the review inbox in M3, so the reel list is already in the tab where it belongs. Submit goes through `supabase.functions.invoke("reels", { body: { url } })`, which attaches the session token. The response maps to the spec's messages:
   - `201` → "Saved, finding location…"
   - `400 invalid_url` → "That's not an Instagram reel or post link"
   - `already_saved` → "Already saved", with the status and the place names (looked up by `place_ids` in `places`)
   - network error or `5xx` → "Couldn't reach the server. Try again."

   An empty clipboard (`expo-clipboard` `getStringAsync()` returns `""`) is caught before any request. Messages show in a dismissible banner above the list, not an `Alert`, so a later paste replaces the message instead of stacking dialogs. The app doesn't validate URLs itself: the server's `canonicalise` is the single source of truth.

7. **Reel list = one RLS query:** `reels.select("id, url, status, fail_reason, created_at, reel_places(confirmed, places(name))").order("created_at", { ascending: false })`, shown in a `FlatList` with `RefreshControl`. Confirmed place names are shown. It refetches on pull, after a `201`, and when the tab gains focus. Alternative: Supabase Realtime, which is more moving parts for a temporary screen.

8. **Config via `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`** in `app/.env` (git-ignored; `app/.env.example` committed). These are inlined at build time, so EAS builds get them from EAS environment variables (`eas env:create`, plain-text visibility since the anon key is public). Use the legacy `anon` JWT. The gateway's handling of the new `sb_publishable_…` key on Edge Functions is unverified, and the legacy `sb_secret_…` key already failed there (`docs/backend.md`).

## Risks / Trade-offs

- [Phone can't reach the dev server (LAN isolation, firewall)] → Use `npx expo start --tunnel`. Windows Firewall may also prompt for Node on first run.
- [EAS free-tier queue is slow] → The dev build is made once. Only `preview` builds are repeated, and those are rare.
- [Anon key and project URL in the APK] → Both are public by design: RLS and the function's own auth protect the data. The service key never enters `app/`.
- [Sign-up is open to anyone with the APK] → The data is per-user via RLS, and the APK isn't distributed. Turn off sign-ups in the dashboard after creating your account if that matters.
- [Expo SDK upgrades] → Pin the SDK the template creates. Upgrade deliberately, not as part of feature work.

## Migration Plan

No data changes. Deploy order:
1. Dashboard auth settings.
2. EAS project and env vars.
3. Development build, then a preview build at the end.

Rollback: uninstall the APK. The backend is unaffected.
