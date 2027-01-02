# Spec Delta

## MODIFIED Requirements

### Requirement: Map is current when shown
The pins SHALL be reloaded each time the Map tab comes into view and when the app returns to the foreground on it, so a reel saved since the last view shows up without restarting the app.

#### Scenario: New place appears
- **WHEN** a pasted reel is saved to a place 200 m away and the user switches back to the Map tab
- **THEN** a pin for that place is shown

#### Scenario: Return after sharing
- **WHEN** the Map was open, the user shares a reel that is saved to a place inside the radius, and then opens Reelocate again
- **THEN** a pin for that place is shown
