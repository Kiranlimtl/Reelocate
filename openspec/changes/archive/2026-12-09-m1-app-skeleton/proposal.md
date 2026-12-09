# Proposal

> Step 3 of 8. Depends on `m1-backend-pipeline`. Proposal only; specs, design and tasks to be written when this step is next.

## Why

There is a working backend but no way to use it from a phone. This step gets a real dev build onto a device, signed in, and able to submit a reel by pasting a link — the smallest end-to-end loop (MVP spec: M1; stories A2, A4).

## What Changes

- Create the Expo (dev build, not Expo Go) + TypeScript app with three bottom tabs: Map, Inbox, Settings. Map and Inbox are placeholders.
- Sign-in with Supabase Auth using email + password; Settings shows the signed-in email and sign out.
- "Paste link" button: reads the clipboard, submits to the backend, shows "Saved, finding location…", a clear error for non-reel links, or "Already saved" with the reel's status and place names (a link to the place comes with the map in M2).
- A plain list of the user's reels and their status, as a temporary way to see the pipeline working before the map exists.
- Get the build running as an installable APK on a real Android phone early.

**Decided (2026-12-05):**
- **Android only.** The app ships as an APK installed directly on the phone. iOS is out of scope until there's a reason to pay for the Apple Developer account (most likely M3, for the share sheet).
- **Email + password sign-in** instead of the MVP spec's Apple + Google. One user, no OAuth setup, no email delivery. Apple/Google can be added before any public release.

## Capabilities

### New Capabilities
- `user-auth`: signing in and out, and keeping every user's data private to them.

### Modified Capabilities
- `reel-intake`: adds the in-app paste-link entry point and its user-facing confirmations and errors.

## Impact

- New: the Expo app in `app/`.
- External: a free Expo account for cloud APK builds. No Apple account.
- Dependencies: `expo`, `expo-dev-client`, `@supabase/supabase-js`, `@react-native-async-storage/async-storage`, `expo-clipboard`.
