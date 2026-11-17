# Proposal

> Step 6 of 8. Depends on `m3-review-inbox` (so that anything shared has somewhere to land when extraction is unsure). Proposal only; specs, design and tasks to be written when this step is next.

## Why

Pasting links is friction; the intended habit is "Share → Reelocate" without leaving Instagram (MVP spec: M3; story A1). This is split from the inbox because it is the one piece of platform-specific native work and the most likely to eat time.

## What Changes

- Reelocate appears in the iOS and Android share sheet for Instagram links.
- Sharing hands the reel URL to the same submit path as paste-link (same validation and duplicate handling).
- A lightweight confirmation ("Saved, finding location…" / "Already saved" / error) within about a second, without blocking; the user stays in or returns to Instagram.
- Tested on a real iPhone and a real Android device, including sharing while signed out and while offline.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `reel-intake`: adds the share-sheet entry point and its confirmation behaviour.

## Impact

- App build config: `expo-share-intent` plugin, iOS share extension target and app group, Android intent filter. Requires a new dev build.
- No backend changes.
