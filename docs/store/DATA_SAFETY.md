# Play Data safety and Apple privacy nutrition

Answers below are taken from the live app and from `privacy.html` / `terms.html` as of the v85 main branch (commit 24f6d84, 29–30 November 2026). They describe what the app and its own server actually do. They are **not legal advice**. Yellow blanks on the legal pages are marked UNKNOWN here. Do not submit these forms until an attorney or the owner has reviewed them and the legal-page blanks are settled.

The wrappers in this PR do not add new collection. The Android TWA opens the same PWA in Chrome. The iOS Capacitor shell bundles the same web files and, later, can receive a CSV or PDF the user opens; those files are handled on the device the same way the web importers already do. No new analytics, ads, or third-party SDK is included.

# Common facts (both stores)

- No ads, no advertising ID, no third-party analytics, no crash-reporting company, no payment SDK, no social login, no cookies set by the app.
- Data is saved on the phone first (IndexedDB and localStorage). The app works offline.
- Nothing is sent to the PinWraith server unless the bowler turns on an account, a backup code, My Team, a ball-spec lookup, feedback, or (separately, off by default) usage counts or crash reports.
- Traffic to the PinWraith server uses HTTPS. Passwords and recovery keys are stored only as one-way hashes.
- GitHub Pages hosts the app files and receives an IP address and browser details under GitHub's own privacy statement. Render hosts the API and database (US, Oregon) and keeps standard server logs under Render's policy.
- Users can export or delete an account and its server copy in the app. Feedback they sent can be deleted from Me › Privacy. On-device data is cleared by clearing the site data or removing the app. Backup-code copies have **no in-app delete button yet** (the privacy page says to email and include the code).
- Retention periods for feedback, screenshots, survey answers, usage totals, crash reports, and database backups are UNKNOWN (blanks on the privacy page).
- Operator name, contact email, effective date, governing law, and the exact account age rule are UNKNOWN (blanks on the legal pages). The privacy page says the app does not ask age, is not aimed at children under 13, and that accounts and My Team are for people over an age the owner must still confirm.

# Google Play Data safety

Declare data collected **by the app and by the developer's server**, including optional account and feedback flows. Play also expects TWA listings to cover what the opened website collects.

**Does the app collect or share user data?** Yes, some data is collected, only in the cases below. Data is not sold. Data is not used for third-party advertising or for advertising purposes.

**Is all of the user data collected by this app encrypted in transit?** Yes, for data the app sends to the PinWraith server (HTTPS). GitHub Pages and Render also use HTTPS. This does not describe data that never leaves the phone.

**Do you provide a way for users to request that their data be deleted?** Partially, and this must be described honestly:

- Account and its server copy: yes, in the app.
- Feedback, screenshots, and survey answers the user sent: yes, in the app.
- Usage counts and crash reports: the privacy page says these cannot be deleted one by one because they are stored only as combined totals with nothing to identify the user. Turning the switch off stops sending.
- Backup-code server copy: **not in the app**. The user must ask by email and supply the code. Mark this limitation in the form's delete-tooling answers if the console asks for exceptions, or ship an in-app delete before submission.
- Hosting-provider logs (GitHub, Render): not under an in-app control. UNKNOWN whether a deletion request can cover them; that is an operator / attorney question.

## Data types to declare

Each row is collected by the app or its server. "Optional" means it is not required to use the core, offline app. "Shared" here means shared with a third party the developer does not own. GitHub and Render are infrastructure processors for hosting; whether Play wants them listed as "shared" is a common judgment call and is marked UNKNOWN below. This draft treats them as service providers, not as independent "share" targets, but the owner should confirm that in the console's wording.

| Data type (Play label) | Collected? | Optional? | Linked to identity? | Purpose(s) | Sold? | Shared? | Notes |
|---|---|---|---|---|---|---|---|
| Email address | Yes | Yes (only if the user creates an account) | Yes | App functionality; Account management | No | No (see infrastructure UNKNOWN) | Stored on the PinWraith server. |
| Name | Yes, a chosen **team display name**, not a legal name | Yes (only if the user uses My Team) | Yes, to the account if they also signed in; teammates see the display name, never the email | App functionality | No | Visible to teammates the user joined, which is the point of My Team — declare this as user-initiated sharing if the form has that option | Do not describe this as a legal name. |
| User IDs | Yes | Yes | Yes when an account or backup code is used | App functionality; Account management | No | No | Account / session identifiers; a private device code is stored on the phone and sent only if backup-code sync is turned on. |
| Other info (recovery key) | The user may be shown a recovery key; the server stores only a one-way hash | Yes (account) | Yes | Account management | No | No | The password itself is not stored, only a scrypt hash. |
| Photos | Yes, only if the user attaches a screenshot to feedback and taps Send | Yes | No (feedback is stored with a random receipt, not a name; a screenshot may still *show* names or scores — the privacy page warns the user to check it) | App functionality (support) | No | No | Shrunk on the phone; EXIF / location is not copied. The app never takes a screenshot by itself. Drill-card photos are read on the phone and are never uploaded — do not declare those as collected. |
| Files and docs | Imported LaneTrax PDFs and CSV files are read **on the device** and are not uploaded | No collection on the server | — | — | — | — | Do not declare Files and docs as collected unless a later change uploads them. The iOS wrapper may open a file the user shares; it still stays on the device. |
| Other user-generated content | Yes | Yes | Yes if it is in an account, backup-code, or My Team sync; no if it never leaves the phone | App functionality | No | Team-shared items only, and only the items the user switches on | Balls, bags, games, shots, notes, lane-pair notes (up to 280 characters), feedback text, post-game survey notes. |
| Other in-app messages | Team lane-pair notes and reports a teammate files | Yes (My Team) | Yes, to the team and to a signed-in account | App functionality | No | Visible to that team / the secretary for reports | This is not a general messenger. |
| App interactions | Yes, only if the user turns on usage counts in Me › Privacy (off by default; offered at most once) | Yes | No (the privacy page says the server adds counts into a daily total and does not keep the individual send) | Analytics (first-party, product improvement) | No | No | Totals such as bags built, screens opened, Optimize taps. At most twice a day. Not sent while scoring. |
| In-app search history | Brand and ball name (or a pasted maker link) are sent to the PinWraith server when the user looks up specs | Yes (only when they search) | No (the privacy page says the account or device code is not attached) | App functionality | No | No | The server keeps a shared cache of **public** maker pages, with nothing about the user in it. |
| Crash logs | Yes, only if the user turns on crash reports in Me › Privacy (off by default) | Yes | No (grouped into daily counts; quoted text and long numbers are stripped first) | Analytics (performance / stability) | No | No | Error message, app code location, app version, screen path, device kind (phone / tablet / desktop). At most 5 per visit. |
| Diagnostics | Same as crash logs if you need a second Play type; otherwise list crash logs only | Yes | No | Analytics | No | No | Prefer a single type if the console allows it. |
| Device or other IDs | A private device code (local; sent only with backup-code sync); a sign-in session token (hashed on the server) if the user signs in; "kind of device" (phone, tablet, or desktop, and whether the app is installed) with feedback | Device code / session: only if those features are used. Device kind: only with feedback, survey, usage, or crash sends | Device code and session: yes, to that backup or account. Device kind: no | App functionality; Account management; Fraud prevention, security, and compliance (short-lived in-memory IP + account/device rate limits on the server, not saved to the database) | No | No | No advertising ID. Do not declare Advertising ID. |
| Approximate location | Not collected by the app, which does not request location permission | — | — | — | — | — | UNKNOWN whether to also declare approximate location because GitHub Pages and Render receive IP addresses in ordinary server logs. The privacy page discloses that those hosts receive IP under their own policies. This draft does **not** declare location unless an attorney says IP logs must be listed that way. |
| Precise location, financial info, health, contacts, calendar, SMS, browsing history, audio, purchases | No | — | — | — | — | — | The system share sheet may send a recap the user chose to an app they pick; that destination is not PinWraith and is not declared as our collection. |

**Security practices:** Data is encrypted in transit (HTTPS). The Play question about encryption at rest is UNKNOWN for every store of data (Render volume, browser storage, backups); do not invent an "encrypted at rest" claim.

**Committed to Play Families / Designed for families / Ads:** No.

**Data is used to track users across apps or websites (Play's "tracking" / advertising question):** No.

# Apple App Privacy (privacy nutrition label)

These are the App Store Connect privacy types this draft would declare. "Linked to the user's identity" follows Apple's meaning (tied to an account or other identity). "Used for tracking" is No for every type (no tracking across third-party apps or websites, no ATT prompt planned).

| Privacy type | Collected? | Linked to identity? | Tracking? | Purposes (Apple) | Notes |
|---|---|---|---|---|---|
| Contact Info › Email Address | Yes, optional, account only | Yes | No | App Functionality, Account Management | |
| Contact Info › Name | Only if you treat the My Team display name as "Name". Otherwise list it under User Content › Other User Content | Yes if they also have an account | No | App Functionality | UNKNOWN which Apple type is the better fit. This draft prefers Other User Content, because it is a chosen handle, not a legal name. |
| Identifiers › User ID | Yes, optional (account or backup code) | Yes | No | App Functionality, Account Management | |
| Identifiers › Device ID | Do not declare an advertising identifier. The on-device backup code is closer to User ID than to Device ID. | — | — | — | UNKNOWN if Apple would rather see the device code under Device ID. This draft uses User ID. |
| User Content › Photos or Videos | Yes, only a user-chosen feedback screenshot | No (receipt-based; the picture may still show personal info) | No | App Functionality | |
| User Content › Other User Content | Yes, optional | Yes when synced to an account, backup code, or team; otherwise it may never leave the device — declare the collected/synced cases | No | App Functionality | Arsenal, games, notes, feedback text, team notes. |
| Usage Data › Product Interaction | Yes, only if the user opts in | No | No | Analytics | |
| Usage Data › Other Usage Data or Search History | Ball-name spec lookups | No | No | App Functionality | UNKNOWN whether Apple wants this under Search History or not declared as "history" because it is a one-shot lookup without an identity. This draft would declare Search History, not linked, App Functionality, to be conservative. |
| Diagnostics › Crash Data | Yes, only if the user opts in | No | No | App Functionality (or Analytics, if the console lists it) | |

Do not declare: Health, Location, Financial, Sensitive Info, Purchases, Contacts, Browsing History, Surroundings, Body, or Advertising Data.

**Tracking:** No. Do not add the App Tracking Transparency prompt unless a later change actually tracks.

**Third-party partners:** No advertising or analytics SDK. GitHub Pages and Render are hosting providers already named in the privacy policy. UNKNOWN how Apple wants hosting processors listed, if at all.

# Unknowns to settle before submission

1. Operator name, contact email, effective date, governing law, and the account age rule on Privacy and Terms.
2. Retention periods, and how material privacy changes will be announced.
3. In-app deletion for backup-code server copies.
4. Whether IP addresses in GitHub or Render logs must be declared as Approximate Location or as a Device ID.
5. Whether Play treats GitHub and Render as "data shared with a third party."
6. Encryption at rest.
7. Whether the My Team display name is "Name" or "Other User Content," and whether ball-name lookups are "Search History."
8. Attorney review of this draft and of the legal pages. This document is a description of current behaviour, not a legal opinion.
