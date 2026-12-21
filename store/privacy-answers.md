# Store privacy forms — suggested answers

These match how the app is built today (all data stays on the device, no account, no analytics, no ads).
If you later add a server for AI report reading, update these answers.

## Google Play – Data safety
- Does the app collect or share user data? **No** — data is stored only on the device and is never sent to you or third parties.
  (Play defines "collect" as sending off the device. Everything FitPath saves stays in local storage.)
- Is data encrypted in transit? Not applicable (nothing is transmitted).
- Can users request deletion? Yes — Profile → Reset, or uninstall the app.
- Health & fitness / physical activity / location: processed on device only, not collected.

## Google Play – Health apps declaration
- App category: Fitness / activity tracking. Not a medical device.

## Google Play – Foreground service declaration (FOREGROUND_SERVICE_HEALTH)
- Use: counts the user's steps with the step-counter sensor while the app is in the background.
- User-visible: a persistent notification shows today's step count.
- Video: record a short screen video — start step tracking, put the app in the background, show the notification counting up.

## Google Play – Permissions
- ACTIVITY_RECOGNITION: step counting.
- ACCESS_FINE_LOCATION: distance/pace while tracking a walk, run or ride (only when the user starts tracking).
- POST_NOTIFICATIONS: step-count notification and reminders.

## Apple App Store – App Privacy
- Data collection: **Data Not Collected**.
- Motion & Fitness (CMPedometer): used on device for step count.
- Location (When In Use): used on device for distance during tracking.
