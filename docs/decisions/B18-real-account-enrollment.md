# B18 — Real account enrollment

**Status: implementation and local Emulator verification complete; a production Web build compiles with the supplied project config, while live Firebase setup remains unverified.**

## Contract

- Production accounts use Firebase Email/Password Authentication. The user verifies the email before claiming a public handle and profile. Sign-in, session restoration, password reset and verification checks are implemented in the production entry.
- A successful enrollment writes `members/{uid}`, `profiles/{handle}` and `recipientDirectory/{handle}` in one Firestore batch. Firestore Rules require the verified Auth identity, bind all three records, and enforce handle uniqueness through the profile document path. Email addresses stay in Firebase Auth and are not copied into public profile documents.
- The directory is global and keyed by handle. Production profile and post access rejects synthetic seed personas. Seed personas and posts carry synthetic markers; directory queries additionally require `userAccount == true`.
- Production feed reads require `synthetic == false`; the client query and composite indexes include that condition. The Functions publication handler writes the catalog marker explicitly and is covered by an isolated production-claims Emulator test; deployment remains separate.
- `lib/main_production.dart` accepts a non-demo Firebase Web project only from an HTTPS origin. It has no Emulator fallback. Auth persists locally in the browser; Firestore disk persistence is disabled.

## Build

The supplied Firebase Web app configuration is stored in the gitignored `.local/firebase-production.json`, with `TRIPMATE_MODE=PRODUCTION` and the matching `TRIPMATE_PROJECT`. Required values are `TRIPMATE_FIREBASE_API_KEY`, `TRIPMATE_FIREBASE_APP_ID`, and `TRIPMATE_FIREBASE_MESSAGING_SENDER_ID`; optional values are `TRIPMATE_FIREBASE_AUTH_DOMAIN`, `TRIPMATE_FIREBASE_STORAGE_BUCKET`, and `TRIPMATE_FIREBASE_MEASUREMENT_ID`.

```powershell
. .\.local\activate.ps1
.\scripts\build-production.ps1
```

This builds `app/build/production`; it does not deploy or connect to a live Firebase project. Do not commit the local configuration file.

## Before a real release

1. Confirm the supplied Web app config matches the private Firebase project and registered Web app.
2. Enable Email/Password Auth, configure verification and password-reset email actions, and authorize the HTTPS origin. Configure the exact app origin and `TRIPMATE_STORAGE_BUCKET=tripmate-518b6.firebasestorage.app` for the media function.
3. Review and deploy Firestore Rules and indexes to that project; publish an approved production catalog.
4. Review region, IAM, retry limits, Storage bucket and service configuration, then deploy Rules, Storage Rules and Functions. Functions now cover trip edits, stories, sharing, deletion and private image/video media in isolated Emulators; nothing is deployed. The pinned Linux FFmpeg packages were installed and ELF-checked locally; execute them in a Linux runtime, verify Cloud Build and choose a scheduled-retention approach before release.
5. Serve the build over HTTPS and verify registration, email verification, duplicate-handle rejection, sign-in, password reset and account suppression against the selected project.

## Production-path boundary

Local production-claim tests cover account enrollment, password recovery, 1–5 star review rules and intent queues. The production session connects the social repository; trip edits/deletion, story publication/removal, sharing, cleanup and private image/video media use Functions handlers with Admin Firestore/Storage. Verified-member flows, audience checks and denial cases passed isolated Emulators; see [PRODUCTION-BACKEND-EMULATOR](../qa/afterglow/PRODUCTION-BACKEND-EMULATOR.md). This does not make the app production-ready: nothing is deployed to `tripmate-518b6`; the current build has no media endpoint configured, Linux FFmpeg binary presence is checked but Linux execution and Cloud Build are not, media cleanup is unscheduled, and live Auth/email, IAM, cost and service behavior remain unverified.

## Verification performed

- `afterglow-registration.test.mjs` passes against an isolated Firestore Emulator using verified-password Auth token claims. It covers enrollment, unique-handle collisions, a Unicode display name, public profile sync, non-owner access denial and synthetic profile/directory/post isolation.
- `afterglow-registration-flow.test.mjs` passes against isolated Auth and Firestore Emulators using actual Email/Password accounts and verified ID tokens under a non-demo test audience. It verifies the captured local email action code, rejects enrollment before verification without partial records, atomically enrolls all three records, exercises password reset/sign-in, rejects a duplicate handle without leaving a member row, and verifies production review-rule ownership and rating/comment validation. Reproduce with `scripts/test-registration-flow.ps1`; both verification and reset emails stay in the Auth Emulator OOB inbox.
- `afterglow-inbox.test.mjs` and `afterglow-discussion.test.mjs` pass against the local Firestore Emulator rules.
- Flutter analysis and the account-enrollment/runtime tests pass locally.
- A production Web compile smoke passed with placeholder Firebase Web values. This does not establish that email delivery, Firestore indexes, production authorization or deployment works in a real project.
- On 2026-12-06, `scripts/build-production.ps1` compiled `app/build/production` with the supplied Web config. Static artifact checks found the project ID, App ID, Storage bucket and Measurement ID (`.local/firebase-production-build-receipt.json`). The build made no live Firebase request and did not deploy; Auth settings, email delivery, deployed rules/indexes, Hosting and worker services are still unverified.
- The Auth/review integration and seven-sample local enrollment/review benchmark receipt is `.local/afterglow-registration-flow/20261206-182816-774/receipt.json`. It does not test the Flutter production build on an authorized HTTPS origin or external email delivery.
- The verified-member Functions/Rules/Storage integration passed on 2026-12-06 using Node 22.23.5, including trip edits, story publication/feed visibility, an edit that removed a video while retaining its image, media retirement/read denial, private/member image/video reads, private Storage enforcement, unverified/cross-owner denials, share revocation, expired orphan cleanup and trip/story deletion. Receipt: `.local/afterglow-functions-emulator/20261206-123550-006/receipt.json`. This is not live-project or deployment evidence.
- The pinned `ffmpeg-static@5.3.0` and `ffprobe-static@3.1.0` packages produced Linux x64 ELF files in an isolated local install. Their paths, lengths and SHA-256 hashes are recorded in `.local/afterglow-linux-deps-20261206-124450-344/receipt.json`. This host has no WSL/Linux runtime, so binary execution and Cloud Build remain unverified.
