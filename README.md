# FitPath — Android & iPhone app

Personal fitness app: daily workout pack, 15–20 min quick mode, 3D trainer, yoga & pranayama,
gym equipment exercises, diet, background step counter, Gujarati language.

## Folder map
| Folder | What it is |
|---|---|
| `src/` | The app itself (`index.html`), the phone bridge (`native.js`), family sync (`sync.js`, `firebase-config.js`), the dashboard (`dashboard.html`), `privacy.html` |
| `firestore.rules` | Security rules for the family dashboard database |
| `scripts/build.mjs` | Builds `www/` — bundles fonts, three.js and pdf.js so the app works **offline** |
| `android/` | Android Studio project (custom background step-counter service in `app/src/main/java/com/pratik/fitpath/`) |
| `ios/` | Xcode project (steps via Apple's motion sensor) |
| `assets/` | App icon and splash source images |
| `store/` | Store listing text (English + Gujarati) and privacy-form answers |
| `.github/workflows/` | Automatic builds: Android APK/AAB, iOS build check, web app on GitHub Pages |

## Build on your computer
Needs **Node.js 24+**. Android needs Android Studio; iPhone needs a Mac with Xcode 26+.

```bash
npm install
npm run build          # makes www/
npx cap sync           # copies www/ into android/ and ios/
npx cap open android   # opens Android Studio → Run ▶ on your phone
npx cap open ios       # opens Xcode (Mac only) → Run ▶ on your iPhone
```
After any change in `src/`, run `npm run build && npx cap sync` again.

## Quick try without the stores
- **Android:** push to GitHub → Actions → "Android app" → download `fitpath-debug-apk` → install on the phone (allow "install unknown apps").
- **Any phone:** the "Web app" workflow publishes to GitHub Pages. Open the link in Chrome/Safari → *Add to Home Screen*.
  (The web version counts steps only while the screen is on.)

See **PUBLISHING.md** for Google Play and App Store, and **FIREBASE-SETUP.md** for the family dashboard.
