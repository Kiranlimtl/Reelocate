# Spec Delta

## ADDED Requirements

### Requirement: Deleting a place
Deleting a place SHALL remove it and its links to reels. A `saved` reel that is left with no place SHALL become `discarded` in the same step. A reel that still has another place, or that is not `saved`, SHALL keep its status. A user SHALL only be able to delete their own places. A later, different reel resolving to the same Google place SHALL create it again as a new place.

#### Scenario: Only place of a reel
- **WHEN** the user deletes the only place a saved reel has
- **THEN** the place is gone and the reel is `discarded`

#### Scenario: Reel with two places
- **WHEN** the user deletes one of two places a saved reel has
- **THEN** the reel stays `saved` with the other place

#### Scenario: Place saved by two reels
- **WHEN** the user deletes a place that is the only place of two saved reels
- **THEN** both reels are `discarded`

#### Scenario: Reel still in review
- **WHEN** the user deletes the confirmed place of a reel that still has an unresolved candidate
- **THEN** the reel stays `needs_review` with that candidate

#### Scenario: Another user's place
- **WHEN** user B tries to delete user A's place by its id
- **THEN** nothing changes

#### Scenario: Same place from a new reel
- **WHEN** a place was deleted and a reel the user never submitted before resolves to it
- **THEN** the place is saved again, not visited
