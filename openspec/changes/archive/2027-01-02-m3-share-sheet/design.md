# Design

## Context

See proposal.md for motivation and `specs/` for behaviour. What exists today:

- `submit(url)` in `inbox.tsx` calls `POST /reels` and maps the answer to a message. The server canonicalises the URL and handles duplicates, so the app only needs to find a link in the shared text.
- `app/app/_layout.tsx` is the auth gate: `undefined` session renders nothing, `null` renders `SignIn`, otherwise the router `Stack`.
- Map and Inbox load through `useFocusEffect`, which does not fire when the whole app returns from the background.
- The Expo template's `invokeDefaultOnBackPressed` leaves the app the way the back button does, which reveals the app underneath (and, on Android 12 and later, closes it).

## Goals / Non-Goals

**Goals:**
- One handler for shares, in one place, reusing `submit`.
- As little custom native code as possible: only the two changes to `MainActivity` in decisions 3 and 6.

**Non-Goals:**
- A share screen that floats over Instagram without opening the app. That needs a custom native activity. Opening and returning is good enough to try first.
- An offline queue. The link is still on screen in Instagram, so sharing again is one tap.
- Limiting the share entry to Instagram links. Android matches on content type only, so Reelocate shows for any shared text, and other links get the "not a reel" message.

## Decisions

1. **`expo-share-intent` 9.x** (the SDK 58 line), with `disableIOS: true` and its default Android filter `text/*`. It is the library named in the MVP stack, sets the main activity to `singleTask`, and returns both the raw text and the first web link. Alternative: `expo-sharing`, already part of Expo. Rejected for now because its docs mark receiving shares as experimental and show only image examples.

2. **A hook `useShare(session)` in `app/lib/useShare.ts`, called from the root layout.** It sits above the auth gate because shares can arrive signed out. It listens to the library's native module rather than using its `useShareIntent` hook. The hook holds one share at a time, which lost the second of two quick shares in testing, and clears it when the app goes to the background, which would lose it while the user fetches a password.
   - Session still loading: wait.
   - Signed in: submit, toast, leave.
   - Signed out: keep the latest link in a ref, show the note on `SignIn`, and submit after sign-in without leaving.

   Each share runs its own submit, so a second share does not cancel the first. The app leaves only when no submit is still running.

3. **Leaving is `BackHandler.exitApp()`, called after `ToastAndroid.show(message, LONG)`.** The toast is shown while the app is still in front, and Android keeps it visible over the next app. On Android 12 and later the template's version of this closes the app, which would lose the open tab, so the config plugin from decision 6 makes it use `moveTaskToBack` on every version. Alternative: leave at once and toast later. Rejected because Android may freeze the app first, and a failure would then go unseen.

4. **"Saving…" is an overlay above the `Stack`,** not a route. Tabs that are open stay mounted, so a share does not disturb them. When a share is what started the app, the tabs are not mounted at all, because the Map's location prompts would open on top and block the return.

5. **`submit` moves from `inbox.tsx` to `app/lib/submit.ts`,** shared by both entry points, with a 10 second limit on the request. It stays out of `lib/reels.ts`, whose self-check runs in plain Node without the Supabase client.

6. **Replayed shares are dropped in `MainActivity.onCreate`,** with a few Kotlin lines added by a config plugin in `app.config.ts`. Reopening from Recents, or after Android ended the process, starts the app with the original share again. Android marks the first with `FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY` and the second with a saved state; in either case the share is removed before the library sees it. First tried: remembering the last handled link in AsyncStorage. Rejected after testing, because sharing the same reel twice in a row looked like a replay and did not return.

7. **Foreground reload is a small hook `useFocusReload(load)` in `app/lib/useFocusReload.ts`:** `useFocusEffect` that runs `load` and also subscribes to `AppState` becoming `active` while focused. Map and Inbox use it in place of their current `useFocusEffect`. The badge already refreshes this way in the tab layout.

## Risks / Trade-offs

- [A cold start takes a few seconds before "Saving…" appears] → Accepted for a first version, and measured in task 4.2. A native floating share screen is the upgrade if it annoys in daily use.
- [Instagram's shared text has not been checked on a real phone; it may change] → Any text containing the link works, and Paste link remains the fallback.
- [`singleTask` or the return behaviour may differ between Android versions and launchers] → Test on the emulator (API 36) and on the real phone.
- [A new native library can crash only in the shrunk release build, as WorkManager did] → The preview APK check is a task, not optional.
- [The library is maintained by one person] → It is used in one file, so replacing it with `expo-sharing` later is small.
