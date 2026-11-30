# PinWraith iOS Capacitor wrapper

Scaffold only. The owner has no Mac; CI compiles an unsigned iOS Simulator build on `macos-latest`. This is not a signed IPA and is not an App Store submission.

The wrapper lives entirely under `native/ios`. It does not change the web app's CSP, its no-build rule, or its service worker. CI copies the web files into `www/` at build time (`scripts/sync-web.sh`); those copies are gitignored.

## Bundle id

`app.pinwraith` is a placeholder, the same as the Android application id. Confirm it with the owner before the first App Store upload. It is treated as permanent.

## Local or CI compile (no signing)

```bash
cd native/ios
npm ci
npm run sync
xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY= \
  build
```

Capacitor 8 uses Swift Package Manager, so there is no `Podfile` and no `.xcworkspace`. Open `ios/App/App.xcodeproj` on a Mac or in Xcode Cloud later, not a workspace.

A signed device or App Store build needs an Apple Developer Program membership, certificates, and GitHub secrets. Those are owner-only steps (see `docs/store/OWNER_CHECKLIST.md`). Do not put a certificate in this folder.

## Guideline 4.2 stubs (low risk, not hooked to the web app yet)

Apple's Guideline 4.2 requires the app to go beyond a repackaged website. This scaffold includes, but does **not** yet wire into the web UI:

- `@capacitor/haptics` and a `PinWraithNative.hapticCommit()` plugin method, for a later hook on scoring confirms and other commit actions.
- `CFBundleDocumentTypes` for CSV and PDF, `LSSupportsOpeningDocumentsInPlace`, and a plugin method `consumeOpenedFile()` so a later hook can pass a Ruby CSV or LaneTrax PDF into the existing on-device importers.
- Bundled web assets (not a `server.url` that just opens the live website), so the first launch can work without the network once the files are on the device. Account sync and ball-spec lookup still need the API.

These stubs are not enough, by themselves, to claim a 4.2 pass. Do not submit this scaffold to App Review until the web app actually calls them and a TestFlight install has been tried on a real iPhone. Approval is not assumed.

There is no Share Extension target in this PR (higher provisioning risk). The document types let Files and the system share sheet offer PinWraith as an opener once signing is in place.

## Capacitor versions

Pinned to Capacitor 8.6.3 in `package-lock.json`, with matching official plugins. Regenerating:

```bash
cd native/ios
npm ci
npx cap add ios   # only if the ios/ project was removed
npm run sync
```
