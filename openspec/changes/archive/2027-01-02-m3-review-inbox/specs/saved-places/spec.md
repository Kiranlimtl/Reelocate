# Spec Delta

## MODIFIED Requirements

### Requirement: Only confirmed links put a place on the map
A reel-to-place link SHALL be marked confirmed when the candidate was auto-saved or when the user picked the place while reviewing the reel. Candidates that need review SHALL be stored unconfirmed with no place, and SHALL NOT create a place until the user picks one.

#### Scenario: Auto-saved candidate
- **WHEN** a candidate is auto-saved
- **THEN** a confirmed link from the reel to the place exists

#### Scenario: Needs-review candidate
- **WHEN** a candidate needs review
- **THEN** an unconfirmed candidate row exists for the reel with no place, and no place is created for it

#### Scenario: User picks the place
- **WHEN** the user picks a Google place for a candidate that needs review
- **THEN** the place exists for that user and a confirmed link from the reel to it exists
