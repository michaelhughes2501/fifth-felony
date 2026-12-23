# Open Road Android app (Google Play)

The Android app is a Capacitor 8 shell that opens the live site,
`https://fifth-felony.vercel.app`, inside the app. Sign-in, the community,
reports, blocking and account deletion all run on the site, so every fix that
ships to the site reaches the app without a new upload. If the phone is
offline, the app shows `www/offline.html` with the 911 and 988 numbers.

- App id: `com.feloniousapps.openroad` (can't change after the first Play upload)
- App name: Open Road
- Target SDK 36, min SDK 24, backups off
- This folder has its own `package.json`, so the website's build on Vercel never installs Capacitor.

If the site moves to a custom domain, change `server.url` in
`capacitor.config.json` and upload a new version.

## Before the first build

1. The site must be reachable without a Vercel sign-in. In Vercel, project
   `fifth-felony` > Settings > Deployment Protection, the production domain
   has to be public (Standard Protection leaves production public).
2. For Crashlytics/Analytics, download `google-services.json` for package
   `com.feloniousapps.openroad` from the clean Firebase project
   `oakwood-feloniousapps` and place it in `android/app/`. It is git-ignored;
   never commit it. Without it the build simply has no Firebase.
3. Put the upload key in `android/`: copy `open-road-upload.jks` and
   `open-road-keystore.properties` (renamed to `keystore.properties`) from the
   android-signing folder. Both are git-ignored; never commit them.

## Build the signed bundle

Needs Android Studio (Android SDK platform 36), JDK 21 and Node 22.

```powershell
cd android-app
npm install
npm run app:bundle                # versionCode 1, versionName 1.0.0
npm run app:bundle -- 2 1.0.1     # every later upload needs a higher versionCode
```

Bundle: `android-app\android\app\build\outputs\bundle\release\app-release.aab`

## Play Console notes

- Privacy policy: https://fifth-felony.vercel.app/privacy
- Account deletion: https://fifth-felony.vercel.app/delete-account
- Child safety standards: https://fifth-felony.vercel.app/child-safety
- User-generated content: posts and replies have Report and Block; moderators
  review reports in /admin > reports; items with 3 open reports are hidden.
- Target audience: 18+.

## Ads, push and the remote-URL shell

- **No ads, no push.** The app bundles no AdMob SDK (no app ID, no
  advertising-ID permission) and no Firebase Messaging (no notification
  permission, no device tokens). Play declarations: ads = No; Data safety
  has no advertising ID and no push token. Scaffolding and the exact
  enable steps are in `../OBSERVABILITY.md` (Ads / Messaging & push);
  setting `ADMOB_APP_ID` fails the build on purpose until then.
- **Remote-URL risk:** this shell loads the live site, so Play
  minimum-functionality/webview scrutiny applies and site changes reach
  the app without a new upload or review. Keep the listing matched to the
  live site, keep the offline 911/988 page working, and bundle the web
  build into the shell before adding native ads or push.
