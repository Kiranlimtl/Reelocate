# reel-intake Specification

## Purpose

Accepts an Instagram reel or post URL from a signed-in user, rejects anything that is not one, recognises URLs the user already submitted, and tracks each reel through its processing status.

## Requirements

### Requirement: Only Instagram reel and post URLs are accepted
The system SHALL accept a submitted URL only when it points to an Instagram reel (`/reel/`, `/reels/`) or post (`/p/`), with or without a username segment, query string or fragment. Any other input SHALL be rejected with an `invalid_url` error and nothing SHALL be stored.

#### Scenario: Reel URL
- **WHEN** a signed-in user submits `https://www.instagram.com/reel/ABC123/?igsh=xyz`
- **THEN** the submission is accepted

#### Scenario: Post URL
- **WHEN** a signed-in user submits `https://instagram.com/p/XYZ789/`
- **THEN** the submission is accepted

#### Scenario: Not an Instagram reel or post
- **WHEN** a signed-in user submits `https://www.instagram.com/someuser/` or `https://youtube.com/shorts/abc`
- **THEN** the response is an `invalid_url` error and no reel is created

### Requirement: Submitted URLs are canonicalised
The system SHALL store every accepted URL in one canonical form, `https://www.instagram.com/reel/<code>/` for reels or `https://www.instagram.com/p/<code>/` for posts, so variants of the same link are treated as one reel.

#### Scenario: Variants collapse to one form
- **WHEN** `instagram.com/reels/ABC123`, `https://www.instagram.com/someuser/reel/ABC123/?utm_source=x` and `https://www.instagram.com/reel/ABC123/` are submitted
- **THEN** each one canonicalises to `https://www.instagram.com/reel/ABC123/`

### Requirement: Submission requires a signed-in user
The system SHALL reject a submission that does not carry a valid user session with an `unauthorized` error. Each stored reel SHALL belong to the user who submitted it.

#### Scenario: No session
- **WHEN** a URL is submitted without a valid user token
- **THEN** the response is an `unauthorized` error and no reel is created

### Requirement: Duplicate submissions are recognised per user
When a user submits a URL whose canonical form they already submitted, the system SHALL NOT create a new reel or re-process it, and SHALL respond `already_saved` with the existing reel's id, its status and the ids of any places linked to it. Another user submitting the same URL SHALL get their own new reel.

#### Scenario: Same user submits twice
- **WHEN** a user submits a reel URL they already submitted, in any variant form
- **THEN** the response is `already_saved` with the existing reel id, its status and its linked place ids, and no new reel exists

#### Scenario: Different user submits the same reel
- **WHEN** user B submits a reel URL that only user A has submitted
- **THEN** a new reel is created for user B, and user B's response reveals nothing about user A's reel

#### Scenario: Discarded reel submitted again
- **WHEN** a user submits a reel URL they discarded
- **THEN** the response is `already_saved` with status `discarded`, and the reel stays discarded and is not processed

### Requirement: A new submission is queued
The system SHALL store an accepted, non-duplicate submission as a reel with status `queued` and SHALL respond with the reel id and status without waiting for extraction to finish.

#### Scenario: New reel
- **WHEN** a user submits a reel URL they have not submitted before
- **THEN** the response contains the new reel id and status `queued`, and arrives without waiting for scraping, the LLM or Places

### Requirement: Reel status lifecycle
A reel's status SHALL be one of `queued`, `processing`, `saved`, `needs_review`, `failed` or `discarded`. It SHALL move from `queued` to `processing` when work starts, then to exactly one of `saved`, `needs_review` or `failed`. From `needs_review` or `failed`, the user SHALL be able to move it to `saved` by resolving it or to `discarded`. A `failed` reel SHALL carry a `fail_reason`.

#### Scenario: Normal progression
- **WHEN** a queued reel is processed
- **THEN** its status passes through `processing` and ends at `saved`, `needs_review` or `failed`

#### Scenario: Failure carries a reason
- **WHEN** a reel ends at `failed`
- **THEN** its `fail_reason` is set, for example `scrape_failed` or `no_place_found`

#### Scenario: User resolves a reel
- **WHEN** the user picks a place for the last unresolved candidate of a `needs_review` reel
- **THEN** its status becomes `saved`

#### Scenario: User discards a reel
- **WHEN** the user discards a `failed` reel
- **THEN** its status becomes `discarded`

### Requirement: Users only see their own reels
The system SHALL let a user read only reels and reel-candidate rows they own. Direct database access with a user's session SHALL NOT return, change or delete another user's reels.

#### Scenario: Reading another user's reel
- **WHEN** user B queries reels using their own session
- **THEN** none of user A's reels are returned

#### Scenario: Changing another user's reel
- **WHEN** user B tries to update or delete one of user A's reels by id
- **THEN** no row is changed

### Requirement: Reels can be submitted by pasting a link in the app
The app SHALL offer a "Paste link" action that reads the phone's clipboard and submits its text as a reel URL for the signed-in user, then tells the user the outcome: queued, not a reel link, already saved (with status and place names), discarded earlier, nothing to paste, or server unreachable. An empty clipboard SHALL NOT contact the server.

#### Scenario: Paste a new reel
- **WHEN** a signed-in user copies a reel link they have not submitted and taps Paste link
- **THEN** the app shows "Saved, finding location…" and the reel appears in their reel list as queued or processing

#### Scenario: Paste a non-reel link
- **WHEN** the clipboard holds `https://www.instagram.com/someuser/` and the user taps Paste link
- **THEN** the app says the link isn't an Instagram reel or post, and no reel is added

#### Scenario: Paste a reel already saved
- **WHEN** the clipboard holds a reel the user already submitted, in any variant form
- **THEN** the app shows "Already saved" with that reel's status and its place names, and no reel is added

#### Scenario: Empty clipboard
- **WHEN** the clipboard is empty and the user taps Paste link
- **THEN** the app asks them to copy a reel link first and sends nothing to the server

#### Scenario: No connection
- **WHEN** the phone is offline and the user taps Paste link with a reel in the clipboard
- **THEN** the app says it couldn't reach the server and to try again

#### Scenario: Paste a discarded reel
- **WHEN** the clipboard holds a reel the user discarded
- **THEN** the app says they discarded this reel earlier, and no reel is added

### Requirement: Users can see their reels and status in the app
The app SHALL list the signed-in user's unresolved reels, newest first: those in `queued` or `processing`, shown as still finding the location, and those in `needs_review` or `failed`, shown with their reason. Reels in `saved` or `discarded` SHALL NOT be listed. Each entry SHALL show the reel's link and the names of any places already confirmed for it. The list SHALL refresh when the Inbox comes into view, when the user pulls it down and after a successful paste.

#### Scenario: Reel finishes processing
- **WHEN** a pasted reel is saved by the backend and the user pulls the list to refresh
- **THEN** the entry leaves the list and its place is on the map

#### Scenario: Reel still processing
- **WHEN** a pasted reel is still `queued` or `processing`
- **THEN** its entry says its location is being found

#### Scenario: Failed reel
- **WHEN** a reel failed with `no_place_found`
- **THEN** its entry shows "No place mentioned"

#### Scenario: Only own reels
- **WHEN** a user opens the list
- **THEN** only reels they submitted are shown
