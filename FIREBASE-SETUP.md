# Family dashboard – Firebase setup (about 15 minutes, free)

The app works offline without this. These steps switch on the family dashboard.

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com → **Create a project** → name it e.g. `fitpath-family` (Google Analytics: not needed).
2. **Build → Firestore Database → Create database** → choose location **asia-south1 (Mumbai)** → Start in **production mode**.
3. **Build → Authentication → Get started**, then on the **Sign-in method** tab enable:
   - **Anonymous** (each phone signs in silently)
   - **Email/Password** (your dashboard login)

## 2. Create your dashboard login
Authentication → **Users** → **Add user** → your email + a strong password.
Copy the **User UID** shown in the list.

## 3. Lock the data down (important)
1. Open `firestore.rules` in this project and replace `PASTE_ADMIN_UID_HERE` with your User UID.
2. Firebase console → Firestore Database → **Rules** → paste the whole file → **Publish**.
   Now each phone can only write its own record, and only your login can read everyone's.

## 4. Connect the app
1. Project settings (⚙) → General → **Your apps** → **Web (</>)** → register app "FitPath".
2. Copy the `firebaseConfig = { ... }` values.
3. Paste them into `src/firebase-config.js` as `window.FITPATH_FIREBASE = { ... };`
   (On GitHub: open the file → ✏️ Edit → Commit. The APK, iPhone file and web app rebuild by themselves.)
   Or send the values to Claude and it will do it. They are not secret – security comes from the rules in step 3.
4. Authentication → Settings → **Authorized domains** → add `pratikjani99-maker.github.io`.

## 5. Use it
- Each family member installs the new app → **Profile → Family dashboard → Share my name and activity**.
  Body stats and medical details have their own extra switches.
- Dashboard: **https://pratikjani99-maker.github.io/fitpath-app/dashboard/** → sign in with your email login.
  (Needs GitHub Pages switched on: repository Settings → Pages → Source: GitHub Actions.)

## Notes
- Free Spark plan limits (50,000 reads / 20,000 writes a day) are far above what a family uses.
- Data protection (DPDP Act 2023): sharing is opt-in with a clear notice, health data has its own consent, and members
  can delete their shared data from the app. Update `src/privacy.html` with your name and email.
- To remove a member's data yourself: Firestore → `users` → their document → delete (and its `days`, `workouts`).
