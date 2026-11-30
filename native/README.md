# PinWraith native store wrappers

These folders are outside the web root and are not precached by the service worker. They do not change the web app's CSP, its no-build rule, or its offline behaviour.

| Path | What |
|---|---|
| [android/](android/) | Trusted Web Activity (Bubblewrap 1.28.0 template, androidbrowserhelper 2.8.0). Package id `app.pinwraith` is a placeholder. CI builds a debug APK and AAB. |
| [ios/](ios/) | Capacitor 8 iOS wrapper. Same placeholder bundle id. CI compiles an unsigned iOS Simulator build on `macos-latest` (no local Mac). |
| [../docs/store/](../docs/store/) | Listing copy, Data safety / privacy nutrition, ratings, screenshot list, asset-links plan, and the owner-only checklist. |

No Play or Apple account is created from this tree. No signing key is committed. Do not merge without the owner's OK.

Digital Asset Links cannot be served from this GitHub Pages project site. See [docs/store/ASSET_LINKS.md](../docs/store/ASSET_LINKS.md).
