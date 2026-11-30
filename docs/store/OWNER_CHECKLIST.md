# Owner checklist — steps only you can do

This scaffold does not open a store account, spend money, contact Google or Apple, create signing keys, or recruit testers. The items below are the ones that cannot be done from this repo alone. None of them has been started.

Fees below were read from Google's and Apple's own pages on 29 November 2026 (America/Chicago). They can change.

# Before either store

- [ ] Fill the Privacy and Terms blanks (operator name, contact email, effective date, governing law, age rule, backup retention, how changes are announced), or accept the draft banner in writing for a limited use. A store listing should not go out with yellow blanks. This is not legal advice; attorney review is your call.
- [ ] Add an in-app delete for backup-code server copies, or accept that deletion of that copy is email-only, and say so in the Data safety form.
- [ ] Confirm the package / bundle id `app.pinwraith` or give a different one **before** the first upload. It is treated as permanent.
- [ ] Decide whether to stay on the GitHub Pages project URL or to buy a custom domain. Digital Asset Links cannot be served from `/arsenal-pro-bowling/.well-known/` — see [ASSET_LINKS.md](ASSET_LINKS.md).
- [ ] Shoot store screenshots on a real iPhone and a real Android phone. See [SCREENSHOTS.md](SCREENSHOTS.md).
- [ ] Review [DATA_SAFETY.md](DATA_SAFETY.md) and [CONTENT_RATING.md](CONTENT_RATING.md) and settle the marked UNKNOWNs.

# Google Play (US$25, one-time, only after a spend OK)

- [ ] Approve the US$25 Play Console registration fee. Google's Get started page (checked 29 November 2026) says the fee is not refunded if identity information is invalid.
- [ ] Choose a **personal** or **organization** account. An organization account needs a D-U-N-S Number (Google and Apple both say to get it from Dun & Bradstreet, not a reseller; it is free in most jurisdictions). You can choose differently on Play and on Apple.
- [ ] Create the Play Console account yourself and complete identity verification (government ID and a card in the account holder's legal name, as Google requires at the time).
- [ ] If the account is personal (accounts created after 13 November 2023): run a closed test with **at least 12 testers opted in continuously for 14 days** before applying for production. A drop-out restarts that person's 14 days. You have no private testers today. This bot does not recruit and will not message anyone to join a test.
- [ ] If the account is personal, also verify an Android device in the Play Console app, as Google currently requires for publishing.
- [ ] Create an upload key **on a machine you control**. Store it in a password manager or other private backup, not in this repo and not in chat. Play App Signing will hold a separate app-signing key; you will need that SHA-256 for `assetlinks.json`.
- [ ] Put the SHA-256 in `assetlinks.json` and serve it at the origin root (custom domain or `majalen3.github.io` user site).
- [ ] Complete the Data safety form, the IARC questionnaire, the store listing, and the privacy policy URL, then upload a signed AAB. Apply for production only when the testing rule (if personal) is met.
- [ ] Production-access review, per Google, usually takes seven days or less and can take longer.

# Apple App Store (99 USD/year, only after a spend OK)

You do not need to own a Mac. A signed IPA can be built on GitHub-hosted macOS runners in this public repo after you have an Apple Developer account and certificates. This PR's iOS workflow only compiles an **unsigned simulator** build, which does not prove App Store signing.

- [ ] Approve the 99 USD/year Apple Developer Program fee.
- [ ] Choose individual or organization. Individuals appear under their legal name as the seller. Organizations need a legal entity, binding authority, a work email, a real website, and a D-U-N-S Number. Sole proprietors enroll as individuals on Apple.
- [ ] Enroll and complete Apple's identity verification yourself.
- [ ] Create signing certificates and a provisioning profile in the Apple Developer account. Store the certificate and the private key as GitHub Actions secrets (for example `IOS_CERTIFICATE_BASE64`, `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`), never in the repo and never pasted into chat.
- [ ] Answer export-compliance / encryption questions in App Store Connect honestly. The app uses HTTPS. Whether you can claim an exemption is your call; this bot will not file the form.
- [ ] Complete the App Privacy nutrition label from [DATA_SAFETY.md](DATA_SAFETY.md), the age-rating questions, and the listing, with a filled privacy URL.
- [ ] Ship a TestFlight build to at least one real iPhone and walk pack, score, and an import before asking for App Review.
- [ ] Submit for App Review only when you say go. Guideline 4.2 (minimum functionality) is a real risk for a web wrapper. Approval is not assumed. The haptics and Files / share-sheet import stubs in `native/ios` still need to be wired to the web app before they count as shipped native value.

# Things this bot will still not do without a specific OK

- Pay, enroll, or submit a listing.
- Email or message Google, Apple, testers, or anyone else.
- Create, hold, or print a signing key, certificate, password, or secret.
- Merge or deploy this PR.
- Buy a domain or change live DNS.
- Recruit the 12 Play testers.
