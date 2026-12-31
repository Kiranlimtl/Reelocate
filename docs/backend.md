# Backend (Supabase)

Project `Reelocate`, ref `rpzmkdbrlitczhkyhunz`, region `ap-northeast-1` (Tokyo). The Supabase CLI is not installed globally; run it through `npx`.

## Setup

```sh
npx supabase login
npx supabase link --project-ref rpzmkdbrlitczhkyhunz
npx supabase secrets set --env-file spike/.env   # LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, GOOGLE_PLACES_API_KEY, THRESHOLD
npx supabase db push --remote                    # without --remote the CLI targets a local Docker stack
```

Schema, RLS, `places_within` and `claim_reels` live in `supabase/migrations/`.

## Shell variables

```sh
export SB=https://rpzmkdbrlitczhkyhunz.supabase.co
export ANON=...      # Dashboard → Project Settings → API keys: anon (legacy) key
export SERVICE=...   # service_role (legacy) key. Never ship it in the app.
```

## Test users and tokens

Two test users exist: `test-a@reelocate.test` and `test-b@reelocate.test`. To create one:

```sh
curl -s "$SB/auth/v1/admin/users" -H "apikey: $SERVICE" -H "Authorization: Bearer $SERVICE" \
  -H "Content-Type: application/json" \
  -d '{"email":"test-a@reelocate.test","password":"<password>","email_confirm":true}'
```

Get a user token:

```sh
export TA=$(curl -s "$SB/auth/v1/token?grant_type=password" -H "apikey: $ANON" \
  -H "Content-Type: application/json" \
  -d '{"email":"test-a@reelocate.test","password":"<password>"}' | sed -E 's/.*"access_token":"([^"]+)".*/\1/')
# same for TB with test-b
```

## RLS checks

```sh
# A creates a reel (user_id defaults to the caller)
curl -s "$SB/rest/v1/reels" -H "apikey: $ANON" -H "Authorization: Bearer $TA" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" \
  -d '{"url":"https://www.instagram.com/reel/TESTA1/"}'

# B sees none of A's reels or candidates: both return []
curl -s "$SB/rest/v1/reels?select=id"       -H "apikey: $ANON" -H "Authorization: Bearer $TB"
curl -s "$SB/rest/v1/reel_places?select=id" -H "apikey: $ANON" -H "Authorization: Bearer $TB"

# B cannot change or delete A's reel: both return []
curl -s -X PATCH  "$SB/rest/v1/reels?id=eq.<A reel id>" -H "apikey: $ANON" -H "Authorization: Bearer $TB" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" -d '{"status":"saved"}'
curl -s -X DELETE "$SB/rest/v1/reels?id=eq.<A reel id>" -H "apikey: $ANON" -H "Authorization: Bearer $TB" \
  -H "Prefer: return=representation"

# Users cannot claim queue work: 403 "permission denied for function claim_reels"
curl -s "$SB/rest/v1/rpc/claim_reels" -H "apikey: $ANON" -H "Authorization: Bearer $TA" \
  -H "Content-Type: application/json" -d '{"n":1}'
```

## Places within a radius

```sh
# A place for A, ~600 m north of the query point
curl -s "$SB/rest/v1/places" -H "apikey: $ANON" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" \
  -d '{"google_place_id":"t600","name":"test 600m","location":"SRID=4326;POINT(103.8198 1.357490)"}'

# Returns the caller's places within radius_m, nearest first, with distance_m, latitude, longitude
curl -s "$SB/rest/v1/rpc/places_within" -H "apikey: $ANON" -H "Authorization: Bearer $TA" \
  -H "Content-Type: application/json" -d '{"lat":1.3521,"lng":103.8198,"radius_m":1000}'
```

Verified 2026-12-04: A's query with radius 1000 returned places at ~100 m and ~600 m (not ~1500 m), nearest first. B saw only its own places. Two concurrent `claim_reels(1)` calls returned different reels. A reel stuck in `processing` for 11 minutes was reclaimed.

## Submit a reel (`reels` function)

Deploy with `npx supabase functions deploy reels`. `verify_jwt = false` is set in `config.toml` because the function checks the token itself, so it can answer `{"error":"unauthorized"}`.

```sh
F=$SB/functions/v1/reels
# 201 {"reel_id":…,"status":"queued"}
curl -s "$F" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" -d '{"url":"https://www.instagram.com/reel/DfzWNtDJ0xz/"}'
# same reel, variant form → 200 {"error":"already_saved","reel_id":<same id>,"status":…,"place_ids":[…]}
curl -s "$F" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" -d '{"url":"instagram.com/someuser/reels/DfzWNtDJ0xz?igsh=1"}'
# profile URL → 400 {"error":"invalid_url"}
curl -s "$F" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" -d '{"url":"https://www.instagram.com/someuser/"}'
# no token → 401 {"error":"unauthorized"}
curl -s "$F" -H "Content-Type: application/json" -d '{"url":"https://www.instagram.com/reel/DfzWNtDJ0xz/"}'
# same reel as B → 201 with a different reel_id
curl -s "$F" -H "Authorization: Bearer $TB" -H "Content-Type: application/json" -d '{"url":"https://www.instagram.com/reel/DfzWNtDJ0xz/"}'
```

Verified 2026-12-04: all five behave as above.

## Processing (`/reels/process`)

A successful submit starts a batch in the background (`EdgeRuntime.waitUntil`). The cron sweep (and you, by hand) can also call:

```sh
# 200 {"processed":<n>}: claims up to 5 queued reels and processes them
curl -s -X POST "$SB/functions/v1/reels/process" -H "Authorization: Bearer $SERVICE"
```

Auth works by permission, not by comparing strings: the route calls `claim_reels` with the caller's key, and only a service-level key may run it. User tokens, the anon key and a missing key get 401. Use the **legacy `service_role` JWT**: the edge gateway rejects `sb_secret_…` keys in `Authorization` with "Invalid API key".

Re-run a reel (uses the stored caption, so it makes no Instagram request):

```sql
update public.reels set status = 'queued', fail_reason = null, fail_detail = null where id = '<reel id>';
```

Inspect a reel:

```sql
select r.status, r.fail_reason, r.fail_detail, rp.extracted_name, rp.confirmed, rp.confidence, p.name, p.address,
       extensions.st_astext(p.location::extensions.geometry), p.category, p.rating
from public.reels r
left join public.reel_places rp on rp.reel_id = r.id
left join public.places p on p.id = rp.place_id
where r.id = '<reel id>';
```

Outcome paths verified 2026-12-05 (user A):

| Reel | Outcome |
| --- | --- |
| `DfzF34Zvuq-` (Outback Haus), `Dft4t3sSEZj` (Patisserie by Chloe) | `needs_review`, one unconfirmed row each, no place, 5 Google matches stored in `matches` |
| `Dfeo-K1G4DS` (HKM taste test) | `failed / no_place_found` |
| `ZZZZnotreal00` (made up) | `failed / scrape_failed` |
| `DdeEChypoem` | `failed / scrape_failed`, also from a home IP now: the reel's caption is gone. It scraped fine in M0 |
| `/p/DfyxF55yJtH/` after `/reel/DfyxF55yJtH/` | both reels link to the same `places` row (Makkee Dessert) |
| `DfZMvdOvrzL` with `GOOGLE_PLACES_API_KEY` set to an invalid value | `failed / pipeline_error`, Google's error in `fail_detail`, caption, author and `scraped_at` kept |

Re-run (threshold 0.5, then restored to 0.8): `scraped_at` was unchanged on all three reels, so there was no Instagram request. Unconfirmed rows came back with new ids, and the saved reel's confirmed link kept its id with no duplicate. The review reels stayed in review because Google had no strong name match, and the threshold only gates confidence.

Verified 2026-12-05: a fresh submit of `DfzF0h6B0Rv` went from `queued` to `saved` in ~10 s with no manual trigger, linked to "Palapa Indonesian Fast Food" (Food, ★4.7). A re-queued reel (`DfyxF55yJtH`) was processed from its stored caption and saved as "Makkee Dessert".

## Cron sweep

`supabase/migrations/20261205090000_cron_sweep.sql` schedules `process-reels` every minute. It calls `/reels/process` with the project URL and service key read from Vault. Create the two Vault secrets once, in the dashboard SQL editor, **before** pushing the migration. The key stays out of git.

```sql
select vault.create_secret('https://rpzmkdbrlitczhkyhunz.supabase.co', 'project_url');
select vault.create_secret('<legacy service_role JWT>', 'service_role_key');  -- Project Settings → API keys → Legacy
```

Then `npx supabase db push --remote`.

```sql
-- recent runs (status 'succeeded' means the HTTP call was queued; responses are in net._http_response)
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
select status_code, content from net._http_response order by created desc limit 5;
-- pause / resume
select cron.unschedule('process-reels');
-- to resume: re-run the cron.schedule(...) statement from the migration
```

Verified 2026-12-05: a reel inserted straight into `reels` (no submit, so no kick) went `queued` → `processing` → `saved` within ~56 s. `cron.job_run_details` showed `succeeded`, and `net._http_response` showed `200 {"processed":1}`.

## End-to-end run (2026-12-05)

All 20 URLs from `spike/reels.txt` were submitted as user B through `POST /reels`. The queue was empty about 10 s after the last submit. Nothing was left in `queued` or `processing`.

| | Server (M1) | M0 run 2 |
| --- | --- | --- |
| Saved | 15 reels (16 places) | 15 auto-saves |
| Needs review | 2 (Outback Haus, Patisserie by Chloe) | 5 candidates |
| No place found | 2 | 2 |
| Scrape failed | 1 (`DdeEChypoem`: the caption is gone from Instagram, also from a home IP) | 0 |

Differences from M0, all improvements: Super Gepuk now auto-saves to the Yishun branch (M0's one miss), and Misho no longer produces the passing-mention "Koji" candidate.

Key check: the values of `LLM_API_KEY` and `GOOGLE_PLACES_API_KEY` appear in no submit response, in nothing user B can read, and in no row of `reels`, `places` or `reel_places` (all 76 rows, both users, read with the service key).

## Review inbox (`m3-review-inbox`)

Deploy the migration first, then the function:

```sh
npx supabase db push --remote
npx supabase functions deploy reels
npx supabase db query --remote -f supabase/tests/confirm_place.sql   # self-check, rolls everything back
```

```sh
# Search Google Places: 200 {"results":[…]} (up to 5, same shape as reel_places.matches)
# 401 unauthorized, 400 invalid_query (blank or over 200 characters), 502 search_failed
curl -s "$F/search" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" -d '{"query":"Outback Haus, Singapore"}'

# Confirm a place → the reel's new status. p_candidate_id is null for a reel with no candidates.
# Refusals are HTTP 400 with code P0001: invalid_match, reel_not_reviewable, candidate_not_found.
curl -s "$SB/rest/v1/rpc/confirm_place" -H "apikey: $ANON" -H "Authorization: Bearer $TA" -H "Content-Type: application/json" \
  -d '{"p_reel_id":"<reel id>","p_candidate_id":"<reel_places id>","p_match":<one search result or stored match>}'

# Discard
curl -s -X PATCH "$SB/rest/v1/reels?id=eq.<reel id>&status=in.(needs_review,failed)" -H "apikey: $ANON" -H "Authorization: Bearer $TA" \
  -H "Content-Type: application/json" -d '{"status":"discarded"}'
```

Bring back a discarded reel (it is processed again from its stored caption):

```sql
update public.reels set status = 'queued', fail_reason = null, fail_detail = null where id = '<reel id>';
```

Deployed and verified 2026-12-31 on the hosted project: `confirm_place.sql` passes, and with two temporary users (deleted afterwards) search, its 401 and 400 answers, confirm, discard and re-submitting a discarded URL behave as above. User B and an anonymous caller could not confirm or discard A's reel. `DfzWNtDJ0xz` now lands in `needs_review` instead of auto-saving: Google returns three Bao Er Cafe branches and the caption does not say which.

## Clean up test data

```sh
npx supabase db query --remote "delete from public.reels; delete from public.places;"
```
