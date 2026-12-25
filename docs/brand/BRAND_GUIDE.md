# PinWraith brand guide

Locked 29 November 2026 (America/Chicago). This is the shipping brand for v84. Exports live in `docs/brand/svg/`. The app reads one hero mark (`tools/brand/mark.svg`) and one small-size cut (`tools/brand/mark-small.svg`); after a swap run `python tools/brand/make_icons.py`.

## Name and casing

**PinWraith** — capital P, capital W, no space, no hyphen. Never "Pinwraith", "Pin Wraith", "PINWRAITH" as a wordmark, or "PW" as a public short name. The manifest `short_name` is also `PinWraith`.

In a sentence it is a proper name: "Open PinWraith." Domains, if bought, stay lowercase: `pinwraith.com`, `pinwraith.app` (neither has been purchased). The public URL today is still the GitHub Pages link.

The in-app string is `APP_NAME` in `js/ui.js`. Persistence keys (`arsenal-pro`, `ap_*`, backup `app: "arsenal-pro"`, SW prefix `arsenal-pro-`) do not change.

## Lines

| Use | Line | Where it lives |
|---|---|---|
| Tagline | **Predicted approaches. Known breakpoints.** | `SLOGAN` in `js/ui.js` — Me › About, welcome header, kit card, share sheet, iOS splash |
| Store subtitle / short descriptor | **No Frames Unfinished.** | `SHORT_LINE` in `js/ui.js` — manifest `description`, meta and OG descriptions, README |
| Supporting fact | **Free. Works offline.** | Kept next to the short line where that fact is needed (manifest, meta, share text, README) |

Do not invent a third line. Do not drop the periods. The capital U in Unfinished is intentional.

## Emblem: Ball Key Echo

A bowling pin in negative space, with a second pin as an echo, cut out of a mint disc on a near-black field. Official source: `/workspace/brand-names/pinwraith/v7/svg/v7-1-ball-key-echo.svg`. App source: `tools/brand/mark.svg` (same drawing, full-bleed; the OS applies the mask).

The mint disc is 384 units in a 512 tile (64-unit / 12.5% margins), already inside Android's 80% maskable safe zone. Do not add a second inset, a baked corner radius, a drop shadow, or a stroke.

### Which cut to use

| Cut | File | Use |
|---|---|---|
| **Ball Key Echo** (hero) | `docs/brand/svg/pinwraith-hero.svg`, `tools/brand/mark.svg` | App icon at 32px and up, 192, 512, maskable 512, apple-touch 180, splash, store listing, ads |
| **Maskable** | `docs/brand/svg/pinwraith-maskable.svg` | Same art, square field (`rx=0`). Prefer this when a platform will apply its own mask |
| **Mono dark** | `docs/brand/svg/pinwraith-mono.svg` | One-colour on `#0B0F0D` (bone `#D6FFF0` disc) |
| **Mono light** | `docs/brand/svg/pinwraith-mono-light.svg` | One-colour on `#F6F5F0` (field-dark pin) |
| **Echo Stitch** (Variant A) | `docs/brand/svg/pinwraith-echo-stitch.svg`, `tools/brand/mark-small.svg` | Favicon and any size **≤ 29px**; patch, hat and embroidery. Official: `/workspace/brand-names/pinwraith/v8/variants/A.svg` |

At 29px and below, the original echo collapses into one dark mass. Echo Stitch widens the gap and rounds the tips so the two forms still read. It is chunkier; do not use it as the hero at large sizes.

### Minimum sizes and embroidery

- **On screen:** hero no smaller than 32px. At 29px and below, switch to Echo Stitch. Favicon is Echo Stitch.
- **Embroidery and patch:** use Echo Stitch only. The original echo sliver is thinner than 1 mm at a 1-inch stitch and is lost. **Embroider at 2 inches or larger** (a 1-inch stitch of even the Stitch cut is tight). Merch is held until the owner finishes the attorney trademark search.
- **Screen print / one-colour:** the mono cuts work; black on white shows the pins clearly.

### Clear space

Keep at least the disc's own margin — **one-eighth of the tile** (64/512) — clear of type, photos or other marks on every side. For the lockup, use the padding already built into `pinwraith-lockup.svg` (44 units on a 440-tall artboard). Do not crowd the mint disc with a crop or a competing circle.

## Lockup

Pair the mark with the name in the store, on ads, and on any surface where the mark might be seen by people who do not already know the app.

- Dark: `docs/brand/svg/pinwraith-lockup.svg` — mark + **PinWraith** + **No Frames Unfinished.** on `#0B0F0D`. "Pin" is bone `#D6FFF0`; "Wraith" and the short line are mint `#7EE0C8`.
- Light: `docs/brand/svg/pinwraith-lockup-light.svg` — same structure on `#F6F5F0`.

Do not redraw the wordmark in a free font for public use; the official lockup is outlined. In the app itself, UI type stays the system stack (below). If a layout cannot fit the lockup, show the mark and the name "PinWraith" on separate lines rather than stretching or tracking the official letters.

## Color

| Role | Hex | Notes |
|---|---|---|
| Field | `#0B0F0D` | Emblem and default dark `--bg` |
| Mint | `#3FE0B0` | Disc, `--accent`, `--brand-hi`, `--lane-mark` |
| Accent (ink / lighter mint) | `#7EE0C8` | `--accent-ink`, lockup "Wraith" |
| Bone | `#D6FFF0` | Mono-dark disc, lockup "Pin" |
| On-accent | `#0B0F0D` | Text or icons on a mint fill |
| Surfaces (dark UI) | `#141A18` / `#1B2320` / `#252E2B` | `--surface` / `--surface-2` / `--surface-3` |
| Brand / brand-2 | `#10241C` / `#16332C` | Share cards and print, mode-independent |
| Light-mode accent | `#0C6B5C` | AA-safe dark mint on pale grounds (do not use `#0A7A5B` on `--surface-3`; it misses 4.5:1) |
| Text (dark UI) | `#F2F3F8` / `#B7BCCE` / `#9196AC` | `--text` / `--text-2` / `--text-3` |

All default-look text pairs meet WCAG AA (≥ 4.5:1); accent-as-UI and lane marks meet ≥ 3:1. Checked by `tests/brand/contrast.mjs` across all four looks × both modes. Pine & Brass, Maple & Copper and Night Pocket keep their own tokens.

## Typography (as used)

The app ships **no webfont**. UI type is the system stack in `css/app.css`:

`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif`

Sizes: `--fs-xs` 0.75rem through `--fs-2xl` 1.75rem, numerals `--fs-num` 1.625rem. The official lockup wordmark is independent of this stack and must be used as the provided SVG, not retyped, when the brand is shown next to the mark in store or ads.

## Do

- Use PinWraith, Ball Key Echo, and the locked lines as written.
- Pair the mark with the name in the store, ads and any first-look surface.
- Use Echo Stitch at ≤29px and for embroidery/patch at ≥2 in.
- Keep the field `#0B0F0D` and the mint `#3FE0B0` as the two-colour default.
- Leave the disc's 12.5% margin (and the 80% maskable safe zone) intact.
- Keep "Free. Works offline." wherever that fact still needs to be said.

## Don't

- Don't change the casing, split the name, or invent a monogram for the store tile.
- Don't use Sweep, earlier v2–v6 marks, or Hook Pin / Ball Key without the echo.
- Don't use the hero mark at 29px or smaller, or embroider the hero at 1 inch.
- Don't bake a corner radius, shadow, outline, gradient or extra inset into the app icon.
- Don't recolor the mint disc to a look's accent (pine brass, maple copper, night blue) in anything we ship — those contact-sheet recolors are concepts only.
- Don't crop the disc, flip the echo, or add a third pin.
- Don't put the name or mark on merch until the owner finishes the attorney trademark search.
- Don't post the 5-second test or owner-kit drafts; those are for the owner to run.

## Misreads (known risk, not a reason to redraw)

A pressure test of renders (size, colour-vision, iOS modes, wallpaper, 1-inch embroidery, screen print) and a **simulated** audience are in `/workspace/brand-names/pinwraith/v8/REPORT.md`. The simulated numbers are not market evidence. Recurring misread themes to watch in a real test:

- vase / bottle
- "print error" or "double vision" (the echo)
- keyhole / lock, especially when the echo is missed
- restroom / two-people pictogram
- chess pawn; occasionally a robed figure

Non-bowlers are the weakest group. The name, the lockup, and store screenshots are what carry the read for them. If a real 5-second test (see `docs/brand/LAUNCH_BRAND_PLAN.md` and `docs/owner-kit/brand-test/`) repeats one misread three or more times, write it up before changing the mark.
