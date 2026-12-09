# TripMate V5 Afterglow · Desktop Web

**IN PROGRESS**

The reporting-only QA snapshot dated 2026-12-06 is in [Current progress](CURRENT-PROGRESS-REPORT.md). The manual end-user workflow findings are in [User journey report](USER-JOURNEY-REPORT.md). The open preview at `127.0.0.1:7415` uses Sandbox sign-in and local Firebase Emulators, so it is not a real-user registration environment.

## Baseline

Baseline checked out on `codex/tripmate-web-v1` at `adc0ea9`. The working tree already contained planning changes and the Coastal workspace preview. Afterglow uses the canonical `app/lib/main.dart` entry point with `TRIPMATE_AFTERGLOW=true`. The existing B14, Coastal and native entry points retain their existing UI. Existing Flutter 3.50.1, Dart 3.14.0, Riverpod, go_router and Firebase packages remain in place. The two pubspec checksums were reviewed and repinned for the existing local changes and the SVG dependency.

The baseline release uses `TRIPMATE_MODE=LOCAL_FIXTURE` and the reviewed Singapore catalog. Baseline Chrome screenshots and the request log are in `.local/afterglow-baseline/browser/`. A first local bootstrap without a runtime define reached the application's unsupported-environment gate. The fixture release was then built and used for the baseline. Auth, Firestore and the server-side edit/publication/sharing worker are running on loopback under `demo-tripmate-foundation`.

The source bundle contains 121 Desktop states in 30 groups, 8 full-page Desktop views, 121 iOS references and 121 Android references. The source PNG headers and HTML paths were checked for every entry. The [frame ledger](FEATURE-TRACEABILITY.csv) tracks app evidence and gaps for each state. Review of pixel parity and state coverage remains open.

The Master Goal Markdown from Downloads and the original pasted brief have the same word sequence. All 879 files in the Downloads ZIP are byte-identical to their workspace copies. The original appearance board remains the brand reference.

The current ledger records 125 PARTIAL and 4 NOT TESTED Desktop and full-page states, and 242 mobile references retained as REFERENCE ONLY. The owner deferred four photo-recognition states; these are the four NOT TESTED rows. All eight full-page references now have 1440-px browser captures and remain PARTIAL with open visual differences. 01.01, 02.01, 03.01, 05.01, 06.01, 08.01, 14.01 and 21.01 are PARTIAL. [Known acceptance gaps](KNOWN-ISSUES.md)

## Design and content

The supplied board sets five reference colors. Use twilight ink `#1F2430`, sunset `#FF7A59`, peach `#FFC4A3`, warm ivory `#FFF8F3` and mist blue `#A6B8FF`. Use the darker action coral `#A33829` for functional text and filled buttons. Header assets reuse the handoff's T and navigation SVGs. The browser icon combines the T with the reference's sunset and flight detail. Inter comes from the repo's OFL-licensed subset, including Vietnamese glyphs.

Afterglow uses the existing Singapore catalog and licensed Singapore photos for Today, Explore and supported Place panels. Photos are mapped to known catalog IDs. The thumbnail and detail assets come from the repo's Wikimedia Commons derivatives. The UI labels the photo author and license, with source attribution available from each detail or destination panel. [Source photo credits](../../../../src/app/assets/coastal/CREDITS.txt)

## Architecture and data

The desktop shell routes to Today, Explore, Trips, Community and Saved. Bookmark state is read from the current account on arrival at Saved. The V5 destination link uses the same discovery repository and route query parser as Explore.

```mermaid
flowchart LR
  UI[Flutter desktop and go_router] --> Session[Firebase Auth and Riverpod account scope]
  Session --> Repo[Discovery, trips, sharing, social and discussion repositories]
  Repo --> Rules[Firestore Security Rules]
  Rules --> Data[(Firestore Emulator)]
  Data --> Worker[Local fixture worker or Functions v2 handlers]
  Worker --> Data
  UI --> Media[ID-token HTTPS media endpoint]
  Media --> Storage[(Private Cloud Storage objects)]
  UI --> Photos[Bundled and attributed Singapore WebP assets]
```

The existing schema and authorities for catalog releases, trips, notes, sharing, stories and Saved are documented in the [canonical architecture](../../architecture/WEB-V1-ARCHITECTURE.md). V5 discussions store a comment document at `posts/{post}/postComments/{id}` with `authorId` as the public profile handle, `body` and a server timestamp `createdAt`. Server reads are cursor-paginated in pages of 12, ordered by timestamp and document ID. Rules require an active Firebase membership and a current published parent. Creates bind the visible author to the authenticated member. The body is excluded from indexes, and the author index supports bounded account cleanup. The same client-generated ID is used for retries in an open composer. The worker drains comments before finalizing post removal and removes comments by account when membership is disabled. Rules must be loaded and the worker restarted together before opening the feature.

Production sign-up now uses Firebase Email/Password Auth with verified email, atomic member/profile/handle enrollment and password recovery. Production rules reject unverified accounts and synthetic catalog personas; member search only returns profiles created through real enrollment. `main_production.dart` has no Emulator fallback and requires a non-demo Firebase project on HTTPS. The supplied Web config for `tripmate-518b6` is stored in gitignored `.local/firebase-production.json`, and the production build compiles with its project, app, storage and measurement IDs. Local Auth/Firestore tests cover enrollment, recovery, review CRUD, suppression, Inbox access and owner-private account time-zone/reminder preferences. Isolated Functions/Rules/Storage Emulators now cover production-claim trip editing/deletion, story publication/removal, share changes, image/video upload/read, audience privacy, expired-orphan cleanup, and direct invocation of the bounded hourly media and operation retention handler. The production `SessionGate` also watches Auth UID and server-confirmed membership after sign-in; unconfirmed cache snapshots are ignored, while a changed identity, disabled membership or Firestore authorization denial closes the session. Transient network errors remain retryable. Unit and emulator checks cover this revocation path; all 208 Flutter tests pass and analysis is clean. The production Web build completes locally, and the ten-test attachment-projection suite passes on isolated emulators. A separate isolated export/import rehearsal also preserves Auth, Firestore and Storage together while rechecking member access. No live Auth request, email or Firebase project was contacted. Hosting/origin, deployed Rules/indexes, catalog, Functions IAM and production media endpoint are not configured. Linux FFmpeg files were checked locally but not executed; Cloud Build and actual Cloud Scheduler invocation remain unverified. Trip reminder settings persist per account, but notification delivery is not implemented. See [B18](../../decisions/B18-real-account-enrollment.md) and [the backend Emulator report](PRODUCTION-BACKEND-EMULATOR.md).

The approved member-authored place review stores 1–5 stars and a required comment at `placeReviews/{place}/placeReviewEntries/{profile}`. The deterministic place and profile key supports one review per member, with transactional edit and deletion. The write compares the original server timestamp and accepts equivalent retries without adding a review or moving it in the feed. Rules validate the rating, trimmed-body content, UTF-8 byte limit, active catalog place and owner. Members read bounded pages ordered by server update time and profile ID. Catalog visibility is checked on each read. A member can delete their own entry after the place leaves the catalog. Account cleanup removes reviews by author. Reviews are labeled TripMate member content.

Inbox sends a message and advances its thread in one transaction. Participants load the newest page and can open older pages, and the reader's private marker advances when a new incoming message is visible. Members can send a story reference through Inbox. The recipient sees the story only while the current publication permits it. The account editor persists licensed cover and avatar choices on the member's profile.

The media-enabled preview uses a loopback gateway and a separate Firebase Storage emulator. Owners can attach and reorder up to four photographs in a private draft. The gateway checks file signatures and successful decode, bounds processing, strips metadata, and writes two WebP renditions. The publication worker commits the story and the media references together. [Data model](DATA-MODEL.md)

## Evidence collected

- Chrome 158 in a local release build captured the primary routes at 1440 px and Quick Create at 1024, 1280, 1440, 1920, 2560 and 512 CSS px. It exercised browser Back/Forward and Escape. A clipped screenshot outside the open menu was byte-identical. The reduced-motion journey opened both enabled composers. Evidence is in `.local/afterglow-refined/browser/`, including `receipt.json`.
- A private trip created via Quick Create appeared after an owner reload. A second account saw the denial on the same route. A submitted comment also appeared for the second account after reload, with the author's deletion control absent. The rule suite exercised comment and review ownership, bounds, member access, and physical cleanup. Evidence is in `.local/afterglow-dark/chrome/` and `.local/afterglow-evidence/social-rules.log`.
- Chrome, Edge, Firefox and Playwright WebKit completed the shell and Quick Create smoke path. WebKit was exercised on Windows. Chrome confirmed the Appearance selection across a full reload. Browser receipts are in `.local/afterglow-dark/` and `.local/afterglow-verify/`.
- Chrome verified the member review, profile photos and real story sharing through Inbox. Evidence is in `.local/afterglow-release-candidate/chrome/`.
- The profile photo chooser regression passed in Chrome and Edge: six licensed presets, keyboard Space selection, Cancel discards the pending selection, explicit confirmation saves, and reload verifies persistence before clearing. Receipts and captures are in .local/afterglow-profile-photo-picker/{chrome,edge}/. Flutter analysis and all 38 focused Discovery tests passed.
- Chrome verified Storage photo upload, same-draft retry, member read after sign-in following a reload, and denial of anonymous or other-member draft access. A second photo remained selected while the member liked the story. The like survived reload and the user could remove it. Receipts are in `.local/afterglow-checkpoint/chrome/` and `.local/afterglow-reactions-verified/chrome/`.
- Chrome loaded the stored poster, downloaded the MP4 on demand and played the file for a different member. The media tests exercised JPEG orientation, metadata removal, format validation, MP4 transcoding and physical removal of both stored variants after a simulated expiry. Evidence is in `.local/afterglow-video-live/chrome/` and `.local/afterglow-evidence/media-video-tests.log`.
- The integrated run added cover reorder and story-draft restore with a real photo. The sharing run verified a redacted preview and a view-only link, then confirmed that another browser context's revoke removed access on the open view and after sign-in. [Functional QA](FUNCTIONAL-QA.md)
- Chrome exercised two published Moments at 1440 and 512 CSS px, with keyboard dismissal, reduced motion and automatic progression after explicit resume. It verified that the viewer denied a story withdrawn from another browser context. [Functional QA](FUNCTIONAL-QA.md)
- The Community composer anchors the four Quick Create choices in the feed. Edge checked the menu at 1440 and 512 CSS px, opened the real trip, story and media editors, and verified that the menu closed during route navigation. [Functional QA](FUNCTIONAL-QA.md)
- The opt-in Desktop offline build reopened a seeded synthetic owner download in Chrome and Edge after the browser and its static server both stopped. It rejected a wrong passphrase, opened days one and two with the correct passphrase, and removed the local download while disconnected. [Functional QA](FUNCTIONAL-QA.md)
- From Trips, the offline manager lists owner downloads and paged trip candidates. Chrome and Edge used dedicated local Auth and Firestore emulators to verify online preparation, interruption and recovery after one explicit Retry, the read-only mode switch and ciphertext removal after reconnecting to a deleted trip. [Functional QA](FUNCTIONAL-QA.md)
- Calculated ratios for representative tokens were 14.76:1 for light body text on ivory, 6.66:1 for white on action coral, 15.87:1 for dark body text on canvas and 6.63:1 for dark selected coral on its tinted background. Screen reader testing, complete state contrast and actual browser zoom remain open.

## Running and checking the preview

From the project root, prepare the development dependencies using the [environment guide](../../development.md). The Singapore seed requires the staged, reviewed Web V1 release.

```powershell
# Terminal 1
.\scripts\run-local.ps1 -Mode Emulator -LowMemory

# Terminal 2, after the emulators are ready
.\scripts\seed.ps1 -Catalog SingaporeWebV1
.\scripts\run-afterglow.ps1

# Terminal 3
if (Test-Path .\.local\activate.ps1) { . .\.local\activate.ps1 }
python scripts/afterglow-inventory.py
node firebase/tests/browser/afterglow.mjs 7415 .local/afterglow-evidence/browser afterglow --workflows
```

Open [TripMate Afterglow](http://127.0.0.1:7415/) and select **Fixture owner**. Fixture accounts and comments created by the browser test belong to the local emulator. Stopping an emulator session without export removes its session data. The loopback preview requires the current Auth and Firestore session and its worker.

### Local photo uploads

After the standard Auth and Firestore services are running, start a separate terminal at the project root for Storage. Load the project toolchain using `. ./.local/activate.ps1` if installed.

```powershell
npm ci --prefix firebase/afterglow-media
Push-Location firebase
npx --no-install firebase emulators:start --only storage --project demo-tripmate-media --config afterglow-media/firebase.json
```

From another terminal at the project root, start the gateway with the local services. Use the current preview port as the gateway argument. The gateway itself listens on port 7416.

```powershell
$env:GCLOUD_PROJECT = 'demo-tripmate-foundation'
$env:TRIPMATE_RUN_KIND = 'interactive-demo'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199'
node firebase/afterglow-media/serve.mjs 7415
```

Launch `./scripts/run-afterglow.ps1 -WithMedia` in the preview terminal. Run `node firebase/tests/browser/afterglow.mjs 7415 .local/afterglow-evidence/media afterglow --media` in the test terminal. Inspect expired synthetic media with `node firebase/afterglow-media/cleanup.mjs` using the gateway's environment variables. `--apply` processes the first batch of eligible rows.

### Local video uploads

Before starting the gateway, set `TRIPMATE_FFMPEG_PATH` and `TRIPMATE_FFPROBE_PATH` to absolute paths for the local tools. The Windows QA run used FFmpeg 9.1 Essentials, with the downloaded archive verified against the publisher's checksum. Store tools outside the source tree or under `.local/`. [FFmpeg Windows build and SHA-256](https://www.gyan.dev/ffmpeg/builds/#releasebuilds)

Start the preview with `./scripts/run-afterglow.ps1 -WithVideo`. Run the browser check using the same FFmpeg path and `--video`. The local gateway accepts MP4 or WebM up to 30 seconds and 32 MB. It keeps a normalized H.264/AAC MP4 and WebP poster and discards temporary input. The member player fetches the MP4 only on request.

### Production-path backend Emulators

Run `scripts/test-functions-emulator.ps1` for the isolated production-claims integration across Auth, Firestore, Functions and Storage. When `.local/toolchains/node22/node_modules/node/bin/node.exe` exists, the script prefers that Node 22 runtime. It writes a local JSON receipt under `.local/afterglow-functions-emulator/` and refuses a non-demo project. It never deploys or contacts the configured production project. The detailed assertions and current blockers are in [PRODUCTION-BACKEND-EMULATOR.md](PRODUCTION-BACKEND-EMULATOR.md).

## Coverage still open

- Complete video capture and broaden media failure and browser playback tests. Finish the remaining social, messaging, settings, offline and profile states.
- Compare each state and full-page view with a live responsive snapshot. Expand keyboard, reduced-motion, 100–200% browser zoom, dark mode and cross-browser checks beyond the tested shell and workflows.
- Add exhaustive data and security evidence for each adopted workflow, including retry, concurrent writes, loss of access and recovery. Local tests now cover the production session guard's Auth UID and membership revocation paths. Live token expiry, long outages, account cleanup, long threads, abuse limits and persistence under interrupted delivery remain open.
- Continue the [data efficiency measurements](DATA-EFFICIENCY-REPORT.md) across representative workloads. Index overhead, Firestore transport bytes, renderer traces and a validated cost model remain open.
