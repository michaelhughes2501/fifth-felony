# Observability, monetization & BigQuery — Open Road (Fifth Felony) (Dec 15, 2026)

## Crashlytics + Google Analytics (wired repo-side, env/config-gated)

- Dec 25, 2026 version update: google-services plugin 4.6.0, Firebase BoM 35.3.0, Crashlytics Gradle plugin 3.0.8 (already current). Conditional gating on private `google-services.json` unchanged (never commit it); ads remain OFF. Before a telemetry-enabled submission: declare Crash logs + Diagnostics (and app interactions for Analytics) in Play Data safety, keep privacy disclosure matching, and force a test crash in a release build to confirm it appears in Crashlytics.
- Android: `android-app/android/app/build.gradle` applies google-services + Crashlytics
  plugins and Firebase Crashlytics/Analytics deps ONLY if
  `android-app/android/app/google-services.json` exists. Without it the build is unchanged.
- Web: `initTelemetry()` loads the GA4 tag only if `VITE_GA_MEASUREMENT_ID`
  is set at build time. Off by default. Pageviews only; never send crisis,
  health, legal, message or other sensitive content as events.
- Firebase Auth/Firestore Android deps were unused (no code references) and
  were removed; sign-in/data stay on Neon. No Firebase before this pass. Vercel hosting (verified live), Neon DB/Auth (env names DATABASE_URL, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET), Render not used. Web GA4 route: GA4 web stream tag via NEXT_PUBLIC_GA_MEASUREMENT_ID (Next.js), not Firebase web SDK, because the site has no Firebase; native Firebase Analytics only for the Android shell crash/usage.

### Owner console steps (exact)
1. Firebase console > select the clean shared project `oakwood-feloniousapps`
   (one project for the batch, separate Android app per package id:
   shared BigQuery/GA4 reporting, per-app crash separation). Do not use the
   old project behind the google-services.json committed in Dec 2026; that
   file was removed from the repo and its client key must be restricted in
   Google Cloud (history still contains it).
2. Add Android app with package id `com.feloniousapps.openroad`; register upload-key SHA-1 and,
   after first upload, Play app-signing SHA-1 (Play Console > App integrity).
3. Download `google-services.json` into `android-app/android/app/`
   (gitignored, never commit).
4. Enable Crashlytics in the Firebase console for the app; build a release
   AAB, install it, force a test crash, confirm it appears in Crashlytics.
5. GA4: Firebase Analytics auto-creates/links a GA4 property; for the website
   create a GA4 web stream and set `VITE_GA_MEASUREMENT_ID` in the host env
   (Render/Vercel), then redeploy. Verify in GA4 Realtime.
6. Before submitting a build with these enabled, update Play Data safety
   (crash logs + app interactions/diagnostics collected, not shared for ads)
   and confirm the privacy policy disclosure matches.

## Monetization assessment
- Recommendation: **Play Billing** for any future premium/subscription inside
  the Android app (Google requires it for digital goods sold in-app);
  **Stripe** only for web-side payments/donations outside the app (never link
  from the app to web checkout to evade Play Billing for digital goods);
  **AdMob not recommended** for this audience/surface.
- No SDK or IDs are wired: no ad unit, product, or price IDs exist yet and
  none were invented. Scaffolding stops at this assessment until Michael
  picks a model and creates the console products.
- Policy guardrails: no ads on crisis/support/safety surfaces; never paywall
  crisis help, safety/report/block, or account deletion; donations must go to
  a real registered org with accurate tax language (no placeholder org/EIN);
  if ads ever ship, declare the advertising ID in Data safety + privacy policy
  and complete Play's ads declaration.

## BigQuery (no client SDK)
1. Use the Google Cloud project behind the Firebase project (enable billing
   only if exceeding free tier).
2. GA4 Admin > Product links > BigQuery links > link the property; choose
   **daily export** (cheaper; streaming export can incur cost).
3. Firebase console > Project settings > Integrations > BigQuery: enable
   Crashlytics export if wanted (optional).
4. Cost note: BigQuery free tier covers 10 GB storage + 1 TB queries/month;
   daily GA4 export for an app this size should stay inside it. Set a billing
   budget alert anyway.
5. Shared vs separate: one shared Firebase/GA4 project for the five-app batch
   (one BigQuery dataset family, cross-app reporting) with a separate Android
   app + GA4 stream per app. Split only if an app gets its own org/owner.

## Ads (AdMob) — scaffolding only, disabled, fail-closed (Dec 22, 2026 audit)
- Status: **no ads anywhere.** No AdMob SDK, no `APPLICATION_ID` meta-data,
  no advertising-ID permission, no web ad tags (AdSense in the app WebView
  would violate AdMob/Play policy anyway). Privacy policy says "we do not
  show ads" and the Play ads declaration is "No ads" — both stay true.
- Gate: `src/lib/ads.ts` (+ `ads.test.ts`, in `npm test`). Empty env =
  disabled; ads need the literal `NEXT_PUBLIC_ADS_ENABLED=true` AND a valid
  `NEXT_PUBLIC_ADMOB_{BANNER,INTERSTITIAL,REWARDED,NATIVE}_UNIT_ID`
  (`ca-app-pub-…/…`, owner-created in AdMob, never hard-coded/invented)
  AND UMP consent (`canRequestAds`) AND an allow-listed route
  (`/`, `/dashboard`, `/jobs`, `/housing`, `/tools`, `/search` only).
  Crisis/support/safety/account/UGC routes — mental health, assistant,
  legal, child safety, community (incl. report/block), login, account,
  settings, delete-account, privacy, terms — can never show any format.
  Rewarded also needs explicit user opt-in. New routes are ad-free by default.
- Android fail-closed: setting `ADMOB_APP_ID`/`-PadmobAppId` fails the
  Gradle build (`android-app/android/app/build.gradle`) until ads land
  end-to-end, so a half-enable can't ship an SDK without consent/disclosure
  (or crash on a missing app ID).
- To actually enable (owner decision — reverses "not recommended" above;
  PC-verified, one change): create the AdMob app + units for
  `com.feloniousapps.openroad`; add `play-services-ads` + UMP
  (`user-messaging-platform`) gated on the app ID with the
  `com.google.android.gms.ads.APPLICATION_ID` meta-data; gather UMP consent
  before `MobileAds.initialize`/any request and expose a privacy-options
  entry point; wire formats through `canShowAd()` only; add `app-ads.txt`
  on the site domain; update the privacy policy (Google AdMob sharing,
  advertising ID) BEFORE release; Play Console: ads declaration = Yes,
  Data safety += Device or other IDs (advertising ID) collected/shared for
  advertising, target-audience/content-rating re-check. Test with Google
  test units on a device — never click live ads in your own app.

## Messaging & push (FCM) — Dec 22, 2026 audit
- There is **no direct messaging**. Member-to-member contact is community
  posts/replies only; the other "chat" is the AI assistant (owner-scoped
  conversations in Neon, moderation on input, crisis reply with 988).
- Report/block/moderation: Report + Block on every post/reply
  (`SafetyActions`), session-authenticated `/api/reports` + `/api/blocks`
  (self-report/block rejected, one open report per member per item),
  3 distinct open reports hide the item, moderators review in `/admin`
  (DB role check) and can remove content; blocks hide both ways and stop
  replies. Direct links now respect the same block/report-hide visibility
  for the post and its replies (previously list-only — fixed in this pass),
  and post creation is rate-limited like replies/reports already were.
- Auth ownership: post/reply edit+delete, assistant conversations, blocks
  and account deletion are all scoped to the session user id in SQL;
  moderator actions re-read the role from the database, never the request.
- **FCM: clean/absent.** No `firebase-messaging` dependency, no
  `POST_NOTIFICATIONS` permission, no device-token table or registration,
  no push sends. The Neon `notifications` table is in-app data only and is
  not read by the app today. Adding push later requires, together:
  clean-project `google-services.json` placed (gated in PR #38),
  `firebase-messaging` gated the same way, runtime notification permission,
  an owner-scoped token table + deletion on account delete, and privacy/
  Data-safety updates (device token = Device or other IDs). Never put
  message/crisis content in a push payload.

## Remote-URL shell — Play risk note
`android-app/capacitor.config.json` loads `https://fifth-felony.vercel.app`
in the WebView (`server.url`); only the offline page is bundled. Risks:
Play minimum-functionality / "webview wrapper" scrutiny, and remote content
changing after review without a new upload. Mitigations in place: native
offline page with 911/988, real account/community/report/block/deletion
functionality, 18+ target audience, app-specific listing/screenshots, and
the production domain kept public (no Vercel sign-in wall). Keep listing
claims matched to the live site, never gate crisis/safety features behind
the network, and plan to bundle the web build into the shell (like the
sibling apps) — that also becomes a prerequisite if native ads/push ship,
since both need native surfaces the remote page cannot provide alone.
Note: the Vercel verified-commits block means site/privacy changes do not
go live until it is resolved and a deploy succeeds.
