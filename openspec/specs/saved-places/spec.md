# saved-places Specification

## Purpose

Stores each user's real-world places once per Google place, keeps them private to that user, and answers "which of my places are within X metres of this point".

## Requirements

### Requirement: One place per Google place per user
The system SHALL store at most one place per user for a given Google place ID. When a reel resolves to a Google place the user already has, the reel SHALL be linked to the existing place instead of creating a new one.

#### Scenario: Second reel about the same place
- **WHEN** a user's second reel auto-saves to a Google place their first reel already saved
- **THEN** the user still has one place for it, linked to both reels

#### Scenario: Two users save the same place
- **WHEN** user A and user B each save the same Google place
- **THEN** each user has their own place row for it

### Requirement: Place details are stored once
A place SHALL store the Google place ID, name, address, coordinates, category and Google star rating as returned when it was first created. Later reels resolving to the same place SHALL NOT overwrite those values. A new place SHALL start with `visited` false.

#### Scenario: Rating kept from creation
- **WHEN** a place is created with rating 4.5 and a later reel resolves to the same Google place reporting 4.6
- **THEN** the stored rating stays 4.5

#### Scenario: Place without a rating
- **WHEN** Google returns no rating for a place
- **THEN** the place is stored with an empty rating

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

### Requirement: Users only see their own places
The system SHALL let a user read, update and delete only places they own. Direct database access with a user's session SHALL NOT return or change another user's places.

#### Scenario: Reading another user's places
- **WHEN** user B queries places using their own session
- **THEN** none of user A's places are returned

### Requirement: Places within a radius
The system SHALL return the signed-in user's places whose location lies within a given radius in metres of a given latitude and longitude, each with its distance in metres, nearest first. Only the caller's own places SHALL be returned.

#### Scenario: Place inside the radius
- **WHEN** a user has a place 600 m from a point and asks for places within 1000 m of that point
- **THEN** the place is returned with a distance of about 600

#### Scenario: Place outside the radius
- **WHEN** a user has a place 1500 m from a point and asks for places within 1000 m
- **THEN** the place is not returned

#### Scenario: Ordering
- **WHEN** several places are inside the radius
- **THEN** they are returned nearest first

#### Scenario: Other users' places nearby
- **WHEN** user A has a place 100 m from the point and user B asks for places within 1000 m
- **THEN** user A's place is not in user B's results
