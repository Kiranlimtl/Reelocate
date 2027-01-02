# review-inbox Specification

## Purpose
Lets the user resolve every reel the pipeline was unsure about or failed on, by confirming a suggested place, searching for the right one, or discarding the reel.

## Requirements

### Requirement: Inbox shows why each reel needs attention
Each `needs_review` or `failed` reel in the Inbox SHALL show its reason in plain words: "Couldn't read reel" for `scrape_failed`, "No place mentioned" for `no_place_found`, "Something went wrong" for `pipeline_error`, "Couldn't work out the place" for `llm_invalid`, and "Not sure which place" when the reel has unsure candidates and no fail reason. When nothing needs attention or is being processed, the Inbox SHALL say so.

#### Scenario: Unsure match
- **WHEN** a reel is in `needs_review` because Google returned two strong matches
- **THEN** the Inbox lists it with "Not sure which place"

#### Scenario: Failed reel
- **WHEN** a reel failed with `scrape_failed`
- **THEN** the Inbox lists it with "Couldn't read reel"

#### Scenario: Nothing to do
- **WHEN** all of the user's reels are saved or discarded
- **THEN** the Inbox shows an empty message instead of a list

### Requirement: Badge counts reels needing attention
The Inbox tab SHALL show a badge with the number of the user's reels in `needs_review` or `failed`, and no badge when there are none. Reels still being processed SHALL NOT be counted. The count SHALL refresh when the app opens or returns to the foreground, and whenever the Inbox list reloads.

#### Scenario: Open the app
- **WHEN** a user with 2 `needs_review`, 3 `failed` and 1 `queued` reel opens the app on the Map tab
- **THEN** the Inbox tab shows a badge of 5

#### Scenario: Last item resolved
- **WHEN** the user resolves the only reel needing attention
- **THEN** the badge disappears

#### Scenario: Count cannot be loaded
- **WHEN** the phone is offline when the app returns to the foreground
- **THEN** the badge keeps its previous value

### Requirement: Review card shows the evidence
Tapping a reel that needs attention SHALL open a review card with its reason, a caption snippet when a caption is stored, and an action that opens the reel in Instagram. For each unresolved candidate it SHALL show the extracted name, the confidence as a percentage, and the stored Google matches with name, address and rating. Opening a card SHALL NOT make a Google Places call. Tapping a reel still being processed SHALL NOT open a card.

#### Scenario: Unsure candidate
- **WHEN** the user opens a reel with one candidate at confidence 0.6 and three stored matches
- **THEN** the card shows the caption snippet, the extracted name, "60%" and the three matches

#### Scenario: List-style reel
- **WHEN** the user opens a reel with two unresolved candidates and one place already saved
- **THEN** the card shows the two unresolved candidates, each with its own matches

#### Scenario: Reel that could not be read
- **WHEN** the user opens a reel that failed with `scrape_failed`
- **THEN** the card shows the reason, a way to open the reel in Instagram and the place search, with no caption

### Requirement: Confirm a match with one tap
Tapping a stored match SHALL save that place for the user and resolve its candidate, with no further confirmation step. Resolving the last unresolved candidate SHALL set the reel to `saved`, clear its fail reason and remove it from the Inbox. While other candidates remain unresolved, the reel SHALL stay in the Inbox with only those.

#### Scenario: Single candidate
- **WHEN** the user taps a match on a reel with one unresolved candidate
- **THEN** the reel becomes `saved`, leaves the Inbox, and the place has a pin on the map

#### Scenario: One of two candidates
- **WHEN** the user taps a match for one of two unresolved candidates
- **THEN** that place is saved and the card shows only the other candidate

#### Scenario: Place already linked to the reel
- **WHEN** the user picks a place this reel is already linked to
- **THEN** the candidate is resolved and the reel has one link to that place

#### Scenario: Double tap
- **WHEN** the same confirmation is sent twice
- **THEN** one place and one link exist

#### Scenario: Confirmation fails
- **WHEN** the server cannot be reached
- **THEN** the app says so, and the candidate stays unresolved and can be tried again

### Requirement: Search for the right place
The review card SHALL let the user search Google Places by text for any unresolved candidate, and for a reel that has none. A search SHALL run only when the user submits it, not while typing, and SHALL show up to 5 results with name, address and rating. Picking a result SHALL resolve the candidate, or the reel when it has no unresolved candidates, as confirming a match does, and the link SHALL be recorded with source `manual`.

#### Scenario: Fix a wrong guess
- **WHEN** the user searches "Outback Haus Singapore" for a candidate and picks a result
- **THEN** that place is saved, linked with source `manual`, and the candidate is resolved

#### Scenario: Failed reel resolved by hand
- **WHEN** the user searches on a reel that failed with `scrape_failed` and picks a result
- **THEN** the place is saved and linked, and the reel becomes `saved` with no fail reason

#### Scenario: No results
- **WHEN** a search finds nothing
- **THEN** the card says no place was found and the user can search again

#### Scenario: Search service error
- **WHEN** Google Places returns an error, for example because the quota is used up
- **THEN** the card says the search failed and the reel is unchanged

### Requirement: Place search is server-side and signed-in only
Place search SHALL run on the server, so no Google Places credential reaches the client. It SHALL reject a caller without a valid session with `unauthorized`, and a query that is empty or longer than 200 characters with `invalid_query`, in both cases without calling Google Places.

#### Scenario: No session
- **WHEN** a search is requested without a valid user token
- **THEN** the response is an `unauthorized` error and Google Places is not called

#### Scenario: Empty query
- **WHEN** a signed-in user searches only spaces
- **THEN** the response is an `invalid_query` error and Google Places is not called

### Requirement: Discard a reel
The review card SHALL offer Discard, which asks for confirmation, sets the reel to `discarded` and removes it from the Inbox. Places the reel already saved SHALL stay on the map.

#### Scenario: Discard
- **WHEN** the user confirms Discard on a reel with no place
- **THEN** the reel leaves the Inbox, the badge drops by one, and no place is created

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** the reel is unchanged

#### Scenario: Partly saved reel
- **WHEN** the user discards a reel with one saved place and one unresolved candidate
- **THEN** the reel leaves the Inbox and the saved place keeps its pin and its link to the reel

### Requirement: Users only resolve their own reels
Confirming a place or discarding SHALL only affect reels owned by the signed-in user that are in `needs_review` or `failed`. Any other attempt SHALL change nothing.

#### Scenario: Another user's reel
- **WHEN** user B tries to confirm a place for, or discard, user A's reel by id
- **THEN** no reel, candidate or place is changed or created

#### Scenario: Reel being processed
- **WHEN** a confirmation is sent for a reel in `processing`
- **THEN** it is rejected and nothing changes
