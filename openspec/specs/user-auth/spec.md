# user-auth Specification

## Purpose

Lets a person create an account, sign in and out of the app with email and password, and keeps them signed in between app launches. Everything else in the app is behind sign-in.

## Requirements

### Requirement: Account creation with email and password
The app SHALL let a person create an account with an email address and a password of at least 8 characters, and SHALL sign them in immediately after the account is created. Creating an account with an email that already has one SHALL fail with a clear message and SHALL NOT create a second account.

#### Scenario: New account
- **WHEN** a person enters a new email and an 8+ character password and chooses to create an account
- **THEN** the account is created and they land in the app signed in

#### Scenario: Short password
- **WHEN** a person tries to create an account with a password shorter than 8 characters
- **THEN** no account is created and the app says the password is too short

#### Scenario: Email already registered
- **WHEN** a person tries to create an account with an email that already has one
- **THEN** no new account is created and the app says the email is already registered

### Requirement: Sign in with email and password
The app SHALL sign a person in when they enter the email and password of an existing account. Wrong credentials SHALL show a clear message without revealing whether the email exists.

#### Scenario: Correct credentials
- **WHEN** a person enters the email and password of their account
- **THEN** they land in the app signed in

#### Scenario: Wrong password
- **WHEN** a person enters a registered email with the wrong password
- **THEN** they stay on the sign-in screen with an "email or password is wrong" message

### Requirement: The app requires sign-in
While nobody is signed in, the app SHALL show only the sign-in screen. The tabs and all user data SHALL be reachable only when signed in.

#### Scenario: First launch
- **WHEN** the app is opened for the first time
- **THEN** the sign-in screen is shown and no tab is reachable

### Requirement: Sessions persist across launches
A signed-in person SHALL stay signed in after the app is closed and reopened, until they sign out.

#### Scenario: Reopen the app
- **WHEN** a signed-in person force-closes the app and opens it again
- **THEN** they are still signed in and see the tabs, without entering credentials

### Requirement: Sign out
Settings SHALL show the signed-in email and a sign-out action. Signing out SHALL return to the sign-in screen, and no data from the previous account SHALL remain visible.

#### Scenario: Sign out
- **WHEN** a signed-in person chooses sign out in Settings
- **THEN** the sign-in screen is shown, and reopening the app does not restore the session

#### Scenario: Switch account
- **WHEN** user A signs out and user B signs in on the same phone
- **THEN** none of user A's reels are shown
