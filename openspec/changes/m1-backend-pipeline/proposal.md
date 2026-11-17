# Proposal

> Step 2 of 8. Depends on `m0-extraction-spike` passing its exit gate. Only this proposal is written so far — specs, design and tasks are deliberately deferred until `docs/m0-findings.md` exists, because the scrape method and threshold it reports decide the design.

## Why

The spike proves extraction works from a laptop. The app needs it running server-side, per user, with results stored, so API keys never ship in the app and processing continues when the app is closed (MVP spec: Tech stack, M1; stories A4, B1–B5).

## What Changes

- Create the Supabase project with PostGIS and the three tables from the MVP spec (`places`, `reels`, `reel_places`), row-level security on every table, and a GiST index on `places.location`.
- Add a "submit reel URL" entry point: validates the URL (only `instagram.com/reel/` and `/p/`), canonicalises it, rejects duplicates per user with a pointer to the existing reel/place, and inserts a `queued` reel.
- Move the spike's pipeline into an Edge Function that takes queued reels through `processing` → `saved` / `needs_review` / `failed`, storing raw scraped data on the reel so it can be re-run without re-scraping.
- Places are deduped per user by `google_place_id`; one Places lookup per place, rating stored once.
- Add the radius query (`ST_DWithin`) as a database function.
- First task: confirm scraping works from Supabase's IPs, not just locally.
- Everything is exercised with `curl` / SQL; no app yet.

## Capabilities

### New Capabilities
- `reel-intake`: accepting a reel URL — validation, canonicalisation, duplicate detection and the reel status lifecycle.
- `saved-places`: the user's stored places — per-user dedupe by Google place, ownership isolation, and "places within X km of a point".

### Modified Capabilities
- `place-extraction`: runs asynchronously on the server against queued reels, persists raw scraped data and candidates, and can be re-run from stored data.

## Impact

- New: `supabase/` (migrations, one Edge Function), the `spike/` pipeline files move there.
- Secrets move from `.env` to Supabase function secrets.
- External: Supabase project (free tier).
