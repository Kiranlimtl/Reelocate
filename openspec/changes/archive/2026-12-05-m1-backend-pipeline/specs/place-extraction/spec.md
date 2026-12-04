# Spec Delta

## ADDED Requirements

### Requirement: Queued reels are processed on the server
The system SHALL process queued reels on the server without any client staying connected. A submitted reel SHALL start processing within about one minute, and processing SHALL continue if the submitting client disconnects.

#### Scenario: Client closes after submitting
- **WHEN** a user submits a reel and immediately closes the connection
- **THEN** the reel still reaches `saved`, `needs_review` or `failed`

#### Scenario: Processing starts promptly
- **WHEN** a reel is queued
- **THEN** its status leaves `queued` within about one minute

### Requirement: Each reel is processed once at a time
The system SHALL ensure a reel is processed by at most one worker at a time. A reel left in `processing` for more than 10 minutes SHALL be returned to `queued` and processed again.

#### Scenario: Two workers pick up work together
- **WHEN** two processing runs start at the same moment with the same queued reel available
- **THEN** only one of them processes that reel

#### Scenario: Worker dies mid-reel
- **WHEN** a reel has been in `processing` for more than 10 minutes
- **THEN** it is returned to `queued` and processed again

### Requirement: Processing outcome sets the reel status
After processing, the reel's status SHALL be set from its candidates: `saved` when every candidate was auto-saved; `needs_review` when at least one candidate needs review (auto-saved ones stay saved); `failed` with reason `scrape_failed` or `no_place_found` when those occur.

#### Scenario: All candidates auto-saved
- **WHEN** a list reel yields three candidates and all three are auto-saved
- **THEN** the reel status is `saved` and three confirmed links exist

#### Scenario: Mixed outcome
- **WHEN** a list reel yields three candidates, two auto-saved and one needing review
- **THEN** the reel status is `needs_review`, the two auto-saved places are confirmed, and the third is an unconfirmed candidate

#### Scenario: Scrape fails
- **WHEN** the reel cannot be read
- **THEN** the reel status is `failed` with reason `scrape_failed`

#### Scenario: No place found
- **WHEN** the LLM returns no candidates
- **THEN** the reel status is `failed` with reason `no_place_found`

### Requirement: Malformed LLM output sends the reel to review
When the LLM reply cannot be parsed into valid candidates, the reel SHALL get status `needs_review` with reason `llm_invalid`, and no place SHALL be created from it.

#### Scenario: LLM returns garbage
- **WHEN** the LLM reply is not valid JSON or has a confidence outside 0–1
- **THEN** the reel status is `needs_review` with reason `llm_invalid`

### Requirement: Service errors fail the reel without losing data
When the LLM or Google Places cannot be reached or returns an error, the reel SHALL get status `failed` with reason `pipeline_error` and an error detail, and any scraped data already stored SHALL be kept.

#### Scenario: Places quota exhausted
- **WHEN** Google Places returns an error for a candidate
- **THEN** the reel status is `failed` with reason `pipeline_error`, and its caption, author and location tag remain stored

### Requirement: Raw scraped data is stored on the reel
After a successful scrape, the system SHALL store the reel's caption, author, location tag (if any), the scrape method used and the time it was scraped, before calling the LLM or Places.

#### Scenario: Scrape succeeds
- **WHEN** a reel is scraped successfully
- **THEN** its caption, author, location tag, scrape method and scrape time are stored on the reel

### Requirement: Candidates are stored with their evidence
Every candidate SHALL be stored on the reel with its extracted name, address hint, city, country, confidence, reason, source (`ig_tag` or `llm`) and the Google matches that were considered, so it can be reviewed without calling the LLM or Places again.

#### Scenario: Needs-review candidate stored
- **WHEN** a candidate needs review because Google returned two strong matches
- **THEN** the stored candidate holds its name, hints, confidence, reason, source and both Google matches with their ID, name, address, coordinates, types and rating

### Requirement: Reels can be re-run from stored data
A re-queued reel that has stored scraped data SHALL be processed again without contacting Instagram. Re-running SHALL replace the reel's unconfirmed candidates, SHALL keep its confirmed links, and SHALL NOT create duplicate links to the same place. A reel with no stored scrape SHALL be scraped again.

#### Scenario: Re-run after tuning
- **WHEN** a `needs_review` reel with stored caption is re-queued after the threshold is lowered
- **THEN** it is processed without an Instagram request, its old unconfirmed candidates are replaced, and its confirmed links remain

#### Scenario: Re-run of a scrape failure
- **WHEN** a reel that failed with `scrape_failed` is re-queued
- **THEN** Instagram is requested again

### Requirement: API keys stay on the server
LLM and Google Places credentials SHALL exist only in server-side configuration. No response to a client and no client-readable table SHALL contain them.

#### Scenario: Client inspects responses
- **WHEN** a client submits reels and reads its reels, candidates and places
- **THEN** no LLM or Places credential appears in any response
