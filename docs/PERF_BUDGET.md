# Performance budget (v75, owner t134u)

One place for the numbers a change must not make worse. Machine-readable limits: `tests/perf/budget.json`. Gate: `tests/perf_budget.py`.

## How to run it
| Command | What it checks | Needs |
|---|---|---|
| `python tests/perf_budget.py` | bytes, module count, service-worker list, event-log replay (Node) | Node only, ~1 s, deterministic |
| `python tests/perf_budget.py --browser http://localhost:PORT/ --runs 3` | + cold load per route, route-to-painted, scoring tap, Arsenal sort, Shake it up, Strike finder, long tasks, on the 50-ball / 500-game dataset at 4x CPU | Playwright Chromium, a localhost server (a service worker only registers on localhost/https), ~8 min |
| `python tests/perf_budget.py --lighthouse DIR` | Lighthouse performance per route >= 0.85 | reports from `tests/journeys/lighthouse.py` |
| `python tests/perf_budget.py --measure` | print numbers, never fail (use to set a new limit) | |

Exit code 1 = over budget. **It is a local gate.** Wiring it into CI means editing `.github/workflows/*.yml`; a push that touches workflow files can be rejected for the token's `workflow` scope, so this pass did not touch them. To wire it later: add `python tests/perf_budget.py` (fast form) as a step of `ui.yml`. The fast form is deterministic and safe to run in CI; the `--browser` form is relative to the machine and should stay local.

## The budget (v75)
| Area | Metric | Measured v75 | Limit | Why this limit |
|---|---|---|---|---|
| Bytes | JS under `js/` (excl. lazy OCR vendor) | 1,044,934 B | 1,076,000 | +3% headroom: a new feature fits, a pasted library does not |
| Bytes | CSS (`css/app.css`, theme tokens are the first block of it since v80) | 85,032 B (v80) | 85,500 | v80 folds theme.css into app.css (one request, was 84,749 B in two files; the rest is the no-anim and Team rules). Earlier note: v79 was +2,174 B over v78: the 3 looks x 2 modes cost 4.3 KB of tokens, paid back by moving the old tokens out of app.css, the look picker styles, and 1.4 KB of dead rules deleted (15 rules with no user in `js/` or `index.html`) |
| Modules | `js/*.js` files | 119 | 121 | +2 |
| Service worker | precache entries | 126 (v80: - `css/theme.css`, + `privacy.html`, `terms.html`) | 126 | every one must exist (tested). The launch image `icons/splash-1170x2532.png` is linked, not precached |
| Cold load (empty app, 4x CPU, per route) | JS bytes fetched (measured with the since-reverted preload build; the shipped build fetches ~28 KB less on `#/arsenal`, so these limits have extra room there): `#/bag` 305,929 · `#/arsenal` 293,139 · `#/tonight` 372,717 · `#/results` 301,346 | | +5% each | |
| Cold load | modules fetched | 50 / 49 / 54 / 51 | +2 each | |
| Cold load | first contentful paint | ~100 ms local | 400 ms | local server, relative only |
| Event-log replay | `project()` over 9,890 events (50 balls, 500 games), Node | 5-6 ms (35 ms in Chromium at 4x) | 12 ms | ~2x |
| Event-log replay | small log (659 events) | 0.2 ms | 1.0 ms | |
| Route to painted (50 balls / 500 games, 4x CPU) | Bag 442 · Arsenal 509 · Log book 643 · Strike line 446 · Game 423 ms | | x1.6 | |
| Tap to painted | scoring tap (Strike button), median | 130 ms | 210 ms | x1.6 |
| Tap to settled | Arsenal sort change 5 ms · Shake it up 115 ms (v76: Strike finder 45 ms, retired in v78) | | 25 / 190 ms | |
| Tap to settled (v78) | Lane Optimize tap (the Forgiving sweep) | 43-60 ms | 150 ms | runs only on the tap, cached; the Strike finder row (80 ms) is retired with its screen |
| Long tasks | game page, count | 2 | 4 | |
| Lighthouse | performance per route (mobile defaults) | 0.79-0.96, noisy | **>= 0.85 target** | see below |

Time limits are specific to this box: 4x CPU throttle against python's `http.server` (HTTP/1.0). Compare before/after on the same machine. Numbers on GitHub Pages differ; the ratios are what carry over.

### Lighthouse: target 0.85, CI gate stays 0.80
Lighthouse is noisy here: the same build scored 0.79, 0.86, 0.88, 0.79, 0.79 on five consecutive Tonight runs (LCP either ~3.5 s or ~4.8 s). A hard 0.85 gate would fail good builds at random, so 0.85 is the **target** (reported by `perf_budget.py --lighthouse`) and the CI journeys gate remains 0.80 (`tests/journeys/lighthouse.py`). Tonight is the weak route: its largest paint is a text line that appears only after the Tonight module chain has loaded, behind 78 KB of render-blocking CSS (Lighthouse estimates 590 ms).

### v101 first-paint work: what was measured (Lighthouse 12 mobile defaults, CI serving `python -m http.server`, 3 runs per route, medians)
Method: `npx lighthouse@12 http://localhost:PORT/#/ROUTE`, fresh profile, base = main at v99 (`e2f1290`), after = this branch. Lighthouse here simulates a 1.6 Mbps / 150 ms link, `http.server` speaks HTTP/1.0 (one connection per file, no compression), so the score tracks **bytes and files fetched before the observed LCP**; CPU slowdown made no difference (4x vs 1x vs 8x: LCP within 10 ms). Anything that finishes before the page's real LCP is charged to it, needed or not.

| Route | before (perf / LCP s) | after (perf / LCP s) |
|---|---|---|
| Tonight | 0.79 / 4.97 | **0.87 / 3.61** |
| Bowl | 0.81 / 4.67 | **0.87 / 3.61** |
| Me | 0.79 / 4.67 (runs 0.83, 0.79, 0.79) | **0.90 / 3.30** |
| Bag | 0.86 / 3.91 | 0.88 / 3.45 |
| Learn | 0.89 / 3.30 | 0.94 / 2.85 |
| Lane | 0.83 / 4.29 | 0.84 / 4.07 |
| Results | 0.82 / 4.52 | 0.83 / 4.07 |
| Welcome | 0.85 / 4.06 | 0.85 / 3.84 |

What moved it, each measured on its own (Tonight / Me, 3 runs): (1) the favicon was a 47 KB data URI inside `index.html` (HTML 51 KB -> 3 KB; the header mark already fetches the same `icons/echo-stitch.svg`, so it is one fetch): Tonight 0.79 -> 0.83, Me 0.79 -> 0.83. (2) Route modules are hinted at once instead of one frame after the first paint (v95 did this for Me only): +0.01. (3) Tonight's heavy modules (advice, bag, recap, drills, league, swap sheet; 15 files, ~134 KB) load only once an arsenal exists, so a first visit does not fetch what "Your arsenal is empty" never runs; returning visits still warm them with the route: Tonight LCP 4.37 -> 3.91 s. (4) The web manifest link is added after the first paint (Chrome fetched `icon.svg`, 26 KB, for it before the LCP): Tonight LCP 3.91 -> 3.61 s. (5) Me fills Community / Ruby / Log a game / feedback after `PERF.painted` instead of one frame after the first paint; they and the redraw landed within ~20 ms of the LCP, so a run either counted them or not (Me flipped between 0.83 and 0.85): Me 0.85 -> 0.89, now 0.90 in 3 of 3.
Measured and **not** adopted: a static tab bar in `index.html` (FCP -75 ms only; every script still finishes before the first paint on a fast link); splitting `css/app.css` into critical + route files (a 54 KB cut as a stand-in gave LCP -165 ms, FCP -225 ms, about +0.01-0.02 per route, for a hand-maintained cascade-order risk across 99 KB of CSS). Left for later if a route needs it: Results still imports `cc/card.js` (32 KB) at its first line, Lane/Results/Welcome sit at 0.83-0.85.

## Budget changelog
| Version | Change | Reason |
|---|---|---|
| v125 | CSS limit 102,000 -> 102,200 (measured 102,159) | BA-26: Sport pattern search styles inside Lane conditions (`.sport-pick`, 3 rules) and the status-control no-wrap fix |
| v126 | JS limit 1,271,000 -> 1,279,000 (measured 1,278,210); CSS limit 102,200 -> 104,100 (measured 103,959) | BA-29: private achievements trophy case on My Bowler Card (`pwStats` adapter, evaluator and 9-badge catalogue inside `js/cc/card.js`, renderer in `js/screens/card.js`, token-based `.pw-*` styles). No new module |
| v127 | JS limit 1,279,000 -> 1,286,000 (measured 1,285,056); CSS limit 104,100 -> 104,900 (measured 104,827) | BA-30: post-night recap on the Night saved card (`nightRecap` in `js/cc/card.js`, rendering in `js/cc/nightdone.js`, token-based `.rc-*` styles). No new module |
| v128 | CSS limit 104,900 -> 106,400 (measured 106,276); JS measured 1,285,968 (limit 1,286,000, unchanged) | Part B Phase 1: Alley mode styles (`html[data-alley="1"]` rules for 56 px scoring targets and stronger token borders). No new module |
| v129 | JS limit 1,286,000 -> 1,290,000 (measured 1,289,258); CSS limit 106,400 -> 107,000 (measured 106,767) | Part B Phase 2: Onboarding in 60 seconds ("Import a backup file" on Welcome and the empty Bag; Suggested first bag card on the Bag from `firstBagSuggestion` in `js/cc/advisor.js`, which reuses `advise()`; token-based `.fb-suggest` / `.fb-row` styles). No new module |
| v130 | JS limit 1,290,000 -> 1,295,000 (measured 1,294,386); CSS limit 107,000 -> 107,200 (measured 107,002) | Part B Phase 3: spec-provenance line on ball pages and logged-shot feedback in Strike line Details (`specProvenance`, `loggedHits` in `js/cc/provenance.js`). No new module |
| v131 | JS limit 1,295,000 -> 1,303,000 (measured 1,302,492); CSS limit 107,200 -> 107,800 (measured 107,545) | Part B Phase 4: Pattern of the week (`patternOfWeek` in `js/patdata.js`), optional Season goal on My Bowler Card, games since last surface note on ball pages (`gamesSinceCare` in `js/cc/armory.js`). No new module |
| v132 | JS limit 1,303,000 -> 1,304,500 (measured 1,303,801); CSS limit 107,800 -> 108,300 (measured 108,014) | Part B Phase 5: three strengths listed on Welcome, Me > About and about.html. No new module |
| v133 | JS limit 1,304,500 -> 1,305,500 (measured 1,304,965) | Part B Phase 7: quiet optional Install app row on Me (three states, reuses the existing beforeinstallprompt capture). CSS unchanged (measured 108,170 of 108,300). No new module (130/130); precache 139/139 (og-card.png is not precached). |
| v136 | JS limit 1,309,000 -> 1,335,000 (measured 1,331,135); CSS limit 108,300 -> 111,500 (measured 110,683) | Owner brief #3: Leave Analytics (Phase B keystone) on My Bowler Card and Night recap; single-pass O(N) walk + leave engine in `js/cc/card.js`, Leaves UI in `js/screens/card.js`, night recap line in `js/cc/nightdone.js`. No new module (130/130); precache 139/139. |
| v135 | JS limit 1,305,500 -> 1,309,000 (measured 1,308,057) | Owner brief #2: "Example" badge on example-arsenal balls, bags and nights in Arsenal, Bag, Tonight and the Log book; helpers in `js/data/seed.js`. CSS unchanged (measured 108,260 of 108,300; badge reuses `.pill`). No new module (130/130); precache 139/139. |
| v124 (was drafted as v122) | CSS limit 101,900 -> 102,000 (after merging main: measured 101,769; main itself 101,725); JS measured 1,262,742 (limit unchanged) | BA-27: the 3-button Status control needs a 44 px tap height (`.status-seg .seg-opt`, one rule). Removing the four-status copy and the "grab from home" code freed about 1.8 KB of JS |
| v124 | Service-worker precache limit 138 -> 139 (measured 139) | v123 (PR #68) added `about.html` to the shell without raising the limit, so main failed this check. No new entry in v124 |
| v119 | JS limit 1,266,500 -> 1,271,000 (measured 1,270,545) | Sprint 4 P2-4: "How the lane model works" explainer page (text in the existing Learn module, no new module). Smallest round amount that fits. |
| v118 | CSS 101,700 -> 101,900 (measured 101,818) | Sprint 4 A-3: Patterns contrast scrim |
| v117 | CSS 101,200 -> 101,700 (measured 101,624) | Sprint 4 P2-2: wider desktop layout at 1024px+ (screens up to 1200px, Arsenal 5-across ball grid, Log Book / Insights / Me 2-column cards) |
| v114 | JS limit 1,261,000 -> 1,266,500 (measured 1,266,390); CSS 100,800 -> 101,100 (measured 101,024) | Sprint 3: numbered core map + legend, pocket % persistence, league Insights tests. No new module. Smallest amounts that fit. |
| v113 | JS limit 1,257,000 -> 1,261,000 (measured 1,260,704); CSS 100,400 -> 100,800 (measured 100,792) | Sprint 3: Compare "What's different" summary (code in existing pocketfit.js, no new module) and CSS classes for it (no inline styles). Owner approved smallest logged bump. |
| v112 | JS limit 1,256,000 -> 1,257,000 (measured 1,256,479) | Sprint 3: running total in the Game header and in-progress running total in the Log Book. No new module. |
| v110 | JS limit 1,255,000 -> 1,256,000 (measured 1,255,621) | Sprint 2 A-4/A-5: pwText/pwPct guard and logged-games Bowler Card headline. No new module. |
| v109 | JS limit 1,253,000 -> 1,255,000 (measured 1,254,520) | Sprint 2 A-2: left-hand single source of truth and legacy-key migration in cc/hand.js. No new module. |
| v108 | JS limit 1,252,000 -> 1,253,000 (measured 1,252,715) | Sprint 2 P1-3: brand-aware Arsenal search helper and plastic-last Strongest sort in cc/armory.js. No new module. |
| v107 | JS limit 1,250,000 -> 1,252,000 (measured 1,251,244) | Sprint 2 Trust and coherence: shared sync statement and shared catalogue/brand count helper, plus their use on Log Book, Me, Strike line, Add Ball, Welcome, Arsenal and Insights. No new module. |
| v106 | JS limit 1,248,000 -> 1,250,000 (measured 1,249,530); CSS 99,600 -> 100,400 (measured 100,292) | Add-ball lookup 8 s timeout, Cancel and catalogue fallback with note; shimmer; Welcome `openFam` fix. |
| v105 | JS limit 1,246,000 -> 1,248,000 (measured 1,246,959) | Every suggested ball has a lane line: `exampleSets()` / `fitBalls()` in `data.js`, the lane picker. |
| v103 | JS limit 1,240,000 -> 1,246,000 (measured 1,245,038); CSS 99,000 -> 99,600 (measured 99,477) | Add a ball by name on Add Ball (shared manual form in `cc/ownership.js`, Unverified tag, scroll margin). |
| v101 | JS limit 1,238,000 -> 1,240,000 (measured 1,239,599) | First-paint work: Tonight's lazy `heavy()` loader and `lazyPreloads` list, the deferred manifest link, Me's deferred extras. No module added (130), precache unchanged (138), CSS unchanged. |
| v97 | CSS 95,800 -> 99,000 (measured 98,581) | Lit night: surface ladder, top-edge highlight, ball-color row and hero wash, tabular numerals, press states, empty-state halo. |
| v96 | CSS 95,200 -> 95,800 (measured 95,565) | Compact ball-page hero, one use-when card, bottom Where is it? button. |
| v95 | JS limit 1,221,000 -> 1,231,000 (measured 1,226,992); CSS 92,300 -> 95,200 (measured 95,021) | Phone type scale, toast-above-dock, Tonight's bag mint tint + left accent, ball-page contrast, Strike line auto-result and Re-check, iOS touch-action and 16px inputs. |
| v94 | CSS limit 91,900 -> 92,300 (measured 91,977) | Swap fix: bag-row grid and Shake/Suggest stacked subtitles. |
| v92 | JS limit 1,204,000 -> 1,221,000 (measured 1,217,855); CSS 91,200 -> 91,900 (measured 91,575; v91 polish was already over the v90 CSS cap of 91,200); modules 128 -> 129; precache 136 -> 137 | League-night series export and adjustment notes (`js/cc/nightsheet.js`, precached). |
| v90 | JS limit 1,183,000 -> 1,204,000 (measured 1,200,319); CSS 90,800 -> 91,200 (measured 90,903); modules 126 -> 128; precache 134 -> 136 | Tournament prep card (`js/cc/prep.js`, `js/screens/prep.js`, both precached). |
| v89 | JS limit 1,170,000 -> 1,183,000 (measured 1,180,768); CSS 90,200 -> 90,800 (measured 90,642); modules 125 -> 126; precache 133 -> 134 | Predicted-vs-measured panel (`js/cc/predmeas.js`, precached). Read-only Ruby comparison on log book, session and owned ball. |
| v75 | Budget created from the v75 measurements above | first budget |
| v75 | Tighten `#/arsenal` cold JS to 5% over its pre-preload measurement (265,464 B, 44 modules) | the preload experiment was reverted |
| v81 (measured, owner t160u) | Lighthouse 12 mobile, `python -m http.server`, 3 runs each, v80 -> v81: **Bag** 0.89/0.90/0.89 -> 0.92/0.93/0.92 (LCP 3.5-3.6 s -> 3.15 s, JS 289,752 -> 235,412 B, 55 -> 45 requests); **Arsenal** 0.91/0.90/0.91 -> 0.93/0.93/0.92 (LCP 3.30 -> 3.15 s); **Team** 0.89/0.88/0.90 -> 0.90/0.90/0.90 (LCP 3.53-3.76 -> 3.45 s); **Tonight** 0.86-0.87 -> 0.86-0.87 and **Bowl** 0.86-0.87 -> 0.87 (unchanged); **Lane** 0.88-0.90 -> 0.88-0.90 (kept its v80 preload list: the full list measured 0.86-0.87 in 6 of 6 runs). `--browser` gate 29/29 on v81; route-to-painted times moved both ways between two v80/v81 pairs (Bag 479 vs 591 ms, then 734 vs 650 ms), i.e. within this box's noise | No limit changed. cold `#/bag` JS 281,059 -> 228,503-256,518 B, modules 45 -> 35-40 |
| v88 | JS limit 1,165,000 -> 1,170,000 (measured 1,168,753 after merging main); CSS 89,800 -> 90,200 (measured 90,043); modules 125; precache 133 | Colourway grouping plus Ruby from main. No new module or precache entry beyond v87+v86. |
| v87 | JS limit 1,158,000 -> 1,165,000 (measured 1,163,735 after merging v86); modules 124 -> 125; precache 132 -> 133 | PR #26 (Ruby `js/data/ruby.js`, precached) merged onto this v87 branch. CSS stays 89,800 (measured 89,658). |
| v87 | CSS limit 89,600 -> 89,800 (follow-up: closed-details display, bag scroll-margin, Suggest/Shake row) | Now-phase follow-up so a 360 px bag header and Shake/Suggest sublabels stay inside the viewport and 44 px targets. |
| v87 | JS limit 1,132,000 -> 1,138,500 (measured 1,136,385); CSS 88,500 -> 89,600 (measured 89,281); precache 130 -> 132 | Now-phase UX: in-app Ball Key Echo + Echo Stitch (`icons/echo-stitch.svg`, precached), quiet 300 card, onboarding weight, opt-in vs Which-hand, plain-language account/restore, `#qlSaved` tap-guard status. New module `js/cc/scoreui.js` is precached with the game shell (module count stays 124). |

| v86 | JS limit 1,132,000 -> 1,158,000 (measured 1,156,181); precache 130 -> 131 | Ruby sensor CSV importer: `js/data/ruby.js` (on-device parse/plan, precached). Me and Import screens gained a small amount of UI. No new first-paint module on Bag/Arsenal/Strike/Log. |
| v85 | JS limit 1,118,000 -> 1,132,000 (measured 1,130,008); no module or precache entry added | alpha-test fixes: wrong-password delete keeps the session, cold-start sign-in message + Try again, ball delete with Undo (projection tombstone), exact rev rate + range + tilt validation, Optimize explanation, bag priority and spare rules, recovery-key guard (docs/DECISIONS.md, Alpha test fixes) |
| v83 | JS limit 1,108,000 -> 1,118,000 (measured 1,115,029); precache 129 -> 130; modules 123 of 124 | owner t176u/t177u: `js/theme-boot.js` (~1.9 KB classic script, precached, render-blocking but same-origin and fetched in parallel with app.css: applies the saved look before first paint, ends the one-frame theme flash) and the one-time opt-in offer, funnel counts and Share the app (~5 KB across existing modules; the opt-in sheet code loads only with `screens/feedback.js`, on demand) |
| v84 | CSS limit 86,000 -> 88,500 (measured 88,043 B after the welcome tagline stack; still under the cap) | owner locked the name PinWraith: a fourth look (wraith) is the default, and Pine & Brass moves into explicit `[data-brand=pine]` blocks so its tokens stay available. No new JS module; SW cache bump only (v83 -> v84, same prefix). Favicon stays an inline data URI of the new mark. |
| v82 | JS limit 1,082,000 -> 1,108,000 (measured 1,105,943); CSS 85,500 -> 86,000 (measured 85,823); modules 121 -> 124; precache 126 -> 129 | owner t163u first-party feedback: `js/feedback.js`, `js/cc/feedback.js`, `js/screens/feedback.js` (~21 KB, 3 modules, all precached). None is on a cold first-paint path: the sheet loads on tap, the runtime loads on Me or when something is queued. Textarea shares the input rule; survey + sheet rules ~600 B CSS |
| v81 | Bag route loads only the bag builder (was bag + Arsenal); exact per-route preload lists, tested; My Team stale-while-revalidate with parallel list + view; Block repaints locally; Add a ball search memoises brand keys and canonical names (~6x less work per keystroke in Node, median 17.8 -> 5.5 ms in the browser at 4x CPU); SW resolves shell paths once. Bench: `tests/perf/speed_bench.py` | owner t160u: "Focus on cleaning up speed ... especially around team features" |
| v80 (measured) | Lighthouse 12 mobile defaults, CI serving (`python -m http.server`), 5 runs each. **Tonight** before 0.82 / 0.86 / 0.86 / 0.86 / 0.85, after 0.86 / 0.87 / 0.87 / 0.87 / 0.86. **Bowl** before 0.87 / 0.83 / 0.82 / 0.86 / 0.78, after 0.87 / 0.87 / 0.87 / 0.86 / 0.86. FCP 1.7-2.1 s, LCP 3.9-4.1 s, TBT 0, CLS 0 | CI gate is 0.80; the target is 0.85. Floor now 0.86 in 10 of 10 runs, was 0.78 |
| v80 | JS limit 1,076,000 -> 1,082,000 (measured 1,075,629); CSS limit 85,000 -> 85,500 (measured 85,032) | My Team moderation UI (Hide, Block, report-an-item) and the paint-gating helper in `js/perf.js`. Nothing else moved |
| v80 | Perf changes: one stylesheet (theme.css folded into app.css), the favicon is an inline data URI, the first-paint modulepreload list is exactly main.js's static closure and everything else is hinted after the first paint, the screen fade-in is skipped on the first route, the sync outbox and `patterns-index.json` wait for `PERF.painted` (900 ms after the first route mounts) | These requests were being counted before the simulated first paint. Remaining cost is bytes and request count (~448 KB, 54 requests before LCP); more headroom needs bundling, which this app does not do (no build step, CSP `script-src 'self'`) |
| v79 (measured) | `--browser --runs 3`: 29/29 within budget; cold FCP 92-96 ms; Bag 411 ms, Arsenal 412, Log book 652, Strike line 378, Game 402; Optimize tap 47 ms; JS 1,066,756 B, 119 modules | no regression from the look tokens |
| v79 | CSS limit 83,500 -> 85,000; precache 125 | owner t144u: `css/theme.css` (3 looks x light/dark as tokens). Second render-blocking stylesheet on the same origin, parallel with app.css; no JS module added |
| v78 | The Forgiving row became the Lane Optimize tap row (150 ms, same sweep); removed the Strike finder (80 ms) row because `#/strike` is retired |
| v76 | Added the Forgiving line sweep row (150 ms) | owner t140u optional miss model; the Strike finder limit (80 ms) is unchanged because the sweep never runs on load |

Rules for editing: tighten after a release if the number has room (record the new baseline here); loosen only with a line saying what feature bought the bytes or milliseconds.

## Review loop (after each release)
1. Run the fast gate and the `--browser` gate; paste the new measured column.
2. Which limit was tightest (smallest headroom)? Is it still a path a bowler feels? If not, drop it; if a new path matters, add it.
3. Add a line to the changelog above.
- **v138 (2026-12-19, Owner Brief A — Truth in numbers):** JS limit 1,335,000 -> 1,338,000 B (measured 1,335,252 B, +4,117 B over v136 for unified example-provenance exclusion across sessions/recaps/trophies, WeakMap-cached `isExampleSession`, present-contents `bagHasExample`, and Example badges on Armory pedestals, ball detail, and Log book Latest night). CSS unchanged (110,683 / 111,500 B). Modules 130/130, precache 139/139.
- **v139 (2026-12-24, Owner Brief C — Polish pass):** JS limit 1,338,000 -> 1,343,000 B (measured 1,340,102 B) for the PAP fraction display formatter, the Welcome handedness question, the Targeting saved-line note and the phone toast room. CSS 111,478 / 111,500 B; modules 130/130; precache 139/139.
- **v140 (2026-12-24, Launch Ready Gate — Loop 1):** JS limit 1,343,000 -> 1,347,000 B (measured 1,345,138 B) for sample-data exclusion across 6 stat/count surfaces, Add Ball variant candidate filtering, in-app Clear all data + confirm sheet, and clean backup prefs restore. CSS 110,204 / 111,500 B; modules 130/130; precache 139/139.
- **v143 (2026-12-24):** Bumped `static.js_bytes_max` from `1347000` to `1368000` (+21 KB) for Brief F Fitness Ground Floor (warm-up cards, session streaks & badges, estimated activity summary + 1-tap manual steps, 60s between-games reset, sore-spot 1-tap log, and kill switch) with 0 new JS modules (`130/130`).
- **v144 (2026-12-24):** Bumped `static.js_bytes_max` from `1368000` to `1380000` (+12 KB) for Brief F First Floor iOS Apple HealthKit two-way bridge (auto-read on session view, auto-write on End night, fallback-only manual step entry, `Me › Apple Health` opt-in card) with 0 new JS modules (`130/130`).
