# Spec Delta

## MODIFIED Requirements

### Requirement: Reel status lifecycle
A reel's status SHALL be one of `queued`, `processing`, `saved`, `needs_review`, `failed` or `discarded`. It SHALL move from `queued` to `processing` when work starts, then to exactly one of `saved`, `needs_review` or `failed`. From `needs_review` or `failed`, the user SHALL be able to move it to `saved` by resolving it or to `discarded`. A `saved` reel SHALL become `discarded` when the user deletes its last place. A `failed` reel SHALL carry a `fail_reason`.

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

#### Scenario: Last place deleted
- **WHEN** the user deletes the only place of a `saved` reel and later shares that reel again
- **THEN** its status is `discarded`, the app says they discarded this reel earlier, and the place does not come back
