# Publishing FitPath

Only you can do the final upload — both stores need your own developer account, and the store review is done by Google/Apple.

## 0. Before anything
1. Change the app ID if you like: `appId` in `capacitor.config.json` (now `com.pratik.fitpath`). It must be unique and **can never change after the first upload**. If you change it, also change `applicationId`/`namespace` in `android/app/build.gradle` and the bundle ID in Xcode.
2. `src/privacy.html` already has your name (Pratik) and contact email; update the date when the policy changes. It is hosted (GitHub Pages does this automatically → `…/privacy.html`).
3. Have a native Gujarati speaker check the Gujarati text.
4. Version: `versionCode` / `versionName` in `android/app/build.gradle`; Version / Build in Xcode. Increase for every update.

## 1. Google Play (Android) — one-time US$25
1. Create a developer account: https://play.google.com/console (new personal accounts must run a **closed test with at least 12 testers for 14 days** before production).
2. Make your signing key once: `./scripts/make-keystore.sh` — back up `fitpath-release.jks` and its passwords. Losing them means you can't update the app.
3. Build the release bundle (`.aab`), either:
   - Android Studio → Build → Generate Signed Bundle → Android App Bundle, or
   - GitHub: add the 4 secrets printed by the script → Actions → "Android app" → download `fitpath-play-store-aab`.
4. Play Console → Create app → upload the `.aab` to Internal testing first, then Closed testing → Production.
5. Store listing: copy from `store/listing-en.txt` and `store/listing-gu.txt` (add Gujarati as a translation). Screenshots: at least 2 phone screenshots.
6. App content: privacy policy URL, Data safety, Health apps, Foreground service (health) — answers in `store/privacy-answers.md`.

## 2. Apple App Store (iPhone) — US$99 per year
1. Enrol: https://developer.apple.com/programs/ (individual or organization).
2. You need a **Mac with Xcode** (or a cloud Mac such as Codemagic / Xcode Cloud).
3. `npm install && npm run build && npx cap sync ios && npx cap open ios`
4. In Xcode: App target → Signing & Capabilities → select your Team; set the Bundle Identifier.
5. Product → Archive → Distribute App → App Store Connect → Upload.
6. https://appstoreconnect.apple.com → My Apps → + New App → fill listing (English, add Gujarati text in the description), App Privacy = "Data Not Collected", screenshots (6.9" iPhone), then Submit for Review. TestFlight lets you test on your iPhone first.

## 2b. Try it on your own iPhone without the App Store (free Apple ID)
1. Download `FitPath-unsigned.ipa` from the GitHub release **latest-ios**.
2. On a Windows PC or Mac install **Sideloadly** (sideloadly.io) and iTunes/Apple Devices app (Windows).
3. Connect the iPhone by cable → drag the .ipa into Sideloadly → enter your Apple ID → Start.
4. iPhone: Settings → General → VPN & Device Management → trust your Apple ID. Also turn on Settings → Privacy & Security → **Developer Mode** and restart.
5. With a free Apple ID the app stops opening after **7 days**; just repeat step 3. A paid developer account (or TestFlight) removes this limit.

## 3. AI medical-report reading inside the store app
In the prototype the report is read by Claude through the artifact page. A store app can't use that, so the app falls back
to the built-in keyword scan. To add AI later, run your own small server that holds the API key and set
`window.FITPATH_AI_ENDPOINT` in `src/native.js`. **Never put an API key inside the app** — anyone can extract it.

## 4. Store policy notes
- Health claims: keep "not a medical device" in the description and the in-app disclaimer.
- The 3D trainer is an animated figure, not real video — describe it as "3D trainer".
- Apple rejects apps that are "just a website": FitPath is fully offline with native step counting, notifications and voice — mention these in the review notes.
