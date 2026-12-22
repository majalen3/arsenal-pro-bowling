# PinWraith

*Predicted approaches. Known breakpoints.*

**Bring the right balls. Start on a known line. Score one-handed. Leave with a plain recap of your night.**

Free bowling arsenal, strike-line, and scoring companion. Works offline. No account. No ads. No tracking.

**No Frames Unfinished.**

PinWraith, formerly Arsenal Pro — same app, same saved data. The public URL, the repo name and your saved data keys are unchanged.

[About, sample night and FAQ](https://majalen3.github.io/arsenal-pro-bowling/about.html) · [Press kit](docs/PRESS_KIT.md)

**[Open the app →](https://majalen3.github.io/arsenal-pro-bowling/)** (works on any phone; add it to your home screen and it runs offline)

PinWraith is a free bowling companion for league and practice nights. It picks the ball for tonight from your own bag, gives you a place to stand and aim, scores your games one-handed, and turns what you log into a plain recap of the night.

## What it does

Four tabs, in the order a bowler uses them (the product spine, [docs/PRODUCT_SPINE.md](docs/PRODUCT_SPINE.md)); every core action is at most 3 taps away.

| Tab | Use it for |
|---|---|
| **Bag** (home) | Packing tonight's bag: where you bowl, Bring N, tonight's balls (Swap, Always bring), then **Pack these N**. A new profile starts here, empty: Find my balls searches the catalog. While a night is open: **Back to the game**. |
| **Arsenal** | Everything you own: a grid of your balls (a drawn coloured ball icon and name, sortable; tap a ball for all its data and Keep in bag) (in the bag, at home, Old Friends), status (ready to bring, at home, at the pro shop, retired), each ball's specs, compare, insights, and add a ball from a 186-model / 15-brand manufacturer spec catalogue or by typing the specs. |
| **Strike line** | Before scoring: the ball to start with and where to stand and aim, who is bowling, then **Start bowling**. The screen opens on your strike line (stand and aim). After you change feet or eyes by hand, **Re-check** runs the search again. |
| **Game** (no tab) | The scoring page you enter from Strike line: strike in 1 tap, spare in 2, leaves, splits, 10th frame, fouls, fix any frame, league and team scoring with USBC handicap. No tab bar or extras; **← Strike line** leaves without ending the night. |
| **Log book** | Nights, games and series: End night lands here with the night you just bowled, then every night, your lines, lane notes, the Bowler Card (average, strikes, single-pin spares, the leave to work on) and Season Wrapped. |
| **Me** (top right) | Bowler profile (hand, speed, revs), Learn (709 oil patterns from the Kegel library, the bowling guide, a 119-term glossary and a word search), optional account, backup code, backup file, imports (CSV, LaneTrax session report PDF, read on the phone), text size, About. Help bubbles ("?" in the top bar) are off until you turn them on. |

Strike line (and the Stand · Aim chip, or the game page) shows a labelled 2-D model of the ball path; it is a model, not a measurement.

## Your data and privacy

- Everything is saved on your phone first (IndexedDB) and the app works with no signal.
- Backup-code sync is optional and off until you enable it. **Anyone with your backup code can access its copy — treat it like a key.** No ads and no tracking.
- The strike line is a **model, not a measurement**: it is built from your ball, speed, revs and pattern. Your eyes and feet make the final call.
- **Optional account** (Me › Account): sign in with an email and password to keep your arsenal, profile, games and shots private to you and synced across phones. You choose whether this phone's data goes in. Export or delete the account on the same card. Without an account everything works as before.
- Me › Download backup saves a file you keep. Log book › More › Export games (CSV) gives you your scores.
- LaneTrax PDFs are read on the phone; the file itself is never uploaded.

## For developers

No build step: plain ES modules, served as static files (GitHub Pages). The Content-Security-Policy allows scripts from the app's own origin only.

```
index.html, css/app.css, js/        app (hash router, lazy screens, IndexedDB event log)
sw.js                                offline cache: network first, cache name arsenal-pro-vNN (bump it on every release)
data/                                pattern library and glossary
docs/DECISIONS.md                    why things are the way they are
docs/RELEASE_v1.0.md                 the v1.0 go / no-go record
```

Run locally: `python3 -m http.server 8300`, then open http://localhost:8300/.

Tests (none of them call the production API):

| Suite | Command |
|---|---|
| Unit | `node --test tests/data/*.test.mjs` |
| Engine equivalence | `node tests/engine_equivalence.mjs` |
| UI end-to-end | `python tests/e2e.py http://localhost:8300/` |
| Whole-night journeys + visual | `python tests/journeys/run.py --base http://localhost:8300/` |
| Release audit (copy, errors, axe, bytes) | `python tests/journeys/release_audit.py --base http://localhost:8300/` |
| Lighthouse | `tests/lighthouse.sh http://localhost:8300/#/tonight` |

**Zones and quick checks.** The code is split into zones with locked engine, scoring and event-log files ([docs/ARCHITECTURE_ZONES.md](docs/ARCHITECTURE_ZONES.md), [docs/LOCKS.md](docs/LOCKS.md)). `node tools/check.mjs` runs only the zones your change touches (plus the boundary and lock checks and a fast smoke) and escalates to the full suite by itself for locked-zone, shell or app-wide changes. `node tools/zones/boundaries.mjs` and `node tools/zones/locks.mjs` run on their own, with no install.

The Python suites use Playwright (`pip install playwright && python -m playwright install chromium`). CI runs the UI and journey suites on every push.

Backend: [arsenal-pro-api](https://github.com/majalen3/arsenal-pro-api) on Render's free tier (the first call after a quiet spell can take about 30 s; the app keeps working meanwhile).

See [CHANGELOG.md](CHANGELOG.md) for what changed.
