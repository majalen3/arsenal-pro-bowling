# Activity & Health screen (v155)

Owner direction: "Make it a bit more tailored to bowlers" (2027-01-02, v155, PR #112 rebased on v154), "Health metrics page need more colors and charts and positivity"
(2027-01-02, v153), "The health screen needs to better" (2027-01-02, v152), warm-up button at the
top and a summary of bowling workouts (2026-12-26), calories and heart rate integrated
with bowling data (2026-12-24). Free first, one coherent screen, no fake data as real.

## What the screen does now, top to bottom

1. **Before you bowl** — 2-minute Lane-Ready Warm-Up first, warm-up streak, one-tap
   readiness (Fresh / Steady / OK / Tired / Sore) and effort (Easy / Moderate / Hard /
   Very hard) check-in for the live or latest night.
2. **Your wins** (v153) — earned positivity only, each line citing its logged count
   (warm-up streak, check-ins, best night, average improvement, season deliveries),
   plus a supportive line for how the bowler said they feel. Sore/tired is met with
   care, never a scolding; an empty log gets an invitation, never fake praise.
3. **Latest bowling workout** — deliveries, average, duration side by side, then
   calories, steps, heart rate, warm-up, felt/effort with a source label on every
   number (from your log / you entered / estimate). Watch numbers are typed in here.
   Sore-spot chips feed the next warm-up. With no real night, a labelled **Example**
   night is shown and sample games never count.
4. **Your workload** — last 7 days, recent nights as delivery bars with average,
   season totals, and descriptive comparisons (warm-up nights vs not; fresh/steady
   vs tired/sore) only after at least 4 nights each way, always with the night count.
   Below that minimum the screen says how much log it needs instead of showing a
   pattern the data cannot support. Charts (v153): deliveries-per-night bars with
   warm-up markers, average-vs-deliveries scatter (3+ scored nights), readiness/
   effort history (2+ check-ins), warm-up dots for the last 10 sessions — real
   nights only, Example never charted, value/date labels and spoken summaries on
   every chart. Color is per-metric from theme tokens (deliveries info, average/
   readiness accent, duration/effort/kcal warn, warm-up/steps good, heart bad),
   so all ten looks keep their palette; meaning never rides on color alone.
5. **Bowler patterns** (v155) — health joined to bowling, descriptive only with
   counts and minimum-n states: series shape (game 1 vs game 3, 4+ three-game
   nights; lane transition named, never called fatigue), warm-up vs first game
   (4+ first games each way), readiness vs spare conversion (pooled chances,
   20+ each way), effort vs average (4+ nights each way), body-map sore counts,
   ball-load total with coverage, clean games. Latest-night tiles add ball load
   (lb·deliveries estimate), game 1 → game 3, and clean games; pace only from
   real shot timestamps. Sore chips are the bowler body map (thumb, fingers,
   wrist/forearm, elbow, shoulder, lower back, slide knee, hip/glute,
   ankle/foot), each feeding a specific warm-up cue. The 2-minute warm-up is
   bowler-built: jog, slide-leg swings, torso, arm swings, wrist/forearm prep,
   thumb check & shadow approach.
6. **Apple Health & Health Connect** — honest integration state (below), with the
   existing opt-in toggles when the iOS bridge is present.
7. **What a session tracks** — plain-language source legend.

## Evidence guardrails

- Deliveries and games are exact from scored games; they are the core workload unit
  (a 3-game series is roughly 45–54 deliveries). Steps are never derived from games:
  published steps-per-game claims conflict and mostly count elapsed-time walking.
- Bowling is 3.8 METs for indoor bowling in the 2024 Adult Compendium (code 15092),
  but that describes active bowling, not a 2.5-hour league night spent mostly
  sitting. Multiplying elapsed time by 3.8 overstates calories badly, so PinWraith
  shows a labelled estimate **range**, or the active kcal the bowler entered.
  Sources: Herrmann et al. 2024, https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/
- Heart rate in bowling is modest and individual (small, old, unpublished tournament
  data; no zone or calorie inference is made from HR). HR appears only when entered
  by the bowler or read by the native bridge, labelled with its source.
- The 2-minute warm-up is framed as readiness ("get loose before practice balls"),
  a short version of the USBC 5–10 minute routine. It does not claim injury
  prevention: dynamic stretching has no direct injury-outcome data, and the strong
  prevention evidence is for repeated strength/balance work over weeks
  (Lauersen et al. 2014, https://bjsm.bmj.com/content/48/11/871 ;
  Behm et al. 2016, https://pubmed.ncbi.nlm.nih.gov/26642915/).
- No readiness, recovery, strain, or fatigue **score** is computed. Readiness and
  effort are the bowler's own one-tap log; bowling load is effort × games
  (elapsed minutes would distort it — league nights are mostly sitting), shown as a
  descriptive unit comparable only across bowling nights. Subjective check-ins
  reflect training load more consistently than composite wearable scores, which are
  unvalidated blends (Saw et al. 2016; Doherty et al. 2025 catalogued 14 scores
  with undisclosed formulas), so items stay separate and are never summed.
- Sore-spot logging never names a condition and carries standing not-medical-advice
  copy. Health entries never appear in share cards or share text (tested).
- Ball load (ball lb × deliveries) is not a recognized metric and has no safe
  threshold; it is labelled a simple estimate for comparing your own nights,
  computed shot by shot only where ball weight is known, with coverage shown.
  Elite bowler studies put wrist/thumb/finger and lower-back/shoulder/slide-leg
  load at the top of the sore map (Zabierek et al. 2023,
  https://pubmed.ncbi.nlm.nih.gov/36460005/ ; Lee et al. 2021,
  https://pmc.ncbi.nlm.nih.gov/articles/PMC8043644/), but those are elite,
  self-reported samples — the body map is a logging aid, never presented as
  league-bowler risk. No ACWR, injury-risk score, or delivery limit is shown.

## Integration: now, next, later

**Now (web / PWA, shipped in v152).** No website can read Apple Health (HealthKit)
or Android Health Connect; both are native-app APIs with per-type user permission.
So on the web the honest paths are: (a) everything derivable from scored games,
(b) one-tap check-ins, (c) typed-in watch numbers (steps, active kcal, avg/peak HR,
duration) with plausibility validation, saved as `fitness.manualLogged` events in
the bowler's own log. File import of a full Apple Health export was rejected for
now: the export is huge, contains far more than bowling, and parsing it on-device
is a privacy and support burden out of proportion to one night's numbers. An iOS
Shortcut handoff is possible later but adds setup friction most bowlers will not
finish; manual entry is the free-first path that works today on every phone.

**Next (native iOS app).** The HealthKit bridge already exists behind the
`PinWraithHealth` Capacitor plugin (`js/cc/wake.js`): opt-in per type (active
calories, heart rate, steps, workouts), read for the session window only, optional
Bowling workout writeback with duplicate skipping, data stays on device, denied or
empty reads render as "No Apple Health data" with no re-prompt. The v152 screen
keeps those toggles and labels bridge values "Apple Health" when present.

**Later (Android native).** Health Connect needs the same kind of native wrapper
with its own permission flow and Play health-data declarations. A Trusted Web
Activity alone unlocks nothing — it has no bridge to Health Connect. Health
Connect also has no bowling exercise type (write OTHER_WORKOUT titled "Bowling"),
defaults to 30 days before first grant, and needs a separate background-read
permission. Until then Android web uses the same manual entry; the screen says
so plainly instead of implying sync exists. Do not wrap in Capacitor solely for
health: store accounts, review, declarations, and a second release train buy
data most league bowlers will not grant. Wrapper only if PinWraith goes native
for other reasons; then health is a cheap add-on. Before any native write ships,
verify estimated calories are never written to HealthKit/Health Connect as
measured energy (App Store Guideline 5.1.3 forbids false health data).

**Next (still web, optional).** CSV/paste import of typed watch numbers and a
documented iOS Shortcut recipe landing on clipboard paste. Not export.xml or
Health Connect ZIP parsing: those files contain a person's entire health record
(clinical data, ECGs, GPS routes; an unencrypted SQLite database) to extract
three numbers, at hundreds of megabytes. Not Web Bluetooth heart rate: unsupported
in every iOS browser, and watches do not broadcast standard BLE HR to web pages.

## Privacy

Typed entries and check-ins live in the event log like games (device, plus synced
copy only if the bowler uses account/backup-code sync). Apple Health reads never
leave the device and are never stored. Neither is used for ads or analytics, shown
to teammates, or put in shares. See privacy.html sections 1a/1b.

## Proof

- `node --test tests/data/*.test.mjs` — includes `health_screen_v152.test.mjs` and `health_metrics_v153.test.mjs`, and `health_bowler_v155.test.mjs`
  (validation, range calories, joined row, no invented HR/steps, trend minimums,
  example exclusion, screen order, share exclusion).
- `node tests/brand/contrast.mjs` — token pairs across all brands/modes.
- Rendered empty/example and populated screens checked at 390px; readiness tap,
  invalid and valid manual entry, and the full warm-up sheet exercised in Chromium
  with zero page errors and no sub-44px targets on the screen.
