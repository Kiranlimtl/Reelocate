# Proposal

> Step 5 of 8. Depends on `m2-map`.

## Why

Every reel the pipeline is unsure about, or fails on, is currently invisible. The inbox is the manual fallback that makes the confidence threshold safe — and the mitigation for scraping breaking (MVP spec: M3; stories C1–C4, B5).

## What Changes

- Inbox tab lists reels in `needs_review` or `failed`, each with its reason ("Couldn't read reel" / "No place mentioned" / unsure match). Reels still being processed show too, so a pasted link has visible feedback. Saved reels leave the list: they are on the map. Paste link stays on this tab.
- Badge on the tab with the count, refreshed on app open.
- Review card: caption snippet, the AI's guesses with confidence, the Google candidates; one tap confirms a candidate and the pin appears on the map.
- Manual fix: search Google Places by name and pick the right one (source `manual`). The search runs through the backend so the API key stays server-side.
- Discard: removes the item; the URL is remembered as `discarded` so it is not re-imported. Places the reel already saved stay on the map.

Not in this step: undoing a discard, retrying a failed reel from the app, editing or deleting saved places (delete is in `m4-filters-list`).

## Capabilities

### New Capabilities
- `review-inbox`: listing reels that need attention and resolving each by confirming a candidate, searching for the right place, or discarding.

### Modified Capabilities
- `reel-intake`: a discarded URL is recognised on re-submission instead of being re-processed; `discarded` joins the status lifecycle; the in-app list shows unresolved reels instead of all reels.
- `saved-places`: a link is also confirmed when the user picks the place, not only on auto-save.

## Impact

- App: Inbox tab. Backend: a small Places-search endpoint and a "confirm candidate" operation that creates/links the place.
- Each manual search is a billable Places call — covered by the existing quota cap.
