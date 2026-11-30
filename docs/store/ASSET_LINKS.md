# Digital Asset Links plan

A Google Play Trusted Web Activity stays full-screen (no Chrome URL bar) only when Digital Asset Links verify. Chrome requests:

```
https://<origin>/.well-known/assetlinks.json
```

`<origin>` is scheme plus host, with no path. For the live app:

| | URL |
|---|---|
| App (PWA) | `https://majalen3.github.io/arsenal-pro-bowling/` |
| Origin | `https://majalen3.github.io` |
| Where Chrome looks | `https://majalen3.github.io/.well-known/assetlinks.json` |
| What this repo can serve today | `https://majalen3.github.io/arsenal-pro-bowling/.well-known/assetlinks.json` |

GitHub Pages **project** sites are published under `/<repo>/`. A `.well-known/assetlinks.json` file committed in `majalen3/arsenal-pro-bowling` would be served under that path and would **not** satisfy the check. This is why the file is not added to the web root in this PR.

## Options (none started)

1. **Custom domain**, after a spend OK. Buy and point `pinwraith.com` and/or `pinwraith.app`, serve `assetlinks.json` at `https://<domain>/.well-known/assetlinks.json`, and change the TWA `host` and `startUrl` in `native/android/twa-manifest.json`. This is the cleanest long-term path. Domain prices were last read on 29 November 2026 and are not re-checked here.

2. **User-site repo** `majalen3.github.io`. A GitHub Pages *user* or *organization* site is published at the origin root, so it can serve `https://majalen3.github.io/.well-known/assetlinks.json` while this project site stays at `/arsenal-pro-bowling/`. The TWA host stays `majalen3.github.io`. This repo must not be used to invent or overwrite anything already on a user site; creating that repo is an owner decision.

3. **Play App Signing fingerprint, later.** After a Play Console account exists and an AAB is uploaded, Play shows the SHA-256 of the **app-signing** certificate (and a different SHA-256 for the upload key). Those values go in `assetlinks.json`. This step does not remove the need to *host* the file at the origin root. A debug-keystore fingerprint is only useful for a sideload test and must not be treated as the Play fingerprint.

The template is [assetlinks.template.json](assetlinks.template.json). The `package_name` matches the placeholder id `app.pinwraith`. Leave the fingerprint as the placeholder until a real key exists.

Until the file is served at the origin root and verifies, a sideloaded or internal-track TWA may show the Chrome URL bar. That is expected, not a wrapper bug.

How to test later, after a file is actually served (do not do this against a missing URL and treat a 404 as a pass):

```bash
# Google's statement list statement checker, or:
curl -sS "https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://majalen3.github.io&relation=delegate_permission/common.handle_all_urls"
```

No request has been sent as a submission, and no domain or user-site repo has been created from this work.
