# Design

## Context

See proposal.md for motivation and `specs/` for behaviour. What exists today:

- `app/app/(tabs)/index.tsx` is the whole map: it loads places with the `places_within` function (already nearest first, with `category`, `visited` and `distance_m`), draws default pins, and shows a place sheet held in `selected`.
- Row-level security already lets a user update and delete their own places and reels. Deleting a place also removes its `reel_places` rows.
- A reel that is submitted again is never processed twice. It answers `already_saved`, or "You discarded this reel earlier" when it is `discarded`.
- On Android, a default pin keeps only the hue of its colour.

## Goals / Non-Goals

**Goals:**
- Filters, list and sheet all read from the one list of places already loaded.
- No new dependencies and no native change, so the installed development build can run it.

**Non-Goals:**
- Undoing a delete, remembering filters between app starts, clustering pins, and a draggable sheet.

## Decisions

1. **Filtering is one pure function in `app/lib/places.ts`:** `filterPlaces(places, filters)`, where `filters` is the list of chips that are on. Categories and visited are two groups: within a group any match counts, between groups both must match, and an empty group matches everything. The category names, their colours and a self-check live in the same file. The names must equal the ones in `supabase/functions/_shared/decide.ts`; an unknown or missing category counts as Other.

2. **Colours are six clearly different hues,** because Android drops saturation and brightness: Food red, Drinks/Café orange, Activities green, Sights blue, Shopping violet, Other cyan. Grey for Other would come out as red. Each chip carries a dot drawn in its pin's hue, which doubles as the legend.

3. **One horizontally scrolling row of chips under the radius row.** Want to go and Visited come first, then the categories. Two rows would cover too much of the map.

4. **The list is a panel over the lower half of the map, opened by tapping a bar that reads "12 places".** It is a plain `FlatList`. Alternative: a draggable sheet, which means either a new library or custom gesture code. Rejected until tapping proves annoying. The list and the place sheet are never open together.

5. **The open place is stored as an ID and looked up in the unfiltered places.** Marking it visited then updates the sheet, and it stays open when a filter hides its pin. Turning a filter chip on or off closes the sheet.

6. **Visited is a direct update on `places`.** The app waits for the answer and then changes its own copy, so nothing has to be rolled back when it fails.

7. **Delete is a database function, `delete_place(p_id)`.** In one transaction it discards the `saved` reels that have no other place and deletes the place. It runs with the caller's rights, so row-level security limits it to their own rows. Alternative: two calls from the app. Rejected because losing the connection between them leaves a reel "already saved" with no place.

8. **A reel left without a place becomes `discarded`, not deleted.** If it were deleted, the bulk import in step 8 would find its link in the export and bring the place back. The cost is that sharing the same reel again will not restore a place deleted by mistake; a different reel about the place will. The confirmation is the safeguard.

## Risks / Trade-offs

- [A place deleted by mistake can't be brought back with the same reel] → The confirmation names the place. Restoring discarded reels can be added later if it is missed.
- [The category names exist in both the app and the backend] → An unknown name falls back to Other, so a mismatch shows up as a wrong colour, not a missing place.
- [Six hues can be hard to tell apart for some people] → The list and the sheet always name the category.
- [With hundreds of pins after the bulk import, the map may slow down] → Measured in step 8; clustering is the fix if needed.

## Migration Plan

Apply the migration before releasing the app. It only adds a function, so the current app is unaffected. To roll back, drop the function.
