# Design

## Context

M0 passed its gate (`docs/m0-findings.md`): scraping works with the `facebookexternalhit/1.1` user agent from a home IP, the location tag is never exposed (every reel goes through the LLM), threshold stays 0.8, and the LLM's address hint goes into the Places query. The spike's stage modules in `spike/` (`scrape.ts`, `llm.ts`, `places.ts`, `decide.ts` + `decide_test.ts`) are Deno, `fetch`-only, no dependencies, and were written to move into Edge Functions unchanged. Nothing server-side exists yet. Motivation: see proposal.md. Requirements: see `specs/`.

Untested: whether Instagram serves the same caption HTML to Supabase's cloud IPs. Everything below assumes yes; task 1 checks it before anything else is built.

## Goals / Non-Goals

**Goals:**
- Reuse the spike modules as-is; the new code is the glue (submit, queue, persist).
- One Edge Function, one migration, exercised with `curl` and SQL.

**Non-Goals:**
- Sign-in UI and Apple/Google OAuth (`m1-app-skeleton`). Testing here uses email + password users created in the dashboard.
- Discard, manual confirm, Places search endpoint (`m3-review-inbox`). Bulk import and its rate limiter (`m4-bulk-import`).
- Automatic retries of `pipeline_error` reels. Re-queue by hand (SQL) is enough at personal volume.
- A local Supabase Docker stack. Develop against the hosted free project; migrations are still files.

## Decisions

1. **Hosted Supabase project, Supabase CLI for migrations and deploys.** `supabase/migrations/*.sql` is the source of truth, pushed with `supabase db push`; the function is deployed with `supabase functions deploy`. Alternative: dashboard SQL editor — no history, can't be reproduced. Alternative: local Docker stack — heavy on Windows, adds nothing for one developer.

2. **Spike modules move to `supabase/functions/_shared/` with `git mv`.** `spike/run.ts` keeps working by importing from `../supabase/functions/_shared/`, so the local 20-reel run stays available for M5 tuning. Alternative: copy — two copies drift.

3. **One Edge Function `reels` with two routes.**
   - `POST /reels` `{url}` with the user's JWT → submit. Uses `canonicalise()` from `scrape.ts` (single implementation, already handles `/reels/`, username segments, query strings). Inserts with a client built from the caller's JWT so RLS enforces ownership. Responses: `201 {reel_id, status:"queued"}`, `400 {error:"invalid_url"}`, `401 {error:"unauthorized"}`, `200 {error:"already_saved", reel_id, status, place_ids}`. Duplicate detection is the `unique (user_id, url)` constraint: insert, and on conflict read the existing row — no race between check and insert.
   - `POST /reels/process` with the service-role key → claim and process a batch.
   - After a successful submit, the function calls the processing code for that batch inside `EdgeRuntime.waitUntil(...)`, so the response returns immediately and work continues after the client disconnects.
   Alternative: SQL RPC for submit — would need a second canonicaliser in SQL. Alternative: two functions — more deploy surface for no gain.

4. **Queue = the `reels.status` column. Claiming via a SQL function.** `claim_reels(n int)` (security definer, service role only) first resets `processing` rows whose `updated_at` is older than 10 minutes back to `queued`, then `update ... set status='processing' where id in (select id from reels where status='queued' order by created_at limit n for update skip locked) returning *`. `skip locked` makes concurrent runs (the `waitUntil` kick and the cron sweep) take disjoint reels. Batch size 5, reels processed sequentially with a 3 s gap between scrapes (same as the spike). Alternative: Supabase Queues (pgmq) — another moving part for what one column already does.

5. **pg_cron sweep every minute** calls `POST /reels/process` via `pg_net`, with the service-role key read from Vault. It picks up anything the `waitUntil` kick missed (function crash, timeout, stale `processing`) and is what M4's bulk import will rely on. Alternative: only `waitUntil` — a crash leaves a reel stuck forever. Alternative: only cron — up to a minute of latency on every share; acceptable but the kick is three lines.

6. **Processing a reel** (`process.ts` in `_shared/`, the spike's `run.ts` loop minus the reporting):
   1. If `scraped_at` is null → `scrape()`. On failure → `failed / scrape_failed` (detail in `fail_detail`). On success → store `caption, author, ig_location_tag, scrape_method, scraped_at` immediately.
   2. Delete the reel's unconfirmed `reel_places` rows (makes re-runs idempotent).
   3. Tag-first branch kept as in the spike (dead in practice, see M0, but the spec still requires it and it costs nothing when the tag is null).
   4. `extract()` → invalid → `needs_review / llm_invalid`; empty → `failed / no_place_found`.
   5. Per candidate: `searchPlaces(queryFor(...))` → `decide(..., threshold)`. Auto-save → upsert place `on conflict (user_id, google_place_id) do nothing`, read its id, insert confirmed `reel_places` row `on conflict (reel_id, place_id) do nothing`. Needs review → insert unconfirmed row with `matches` jsonb.
   6. Final status from the decisions: a pure `reelOutcome(decisions)` function, unit-tested next to `decide_test.ts`.
   Any thrown error (LLM/Places HTTP) → `failed / pipeline_error` with the message in `fail_detail`; stored scrape data is untouched.
   The DB writes use the service-role client and set `user_id` from the reel row, never from the request.

7. **Re-run = re-queue.** `update reels set status='queued', fail_reason=null, fail_detail=null where id = ...` (SQL editor or service role). Because step 1 skips scraping when `scraped_at` is set and step 2 clears unconfirmed candidates, this alone satisfies the re-run requirement. Alternative: a `/rerun` route — nothing calls it until M5; the SQL is one line, documented in `docs/backend.md`.

8. **Schema additions beyond the MVP spec's data model**, all needed by the specs:
   - `reels`: `scrape_method text`, `scraped_at timestamptz`, `fail_detail text`, `updated_at timestamptz` (stale-claim detection; set by a trigger). `fail_reason` is also used for the `needs_review` reason `llm_invalid`.
   - `reel_places`: `id uuid` PK (place_id is nullable so it can't be in the PK), `address_hint`, `city`, `country`, `reason text`, `matches jsonb`, `created_at`. Unique `(reel_id, place_id)` (nulls distinct, so many unconfirmed rows are fine).
   - `places`: unique `(user_id, google_place_id)`, GiST on `location`.
   - Status and reason as `text` + `check` constraints, not enums — adding `discarded` in M3 is then a one-line constraint change.

9. **RLS.** `places` and `reels`: `user_id = auth.uid()` for select/insert/update/delete. `reel_places`: allowed when the parent reel belongs to `auth.uid()` (`exists` subquery). Users get select on `reel_places`, no insert/update (only the pipeline writes candidates until M3). `claim_reels` is `revoke`d from `anon`/`authenticated`.

10. **Radius query: `places_within(lat float8, lng float8, radius_m float8)`**, `security invoker` SQL function returning the place columns plus `distance_m`, filtered by `user_id = auth.uid()` and `ST_DWithin(location, ST_MakePoint(lng, lat)::geography, radius_m)`, ordered by distance. Callable as `POST /rest/v1/rpc/places_within`. Invoker + the explicit `auth.uid()` filter means RLS and the filter both protect it.

11. **Secrets** move from `spike/.env` to `supabase secrets set`: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `GOOGLE_PLACES_API_KEY`, `THRESHOLD` (default 0.8). The spike modules already read these through `Deno.env.get`, so no code change. `spike/.env` stays for the local runner.

## Risks / Trade-offs

- [Instagram blocks Supabase's cloud IPs] → Task 1 deploys a throwaway function that scrapes 5 reels from `spike/reels.txt` before any schema work. If fewer than 4/5 succeed, stop and decide with the user: route scrape requests through a residential proxy, or run the worker from a home machine polling the same queue (the claim function already supports external workers). Neither is designed here.
- [Edge Function wall-clock limit] → One reel is roughly 5–20 s (scrape + one LLM call + one Places call per candidate); a batch of 5 with 3 s gaps fits well inside the limit. A timed-out batch leaves reels in `processing`, which the 10-minute reset recovers.
- [Service-role key format] → Supabase is moving from JWT service-role keys to `sb_secret_...` keys. The `/process` route's auth check and the Vault-stored key for cron must use whichever the project issues; verify at implementation time.
- [`EdgeRuntime.waitUntil` availability] → Supported on hosted Edge Functions; if it misbehaves, the cron sweep alone still meets the "within about a minute" requirement.
- [Google spend] → Project cap is already $0 (M0). Hitting it makes reels fail with `pipeline_error`, which are re-queued later; no data lost.
- [Terms of service] → Unchanged from M0: crawler UA, personal use only.

## Migration Plan

New project, nothing to migrate. Deploy order: secrets → `db push` → `functions deploy reels` → Vault secret + cron schedule. Rollback: `cron.unschedule` stops processing; the function and tables can be dropped without affecting anything else, as no client uses them until `m1-app-skeleton`.
