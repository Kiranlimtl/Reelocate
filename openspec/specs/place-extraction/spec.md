# place-extraction Specification

## Purpose

Turns a single Instagram reel URL into zero or more matched Google Places, each with a confidence and an auto-save or needs-review decision, or a clear failure reason when nothing can be extracted.

## Requirements

### Requirement: Reel metadata is read from the reel URL
The system SHALL obtain the caption, author account name and, when exposed, the Instagram location tag for a given reel URL. When the reel cannot be read, the result SHALL be a failure with reason `scrape_failed`.

#### Scenario: Reel is readable
- **WHEN** a public reel URL is processed
- **THEN** the result contains its caption and author, and its location tag if the reel has one that is exposed

#### Scenario: Reel cannot be read
- **WHEN** Instagram blocks the request, the reel is private or deleted, or no caption data can be parsed
- **THEN** the result is a failure with reason `scrape_failed` and no LLM or Places call is made

### Requirement: Location tag is used before the LLM
When a reel has a location tag, the system SHALL search Google Places for that tag first and SHALL NOT call the LLM if the tag resolves to a strong match. A tag-sourced candidate SHALL carry source `ig_tag` and confidence 1.0.

#### Scenario: Tag resolves
- **WHEN** a reel's location tag yields one strong Google Places match
- **THEN** that place is the result, with source `ig_tag`, and no LLM call is made

#### Scenario: Tag does not resolve
- **WHEN** a reel's location tag yields no strong match
- **THEN** the LLM is called and receives the unmatched tag text along with the other reel data

### Requirement: LLM extracts place candidates when no tag resolves
The system SHALL send the LLM the reel URL, full caption, hashtags, @mentions, account name and any unmatched location text, and SHALL receive structured output with one entry per place containing `name`, `address` (street, mall or area as written, or empty), `city`, `country`, `confidence` (0–1) and a short `reason`. Only venues the reel features SHALL be returned, each once. Candidates SHALL carry source `llm`.

#### Scenario: Caption names one place
- **WHEN** a caption names a single venue
- **THEN** one candidate is returned with a name, any address and city/country hints, and a confidence between 0 and 1

#### Scenario: List-style reel
- **WHEN** a caption names several venues (for example "Top 5 cafés")
- **THEN** each venue is returned as its own candidate and is matched and decided independently

#### Scenario: Venue mentioned only in passing
- **WHEN** a caption mentions a venue only as background (for example "the chef previously worked at X")
- **THEN** that venue is not returned as a candidate, or is returned with low confidence so it is not auto-saved

#### Scenario: No place mentioned
- **WHEN** the LLM returns no candidates
- **THEN** the result is a failure with reason `no_place_found`

#### Scenario: Malformed LLM output
- **WHEN** the LLM response is not valid structured output or a confidence is outside 0–1
- **THEN** the reel is treated as needing review rather than auto-saved

### Requirement: Candidates are matched against Google Places
The system SHALL search Google Places for each candidate using its name plus address and city/country hints, and SHALL request only the place ID, name, address, coordinates, types and rating.

#### Scenario: Candidate has matches
- **WHEN** a candidate is searched
- **THEN** the result lists the Google candidates with ID, name, address, coordinates, types and rating

#### Scenario: Address hint picks the branch
- **WHEN** a candidate for a chain has an address hint such as "925 Yishun Central 1"
- **THEN** the Places search includes that address so the branch at that address is preferred

#### Scenario: Candidate has no matches
- **WHEN** Google Places returns nothing for a candidate
- **THEN** that candidate is marked needs-review with an empty match list

### Requirement: Auto-save only when confident and unambiguous
A candidate SHALL be marked auto-save only when its confidence is at or above the threshold (default 0.8, configurable) AND Google Places returned exactly one strong match. Every other candidate SHALL be marked needs-review.

#### Scenario: Confident and unambiguous
- **WHEN** a candidate has confidence 0.9 and exactly one strong Google match
- **THEN** it is marked auto-save with that Google place

#### Scenario: Low confidence
- **WHEN** a candidate has confidence 0.6 and exactly one strong Google match
- **THEN** it is marked needs-review

#### Scenario: Ambiguous match
- **WHEN** a candidate has confidence 0.95 and several strong Google matches
- **THEN** it is marked needs-review with all matches listed

### Requirement: Category comes from Google place types
The system SHALL derive a place's category (Food, Drinks/Café, Activities, Sights, Shopping, Other) from its Google place types and SHALL NOT ask the LLM for a category. Unmapped types SHALL fall back to Other.

#### Scenario: Known type
- **WHEN** a matched place has type `restaurant`
- **THEN** its category is Food

#### Scenario: Unknown type
- **WHEN** none of a matched place's types are mapped
- **THEN** its category is Other
