# Reelocate — MVP Product Spec

Nov 17, 2026

## Overview

Reelocate turns saved Instagram reels into pins on a map, so you can open the app and see every place you saved within 1 km of where you are.

**Problem.** Reels about food spots, cafés and activities get saved and forgotten. When you are actually nearby, you can't remember them, and Instagram's saved folder can't be searched by location.

**Solution.** Share a reel to Reelocate. The app pulls the reel's location tag and caption, works out the place (using an LLM only when needed), matches it to a real Google Place and drops a pin. A map shows every saved place within a radius you choose, filtered by category.

**Users.** One user (you) for the MVP: a personal tool, built on a stack that can grow into a public app later if it works.

**MVP scope**

- Add reels with the iOS/Android share sheet, a pasted link, or a one-time bulk import from your Instagram data export
- Automatic location extraction with a confidence check, plus a Needs Review inbox for unsure results
- Map centred on your location, default radius 1 km and adjustable, plus city search
- Category filters (Food, Drinks/Café, Activities, Sights, Shopping, Other) and visited / want-to-go
- Place detail with name, category, Google star rating, a Google Maps icon, an Instagram icon and Directions

**Not in the MVP:** TikTok and other platforms, video-frame analysis, proximity notifications, notes or photos, sharing or social features, custom tags, a public store launch.

**Success metric.** At least 80% of reels that name a place anywhere are auto-saved to the correct place, measured on the bulk import. Reels from influencers who name no place at all are excluded. It's a loose target to tune over time.

## User stories

Twenty-three stories in six epics. P0 = needed for the MVP to be usable, P1 = MVP but can ship a week later.

### Epic A — Getting reels in

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| A1 | share a reel from Instagram straight to Reelocate | Reelocate appears in the iOS and Android share sheet; sharing hands the reel URL to the app; a toast confirms "Saved, finding location…" within 1 s; I stay in Instagram or return to it | P0 |
| A2 | paste a reel link when sharing fails | A "Paste link" button reads the clipboard; only instagram.com/reel/ and /p/ URLs are accepted; other links show a clear error | P0 |
| A3 | import all my existing saved reels at once | I can upload the saved-posts JSON from Instagram's "Download your information"; every URL is queued; a progress bar shows done / total; I can close the app and processing continues on the server | P1 |
| A4 | not create duplicates when I share the same reel twice | A reel URL already saved is recognised and I see "Already saved" with a link to its place | P0 |

### Epic B — Automatic location extraction

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| B1 | have the reel's own location tag used first | If the reel has an Instagram location tag, it is matched in Google Places with no LLM call | P0 |
| B2 | have the AI work out the place when there is no tag | The LLM gets the URL, caption, hashtags, @mentions, account name and any location text; it returns place name(s), city/country hints and a confidence of 0–1 for each | P0 |
| B3 | get every place from list-style reels ("Top 5 cafés…") | Each place found becomes its own candidate and is saved or reviewed on its own | P0 |
| B4 | only have places saved automatically when the app is sure | Auto-save only when confidence ≥ 0.8 **and** Google returns one strong match; otherwise the result goes to Needs Review | P0 |
| B5 | see when extraction failed outright | Reels where scraping failed or no place was found show in Needs Review with the reason ("Couldn't read reel" / "No place mentioned") | P0 |

### Epic C — Needs Review inbox

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| C1 | see how many reels need my attention | A badge on the inbox tab shows the count each time I open the app | P0 |
| C2 | confirm or pick the right place quickly | Each item shows the caption snippet, the AI's guesses with confidence and the Google candidates; one tap confirms a candidate | P0 |
| C3 | fix a wrong guess myself | I can search Google Places by name and pick the right one | P0 |
| C4 | throw away reels with no real place | A Discard action removes the item; discarded URLs are remembered so they aren't re-imported | P1 |

### Epic D — Map and radius

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| D1 | see saved places around me on a map | The map opens centred on my location with pins for every saved place within the radius | P0 |
| D2 | change how far to look | Radius defaults to 1 km; I can change it and the pins and circle update; my last choice is remembered | P0 |
| D3 | look around another city | I can search a city or area; the map recentres there with the same radius; a button returns to my location | P0 |
| D4 | see a list of nearby places by distance | A list under or beside the map shows places in the radius, nearest first, with distance | P1 |

### Epic E — Filters

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| E1 | filter by type of place | Chips for Food, Drinks/Café, Activities, Sights, Shopping, Other; several can be on at once; the map and list update | P0 |
| E2 | hide places I've already been to | A visited / want-to-go filter; default shows both | P1 |

### Epic F — Place detail

| ID | As a user, I want to… | Acceptance criteria | Priority |
| --- | --- | --- | --- |
| F1 | see what a place is when I tap its pin | A sheet shows name, category, Google ★ rating (e.g. ★ 4.5), address and distance | P0 |
| F2 | jump to the place on Google Maps or back to the reel | Two icon buttons: a Google Maps icon opens the place's Google Maps page (built from its Google place ID, no extra API call); an Instagram icon opens the reel that saved it in the Instagram app (the most recent one if several reels saved it) | P0 |
| F3 | get directions | A Directions button opens Google Maps or Apple Maps with the place set as destination | P0 |
| F4 | mark it visited or delete it | Visited toggle and Delete (with confirm) on the sheet | P1 |

Sign-in (Apple / Google) is one-time setup, so it has no story of its own. It is P0 and comes in milestone 1.

## Extraction pipeline

The pipeline tries the cheapest source first. It uses the Instagram location tag when there is one, and only calls the LLM when the tag is missing. A pin is auto-saved only when it's both confident and unambiguous.

![Extraction pipeline](extraction-pipeline.png)

**What the LLM receives:** the reel URL, full caption, hashtags, @mentions, account name and any location text that couldn't be matched. It returns JSON: one entry per place with `name`, `city`, `country`, `confidence` (0–1) and a short `reason`.

**Category** is never guessed by the AI. It comes from the Google place type (restaurant → Food, cafe/bar → Drinks/Café, tourist_attraction/museum → Sights, and so on), with Other as the fallback.

**Re-runs:** raw scraped data is stored on the reel, so a better prompt or a lower threshold can be re-applied to the inbox without scraping again.

## Screens & UX

Five screens behind three bottom tabs (Map, Inbox, Settings). This layout is a first proposal you plan to tweak.

| Screen | What's on it | Notes |
| --- | --- | --- |
| Map (home) | Full-screen map centred on you; radius circle; pins coloured by category; filter chips across the top; search bar for a city; "my location" button; pull-up list of places sorted by distance | Radius control proposal: preset chips 1 / 2 / 5 / 10 / 25 km, plus a custom value. Default 1 km |
| Place sheet | Name, category, ★ rating, address, distance; Google Maps and Instagram icon buttons; Directions; visited toggle; delete | Bottom sheet over the map, not a new page |
| Needs Review inbox | List of unsure or failed reels with the reason; tap opens a review card: caption snippet, AI guesses + confidence, Google candidates, search box, Confirm / Discard | Badge count on the tab |
| Share confirmation | Lightweight toast or mini-sheet shown by the share extension: "Saved, finding location…" | Never blocks you; the extraction runs on the server |
| Settings | Sign in/out, bulk import (upload export JSON, see progress), default radius | Nothing else for MVP |

Empty states: no saved places nearby → "Nothing saved within 1 km" with a button to widen the radius. Location permission denied → the map starts on the city search.

## Data model

Three tables in Supabase Postgres. PostGIS answers "places within X km" in a single query.

**places**: one row per real-world place, shared by every reel that mentions it.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | owner (row-level security) |
| google_place_id | text | unique per user, used for dedupe |
| name, address | text | from Google Places |
| location | geography(Point) | GiST index; radius queries |
| category | text | Food / Drinks / Activities / Sights / Shopping / Other, mapped from Google types |
| rating | numeric | Google ★, saved once at creation |
| visited | boolean | default false |
| created_at | timestamptz | |

**reels**: one row per shared reel.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | |
| url | text | canonical reel URL, unique per user |
| caption, ig_location_tag, author | text | raw scraped data, kept for re-runs |
| status | text | queued / processing / saved / needs_review / failed / discarded |
| fail_reason | text | e.g. scrape_failed, no_place_found |
| created_at | timestamptz | |

**reel_places**: links reels to places (many-to-many) and holds the AI's candidates.

| Column | Type | Notes |
| --- | --- | --- |
| reel_id, place_id | uuid | place_id null while unconfirmed |
| extracted_name | text | what the LLM or tag said |
| confidence | numeric | 0–1 |
| source | text | ig_tag / llm / manual |
| confirmed | boolean | true = shown on map |

The radius query: `select * from places where user_id = auth.uid() and ST_DWithin(location, ST_MakePoint(lng, lat)::geography, radius_m)`.

## Tech stack & cost guardrails

One React Native codebase, one Supabase project, one free school LLM API and one paid-per-use API (Google Places) held under a hard $0–$5 monthly cap.

| Layer | Choice | Why |
| --- | --- | --- |
| App | React Native + Expo (dev build, not Expo Go) + TypeScript | One codebase for iOS and Android |
| Share sheet | `expo-share-intent` | Registers Reelocate as a share target on both platforms; needs a dev build |
| Map | `react-native-maps` | Apple Maps on iOS, Google Maps on Android; circle and marker support built in |
| Location | `expo-location` | Foreground location only; no background tracking needed |
| Auth | Supabase Auth with Apple + Google sign-in | Apple sign-in is required by App Store rules if Google sign-in is offered |
| Database | Supabase Postgres + PostGIS | Radius queries, row-level security per user |
| Backend jobs | Supabase Edge Functions + a `reels` status queue | Scrape → extract → geocode runs server-side; API keys never ship in the app |
| Scraping | Fetch the reel page / embed page and read its meta tags (caption, location, author) | No official API exists for this |
| LLM | NUS SoC LLM API (SoCLaaS), OpenAI-compatible, asked for JSON output | Free and unlimited for students; only called when the IG location tag is missing; endpoint and model live in config so they can be swapped after graduation |
| Places | Google Places API (Text Search + Place Details) | Best matching for small businesses; gives category types and ★ rating |
| Distribution | TestFlight (iOS) + internal testing / APK (Android) | Personal use: no public store review needed |

**Cost guardrails** (personal volume, a few hundred reels)

- Set a monthly budget and a hard quota limit in Google Cloud, so the API stops rather than billing.
- Ask Places only for the fields you need (name, address, location, types, rating). Each extra field can move the call into a pricier tier.
- Cache everything: one Places lookup per place, ever. The rating is stored, not re-fetched.
- Skip the LLM when the location tag resolves, which is the cheapest path.
- Approximate costs, to check before building: Google Places has a monthly free allowance that should cover personal use, and the LLM is free through the school API. One real cost: iOS TestFlight needs an Apple Developer account (US$99/year). Android sideloading is free.

## Build plan

Prove the risky part first. Milestone 1 tests whether scraping and extraction work on your real reels before any app UI exists.

1. **M0: Extraction spike (no app).** A script that takes 20 of your saved reel URLs and runs scrape → IG tag → LLM → Places. Print the results and score them by hand.
   - Exit gate: the scraper reads at least 15/20 reels and you're happy with the hit rate. If scraping fails, rethink before building anything else.
2. **M1: Backend + skeleton app.** Supabase project, schema, auth, the edge-function pipeline and status queue. Expo dev build with sign-in and a paste-link screen.
   - Stories: A2, A4, B1–B5
3. **M2: Map.** Map centred on you, 1 km radius, pins, place sheet with rating, Google Maps and Instagram icons, and Directions.
   - Stories: D1–D3, F1–F3
4. **M3: Share sheet + inbox.** Share extension on iOS and Android, Needs Review inbox with badge, confirm / search / discard.
   - Stories: A1, C1–C4
5. **M4: Filters, list, bulk import.** Category and visited filters, distance list, export-JSON import with progress.
   - Stories: E1–E2, D4, A3, F4
   - Exit gate: run your whole export through it and measure the 80% target.
6. **M5: Tune.** Adjust the confidence threshold and prompt using the misses from M4. Try video frames only if the target is missed.

## Risks, open questions, later ideas

The biggest risk is scraping: Instagram can block or change the page at any time. Everything else is ordinary app work.

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Instagram blocks server requests or changes its page markup | Extraction fails for new reels | Keep the scraper in one small function so it's quick to fix; failed reels go to the inbox with a manual fallback; rate-limit the bulk import |
| Scraping breaks Instagram's Terms of Service | Fine for personal use; a blocker for a public launch | Revisit before going public: screenshot-based input or official partner APIs |
| Captions name the place vaguely ("best ramen in Shibuya") | Wrong or missing pins | Confidence threshold + inbox; the LLM returns a city hint to bias the Places search |
| Google bills unexpectedly | Surprise charges | Hard quota and budget cap; field masks; one lookup per place |
| The share extension behaves differently on iOS and Android | Extra build time in M3 | Use `expo-share-intent`; test on real devices early |

**Open questions**

- Exact radius control: preset chips vs slider. Decide after using M2.
- Confidence threshold: decided to start at 0.8, then tune it after testing on the M0 sample.

**Later ideas (not MVP):** TikTok / YouTube Shorts / RedNote sources, video-frame analysis, "near a saved place" alerts, shared lists with friends, notes per place, opening hours.
