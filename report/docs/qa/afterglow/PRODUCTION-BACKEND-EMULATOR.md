# Production backend · Emulator verification

**Status: local production-path code and isolated Emulator integration pass. Nothing was deployed or connected to `tripmate-518b6`.**

## User-visible status · 2026-12-06

The browser preview currently running on `127.0.0.1:7415` is explicitly a **Sandbox sign-in** connected to a local Firebase Emulator. It provides fixture accounts and an email sign-in form, but no visible registration or password-recovery entry. The production account-enrollment rules and recovery flow pass the local Auth/Firestore test, but this preview does not let a real user reach them. See [user journey findings](USER-JOURNEY-REPORT.md).

## Implemented locally

- Firebase Functions v2 handlers use the Admin SDK for trip edits, story publication/removal, share changes, trip/story deletion and the authenticated media endpoint.
- The main `firebase.json` now points Functions deployment at the repository's Firebase package root and pins the runtime to Node.js 22; no deployment command was run.
- The Firestore adapter supports both the existing Web SDK fixture worker and the Admin SDK service handlers.
- Production trip edits/deletion and social/sharing repositories submit validated intents. Rules require an enabled, email-verified Email/Password member; server handlers recheck current ownership and source state.
- The media function verifies revocable ID tokens, verified Email/Password provider claims, enabled membership and active profile state. Upload is origin-allowlisted, rate-limited, byte/type validated, idempotent per draft scope, and writes private Storage renditions with metadata in Firestore. Images are re-encoded to display/thumbnail WebP with source metadata removed. Videos are validated and transcoded to H.264/AAC MP4 with a WebP poster; pinned `ffmpeg-static` and `ffprobe-static` supply production binaries.
- Media reads are served by the authenticated function. It checks owner-only draft access or the post's current version, audience, publication binding, release and asset ownership. Storage Rules deny direct client reads and writes.
- Expired media cleanup runs both opportunistically before uploads and through the hourly UTC `pruneExpiredData` scheduled handler. Each run considers at most 16 media rows and 16 expired operations from each of seven user-scoped collections. Media deletion resumes safely after partial Storage failures. Recovery entries, intents, receipts, and trip operations older than seven days are deleted while operation tombstones remain to reject replay.
- Story publication writes the catalog's actual `synthetic` value, so real posts can pass the production feed query. Publication also updates the post-header attachment projection; the Functions Emulator now verifies the field is written and cleared when an edit has no attachment.
- The production `SessionGate` watches Auth UID changes and server-confirmed membership. It closes an old session on identity change, disabled membership or Firestore authorization denial, even while an action is busy; unconfirmed cache snapshots are ignored and transient network failures do not force logout. Five focused Dart tests pass, and the recovery Emulator confirms that disabling membership denies an already-open member listener.

## Emulator coverage

Run `scripts/test-functions-emulator.ps1`. It starts isolated Auth, Firestore, Functions and Storage Emulators on the demo project `demo-tripmate-functions`. The passing Node 22.23.5 run verifies:

- A verified member adds an activity through an edit intent; the handler commits the itinerary, revision and receipt.
- Authenticated image upload and generated MP4 transcode, same-scope retry, private draft read, public members-feed image/video reads and private-story owner-only read.
- Unverified accounts, disallowed origins, cross-owner draft reads and direct Storage reads are denied; invalid MIME is rejected.
- Expired orphan metadata and Storage objects are removed on the next upload.
- The scheduled handler is called directly in the integration test because the Functions Emulator does not run scheduler triggers. It removes two expired media rows and four Storage renditions, prunes seven expired operation records, preserves a fresh operation, and returns zero changes on a second run.
- Story preview/publish/edit, production-feed visibility, retiring an asset removed during edit while keeping the retained image readable, author removal and cleanup; owner share revocation; trip deletion; malformed server intent rejection.
- A separate Auth/Firestore/Storage export-import rehearsal restores a verified account, an owner-only Firestore draft and a private Storage object, then rechecks owner/other-member access and live membership revocation. See the receipt in `FUNCTIONAL-QA.md` and the recovery runbook.

Latest receipt: `.local/afterglow-functions-emulator/20261206-134342-501/receipt.json` (`result: PASS`, Node v22.23.5). `scripts/test-web-firestore-port.ps1` separately passes the existing B06 worker through the Web SDK adapter. The latest Auth/Firestore enrollment and review rules receipt is `.local/afterglow-registration-flow/20261206-210019-700/receipt.json` (`status: PASS`, 10 checks).

## Still unverified

- No Functions, Rules, indexes, Storage Rules, Hosting or catalog deployment was made. Live Auth settings, verification/reset email delivery, HTTPS origin, IAM, real media bucket and exact media CORS origin remain unverified.
- Configure `TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT` in the private production build config as the HTTPS Functions URL ending in `/v5/media`; set the actual bucket as `TRIPMATE_STORAGE_BUCKET` (or confirm it is present in the Functions `FIREBASE_CONFIG`) and set the exact app origin in `TRIPMATE_AFTERGLOW_MEDIA_ORIGINS`. The production build leaves media disconnected when the endpoint is absent.
- The emulator video test executes verified Windows FFmpeg tools. A separate isolated install of the pinned `ffmpeg-static@5.3.0` and `ffprobe-static@3.1.0` packages produced Linux x64 ELF binaries; SHA-256s and lengths are in `.local/afterglow-linux-deps-20261206-124450-344/receipt.json`. This Windows host has no WSL/Linux runtime, so it did not execute those binaries. Their Cloud Build install, cold start and transcode in deployed Linux Functions remain unverified.
- Node 22 reports the 11-listener threshold from the `@google-cloud/storage`/`teeny-request` PassThrough pipeline on video reads. The trace points to that dependency path; the request test still passes. Check whether the warning occurs with the deployed Linux build before release.
- The schedule definition, bounded handler and cleanup logic are implemented and directly tested. No Cloud Scheduler job was deployed, so production invocation, scheduler IAM, retries, billing and runtime cadence remain unverified.
- The Emulator does not measure production latency, billing, storage, egress or retry behavior at scale.
