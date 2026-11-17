# Proposal

> Step 3 of 8. Depends on `m1-backend-pipeline`. Proposal only; specs, design and tasks to be written when this step is next.

## Why

There is a working backend but no way to use it from a phone. This step gets a real dev build onto a device, signed in, and able to submit a reel by pasting a link — the smallest end-to-end loop (MVP spec: M1; stories A2, A4).

## What Changes

- Create the Expo (dev build, not Expo Go) + TypeScript app with three bottom tabs: Map, Inbox, Settings. Map and Inbox are placeholders.
- Sign-in with Supabase Auth; Settings shows sign in / sign out.
- "Paste link" button: reads the clipboard, submits to the backend, shows "Saved, finding location…", a clear error for non-reel links, or "Already saved" with a link to the place.
- A plain list of the user's reels and their status, as a temporary way to see the pipeline working before the map exists.
- Get the build running on a real iPhone and a real Android device early.

**Decision to make when this is specced:** the MVP spec says Apple + Google sign-in. For a single-user personal build, email magic-link is far less setup (no Apple/Google OAuth config) and can be swapped later. Sign in with Apple is only mandatory for a public App Store listing. Default is to follow the MVP spec unless you say otherwise.

## Capabilities

### New Capabilities
- `user-auth`: signing in and out, and keeping every user's data private to them.

### Modified Capabilities
- `reel-intake`: adds the in-app paste-link entry point and its user-facing confirmations and errors.

## Impact

- New: the Expo app at the repo root (or `app/`).
- External: Apple Developer account (US$99/year) is needed for iOS device builds / TestFlight; Android is free.
- Dependencies: `expo`, `@supabase/supabase-js`, `expo-clipboard`, auth provider packages.
