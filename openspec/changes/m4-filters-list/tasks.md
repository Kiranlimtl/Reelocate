# Tasks

## 1. Database

- [ ] 1.1 Add a migration with `delete_place` (design decisions 7 and 8) and a self-check `supabase/tests/delete_place.sql` in the style of `confirm_place.sql`. Verify on a local database that it covers every scenario under "Deleting a place" and passes
- [ ] 1.2 Apply the migration to the hosted project after the user agrees. Verify that the self-check passes there (it rolls back), and describe `delete_place` in `docs/backend.md`

## 2. Filters

- [ ] 2.1 Add `app/lib/places.ts` with the categories, colours, `filterPlaces` and a self-check. Verify with `node --experimental-strip-types lib/places.ts`: each group alone, both groups together, no filters, and a missing or unknown category
- [ ] 2.2 Add the chip row, coloured pins and the "nothing matches" banner to the map. Verify on the emulator with an account holding places of several categories: two categories, Want to go, Food with Visited, last chip off, clearing the filters, radius change with a filter on, and filtering offline. Pins match their chips

## 3. List

- [ ] 3.1 Add the count bar and the list. Verify on the emulator: order, count with and without filters, opening a place from the list, the back button, and an empty radius

## 4. Visited and delete

- [ ] 4.1 Add the Visited toggle to the sheet. Verify on the emulator: on and off, still set after a restart, the sheet staying open while Want to go is on, and offline
- [ ] 4.2 Add Delete with its confirmation. Verify on the emulator: cancel, delete, gone after a restart, offline, and sharing the reel again says it was discarded

## 5. Release check and docs

- [ ] 5.1 Run `npx tsc --noEmit` and the self-checks. Build a `preview` APK and repeat one filter, the list, Visited and Delete on the emulator without a dev server. Record the results in `docs/app.md`
