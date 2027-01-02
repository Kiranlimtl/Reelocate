# Spec Delta

## ADDED Requirements

### Requirement: Reels can be submitted from the Android share sheet
Reelocate SHALL appear in the Android share sheet when text or a link is shared. Sharing to it SHALL submit the first web link in the shared text for the signed-in user, with the same validation and duplicate handling as Paste link and with no further tap. Shared text without a web link SHALL be reported as not a reel link without contacting the server. It SHALL work whether or not the app was already running.

#### Scenario: Share a new reel
- **WHEN** a signed-in user shares a reel they have not submitted from Instagram to Reelocate
- **THEN** the reel is queued without any further tap

#### Scenario: App not running
- **WHEN** the app is closed and the user shares a reel to it
- **THEN** the app starts and the reel is queued

#### Scenario: Link inside other text
- **WHEN** the shared text is "Look at this https://www.instagram.com/reel/ABC123/?igsh=x"
- **THEN** the reel `ABC123` is submitted

#### Scenario: No link
- **WHEN** the user shares plain text with no web link
- **THEN** the app says it isn't an Instagram reel or post link, and nothing is sent to the server

#### Scenario: Two shares in a row
- **WHEN** the user shares one reel and then another before the first has been answered
- **THEN** both reels are submitted

### Requirement: Sharing confirms the outcome and returns to Instagram
While a shared link is being submitted the app SHALL show that it is saving. When the outcome is known it SHALL show it in a message that stays visible over other apps, using the same wording as Paste link, and SHALL return the user to the app they shared from. It SHALL NOT say a reel is saved before the server has accepted it. When there is no answer within 10 seconds, or the phone is offline, it SHALL say the server couldn't be reached and to share the reel again, and return the user.

#### Scenario: Saved
- **WHEN** the server accepts a shared reel
- **THEN** the user is back in Instagram and sees "Saved, finding location…"

#### Scenario: Already saved
- **WHEN** the user shares a reel they already submitted
- **THEN** the user is back in Instagram and sees "Already saved" with its status and place names

#### Scenario: Not a reel
- **WHEN** the user shares `https://youtube.com/shorts/abc`
- **THEN** the user is returned and told it isn't an Instagram reel or post link, and no reel is added

#### Scenario: Offline
- **WHEN** the phone is offline and the user shares a reel
- **THEN** the user is returned within about 10 seconds and told the server couldn't be reached and to share it again

### Requirement: Sharing while signed out
When nobody is signed in, sharing SHALL show the sign-in screen with a note that signing in will save the shared reel. After sign-in the reel SHALL be submitted, its outcome shown, and the user SHALL stay in the app. When several reels are shared before signing in, the latest one SHALL be submitted.

#### Scenario: Sign in, then save
- **WHEN** a signed-out user shares a reel and then signs in
- **THEN** the reel is submitted for that user and they stay in the app

#### Scenario: Leaving to fetch a password
- **WHEN** a signed-out user shares a reel, switches to another app and comes back to sign in
- **THEN** the shared reel is still submitted after sign-in

### Requirement: Opening the app later does not repeat an old share
Opening Reelocate from the launcher or the recent apps list SHALL NOT send the user out of the app because of a share that was already handled, and SHALL NOT add a reel again.

#### Scenario: Reopened from recent apps
- **WHEN** a user shares a reel, returns to Instagram, and later opens Reelocate from the recent apps list
- **THEN** the app opens and stays open, and the reel exists once

## MODIFIED Requirements

### Requirement: Users can see their reels and status in the app
The app SHALL list the signed-in user's unresolved reels, newest first: those in `queued` or `processing`, shown as still finding the location, and those in `needs_review` or `failed`, shown with their reason. Reels in `saved` or `discarded` SHALL NOT be listed. Each entry SHALL show the reel's link and the names of any places already confirmed for it. The list SHALL refresh when the Inbox comes into view, when the app returns to the foreground on the Inbox, when the user pulls it down and after a successful paste.

#### Scenario: Reel finishes processing
- **WHEN** a pasted reel is saved by the backend and the user pulls the list to refresh
- **THEN** the entry leaves the list and its place is on the map

#### Scenario: Reel still processing
- **WHEN** a pasted reel is still `queued` or `processing`
- **THEN** its entry says its location is being found

#### Scenario: Failed reel
- **WHEN** a reel failed with `no_place_found`
- **THEN** its entry shows "No place mentioned"

#### Scenario: Only own reels
- **WHEN** a user opens the list
- **THEN** only reels they submitted are shown

#### Scenario: Return after sharing
- **WHEN** the Inbox was open, the user shares a reel from Instagram and then opens Reelocate again
- **THEN** the shared reel is in the list, unless it has already been saved
