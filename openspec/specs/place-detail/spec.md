# place-detail Specification

## Purpose
Defines what the user sees and can do for one saved place when they tap its pin: its details, opening it on Google Maps, going back to the reel that saved it, and getting directions.

## Requirements

### Requirement: Tapping a pin shows the place sheet
Tapping a pin SHALL open a sheet over the map, without leaving it, showing the place's name, category, Google star rating (for example "★ 4.5"), address and distance from the current map centre (metres under 1 km, kilometres with one decimal above). A place without a rating SHALL show no rating rather than a zero. Dismissing the sheet SHALL return to the map as it was.

#### Scenario: Place with a rating
- **WHEN** the user taps the pin of a Food place rated 4.5, 640 m from the centre
- **THEN** the sheet shows its name, "Food", "★ 4.5", its address and "640 m"

#### Scenario: Place without a rating
- **WHEN** the user taps the pin of a place with no stored rating
- **THEN** the sheet shows its details with no rating

#### Scenario: Distance in kilometres
- **WHEN** the place is 2,340 m from the centre
- **THEN** the sheet shows "2.3 km"

### Requirement: Open the place on Google Maps
The sheet SHALL have a Google Maps button that opens the place's Google Maps page, identified by its stored Google place ID, in the Google Maps app or, without it, the browser. It SHALL NOT make a Google Places API call.

#### Scenario: Open on Google Maps
- **WHEN** the user taps the Google Maps button
- **THEN** Google Maps opens on that exact place

### Requirement: Open the reel that saved the place
The sheet SHALL have an Instagram button that opens the reel that saved the place, in the Instagram app or, without it, the browser. When several of the user's reels saved the place, it SHALL open the most recently submitted one. Only reels with a confirmed link to the place count.

#### Scenario: One reel
- **WHEN** the user taps the Instagram button of a place saved by one reel
- **THEN** that reel opens

#### Scenario: Several reels
- **WHEN** a place was saved by a reel submitted on 1 December and another on 5 December
- **THEN** the Instagram button opens the 5 December reel

### Requirement: Directions
The sheet SHALL have a Directions button that opens Google Maps with the place set as the destination.

#### Scenario: Get directions
- **WHEN** the user taps Directions
- **THEN** Google Maps opens with directions to the place
