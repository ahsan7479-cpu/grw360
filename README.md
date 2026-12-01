# GRW 360

React + TypeScript + Vite + Firebase application for Gujranwala.

## Local development

Requirements: Node.js 22.16+.

```bash
npm install
copy .env.example .env.local
# Add server secrets only to .env.local; never commit that file.
npm run dev
```

If you use Bun, run `bun install` to generate a fresh lockfile from `package.json`.
This repair package intentionally does not include a stale lockfile.

## Production web build

```bash
npm run build
npm run preview
```

## Firebase Hosting

The repository includes Firebase Hosting, Firestore rules and Storage rules configuration. Hosting rewrites `/api/**` to the Cloud Run service `grw360-api` in `asia-south1`; that service must be deployed and secured before the AI endpoint is exposed. Do not deploy rules until they have passed Firebase Emulator tests against the live app flows. Deploy Hosting separately with `firebase deploy --only hosting` after signing in with an authorized Firebase account. Never deploy rules blindly to the live project.

## Android / Google Play

Capacitor 8 configuration is included. Read [`docs/launch/FIREBASE_HOSTING_ANDROID_PLAYSTORE.md`](docs/launch/FIREBASE_HOSTING_ANDROID_PLAYSTORE.md) before generating the Android project. The application ID is provisional and must be confirmed before the first Play Console release.

## Important

This project is not yet approved for public production launch. See [`LAUNCH_READINESS.md`](LAUNCH_READINESS.md) for changes and unresolved security, payment, rider tracking, policy and QA blockers. The app's Firebase project ID and Capacitor application ID must be checked by the owner before deployment or Play Store publication.


## Current payment channels

For GRW 360 platform transfers, the accepted methods are Easypaisa and Meezan Bank only. Receiving account details are hidden until the Owner confirms them in deployment environment variables. Wallet top-ups stay pending for Admin review. Subscription request/review, immutable subscription payment ledger and 30-day entitlement handling are implemented in the server source, but collection is disabled by default and requires verified account details plus Cloud Run/Firebase Admin setup. This is manual statement reconciliation, not an automated Easypaisa/Bank gateway. Payouts, paid-category unlocks, post packs and paid surveys remain paused until their own server-ledger workflows are complete. Ride/delivery fares are separate direct rider settlements and currently offer Cash or Easypaisa; GRW 360's bank account must not be mistaken for an individual rider's bank account.


## Business, Islamic tools and ride tracking

- Ads and Surveys are grouped under Explore/Home → Business Centre.
- Prayer times are requested daily from AlAdhan using Gujranwala as the default location, Karachi calculation method and Hanafi Asr. The Mazhab screen can use device GPS for location-specific times and Qibla bearing.
- Foreground live ride GPS is stored in a private ride subcollection and is readable only by the assigned passenger/rider or authorized Admin while the ride is active. Background tracking and turn-by-turn route/ETA are not yet implemented.
- Prayer alerts are browser notifications while the Mazhab screen remains open; they are not background/closed-app alarms.

## Product and Admin documentation

- Application structure: `docs/product/GRW360_APPLICATION_STRUCTURE.md`
- Admin Panel audit: `docs/admin/GRW360_ADMIN_PANEL_AUDIT.md`
- Premium release gates: `docs/quality/GRW360_PREMIUM_RELEASE_GATES.md`

These documents distinguish source-level implementation from functionality that still requires Firebase Emulator, staging, payment and physical Android testing.


## Inspection and Pro Membership

- See `docs/business/GRW360_PRO_MEMBERSHIP_SYSTEM.md` for the Pro plan model and payment safety rules.
- See `docs/quality/GRW360_INSPECTION_FINDINGS_2026-12-01.md` for this inspection pass and remaining release blockers.
- Demo/sample records are disabled by default, including in development. To explicitly enable sample records for an isolated UI preview only, set `VITE_ENABLE_DEMO_DATA=true`. Never enable this flag for a live deployment.
- Citizen Plus and Service Provider Pro have staged server request/review/expiry paths, but payment collection remains disabled until the Owner confirms receiving accounts and completes staging tests. Rider Pro and Shop Pro remain Coming Soon because their earning/order entitlements are not complete. See `docs/business/GRW360_SUBSCRIPTION_BACKEND_IMPLEMENTATION.md` for the exact environment gates and release checks.
