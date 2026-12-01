# TripMate | Engineering Foundation

**Scope** B01–B07 · **Target** Windows, Android Emulator and local web · **Budget** VND 0 incremental spend.

The Flutter app runs with synthetic fixtures on the Firebase Emulator Suite. Follow the quick start for a fresh Windows host. Keep cloud services, AI, public hosting, external maps, Firebase Storage, paid services and Supabase disabled. Use synthetic travel data and bundled local assets.

## 1. What is included and what is not

| Task | Delivered in kit | Host evidence still needed |
| --- | --- | --- |
| B01 / EG-01,02 / SP-01 | Owner entry decision, inventory script and resource/device checklist | Actual Windows report, Flutter doctor, real phone path, all SDK/cache volume reserves and entitlement review |
| B02 / EG-03 | Git ignore, initial Flutter generation/overlay, isolated Node/Python dependencies, lock recorder, demo Firebase config, seed/run/verify scripts, source manifests | Successful clean install, real lockfiles and versions, emulator binaries cached, clean rebuild, network-denied test and evidence |
| B03 / SP-02,03 | Four-route neutral Flutter shell, Riverpod provider, go_router, Auth/member gate, read-only UI fixture, pure revision/receipt state skeleton, isolated rename-rule spike and test cases | Run analyzer, tests, web and Android prototype; manually test actual emulated auth and resource/egress; extend rules to actual domain contracts before protected feature writes |
| B04 / SP-05 | Responsive Explore and Community, exact guide previews, typed Saved, bounded synthetic catalog pipeline, and Firebase Emulator repositories and Rules | Use the [B04 verification workflow](docs/decisions/B04-local-discovery.md) to reproduce local results |
| B05 | Atomic blank, guide and seeded-template trip creation, owner-only itinerary and derived calendar | See the [B05 workspace and verification notes](docs/decisions/B05-private-trip-workspace.md) |
| B06 | Editable itinerary, civil date and anchor handling, timing review, revision conflict recovery, and local edit authority | See the [B06 planning and verification notes](docs/decisions/B06-planning-workspace.md) |
| B07 | Today projects the confirmed itinerary in the trip's zone, with trip and day selection and eligible place text | See the [B07 travel retrieval and verification notes](docs/decisions/B07-today-travel-retrieval.md) |

The B03 `spikeTrips` and `spikeActors` collections remain isolated from the P1-03 domain schema and exercise a bounded rename with a receipt. B04 applies the design references in `docs/design/` and uses separate catalog, member content and private bookmark collections. See the [B04 implementation notes](docs/decisions/B04-local-discovery.md).

## 2. Step 0 — Unpack and run B01

Extract the archive into a **new** local writable directory (example `D:\Projects\TripMate`). Open regular Windows PowerShell 5.1+ or PowerShell 7 in the directory containing this README. No administrator terminal is required for the scripts. `-ExecutionPolicy Bypass` applies to that process only; inspect scripts first and do not alter system-wide policy.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\inventory.ps1
```

The script writes `docs/evidence/B01-inventory.json`. It uses Windows CIM for CPU, RAM, OS and project-volume free space, detects command availability without running installers, and excludes serial numbers/account names. It does not probe phone hardware or claim to know the laptop from the authoring container. Rerun with confirmed device information if available (example only):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\inventory.ps1 -PhonePath iPhoneNoMac -PhoneModelAndOS 'actual model and OS' -BackupMedium Unknown
```

Do not enter serials/IMEI or account identifiers. `PhonePath` choices: `Unknown`, `AndroidPhysical`, `AndroidEmulatorOnly`, `iPhoneWithMac`, `iPhoneNoMac`, `Both`. Independent backup medium: `Unknown`, `Available`, `Unavailable`. No need to buy anything.

Resource admission (D09/P1-04/P1-05 proposed thresholds): H1 roughly 8 GiB RAM/5 GiB project working cap; H2 roughly 16/15; H3 roughly 32+/30. Script uses approximate buckets >=7/15/31 GiB to account for reserved memory, not validated capacity. Free reserve >= max(10 GiB, 15% of project volume), sustained total RAM <80%; measure all SDK, temp, Gradle, pub and npm cache volumes separately. H1: avoid concurrent Android emulator; use browser or existing physical Android sequentially. Stop if severe paging or reserve violation; don't purchase hardware. Observe idle then actual build/runtime footprint; no fabricated benchmark.

## 3. Step 1 — Install only missing official tools

Use existing eligible tools if available. Review license prompts and download footprint first. Initial SDK/package/emulator artifact acquisition needs Internet. This is distinct from cloud account creation and runtime egress. No paid subscriptions or billing information. Do not use cracked software.

| Tool | Candidate / official instructions |
| --- | --- |
| Git | <https://git-scm.com/downloads/win> |
| Flutter stable + bundled Dart | <https://docs.flutter.dev/install> (extract to user-owned path, add SDK `bin` to PATH; no separate Dart download) |
| Android SDK | <https://docs.flutter.dev/platform-integration/android/setup> (Android Studio SDK Manager, platform tools, accepted licenses; only needed for Android) |
| Browser | Existing Chrome or Edge; <https://docs.flutter.dev/platform-integration/web/setup> (script uses Chrome; Edge manual equivalent) |
| Editor | Existing VS Code or other editor; no paid extension necessary |
| Node.js | Supported LTS >=22 candidate, actual CLI/package engines determine compatibility; <https://nodejs.org/en/download> and <https://firebase.google.com/docs/cli> |
| Java | JDK 21+ candidate for Firestore; <https://adoptium.net/>. Android Gradle may require separate compatible JDK. Verify `flutter doctor -v`; do not globally force Gradle to unsupported Java. |
| Python | Supported CPython with DuckDB wheel; <https://www.python.org/downloads/windows/>. Verify `python` resolves an actual interpreter, not Store alias. |

No Visual Studio C++ workload is required for **web/Android**; Windows desktop native is not targeted. No macOS, Docker, WSL, FastAPI or separate database server is required for this initial path.

Run after installing/reopening terminal:

```powershell
git --version
flutter --version
flutter doctor -v
flutter devices
node --version
npm.cmd --version
java -version
python --version
# Android only, after SDK setup and license review:
flutter doctor --android-licenses
adb devices
```

Review output locally. Do not paste raw doctor/device output without redacting usernames, serials, machine paths, account IDs. Note toolchain versions, actual Android SDK/Gradle/JDK, browser and device/OS in a sanitized note. Flutter doctor warnings for unselected targets are not failures. Missing selected target capability is a blocker. iOS native requires a Mac/Xcode and viable signing; Windows cannot build native iOS. An iPhone PWA would require a secure origin, explicit service worker/storage and actual disconnected cold-start proof; not implemented or enabled here. Android emulator != actual phone portable proof. If only iPhone/no Mac, continue web design/fixture while EG-05 remains HOLD.

## 4. Step 2 — B02 create local repo and resolve pins once

Run inventory again after installation; check fresh free space for all cache volumes. Optional initial local commit before setup (configure Git identity locally if necessary; no remote):

```powershell
git init -b main
git add .gitignore README.md scripts scaffold firebase data_pipeline data/fixtures docs
git status --short
git commit -m "chore: record TripMate local foundation baseline"
```

Run explicitly authorized acquisition (downloads packages from official repositories, creates a local Flutter project and venv, does not create cloud resources):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup.ps1 -AcceptSetupDownloads -ConfirmResourceReview
```

The script refuses to overwrite an existing/partially generated `app/`, refuses known credential variables and Git remotes, uses `flutter create --platforms=android,web`, copies the neutral source and tests, resolves five direct Flutter dependencies (`flutter_riverpod`, `go_router`, `firebase_core`, `firebase_auth`, `cloud_firestore`), uses repo-local npm Firebase CLI + JS SDK + rules testing, and installs DuckDB in a project venv. Drift is postponed until B08; do not preinstall unnecessary packages. The generated Android debug manifest allows cleartext **only for synthetic emulator testing**; never send real data or credentials over emulator HTTP. Release/real device policy is separate.

Review generated `app/pubspec.lock`, `firebase/package-lock.json`, `data_pipeline/requirements.lock.txt`, and `toolchain.lock.json` (versions and SHA-256 of resolution artifacts). These files are not shipped as fake locks. `setup.ps1` records Flutter stable framework revision, engine/Dart, Node/npm, Python, Java, Git, repo-local Firebase CLI, and Gradle wrapper properties. Actual Android SDK/build-tools and native Gradle dependencies, emulator artifact versions and browser/OS are still to be documented. Lockfiles pin the resolved graph, not the entire OS or native build environment. npm direct dependencies are saved exact; Flutter direct semver ranges remain but committed lock is authoritative. Do not run bulk upgrades. If resolution fails, preserve logs/partial dir; inspect, fix compatible versions in a new sibling extraction or resume manually with explicit review. Never use `--force`/`--legacy-peer-deps` to bypass compatibility. A missing lock means setup incomplete, not permission to regenerate silently.

On a machine using the project-local SDK installation, run `. .\.local\activate.ps1` in each new PowerShell before invoking the TripMate scripts. This selects the local Flutter SDK, JDK 21, and Android SDK for that shell.

For web, the setup and run scripts stage the Firebase JS modules from the exact npm lock and use Flutter's bundled web renderer. After `npm ci`, run `node firebase/prepare-web.mjs` from the repo root before invoking Flutter directly for web. Use `--no-web-resources-cdn` for a direct web run or build.

After reviewing changes and excluding secrets/raw logs:

```powershell
git status --short
git add app firebase data_pipeline/requirements.lock.txt toolchain.lock.json
git diff --cached --stat
git commit -m "chore: pin local Flutter and emulator toolchain"
```

No push or remote creation. Generated `app/` becomes the implementation source; `scaffold/` is the initial template only (do not keep both in sync manually). For a reproducible clean rebuild with same actual toolchain: use a separate local clone/worktree; `flutter pub get --enforce-lockfile` from app, `npm ci --no-audit --no-fund` from firebase, a fresh Python venv + `python -m pip install -r requirements.lock.txt`; validate recorded hashes and versions. Network may be needed to acquire uncached dependencies; offline rebuild only after cache proof. Gradle/SDK cache compatibility still needs actual build. Do not delete the only working repository to test rebuild.

## 5. Step 3 — Start local emulator and interactive B03 shell

Use separate terminals from the same repo root. First emulator start may download official emulator JAR/UI assets; treat that startup as setup acquisition, then stop and rerun with external Internet disconnected. `firebase.json` pins explicit loopback ports; `demo-tripmate-foundation` is a synthetic project ID, not a cloud account. Firebase CLI is local under `firebase/node_modules/.bin`. No `firebase login`, `firebase init`, `flutterfire configure`, `firebase deploy`, Google service JSON, billing, SMS auth, service-account key, or Cloud Functions. Local emulators permit privileged local administration; do not store real records or expose ports to LAN.

Terminal A:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-local.ps1 -Mode Emulator
```

Check actual startup logs: auth 127.0.0.1:9099; Firestore 127.0.0.1:8080; UI 127.0.0.1:4000; hub 4400/logging 4500. Reject unexpected binds/project, port conflict or open rules; no automatic port remap/firewall changes. Terminal B:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\seed.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-local.ps1 -Mode Fixture -Target Web
```

Web debug origin: `http://127.0.0.1:7357`. Use the seeded Owner, Member and Outsider buttons. Owner and Member should enter the neutral four-tab shell after a server membership read; Outsider must remain denied even with a valid local Auth account. Sign out, switch identity and reload; inspect browser network/local storage. No profile/session data from real people. UI preview (no Firebase init):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-local.ps1 -Mode Preview -Target Web
```

For an existing Android virtual device, use the actual `emulator-####` ID from `flutter devices`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-local.ps1 -Mode Fixture -Target AndroidEmulator -AndroidDeviceId emulator-5554
```

`emulator-5554` is an example, not observed. The Android virtual router uses 10.0.2.2 to reach host loopback. Real physical Android needs a separate approved ADB reverse/USB procedure and measured host/device settings; not automatic in this kit. Native iOS and phone PWA are HOLD. Emulator source may load web SDK/renderer assets externally; test actual browser requests and runtime with Internet disconnected (keep loopback). If required assets are missing, fail safely and address local bundling; do not disable firewall or open LAN. No automatic cloud fallback.

## 6. Step 4 — canonical checks

Stop the interactive Flutter run and emulator with Ctrl+C, verify ports are free. Do not run destructive Rules tests against a running interactive demo. The suite clears only its fresh, fixed ephemeral demo Firestore, checks loopback env and command mode. Then:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify.ps1 -WithEmulator -WithWebBuild
```

Runner validates toolchain and file hashes; runs `flutter analyze`, Flutter unit/widget tests, DuckDB fixture smoke, web build if selected, and a separate `firebase emulators:exec` Rules suite if selected. Records **actual command exit status** and lock/fixture hashes/commit in `docs/evidence/foundation-*/receipt.json`. It does not manufacture individual parent PASS or proof of offline/network/recovery; failed/blocked commands remain explicit. Without switches, those checks are NOT_RUN. Keep actual console observations privately, review sanitized receipt before sharing. A dirty/uncommitted run may aid debugging but is not canonical release evidence. No network denial is automated; repeat verification after acquisition with external network denied and compare logs. Browser debug may require local engine/assets; if absent, use official locally bundled web build resources supported by the pinned CLI and retest. Web build is not offline PWA acceptance.

15 runnable **candidate** spike checks are indexed in `docs/foundation-spike-manifest.json`: 3 Dart unit, 2 widget layouts, 9 Rules tests, 1 DuckDB smoke. All NOT_RUN as delivered. The rules tests mock identity; they do not test real Auth sign-in, so interactive seed and actual login/reload are separate. The two-transaction test requires one commit and an explicit stale revision conflict. The client in that spike can translate a denied commit into a conflict when the same caller's server read confirms that the open trip's revision advanced. The narrow rule spike proves matching exact title/revision/operation pairing only; no full payload digest/retry horizon, guide/template copy, receipt replay reconciliation, share, close command, retention or backup implemented. On failed rule feasibility, keep protected writes denied and reassess the shape (P1-04 ADR-06); don't loosen rules. The Dart UI has no protected rename action; the Node spike exercises direct client requests independent of UI.

`docs/acceptance-parent-manifest.json` carries all 128 P1-05 parent IDs (24 AS,12 AX,18 DAT,18 ZT,16 UAT,12 SUAT,28 DC), original source line pointers and delivery task/mode. No parent automatically changes based on spike exit. Exact source copies and hashes are in `docs/baseline/`. Use future concrete variant/receipt review for promotion; full G5, portable and private MVP are not claimed.

## 7. Manual acceptance checklist before moving to B04

| Check | Evidence | Status at delivery |
| --- | --- | --- |
| M01 Actual inventory/SDK/phone path and no-purchase review | Redacted B01 JSON + SDK/cache/device note | NOT_RUN |
| M02 Locked clean setup, exact versions, reproducible local build | Actual lockfiles, clean commit and rerun receipt | NOT_RUN |
| M03 Actual browser/Android route navigation at measured viewport; keyboard focus and mobile back | Screenshot and interaction notes; user visual direction remains separate | NOT_RUN |
| M04 Actual emulated Auth membership: Owner/Member vs Outsider, sign-out/switch/reload | Neutral error and no previous identity UI disclosure | NOT_RUN |
| M05 Direct Rules tests including half-state, stale, role spoof, denied access | Actual emulator receipt and observations | NOT_RUN |
| M06 No unauthorized egress and no paid/real resources; after cache setup disconnect external Internet, inspect local ports/requests | Observed network log, actual configuration and limitations | NOT_RUN |
| M07 Host footprint & clean restart, missing emulator or quota simulated failure | CPU/RAM/disk observations, no false success | NOT_RUN |

EG-01: owner authorized technical verification, remaining final scope/target choices not implied. EG-02/03: NOT_RUN until B01/B02/B03 evidence reviewed. B04 only after local rule/UI feasibility and resources accepted; a UI-only preview may proceed with protected operations disabled. EG-04 real data, EG-05 portable device, EG-06 sync, EG-07 media, EG-08 release remain HOLD. No AI; any optional non-AI functionality follows existing approved scope and later gates. Do not silently treat mock UI budgets, real-time collaboration or routing as implementation commitments.

## 8. Stop/recover rules

- Missing SDK/tool, lock drift, exhausted RAM/disk, occupied ports: stop and fix within current resources; no purchase or broad firewall disable. If script failed mid-setup, do not rerun destructively on the partial app. Use a fresh sibling directory or deliberately repair the actual failure and record pins.
- Auth/rules failure: deny protected mutations and keep neutral preview. No open test-mode rules. Unexpected cloud project/credential variable: stop and remove it from this process via a clean terminal; no credential values in evidence. Do not sign into Firebase for demo.
- Emulator seed is synthetic and idempotent for expected identities; don't share emulator ports. Stop Ctrl+C; no destructive cloud commands. A stale `.local/interactive-demo.pid` may be removed manually only after checking no related process/listening ports. Recovery/backup automation belongs to B12, not this spike. Never restore over the sole live store.
- Do not claim Android emulator/desktop success means iPhone or real offline travel readiness. Do not enable real data or cloud until relevant gates pass.

## 9. Repository and source notes

```
tripmate/                     # unpacked starter, Git init on Windows
  README.md .gitignore
  scaffold/                   # source overlay; replaced by generated app/ as source of truth
  app/                        # generated on host; not in initial archive
  firebase/                   # demo config/rules, JS tests, seed, package locks after setup
  scripts/                    # inventory/setup/run/seed/verify, common functions
  data_pipeline/              # DuckDB smoke; venv/lock after setup
  data/fixtures/              # explicitly synthetic
  docs/baseline/              # predecessor source files + SHA-256 manifest
  docs/design/                # visual references, not implemented controls
  docs/decisions/             # actual owner technical-entry decision
  docs/evidence/              # local redacted receipts ignored by Git
  docs/acceptance-parent-manifest.json
  docs/foundation-spike-manifest.json
```

Authoring inputs: P1-05 §§1–7, P1-04 §§9–11, P1-03 §§7.4–7.5/13, P1-01, PRD v0.2, D09 resource limits, Foundation TRIP-001/002 and G5; preserved sibling baseline documents. Official references checked for setup design: [Flutter installation](https://docs.flutter.dev/install), [Android setup](https://docs.flutter.dev/platform-integration/android/setup), [web setup](https://docs.flutter.dev/platform-integration/web/setup), [Flutter Firebase demo initialization](https://firebase.google.com/docs/flutter/setup), [Firebase CLI](https://firebase.google.com/docs/cli), [emulator config](https://firebase.google.com/docs/emulator-suite/install_and_configure), [Firestore demo project and Java 21 migration](https://firebase.google.com/docs/emulator-suite/connect_firestore), [Auth emulator](https://firebase.google.com/docs/emulator-suite/connect_auth), [Rules testing](https://firebase.google.com/docs/firestore/security/test-rules-emulator), [Flutter Auth emulator host option](https://pub.dev/documentation/firebase_auth/latest/firebase_auth/FirebaseAuth/useAuthEmulator.html), [Firestore emulator host option](https://pub.dev/documentation/cloud_firestore/latest/cloud_firestore/FirebaseFirestore-class.html), [Flutter testing](https://docs.flutter.dev/testing/overview). Verify current installed tool/package requirements locally; a documentation minimum is not a pin. JDK 21+ and Node LTS >=22 are cautious starting candidates, not verified compatibility. Source review is not an executable test.
