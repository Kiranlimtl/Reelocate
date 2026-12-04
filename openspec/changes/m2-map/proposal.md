# Proposal

> Step 4 of 8. Depends on `m1-app-skeleton`. Proposal only; specs, design and tasks to be written when this step is next.

## Why

The map is the product: open the app and see what you saved within 1 km. After this step the app is useful for auto-saved reels (MVP spec: M2; stories D1–D3, F1–F3).

## What Changes

- Map tab: full-screen map centred on the user's location, radius circle, a pin for every saved place within the radius.
- Radius control, default 1 km, last choice remembered. Start with preset chips (1 / 2 / 5 / 10 / 25 km); the chips-vs-slider question is settled by using it.
- City/area search that recentres the map with the same radius, and a "my location" button to return.
- Place sheet (bottom sheet over the map): name, category, ★ rating, address, distance; two icon buttons: Google Maps (opens the place's Google Maps page, URL built from the stored Google place ID, no Places call) and Instagram (opens the most recent reel that saved the place); Directions button that opens Google Maps or Apple Maps.
- Empty states: nothing within radius → message with a "widen radius" button; location permission denied → start on city search.
- Remove the temporary reel list from `m1-app-skeleton` if the map makes it redundant.

Not in this step: category filters, visited filter, distance list, visited toggle, delete (all in `m4-filters-list`).

## Capabilities

### New Capabilities
- `nearby-map`: showing saved places around a centre point within an adjustable radius, including recentring on a searched city.
- `place-detail`: what is shown and can be done for one saved place (details, open in Google Maps, open the reel, directions).

### Modified Capabilities

None.

## Impact

- App only; uses the radius query from `m1-backend-pipeline`.
- Dependencies: `react-native-maps`, `expo-location`. City search needs a geocoding call — use the platform geocoder in `expo-location` first; only reach for a Google API if it is not good enough.
- Android needs a Google Maps SDK key in the build config.
