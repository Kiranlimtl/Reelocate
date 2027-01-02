# Tasks

## 1. Setup

- [x] 1.1 Install `expo-share-intent` with `npx expo install` and add its plugin to `app.json` with `disableIOS`. Verify with a throwaway `npx expo prebuild -p android --no-install`: the manifest's main activity has a `SEND` filter for `text/*` and `singleTask`, and `npx tsc --noEmit` passes. Delete the generated `android/` and restore `package.json` scripts afterwards
- [x] 1.2 Build the development APK on EAS and install it on the emulator. Verify that the app opens and signs in through the dev server, and that Reelocate is offered for shared text

## 2. Share handling

- [x] 2.1 Move `submit` to `app/lib/submit.ts` with a 10 second limit and use it from the Inbox. Verify that Paste link still gives the right message for a new, an already saved, a discarded and a non-reel link, and offline
- [x] 2.2 Add `app/lib/useShare.ts`, the "Saving…" overlay and the return to the previous app (design decisions 2 to 4). Verify on the emulator with `adb shell am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT "<text>"` started over Chrome, both with the app running and force-stopped: a new reel, an already saved one, a link inside other text, a YouTube link, text without a link, two shares in a row, and airplane mode. Each shows its message and returns to Chrome, and the expected reels exist
- [x] 2.3 Handle sharing while signed out, with the note on the sign-in screen. Verify on the emulator: share, go to another app and back, sign in, and the reel is submitted and the app stays open. Two shares before sign-in submit the latest
- [x] 2.4 Ignore replayed shares (design decision 6). Verify on the emulator: share with the app closed, return, let the app's process end, and reopen it from Recents and from the launcher. It stays open both times and the reel exists once. A share that failed offline can be shared again

## 3. Foreground reload

- [x] 3.1 Add `useFocusReload` and use it on the Map and the Inbox. Verify on the emulator: with each tab open in turn, share a reel, reopen the app, and the new pin or entry is there without switching tabs

## 4. Release check and docs

- [x] 4.1 Run `npx tsc --noEmit`. Build a `preview` APK, open it on the emulator without a dev server, and repeat the new reel, already saved and signed-out cases
- [ ] 4.2 On the real phone with the preview APK, share a reel from the Instagram app with Reelocate closed and again with it running. Verify that Reelocate is in the share sheet, the message appears, and the phone is back in Instagram. Note the time each takes, and record the results and the setup in `docs/app.md`
  - Owner tested the build and reported it working (2027-01-02). Left open because the device, the Instagram app and the times were not confirmed
