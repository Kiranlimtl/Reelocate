# Tasks

## 1. Backend

- [ ] 1.1 Add a migration that allows `discarded` in `reels.status` and creates `confirm_place` (design decision 1; execute revoked from `public` and `anon`, granted to `authenticated`). Add `supabase/tests/confirm_place.sql`, a script that runs in a transaction, uses plain `assert` and rolls back. Verify that it passes, covering: a stored match resolves the candidate and sets `saved`; one of two candidates leaves `needs_review`; no candidate on a `failed` reel inserts a `manual` link and clears the reason; a place already linked leaves one link; an existing place keeps its rating; a repeated call, a `processing` reel, a match with no id and another user's reel each raise and change nothing
- [ ] 1.2 Push the migration to the hosted project. Verify with `curl` as test-a and test-b: B confirming or discarding A's reel changes nothing, an anonymous `confirm_place` call is refused, and A can set its own `failed` reel to `discarded`
- [ ] 1.3 Add `POST /reels/search` with the shared token check, and export `summary` (design decision 3). Verify that `deno check` and the existing `deno test` pass, then deploy and verify with `curl`: a real query returns up to 5 results with `category`, no token gives 401, blank and 201-character queries give 400, and submit still answers as documented in `docs/backend.md`
- [ ] 1.4 Verify with `curl` that re-submitting a discarded URL returns `already_saved` with status `discarded` and leaves the reel unprocessed. Document search, confirm, discard and the SQL to restore a discarded reel in `docs/backend.md`

## 2. Inbox list and badge

- [ ] 2.1 Add `app/lib/reels.ts` with the reason text and an assert self-check covering all four fail reasons and the unsure case. Verify that the self-check passes (`npx tsx app/lib/reels.ts`)
- [ ] 2.2 Rework the Inbox list: unresolved reels only, "Finding location…" while queued or processing, reason text otherwise, confirmed place names, and an empty message. Handle `discarded` in the Paste link message. Verify on the phone as test-b that only the 2 `needs_review` and 3 `failed` reels show, and that pasting a new reel shows it as finding its location
- [ ] 2.3 Add the tab badge (design decision 7). Verify on the phone: opening the app on the Map as test-b shows 5, a new account shows no badge, and returning to the app in airplane mode keeps the number

## 3. Review card

- [ ] 3.1 Add `components/ReviewCard.tsx` with reason, caption snippet, Open in Instagram, and unresolved candidates with confidence and matches; one tap confirms. Verify on the phone: confirming a match for one `needs_review` reel removes it, drops the badge and puts a pin on the map; the back button closes the card; airplane mode shows an error and keeps the candidate
- [ ] 3.2 Add search to each candidate and to reels with none, prefilled where there is a name. Verify on the phone: resolving the `scrape_failed` reel by search saves it with source `manual`, gibberish says no place was found, and nothing is requested while typing
- [ ] 3.3 Add Discard with a confirmation dialog. Verify on the phone: Cancel changes nothing, confirming removes the reel and drops the badge, and pasting that reel again says it was discarded earlier
- [ ] 3.4 Verify a list-style reel with two unresolved candidates and one saved place (seed one if needed): confirming one leaves the other on the card, and discarding then keeps both saved places on the map

## 4. Release check and docs

- [ ] 4.1 Run `npx tsc --noEmit` and `npx expo lint` in `app/`. Build a `preview` APK, install it, and without the dev server confirm one reel, resolve one by search and discard one. Update `docs/app.md` with the Inbox behaviour and the result
