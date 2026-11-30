# Store listing drafts

Draft only. Nothing here has been submitted to Google Play or App Store Connect. Copy is aligned with the locked brand and with `docs/brand/LAUNCH_BRAND_PLAN.md`. The Privacy and Terms pages still carry a draft banner and yellow blanks; those pages should be filled (or the banner explicitly accepted) before a listing goes live.

## Names and subtitle

| Field | Copy | Limit | Notes |
|---|---|---|---|
| App name / title | PinWraith | 30 characters on both stores | Locked product name (capital W). |
| Brand / Apple subtitle | PinWraith: Nothing Unfinished. | Apple subtitle is 30 characters; this string is exactly 30, including the period | Locked store subtitle, capital U in Unfinished, period included. Play has no separate subtitle field; use the short description below. |
| Tagline (in the long description, not a store field) | Quiet approaches. Known angles. | — | Locked tagline. |

## Short descriptions

**Google Play short description** (80-character limit):

```
PinWraith: Nothing Unfinished. Free. Works offline.
```

That string is 51 characters.

**Apple subtitle** is the 30-character field above, not a second short description. Apple's "promotional text" (170 characters, can be edited without a new review) draft:

```
PinWraith: Nothing Unfinished. A free bowling companion. Pack a bag, find a strike line, score offline.
```

Character count of that promotional text: 103.

## Long description (both stores)

Play allows 4,000 characters; App Store allows 4,000. This draft is well under both.

```
PinWraith is a free bowling companion for league and practice nights. It packs tonight's bag from the balls you own, gives you a place to stand and aim, scores your games one-handed, and turns what you log into a plain recap of the night.

Quiet approaches. Known angles.

What you can do
• Pack a bag for tonight, including oil pattern and how many balls to bring
• Keep an arsenal of the balls you own, with specs from makers' pages and public references
• Get a strike line: where to stand and aim, then start scoring
• Score one-handed, including the tenth frame, fouls, and edits, with league and team scoring
• Keep a log book of nights, games, and a bowler card of your numbers
• Import a LaneTrax session report PDF or a scoresheet CSV on your phone (the file stays on the device)

PinWraith works offline once you have opened it. There are no ads, no tracking, and no in-app purchases. An account is optional and is only for syncing your own data across phones.

PinWraith is independent. Ball and maker names belong to their owners. The app is not endorsed by or connected to any ball maker, bowling center, or scoring-system company.

The same app also installs from the web, for free, at https://majalen3.github.io/arsenal-pro-bowling/
```

If the Ruby CSV importer has shipped by the time this listing is submitted, add one clause under the import bullet: "or a Ruby CSV export". Do not add that sentence until that importer is on the live app.

## Categories and other listing fields

| Field | Draft answer | Notes |
|---|---|---|
| Play primary category | Sports | Matches the web manifest. |
| Play secondary category | Tools (Utilities) | The web manifest says `utilities`. Play's current secondary list uses "Tools" for that idea; confirm the exact label in the console at submission time. |
| App Store primary category | Sports | |
| App Store secondary category | Utilities | |
| Price | Free | The core app stays free. No in-app purchases are planned in this listing. |
| Play contact email / App Store support URL | UNKNOWN — owner contact email and a support URL are not filled on the live Privacy and Terms pages | Required for a listing. Use the same address that will replace `[CONTACT EMAIL]` on the legal pages. |
| Privacy policy URL | `https://majalen3.github.io/arsenal-pro-bowling/privacy.html` | Still a draft with blanks. Do not submit a listing that presents this as finished legal copy until the blanks are filled or the owner accepts the draft banner in writing. |
| Marketing URL | Optional. The public app URL above, until a custom domain is bought. | |
| App Store copyright | UNKNOWN — needs the operator / legal name from the Terms blanks | |
| App Store description locale | English (U.S.) | The app UI is English. |
| Keywords (App Store, 100 characters, comma-separated) | bowling,league,bag,arsenal,score,bowling ball,oil pattern,spare,strike | 70 characters. Do not include competitor names or "PinWraith" (the title already covers the name). |

## What's New (first version)

```
First Play / App Store listing of PinWraith, the free offline bowling companion. Pack a bag, find a strike line, score a game, and keep a log book.
```
