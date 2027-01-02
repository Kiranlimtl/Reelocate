# Spec Delta

## ADDED Requirements

### Requirement: Mark a place visited
The sheet SHALL show whether the place is visited and let the user switch it either way. The change SHALL be stored, and SHALL be shown only once the server has accepted it. When it can't be stored, the app SHALL say it couldn't reach the server and keep the old state. The sheet SHALL stay open after the change, even when the filters now hide the place.

#### Scenario: Been there
- **WHEN** the user marks a place visited and restarts the app
- **THEN** the place is still visited

#### Scenario: Change it back
- **WHEN** the user switches a visited place back
- **THEN** it is a want-to-go place again

#### Scenario: Visited while filtering
- **WHEN** Want to go is on and the user marks the open place visited
- **THEN** its pin disappears and its sheet stays open, so the change can be undone

#### Scenario: Offline
- **WHEN** the phone is offline and the user marks a place visited
- **THEN** the app says it couldn't reach the server and the place is still want-to-go

### Requirement: Delete a place from the sheet
The sheet SHALL offer Delete, which asks for confirmation naming the place. After confirming, the place SHALL disappear from the map and the list, and the sheet SHALL close. When it can't be deleted, the app SHALL say it couldn't reach the server and keep the place.

#### Scenario: Delete
- **WHEN** the user confirms Delete
- **THEN** the sheet closes and the place is gone from the map and the list, also after a restart

#### Scenario: Change of mind
- **WHEN** the user cancels the confirmation
- **THEN** nothing changes

#### Scenario: Offline
- **WHEN** the phone is offline and the user confirms Delete
- **THEN** the app says it couldn't reach the server and the place stays
