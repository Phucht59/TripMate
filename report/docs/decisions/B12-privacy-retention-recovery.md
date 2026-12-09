# B12 Privacy, retention and recovery

Baseline B11 is `02947e7d0e7f4feded6429d76d073ac08f508156`. Its clean receipt is `docs/evidence/foundation-20261201T062127009Z/receipt.json`. The B12 implementation and operational proof use synthetic people and protected fixture archives. The proposed durations below require owner approval before actual personal-data admission.

## Storage and proposed retention

| Storage | Proposed lifetime and cleanup |
| --- | --- |
| Emulator Auth, `members`, `profiles`, `shareRecipients`, `socialOwners` | Fixture session lifetime. Sign-out clears the authenticated app session. An operator can disable a fixture account and suppress its profile, posts and accesses. Full Auth/account removal and ownership review are open. |
| Legacy `spikeTrips`, `spikeActors` | Synthetic foundation checks live in the ephemeral demo. Keep outside the application backup. |
| `tripMeta`, `tripPlans` | Keep owned plans while active or closed. An owner deletion moves authority to `DELETION_PENDING` with a minimal status record. The worker removes the aggregate and bounded dependent pages, then sets `DELETED`. Retain the minimal suppression record for the namespace lifetime. |
| `posts`, nested versions, `postOrigins`, catalog `tripSources` | Published versions follow parent eligibility. On remove, deny feed, detail and template access immediately. Cleanup deletes bounded versions, template records and private version origins. Minimal removal markers survive reseed. Independent copied Trips retain their lawful data. No uploaded media store exists in this build. |
| `tripShareStates`, binding, projections, grants, `sharedTripIndex` | Retain while scope is valid and until owner revocation or Trip cleanup. Live reads check both participants, Trip state, grant expiry and policy. The worker removes dependent grant/index documents for a deleted Trip. Old grants never become grants in a recovery candidate. |
| `bookmarks` and other relationship data | Keep typed bookmarks until unsaved or fixture session disposal. A withdrawn target is unavailable and can still be unsaved. An isolated backup verifies current application data while these bookmarks are left outside the candidate. No separate persistent social graph store is admitted. |
| `tripOperations`, B06/B09/B10 queues and receipts, `recoveryJournal`, `retiredOperations` | Create/edit retry horizon is 24 hours. Social/share previews use their existing 15-minute validity. The bounded operator cleanup targets newly timestamped records after seven days and retains payload-free retired ID markers for the namespace lifetime. Older records without usable timestamps need a separate reviewed cleanup. |
| Android `noBackupFilesDir` and Keystore, local browser session | Keep B08’s 14-day authorization scope. Reconnect rechecks authority, local removal drops the package, and sign-out revokes the device key. Browser Auth uses memory only and Firestore persistence is off. B12 adds no browser-held journal or persistent credential. Singapore and Viewer download gates remain closed. |
| Catalog, logs, evidence, `data/backups/b12` | Keep reviewed catalog versions while the fixture workspace needs them, with current policy as authority. Runtime diagnostics under `.local/` and Firebase debug logs are fixture-only and disposable after each rehearsal. Keep sanitized `docs/evidence/` receipts per task. Proposed sealed backup restore horizon is seven days. The operator removes old artifacts under approved policy. Retention for real records and production deletion guarantees require separate approval. |

## Operation reconciliation and delete workflow

B05 and B06 bind the existing operation identity in an account-scoped server journal before submission. The entry contains only environment, intent type, target, base revision, issue time and digest. Rules recompute the creation binding from the permitted fields, and the edit worker verifies the submitted change digest. The client only reads journal entries after matching authentication and resolves against authority receipts, terminal edit intents or the original confirmed creation fields. An active session retries only its original bound intent. After a process restart, a binding without a current result remains uncertain until reconciled. Lost or unsaved draft body data is outside the journal and there is no automatic replay. After the cutoff, the app leaves expired entries expired. Retired identifiers are denied by Rules even if a client supplies a fresh timestamp. [Firebase Rules hashing reference](https://firebase.google.com/docs/reference/rules/rules.hashing)

The owner confirms delete in Trips. The private plan and Viewer access become unavailable at the pending transition. Privacy & Data shows deletion status, journal outcomes and device-local download controls. Post removal and fixture account disable also suppress authoritative access before their eligible physical cleanup. A disconnected device follows its last approved offline authorization window and rechecks at reconnect. Already delivered bytes, screenshots and storage-media erasure are outside these guarantees.

## Operator rehearsal

The operator uses the existing loopback Emulator session and pinned Node. The CLI requires an explicit 32-byte fixture key file from outside the workspace, stored separately with operator-only filesystem access. The encrypted artifacts are ignored by Git. An approved key custody, rotation and recovery process for real data remains open.

```powershell
. .\scripts\common.ps1
Assert-NoCredentialEnv
Require-InteractiveDemo
Set-DemoEnv 'interactive-demo'
node firebase/recovery-cli-b12.mjs backup fixture-before
node firebase/recovery-cli-b12.mjs policy current-policy
node firebase/recovery-cli-b12.mjs restore fixture-before current-policy <current-policy-digest> review-copy
```

Set `TRIPMATE_B12_KEY_FILE` to the private key path first. Capture policy from the current trusted authority and pin its printed digest independently of the backup. Restore compares the pinned evidence against a fresh consistent authority read and fails closed when unavailable or changed. The result is written under `data/backups/b12/isolated/`, using AES-GCM and a non-overwriting atomic publish. The procedure restores and reopens a sealed logical candidate. It does not import into or serve from Firestore. A separate promotion design and explicit review are required. The operator can run `prune-operations <fixture-uid>` or `disable-fixture <fixture-uid>` on the Emulator when intentionally exercising those controls.

A bounded read-only transaction captures confirmable rows and a catalog/revision/reference inventory. The backup omits Auth data, prepared packages, raw commands, private origin references, active share credentials and restricted source payloads. The filter restores only still-admitted owners, Trips, post versions and eligible fields. Superseded templates and all old grants stay out of the isolated candidate. The independent policy requirement intentionally blocks recovery when the current trusted authority is unavailable. [Firestore REST transaction options](https://cloud.google.com/firestore/docs/reference/rest/v1/TransactionOptions)

## Verified scope and EG-04 decision checklist

| Contract | B12 scope |
| --- | --- |
| DC-12, AX-01/02/11, DAT-10, ZT-10 | B12 restart subprocesses, immutable account binding, cutoff/altered request, actor isolation and retired replay denial. No draft recreation after restart. |
| INV-19, AS-23, SUAT-07, DoD-05 | Fixture-only data handling, explicit deletion, deny before cleanup, wait/retry, post retire, device/account boundaries. Full account/media erasure and final retention approval stay open. |
| SP-06, DC-25, AX-10, DAT-12/18, ZT-13, UAT-16, DoD-07 | Sealed snapshot and isolated read-back after Trip, post and field suppression, grant revocation, stale/wrong evidence, corruption, low disk and interrupted write. No serving promotion or independent-media restore. |
| EG-04, H-06, RB-04–06 | B11 provides scoped catalog rights evidence. B12 adds fixture privacy and same-disk recovery evidence. Owner retention approval, real key custody, independent backup media, physical-device tests, real-data approval and formal RPO/RTO values remain open. |

The host inventory detected one NVMe disk and no independent mounted medium. Keep sole-copy irreplaceable data out of the system. H2, EG-05 on the owner’s iPhone, SP-04B and production admission remain open. See `docs/evidence/b12/` for the actual timings, authenticated snapshot inventory, restart proof, raw console results and browser screenshots.
