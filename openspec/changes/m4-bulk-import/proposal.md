# Proposal

> Step 8 of 8. Depends on `m3-review-inbox` (a bulk run produces many review items). Proposal only; specs, design and tasks to be written when this step is next.

## Why

Years of saved reels are already sitting in Instagram. Importing them fills the map in one go, and it is the measurement for the MVP's success metric: ≥ 80% of reels that name a place auto-saved correctly (MVP spec: M4 exit gate; story A3).

## What Changes

- Settings: upload the saved-posts JSON from Instagram's "Download your information".
- Every reel/post URL in the file is queued through the normal submit path, so duplicates and previously discarded URLs are skipped.
- Server processes the queue at a limited rate (to avoid Instagram blocking) and keeps going with the app closed.
- Progress shown as done / total.
- After the run: measure the hit rate, write it up in `docs/`, and use the misses to tune the prompt and threshold (the MVP spec's M5 — re-runs use the stored raw data, no re-scraping). Video-frame analysis is only considered if the 80% target is missed.

## Capabilities

### New Capabilities
- `bulk-import`: importing an Instagram data-export file, rate-limited background processing, and progress reporting.

### Modified Capabilities
- `place-extraction`: re-running extraction over stored reel data after a prompt or threshold change.

## Impact

- App: file picker in Settings (`expo-document-picker`). Backend: a scheduled/looping worker over `queued` reels with a rate limit.
- Cost: a few hundred LLM + Places calls in one burst — check the Google quota cap is high enough for the run but still a hard stop.
