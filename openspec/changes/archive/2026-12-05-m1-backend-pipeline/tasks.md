# Tasks

## 1. Project setup and cloud-IP scrape check (gate)

- [x] 1.1 Create the Supabase free-tier project, install the Supabase CLI, run `supabase init` and `supabase link` in the repo root; verify `supabase/config.toml` exists and `supabase projects list` shows the project as linked
- [x] 1.2 `git mv` `scrape.ts`, `llm.ts`, `places.ts`, `decide.ts`, `decide_test.ts` from `spike/` to `supabase/functions/_shared/`, update `spike/run.ts` imports to `../supabase/functions/_shared/`; verify `deno test supabase/functions/_shared` passes and `deno task scrape` in `spike/` still scrapes 20/20
- [x] 1.3 Deploy a throwaway function `scrape-check` that runs `scrape()` on the first 5 URLs of `spike/reels.txt` and returns the results; verify by `curl` that at least 4/5 return a caption. If fewer, STOP and raise the proxy / home-worker decision with the user (design: Risks). Delete the function afterwards (`supabase functions delete scrape-check`) and record the result in `docs/m0-findings.md` under "Still untested"
- [x] 1.4 Move secrets with `supabase secrets set` (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `GOOGLE_PLACES_API_KEY`, `THRESHOLD=0.8`); verify `supabase secrets list` shows all five names

## 2. Schema, RLS and radius query

- [x] 2.1 Write migration `supabase/migrations/<ts>_init.sql`: enable `postgis`; create `places`, `reels`, `reel_places` with the columns, `check` constraints and unique constraints from design decision 8; GiST index on `places.location`; `updated_at` trigger on `reels`. Verify `supabase db push` succeeds and the three tables appear in `supabase db dump --schema public`
- [x] 2.2 Add RLS policies (design decision 9) in the same or a follow-up migration; verify with two dashboard-created email users A and B: inserting a reel as A via `/rest/v1/reels`, then B's `GET /rest/v1/reels` and `GET /rest/v1/reel_places` return nothing of A's, and B's `PATCH`/`DELETE` on A's reel id changes 0 rows
- [x] 2.3 Add `places_within(lat, lng, radius_m)` (design decision 10); verify via SQL inserts of three places for A at ~100 m, ~600 m and ~1500 m from a point plus one for B at ~100 m: A's `rpc/places_within` with radius 1000 returns exactly the 100 m and 600 m places, nearest first, with plausible `distance_m`, and B's call returns only B's place
- [x] 2.4 Add `claim_reels(n)` (design decision 4), revoked from `anon` and `authenticated`; verify in SQL: two queued reels → `claim_reels(1)` called in two concurrent sessions returns different reels; a reel set to `processing` with `updated_at` 11 minutes ago is returned by the next `claim_reels`; calling `rpc/claim_reels` with a user token is denied
- [x] 2.5 Create `docs/backend.md` with: project setup, how to create test users and get a token (`/auth/v1/token?grant_type=password`), the RLS and `places_within` curl checks above; verify each documented command runs as written

## 3. Submit route

- [x] 3.1 Create function `supabase/functions/reels/index.ts` with `POST /reels`: JWT required, `canonicalise()`, insert as the caller, conflict → `already_saved` with `reel_id`, `status`, `place_ids` (design decision 3). Add `canonicalise` cases to a `_shared/scrape_test.ts` (reel, `/reels/`, `/p/`, username segment, query string, non-reel profile URL, YouTube URL); verify `deno test` passes
- [x] 3.2 Deploy and verify with `curl` as user A: valid reel → 201 `queued`; same reel in a variant form → `already_saved` with the same id; profile URL → 400 `invalid_url`; no token → 401; same reel as user B → 201 with a different id. Add these curls to `docs/backend.md`

## 4. Processing pipeline

- [x] 4.1 Add `reelOutcome(decisions)` to `_shared/decide.ts` (all auto → `saved`; any review → `needs_review`) with cases in `decide_test.ts` (all auto, mixed, all review); verify `deno test` passes
- [x] 4.2 Write `_shared/process.ts` implementing design decision 6 (skip scrape when `scraped_at` set, store raw data first, clear unconfirmed candidates, tag-first, LLM, per-candidate Places + decide, place upsert, confirmed/unconfirmed `reel_places` with `matches`, `reelOutcome`, errors → `pipeline_error`); verify `deno check supabase/functions/reels/index.ts` passes
- [x] 4.3 Add `POST /reels/process` (service-role key only, `claim_reels(5)`, sequential with 3 s scrape gap) and the `EdgeRuntime.waitUntil` kick after submit; deploy and verify: submitting a reel from `spike/reels.txt` that auto-saved in M0 reaches `saved` within a minute with a confirmed `reel_places` row and a place carrying name, address, location, category and rating; calling `/reels/process` with a user token returns 401/403
- [x] 4.4 Verify outcome paths end to end with `curl` + SQL, using M0 reels whose results are known: a list/multi-branch reel lands in `needs_review` with unconfirmed rows holding `matches`; the HKM taste-test reel lands in `failed / no_place_found`; a made-up reel code lands in `failed / scrape_failed`; a second reel for an already-saved Google place links to the existing place (still one `places` row); temporarily setting `GOOGLE_PLACES_API_KEY` to an invalid value gives `failed / pipeline_error` with caption still stored (restore the secret afterwards)
- [x] 4.5 Verify re-run: re-queue a `needs_review` reel with the SQL from design decision 7 after `supabase secrets set THRESHOLD=0.5`; check from function logs that no Instagram request was made, its unconfirmed rows were replaced, confirmed rows kept without duplicates; restore `THRESHOLD=0.8`. Document the re-queue SQL and the outcome checks in `docs/backend.md`

## 5. Cron sweep

- [x] 5.1 Migration: enable `pg_cron` and `pg_net`, store the project URL and service-role key in Vault, schedule a 1-minute job posting to `/reels/process`; verify by inserting a `queued` reel directly via SQL (no kick) and seeing it leave `queued` within ~1 minute, and `cron.job_run_details` shows successful runs. Document how to pause it (`cron.unschedule`) in `docs/backend.md`

## 6. Integration check

- [x] 6.1 Submit all 20 URLs from `spike/reels.txt` as user A via the submit route, wait for the queue to drain, and compare outcomes with the M0 run 2 table in `docs/m0-findings.md` (expect ~15 saved, ~5 review/failed, no reel stuck in `queued`/`processing`); grep all responses and the `reels`/`reel_places`/`places` rows for the LLM and Places keys and confirm none appear. Record the result in `docs/backend.md`

## Workflow follow-up

- Archive the change once reviewed, then start `m1-app-skeleton` specs.
