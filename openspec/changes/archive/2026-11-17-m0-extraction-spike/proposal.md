# Proposal

## Why

The whole app rests on one unproven assumption: that a server can read an Instagram reel's caption/location and turn it into the right Google Place. `docs/reelocate-mvp-spec.md` (Build plan, M0) says to prove this on real reels before any app or backend exists, because if scraping fails the rest of the plan must be rethought.

## What Changes

- Add a standalone command-line script (no app, no database, no Supabase) that reads a list of ~20 saved reel URLs and runs the full pipeline on each: scrape → Instagram location tag → LLM (only when no tag resolves) → Google Places match → auto-save / needs-review decision.
- Print a per-reel result table and write the raw results to a JSON file so they can be scored by hand.
- Record the outcome in `docs/m0-findings.md`: scrape success rate, hit rate, which scrape method worked, whether the location tag is actually exposed, and observed API cost.
- **Exit gate:** scraper reads ≥ 15/20 reels and the hit rate is acceptable. If not, stop and rethink before starting `m1-backend-pipeline`.

Out of scope: any UI, auth, persistence, queueing, dedupe, bulk import, video-frame analysis.

## Capabilities

### New Capabilities
- `place-extraction`: turning one reel URL into zero or more matched Google Places, each with a confidence and an auto-save / needs-review decision, or a failure reason.

### Modified Capabilities

None (no specs exist yet).

## Impact

- New code: a `spike/` folder with the pipeline script. Pipeline logic is written as plain functions so `m1-backend-pipeline` can lift it into an Edge Function.
- New external dependencies: the NUS SoC LLM API (SoCLaaS, free and OpenAI-compatible) in place of a paid model, and a Google Cloud project with Places API (New) enabled and a hard quota/budget cap set **before** the first call.
- Secrets live in a gitignored `.env`; nothing is deployed.
- Follow-on changes (`m1-backend-pipeline` onward) are blocked on this change's exit gate.
