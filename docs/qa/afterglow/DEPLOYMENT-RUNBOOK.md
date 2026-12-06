# Afterglow local deployment and recovery

Use the pinned Flutter, Node and Firebase toolchain. [Environment guide](../../development.md)

The Afterglow entry point uses the general app with an explicit desktop flag. Start the local Auth and Firestore emulators and the intent worker, install the reviewed Singapore fixture and start the release preview. Storage and the media gateway are separate loopback services. Enable video only when both local video binaries are configured. [Preview commands](STATUS.md#running-and-checking-the-preview)

## Additive schema rollout

1. Preserve the current fixture and rules. Verify the catalog pointer and original routes.
2. Load the candidate Firestore rules and indexes, then start the matching intent worker before enabling its UI. `socialIntents` contains the preview, publish and draft commands. Deploying a client ahead of its worker can leave a command pending.
3. Check author and member sign-in, a private trip, the signed-in community, and cross-account restrictions. Enable the gateway after Storage rules load. Use the specific photo and video browser paths to verify publication.
4. To roll the local preview back, return to the known previous client and worker and reload their recorded rules. The first V5 schema changes add collections and optional fields. The rehearsal verified that baseline rules can still open a baseline story after import, and that reapplying V5 rules can reopen the previously stored V5 state.

Reseed the reviewed `SingaporeWebV1` catalog when upgrading an existing local preview. Seeding adds the recipient directory to the active release and preserves valid edited fixture profile names. The directory requires the `releaseId` and `lookupName` composite index.

## Optional Desktop offline preview

Use a separate loopback origin for the offline worker and browser storage. The worker installs from a content-hashed allowlist generated after the build. Open tabs continue using their active build until the new worker activates. To remove the offline preview from a test profile, clear site data for that origin.

```powershell
./scripts/run-afterglow.ps1 -WithOffline -Port 7418
```

The current Singapore release has empty offline place-field allowlists. `scripts/test-afterglow-downloads.ps1` starts separate Auth on 9198 and Firestore on 8182, publishes only a synthetic fixture there, and routes the automated browser to those services while it uses the local preview. The normal preview keeps its original catalog pointer and emulator data. [Source admission](../../decisions/B11-singapore-catalog.md) · [Browser evidence](FUNCTIONAL-QA.md)

## Recovery rehearsal

```powershell
./scripts/test-afterglow-recovery.ps1
```

The script creates a separate synthetic Firestore project on port 8180, exports eleven known records, imports them into a fresh emulator process, and verifies the fields against the fixture. It loads a baseline rule copy, checks baseline story access and V5 denial, reactivates the candidate rules and checks V5 ownership and directory access again. The rehearsal replaces only the fixture project literal in those isolated rule files. The active preview state is outside this process.

The latest successful run is recorded in `.local/afterglow-recovery/seed-20261205-124241-798.log` and `restore-20261205-124241-798.log`. The rehearsal's export includes synthetic Firestore records only. Production disaster-recovery timing, real Auth/Storage backup and restoration, and archive-retention approvals remain open.

## Auth, Firestore and Storage recovery rehearsal

Run `scripts/test-backend-recovery.ps1` to create an isolated synthetic project, export Auth users, Firestore documents and a private Storage object, stop all three emulators, import the snapshot into a fresh process, and verify the restored data. The test signs in with the restored verified-password account, confirms Rules still allow only the owner to read the private draft, confirms the object bytes and metadata survived, confirms direct client Storage access remains denied, and confirms an active member's listener is denied when membership is disabled. It removes the synthetic test rows from the restored emulator before exit. Receipt and export are stored under `.local/afterglow-backend-recovery/`. This verifies the Firebase Emulator export/import path only; it does not verify production backup scheduling, retention, IAM or recovery time.
