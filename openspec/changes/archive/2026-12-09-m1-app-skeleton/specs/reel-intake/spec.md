# Spec Delta

## ADDED Requirements

### Requirement: Reels can be submitted by pasting a link in the app
The app SHALL offer a "Paste link" action that reads the phone's clipboard and submits its text as a reel URL for the signed-in user, then tells the user the outcome: queued, not a reel link, already saved (with status and place names), nothing to paste, or server unreachable. An empty clipboard SHALL NOT contact the server.

#### Scenario: Paste a new reel
- **WHEN** a signed-in user copies a reel link they have not submitted and taps Paste link
- **THEN** the app shows "Saved, finding location…" and the reel appears in their reel list as queued or processing

#### Scenario: Paste a non-reel link
- **WHEN** the clipboard holds `https://www.instagram.com/someuser/` and the user taps Paste link
- **THEN** the app says the link isn't an Instagram reel or post, and no reel is added

#### Scenario: Paste a reel already saved
- **WHEN** the clipboard holds a reel the user already submitted, in any variant form
- **THEN** the app shows "Already saved" with that reel's status and its place names, and no reel is added

#### Scenario: Empty clipboard
- **WHEN** the clipboard is empty and the user taps Paste link
- **THEN** the app asks them to copy a reel link first and sends nothing to the server

#### Scenario: No connection
- **WHEN** the phone is offline and the user taps Paste link with a reel in the clipboard
- **THEN** the app says it couldn't reach the server and to try again

### Requirement: Users can see their reels and status in the app
The app SHALL list the signed-in user's reels, newest first. Each entry SHALL show the reel's link, its status (`queued`, `processing`, `saved`, `needs_review` or `failed`), the fail reason when failed, and the names of places confirmed for it. The list SHALL refresh when the user pulls it down and after a successful paste.

#### Scenario: Reel finishes processing
- **WHEN** a pasted reel is saved by the backend and the user pulls the list to refresh
- **THEN** the entry shows `saved` and the name of its place

#### Scenario: Failed reel
- **WHEN** a reel failed with `no_place_found`
- **THEN** its entry shows `failed` and the reason

#### Scenario: Only own reels
- **WHEN** a user opens the list
- **THEN** only reels they submitted are shown
