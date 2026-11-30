# Content rating questionnaire answers

Draft answers for the Google Play IARC questionnaire and the App Store age-rating questions, based on what the app actually does. The **final rating is assigned by the store or by IARC**, not by this document. Do not invent a PEGI, ESRB, or App Store age number here.

PinWraith is a bowling companion: bag packing, an arsenal, a strike-line model, scoring, a log book, and optional accounts and My Team. There is no violence, sexual content, profanity in the shipped UI, drugs, or gambling.

# Google Play / IARC

Answer as of the v85 app. If a console question is worded differently at submission time, follow the console's wording and this intent.

| Topic | Answer | Why |
|---|---|---|
| Violence, blood, gore, or weapons as a theme | No | Scoring pins is sports, not violence. |
| Sexual content, nudity, or romance | No | |
| Profanity or crude humor in the app's own copy | No | User-generated team notes or feedback could contain anything a user types; that is covered under user-generated content, not as app-authored language. |
| Alcohol, tobacco, or drugs | No | |
| Simulated or real-money gambling, contests for prizes, or betting | No | Logging scores and averages is not gambling. There are no wagers, loot boxes, or paid chance mechanics. |
| Horror or fear | No | |
| Medical or treatment information as a theme | No | |
| Ads | No | |
| Unrestricted web access (a general-purpose browser) | No | The TWA and the iOS wrapper open only this app's origin (plus the existing API host already used by the web app). They are not a general browser. |
| Users can interact | Yes | Optional My Team: a display name, shared bag or counts the user switches on, lane-pair notes, and reports. Also a system share sheet for a recap the user chooses to send. |
| User-generated content | Yes | Team notes, feedback text, optional feedback screenshots, imported session data the user chose to store, and any text in notes or names. There is in-app Hide / Report / Block on My Team (live in the web app). |
| Shares location | No | The app does not request device location. |
| Digital purchases / in-app purchases | No | The app is free and has no store or IAP in this plan. |
| Personal information collected from users | Yes, optionally | An account email, if the user creates an account. See DATA_SAFETY.md. |
| Age gate or "age guaranteed" | No | The app does not ask the user's age. The privacy page says it is not aimed at children under 13. The exact account age rule is still a blank on the legal pages (UNKNOWN). |
| Made for children / Designed for Families / Kids category | No | |

Expected official rating is unknown until IARC or Play returns one. Many similar utilities with optional user interaction land in a low age band with an "Users Interact" or "User-Generated Content" interactive element. That is a guess, not a result.

# App Store content rating

App Store Connect asks a set of frequency questions (None / Infrequent / Frequent) plus a few yes/no items. Unless noted, the answer is **None**.

| Question | Answer |
|---|---|
| Cartoon or fantasy violence | None |
| Realistic violence | None |
| Prolonged graphic or sadistic realistic violence | None |
| Profanity or crude humor | None (app-authored). User-generated text is possible; enable the User-Generated Content flag rather than rating the app as containing profanity. |
| Mature or suggestive themes | None |
| Horror or fear themes | None |
| Medical or treatment information | None |
| Alcohol, tobacco, or drug use or references | None |
| Simulated gambling | None |
| Sexual content or nudity | None |
| Graphic sexual content or nudity | None |
| Unrestricted web access | No |
| Gambling or contests | No |
| Made for Kids | No |
| User-generated content | Yes |
| Messaging or chat | No as a general messenger. My Team notes are short notes on a team, not a chat product. If the console's definition of "Messaging" includes any user-to-user text, UNKNOWN — prefer describing it in the review notes as team notes with report/hide/block, and follow the console's definition at submission time. |
| Age rating the store will assign | UNKNOWN (the store assigns this). |

# Review notes (draft, for a later submission)

For Play and for App Review, when the owner is ready to submit (not now):

- PinWraith is a bowling companion that works offline after the first open.
- An account is optional. Core bag, strike line, scoring, and log book work without one.
- My Team is optional and includes Hide, Report, and Block.
- Android is a Trusted Web Activity of the same PWA. iOS is a Capacitor wrapper of the same web app, with (as of this scaffold) stubs for haptics and for opening Ruby CSV and LaneTrax PDF files from Files or the share sheet. Describe the native features that are actually shipping in the build you upload, not the stubs if they are not yet hooked to the web app.
- Guideline 4.2: do not submit a build that is only a URL wrapper. The iOS plan is bundled web assets plus those native features once they are wired. Approval is not assumed.
