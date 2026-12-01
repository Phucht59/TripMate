# B13 Firebase synchronization and zero-cost admission

The starting tree on `codex/tripmate-b12` was clean at `5dcc8bd2858bb0f7ac438af7839ec74658cfc6ef`. B13A preserves the B12 local runtime. B13B is **BLOCKED** pending admission and a reviewed authority for worker-dependent mutations. The repository contains zero admitted cloud projects.

## Runtime and authority

| Environment | Entry | Storage and trust boundary |
| --- | --- | --- |
| `LOCAL_FIXTURE` | `lib/main.dart` and an explicit mode via `scripts/run-local.ps1` | Auth and Firestore Emulator on project `demo-tripmate-foundation`. Web uses loopback. The Android emulator maps its host through `10.0.2.2`. Fixture users, worker commands and protected device packages belong here. |
| `CLOUD_SANDBOX` | `lib/main_cloud.dart` via `scripts/build-sandbox.ps1` | Web on a loopback origin, explicit project and reviewed public Firebase Web options. The source admission is null. The build never provisions or connects a Firebase project. The cloud artifact has a separate connect policy without Emulator ports. |

The Firebase app carries the exact project ID. A signed-in cloud client must have a server-confirmed synthetic member row and matching server-owned `runtimeAdmission/current` for the default database, project audience and review. The candidate Auth method is email/password with owner-managed synthetic identities, pending owner approval. Rules enforce enabled membership, account ownership and the current source policy. The authenticated caller cannot write the admission marker or confer membership. A Firebase config or localhost UI URL cannot restrict direct access to the public Firebase endpoints. The project identity in the signed Auth token comes from the token audience. [Firebase ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens)

The repository scope includes environment, Firebase project and authenticated principal. Sign-out removes the app's account-scoped views and listeners. Web Auth persistence and Firestore disk caching are disabled. SDK metadata can report cached or pending state. The UI only applies an itinerary revision from a server-authorized read bracketed by matching Trip metadata. Catalog memoization is in the authenticated repository instance and requires a current server pointer with the same release and policy digest. Saved targets and post attachments are reauthorized when read.

Today and the visible Trip workspace listen to one selected Trip metadata document. Route, tab, session and foreground changes stop the observer. A confirmed revision change rereads the plan, leaving the edit draft separate for explicit conflict review. Today scans at most two pages of owned Trip summaries and offers the full paginated Trips view. Saved and Community use explicit refresh and pagination. Shared pages use a bounded current server read, clear on loss of authorization or route/app visibility, and expire displayed content. Only the foreground fixture Viewer detail rechecks periodically to preserve the B10 local experience. The cloud candidate uses a manual server check with a ten-second display lifetime. Each retrieval re-evaluates grant expiry, revocation, owner state, Trip revision and source policy in Rules.

B12 journaling remains bound to the actor and operation identifier. The local namespace keeps the historical project value. The sandbox namespace uses the environment and exact project ID. After sign-in, the app reads up to twelve eligible journal bindings and checks server receipts and terminal intent records. The journal can reconcile an outcome after restart. A payload that disappeared with the original draft cannot be reconstructed or automatically submitted. The B08 storage scope still binds the owner, device and environment/project under the existing 14-day authorization. Protected downloads are available only in the local fixture profile. No offline mutations are queued.

The real-project Rules candidate allows the existing Rules-native paths, including authorized reads, typed bookmarks and atomic Trip creation/close. The editor, social publishing/withdrawal, grant creation/revocation, worker-driven deletion and B12 operator cleanup require local authority. The checked-in worker and recovery scripts require the fixture project and local Emulator environment. Offline archives, local databanks and restricted Singapore records are outside the pilot. Validating the aggregate edit and atomically projecting/revoking a Viewer still requires a reviewed trusted writer or a minimal Rules-verifiable schema revision under Spark. This is a blocker for the full pilot, independent of owner approval.

## B13B admission record

Every item needs an attributable verification result before operation. Keep this template outside the admitted project until the owner explicitly approves provisioning scope. Record reviewer, date, evidence and exact target project before connection or deployment.

| Owner gate or check | Required evidence | Current |
| --- | --- | --- |
| Owner approval | Written approval for exact proposed project, synthetic users/fields, Auth method, region, operation limits, and cleanup owner. Separate approval to connect and deploy after account verification. | Missing |
| Dedicated project | Firebase project ID/number and Web App ID dedicated to the pilot. Identify the consenting account and confirm the default database is the only database. | Unverified |
| Hard zero-spend | Firebase Console shows Spark and Google Cloud shows no linked billing account, payment requirement or paid feature enrollment. Repeat before deployment and after config changes. Suspend on uncertainty or drift. | Unverified |
| Region and Auth | Owner approves region and password Auth. Only synthetic identities receive an explicit enabled member row. Test an authenticated non-member before granting access. | Unverified |
| Firestore Rules and indexes | Review the exact candidate and local Rules receipt. Deploy reviewed Rules and necessary indexes to the exact admitted project only. Verify index readiness, query support and transaction/Rules limits on that project. | Local evidence only |
| Isolation and data | Only new synthetic records and eligible synthetic content. No repository database import, B08 package, protected backup, personal trip or restricted source row. No Firebase Hosting, Cloud Functions, Storage, managed backups/PITR/TTL deletes, Blaze, Supabase, AI or paid APIs. | Local evidence only |
| Mutation authority | An approved Spark-compatible path proves expected revision, signed actor authority, exact source, atomic receipts, projections, revocation, and cleanup. | Blocked |
| Usage and offboarding | Owner approves caps and stop points, records usage before and during the smoke, then closes the admission marker, disables synthetic accounts, removes synthetic records/indexes as agreed and proves subsequent reads denied. Retire the sandbox Web profile and remove project access when offboarding is approved. | Unverified |

After admission, independently test two clean authenticated client sessions for creation and new revision visibility, same-base conflicts, safe Viewer projection and revocation, network interruption and idempotency, restart receipt reconciliation, non-member access and wrong account access. Track actual index/Rules compatibility, billing-plan evidence and usage. Record a physical second-device run as a distinct result when supported. Hosting stays disabled.

## Usage estimate and stop policy

The working ceilings from D09 are 5,000 reads/day, 2,000 writes/day, 1,000 deletes/day, 100 MiB stored and 1 GiB/month outbound. These are internal stop thresholds. Hard zero-spend comes from the dedicated Spark project with billing unlinked. Firestore Standard documents one free database with daily 50,000 reads, 20,000 writes and 20,000 deletes, 1 GiB storage and monthly 10 GiB outbound. Provider meters can also include index-entry reads and dependent Rules reads. The listener estimate must count each reconnect as a fresh read with disk persistence disabled. [Firestore billing](https://firebase.google.com/docs/firestore/pricing) · [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)

| Interaction | Document estimate before Rules dependencies and retries |
| --- | --- |
| Visible Trip | One metadata read per listener attach/reconnect, one per changed revision, and up to three reads for the bracketed plan on a stable revision. Bracket retries cap at three attempts. |
| Today | At most two 20-row summary queries and up to 41 plan lookups in the dense edge case. A selected Trip revision change rereads only that plan. Use one small corpus for admission. |
| Community and Explore | Up to 12 feed headers and one catalog pointer per explicit page. Current post, exact guide, author and attachments are separate reads. Catalog memo hits need one current pointer. A catalog load is bounded by 20 destinations, 20 guides and 50 places. |
| Saved and Viewer | Up to 20 bookmark rows plus one pointer and up to three target/profile reads per row. Viewer detail takes one projection point read; list up to 12 opaque pointers plus 12 individually authorized projections. |
| Journal and writes | Journal reads up to 12 bindings then up to two verification points per binding. A blank create writes a binding, Trip header, plan and receipt. A bookmark writes/deletes one row. Fixture edits/grants also affect receipts and projections; cloud pilot totals depend on the approved authority. |

For an illustrative two-session smoke of five listener attachments each, ten observed revision changes, ten three-read plan refreshes, four Community pages and two Viewer detail checks, the raw estimate for those paths is roughly 104 reads, plus initial loads, dependent Rules reads and retry/index costs. If 200 synthetic documents average 2 KiB, the payload estimate is 0.4 MiB before indexes and metadata. One thousand such document deliveries are roughly 2 MiB before protocol overhead. Record actual bytes, counts and provider metrics during admission. No provider usage is available for these local runs. Use bounded transactions, halt repeat attempts on quota/service errors, and establish a manual stop when the agreed envelope is reached. Paid fallback is disabled.

## SP-04B iPhone feasibility

Research status only. Safari supports adding a web app to the iPhone Home Screen. Service Worker registration requires a secure context. The laptop's loopback address on the iPhone points to the phone itself. A private LAN test would need explicit authorization, a trusted HTTPS origin under the owner's control, a bounded local firewall scope and a reviewed offline storage implementation. A manually installed CA changes device trust and requires a separate owner decision. No certificate, LAN server, service worker for prepared data, tunnel or hosting was enabled. [Apple Home Screen Web App](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27) · [Apple certificate trust](https://support.apple.com/en-ie/102390) · [Service Workers secure context](https://w3c.github.io/ServiceWorker/spec/service_worker/)

The bounded spike must test Home Screen installation on the actual iPhone, persistent storage grants and storage pressure, owner/device/project isolation, expiry, sign-out and a disconnected cold launch with laptop off. WebKit can evict best-effort origin storage. Chrome runs or the Windows SQLite fixture can't close SP-04B or EG-05. [WebKit Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Verification scope

Local evidence is generated in `docs/evidence/b13/` and by the pinned canonical runners. Verify each observation against the matching build and commit. EG-06, EG-04, EG-05, SP-04B and H2 remain open. DC-24/26/28, UAT-09 and SUAT-09 receive only the B13 local component evidence until their full mode, provider and physical-device requirements are met.
