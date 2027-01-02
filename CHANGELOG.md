# Changelog

## v155 — 2027-01-02 (Health metrics tailored to bowlers; PR #112 rebased on v154)
- **Bowler body map:** sore-spot chips are now thumb, fingers, wrist/forearm, elbow, shoulder, lower back, slide knee, hip/glute, ankle/foot (old log ids still match). Each spot feeds a specific next-warm-up cue (thumb → fit/tape check, wrist/forearm → forearm prep, slide knee → practice slides). A pattern to notice, not medical advice.
- **Bowler warm-up:** the 2-minute routine is now jog, slide-leg swings, torso twists, arm swings, wrist & forearm prep, thumb check & shadow approach. Readiness framing kept; no injury-prevention claim.
- **Bowler patterns card:** series shape game 1 vs game 3, warm-up vs first game, readiness vs spare conversion (pooled chances), effort vs average, body-map counts, ball-load total, clean games — descriptive only, counts cited, minimum-n states say what log is needed. Lane transition named as a confounder; fade is never called fatigue.
- **Ball load:** ball weight × deliveries shot by shot where the ball weight is known, labelled a simple estimate with coverage %. Unknown weight stays unknown, never assumed. Pace shown only from real shot timestamps.
- **Bowler wins:** clean games, strong finish (game 1 → last game), and spare-shooting nights join the earned wins, each citing its count.
- Rebased on v154 (medal share, Wrapped timeframes, stray null fix) with those features intact. BUILD/CACHE v155. 0 new JS modules (130/130).

## v154 — 2027-01-02 (Medal share, Wrapped timeframes, null fix)
- Medal share cards, Wrapped timeframe options, and the stray "null" text fix on the Me screen (PR #113).

## v153 — 2027-01-02 (Health metrics: color, charts, positivity)
- **More color, with a system:** `#/activity` now color-codes by metric from the theme tokens every look already defines — deliveries info, average/readiness accent, duration/effort/kcal warn, warm-up/steps good, heart bad — so all ten themes keep their own palette. Metric tiles, check-in/sore chip dots, latest-night line, source legend, and win rows carry the tones; labels and values always carry the meaning, never color alone. Contrast pairs for the new surfaces added to `tests/brand/contrast.mjs` (1708/1708 across 14 brands × 2 modes).
- **Real charts from real nights:** deliveries-per-night bars with warm-up markers, average-vs-deliveries scatter (one labelled dot per night), readiness/effort history bars, and a warm-up dots row (last 10 sessions). Minimum-n states say what the log still needs (scatter 3 scored nights, how-it-felt 2 check-ins); the labelled Example night is never charted. Charts carry spoken summaries (`role=img` + aria-label) and value/date labels on every mark.
- **Positivity, earned:** a Your wins card celebrates only what the log proves, with counts (warm-up streak, check-ins, best night, last-3 vs previous-3 average, season deliveries, felt-great). Sore/tired gets a supportive line, never a scolding; a paused streak is "paused, not lost". No readiness/recovery score, no diagnosis or injury-prevention claim, health never in shares. 0 new JS modules (130/130).

## v152 — 2027-01-02 (Activity & Health screen rebuild)
- **Warm-up first:** `#/activity` now opens with Before you bowl (2-min Lane-Ready Warm-Up, streak, one-tap readiness + effort check-in), then Latest bowling workout, Your workload, Apple Health & Health Connect, and the source legend. The Apple Health card no longer leads the screen on the web.
- **Bowling-integrated workout summary:** deliveries, average, and duration together; calories as a labelled estimate range or entered kcal; steps/HR only when entered or read by the iOS bridge, every number source-labelled. Labelled Example night when there is no real night; sample games never count.
- **Manual watch entry (web path):** steps, active kcal, avg/peak HR, duration typed in per night with plausibility validation (`fitness.manualLogged`); readiness/effort check-in (`fitness.checkInLogged`) feeds trends. No website can read HealthKit/Health Connect, and the screen now says so plainly.
- **Honest trends:** last-7-days workload, recent-night delivery bars, season totals; warm-up/fresh comparisons only after 3+ nights each way, with counts, descriptive only. No readiness/recovery score, no diagnosis or injury-prevention claim, health never in shares.
- **Privacy:** privacy.html 1b covers typed entries/check-ins. Detail and integration roadmap: `docs/HEALTH_SCREEN.md`. 0 new JS modules (130/130).

## v144 — 2026-12-24 (Brief F First Floor: iOS Apple HealthKit Bridge)
- **Opt-in iOS Apple HealthKit bridge (`js/cc/wake.js`, `more.js`, `session.js`, `card.js`, `tonight.js`):** Surfaces `Me › Apple Health` only inside the iOS wrapper (`window.Capacitor?.Plugins?.PinWraithHealth`) — completely invisible on regular Web/PWA browsers and cleanly gated by the `FITNESS_ENABLED` kill switch.
- **Per-type optional READ + graceful no-Watch / denied handling:** Separate toggles for active calories, heart rate, steps, and workouts; heart-rate line is omitted completely when no Watch data is present (never `0 bpm` or `—`), denied or empty reads render cleanly as `"No Apple Health data"` with zero errors and zero re-prompt loops, and calories use Watch data (`"Apple Health"`) when present or fall back to the labelled session estimate.
- **Duplicate-safe WRITE:** Saves finished non-example bowling nights as Bowling workouts on `End night`, skipping the write whenever an existing Watch Bowling workout is already recorded for that session window.
- **Privacy policy (`privacy.html`):** Added Section 1a covering optional on-device Apple HealthKit read/write (never sent to servers, never used for ads or analytics, aligned with Apple Guideline 5.1.3).
- **Guardrails:** 0 new JS modules (`130/130`), `scoring.js` and `engine.js` untouched.

## v143 — 2026-12-24 (Brief F: Fitness Ground Floor)
- **Kill switch:** Added first-class `FITNESS_ENABLED` / `Me › Appearance › Lane-ready fitness` toggle (default On); turning it off disables all fitness UI, prompts, and warm-up badges with zero effect on scoring, non-fitness badges, backup/export, or sync.
- **(a) Lane-Ready Warm-Up:** 2-minute dynamic tap-through routine (jog in place, torso twists, leg swings, arm swings, shadow approach) on Game 1 before the first ball, 1-tap skippable, logging a non-scoring `fitness.warmupCompleted` event; looseness and first-ball feel copy only.
- **(b) Session streaks & warm-up badges:** Integrated into the private Trophy Case / Marks system (`Lane-Ready`, `Loose & Ready`, `10 Warm-Ups`); streaks counted in sessions never days, lifetime totals never reset, auto-freeze on a miss, zero guilt copy.
- **(c) League-Night Activity Summary:** Estimated active minutes, deliveries, and estimated kcal on Night Recap and Bowler Card (all labelled estimates, excluding example sessions), plus optional 1-tap manual step entry; never publishes a steps-per-game figure.
- **(d) 60-Second Between-Games Reset:** Optional, 1-tap skippable, 60-second capped reset between finished games logging `fitness.resetCompleted`.
- **(e) Sore-Spot 1-Tap Log:** 1-tap post-session chips logging `fitness.soreSpotLogged`, feeding gentle looseness cues into the next session's warm-up cards with plain not-medical-advice copy.
- **Header polish:** Kept `Game` title in `header.appbar.game-bar` single-line (`white-space: nowrap`) on 390px phones when `Wraith on` is active.

## v142 — Doors, Branding & Pre-Launch Blocker Fixes (2026-12-24)

- **Wraith Mode (one-tap game header door):** Added a one-tap **Wraith** / **Wraith on** toggle button (`#tnWraith`, ≥44px tap target, `aria-pressed`) to the current-game header on `#/bowl`. Tapping ON saves the bowler's prior look/mode preference and immediately switches into Wraith dark mode (`#0B0F0D` + mint `#3FE0B0`), persisting across reloads; tapping OFF restores the saved prior theme in one tap (or Heritage light when none was saved). Pure transition logic lives in `js/cc/wake.js` (`isWraithMode`, `toggleWraithPrefs`).
- **Branding cleanup (zero old lines):** Updated `docs/brand/svg/pinwraith-lockup.svg` and `pinwraith-lockup-light.svg` to **"No Frames Unfinished."**, regenerated `docs/brand/pinwraith-{welcome,about,splash,store-listing,icons}.png` from live `v142` with **"Predicted approaches. Known breakpoints."** and **"No Frames Unfinished."**, and updated `docs/brand/BRAND_GUIDE.md`, `docs/brand/LAUNCH_BRAND_PLAN.md`, `docs/BRAND_TEAM_FINDINGS.md`, and `docs/PRESS_KIT.md`.
- **Contiguous leaves are never splits (`js/data/scoring.js`):** Added 10-pin adjacency connected-component check in `isSplitRaw()` so contiguous connected pin leaves such as `6-7-8-9-10`, `4-7-8-9-10`, `3-6-9-10`, and `2-4-7-8` are never misclassified as splits while preserving all Gate 1.2 split rules (`9-10`, `8-9-10`, `4-3` false; `1-2-4-10`/`1-3-6-7` washout true; standard splits true). Re-pinned via `tools/zones/locks.mjs`.
- **Example sessions & Bowler Card trend exclusion:** Sessions using example arsenal balls or example provenance (completed or in-progress) are now consistently badged **"Example"** in Log book and excluded from every stat surface, and Bowler Card's **"Strike % by session"** chart now uses finished real games / LaneTrax reports only so abandoned 1-ball sessions never plot alongside finished sessions.
- **Handedness on first run:** Ensured `profileForm` and `#/welcome` use `HAND.handOfProfile()` so Right-handed is never preselected and skipping setup without choosing a hand leaves handedness unset (`"Hand not set"`).
- **Service worker:** Bumped `BUILD` to `v142` and `CACHE` to `arsenal-pro-v142`.

## Launch Ready Gate (Loop 2) — 2026-12-24 America/New_York; offline build v141

- **Gate 1 (Log book & Tonight Example badge):** Log book headline, average, game count, and stat tiles now exclude example nights even when no real games exist yet (example nights remain badged `Example` in the list below); Tonight's Start line card passes `ownedId` so example starter balls show the `Example` badge on `#tnPickName` as well as `#tnBag` and `#advList`.
- **Gate 2 (Clear all data confirm sheet):** fixed `sheet()` options-object invocation in `js/screens/more.js` so the Clear all data confirmation dialog renders its title, warning copy, Cancel button, and `#confirmClearAllData` button cleanly.
- **Version:** bumped service worker cache to `arsenal-pro-v141` and `BUILD = 'v141'`.

## Launch Ready Gate (Loop 1) — 2026-12-24 America/New_York; offline build v140

- **Gate 1 (Truth in numbers):** excluded example-tagged balls, nights, and shots from advisor evidence, provenance hit counts, games-since-care, ball health, center visits, and Me › What's saved; fixed `isSplit` in `js/data/scoring.js` (unlocked and re-pinned via `tools/zones/locks.mjs`) so `9-10`, `8-9-10`, and `4-3` are not splits and `1-2-4-10` / `1-3-6-7` washouts are splits, and updated `data/glossary.json`.
- **Gate 2 (Fresh-profile walk):** filtered mismatched variant candidates in Add Ball (`Storm Hy-Road Pearl` no longer suggests Original Hy-Road) and clarified catalogue fallback copy; added in-app **Clear all data** with confirmation sheet under Me › Your data; restoring a backup onto an empty profile now also restores saved prefs/state for an exact round-trip.
- **Gate 3 (Legal pages):** replaced all draft banners and placeholders on `privacy.html` and `terms.html` with owner-approved fills (PinWraith, pinwraithbowling@gmail.com, Alabama, Effective December 24, 2026).
- **Gate 4 (Identity & SW):** regenerated `icons/og-card.png` and all 11 `icons/splash-*.png` with "Predicted approaches. Known breakpoints." and bumped cache to `arsenal-pro-v140` / `BUILD = 'v140'`.

## Polish pass (Owner Brief C) — 2026-12-24 America/New_York; offline build v139
- **PAP fractions:** `parseFrac` (`js/cc/drillcard.js`) reads a glued mixed number as the mixed number it is ("51/2" = 5 1/2, also 43/4, 51/4, 51/8); proper fractions such as 41/64 stay as written. A new `formatPapText` shows PAP notes with the space restored on Me › Bowler profile (summary and editor), the Bowler Card release row, the drill card (profile PAP offer, ball-page summary, pin to PAP) and the arsenal export. Stored text is not rewritten.
- **Count grammar:** a count of 1 uses the singular noun: Log book stat tile ("1 game tonight", "1 game last night", "1 game last time"), Log book LaneTrax night line, Me › Your data counts, ball detail and Bag "1 game logged", Tonight pack list, Team regular badge, Hall of retired balls, import previews, bag advisor confidence, Bowler Card sample labels ("1 game", "1 first ball").
- **Handedness asked once:** Welcome (first-run setup) asks "Which hand do you bowl with?" (Right-handed / Left-handed), never preselected, placed under the header. Leaving Welcome marks the question asked, so Tonight, Strike line and Targeting do not ask again. An unanswered hand stays unset and reads "Hand not set"; nothing stores right-handed by default.
- **Strike line, one voice:** Targeting's model check searches from the model's own starting line. When the bowler kept a different line, a note under "Your strike line" (`#tgKeptNote`) gives the saved line (the one Tonight and the Strike line show) and says why the recommendation can differ. The `#tgFindLine` headline is unchanged.
- **Empty headings:** ball detail draws "Use when" and "Leave in the bag" only when they have text (balls added by name have none); the Compare table drops those rows when every ball's cell is empty.
- **Phone layout:** on phones (under 900 px) toasts dock at the top and the page adds room above (`body.toast-open`), so a toast never covers the Welcome search, the Bowl pin deck / Hit buttons, Bag buttons or summary rows. The Welcome footer (count + Review selections) no longer sticks over the search, hand question and ball list on phones. Contrast: `tests/brand/contrast.mjs` 470/470; axe found no contrast violations on Welcome across 5 brands × 2 modes.
- Tests: `tests/data/brief_c_polish.test.mjs` (golden checks per item).
- No new module. No locked file, `js/engine.js` or `js/data/scoring.js` changed. Cache `arsenal-pro-v139` / BUILD `v139`.

## Truth in numbers (Owner Brief A) — 2026-12-19 America/New_York; offline build v138 (v137 is Brief D brand lines, merged 2026-12-22)
- **Step 0 verified:** On a truly fresh profile (clean storage, first run), neither the example arsenal nor any sample night seeds automatically; the Example arsenal loads only on opt-in (`#loadStarter`, 10 balls + 2 bags, 0 nights).
- **True first-ball denominator:** `throwStats` and `byBall` in `js/cc/card.js` now count first-ball strikes and first-ball average pins strictly on true first balls (`roll === 1`, 10 per complete game — frames 1–9 roll 1 plus frame 10 roll 1), fixing both the Bowler Card and in-game / post-night recap lines. 10th-frame extra balls still count toward score and `totalStrikes` (trophies and CSV `strikes` column), never toward first-ball stats. Verified with the 7-game golden test (41 of 70 = 58.6% vs 45 of 80 = 56.3% under the old denominator).
- **One rule for example data, everywhere:** `sessionsOf(P)` excludes example-provenance sessions, shots, scores, aggregates, and measurements by default (`isExampleSession` / `isExampleProv`, WeakMap-cached so 1,000-game Bowler Card stays ~67 ms). `bowlerCard`, `nightRecap`, `recapOf`, `compare`, `pwStats` (trophies — also excluding example balls and example-only bags from `bagsPacked`), `seasonLeagueGames`, `lastGames`, and `armory` (`records`, `starterBadges`) now all share the same exclusion rule. `project.js` now preserves `prov` on `game.logged` and `bag.saved`.
- **Example badges follow the present:** Bag (`#/bag`) and Tonight (`#/tonight`) show the `Example` badge on "Tonight's bag" iff at least one example ball is currently in the bag (`bagHasExample`), clearing immediately when the last example ball is swapped out. Closed the remaining badge gaps on Armory pedestals (including Retired / Old Friends balls), ball detail (`#/ball/:id`), Bag ladder, Tonight start-ball pick, Log book Latest night, and example nights in Log book (`#/results`) and single-night view (`#/session/:id`).
- **Budget:** JS 1,335,000 -> 1,338,000 B (measured 1,335,252 B); CSS 110,683 / 111,500 B; modules 130/130; precache 139/139.
- Cache `arsenal-pro-v138` / BUILD `v138` (bumped from v137 because Brief D already shipped v137).

## Brand lines (Brief D) — 2026-12-22 America/Chicago; offline build v137
- **Tagline (`SLOGAN`):** "Predicted approaches. Known breakpoints." replaces "Quiet approaches. Known angles." in `js/ui.js` and every surface the constant feeds (share sheet, Me › About, welcome header, kit card, iOS splash), plus the static copies that cannot import it: `index.html` and `about.html` meta / OG / Twitter titles and image alt, the manifest description, and the README.
- **Signature (`SHORT_LINE`):** "No Frames Unfinished." replaces "Nothing Unfinished." in the same surfaces, and in the press kit, brand guide, launch brand plan and the league-night card.
- **OG card:** `tools/brand/make_og_card.py` now draws the new tagline. The generated `icons/og-card.png` and the brand lockup SVGs still carry the old lines baked in until the owner-supplied rebuilt artwork lands; they are flagged, not redrawn.
- **Bowler Card wording:** the thin-data headline no longer tells a bowler with a game under way to score a game ("Strikes and spares appear here when you finish a game."), and the Leaves empty state says the same ("Finish a game with pin leaves in Tonight…").
- No scoring, data or layout change. Cache `arsenal-pro-v137` / BUILD `v137`.

## Leave Analytics (Phase B keystone) — 2026-12-19 America/New_York; offline build v136
- **My Bowler Card** (`#/card`): new **Leaves** section computed entirely on-device from the existing event log (no new data entry, no server).
  - **Most Wanted** callout at the top naming the most-frequently-left leave and its conversion % (or count only below 3 leaves).
  - **10-pin shaded diagram**: triangular ten-pin view shaded by standing frequency; tapping any pin shows its single-pin and total-standing numbers inline.
  - **One tap deeper** ("Full leave table, cuts, splits & trends"): Season vs Career toggle, Ball / Centre / League cuts, full sortable per-leave table (Most left, Lowest %, Highest %, Pins), single-pin summary, Splits section (season/cut aggregate + per-split-type reusing existing `scoring.js` / recorded split data unchanged), and Top-3 leaves trend (first half vs second half of season).
  - **Minimum display sample = 3** everywhere: below 3 leaves shows count only, never a percentage.
  - **Example provenance exclusion**: example-arsenal shots and sessions are excluded via `isExampleProv`; brand-new profiles show a single explanatory line with zero sample or fake numbers.
- **Night recap** (`nightRecap` / `nightDoneCard`): adds one line (e.g. `Left the 10-pin 4 times, converted 1`) only when a leave occurred 3+ times that night.
- **Performance**: single-pass O(N) throw walk + WeakMap-cached game leave extraction; 1,000-game log computes `leaveAnalytics` in ~16 ms cold / ~6 ms warm and `bowlerCard` in ~55 ms.
- Cache `arsenal-pro-v136` / BUILD `v136`.

## "Example" badge on example-arsenal data — 2026-12-19 America/Chicago; offline build v135
- A small "Example" badge now marks data from the opt-in example arsenal ("Look around with an example arsenal") in list views, so it is never mistaken for the bowler's own data.
- **Arsenal grid** (`#/arsenal`): each example ball tile.
- **Bag** (`#/bag`): the "Tonight's bag" title when that bag was created by the example arsenal; example balls in the packed rows, "Why not the others?", the pack list, and "Suggested first bag". The Tonight's bag card on `#/tonight` gets the same title and row badges.
- **Log book** (`#/results`): a night row only if every event that created it is example. The example arsenal seeds no nights or games, so real nights, including ones bowled with example balls, are never badged.
- Rule: owned balls use their stored provenance (`example: true`, `prov.ref: 'example'`, import id `example-arsenal[-N]` or legacy `seed-owner-2026-10-23`). Bags lose provenance in the projection and later edits rewrite `bag.saved`, so a bag counts as example only when the event that first created it is example. Helpers `isExampleOwned`, `exampleBagIds`, `isExampleNight` live in `js/data/seed.js`. Presentation only: no data model change, no new stored fields.
- The badge reuses the existing `.pill` style plus one tile-placement rule. Real balls, bags and nights are never badged; removing the example arsenal removes the badges.
- No new JS module (130/130). Precache 139/139. **Budget:** JS 1,305,500 -> 1,309,000 (measured 1,308,057); CSS unchanged.
- Cache `arsenal-pro-v135` / BUILD `v135`.

## Welcome "null", splash coverage, favicon fallbacks — 2026-12-19 America/Chicago; offline build v134
- **Welcome review state:** `draw()` in `js/screens/welcome.js` passed `null` to `body.replaceChildren(...)` while reviewing selections (or reviewing an older bag), and the browser turned it into a visible text node "null". It now uses a conditional spread, so nothing is inserted in that state. The normal state is unchanged (`#welValue` + `#welMoat`).
- **iOS launch images:** 10 more `apple-touch-startup-image` sizes derived from the locked `icons/splash-1170x2532.png` by aspect-preserving cover scale + center crop (`tools/brand/make_splash_sizes.py`): 1290x2796, 1179x2556, 1284x2778, 1242x2688, 1125x2436, 750x1334, 1242x2208, 2048x2732, 1668x2388, 1620x2160, each with its device media query in `index.html`. The source splash is unchanged.
- **Favicon fallbacks:** `favicon.ico` (16/32/48 frames) at the repo root, plus `icons/favicon-16.png` and `icons/favicon-32.png`, rendered from the locked `icons/echo-stitch.svg` by `tools/brand/make_favicons.py`. Matching `<link rel="icon">` tags follow the SVG favicon in `index.html` and `about.html`.
- None of the new images are precached (precache stays 139/139). No new JS module (130/130). No budget change.
- `favicon.ico` is owned by the THEME zone in `tools/zones/zones.json`.
- Cache `arsenal-pro-v134` / BUILD `v134`.

## Trust & Reach (Part B Phase 7, non-blocked) — 2026-12-18 America/Chicago; offline build v133
- **Social preview:** `index.html` and `about.html` now point `og:image` and `twitter:image` at the new 1200×630 `icons/og-card.png` (Heritage light palette, PinWraith emblem, "Quiet approaches. Known angles." and the three strengths from v132). Added `og:image:width` 1200, `og:image:height` 630 and a descriptive `og:image:alt`; `twitter:card` is now `summary_large_image`. `about.html` gains the full Twitter set. The card is generated by `tools/brand/make_og_card.py` and is not precached (social crawlers fetch it online; precache stays 139/139).
- **Forced-offline check:** new repeatable `tests/offline_forced.py` loads the app, onboards a fictional bowler, records a game, waits for the service worker, goes offline, reloads, and checks `#/bag`, `#/learn/patterns`, `#/lane` (Strike line), the Log book game and IndexedDB counts, with zero uncaught errors. Listed in `tools/zones/zones.json` and `docs/ARCHITECTURE_ZONES.md`. No offline bug found; `sw.js` changed only for the cache name.
- **Install app row on Me:** a quiet card between Sync & backup and About. Standalone (or just accepted): "Installed on this device." If the browser offered `beforeinstallprompt`: an "Install PinWraith" button (44px tall). Otherwise the plain one-line instruction from `installHow()` (iPhone/iPad: "In Safari, tap Share, then Add to Home Screen."). No popup or banner, never during scoring.
- Not touched: `terms.html`, `privacy.html`, ball icons, paid tiers. `simulatePath` untouched. No new module (130/130).
- **Budget:** JS 1,304,500 -> 1,305,500 (measured 1,304,965); CSS unchanged.
- Cache `arsenal-pro-v133` / BUILD `v133`.

## Differentiate on the moat (Part B Phase 5) — 2026-12-18 America/Chicago; offline build v132
- **Welcome** (`#/welcome`): under the existing value line, first-run now lists PinWraith's three strengths:
  - "709 sourced oil patterns. The pattern library, each with its length, volume and ratio where published." (709 rows in `data/patterns-index.json`; all have length and ratio, 443 have volume.)
  - "Bag reasoning that explains why. Tonight's bag comes with a reason for each ball, and "Why not the others?" says why the rest stay home."
  - "An honest lane model. Strike line is a model, not a measurement. It compares with your imported sensor shots and marks specs that are estimated."
- The same three points appear in Me > About and on `about.html` under "What PinWraith does differently".
- Unchanged: tagline "Quiet approaches. Known angles.", signature "Nothing Unfinished.", the search-first flow, and the "Import a backup file" link. No competitor names and no new claims.
- No new module (130/130). `simulatePath` untouched.
- **Budget:** JS 1,303,000 -> 1,304,500 (measured 1,303,801); CSS 107,800 -> 108,300 (measured 108,014).
- Cache `arsenal-pro-v132` / BUILD `v132`.

## The retention loop (Part B Phase 4) — 2026-12-18 America/Chicago; offline build v131
- **Pattern of the week** on Patterns (`#/learn/patterns`): a compact card above the search with the pattern name, length, volume, ratio and series, and one tap opens its chart. `patternOfWeek()` in `js/patdata.js` picks it from the 709-pattern library by ISO week, so it is the same all week and for everyone. It prefers the 443 patterns that have length, volume and ratio.
- **Optional Season goal** on My Bowler Card, just above the Trophy case: "Set a goal" opens an inline average field (50–300), with no modal. The goal is saved locally in `ap_prefs.seasonGoal`. Progress counts finished scored games and logged scores on non-practice nights, the same rule Insights uses. Examples: "Season goal: 195 league average · currently 185 across 2 league games (10 pins to go)." or "Goal reached: 198 league average across 15 league games." Quiet Edit goal / Clear goal buttons, both at least 44 px. Nothing is asked during games.
- **Games since last surface note** on the ball page, inside the Surface log card: "2 games logged with this ball; no surface note yet.", then "0 games logged since last surface note." right after a note, then "1 game logged since last surface note." A surface note or a care entry (refresh, resurface, detox) counts as the last care. Games are counted the same way as ball health. Hidden when the ball has no games and no note.
- **Visual baselines:** `patterns.png` changed on purpose at 360x780 (11.2%) and 414x896 (10.1%) because of the new card. Both captures were inspected: only the Pattern of the week card is added and the list moves down. Those two baselines were refreshed. All other screens stayed within tolerance.
- No streaks, points, leaderboards, popups or public profiles. No new module (130/130). `simulatePath` untouched.
- **Budget:** JS 1,295,000 -> 1,303,000 (measured 1,302,492); CSS 107,200 -> 107,800 (measured 107,545).
- Cache `arsenal-pro-v131` / BUILD `v131`.

## Truth in the model (Part B Phase 3) — 2026-12-18 America/Chicago; offline build v130
- **Spec source on every ball page:** `#/ball/...` now ends with one consistent line. Catalogue balls with a maker page show "Spec source: maker page (host) · checked <date>", with the link. Balls added from the maker catalogue now show their stored maker source and date; before, they read "No manufacturer page found · checked not checked". Unverified catalogue balls say "Specs not yet verified from a manufacturer sheet", with the real checked date. Balls added by name say "Specs entered by you". No source or date is ever invented.
- **Logged shots vs the model:** Strike line > Details shows a quiet readout once you have logged 3 or more first-ball hits (Pocket / High / Light) with the selected ball: "Your logged shots with Rattler Big Bite: 1 pocket, 2 high, 1 light." It adds one directional note only when High or Light clearly dominates (at least 2× the other and at least 2); otherwise it says "Mostly balanced around the pocket so far." It stays hidden under 3 hits and outside Details. It only reads stored tags (`loggedHits` in `js/cc/provenance.js`). `simulatePath` is untouched.
- **Left-handed test set:** new `tests/data/model_truth_v130.test.mjs` checks that saving Left persists in `ap_profile`, and that the profile summary and identity tag read Left-handed / Lefty, never "Hand not set". A 360px browser check covers the Strike line mirroring for left vs right hand, including after reload.
- No new module (130/130).
- **Budget:** JS 1,290,000 -> 1,295,000 (measured 1,294,386); CSS 107,000 -> 107,200 (measured 107,002).
- Cache `arsenal-pro-v130` / BUILD `v130`.

## Onboarding in 60 seconds (Part B Phase 2) — 2026-12-18 America/Chicago; offline build v129
- **Import a backup file at entry:** a fresh profile opens Welcome, where the old "Restore a file or sign in" link (it went to Me) is now a secondary "Import a backup file" button that opens the existing Import screen (`#/import`) with its preview and restore. The empty Bag (0 balls) gets the same secondary link under "Add a ball with its specs". "Find my balls" stays the one primary action. No new parser or module.
- **Suggested first bag:** once you own 2 or more Ready balls and have not packed a bag (no bag yet, or an empty, unpacked saved bag), `#/bag` shows a "Suggested first bag" card. Balls and reasoning are the bag builder's own (`advisor.firstBagSuggestion` calls `advise()` for league night): up to 3 balls for a starter league bag, or both when you have exactly 2.
- **One tap to pack:** "Pack these N" saves the bag on Tonight's bag the same way the builder's pack does (`bag.saved` with `packedTs`), then shows the packed bag. Quiet options: "Add another ball" and "Build it myself", which starts an empty bag and keeps the suggestion away (`prefs.firstBagSkip`).
- **Steps out of the way:** the card is gone once a bag is packed or the suggestion is skipped.
- No new module (130/130). `simulatePath` untouched.
- **Budget:** JS 1,286,000 -> 1,290,000 (measured 1,289,258); CSS 106,400 -> 107,000 (measured 106,767).
- Cache `arsenal-pro-v129` / BUILD `v129`.

## Alley mode (Part B Phase 1) — 2026-12-18 America/Chicago; offline build v128
- **Alley mode** in Me > Appearance, right under Text size: Off / On, with the hint "Bigger scoring targets and stronger contrast under lane glare." Off by default.
- **Saved on this phone** in the same settings as Text size (`ap_prefs.alley`) and applied as `<html data-alley="1">` before first paint (`js/theme-boot.js`), so it stays on after reload.
- **When on:** pin buttons grow to about 62 px; Strike, Spare, log standing, Missed all, Foul, Undo, ball chip, Leave and the "First ball hit" choices are at least 56 px tall; tabs, header icon buttons and Game summaries at least 56 px. Borders get stronger using existing tokens, score numerals are slightly larger, and focus rings are 3 px.
- **When off:** nothing changes. Every scoring target is at least 44 px at 360 px, with no sideways scroll.
- Nothing is added to the scoring screen itself. No new module.
- **Budget:** CSS 104,900 -> 106,400 (measured 106,276).
- Cache `arsenal-pro-v128` / BUILD `v128`.

## Post-night recap (BA-30) — 2026-12-18 America/Chicago; offline build v127
- **After End night**, the "Night saved" card in the Log book is now a recap. It leads with one hero number (the series for 3+ games, otherwise the game or total).
- **Personal-best proximity:** "Series 554, 76 pins off your best series (630)", "New best series…" when tonight beats it, or the high game for nights under 3 games. Only earlier nights count, so reopening an old night does not compare it with later ones.
- **Context:** the series against your average from earlier nights, strikes, spare chances made and clean games.
- **Badges earned tonight** are listed once, on the recap only (at most 3 names), pointing to the private Trophy case. No popups.
- **One next target:** the closest unearned badge in the private Trophy case, as of that night.
- **Only when the night ends:** nothing new appears during scoring. No animation, no gold added, no inline styles.
- **Under the hood:** recap logic `nightRecap` in `js/cc/card.js`, rendering in `js/cc/nightdone.js`. No new module (130/130). `simulatePath` untouched.
- **Budget:** JS 1,279,000 -> 1,286,000 (measured 1,285,056); CSS 104,100 -> 104,900 (measured 104,827).
- Cache `arsenal-pro-v127` / BUILD `v127`.

## Achievements trophy case (BA-29) — 2026-12-18 America/Chicago; offline build v126
- **Trophy case on My Bowler Card** (`#/card`, `#bcTrophies`): earned badges first, then "Next up" (3) and the badges in progress with real progress bars from your history.
- **9 achievements, no more:** 200 Club, 600 Series, Clean Machine, Split Decision, Turkey Hunter, 20 Over, 50 Games, Season Regular, First Bag Packed. The active set is capped at 9.
- **Retroactive and silent:** the whole history is scored every time, so games logged before v126 count. The first evaluation records those badges without any popup or toast; later there are still no popups.
- **Weekly streak is a rate:** weeks with a logged game divided by the weeks since your first logged week. A skipped week only lowers the rate; nothing breaks.
- **Private:** stored only on this device (`pinwraith.achievements.v1`); no sharing, ranking or points. None of the do-not-build items (daily streaks, points, leaderboards, expiring badges, quests, loot, public profiles) were built.
- **Splits** use the app's USBC Rule 2h check (`isSplit`): 6-10 is not a split; 9-10 and 8-10 are.
- **Under the hood:** the `pwStats` adapter and evaluator live in `js/cc/card.js`; no new module (130/130). Styles use brand tokens only. `simulatePath` untouched.
- **Budget:** JS 1,271,000 -> 1,279,000 (measured 1,278,210); CSS 102,200 -> 104,100 (measured 104,000).
- Cache `arsenal-pro-v126` / BUILD `v126`.

## Sport pattern search, and Maintenance on one line (BA-26 Step 1) — 2026-12-18 America/Chicago; offline build v125
- **Sport chip:** in Strike line > Pattern (Lane conditions), the Sport option now says "Search 700+ patterns". Tapping it opens a search of the 709-pattern library right in the sheet. Tapping a pattern saves its name, length, volume and ratio as tonight's pattern (the same fields Tonight's Pattern box writes), and sets Strike line to the nearest preset by length (`presetFor`). The Pattern chip then shows the pattern's name.
- **Plain Sport preset:** a "Use the plain Sport preset (42 ft)" button keeps the old behaviour. Choosing any other preset clears the named pattern.
- **Taps:** Pattern chip, Sport, pattern = 3 taps. Rows are 58 px tall. No new module.
- **Status control:** "Maintenance" stays on one line at 360 px (no wrap, tighter side padding). Buttons stay 44 px tall.
- **Budget:** CSS 102,000 -> 102,200 (measured 102,159). JS 1,267,044 (limit unchanged).
- Cache `arsenal-pro-v125` / BUILD `v125`.

## Ball status is three buttons: Ready, Maintenance, Retired (BA-27) — 2026-12-18 America/Chicago; offline build v124
- **Ball page:** the Status field is now a 3-button segmented control (`#ballStatus`: Ready / Maintenance / Retired), each button at least 44 px tall, one tap to change (was a button that opened a four-choice sheet). Brand tokens, not gold (class `status-seg`).
- **Every ball defaults to Ready.** New balls, copies (`ownCopy`) and Add a ball save `inBag` (Ready). The old "At home" status is gone from the UI.
- **Stored keys unchanged, nothing lost:** `inBag` = Ready, `proShop` = Maintenance, `retired`. When reading, the old `benched` (At home) counts as Ready (`LEGACY` map in `cc/status.js`). It is never written, so old backups, exports and the event log still load as they were.
- **Maintenance balls are not offered for tonight's bag** (as pro shop balls were). Swap lists Ready then Maintenance; picking a Maintenance ball marks it Ready.
- **Removed "grab from home":** the HOME_TAG label, the `fromHome` slot flag and the "Bring one from home" prompt are gone. Bag and Tonight copy, `whyNot`, the swap sheet and the empty-bag reasons use the new words.
- **Behaviour note:** the advisor and builder now draw from every Ready ball. Before, balls marked At home were left out unless you swapped them in.
- **Budget:** CSS 101,900 -> 102,000 (measured 101,916); JS measured 1,269,181 (limit unchanged). No new module. `simulatePath` untouched; engine equivalence 7500/0.
- Renumbered from v122 to v124 after merging main (Heritage look v122, brand hierarchy v123).
- Cache `arsenal-pro-v124` / BUILD `v124`.

## Brand hierarchy, Heritage first run, about page — 2026-12-14 America/Chicago; offline build v123
- Hero hierarchy everywhere: **Quiet approaches. Known angles.** first, plain descriptor second, **Nothing Unfinished.** as the signature.
- New bowlers (no saved prefs or state) start in **Heritage light**; existing installs keep their saved look, and Wraith dark remains the night/approach look in Me > Appearance.
- Catalogue count reconciled: **186 models / 15 brands** (README no longer says 163).
- Meta/OG/Twitter/canonical rewritten for search and sharing; manifest description and colors match Heritage.
- New static `about.html`: sample night, how it works, trust/privacy, backup-code key warning, model-not-measurement, FAQ. Precached in the shell.
- Welcome: slogan first, sample-night card before Add your balls. Press kit and launch copy in `docs/PRESS_KIT.md`.
- Cache `arsenal-pro-v123` / BUILD `v123`.

## Heritage look — 2026-12-14 America/Chicago; offline build v122
- New **Heritage** look in Me > Appearance: deep-autumn cream/oatmeal, brown, olive and navy, dark and light. Existing looks unchanged; default stays PinWraith.
- Contrast 470/470 pairs across 5 looks x 2 modes. Cache `arsenal-pro-v122` / BUILD `v122`.

## Best line button on Strike line (BA-25) — 2026-12-10 America/Chicago; offline build v121
- **Always-visible "Best line" button** (`#bestLine`, ghost style, 44 px tall) in the Strike line action row, next to the "Re-check" button (which still appears only when the line is dirty). Hidden for balls the model can't use, along with the rest of the lane grid.
- It runs the same Forgiving sweep as Optimize. That sweep searches with tie 0 (highest pocket % only). The result carries the "estimate" label and shows "N% pocket (was M%)" when it moved the line. Undo stays.
- Fixed a stray "null" printed under "Already your best line" (a `null` child passed to `replaceChildren`).
- The tie rule is now one pure function, `pickByTie()`, in `cc/strikeline.js`, with unit tests in `tests/data/forgiving.test.mjs`. `simulatePath` untouched.

## Journey probes: network-idle before navigation, axe after the screen settles — 2026-12-10 America/Chicago; offline build v120
- **Network-idle wait (shared).** The journey runner now waits for network idle (capped at 5 s) before every full navigation or reload, by wrapping `page.goto`/`page.reload` in `lib.Journey`. This is the v118 J23 approach, now shared by every journey; the J23-only copy was removed. It stops journeys from aborting in-flight fetches such as `data/patterns-index.json` (`probe/J09/requests`).
- **Axe contrast on /results.** `probe/results/axe` (color-contrast ×8 on `button[data-v="lines"]`) came from axe running while the `.screen` fade-in (`in`, 220 ms) was still going: paused mid-fade at opacity ~0.36–0.64, axe reports the segmented buttons and muted text below AA; at rest every look is ≥ 6.5:1. The screen audit now waits until the route screen is mounted and stable for 3 frames (capped at 3 s) before waiting for animations. No CSS change; nothing visible changes.
- No probe is masked in `known_issues.json`.

## How the lane model works page — 2026-12-10 America/Chicago; offline build v119
- **New page `#/learn/lane-model`** (roadmap P2-4), in the existing Learn module. Plain-words sections: What it uses, The six presets (and how a library pattern maps to the nearest preset by length, e.g. 2026 PBA Badger 50 ft -> Shark 45 ft), What it assumes, What it can’t know, How confident to be, Where the numbers come from. Every claim is read from the engine and Strike line code.
- **Links:** the Learn link "How the lane model works" now opens this page instead of Strike line itself. Strike line > Details gets a new "How the lane model works" link.
- **Budget:** JS limit 1,266,500 -> 1,271,000 (measured 1,270,545). No new module. `simulatePath` untouched.

## Patterns contrast scrim, Patterns help markers, J23 network settle — 2026-12-10 America/Chicago; offline build v118
- **Patterns contrast (A-3).** A brand-token scrim (`color-mix` of `--bg` at 78%) sits behind the Patterns list tools and list, and behind the pattern detail body. No backdrop blur. Measured text contrast on the Dark Patterns list and detail: pattern names 17:1, series labels and "709 patterns" about 10:1, chips about 12:1, stat labels 8:1 (AA needs 4.5:1).
- **Help markers.** Pattern detail stats Length, Ratio, Volume and Rule of 31 get the existing "?" help dot (shown when Help is on), each opening its glossary bubble with "Learn more in the Bowling Guide": `ln-length`, `ln-ratio`, `ln-graph`, `tg-laydown`. The Patterns list gets a "?" beside the "N patterns" count (`ln-length`).
- **J23.** Before reloading for the next route, J23 waits for `networkidle` (capped at 5 s), so the live probe `probe/J23/requests` (`data/patterns-steps.json` aborted by the next reload) stops failing. Not masked: `known_issues.json` unchanged.
- **Budget:** CSS 101,700 -> 101,900 (measured 101,818).
- Cache `arsenal-pro-v118` / BUILD `v118`.

## Wider desktop layout and steadier nav check — 2026-12-10 America/Chicago; offline build v117
- **Desktop layout (P2-2), CSS only, 1024px and wider.** Screens capped at 880px now widen to 1200px, so the app no longer sits as a narrow phone column on a laptop. The left rail (from 900px) is unchanged, with `aria-current` as before.
- **Arsenal:** the "My balls" tile grid and the catalog grid go from 3 to 5 across. **Log Book, Insights, Me:** cards in 2 columns; stat tiles, night list, headers and the footer span the full width.
- **Strike line:** unchanged layout (lane beside the controls); only the overall width grows slightly. The lane drawing is not widened, because the canvas scales width and height separately and would stretch sideways.
- **Phones:** all new rules are inside `@media (min-width:1024px)`, so 360 and 414 are untouched (CI visual baselines).
- **J23 hardened.** The route walk waited a fixed 700 ms; right after a deploy it sometimes read the Log book tab before it was marked. It now waits (up to 15 s) for the route screen, the expected hash, the expected `aria-current` tab and tab-bar visibility before asserting. No sleep added.
- **Budget:** CSS 101,200 -> 101,700 (measured 101,624).
- Cache `arsenal-pro-v117` / BUILD `v117`.

## Value proposition, About and footer — 2026-12-10 America/Chicago; offline build v116
- **Value line (P2-1).** One plain line, `VALUE_LINE` in `js/ui.js`: "A free, offline bowling companion that turns your ball, your lane and your scores into a Strike line, in plain words." Shown on Welcome (above "Add your balls"), at the top of the first-run empty Bag card, and in Me > About. No numbers, no hype; one hero per screen (Find my balls / Review selections stays the only primary).
- **Welcome header.** Name "PinWraith" beside the mark and Skip; subtitle "PinWraith: Nothing Unfinished." and tagline "Quiet approaches. Known angles." on their own full-width row (no wrap at 360).
- **Me > About.** Subtitle, tagline, value line, the model/credits line, then "Free. No ads, no tracking, no third-party scripts. Saved on this phone only. Server sync is paused. A server copy is made only if you turn on backup-code sync, an account or My Team. An account is optional, and you can export or delete it here." (`SYNC_LOCAL` from v107). New **Send feedback** button opens the existing feedback dialog. Privacy and Terms link the pages unchanged; one version (BUILD).
- **Footer.** "PinWraith · v116 · Privacy · Terms" (`siteFooter()` in `js/ui.js`, added by the decorate hook in `js/main.js`) on Me, Learn, Bowling Guide and Glossary only; never on Bag, Game, Lane or Welcome. Links 44 px tall. No new module.
- **Budget.** CSS 101,100 -> 101,200 (measured 101,131) for footer padding and the Welcome tag row. JS and modules unchanged limits.
- Cache `arsenal-pro-v116` / BUILD `v116`.

## Real 404 view and bottom-tab active state — 2026-12-10 America/Chicago; offline build v115
- **Real 404 (P1-8).** An unknown hash such as `#/nope` used to open Bag silently, with Bag highlighted. It now shows a brand-styled "Page not found" view built in `js/router.js` (no new module) with the existing empty-state pattern: "There’s no page at #/nope. It may have moved, or the link may be mistyped.", a primary **Go to Bag** button and a secondary **Help** link (`#/guide`). The bad hash stays in the address bar. No bottom tab is highlighted.
- **GitHub Pages path 404.** New `404.html` in the same brand style (app CSS, CSP meta, no script). It uses `<meta http-equiv="refresh">` plus a static **Go to PinWraith** link to `/arsenal-pro-bowling/`.
- **Nav active state (P1-9).** Walked all 40 routes. The only wrong highlights were the unknown routes (`#/nope`, `#/ball/`, `#/xyz/abc`), which highlighted Bag; they now highlight nothing. Ball pages, Compare, Add a ball and Arsenal sheet highlight Arsenal; Team, Conduct, drill card and Prep highlight Bag; Lane and Target highlight Strike line; session, card and Wrapped highlight Log book; Me, Learn/Help pages, Game (`#/bowl`, tab bar hidden by design) and Welcome highlight nothing. `aria-current="page"` is set only on the active tab.
- New journey **J23** walks every route and asserts the expected active tab, `aria-current` and tab-bar visibility, and checks the 404 view and its Go to Bag action.
- Cache `arsenal-pro-v115` / BUILD `v115`.

## League Insights verification, numbered core map on phones, persistent pocket % — 2026-12-10 America/Chicago; offline build v114
- **League-game Insights (verification).** One complete league game (X, 9/, 7-2, 8/, X, 9-0, X, X, 8/, X X X = 192) shows in Insights: "Last 1 game", 192 average, first-ball strikes 7 of 12, spares 3 of 5. No bug found. New unit test in `tests/data/card.test.mjs` and journey J22. The same game as practice stays out.
- **Core map (P1-6).** Below 520 px the map had no ball names; the names-at-all-widths placer still overlapped in the 2.47–2.49 cluster. Now, below 520 px, each dot gets a small number and a compact numbered legend under the canvas lists number and name, with owned balls highlighted (★, accent). Above 520 px, names are kept only when `placeCoreLabels` places them cleanly; otherwise numbers. The RG axis now widens to fit the catalog, so Scout Reactive (RG 2.65) is on the map instead of clipped. Phones use 0.04 RG tick steps so axis labels don't run together.
- **Pocket % (P1-7).** Cause: the Optimize result lived only in the Lane screen's memory, and the auto-run marker (sessionStorage `ap_strike_auto`) stopped Optimize re-running on return. Fix: the result is saved under the existing `ap_prefs` key (`slOpt`) and restored while it still describes the lane (same ball/pattern/miss, laydown and target). Undo clears it. J22 checks it survives navigation and reload.
- **Core map, merged markers (owner decision).** Dots stay at their true RG / differential; the display-only push is removed, and so is the old 12 px ring offset for identical specs. Dots within 14 px are merged into one marker. Its label lists the numbers ("5\u00b76\u00b714") when they fit, otherwise the first number plus a count ("3 +4"). A dark disc behind the label keeps it readable on the striped colours. The legend groups them on one line: "3 Super Nova, 5 AstroPhysiX, 6 Innovator, 7 Bigfoot Hybrid, 14 Trail Blazer: same spot on this chart". The unused name placer was removed.
- Cache `arsenal-pro-v114` / BUILD `v114`.

## Compare shows what differs, or says why it can't — 2026-12-10 America/Chicago; offline build v113
- **Cause (Sprint 3).** Compare's pictures are each fitted to the pocket (v73 decision), so two balls' drawn lines both end at 17.5 and look alike. The same-line numbers in the table did differ (Rattler Big Bite entry 17.5 Strike, Super Nova 19.1 High), but they sat below the pictures under the tab bar, and nothing summarised them. Hy-Road Pearl has no verified specs, so its column was blank dashes under the jargon "Specs unverified / cover not supported".
- **Fix.** A "What's different" card now comes first. It lists only the rows that differ: RG, differential, cover, breakpoint, same-line entry (with the model call) and "Use when", taken from the catalog specs and the existing `analyze` output. One line says the numbers use the same line for all balls and that the pictures are each fitted to the pocket.
- **Plain reasons.** A ball without verified specs gets "Hy-Road Pearl has no verified specs, so its line can't be drawn." Its cells show "—". Two balls that model the same get e.g. "AstroPhysiX and Innovator model the same on this line (entry 17.9, breakpoint 13.4 @ 38 ft), even though their specs differ." No specs are guessed.
- The pocket-fitted pictures and the full table stay below the new card, unchanged (existing tests wait for the visible table). The Compare "?" help dot moved from the old intro line to the "What's different" title. `simulatePath` and the engine are unchanged.
- **Log Book.** The "Latest night" card now says "1 strike on 3 first balls" instead of "1 strikes".
- Styling uses CSS classes with brand tokens, no inline styles (CSP `style-src 'self' 'unsafe-inline'`).
- Budget: JS 1,257,000 -> 1,261,000; CSS 100,400 -> 100,800 (smallest that fit, owner approved).
- New unit test `tests/data/compare_diff.test.mjs`. Cache `arsenal-pro-v113` / BUILD `v113`.

## Running total in Game and in-progress games in the Log Book — 2026-12-10 America/Chicago; offline build v112
- **Game (Sprint 3).** The frame strip already showed each scored frame's cumulative score from `scoreGame` (via `quicklog.stateOf`); strike/spare bonuses stay blank until their next balls are thrown. New: a short line under the frame strip shows the current running total, e.g. "Total 46", once at least one frame is scored (hidden when the game is done or while fixing a frame). No animation added.
- **Log Book (Sprint 3).** A night with an unfinished game read "In progress · 1 strikes on 3 first balls". It now reads "In progress · 1 strike on 3 first balls · 46 so far" (running total = last scored frame). The games count and average still use finished games only.
- New unit test `tests/data/running_total.test.mjs`. Cache `arsenal-pro-v112` / BUILD `v112`.

## One version string and honest README wording — 2026-12-10 America/Chicago; offline build v111
- **One version (Sprint 2, A-6).** `BUILD` in `js/cc/feedback.js` is the one app version. Me > About showed "Version 1.1.0" while the Changelog said offline build v110; About now shows "Version v111" from BUILD. `js/screens/more.js` re-exports BUILD as `VERSION`, so the export sheet footer and Me > Tests and usage use it too. The feedback and survey consent lines already used BUILD. `sw.js` CACHE stays a separate bump (it can't import); the two test pins (`now_v87`, `rename_migrate`) now assert CACHE === 'arsenal-pro-' + BUILD instead of a hardcoded version, and the e2e About check reads BUILD.
- **README (Sprint 2, A-6).** The Arsenal row said "a grid of your balls (picture and name, …)". The app ships no ball photos; tiles draw a coloured ball icon (`.ball-orb`). Now: "a grid of your balls (a drawn coloured ball icon and name, sortable; …)".
- Cache `arsenal-pro-v111` / BUILD `v111`.

## Null guard and stale Bowler Card banner — 2026-12-10 America/Chicago; offline build v110
- **Null guard (Sprint 2, A-4).** `pwText` / `pwPct` in `js/labels.js` (pack `code/upgrades.js` §2): null, undefined, NaN, Infinity, "" and the strings "null"/"undefined"/"NaN" render as an em dash. Applied to the Lane estimate line (pocket %, "was %", room left/right, and its aria-label) and the Bowler Card figure values.
- **Stale Bowler Card banner (Sprint 2, A-5).** `headline()` in `js/cc/card.js` fell back to "Score a game from Strike line to see your strikes and spares here." whenever there were no coach takeaways (takeaways need spare attempts or LaneTrax levels). A logged score without frames, or a practice-only night (practice is left out of the average), therefore kept the prompt. Now, when games are logged, the headline says the games are logged and when strikes and spares appear. No MutationObserver.
- New unit test `tests/data/guards_v110.test.mjs`. Cache `arsenal-pro-v110` / BUILD `v110`.

## Left-hand single source of truth — 2026-12-10 America/Chicago; offline build v109
- **Left hand (Sprint 2, A-2).** `ap_profile.hand` is the one stored handedness, read through `cc/hand.js`. Cause: the Me profile editor and the Ruby fill created an `entered` object without `entered.hand`, and the hand check treated that as "not set". So a Left saved in Me still showed in the editor, but the Me summary, the Lefty identity tag and the Strike line hand line said "Hand not set". Any explicit left/right now counts unless marked `handSource: 'default'`. Saving the Me editor confirms the hand it shows.
- **Migration.** Legacy copies (`pinwraith.profile.v1` from the code pack, `ap_prefs.hand`) fold into `ap_profile.hand` once and are removed; old profiles with `entered` missing `hand` are repaired. No second key.
- **One change event.** The existing store `profile` event (`setProfile`) is re-exported as `onProfileChange`.
- New unit test `tests/data/lefty_source.test.mjs`. Cache `arsenal-pro-v109` / BUILD `v109`.

## Brand-aware Arsenal search and Strongest sort fix — 2026-12-10 America/Chicago; offline build v108
- **Search (Sprint 2, P1-3).** Both Arsenal search boxes (My balls and the folded reference catalogue) now match brand + model name + core. Every query word must appear, ignoring case and punctuation, so "Storm" finds every Storm ball (the tile name drops the brand, which is why it used to find only Ice Storm), and "storm nova", "radical rattler" and "hy road" match. Model-only queries still work. Helper: `matchesQuery` in `js/cc/armory.js`.
- **Strongest sort (Sprint 2, P1-3).** Sorts by the app's oil-tag strength level 1-5 (`levelOf`, cc/rank.js), highest first. Balls with no data (or a non-numeric level) go after known levels; plastic / polyester spares go last.
- New unit test `tests/data/arsenal_search_sort.test.mjs`. JS budget 1,252,000 -> 1,253,000. Cache `arsenal-pro-v108` / BUILD `v108`.

## Trust and coherence — 2026-12-10 America/Chicago; offline build v107
- **Sync wording (Sprint 2, P1-1).** One sync statement, `SYNC_LOCAL` in `js/cc/protect.js`: "Saved on this phone only. Server sync is paused." By default nothing leaves this phone; sync runs only with a signed-in account or backup-code sync turned on in Me. The Log Book Lines empty state no longer promises "syncs to your other devices". The same statement is used for the Log Book line icon tooltip, the Me status default and the Strike line sync dot label. Shots note: "Shots stay on this phone only." `privacy.html` is left for the legal sprint.
- **One catalogue count and one brand count (Sprint 2, P1-2).** `catalogueCounts()` in `js/cc/addball.js` computes models (186), brands (15) and the reference set (22) from the catalogue data. Add Ball and Welcome show "186 catalogue/catalog models · 15 brands". Arsenal's reference section keeps its 22 models and labels them as a reference set ("22 of 22 reference models · 186 catalogue models · 15 brands") once "More: export, catalog reference" opens; the helper loads only then, so the cold Arsenal load is unchanged. The Strike line quick-ball "All 22" became "All"; Insights says "All 22 reference models have specs." New unit test `tests/data/trust_coherence.test.mjs`.
- Cache `arsenal-pro-v107` / BUILD `v107`, on top of live v106 (PR #45).

## Add-ball lookup times out with Cancel and catalogue fallback — 2026-12-09 America/Chicago; offline build v106
- **Add Ball (handoff Sprint 1, P0-1).** A hung maker lookup now stops after 8 s. While it runs, a shimmer and a **Cancel lookup** button show. On timeout, Cancel, or a failed request, a catalogue ball falls back to its own catalogue specs with the note "Live lookup did not finish, so the verified catalogue specs were used." A ball with no catalogue specs goes to the manual "Add by name" form, prefilled.
- **Welcome.** Fixed `openFam` being used without being declared (it broke `tests/foundation_smoke.py`).
- Cache `arsenal-pro-v106` / BUILD `v106`, on top of live v105 (PR #46). Do not merge without owner OK.

## Every suggested ball has a lane line — 2026-12-09 America/Chicago; offline build v105
- **Suggestions (roadmap P0-3).** Insights' example sets and the Arsenal "Fits" row now suggest only balls with a lane line (verified specs and a modelled cover). Hy-Road Pearl (the maker archive page has the name only) and Ice Storm (a plastic spare, no hook model) are no longer links in Insights; a spare shows as one line of text. Set titles no longer claim a ball count (3-ball, 6-ball). The House league set, now one ball, reads "Start with Rattler Big Bite; add your own spare." The Arsenal Fits row also stops offering Green Scout on light oil (cover not modelled). Nothing was guessed: no spec was added.
- **Lane with no model.** A ball with no lane line now shows a short picker of balls that have one, instead of a sentence only. The lane never renders without a ball.
- Build v105 on top of live v103. Cache `arsenal-pro-v105` / BUILD `v105`.

## Add a ball by name on Add Ball — 2026-12-09 America/Chicago; offline build v103
- **Add Ball (roadmap P0-2).** A "Not listed? Add by name" fold under the search, opened for you when the search finds no catalogue match. It is the Welcome tour's manual Add by name form, now shared (`js/cc/ownership.js`). Only the name is required; brand and weight are optional. The ball saves as Ready to bring, blank specs stay blank, and it is marked Unverified. Works offline.
- **Unverified tag.** Small neutral tag on the Arsenal tile and the ball page for balls added by name, including earlier ones from the Welcome tour.
- This build is v103 on top of live v101 (PR #43). PR #42 (Swap) is being rebased as v102. Cache `arsenal-pro-v103` / BUILD `v103`. Do not merge without owner OK.

## Bag row: pin, Swap, then ball; "aim" not "eyes" — 2026-12-09 America/Chicago; offline build v102
- **Bag row.** Keep is an icon-only pin (44 px; aria-label still says Keep <ball> in bag). Pin and Swap sit left of the ball, so long ball names no longer squeeze or overlap the Swap button.
- **Wording.** All text the bowler reads says "aim" instead of "eyes"; the Target control is labelled Aim. The light-miss house rule now says aim 1 board, the 2-and-1 move.
- Lands PR #42 (v100) on top of v101 (faster first paint, PR #43), merged from main without a rebase. Cache `arsenal-pro-v102` / BUILD `v102`.

## Faster first paint — 2026-12-09 America/Chicago; offline build v101
- **No visual change.** Lighthouse mobile (CI serving, medians of 3): Tonight 0.79 -> 0.87, Bowl 0.81 -> 0.87, Me 0.79 -> 0.90, Bag 0.86 -> 0.88, Learn 0.89 -> 0.94, Lane 0.83 -> 0.84, Results 0.82 -> 0.83, Welcome 0.85. Gate stays 0.80.
- **How.** The favicon is the Echo Stitch file instead of a 47 KB inline copy (the page is 3 KB, not 51 KB); route modules are hinted at once; Tonight loads the bag, advice, recap, drill and swap code only when there is an arsenal to show (returning visits still preload it); the web manifest is linked after the first paint; Me fills its extra cards after the first paint settles (about a second, below the fold). JS budget 1,238,000 -> 1,240,000.
- Cache `arsenal-pro-v101` / BUILD `v101`. Do not merge without owner OK.

## Swap shows every ball — 2026-12-09 America/Chicago; offline build v99
- **Swap sheet (Bag and Tonight).** Swap now lists every owned ball that is not in tonight's bag, except retired ones (deleted balls are already gone). Before, At the pro shop balls were dropped, and the spare row's Swap offered only other spare balls, so "Swap spare" could open an empty sheet. Groups: **Ready to bring** (a ball saved with no status counts as Ready), then **At home**, then **At the pro shop**. Each row has the ball's colour orb, its name and one short fit line. Picking an At home or pro shop ball swaps it in and marks it **Ready to bring**. The sheet's title and close button stay pinned while a long list scrolls. One shared sheet in `js/screens/status.js`.
- **Swap fit line.** On the spare's Swap, reactive balls now read "Hooks more than <spare> (<role>); better as a strike ball" instead of "Goes straighter: aim at the pins left.", and different balls get different lines from their catalog role. Balls with no published cover say the app can't tell.
- This build is v99 on top of live v98 (PR #40, `fc6ab1f`). Cache `arsenal-pro-v99` / BUILD `v99`. JS budget 1,237,000 -> 1,238,000 (measured 1,237,591). Do not merge without owner OK.

## Suggest a better ball — 2026-12-08 America/Chicago; offline build v98
- **Strike line: "Try <Ball>".** After the Strike line result paints, the app checks the owner's other Ready-to-bring balls with the existing engine, read-only (simulatePath, the locked engine, scoring and event-log zones untouched). Only when one is clearly better does one compact row appear below the result: the ball's orb in its own color, "Try <Ball>: likely a better pocket hit", a "model estimate" label and a 44 px **Use it** button that switches the ball and re-runs. Otherwise nothing is shown. It never ranks styles and adds nothing during active scoring.
- **Margin rule.** Metric: the Strike line's own strike call (entry within 0.7 of board 17.5 and entry angle 4–6°) plus how many of the six small misses still strike (speed ±0.5, revs ±20, laydown ±1; the same six as the engine's sensitivity). A ball is suggested only if it strikes and holds at least 4 of 6, and the ball on the lane either does not strike or holds at least 2 fewer.
- This build is v98 on top of live v97 (PR #39, `1eedb35`). Cache `arsenal-pro-v98` / BUILD `v98`. JS budget 1,231,000 -> 1,237,000 (measured 1,236,392); modules 129 -> 130 and SW precache 137 -> 138 for the new `js/cc/suggest.js`. Do not merge without owner OK.

## Look and feel — 2026-12-07 America/Chicago; offline build v97
- **Lit night.** Cards sit on a clearer surface ladder with a top-edge highlight and a soft mint light at the top of the dark field. Mint stays the action and active-tab color. Each packed ball and the ball-page hero pick up that ball’s own color. Stand and aim, and the packed count, use heavier tabular numerals. Rows, tiles and chips press slightly. Empty states get a quiet mint halo. Scoring gains no new motion. `prefers-reduced-motion` still turns travel off.
- This build is v97 on top of live v96 (PR #38, `68f9e20`). Cache `arsenal-pro-v97` / BUILD `v97`. Do not merge without owner OK.



## Ball page order — 2026-12-07 America/Chicago; offline build v96
- **Ball page.** Compact hero (orb, name, brand). Use when, Leave in the bag, and the oil-fit line share one card, with a full-width **Strike line** button and Compare under it. Reaction specs, the bowler's own data, then Predicted vs measured. **Where is it?** is a single 44 px button at the bottom (for example "Where is it: Ready to bring ›") that opens a sheet: Ready to bring, At home, At the pro shop, Retired. The segmented status control is no longer at the top. The "Physical owned ball · catalog model" line sits with that button.
- This build is v96 on top of live v95 (PR #37, `66770f3`). Cache `arsenal-pro-v96` / BUILD `v96`. CSS budget 95,200 -> 95,800 (measured 95,565). Journey ball baselines were refreshed from the 8e8a0d2 CI artifact after the 360×780 and 414×896 diffs were confirmed as the intended order, with nothing clipped or overlapping. Do not merge without owner OK.



## Phone text, add-ball, Strike line, contrast — 2026-12-06 America/Chicago; offline build v95
- **Phone text.** Body is 16px and secondary 14px (were 15 and 13). `text-size-adjust` is set with both prefixes, `html` is `font-size: 100%` so OS scaling still applies, labels no longer shrink to 10px under 420px, and buttons, chips, and titles wrap instead of clipping at Large / 1.3×. Inputs are at least 16px. `touch-action: manipulation` on html, body, and controls stops iOS double-tap zoom; pinch-zoom stays (`user-scalable` is not locked).
- **Add-ball.** Tapping a result and Add stays on the page with **Added ✓**, an Open / Undo toast above the docks, and an arsenal count. New balls default to **Ready to bring** (`inBag`; was At home / `benched`). Missing RG, differential, layout, weight, or surface is named with a one-tap fix — never a bare "not ready."
- **Strike line.** One name everywhere (the old "Find my strike line," "Put on lane," and "Targeting" labels are gone). Arriving on or picking a ball on Strike line auto-runs the existing search (`simulatePath` unchanged) and shows **Your strike line: stand X, aim Y**. **Re-check** appears only after a manual move or a ball or condition change (including miss size). The 360 "Use stand…" row no longer overlaps the sticky dock.
- **Ball page.** Order is identity and status, when to use, the Strike line button, reaction facts, the bowler's own data, then predicted vs measured last.
- **Tonight's bag.** A simulated panel kept option A: mint-tinted surface and a 4px mint left accent, packed-ball orbs visible, WCAG AA. Options B and C were removed.
- This build is v95 on top of live v94 (PR #36, `5074669`). Cache `arsenal-pro-v95` / BUILD `v95`. Journey visual baselines were refreshed from the 975c2e5 CI artifact after the 28 diffs were confirmed as the intended type, bag, ball-page, and Strike line lift, with nothing clipped or overlapping. Me's first paint no longer waits on the community, Ruby, game-total, or feedback modules (they still load right after, with every control intact) so Lighthouse performance can stay at the 0.80 gate. Do not merge without owner OK.



## Fix Swap — 2026-12-06 America/Chicago; offline build v94
- **Swap on tonight's bag** (including the spare row) was offering hook balls for the spare, which could replace Ice Storm and label a reactive ball "Spares". The spare row now only lists other spare balls, grouped **In my bag** then **At home**, each with a one-line effect, or a clear empty state when there is no other spare. A hook-ball swap for the spare is a no-op. Selection still persists on the saved bag.
- **Shake it up / Suggest a bag** subtitles now stack under the title so "Applies now" is not truncated. Swap and Keep on bag rows are 44 px targets in a one-line grid.
- This build is v94 on top of live v93 (PR #35, `3365d46`). Journey bag baselines at 360×780 and 414×896 were refreshed from the CI artifact for the intended Shake/Suggest subtitle stack and 44 px Swap/Keep grid. Do not merge without owner OK.


## Adjustment note wording — 2026-12-05 America/Chicago; offline build v93
- Chip and placeholder wording is now the bowling-correct **"2 boards left"** / **"2 boards right"** (was "2 left with feet" / "2 right with feet"). No other behavior changed.
- This build is v93 on top of live v92 (PR #34, `3a18ece`). Do not merge without owner OK.


## League-night series export and adjustment notes — 2026-12-05 America/Chicago; offline build v92
- **Series export** is on a log-book night recap: Download series (CSV) and Print series. The sheet lists the date and center only when known, each game's score and frames, series, average, balls used if logged, and handicap only when it is a league night with an average set. Blanks stay blank. CSV reuses the existing exporter. File only — no LeagueSecretary login or API.
- **Adjustment notes** are a short note (moves like "2 boards left", a ball change, speed, or free text) tied to that night and optionally a game or frame. Add them from the night recap, after a game ends, or from the Night saved card — never during scoring. They show on the recap and in the Log book Notes tab, and they go out with the export. Saved under `ap_adjnotes` (and a copy on prefs so a backup includes them).
- This build is v92 on top of live v91 (PR #33, `0fea304`). Do not merge without owner OK.


## Tournament prep card — 2026-12-05 America/Chicago; offline build v90
- **Tournament prep** is a pre-event card at `#/prep`, two taps from Bag or Me (Tournament prep on the Bag screen and in Me › Your data). It shows the event name, date, center and pattern only when you set them or they are already in your history — a blank stays blank, and the app never invents a pattern length, oil shape or a center. A suggested 6-ball bag (plus a spare) comes from the existing bag advisor, care due is listed for that bag, and the USBC Rule 18 wording already on Bag is reused. The packing checklist (shoes, tape, towel, grips, rosin, shammy, cleaner, plus anything you add) and the event itself are saved under `ap_prefs.preps`. Recent form is the last finished games from the log book. Not on the scoring pad. Works offline.
- This build is v90 on top of live v89 (PR #31, `815a956`). Do not merge without owner OK.

## Predicted vs measured panel — 2026-12-04 America/Chicago; offline build v89
- **Predicted vs measured** sits in the log book and on an owned ball. When a session or ball has imported Ruby sensor shots, the panel shows the model's rev rate, speed, breakpoint and entry next to your measured averages, the difference, and one plain takeaway. With no Ruby shots it points to Import Ruby CSV. Read-only: it never auto-calibrates or writes your profile.
- This build is v89 on top of live v88 (PR #30, c5a05f7). Do not merge without owner OK.
- Performance budget: JS 1,170,000 -> 1,183,000 (measured 1,180,768); CSS 90,200 -> 90,800 (measured 90,642); modules 125 -> 126; precache 133 -> 134 (`js/cc/predmeas.js`). See docs/PERF_BUDGET.md.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache `arsenal-pro-v89`.

## Catalog colourways and TBD re-check — 2026-11-29 America/Chicago; offline build v88
- **Search no longer lists every Ice Storm, TZone or Viz-a-Ball colourway as a separate first-class hit.** You get one family row, then pick a colourway. Hy-Road models stay separate. Typing a colourway name still finds that exact ball.
- **Unverified specs were re-checked and left unverified.** Hy-Road Pearl, Solid, X and 40, and Rack Attack, still have no printed RG/diff on a maker page, an archived maker page, or Wikipedia. Nothing was invented. Viz-a-Ball and TZone rows that already omit RG stay TBD.
- This build is v88 and should merge after PR #27 (v87) and PR #26 (v86). Do not merge without owner OK.
- Performance budget: JS 1,138,500 -> 1,143,500 (measured 1,141,403); CSS 89,600 -> 89,900 (measured 89,666). No new module or precache entry. See docs/PERF_BUDGET.md.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache `arsenal-pro-v88`.


## Now-phase UX, brand and QA — 2026-11-29 America/Chicago; offline build v87
- **Welcome asks for ball weight** (12–16 lb or Unknown). Unknown is stored as unknown, not assumed 15. You can set or clear weight on the ball page.
- **Suggest a bag** still previews first; **Shake it up** still applies now, and says so.
- **Account and restore copy** is in plain language. Signed-in backups read "On this phone and in your account."
- **Accidental double taps** on scoring buttons are ignored for 400 ms, with a status line and nothing added to the pad.
- **A 300** earns a quiet card after the game (Ball Key Echo, a large 300, Continue). Never mid-scoring. Locked after a simulated ten-person review.
- **The PinWraith emblem appears in the app:** Ball Key Echo beside the welcome wordmark, Echo Stitch in the header. Locked the same way.
- **The usage opt-in no longer covers the Which-hand card.**
- **Tonight / Armory leftovers** cleaned up (Arsenal headers, Bag / Arsenal / Strike line / Log book shortcuts, "Scored in PinWraith").
- **J08 test flake:** aborted script and stylesheet requests during navigation are ignored.
- This build is v87, on top of PR #26 (v86 Ruby CSV import, now on main). Owner approved the merge on 1 December 2026.
- Performance budget after merging v86: JS 1,158,000 -> 1,165,000 (measured 1,163,735); CSS stays 89,800 (measured 89,658); modules 124 -> 125; precache 132 -> 133 (`js/data/ruby.js` plus v87 `js/cc/scoreui.js` and `icons/echo-stitch.svg`). See docs/PERF_BUDGET.md.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache `arsenal-pro-v87`.


## Ruby sensor CSV import — 2026-11-29 America/Chicago; offline build v86
- **Import Ruby CSV** from Me (or Me → Import a file → Import Ruby CSV). The file is read on this phone; nothing is uploaded. Preview shows sessions, unique shots, the date range and averages (speed, revs, tilt, rotation, PAP) before anything is saved.
- Overlapping exports are deduped on Date/Time + Session Start + Shot, so bringing in a later file that contains an earlier session will not double-count shots.
- Ruby ball labels (nicknames such as Yea or Next) stay unmapped unless you choose an arsenal ball. Storm Super Nova is offered only as a suggestion and is never applied automatically. Your mapping is remembered for the next file.
- After import, Me › Bowler profile shows a Ruby sensor summary. **Use these as my profile numbers** is opt-in and fills speed, an exact (not slider-rounded) rev rate plus the optional low/high range, tilt and PAP.
- LaneTrax: the existing Me › LaneTrax report importer was checked against a real 15 November 2026 session report (56 shots). It reads the report correctly; no parser change. Unusual printed ranges in that report (Entry Board 101.0, Hook Boards 83.4) match the PDF text and are kept as printed.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache `arsenal-pro-v86`.

## Alpha test fixes — 2026-11-29 America/Chicago; offline build v85
- **Delete account with a wrong password keeps you signed in.** It says "Wrong password. Nothing was deleted. Try again." and clears the field for a retry.
- **Sign-in tells a sleeping server from a wrong password.** A 5xx or timeout says "Server waking up, try again in a moment." with a Try again button.
- **Delete a ball** from its page (confirm, then Undo). It leaves the Arsenal and every bag and syncs; games and lines keep its name.
- **Exact rev rate** (any whole number 100–600) next to the slider, plus an optional low/high range. Axis tilt must be a number; PAP is marked as an optional note.
- **Log book dates use your local day**, so a 7 pm league night is "tonight", not "last night".
- **Optimize explains** why its line differs from the Strike line start. Laydown and Stand (feet) are named the same everywhere.
- **Bag:** Ready to bring balls are packed before At home ones; no more "Bring 3 of 2 owned"; a plastic spare ball is never offered as the ball for when it hooks early.
- **Catalog:** personal notes removed from shared catalog entries; unverified specs stay TBD.
- Feedback says to pick Bug, Idea or Praise; the recovery key cannot be lost by closing its sheet; downloads are named `pinwraith-…` with the date (older `arsenal-pro-…` files still restore); the lane chart's FEET label no longer covers a number; Foul on says it records a foul.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache `arsenal-pro-v85`.

## PinWraith brand lock — 2026-11-29 America/Chicago; offline build v84
- **Casing is PinWraith** (capital W), locked 29 November 2026. User-facing strings, titles, the manifest, meta/OG tags, Privacy and Terms, the README, owner-kit drafts, the QR card, share text and API copy use that spelling. Persistence keys, the repo name, the GitHub Pages URL and the API origin stay `arsenal-pro` as on 28 November.
- **Emblem is Ball Key Echo**, a pin in negative space with an echo on a mint disc. Shipped from `tools/brand/mark.svg` (official art: `v7/svg/v7-1-ball-key-echo.svg`). **Echo Stitch** (`tools/brand/mark-small.svg`, v8 Variant A) is the favicon, any size at 29px or smaller, and the merch/embroidery cut (2 inches or larger). `python tools/brand/make_icons.py` writes the 192/512, maskable 512, apple-touch 180, favicon and splash.
- **Lines.** Tagline `SLOGAN`: "Quiet approaches. Known angles." (About, welcome, kit card, share, splash). Short descriptor `SHORT_LINE`: "Nothing Unfinished." (manifest and meta/OG descriptions, README), with "Free. Works offline." kept where that fact is needed.
- **Default dark look** aligned to the emblem: field `#0B0F0D`, accent mint `#3FE0B0` / ink `#7EE0C8`. Pine & Brass, Maple & Copper and Night Pocket stay selectable. Contrast re-checked for every look × mode.
- Brand guide and launch plan: `docs/brand/BRAND_GUIDE.md`, `docs/brand/LAUNCH_BRAND_PLAN.md`. Real-people 5-second test kit: `docs/owner-kit/brand-test/` (drafts only; nothing posted).
- Visual baselines were updated intentionally for the new mark, chrome, title and tagline.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache stays `arsenal-pro-v84` (this release was not yet deployed).

## PinWraith rename, default look and icons — 2026-11-28 America/Chicago; offline build v84
- **The product name was locked as Pinwraith** on 28 November 2026 (scored 23.55/30, clean on all seven checks on 27 November). Casing was later locked as **PinWraith** (29 November; see the entry above). The repo name, the GitHub Pages URL and the API origin are unchanged. Historical docs keep the name as of their date.
- **Your data stays put.** IndexedDB is still `arsenal-pro`, localStorage keys are still `ap_*` / `ap_v1_*`, backups still write `app: "arsenal-pro"` and still download as `arsenal-pro-backup-v1.json`, and the service worker cache is `arsenal-pro-v84` (same prefix, so v83 caches are cleaned on activate). A unit test proves a v83-shaped backup still loads. Offline cache is v84.
- **New default look: PinWraith** (dark mist, bone pin, spectral mint). Pine & Brass, Maple & Copper and Night Pocket stay in the Look picker; an explicit Pine pick keeps the v79–v83 tokens. An older install that never picked a look lands on PinWraith.
- **New icon and launch image**, drawn on the box from paths only (no third-party fonts or scripts). CSP is unchanged.
- **Emblem: Sweep**, a pin crossed by a ribbon of smoke (owner-locked). Shipped from `tools/brand/mark.svg` (official art: `v2/emblem/svg/v1-full.svg`); one command (`python tools/brand/make_icons.py`) writes the 192/512, maskable 512, apple-touch 180, favicon and splash. `SLOGAN` in `js/ui.js` stays blank until the owner locks a line.
- Visual baselines were updated intentionally for the new default look, title and icon (see docs/DECISIONS.md).
- simulatePath unchanged; equivalence 7500/0; no locked file changed.

Versions follow [Semantic Versioning](https://semver.org). The offline build id (`arsenal-pro-vNN` in `sw.js`, shown in Me › About) changes with every deploy.

## Feedback without testers: a one-time opt-in offer, funnel counts, Share the app, no theme flash — 2026-11-22 America/Chicago; offline build v83
- **The app asks once whether you'll help.** After your first packed bag (a quiet 7-second toast with a Choose button) or after a 4 or 5 on the post-game question (a small sheet), never during a game and never again after that. The sheet explains both switches in plain words; *Turn on both*, *Crash reports only* and *No thanks* are equal buttons. Both stay off until you tap.
- **Me › Feedback:** *Share the app* (your phone's share sheet with the public link, nothing else) and *Help improve it* (the same sheet; hidden once both switches are on).
- **Activation funnel (opt-in totals only):** counts turned on, first bag packed, first ball added, first Optimize, first finished game, plus balls added, installs and shares. Nothing from before the opt-in is sent. New counts wait on the phone until the API is updated, so nothing is lost whichever ships first.
- **No more flash of the default look** for Maple, Night or Light: a 1.9 KB same-origin script applies your saved look, mode and text size before the first paint (CSP unchanged, precached).
- Plan for the next three weeks: `docs/NEXT_PHASE_PLAN.md`. Owner-posted drafts and a printable QR card: `docs/owner-kit/`.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache is v83.

## Speed: My Team opens at once, a lighter front door, faster ball search — 2026-11-21 America/Chicago; offline build v81
- **My Team opens from this phone first.** The last synced team paints at once (about 0.2 s, was 5.5 s with a slow or waking server), with "Updating…" until the server answers; buttons that need the server stay disabled until then. The team list and the team view are fetched together (was one after the other), so a fresh team arrives in one round trip instead of two.
- **Moderation never blanks the screen.** Hide, Show again, Delete a note, Dismiss a report and the rest keep the current team on screen and swap in the new one when the server answers (the screen used to go blank for the whole wait, about 10 s across a Block and a Hide on a slow connection). **Block and Unblock** are private to this phone, so they now repaint from the phone with no server call (0.4 s, was 5.7 s).
- **Bag (front door) loads less.** `#/bag` loads only the bag builder; it used to load the Arsenal screen too (8 modules, ~53 KB less JavaScript on a cold open). Lighthouse mobile, Bag: 0.89-0.90 -> 0.92-0.93; Arsenal 0.90-0.91 -> 0.92-0.93; Team 0.88-0.90 -> 0.90.
- **Route preloads are exact.** Each screen's preload list is now its real import list (Arsenal, Bag, Team, Me, Results, Tonight, Welcome), checked by a unit test so it cannot drift. Lane and Target keep their shorter v80 lists because the full list measured slower there.
- **Add a ball search is about 3x faster per keystroke** (median 17.8 ms -> 5.5 ms at 4x CPU): brand keys and each ball's normalised name are computed once instead of on every keystroke and sort comparison. Results are identical (checked on 24 queries against v80).
- The service worker resolves its precache paths once instead of on every request.
- simulatePath unchanged; equivalence 7500/0; no locked file changed. Offline cache is v81. Server side (proposal only, not deployed): arsenal-pro-api PR #8 lets the browser revalidate an unchanged team (304, no body).

## Privacy and Terms, My Team moderation, faster first paint — 2026-11-13 America/Chicago; offline build v80
- **Privacy and Terms pages.** Plain-language `privacy.html` and `terms.html`, linked from Me › About and from the first screen (one line, nothing blocks you). They say what stays on your phone, what goes to the server and only if you choose it, that there are no cookies, ads or analytics, who hosts the app (GitHub Pages, Render), how to export and delete, and a children note. **Both are drafts for an attorney to review and carry yellow blanks** (operator name, contact email, effective date, governing law, age rule, backup retention). They work offline.
- **My Team moderation.** *Report* can now name the shared item (card, bag, counts, tags, badge). *Block* hides a teammate and their notes on your phone only; it asks first, can be undone, and the server is never told. For the secretary: *Hide* / *Show again* on a bowler or a note (confirm, then Undo in the toast; nothing is deleted), and *Remove* now says it cannot be undone. A hidden bowler sees a plain notice. Hide and the item picker appear only when the server reports moderation v2, so an older server shows exactly what you had before. Server side: arsenal-pro-api PR #7 (not deployed yet).
- **Speed.** Lighthouse mobile, Tonight and Bowl: 0.86-0.87 in 10 of 10 local runs (was 0.78-0.87). One stylesheet instead of two, the favicon is inline, the first paint no longer waits on the pattern list or sync, and the preload list is exactly what the first screen needs. Details in docs/PERF_BUDGET.md.
- simulatePath unchanged; equivalence 7500/0; no locked zone changed. Offline cache is v80.

## Looks: Pine & Brass, Maple & Copper, Night Pocket, and a new icon — 2026-11-13 America/Chicago; offline build v79
- **Pick a look.** Me › Appearance now has **Mode** (Dark, Light, Auto) and **Look** (three cards that show their real colors). Bag › Me › a look is 2 taps. The pick is remembered on the phone and works offline; nothing is sent anywhere.
- **Default: Pine & Brass**, the dark green and gold you already have. If you never open the picker nothing changes except the app icon. The light look got small contrast fixes (darker gold and grey text, a darker green for "good") so every text pair passes WCAG AA.
- **All colors are tokens** in one file, `css/theme.css`. The Lane view, pin deck, share cards, Play sheet and the phone's status-bar color follow the look.
- **New app icon and launch image.** A brass ball about to meet a cream pin on a pine tile, drawn from plain shapes (no font), rendered locally for 192, 512, maskable 512 and the iPhone home-screen icon. One iPhone launch image (390x844 @3x).
- Not done: other iPhone launch sizes, icons for the other two looks, a per-look typeface. Team prompt and findings: docs/BRAND_BRIEF.md, docs/BRAND_TEAM_FINDINGS.md.
- simulatePath unchanged; equivalence 7500/0. CSS +2,174 B net (budget 85,000), one more precached file.

## The Lane view is the strike page, with Optimize — 2026-11-12 America/Chicago; offline build v78
- **One screen.** The Strike line tab button ("Your strike line ›") opens the **Lane view**. The v76 strike line page is retired from navigation (`#/strike` redirects to `#/lane`; the code is kept, see docs/CUTS_V73.md #22).
- **Optimize.** One big button on the Lane view runs the Forgiving sweep from the line on the lane, puts the best stand and target on the lane (the line ends at the pocket) and shows an estimate chip: pocket % against the line it replaced, miss room left/right, and **Undo**. If nothing beats your line it says "Already your best line". Miss size stays in Details (default Auto). No strike % is shown.
- The Lane view now fits one screen at 360x780 and 390x844 with the safe area: lane picture, pin deck, stand/aim, Optimize and the miss buttons. Conditions, quick-switch balls, entry/angle/break, margin, skid/hook/roll and the miss size are under one **Details**. The one-time "Which hand?" question is one row here.
- simulatePath unchanged; equivalence 7500/0. Perf budget: the Optimize tap replaces the old strike-finder rows.

## Add a ball checks more legal sources — 2026-11-12 America/Chicago; offline build v77
- **Find a ball: one legal source chain.** Once a name is picked, the lookup tries the maker's page, then a saved (Wayback) copy of it, then the USBC approved list (approval date only), then allowlisted public pages that republish the spec table. The four banned sites are never read. Each value shows where it came from; anything not from the maker's current page is flagged "check against the box"; nothing is saved until you tap Add. Needs the matching API release (arsenal-pro-api PR 6, live).
- **Fix:** older Storm pages with 10 to 16 lb panels no longer show the 10 lb numbers as the 15 lb ball's RG and differential.
- Catalogue unchanged (spec_fill.json / still_missing.csv are research output only). Details: docs/SPEC_FILL_2026-11-12.md.

## One strike line screen, optional Forgiving line — 2026-11-12 America/Chicago; offline build v76
- **One door.** The Strike line tab has one button, **Your strike line ›**. The separate "Lane view ›" button is gone; the Lane view is the visible **Adjust ›** button on the strike line screen (3 taps from Bag; nothing deleted). Review: docs/STRIKE_LINE_REVIEW.md.
- **Forgiving line (optional).** On the strike line screen a **Standard | Forgiving line** switch. Forgiving sweeps stand and target, throws each 200 times with small random misses (arrows, laydown, speed, rev) through the unchanged engine, and picks the line that reaches the pocket window most often, then shows the **miss room** (boards you can miss left/right) labelled an estimate. If Standard is already the best it says so. Miss size is adjustable in Details (Auto, 1, 1½, 2, 3 boards). The choice is remembered. No strike % is shown.
- Example: Rattler Big Bite, ±1 board miss: Standard 30% -> Forgiving 42% pocket.
- simulatePath unchanged; equivalence 7500/0. Perf budget gains a Forgiving sweep row (150 ms at 4x CPU; measured about 43-60).

## Performance and cleanup pass — 2026-11-12 America/Chicago; offline build v75
No screens, wording or saved data changed; simulatePath unchanged, equivalence 7500/0. Measured at 4x CPU throttle on 50 balls / 500 games (docs/PERF_LEARNINGS.md):
- **Scoring tap to painted 584 -> 130 ms**, Log book render 1,648 -> 454 ms, Strike line screen 977 -> 264 ms, game page 485 -> 245 ms. Cause: the split check was recomputed for every first ball on every redraw; it is now memoised (all 1,023 leaves tested equal to the old rule).
- Owned balls are registered once per new projection instead of on ~150,000 lookups; `legacyLineKey` no longer scans every owned ball per ball.
- Tried hinting every route's static module closure with `modulepreload`; Lighthouse got worse (Log book 0.96 -> 0.88), so it was reverted and does not ship.
- New: opt-in local perf marks (`?perf=1`, no network), profiling tools in `tests/perf/`, a budget gate `tests/perf_budget.py` with `docs/PERF_BUDGET.md`, the service-worker precache test, `docs/TECH_DEBT.md`, `docs/REMOVED_LOG.md` (5 proven-dead functions removed), `docs/PERF_LEARNINGS.md`.

## Arsenal grid — 2026-11-12 America/Chicago; offline build v74
- **My balls is a grid**: 3 tiles across at 360-414 px, each only the ball picture (our own preview) and its name. A kept ball has a small pin badge in the corner.
- **Tap a ball, get everything**: the ball page now opens with **Keep in bag** (on/off), then Record (layout, surface, games logged, best game), specs open, status incl. Retired, edit and the surface log. Arsenal then ball is 2 taps; pinning is 2 taps.
- **One Sort control** next to the search: Name, Brand, Strongest to weakest, Newest, Most used. It is remembered.
- Shelf view, milestones and Old Friends are still one tap below. Arsenal screen: 70 → 45 words, 27 → 18 controls, 1020 → 884 px. See docs/CUTS_V73.md (#16-19). simulatePath and saved data unchanged; equivalence 7500/0.

## Bag first, 30-second test — 2026-11-11 America/Chicago; offline build v73
- **Bag** opens with tonight's bag and the oil/lane (Oil & lanes ›, a Lane condition switch), then compact rows (name, role, Swap, **Keep**), Bring, **Shake it up** / Suggest again and Pack. Pack is visible without scrolling. The Tonight/All switch is gone; `#/bag?view=all` opens Arsenal.
- **Keep in bag**: a one-tap on/off toggle (pin icon, aria-pressed, 44 px). Kept balls stay through Bring changes, Suggest again and Shake it up ("Kept: stays when you repack, change Bring or shake it up.").
- **Shake it up**: a random but sensible bag of the same size from balls that are ready or at home. It keeps kept balls, the spare and at least one ball with modeled specs, differs from the current bag when it can, shows In/Out, and has **Undo**.
- **Find my strike line** is its own screen (`#/strike`): a lane picture from stand to target to breakpoint to the 1-3 pocket (1-2 for left-handers), four tiles (stand, target, breakpoint, ball), an "estimate" tag, **Use this line**, and one Details.
- **Compare** draws each ball's line fitted to the pocket (labelled estimate). The table still compares the same line.
- **Arsenal** starts with a search box and one row per ball with Keep. Shelves, milestones, Old Friends, the catalogue and Export are one tap away. **Log book** starts with stat tiles; Bowler Card, Wrapped and CSV are under More.
- **Score page** fits one screen at 360x780 and 390x844 (the step ladder and read are under "Ball change, read and details").
- **Page top**: every route opens at the top (manual scroll restoration). The safe area goes through `--sat`/`--sab`. The ball hero is 44 px (was 96). The title and first content are never under the header (tested).
- **Specs**: "TBD" is now a quiet "not published". 13 Epic rows have RG/diff from the maker. 900 Global Sublime was added from bowlinglife.eu (flagged secondary, not the maker). RG/diff gaps on non-plastic balls went from 23 to 10.
- **Add a ball** lookup: a miss is a card with Retry, the maker page or maker search, and typed specs. An API companion (arsenal-pro-api PR #4) adds a maker-site search fallback.
- Clutter audit: 1105 → 337 words across the six spine screens. See docs/CUTS_V73.md. simulatePath unchanged; equivalence 7500/0; routes and saved data unchanged.

## Strike finder before scoring — 2026-11-11 America/Chicago; offline build v72 (first live build of the product spine; v71 never deployed)
- Strike line (`#/tonight`): **Find my strike line ›** is now the primary button, right under the start line, with **Lane view ›** beside it. **Start bowling** follows as a plain button after Stand · Aim and Who's bowling. The one-time hand question sits under Start bowling.
- Tonight's bag on Strike line folds its rows under one line of ball names (tap to open; Swap is inside). Pack these N and Bag builder stay visible, and the Bag tab is the full builder. League Strike line is back under the 1110 px budget (930), so the 1150 px exception from v71 is reverted.
- Evidence: `/workspace/t119-evidence/04-strike-finder.png` (360 px). Routes and saved data unchanged; equivalence 7500/0.

## Product spine — unreleased (2026-11-11 America/Chicago; offline build v71)
- Four tabs in the order a bowler uses them: **Bag · Arsenal · Strike line · Log book** (were Building · Bag · Results · Learn). The Bag is the front door. No hash, an unknown hash, `#/building` and a finished or skipped welcome all land on `#/bag`. A new profile starts empty there with Find my balls.
- **Arsenal** is its own tab at `#/arsenal` (the Armory). `#/bag?view=all` still opens it. Ball, add-ball, compare, insights and sheet sit under it.
- **Strike line** (`#/tonight`, formerly the Building) adds **Find my strike line ›** (opens Targeting and runs Find) and **Lane view ›**, one tap each, under Start bowling. Lane and Targeting highlight the Strike line tab. The game page's leave button reads **← Strike line**.
- **Log book** (`#/results`): End night lands here (`#/results?night=<id>`) with the Night saved card and the once-per-night share offer (Not now). `#/tonight?night=<id>` still shows the card.
- The Bag shows **Back to the game · game N** while a night is open.
- Learn left the tab bar. **Me** opens with a Learn card: word search, Learn, Glossary, Oil patterns. Help "?" is unchanged.
- Three-click rule: every core action is at most 3 taps from each spine screen, measured by the new `tests/product_spine.py` (worst case 3). Exceptions are in docs/PRODUCT_SPINE.md. Routes and saved data are unchanged; equivalence is 7500/0.

## Building/game follow-up + 404 catalog gaps — unreleased (2026-11-11 America/Chicago; offline build v70)
- Lane and Targeting opened from the game page stay in the game: no tab bar/rail, Help, Me or first-visit tour, and one **← Game** button back to the pad. Opened from the Building or Learn they keep the tab bar. Routes and saved data unchanged.
- The once-per-night share offer after End night is recorded when shown; **Not now** removes it and reopening the return page never brings it back. Native share sheet only.
- 13 catalog rows for the balls whose maker URL 404'd on 2026-11-10: Storm Phaze III, Phaze V, PhysiX, Summit, !Q Tour Edition; Roto Grip Idol; Brunswick Prism Solid, Prism Hybrid, Prism Warp, Prism Warp Hybrid (makers' live pages under new URLs); 900 Global Zen, Honey Badger and Roto Grip Hustle Ink (Wayback copies of the maker's own page, `specStatus: "archive"`). Facts only, source URL + 2026-11-11 read date each; no generic "Prism"; Honey Badger has no printed RG/diff, so they stay "spec TBD". The generator now accepts `archive`, Wikipedia-only `secondary` (with attribution) and name-only `community` rows, and still rejects bowlingballvideos, bowwwl, bowlingball.com and BowlingThisMonth. Existing rows, `simulatePath` and the engine baseline unchanged (equivalence 7500/0).

## Home = the Building, scoring = the game — unreleased (2026-11-10 America/Chicago; offline build v69)
- Home is **the Building** (`#/tonight`); scoring is a focused **game page** (`#/bowl`) with no tab bar, Help or Me, and a ← Building button. Tabs: Building · Bag · Results · Learn. End night returns to the Building with a Night saved card and a once-per-night native share. Deep links and saved data unchanged; `#/building` and `#/game` alias the two. See docs/HOME_GAME_FLOW.md.
- Search lists every catalog match for a partial name (Hy-Road 5/5, Rattler 4/4, Phaze 3/3; II = 2, case and hyphens ignored). A second physical copy sits under the ball it copies.
- 7 maker-sourced catalog rows (Phaze II, Phaze 4, Phaze AI, Attention Star, Black Widow 3.0, Purple Pearl Urethane, Venom Shock), source URL + read date each; existing rows and the engine baseline unchanged (equivalence 7500/0).
- Packing is additive: Bring adds (never swaps a ball out), Bring N fills to N and lowers without dropping the last ball with specs, Suggest again never shrinks to one ball. The `inBag` status now reads "Ready to bring"; the Bag says plainly what tonight's bag is.

## Reviewed local recovery — unreleased (2026-11-08 America/New_York EST; offline build v68)
- Add a separate explicit local-only modern-backup review: validated supported preferences/saved aims and nonempty saved-line/surface/note mirrors, per-value conflicts defaulting to this phone. Non-conflicting physical copies/layouts/games remain additive; no specs or engine changes.
- Persist a private before-state checkpoint and sync hold before applying. Offer guarded append-only Undo, including interrupted apply/Undo repair after reload. New events/queued writes/settings edits block Undo rather than roll them back; explicit Keep preserves current edits and ends Undo. Retain checkpoint history; locally undone event IDs are not silently resurrected.
- Strict durable mirror writes, commit-boundary guards, honest unsupported-field/single-tab/full-phone limits, pending-account/review checks and visible same-account last-write-wins/export protection. Nothing stages/uploads/rebinds an account or backup-code destination. Review targets are 44px and disclosure/focus survives a choice.
- Companion API3 patches only supported body-parser1.20.8→1.20.9 in the lockfile; audit HIGH1→0, isolated hosted PostgreSQL61/0. No production configuration/secrets change or deployment.
- PWA beta candidate only, not public/native launch approval; see RELEASE_READINESS and LAUNCH_FOUNDATION_VALIDATION. No merge/deploy/spend/live DB/account operations.

## Recovery validation + cold-start repair — unreleased (2026-11-07 Europe/Zurich; offline build v67)
- Load only common/selected-route modules up front, defer profile-edit/catalog code until requested and start bulk offline caching after the actual first paint. Preserve unchanged Me privacy text/focus through hydration; no content hiding or Lighthouse budget changes.
- Fail closed on unsupported backup/event schemas, unsafe object keys, stale previews and nonempty legacy mirrors needing reconciliation. Account exports/settings/pending recovery archives are explicitly not full-phone Import formats; automatic restore Undo remains unsupported.
- Initial account recovery reads its bounded stream before any new upload. Conflicting facts/mirrors stage privately with original-data checkpoint and source archive; cursor/data/destination stay unchanged, no override/rebind/wipe. Signout remains authoritative through checkpoint waits. Normal established same-account sync remains event-based LWW, not a full conflict-review/workspace system.
- Run cumulative stacked PR journey/Lighthouse checks rather than treating older red branch checks as current evidence. Companion API2 adds only explicit synthetic fixture tooling/CI and passes hosted PostgreSQL60/0; local PostgreSQL remains blocked and inherited dependency audit is a separate no-ship gate.
- Keep backup scope notes visible as information, not false checksum/preservation warnings; real conflicts still block. Remove the transient unnamed account-export link from the accessibility tree.
- Engine/catalog/equivalence fixture unchanged. No merge, deploy, live accounts/DB, paid changes or launch/legal/store approval.

## Launch recovery hardening — unreleased (2026-11-07 Europe/Zurich; offline build v66)
- Full Ball titles wrap on narrow phones; long copy names stay contained. Existing clipping/44px probes retained, no scoring extras.
- Backup restores block checksum/ID conflicts and replacement of existing facts, retain a before-data checkpoint and recheck at append. Preview includes current-backup download and honest Undo/preferences limits; ambiguous recovery is blocked, not silently merged.
- Signout/cancellation supersedes pending authentication; stale account/sync401 cannot clear a newer session. Local synthetic regressions only; existing single-account privacy boundary retained.
- Added current release gates, dependency order, sourced database preservation/cost options and precise inherited CI diagnosis. No verified DB deadline, merge/deploy/spend or live changes; engine/catalog/baseline untouched.

## Launch foundations Phase 1 — unreleased (2026-11-06; offline build v65)
- New installations start with zero owned balls. Search the shared catalog locally, filter brands, review multiple physical copies and save; skip/manual unknown models remain available. Adding is not packing: start an empty bag and explicitly Bring chosen balls.
- Distinct copy names, layouts/surface notes and saved lines resolve by physical ID; no arbitrary attribution of old model-only history to duplicate copies. Unsupported specs remain unmodeled.
- Backed-up versioned legacy review is append-only, retryable and undoable; explicit older bags and all histories remain. Personal profile fields default unknown, not the owner's values.
- Local-only sync by default; keep-data signout/expiry never falls back to a backup code. Legacy private dual-writes removed. One private account history per browser; foreign account switching is safely blocked, not yet a complete multi-account feature.
- Honest local/retention/server acknowledgement and file recovery wording; no permanent-safety promise. Cold-load Insights and quick-reload physical selection repairs. Atomic offline shell v65; engine/catalog/equivalence fixture unchanged.
- Validation explicitly retains one inherited Ball-title ellipsis flow-probe failure and unrun human/device gates; no blanket all-green/launch-ready claim.
- Reusable CEO/team brief, fresh source audit and technical validation in `docs/TEAM_PROMPT_CEO_LAUNCH.md`, `docs/LAUNCH_FOUNDATION_AUDIT.md`, `docs/LAUNCH_FOUNDATION_VALIDATION.md`. PWA beta foundations only, not a launch/store readiness claim.

## Prior unmerged Now-list work (2026-11-06; offline build v64)

### For bowlers
- Earned starter cards in Armory; Old Friends retained. A single optional Next up idea is off by default.
- Lane explains the model path in one sentence. Model, measured release, entered and input chips distinguish sources without new accuracy claims.
- Weaker/Stronger previews the next ball and suggests trying feet/eyes first, only outside active scoring.
- Manufacturer-only review of all 22 built-ins, with sources/dates; corrected specs and explicit unknowns. Eight identities have no supported model rather than guessed paths. Removed two unverified search rows, not saved equipment.
- Cover guidance rewritten in our own words; MOTIV lookup supported when the companion API PR is deployed.

### Under the hood
- Deliberately frozen v64 catalog-input baseline; unchanged engines pass 7,500/0. Per-ball old/new records: docs/DECISIONS.md.
- Local S1/S2/S3 flag/counter smoke tests and run instructions; no participant lift claims, no outbound telemetry.
- Full regression verification and small accessibility repairs exposed by the audit (null text, contrast, labels, review focus/targets). See docs/NOW64_VALIDATION.md for exact results.
- CSP, offline-first/no-build approach and existing QR/owned data retained. No Engine v2 or product photos; C8/C9 remain owner decisions.

## 1.1.1 (2026-11-02)

### For bowlers
- **Add a ball: every catalogue ball now comes from its maker's own page.** All 145 rows were re-read from the manufacturer's product page (or its tech sheet) on 2026-11-02. Each ball shows the maker as the source with a link and the date read. Values the maker doesn't print show "spec TBD" instead of a number from somewhere else. Two balls with no maker page (Storm Mix Black White, Storm Tropical Surge Purple) are marked unverified; type their specs from the box.

### Under the hood
- `js/data/spec_catalog.js` is generated from `tools/catalog/maker_rows.json` by `tools/build_spec_catalog.mjs` (rows are objects with `source`, `checked`, `specStatus`); no third-party catalogue data. Offline build `arsenal-pro-v62`.

## 1.1.0 (2026-10-31)

### For bowlers
- **Arsenal Pro is for any bowler.** No team name, no one else's stats: the first run starts empty and asks for your hand, style, speed and revs (or skip).
- **Example arsenal:** on Tonight, load 10 catalog balls and 2 bags marked "example" to look around. Remove them any time on Me → Imports. Or tap "Add my own ball".
- **Optional account (Me → Account):** sign in to keep your balls, profile and games private to you and on every phone. Choose whether this phone's data goes in. Save your recovery key, export your data, or delete the account any time. Everything still works without an account.

## 1.0.0 (2026-10-31)

The first full release. Everything below is in the app today.

### For bowlers
- **Five tabs you can use with one thumb:** Tonight, Bowl, Results, Bag and Learn, with Me in the top right. Old links still open the right screen.
- **Tonight:** say where you are bowling and get the ball to start with (from your own bag only), where to stand and aim, and the ball to switch to next. A line you move on Lane or Targeting is kept for that ball and shown as "your line".
- **Bowl:** strike in 1 tap, spare in 2, leaves and splits, 10th frame, fouls, fix any frame (with Undo), "Add a game total" when you only have the score, league team and Baker scoring with USBC handicap. The screen stays on while a game is open. Nothing extra shows while you score.
- **Results:** the latest night first, every night after it, games CSV export, and My Bowler Card: average, strikes, single-pin spares, the leave to work on and a spare drill.
- **Bag:** one saved bag with "Bring: N", ball status (in my bag, at home, at the pro shop, retired), a 3-step bag builder, compare, Insights, a printable Arsenal sheet, and Add a ball from a 145-row spec catalogue or by typing the specs (works offline).
- **Learn:** 709 oil patterns, the bowling guide and a 114-term glossary. Help bubbles stay off until you turn them on.
- **Lane and Targeting:** a labelled 2-D model of the ball path for your stand and aim, half boards, and Find my strike line.
- **Your data:** saved on the phone first, works offline, syncs under a private backup code, backup file download, CSV and LaneTrax session report import (read on the phone), center memory and your own house pattern.
- **Me › About:** version, a plain privacy note and links.
- Left-handed mirror, light and dark themes, Large and Extra large text.

### Polish in this release
- My Bowler Card no longer shows a stray "null" before you have scored a game.
- My Bowler Card and the night view now have the same side margins as every other screen.
- The 10th frame fits "X X X" on a 360 px phone.
- The app description says what the app does today.

### Under the hood
- No build step; scripts only from the app's own origin (CSP `script-src 'self'`).
- Tests: 259 unit, engine equivalence 7500/0, the UI end-to-end suite, 15 whole-night journeys with visual baselines at 360×780 and 414×896, a release audit (copy, page errors, 404s, axe, side margins, first-load bytes) and Lighthouse. None of them write to the production API.

### Not in 1.0 (next release)
- Ruby sensor CSV import (being finished on its own branch).
- Engine v2 (the 3-D model stays off).
