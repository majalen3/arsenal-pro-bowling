# Digital Asset Links for the Play TWA

This file documents the template at `/.well-known/assetlinks.json`. The zero SHA-256 fingerprint is a placeholder. It is not a real signing certificate. Do not treat this as production-ready.

The Android wrapper lives in the private repo `majalen3/pinwraith-android`, package name `io.github.majalen3.pinwraith`. That project does not enroll a Play account or spend money.

## This path is not enough on today's host

Chrome checks Digital Asset Links only at the **origin root**:

`https://<host>/.well-known/assetlinks.json`

The live PWA is a GitHub **project** Pages site at `https://majalen3.github.io/arsenal-pro-bowling/`. After this pull request is merged, the file would be served at:

`https://majalen3.github.io/arsenal-pro-bowling/.well-known/assetlinks.json`

That path is **not** consulted. Until the file is also served at `https://majalen3.github.io/.well-known/assetlinks.json`, or the PWA is moved to a custom domain whose root serves this file, a Trusted Web Activity install will fall back to a Custom Tab and may show a URL bar.

Options, none of which were started by this pull request:

1. A custom domain (for example pinwraith.app) pointed at the PWA, with this file at the domain root. Buying a domain needs a separate spend OK.
2. A user GitHub Pages repo named `majalen3.github.io` that serves the same JSON at the site root. That repo does not exist today and was not created here.

## How to fill the fingerprint later

After a Play Console account exists and a secrets-signed Android App Bundle is uploaded with Play App Signing (the default):

1. Open Play Console → Test and release → App integrity.
2. Copy the **app signing** certificate SHA-256 (colon-separated hex).
3. Replace the zero placeholder in `.well-known/assetlinks.json`.
4. Optionally add the **upload key** SHA-256 as a second array entry so sideloaded or internal builds also verify.
5. Host the updated file at the origin root, as above.

The CI workflow in `pinwraith-android` prints the SHA-256 of whatever key signed that run. If the run used the ephemeral placeholder key, that fingerprint must not go on a live domain.

## What this pull request does not change

It does not change CSP, the service worker, JavaScript, or the no-build-step rule. It does not create `majalen3.github.io`, buy a domain, or enroll in Play.
