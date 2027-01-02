# nearby-map Specification

## Purpose
Shows the signed-in user's saved places as pins on a map around a centre point (their location or a searched city), within a radius they choose and that the app remembers.

## Requirements

### Requirement: Map opens centred on the user's location
When location permission is granted, the Map tab SHALL open centred on the user's current location, draw a circle of the current radius around it, and show a pin for each of the user's saved places inside that circle. Places outside the radius and other users' places SHALL NOT be shown.

#### Scenario: Places around me
- **WHEN** a signed-in user with places 300 m and 3 km away opens the Map tab with a 1 km radius
- **THEN** the map is centred on them with a 1 km circle and shows a pin for the 300 m place only

#### Scenario: Another user's place nearby
- **WHEN** user A has a place 100 m from user B and user B opens the Map tab
- **THEN** user A's place is not shown to user B

### Requirement: Adjustable, remembered radius
The radius SHALL default to 1 km. The user SHALL be able to choose 1, 2, 5, 10 or 25 km; choosing one SHALL redraw the circle, update the pins and fit the circle on screen. The last chosen radius SHALL be used the next time the app opens.

#### Scenario: Widen the radius
- **WHEN** the radius is 1 km and the user picks 5 km
- **THEN** the circle grows to 5 km, places within 5 km get pins, and the whole circle is visible

#### Scenario: Radius remembered
- **WHEN** the user picks 5 km, force-closes the app and opens it again
- **THEN** the map opens with a 5 km radius

#### Scenario: First launch
- **WHEN** the user opens the map for the first time
- **THEN** the radius is 1 km

### Requirement: Search a city or area
The map SHALL offer a search for a city or area by name. A found result SHALL become the new centre, keeping the current radius, and the pins SHALL update to places around it. A search with no result SHALL say nothing was found and leave the map as it was.

#### Scenario: Look around another city
- **WHEN** the user searches "Tokyo"
- **THEN** the map recentres on Tokyo with the same radius and shows the user's places within it

#### Scenario: Nothing found
- **WHEN** the user searches a name the geocoder cannot find
- **THEN** the app says no place was found and the map does not move

### Requirement: Return to my location
While centred on a searched place, the map SHALL offer a "my location" action that recentres on the user's current location with the same radius.

#### Scenario: Back home
- **WHEN** the map is centred on a searched city and the user taps "my location"
- **THEN** the map recentres on their location and shows the places around it

### Requirement: Map is current when shown
The pins SHALL be reloaded each time the Map tab comes into view and when the app returns to the foreground on it, so a reel saved since the last view shows up without restarting the app.

#### Scenario: New place appears
- **WHEN** a pasted reel is saved to a place 200 m away and the user switches back to the Map tab
- **THEN** a pin for that place is shown

#### Scenario: Return after sharing
- **WHEN** the Map was open, the user shares a reel that is saved to a place inside the radius, and then opens Reelocate again
- **THEN** a pin for that place is shown

### Requirement: Nothing in range
When no saved place is inside the radius, the map SHALL say so, naming the radius (for example "Nothing saved within 1 km"), and offer to widen it to the next preset. At 25 km there is no wider preset and the widen action SHALL NOT be shown.

#### Scenario: Widen from empty
- **WHEN** nothing is within 1 km and the user taps the widen action
- **THEN** the radius becomes 2 km and the map updates

### Requirement: Location permission denied
When location permission is denied, the map SHALL start on the city search instead of the user's location, and the "my location" action SHALL explain that location access is off.

#### Scenario: Denied at first launch
- **WHEN** the user denies location permission
- **THEN** the map shows the city search ready for input and no "around you" pins

### Requirement: Server unreachable
If the places for the current centre cannot be loaded, the map SHALL say it couldn't reach the server and keep any pins already shown.

#### Scenario: Offline
- **WHEN** the phone is offline and the user changes the radius
- **THEN** the app says it couldn't reach the server and the previous pins stay
