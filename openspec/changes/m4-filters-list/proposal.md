# Proposal

> Step 7 of 8. Depends on `m2-map`; independent of the M3 steps.

## Why

Once there are more than a handful of pins, "what's near me" needs narrowing: by type, by whether you have been, and as a list sorted by distance (MVP spec: M4; stories E1, E2, D4, F4).

## What Changes

- Filter chips on the map: Want to go, Visited, and the six categories (Food, Drinks/Café, Activities, Sights, Shopping, Other). Several can be on at once; none on shows everything.
- Pins coloured by category, with the same colour on the chip.
- A bar at the bottom shows how many places are in range and opens a list, nearest first, with distance. It respects the same filters. Tapping a place opens it on the map.
- Place sheet gains a Visited toggle and Delete (with confirm).
- Deleting the only place of a saved reel also discards that reel, so that sharing it again, or the later bulk import, does not bring the place back.

Not in this step: undoing a delete, remembering filters between app starts, and dragging the list open with a finger (it opens with a tap).

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `nearby-map`: adds category and visited filters, category colours and the distance-sorted list.
- `place-detail`: adds marking a place visited and deleting it.
- `saved-places`: deleting a place and what happens to its reels.
- `reel-intake`: a saved reel becomes discarded when its last place is deleted.

## Impact

- One small database migration: a `delete_place` function, so that the place and its reels change together. No Edge Function changes.
- Filtering is done in the app over the places already fetched for the radius; no new queries.
- No new app dependencies and no native changes.
