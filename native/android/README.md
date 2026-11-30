# PinWraith Android Trusted Web Activity

Scaffold only. This folder is a Trusted Web Activity wrapper around the live PWA at <https://majalen3.github.io/arsenal-pro-bowling/>. It does not copy or build the web app, and it is not precached by the service worker.

No Play account, signing key, or store listing is created from this folder. CI builds an unsigned/debug APK and AAB only.

## Package id

`app.pinwraith` is a placeholder. Confirm it with the owner before the first Play upload. Google treats the application id as permanent.

## How to build (CI or a machine with the Android SDK)

```bash
cd native/android
./gradlew :app:assembleDebug :app:bundleDebug
```

Outputs:

- `app/build/outputs/apk/debug/app-debug.apk`
- `app/build/outputs/bundle/debug/app-debug.aab`

There is no release signing config in the repo. Do not add a keystore here.

## Bubblewrap

This project is a hand-filled snapshot of the [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) 1.28.0 template, with `jcenter()` replaced by `mavenCentral()` and `com.google.androidbrowserhelper:androidbrowserhelper:2.8.0`. The source of truth for a later regenerate is `twa-manifest.json`:

```bash
npx --yes @bubblewrap/cli@1.28.0 update
```

Do not run `bubblewrap init` in a way that writes a signing key into this folder. This scaffold intentionally omits `signingKey` fields.

PWABuilder CLI (`@pwabuilder/cli`) is an alternative packager that also produces a TWA; it is not wired in CI so we do not need two generated trees.

## Digital Asset Links

A TWA stays in the app (no Chrome URL bar) only after Digital Asset Links succeed. Chrome fetches:

```
https://<host>/.well-known/assetlinks.json
```

That path is the **origin root**. It is not a file inside the GitHub Pages *project* site.

The live app is a project site:

- App URL: `https://majalen3.github.io/arsenal-pro-bowling/`
- Origin: `https://majalen3.github.io`
- A file committed as `.well-known/assetlinks.json` in *this* repo would be served at `https://majalen3.github.io/arsenal-pro-bowling/.well-known/assetlinks.json`, which **Chrome will not use**.

Options, none of which have been started:

1. **Custom domain** (for example `pinwraith.com` or `pinwraith.app`), after a spend OK. Point the TWA `host` at that domain and serve `https://<domain>/.well-known/assetlinks.json`. This is the cleanest long-term path.
2. **User-site repo** `majalen3.github.io`. A GitHub Pages *user* site can serve files at `https://majalen3.github.io/.well-known/assetlinks.json` while this project site stays at `/arsenal-pro-bowling/`. The TWA host stays `majalen3.github.io`.
3. **Play App Signing fingerprint, later.** After a Play account and the first upload, Play gives a SHA-256 fingerprint for the app-signing key. That value goes in `assetlinks.json`. It does not remove the need to *serve* the file at the origin root. A debug or upload-key fingerprint is a different SHA-256 and is only for sideload testing.

A template is in `docs/store/assetlinks.template.json`. Do not put a real fingerprint in the repo until the owner has a key and has chosen option 1 or 2.

Until asset links verify, a sideloaded TWA may open with the Chrome URL bar (a Custom Tabs fallback). That is expected.

## Start URL and shortcuts

`startUrl` and the three shortcuts follow the live web manifest as of v85 (`#/lane`, `#/arsenal`, `#/patterns`), including leftover names that a separate Now-phase change may rename. This wrapper should be updated when the web manifest is.

## Web app rules this wrapper must not break

- The web Content-Security-Policy, the no-build web app, and offline behaviour stay unchanged.
- This tree stays under `native/` and is outside the service worker shell list.
