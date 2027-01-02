# Spec Delta

## ADDED Requirements

### Requirement: Filter by category and visited
The map SHALL offer filter chips for Want to go, Visited, Food, Drinks/Café, Activities, Sights, Shopping and Other, several of which can be on at once. With no category chip on, places of every category SHALL match; otherwise only places of a chosen category. With neither or both of Want to go and Visited on, both SHALL match; otherwise only the chosen one. A place without a category SHALL count as Other. Changing a filter SHALL update the pins and the list without contacting the server. Filters SHALL stay on when the radius or the centre changes.

#### Scenario: Two categories
- **WHEN** the user turns on Food and Sights
- **THEN** only Food and Sights places are shown

#### Scenario: Hide places I have been to
- **WHEN** the user turns on Want to go
- **THEN** visited places are not shown

#### Scenario: Category and visited together
- **WHEN** Food and Visited are on
- **THEN** only Food places marked visited are shown

#### Scenario: Turn the last chip off
- **WHEN** Food is the only chip on and the user taps it again
- **THEN** every place in the radius is shown

#### Scenario: Offline
- **WHEN** the phone is offline and the user turns on Food
- **THEN** the places already loaded are filtered, with no error

### Requirement: Filters hide everything
When places are inside the radius but none match the filters, the map SHALL say that nothing matches the filters within the radius and offer to clear them.

#### Scenario: Clear the filters
- **WHEN** the radius holds only Food places, Shopping is on, and the user taps the clear action
- **THEN** all filters are off and the Food places are shown

### Requirement: Pins coloured by category
Each category SHALL have its own pin colour, shown on its filter chip as well. A place without a category SHALL use the colour of Other.

#### Scenario: Food and Sights
- **WHEN** a Food place and a Sights place are in the radius
- **THEN** their pins have different colours, matching their chips

### Requirement: List of places by distance
The map SHALL show how many places are in the radius and match the filters, and SHALL open a list of exactly those places, nearest first, each with its name, category, rating if any, distance from the map centre, and whether it is visited. Tapping one SHALL close the list, bring its pin into view and open its place sheet. The Android back button SHALL close an open list instead of leaving the app.

#### Scenario: Nearest first
- **WHEN** places 800 m, 200 m and 500 m away are in the radius and the user opens the list
- **THEN** they are listed in the order 200 m, 500 m, 800 m

#### Scenario: List follows the filters
- **WHEN** the list is opened while Food is on
- **THEN** it holds only Food places, and the count matches

#### Scenario: Open a place from the list
- **WHEN** the user taps a place in the list
- **THEN** the list closes, its pin is in view and its place sheet is open

#### Scenario: Back button
- **WHEN** the list is open and the user presses back
- **THEN** the list closes and the map stays open

## MODIFIED Requirements

### Requirement: Map opens centred on the user's location
When location permission is granted, the Map tab SHALL open centred on the user's current location, draw a circle of the current radius around it, and show a pin for each of the user's saved places inside that circle that matches the filters that are on. No filter SHALL be on when the app starts. Places outside the radius and other users' places SHALL NOT be shown.

#### Scenario: Places around me
- **WHEN** a signed-in user with places 300 m and 3 km away opens the Map tab with a 1 km radius
- **THEN** the map is centred on them with a 1 km circle and shows a pin for the 300 m place only

#### Scenario: Another user's place nearby
- **WHEN** user A has a place 100 m from user B and user B opens the Map tab
- **THEN** user A's place is not shown to user B

### Requirement: Nothing in range
When no saved place is inside the radius, whatever filters are on, the map SHALL say so, naming the radius (for example "Nothing saved within 1 km"), and offer to widen it to the next preset. At 25 km there is no wider preset and the widen action SHALL NOT be shown.

#### Scenario: Widen from empty
- **WHEN** nothing is within 1 km and the user taps the widen action
- **THEN** the radius becomes 2 km and the map updates
