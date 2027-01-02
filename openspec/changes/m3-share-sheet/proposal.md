# Proposal

> Step 6 of 8. Depends on `m3-review-inbox` (so that anything shared has somewhere to land when extraction is unsure).

## Why

Pasting links is friction; the intended habit is "Share → Reelocate" straight from Instagram (MVP spec: M3; story A1). This is split from the inbox because it is the one piece of platform-specific native work and the most likely to eat time.

## What Changes

- Reelocate appears in the Android share sheet when a link or text is shared.
- Sharing hands the reel URL to the same submit path as Paste link, with the same validation and duplicate handling.
- The app opens briefly with "Saving…", shows the outcome as a toast ("Saved, finding location…" / "Already saved" / error), and returns to Instagram by itself.
- Sharing while signed out asks the user to sign in, then saves the shared reel.
- The Map and Inbox also reload when the app returns to the foreground, so a shared reel is there the next time the app is opened.

Not in this step: iOS (the app ships Android only until there is a reason to pay for the Apple Developer account), saving shares made offline for later, sharing several links at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `reel-intake`: adds the share-sheet entry point and its confirmation behaviour; the Inbox list also refreshes when the app returns to the foreground.
- `nearby-map`: pins also reload when the app returns to the foreground.

## Impact

- New dependency `expo-share-intent` (native), which adds an Android intent filter. Requires a new development build and a preview APK check.
- No backend changes.
