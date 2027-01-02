# Design

## Context

See proposal.md for motivation and `specs/` for behaviour. What exists today:

- `reel_places` rows for unsure candidates already hold up to 5 Google matches in `matches`, in the `summary()` shape from `_shared/process.ts` (`id, name, address, lat, lng, types, rating, category`). Confirming one needs no Places call.
- Users can read `reel_places` but not write it; the pipeline (service role) is the only writer. Users can already update their own `reels` and insert their own `places` under RLS.
- `reels.status` is a `text` column with a check constraint, so adding `discarded` is a constraint change.
- `submit` in `reels/index.ts` already returns `already_saved` for any existing URL, whatever its status.
- `inbox.tsx` holds Paste link and a list of all reels. `m2-map` left that list for this step to rework.

## Goals / Non-Goals

**Goals:**
- Resolving a candidate is atomic: place, link and reel status change together or not at all.
- No new dependency and no new native module, so the existing development build keeps working.

**Non-Goals:**
- Live updates while a reel is processing. Pull to refresh stays.
- Search as you type. Each search is a billable call.
- Location bias in search. The user can type the city, and the box is prefilled with it.
- Undoing a discard or retrying a failed reel from the app. Both remain one line of SQL (`docs/backend.md`).

## Decisions

1. **Confirming is one Postgres function, `confirm_place(p_reel_id uuid, p_candidate_id uuid, p_match jsonb) returns text`,** called with `supabase.rpc`. It returns the reel's new status. In one transaction it:
   1. Locks the reel `for update`, requiring `user_id = auth.uid()` and status `needs_review` or `failed`; otherwise raises.
   2. When `p_candidate_id` is given, requires an unconfirmed row with that id on that reel; otherwise raises. This is what makes a double tap harmless.
   3. Inserts the place with `on conflict (user_id, google_place_id) do nothing`, then selects its id, so stored details are never overwritten.
   4. If the reel already links to that place, deletes the candidate row (`unique (reel_id, place_id)` forbids a second link). Otherwise sets `place_id` and `confirmed` on the candidate, or inserts a confirmed row when there is no candidate, using the place name as `extracted_name`.
   5. Sets source to `manual` unless the picked id is among the candidate's stored `matches`; then the original source stays.
   6. If no unconfirmed rows remain, sets the reel to `saved` and clears `fail_reason` and `fail_detail`.

   It is `security definer` with a fixed `search_path`, executable by `authenticated` only. Alternative: an edge-function route. Rejected because supabase-js has no transactions, so a crash halfway leaves a place without a link. Alternative: write policies on `reel_places`. Rejected because they open the table to any write and still need several calls.

2. **`p_match` comes from the client and is not checked against Google.** A user can already insert any place for themselves under RLS, so this grants nothing new, and the row is visible only to them. The function rejects a match with no id, name or coordinates.

3. **Search is `POST /reels/search {query}` in the existing `reels` function.** It reuses `searchPlaces` (same field mask, 5 results) and `summary` (exported from `process.ts`), so results have the same shape as stored matches and both go through `confirm_place` unchanged. The token check in `submit` moves into a small helper that both routes use. Responses: 200 `{results}`, 400 `invalid_query`, 401 `unauthorized`, 502 `search_failed`. Alternative: a second edge function. Rejected because it is another deploy and config entry for one route.

4. **Discard is a plain update from the app:** `reels.update({ status: 'discarded' })` filtered by id and `status in ('needs_review','failed')`. RLS already limits it to the owner. `fail_reason` and unconfirmed candidates stay as a record. Confirmed links are untouched, and the place sheet's Instagram button keeps working because it does not look at reel status. A native `Alert` asks first, since there is no undo.

5. **Discard applies to the whole reel, not to one candidate.** For a list reel, the user confirms the good candidates and then discards the rest with the reel. Alternative: a dismiss action per candidate. Deferred until list reels prove annoying to clear.

6. **The review card is a React Native `Modal` in `components/ReviewCard.tsx`,** opened from `inbox.tsx` with the reel already loaded by the list query. Android's back button closes it through `onRequestClose`. The list query adds `caption` and the candidate columns, and excludes `saved` and `discarded`. Alternative: a route `review/[id]`. Rejected because it needs its own fetch and nothing links to it.
   - Each unresolved candidate is a section with its matches and a search box prefilled with extracted name and city.
   - A reel with no unresolved candidates gets one empty search box.
   - After a confirm the list reloads. The card closes when the function returns `saved`, and otherwise shows the remaining candidates.
   - Buttons are disabled while a request is running.

7. **The badge count lives in the tab layout.** `(tabs)/_layout.tsx` holds `count`, passes it to `tabBarBadge` (undefined at 0), and fetches it with a `head` count query on mount and when `AppState` becomes `active`. A small React context gives `inbox.tsx` the setter, so each list load sets the count from its own rows. Alternative: the Inbox screen sets its own tab options. Rejected because the screen may not be mounted when the app opens on the Map, and the Expo Router docs do not describe that pattern.

8. **Reason text is one function in `app/lib/reels.ts`,** shared by the list and the card.

## Risks / Trade-offs

- [Anyone who can sign up can spend Places quota through search] → The Google Cloud cap is $0, so the worst case is that search and the pipeline stop until the quota resets. Add per-user limits before any public launch.
- [`pipeline_error` can strike halfway through a list reel, so some candidates were never stored] → The user can resolve what is there, or re-queue the reel with SQL. Resolving what is there marks the reel `saved`.
- [An accidental discard is permanent in the app] → Confirmation dialog, and the row is kept, so SQL can restore it.
- [A re-queued reel gets its unsure candidates back even if the user resolved them by hand] → Existing re-run behaviour: confirmed links are kept. Re-runs are manual until the tuning step.

## Migration Plan

1. Push the migration (`discarded` status and `confirm_place`). It only adds, so the current app keeps working.
2. Deploy the `reels` function.
3. Ship the app change.

Rollback: go back to the previous app build and function. The migration can stay in place.
