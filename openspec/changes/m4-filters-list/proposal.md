# Proposal

> Step 7 of 8. Depends on `m2-map`; independent of the M3 steps. Proposal only; specs, design and tasks to be written when this step is next.

## Why

Once there are more than a handful of pins, "what's near me" needs narrowing: by type, by whether you have been, and as a list sorted by distance (MVP spec: M4; stories E1, E2, D4, F4).

## What Changes

- Category chips across the top of the map (Food, Drinks/Café, Activities, Sights, Shopping, Other), multi-select; pins coloured by category.
- Visited / want-to-go filter, default shows both.
- Pull-up list of places in the radius, nearest first, with distance; respects the same filters.
- Place sheet gains a Visited toggle and Delete (with confirm).

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `nearby-map`: adds category and visited filters and the distance-sorted list.
- `place-detail`: adds marking a place visited and deleting it.
- `saved-places`: deleting a place and what happens to its attached reels.

## Impact

- App only, plus delete/update permissions already covered by row-level security.
- Filtering is done on the client over the places already fetched for the radius — no new queries.
