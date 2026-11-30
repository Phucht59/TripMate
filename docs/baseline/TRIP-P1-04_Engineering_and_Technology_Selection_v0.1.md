# TripMate | Engineering & Technology Selection

**ID:** TRIP-P1-04 · **Version:** v0.1 · **Prepared:** 2026-11-30  
**Phase:** 1 — Product Definition / engineering decision proposal  
**Status:** Recommended stack with admission gates; no implementation, installation, account provisioning, or test execution.  
**Governing specifications:** [P1-01](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md), [P1-02 v0.2](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md), [P1-03](TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md).

## Executive summary

Recommend **one Flutter/Dart application for Android and Web, with adaptive layouts, Riverpod, go_router, feature-oriented MVVM and repository adapters**. Start on Windows using desktop browsers and an existing Android device or a measured emulator. Use Firebase Authentication and Cloud Firestore Standard through the local Emulator Suite first. Admit a single no-billing Spark database for private online sync only after security rules, transaction behavior, quota, actual entitlement and real-device checks. Use Drift over SQLite for the explicitly prepared owner trip and durable local state; do not build a general-purpose bidirectional synchronization engine. Use Python and DuckDB SQL for a bounded, versioned local content pipeline. Start with original/eligible bundled photographs, not a second cloud provider. Supabase Storage Free is a conditional image experiment; if strong relational integrity or genuine remote media makes Firestore impractical, evaluate Supabase as a replacement single online authority instead of permanently duplicating databases.

This is a practical selection for the four-destination social travel product: Today, Explore, Trips and Community. It enables the complete Discover → Save → Plan → Experience → Share loop while keeping private trips separate from social publications. The earlier planner-only design and Dayline palette are not reinstated. The small initial content corpus and private fictional-account sandbox remain appropriate; no public network or monetization infrastructure. Flutter Web is selected as the first implementation candidate, not as a claim that it is always superior to React. A short comparative UI spike should decide whether a separate React/Vite web client is worth its maintenance cost. Next.js SSR is not needed for a private local interactive app.

The important blockers are not framework popularity: the actual Windows machine and phone are unmeasured; a native iOS build requires macOS/Xcode and free Personal Team provisioning expires; a portable PWA needs a secure reachable origin, its own service worker and real storage tests; Firestore rules cannot generically validate arbitrary nested lists or hide individual document fields. No account, rule, device or performance result is available. **GO recommended for owner review and bounded fixture-only engineering preparation; HOLD for real cloud data and private MVP release until applicable gates pass.** VND 0 remains a hard constraint, not an observed invoice. P1-05 consolidates the handoff and engineering-entry approval; G5 remains unachieved.

## 1. Evidence, decision authority and scope

Evidence labels used throughout: **OWNER** = recorded owner direction; **DOC** = behavior or entitlement described in reviewed primary documentation; **PROPOSED** = an engineering judgment or design target; **CALC** = arithmetic from explicit assumptions; **NOT_RUN** = requires actual execution. Documentation was reviewed on 30 November 2026, not contractual confirmation of an individual account. No claims about current installed SDKs or hardware. Existing hardware and legitimate existing entitlements may be used; no new expense, payment instrument, metered billing, public deployment or cracked dependency is admitted. Avoid license paperwork where an applicable open license already grants use; retain a compact provenance record.

| Source directly inspected | Controlling engineering implications |
| --- | --- |
| P1-01 §§1–3,5–7 | OD-01–07: TripMate first; Flutter mobile and web; local development; portable companion; desk insights; no cash/public release. Priority review addresses only the G4-or-priority branch. |
| P1-02 v0.2 §§1,3–9 | Four destinations, SOC-01–07 Must candidates, SOC-08–10 Should, separate Save/Add/Use/Share/Publish. Visual design remains open. |
| P1-02 v0.1 §7 | Compatible owner-prepared offline contract and authoritative online mutations; historical three-tab visual design superseded. |
| P1-03 §§2–14 | One authority per mode; candidate collections; rights/provenance; prepared package; revision/receipts; DC-01–28; DD-01–10 open decision list. |
| D06 §§10–12; D07 §§4,7 | Preserve independent copies, revisions, access, immutable source, safe failure and release dependencies; logical modules are not services. |
| D08 §§5,10; D09 §§5–6,9 | Operation-level data rights, no paid API, BUD controls, H-profile and HW measurement, local text-first. |
| D10 §§6,8; D11 §§7,9; D12 §§7,9 | NFR/ZG/DoD, risk-based blockers, isolated recovery, P1-04 and P1-05 handoff; do not infer acceptance from document count. |
| ADD01 §1; Foundation §§3,7 and backlog | Zero spend, private, one active major implementation track, independent product data/credentials, reproducibility and G5. |

Scope carried forward from P1-03, not a fresh MVP freeze: a city, 20–50 places, 1–2 guides, 3 fictional profiles and 8–12 seeded posts as candidate targets; blank trip, guide/post/place to independent trip, editing, Today, prepare offline, explicit publishing, bounded feed and identity-bound share/revoke. Optional reactions/follow/comments, external navigation and real cloud media are secondary. No real-time collaboration, automatic offline mutation, AI recommendation, chat/reels/stories, marketplace, booking or financial system in this build. No public registration experience. Actual authentication endpoints may permit creating an unadmitted account; membership denies it access. Social sample identities are not real users. P1-04 does not set a palette, choose a logo or create high-fidelity designs.

## 2. Client selection — shared Flutter first, not identical screens

### 2.1 Comparative assessment

The selection criteria are ranked for this project: (1) no additional cash and feasible on existing equipment, (2) portable trip access and correctness, (3) one person's implementation/maintenance burden, (4) real web/mobile interaction quality, (5) accessibility and browser behavior, (6) future flexibility. These are qualitative judgments, not benchmark scores. Failure of a hard gate overrides convenience.

| Criterion | A: Flutter Mobile + Flutter Web | B: Flutter Mobile + React/Vite SPA | C: Flutter Mobile + Next.js |
| --- | --- | --- | --- |
| Shared logic and components | Strong: same Dart domain, view models and many widgets; platform adapters still differ | Medium: schema/contracts shared but Dart and TS implementations need parity | Medium: same split as B plus framework conventions |
| Desktop UI | Good candidate for application-style workspace; test keyboard, selection, browser back, scroll, large images | Strong native DOM/CSS, familiar responsive semantics | Strong DOM/CSS; useful for future public content, not needed now |
| Mobile portability | Native Android/iOS path; browser build is distinct from native | Native Flutter retained; web fallback independent | Native Flutter retained; web fallback independent |
| Offline | Native durable storage plus explicit browser storage and app-shell strategy | IndexedDB/OPFS and separate service worker/contract implementation | Static client possible; offline strategy still manual |
| Local development | One Flutter SDK and app; Firebase CLI tooling still needed | Flutter plus Node/TS build and two state/routing layers | Flutter plus Node/TS and server/static-export distinctions |
| Public content SEO | Weak for text/document-led pages; not required now | Client SPA not inherently SEO optimized | Better fit if actual public SSR/static content becomes a goal |
| Cost | No mandatory paid service; validate dependencies | Same; extra development effort | Same for local/static client; no hosted server assumed |
| Overall recommendation | **First choice, conditional on UX/device spike** | **Fallback if real web limitations justify extra client** | Defer until genuine server-rendered/public-page requirement |

Flutter's web FAQ [T01] describes its fit for interactive apps and distinguishes document-centric pages. Native browser filesystem APIs differ from Dart IO; use conditional/platform adapters. Flutter adaptive and semantic-accessibility guidance [T02,T03] supports a separate desktop layout within the shared app, not a stretched phone screen. A React SPA built with a tool such as Vite is viable [T04], but routing, data access and offline design remain engineering work. Next.js static export can operate without a server but excludes server-dependent dynamic capabilities [T05]; no Next API routes or server actions are assumed free or required. There is no reason to introduce a second JavaScript frontend solely for portfolio breadth.

### 2.2 Thin comparative spike before committing UI

Implement only after P1-05/entry approval. Use the same synthetic 12-post feed and 3-day trip, neutral tokens and eligible local images. Start with Flutter at 390x844 logical mobile viewport, 768x1024 tablet and 1440x900 desktop; test actual device DPR and browser zoom/text scaling. Four destinations remain stable; shell order and visual tokens remain open. Mobile Today should open the relevant day quickly, while web can use day list + timeline + inspector; both have same Save/Add/Use/Publish meanings. Validate keyboard-only navigation, focus order, accessible names, scroll restoration, selection/copy, text inputs, drag-and-drop alternative buttons, browser refresh/deep route/back, image aspect ratios and pagination. Record screenshots/video with build and actual viewport; inspect contrast and text scaling. Use a minimum 30 warm representative actions per type for timed local operations (D10 NFR-06); record cold launch separately and note actual hardware. Measure cold loaded bytes, decoded images and warm interactions in a release/profile build, not debug frame time; use a bounded local server and existing device. No absolute cross-device performance claims until measured.

Decision rule: keep Flutter Web if critical navigation/interaction/accessibility tests pass, resource limits are met and owner accepts the visual interaction quality. If a specific material failure persists after one bounded remediation, prototype **only that failed flow** in React/Vite with the same fixture; switch if it resolves the failure and owner accepts the added TS parity/maintenance effort. Do not develop two full UIs in parallel. React/Next adoption would require P1-03 schema parity tests and an explicit amendment. Final high-fidelity UI work can run on mock data independent of this spike.

## 3. Proposed stack and rationale

| Layer | Recommended initial choice | Admission / reason |
| --- | --- | --- |
| Language / SDK | Flutter stable + bundled Dart SDK | OWNER for mobile, proposed shared web. Pin exact tested release after `flutter doctor` and dependency resolution; no invented latest version. |
| Routing | go_router | One shell with four routes, nested detail routes, auth redirect and restored tab state; navigation is never a security check. |
| State / dependency wiring | flutter_riverpod, stable non-experimental providers and Notifier/AsyncNotifier | One DI/reactive approach for shared auth/session, queries and commands; no code generation required initially. |
| Structure | Feature-first MVVM + repositories; small shared domain policies | Keep domain pure Dart where practical; no service per tab or universal use-case class. |
| Local development authority | Firebase Auth + Firestore Emulator, demo project | Same adapter and rules as cloud candidate; fixtures only; independent trusted local fallback if rules fail. |
| Private online sync | Firebase Auth non-SMS + Firestore Standard Spark | Conditional, one database/authority; authenticated allowlisted membership and validated online transactions. |
| Device durable storage | Drift + SQLite on native; Drift web WASM/OPFS or IndexedDB fallback after proof | Prepared owner snapshot, local catalog/metadata and minimal approved operation recovery; not second writable trip authority. |
| In-memory UI cache | Riverpod/repository state; Firestore memory-only configuration where supported | No persistent private viewer cache, no silent offline writes. |
| Media | Local eligible bundled assets first; app-private files for drafts | No Firestore blobs; Supabase Storage Free experiment only if cross-device real images needed. |
| Content pipeline | Python isolated venv + DuckDB SQL + standard JSON/CSV/hash utilities | Batch ingest, quality and versioned catalog; not product runtime. |
| Maps / routing | Text-first; optional explicit Maps URL, MapLibre/local tiles later | No compulsory provider key, map server or external API. |
| Testing | Dart/Flutter unit, widget, integration tests; Firebase Rules unit tests; Python pytest or standard unittest | Local and deterministic, actual phone/browser acceptance separate. |
| Tools | Git, VS Code or Android Studio, Chrome/Edge, Firebase CLI/Node/JDK | Windows native tools, existing private remote optional, local scripts not cloud CI dependency. |
| Not selected | FastAPI, Next.js server, PostgreSQL server, Redis, containers, Functions, Storage for Firebase, paid maps/AI | No duplicate backend/infrastructure; reevaluate only against demonstrated need. |

### 3.1 State management and architecture alternatives

Riverpod exposes composable and overridable providers [T06] and its package license is MIT [T07]. Use stable providers for repositories and session-scoped query/controller objects; explicitly dispose route-bound feed queries and invalidate identity-dependent state at account change. Do not use experimental offline persistence/mutations as product sync, even if documented. Provider + ChangeNotifier [T08] is a reasonable low-dependency alternative for a much smaller application, but asynchronous state across Today/Explore/Trips/Community and dependency overrides favor Riverpod. BLoC/Cubit [T09] offers explicit event/state boundaries, valuable for larger teams or event-heavy workflows; a BLoC for every screen would add boilerplate here. Do not mix all three. Keep ephemeral input focus/animation state within widgets, durable facts/trips in repositories, commands in view models or small shared domain services. Tests substitute deterministic repositories and a clock; never store auth or canonical data in widget state.

Flutter's official architecture guide [T10] recommends separating views, view models, repositories and services, with a domain layer when complexity warrants it. Adopt that principle without a heavy Clean Architecture template. Feature-first folders own presentation and workflow orchestration; shared domain owns exact-version copy, date/anchor rules, projection and command types. Repository adapters abstract the selected authority and storage, not arbitrary CRUD for every entity. A local data adapter is not a trust boundary: any remote client can bypass view models. In private sync mode Firebase Rules/authorized server authority must enforce every critical invariant regardless of client.

Proposed repository layout (illustrative, no files created):

```text
tripmate/
  app/                         Flutter app (Android + web, iOS conditional)
    lib/app/                   shell, bootstrap, route guards, environment
    lib/features/today/
    lib/features/explore/
    lib/features/trips/
    lib/features/community/
    lib/features/account/
    lib/core/domain/           IDs, facts, timing, copy, privacy, commands
    lib/core/data/             repositories + authority/storage adapters
    lib/core/ui/               reusable accessible components, tokens OPEN
    assets/catalog/            eligible release + manifest, not raw datasets
    test/  integration_test/
  firebase/                    emulator config, rules, indexes, rules tests
  data_pipeline/               Python scripts, SQL, fixture and DQ tests
  data/                        ignored raw/staged/private exports
  docs/                        baseline + ADR + canonical test manifest
  scripts/                     reproducible local setup/run/verify/backup
```

Single Flutter package initially; extract a separate package only if a real second consumer needs it. Four feature areas do not have four databases. Today is a derived view, not an independently maintained table. Explore and Community reference common Place/Guide/Post IDs; Saved is a private edge store. Route design should support detail pages and selected day IDs but no guessable path grants authority. Use go_router shell/deep-link behavior [T11], browser-safe route state and neutral unavailable route result. Never include private trip notes or tokens in URLs. Navigation and theming are implementation details subject to later UX design. A build dependency lockfile is required, not dozens of speculative packages. Add timezone-aware date conversion (IANA zone and explicit local calendar fields; evaluate `timezone`/formatting package compatibility), canonical serialization and hashing only when contract tests demand them. Never assume device local zone equals trip zone.

## 4. Runtime topology and authority

```mermaid
flowchart TB
  A[Flutter app: four feature areas] --> B[View models / Riverpod]
  B --> C[Shared domain commands and repositories]
  C --> D{Explicit environment}
  D --> E[LOCAL_FIXTURE: Auth + Firestore Emulator]
  D --> F[PRIVATE_SYNC: admitted Spark authority]
  C --> G[Owner prepared snapshot: read-only when disconnected]
  C --> H[Eligible local catalog and bundled images]
  I[Python + DuckDB local pipeline] --> H
  I --> J[Trusted release publisher, only if admitted]
  J --> E
  J --> F
```

One logical authority **per mode**. Emulator and Spark are separate environments, not database replicas to auto-merge. Default boot goes to a `demo-tripmate` emulator or explicit disposable local fixture authority, never production Firebase by fallback. A prepared trip is a confirmed owner-only device projection, not a writable authority. No offline authoritative writes in the first release. Local development may use synthetic multiple identities; Auth emulator and Firestore rules run for those identities. If a purely single-process fixture repository is substituted for UI exploration, it is not a cross-principal security proof. For G5 local fixture acceptance, use an authority enforcing current access on each request, independent of untrusted client UI. No public endpoint. If the owner later opts into private cloud metadata, web served on local machine can communicate with cloud without publishing a website. This is local development plus optional cloud synchronization, not a promise of all data remaining on-device. Cloud storage needs separate data-field and account consent.

| Mode | Storage authority | Allowed writes | Failure path |
| --- | --- | --- | --- |
| LOCAL_FIXTURE | Emulator (single demo project) or deliberately selected local trusted fixture authority | Validated synthetic commands | Explicit local unavailable, restart/restore fixture, no automatic cloud |
| PRIVATE_SYNC | Single Spark database, validated rules and authenticated membership | Online confirmed transactions only; approved operator catalog commands | Last confirmed prepared owner snapshot; no queued authoritative fallback |
| OWNER_PREPARED | Last validated local copy of confirmed revision | Read/remove local package; no authoritative edit | Show stale/prepared time; refresh only after authorization |
| OFFLINE_UNPREPARED | No verified package | None | Honest unavailable; no fake empty itinerary |

Do not run a second REST API or database by default. A trusted one-off local publisher may use Admin SDK for eligible catalog/fixture release and controlled maintenance; not a service-account key distributed to clients. Privileged access bypasses Rules, so require scoped credentials, target environment confirmation, dry run, validation and redacted logs. If remote commands need a trusted runtime that cannot be supported at zero cost, keep those commands local until a safe alternative is selected. Do not ship an architecture where laptop must be online to finish the nominal portable sync path.

## 5. Firebase, relational alternative and consistency

### 5.1 Free plan and fit

Firebase Flutter setup documents Auth/Firestore plugins for Android, iOS and web, and notes Windows target support limitations [T12]. Windows is the development host; Windows native app is not a target here. Firebase Spark documentation [T13] distinguishes no-billing plan from Blaze; most authentication methods are no-cost, phone verification and other services have separate limits. Use manually provisioned test users, non-SMS email/password initially, membership records owned by the operator. No anonymous access or public onboarding. Verify credential/token handling, allowed origins, test account scope and current terms before linking any cloud app. Do not enable Analytics, Crashlytics, messaging, AI, App Hosting, managed functions or Cloud Storage merely because setup offers them.

| Firestore Standard quota [T14,T15] | Published allowance | Proposed operating threshold |
| --- | --- | --- |
| Stored data | 1 GiB, one free database per project | 100 MiB estimated including overhead; inventory after import |
| Reads | 50,000/day | 5,000/day project planning threshold |
| Writes | 20,000/day | 2,000/day |
| Deletes | 20,000/day | 1,000/day |
| Outbound | 10 GiB/month | 1 GiB/month |
| Document size | 1 MiB max | Plan 256 KiB, private extension/version/template 128 KiB each or less; measure encoding and index footprint |

Thresholds are conservative project monitoring targets, not provider-enforced caps or measured usage. Daily quotas reset on provider schedule (around midnight Pacific time); no promise that exhaustion resumes at a particular local clock time. Index entries, rule-dependent reads, minimum query charges, listeners/reconnect and maintenance affect usage [T15]. Monitor project total across web and mobile; local counters only estimate and cannot guarantee malicious/other device usage. A genuine non-billing Spark configuration is the cost control, not a budget alert. Billing-only TTL, PITR, managed backups and restore are excluded. No paid fallback, no second project created to evade quotas. If terms or actual entitlement are unclear, leave cloud disabled. Consider Singapore `asia-southeast1` among documented locations [T16] after owner reviews region/privacy and actual latency; no region or residency guarantee selected. No provisioning now.

### 5.2 Compare one online authority, not two full stacks

| Candidate | Fit for this project | Trade-off and decision |
| --- | --- | --- |
| Firestore Standard + Firebase Auth | Built-in client SDK, bounded documents, good cross-device metadata access; local emulator and Spark | Rules and queries have limits, no arbitrary relational constraints, no Spark Functions/Storage. Selected **candidate** with hard rule proof gate. |
| Supabase Postgres + Auth + Storage | SQL constraints, transactional SQL/RPC and RLS; integrated image storage; useful if social data becomes relational | Requires migrations, RLS/SQL command design and manual snapshot sync; free limits/pausing. **Single-authority fallback** if Firestore safety fails, or if media integration becomes a dominant requirement. |
| Local SQLite/Drift only | Simple durable single-device authority, no network, deterministic fixture | No independent multi-device live sync, no cross-device social demo without explicit authority/transfer. Retain as offline adapter/local fallback, not silently synchronize. |
| Self-hosted FastAPI + PostgreSQL/SQLite | Trusted command execution can enforce complex rules | Laptop availability and extra service maintenance; does not solve use away from home without approved hosting. Not default; local trusted fixture fallback only if necessary. |

Supabase Free published offer includes 500 MB DB, 1 GB files, 5 GB egress plus 5 GB cached egress, two active projects and inactivity pause [T17]. Postgres RLS is a documented security mechanism [T18], not automatic proof of authorization. A relational alternative could enforce row ownership, foreign keys and transaction functions at the database boundary; use invoker permissions by default, review any privileged function, deny direct bypass writes, test role and current revision. Do not implement Supabase and Firebase as two independently writable canonical stores. If switching, explicit migration of eligible data, mapping IDs/revisions, freeze old writes, verify permissions/rights/receipts and restore plan; no automatic import or real data until review. Only media experiment may use a second service with its own bounded authorization. No ongoing hybrid DB synchronization. No account has been tested.

### 5.3 Firestore shape: preserve P1-03, narrow if needed

Use P1-03 §7 as candidate starting point: `tripMeta`, `tripPlans`, `tripPrivate`, `tripGrants/.../recipients`, `profiles`, `members`, catalog pointers and versioned guides, `posts` and current eligible versions/templates, private bookmark/operation edges. Source evidence and rights records are separate from social opinion. Owner/author-only fields never in a viewer-readable or sandbox-readable document. Profile contains safe display fields, no email/role claims. Feed ordered by explicit published timestamp + stable document ID, audience/status constrained; bounded initial page 12 (proposed) and explicit load more, no listener on whole corpus. Bookmark pointers confer no access; reauthorize target when resolving. Prefer point reads and bounded queries with actual matching indexes; Rules are not post-query filters [T19]. Check active parent/version and grant on child reads, not just parent route. No public collection-group rule. Close/revoke disables future authority reads even if prior bytes exist. An explicitly shared plan projection is not a published Post, and a Post is not an access token.

**Critical feasibility issue:** Rules authorize complete documents and do not offer a generic way to type-check every arbitrary list/map member [T20]. P1-03's embedded plan aggregate is attractive for atomic reads but cannot be declared safe based on client validators. Document payload caps and client-side list checks alone do not enforce referential integrity, exact version copying, arbitrary time-anchor transitions, privacy projection or truthful receipt fingerprints. Design and prove a constrained cloud command shape, or reject the direct-write path. For a bounded fixture, first try small validated command sets: metadata allowlists, stable IDs, immutable owner/source, revision/access revision, explicitly selected projection, and per-object rule predicates. Compare bounded fixed-field plan segments or normalized item documents only if they make rule proofs simpler; they add transaction and rule-call costs. Normalizing does not automatically enforce uniqueness/order across all children. Test maximum supported days/items, unrelated cross-trip IDs, stale grants, forged receipt and skipped child writes. If a critical command cannot be enforced against a malicious direct SDK/REST request without unbounded validation, mark it local-only or HOLD; evaluate the single relational alternative before proposing a paid trusted backend. Do not accept client trust as a substitute for rules. Distinguish structured privacy protection from free text: preview and field selection reduce risk but cannot guarantee that a user never types private facts into a post. Provide clear warning, no auto-fill of private data, and no automatic publication.

| Command family | Authority check required | Initial strategy and fallback |
| --- | --- | --- |
| Catalog publish | Eligible version and rights, operator-only, immutable release | Trusted local validated importer stages and promotes; users cannot edit catalog. |
| Bookmark/profile | Actor owns safe edge/fields; target eligible, no role changes | Small Rules-tested transaction or deterministic idempotent set; offline write disabled. |
| Create/Copy Trip | Current source exact eligible version, no private fields, complete new IDs | Bounded copy shape + rule proof; if not provable, trusted fixture authority only. |
| Edit/Redate | Owner, OPEN, matching revision, allowed fields and structural constraints | Online transaction; preserve fixed anchors; if complex rule cannot enforce, HOLD direct write. |
| Grant/Revoke/Close | Current actor/access revision, intended member, expiry checked by authority clock | Atomic grant/lifecycle effect and receipt; no stale shared projection. |
| Publish/Edit/Remove Post | Author, explicit sanitized attachment and current source eligibility | Separate version/template; field whitelist, no private Trip ID; no client privilege; HOLD unsafe publication. |
| Optional edges/comments | Own edge/comment, current parent visibility; no self-follow, duplicate semantics | Enable after core; no client-maintained trusted counters. |

Rule-dependent document reads have limits, including 10 per single operation and 20 aggregate per multi-document request with per-operation cap [T14,T21]. Record actual rule access counts in emulator and compare production limits; avoid trusting cache to reduce count. For every write in a multi-doc atomic command, validate related new state via appropriate current and `getAfter` predicates; test missing write, wrong revision, extra keys, spoofed actor and false success. Rules cannot recompute arbitrary canonical payload digests; use immutable receipt plus enforceable typed operation fields and effect/target binding, and compare digests for client reconciliation. If an adversary could create a receipt without the validated effect, or rebind its target, direct command is not admitted. No claim that receipt presence alone proves business correctness.

### 5.4 Synchronization and lost-response protocol

P1-03 §7.5 remains authoritative contract candidate. Create operation ID and any new entity IDs once before submission; include environment, actor scope derived from authentication, kind, target, exact source version/policy when needed, base plan or access revision, payload identity. Online transaction reads current receipt and authority, verifies current membership and source rights, rejects mismatch, applies complete permitted changes with revision increment and receipt, or commits nothing. Firestore transactions may re-run their callback and fail offline [T22]; callbacks have no external side effect, UI action, fresh ID or image upload. Do not let SDK retry silently change expected revision. Batched writes are atomic but may be queued offline; do not use them as the authoritative offline mutation solution. Display server-confirmed state only, not local pending cache or connection flag. `UNKNOWN` is distinct from reject: retry/reconcile the same op ID and intent with server evidence, never generate a second trip. If target removed/permission revoked, return neutral safe result. Explicit new edit after reload/review gets new operation ID and expected revision. Use bounded attempt/time policy; proposed app-level 2 retries for read/transient only, no blind automatic write with changed intent. SDK internal retries measured separately. No automatic conflict merge in first release.

Example (synthetic): laptop and mobile read R7; laptop commits R8 changing Day 2. Phone submits edit against R7. Even if SDK reruns transaction, command detects R8 and refuses. Phone displays current R8 with explicit review/reapply. If laptop lost response after commit, it reconciles operation receipt to R8 without duplicate write. Facts changing separately invalidate derived checks but do not change user's plan revision by surprise. Grant revisions remain independent except lifecycle effects. Conflict, timeout, quota, auth expiry, partial fetch and cancellation have distinct UI states. Closed/withdrawn parent gates beat historical cache. Receipts contain only minimum safe metadata, never full private payload. Proposed 30-day bounded retry window inherited from P1-03; P1-05 must approve exact issuance epoch, safe expiry/tombstone and cleanup policy before actual data. Never treat missing expired receipt as fresh authorization to recreate deleted data. No paid TTL.

## 6. Local persistence, offline portability and supported devices

### 6.1 Choose Drift rather than rely on Firestore cache

SQLite provides atomic transactions [T23]; Drift wraps SQLite with typed queries and native/web adapters [T24,T25]. Drift web relies on WASM and worker, can use OPFS and IndexedDB fallback depending on browser and headers. This is documented support, not compatibility with this exact Flutter/Firestore/worker build. Choose Drift for explicit durable preparation on native and evaluate web adapter. Avoid two local DB libraries; if Drift web fails on the actual browser, implement a narrow IndexedDB-compatible snapshot adapter behind the same repository, or defer desktop persistent offline. Do not claim browser storage equivalent to installed native disk. A file-only JSON package could be simpler for one immutable owner snapshot; it remains fallback if transaction/migration semantics are proven, not a general relational store. `shared_preferences`-style preferences are for noncritical UI preferences, not authoritative itinerary or receipt storage. No automatic synchronization from Drift to Firestore.

| Local data | Candidate storage | Retention / access boundary |
| --- | --- | --- |
| Session | Platform-supported protected auth/session storage; explicit local device unlock policy | No token in Drift/JSON/export; no claim of encryption until tested; sign-out invalidates local access. |
| Prepared Trip | Drift transaction for package manifest + payload/refs + active pointer | Account/environment/device/Trip namespace; owner only; atomically replace valid revision; quota/corruption tests. |
| Catalog | Bundled versioned JSON release or imported small read-only Drift tables | Manifest and rights policy; no personal data in app bundle. |
| UI cache | Memory; SDK persistence disabled/verified for protected content | Clear listeners/state on switch; no persistent Viewer offline plan or broad social cache. |
| Draft/retry metadata | Memory first, bounded local recovery if approved | Not authoritative queue; minimum op ID and allowed intent, subject to retention. |
| Images | App private files or eligible bundled asset keys; browser blob store if justified | No public uploads or unreviewed EXIF; fallback if file missing. |

Firestore caches actively accessed data and normally resolves same-document writes by last writer; native persistence is enabled by default and browser persistence differs [T26]. Disable persistent SDK cache where supported before first read; test account switch, pending writes, default behavior and stale data leakage on every chosen platform. If required isolation cannot be achieved, HOLD protected Viewer features. No assumption that connectivity check means online or that a cached empty query means no records. Read current server state only for confirmed authorization/freshness; memory cache not proof of current access. At prepare time, authenticate owner online or against fixture authority, fetch exact committed revision and eligible required references; recheck plan/rights after multi-read and abort on changed revision. Build manifest: schema version, environment, account, device, trip, revision, catalog/policy version, UTC prepared time, trip timezone, day/item/reference counts, hashes and readable place fields. Check order, IDs, required data, allowed attribution, capacity and digest; use atomic store promotion. Previous valid package remains if staging fails. No viewer snapshot, no required remote media, no unlicensed durable fields. Checksum detects accidental corruption, not malicious edits. Display prepared revision/time, stale fact statuses and explicit offline label; do not claim online validation while disconnected.

On cold launch without laptop or network, valid local owner authorization + valid snapshot permit reading Today/day/item. If device session expired or package invalid, explain unavailability; do not bypass auth. Real-data offline unlock/session maximum age and OS protection require owner review and threat tests. Online reconnection first reauthorizes, handles removal/restriction and checks revision, then lets user refresh package. A new online revision does not automatically overwrite offline snapshot until validated promotion. If service is paused/quota exhausted, keep permitted prior prepared snapshot and explicit stale state. Sign-out/switch removes or makes inaccessible all owner package, draft, memory, media and token state according to approved policy; test second account and process restart. Remote revocation cannot recall screenshots or disconnected bytes; shared viewers must remain online-only. Uninstall, browser clear, storage eviction or physical device loss can remove local copy; snapshot is not backup.

### 6.2 Windows and phone constraints

| Target | Officially supported path / evidence | Practical admission |
| --- | --- | --- |
| Windows development host | Flutter Android tooling supports Windows [T27]; web debug Chrome/Edge [T01] | Inventory exact Windows build, CPU, RAM, disk, virtualization, USB/ADB; existing tooling only. |
| Android Flutter app | Android Studio SDK and physical device/emulator [T27] | Prefer existing physical Android if available; otherwise measured emulator. No assumption owner owns Android. Emulator demo not actual phone proof. |
| Desktop Web | Flutter Web browser [T01] | Localhost, fixed origin for storage/auth; Chrome/Edge test, keyboard and text. No Windows native target required. |
| iOS native | Flutter iOS requires macOS and Xcode [T28,T29]; Apple Personal Team profiles expire after seven days [T30] | HOLD native without existing Mac and successful device signing. Free personal signing can require reinstall/rebuild; cannot promise persistent access during a longer trip. No paid Apple account or hardware. |
| iPhone browser/PWA | Flutter web on Safari [T01]; app-shell service worker must be implemented explicitly [T31]; browser secure contexts and storage policies [T32,T33] | Conditional fallback. A private reachable HTTPS origin while initially installing/loading, valid trust, cached self-contained app shell, durable snapshot and real airplane-mode cold start. No public host or paid tunnel assumed. |

An iPhone opening a PC's `localhost` address reaches the phone, not the PC. A temporary LAN development address may support viewing while both devices are connected, but plain HTTP on a remote LAN address is not generally a secure context for service workers. Do not conflate a LAN preview with portable PWA. Propose a local private HTTPS development origin with a trusted certificate on the existing device, only if owner agrees and it can be configured safely at no cost; no weakening global certificate checks, no public tunnel. Keep stable hostname/port so storage origin remains consistent; isolate environments. Service worker caches versioned app-shell assets only, not private authenticated API responses or tokens. Bundle fonts, code, WASM, worker and eligible required images; audit network for external runtime imports. Need explicit update/rollback handling, route fallback and browser storage tests. Flutter no longer supplies a managed caching service worker by default [T31]. Browser storage may be best-effort/evicted and persistence requests may be denied [T33]; show actual readiness and no guarantee after site data cleared. iPhone native availability and PWA route are genuine blockers to portable release if actual phone cannot run a supported path. Do not secretly buy a Mac, sign through untrusted third parties, or declare Android emulator enough. If only iPhone is available, prioritize validating private HTTPS/PWA early; if unavailable under constraints, continue desktop/fixture engineering but portable acceptance remains HOLD until a supported device path exists.

## 7. Image handling — avoid creating a second backend too early

P1-03 §9 is retained. Firebase Cloud Storage now requires Blaze, including default buckets [T34]; not admitted even if usage would otherwise fall in free quota. Images must not be embedded in Firestore documents as Base64. Local assets and original eligible files are sufficient for a coherent social design demo. Store `MediaRef` metadata (asset key or admitted object path, digest, type, dimensions, bytes, audience and lifecycle) and graceful placeholder. Render responsive decoded thumbnails; lazy load visible bounded feed, dispose when appropriate; test scroll and broken image; no remote font/image fallback. Do not use real personal photos without owner intent; strip geolocation and unnecessary EXIF, avoid lodging/current-location disclosure, validate file size/type/dimensions, handle decode failure. Limit proposed 3 images/post, 250 KiB display image + 50 KiB thumbnail each, no video. These are budget targets, not forced quality claims. Keep original source outside cloud if not eligible. Local image drafts do not sync automatically; text posts and eligible bundled asset references can be synchronized independently.

Supabase Storage Free is preferred for an **optional** private image spike, not selected as a mandatory second service. It supports private buckets with RLS [T35] and Firebase third-party Auth integration [T36]. Key complication: Firebase JWT does not normally contain the Postgres `role` claim; documented integration requires assigning the appropriate `authenticated` custom claim using a trusted Admin SDK/operator path, plus token refresh [T36,T37]. Do not deploy paid Cloud Functions or distribute service-role/admin keys to Flutter. Verify actual project-specific claim and token refresh, issuer/audience, unadmitted users, disabled members, wrong account, object path guessing and signed URL expiry. The storage policy must use its own current authorized state; it cannot assume a Firestore parent document's permissions are evaluated by Supabase. Start with owner-only private draft image access, not sandbox-wide arbitrary uploads. If published images need revocable audience access, design and test explicit authorization, coordinated state and deletion; no indefinite bearer URLs, public buckets or leaked signed links. A signed URL can be used until expiry [T35], so do not promise instantaneous revocation. If cross-service authorization or cleanup is not enforceable, leave real image upload disabled; use bundled assets or consider single Supabase backend. No public image hosts, Google Drive hotlink or permanent URL as privacy solution. Existing Cloudinary/R2 alternatives remain deferred per P1-03, not re-admitted.

Proposed staged lifecycle: local draft -> validate/compress/strip metadata -> if admitted upload under owner-scoped pending path -> verify object/metadata -> publish only after explicit allowed audience projection -> remove parent access first on deletion -> trusted bounded cleanup and record outcome. Upload outside Firestore transaction; transaction retry must not duplicate uploads. Missing object means placeholder/unavailable, no fabricated successful publish of a required image. Orphan object cleanup before admitting subsequent use; never delete an object still referenced by eligible current content. A provider pause or outage does not block text, trip prep or local demo.

CALC: 100 posts × 3 images × 300 KiB = 90,000 KiB = 92,160,000 bytes (~92.2 decimal MB), excluding metadata/originals. 1,000 thumbnail views × 50 KiB = 51.2 MB; 500 full image views × 250 KiB = 128 MB; total 179.2 MB illustrative monthly transfer before retries/other data. Compare measured actual usage to separate storage and egress quotas; use proposed 0.5 GB file budget and 1 GB combined tracked image transfer/month as monitoring thresholds, not provider hard stops. Verify actual free account, no billing/payment method, inactivity and third-party auth eligibility; no paid fallback. Do not promise indefinite free hosting. Image admission follows DC-22/23/24, SUAT-06/07/12, BUD and D11 RB-04/05/07.

## 8. Data Engineering: one reproducible batch pipeline

Select Python with an isolated `venv` [T38] and DuckDB for in-process SQL transformation and profiling [T39]. Pin a mutually compatible CPython, DuckDB and test-runner version after machine setup; choose a supported stable version rather than blindly installing whatever is newest. DuckDB is a development-time analytical tool, not an extra serving database. Use standard JSON/CSV, Unicode normalization, hashing and filesystem tools; add an explicit geospatial reader only if the selected file format requires it. Pandas is optional, not a second mandatory processing framework. SQLite could perform small relational transformations equally well; Python + DuckDB provides inspectable SQL, Parquet support as needed and useful Data Engineering portfolio evidence without distributed processing. Use one process and bounded input; no continuously running scheduler or API.

| Step | Concrete output | Required behavior / trace |
| --- | --- | --- |
| Acquire | Source manifest, eligible exact release or synthetic fixture | City subset before expensive processing where available; review release/license/terms and checksum; no paid APIs, no scraped private records. D08 RP, DC-20. |
| Stage | Immutable allowed input, restricted raw files ignored | Bound compressed/decompressed bytes; record source version and retrieved time; no forbidden raw payload retained. |
| Normalize | Typed place/source/fact tables and canonical IDs | Original Unicode labels plus normalized alias, valid coordinate pairs/ranges, source namespace/ID, explicit unknown status, no invented hours or costs. |
| Resolve | Identity map + exception table | Match stable source IDs first; flag name/location candidates, manual judgment for ambiguous matches; never silently collapse distinct venues. |
| Validate | SQL DQ queries, reconciled counts, quarantine reasons | PDQ-01–07: schema/unique keys, grain, ambiguity, rights, reproducibility, publication isolation, fixture links. |
| Curate | 1–2 original guides, small fictional posts, approved photos | Relative guide days; distinguish opinion, estimate and checked fact; author/audience/attachment references valid. |
| Release | Versioned JSON/JSONL catalog + attribution/media manifests and digest | Canonical sorted representation, deterministic content hash separate from run timestamp; stage then atomic local pointer switch; prior valid release survives failures. |
| Consume | Flutter mobile/web same artifact; optional Firestore catalog projection | Validate schema/release compatibility; trusted operator stages invisible eligible docs, verify count/digest, then promote. No raw bulk upload. |

Actual dataset selection is OPEN: D08/D09 identify OSM, Overture, Foursquare OS Places, Wikidata and original content as candidates, with different obligations; select one appropriate bounded source and a city in P1-05 or first admitted ingestion task, not all providers. Do not assume opening hours or routing exist. OSM-derived content must retain applicable ODbL/attribution and derivative-database obligations; not every public website permits copying. Keep source/field/operation notes concise, not an academic license dossier. If downloading even a small region exceeds reserve, use a smaller eligible subset or original guide plus fixture. Only real eligible data may be labeled as such; mock travel records never imply actual venue accuracy. No runtime dependency on provider APIs. Optional Maps URLs and MapLibre must satisfy D08/D09 license/network conditions; omit maps until core and resources pass. No background user location collection. No separate analytics warehouse.

Pipeline interface (proposed, not implemented): one deterministic local command or sequence accepts `source_manifest`, `input`, `region_filter`, `schema_version`, `output_dir`; emits `release.json`, `places.jsonl`, `guides.json`, `facts.jsonl`, `sources.json`, `assets_manifest.json`, `dq_report.json` and a quarantine summary. For synthetic profiles/posts use a separate `fixture.json` with version and environment marker. `raw rows = accepted + quarantined + deliberately deduplicated` at one declared input-row grain; transformed fact counts reported separately. Re-running same valid inputs/config must give same canonical output digest (exclude timestamps). A failed run leaves previous release untouched, no partial pointer promotion. Updating catalog does not mutate independent trip edits; recheck affected facts by context and rights. Maintain at most current + one eligible previous release initially, subject to rights and backup policy. Protect `data/raw`, local private files, backups, tokens and runtime DBs from repository. Version test inputs, schema, scripts, pinned dependencies and permitted manifests only. This is enough to demonstrate source acquisition, transformation, entity resolution, integrity and product consumption without a pipeline orchestrator.

## 9. Windows setup, workload, budget and maintenance

### 9.1 Minimal toolchain and setup order (future tasks, no commands executed)

Firebase Emulator installation documents Node.js and Java requirements [T40], and Firestore emulator documentation warns of a move to Java 21 [T41]. Use an installed supported Node LTS and JDK 21 candidate if compatible with actual Flutter/Android Gradle and emulator versions; use separate JDK paths where tooling requires rather than assuming the same Java runtime works everywhere. Check version requirements at setup, do not interpret a documentation minimum as a recommended obsolete runtime. FlutterFire CLI configuration can register real Firebase apps [T12]; use `demoProjectId` / explicit emulator endpoints first, no real project login/configure/deploy during fixture setup. Use official SDKs and package sources only. No cracked IDE or software needed. Windows-native processes preferred, no Docker or WSL requirement. No GPU/AI training in core.

| Order | Checkpoint | Expected evidence (all NOT_RUN) |
| --- | --- | --- |
| 1 | Inventory machine and actual test devices | Windows version/architecture, CPU cores, RAM and idle usage, free project-volume SSD, virtualization, Android device/OS or iPhone + Mac availability, existing backup medium. No unrelated device identifiers. |
| 2 | Install/verify official Git, editor, Flutter stable SDK and Chrome/Edge | `git --version`, `flutter --version`, `flutter doctor -v` with sensitive paths redacted, web target listed. Pin exact SDK revision in setup log. |
| 3 | Android SDK/platform-tools/accepted SDK terms, device or emulator | `flutter doctor -v`, `flutter devices`, `adb devices` redacted; smoke install/run existing device; test renderer in profile/release. Native iOS only on available Mac. |
| 4 | Isolated Python venv + pinned DuckDB/test dependencies | `python --version`, package lock, reproducible fixture import; no global dependency pollution. |
| 5 | Node + JDK + Firebase CLI / rules testing dependencies | `node --version`, `java -version`, `firebase --version`; demo project emulator starts locally with rules loaded, no production resource configured. |
| 6 | Flutter deps, repository and storage spike | Lock `pubspec.lock` for app; record exact FlutterFire, Drift/sqlite WASM/worker, Riverpod, go_router versions and compatibility. Verify `flutter analyze`, unit/widget smoke and Chrome/Android build. |
| 7 | Local end-to-end fixture | Same demo project ID, fixture seed with 3 users, denied outsider; profile/guide/trip/post; no external egress after tool setup. |
| 8 | Optional private cloud admission | Separate owner approval of non-billing project and exact fields; synthetic account only initially; actual rules/indexes/quota/negative smoke before real data. |

The proposed sequence is not a request to execute arbitrary installs or scripts now. Package downloads are setup/acquisition; runtime local fixtures remain independent. Do not use `flutter pub upgrade` or unrestricted npm/Python upgrades mid-slice; resolve, review changelog/license and pin known working set. Separate environment configs, fail boot if missing or conflicting. Firebase SDK config public identifiers are not server secrets [T12], but credentials, ID tokens, service-account JSON and Supabase privileged keys remain secret. Do not include them in a client, logs or git. Run a secret and dependency review before commits; avoid unapproved telemetry. Prefer local verification scripts over dependent cloud CI. GitHub Private optional with existing verified entitlement, never upload personal records or make public. Production cloud deploy is not part of this document.

For local testing, bind browser server/emulators to loopback by default. Android emulator host mapping may differ from actual phone; follow documented emulator connection path and test device-specific endpoint, not a hard-coded `localhost` everywhere [T41]. For existing physical Android, prefer USB/ADB reverse or deliberate private LAN when appropriate; no global firewall disable or unrestricted network ingress. If LAN preview needed, explicitly scope private network/host and shut down immediately afterwards; only synthetic data until safe transport and authorization proven. Do not use emulator's unencrypted local interface for real credentials or data. A device-side fake can demonstrate disconnected UI but cannot prove shared authority or transport security. Keep local browser origin stable for storage and auth, and emulator project ID separate from real project IDs. Emulator persistence/export is development fixture recovery, not a production backup.

### 9.2 Resource admission and performance

Inherit D09 H1/H2/H3 envelopes and D10 NFR-06/07, not vendor specifications. Record actual tools/build caches separately from project data/build budget; calculate total working peak with current free disk. No known RAM/SSD measurements; no new purchase. Existing phone platform and Mac availability remain unverified. Existing hardware inventory should be gathered on the owner's Windows machine with permission, not the report-generation environment.

| Profile (proposed, not observed) | Project working disk ceiling | Practical shape |
| --- | --- | --- |
| H1 ~8 GB RAM | 5 GB, toolchain measured separately | Web browser + one local component; no Android emulator concurrently; small fixture, stop extra tasks. Use physical phone if available. |
| H2 ~16 GB RAM | 15 GB | App + Auth/Firestore emulators, one bounded data import at a time; physical device preferred. Measure emulator impact. |
| H3 ~32 GB+ | 30 GB | Same architecture, optionally test local map/region data; still no default extra service. |

Reserve at least `max(10 GB, 15% of project volume capacity)` free as inherited proposed threshold, accounting for SDK/build caches and backup staging. Aim total observed system RAM under 80% sustained, no heavy paging. If current hardware below threshold, stop large import/setup, reduce scope or sequentially run tooling; do not buy hardware or shrink data integrity checks. Warm local p95 read/save under 1 second remains a proposed D10 target over at least 30 representative actions each; not an SLA for cloud or browser cold launch. Track cold/warm and mode separately, actual p50/p95, failures, peak memory, disk/temp, network requests, frame behavior and startup. Cloud latency measured separately on actual network only after admission. Record setup/runtime versions, fixture digest, count, hardware and actual outcome. Compare device footprint including app install, package cache, app-shell and duplicate staging. Use offline test with laptop powered off, app process killed and network disabled (not just a UI airplane-mode flag). D09 HW-01/02/03/06/07/08 core; HW-04/05 only if optional map/routing admitted. Do not interpret failure of optional map as failure of text-first core.

### 9.3 Usage model and zero-cost gates

The P1-03 §12.1 scenario used 258 base reads and 80 writes/day/device with a 20-header feed, including detail/trip/lookup/plan/social actions. Three devices × those totals = 774 reads and 240 writes/day. Illustrative 3x planning multiplier = 2,322 reads and 720 writes/day, not a measured bill, upper bound or hard cap. Keeping a 12-header default feed is a conservative UX/query choice; retain P1-03's higher 20-header case for stress comparison. At 50 plan envelopes × 256 KiB = 12.5 MiB payload, before index/meta/private docs. 10 opens/day × 256 KiB × 30 days = 75 MiB/device payload. Actual bandwidth, rules, index reads, empty queries, retries and cleanup differ; inspect dashboard only after approved sandbox use. Never load all posts or attach watchers to all trips; at most one active current-trip watcher if justified after tests, feed explicit pagination and refresh, no background polling or automatic media prefetch. Use small fixture and no production quota load test. Retain P1-03 internal soft ceilings of 5,000 reads/day, 2,000 writes/day, 1,000 deletes/day, 100 MiB estimated DB and 1 GiB monthly outbound, stricter than provider limits. Media budgets separate. No claim zero invoice before account evidence.

| Gate | Required control | Evidence before admission |
| --- | --- | --- |
| ZG-01 / BUD-01,09 | No new cost or paid dependency | Tool/account inventory, non-billing status, no payment requirement, no subscriptions/signing fees. |
| ZG-02 / BUD-02,03,06 | Fixture/local prepared read offline, zero unapproved runtime egress | Network audit including fonts, images, Firebase endpoints, worker, telemetry; mode separation and secret review. |
| ZG-03 / BUD-03 | Eligible bounded data | Actual source release terms, field allowlist, attribution, DQ manifest; no private or restricted raw upload. |
| ZG-04 / BUD-07 | Measured resource fit and bounded work | H-profile, reserve, request limit, retry and clean rebuild/restore results. |
| ZG-05 / BUD-04,05,07 | Optional cloud/media gate | Explicit owner approval, actual free account entitlement and fail-closed overage, security/rule/index proof, simulated quota pause, no billed fallback. |
| ZG-06 / BUD-08,10 | Maintenance and release review | Before/after plan/usage evidence, no new obligations; suspend/disable service on uncertainty or new cost, safe local fallback and permitted export/cleanup. |

Local mode default; private sync allowlist only exact admitted Firebase endpoints and any explicitly approved media endpoint. No hidden Google Maps commercial API, third-party telemetry or CDN code at runtime for offline core. Budget alerts and soft application counters cannot prevent all chargeable usage on a billed plan. Never enable billing to test the free tier. For real cloud admission verify hard no-billing plan and shared scope, account terms, configured service and absence of linked billing. Review monthly when used, stop on any fee, plan change, suspicious activity or uncertainty. No account or actual billing report inspected in P1-04. No free-tier availability promise.

### 9.4 Privacy, lifecycle, backup and incident response

Preserve D06/D11 and P1-03 §12.2: identity and access separate from content, explicit audience, no precise live location, no automatic publishing. Disabled accounts denied by current membership rules, not only token age. Operator-only suppression and catalog publication; separate role, no routine private trip read. App-level sign-out must clear account state and local prepared data; verify device protection and local unlock lifetime before actual sensitive data. On restore, never accept an old grant/removed post/restricted source just because a record is present. Firestore deletes of a document do not generally cascade to child collections through client APIs; cleanup is a deliberate trusted bounded operation [T42]. Close/delete first changes logical authority so access stops; physical cleanup pending until verified. Distinguish old copied bytes from server availability. No paid TTL, PITR, export or managed restore assumption. Keep only minimum logs (operation kind, safe error, timing, no trip details/addresses/token). Limit actual session/receipt/backup retention; exact horizon and approval remain open. No real data before those policies and tests.

Backup approach: synthetic fixture reproducible from git + pinned seed; real data (if admitted) gets an owner-authorized logical export from canonical authority to private local storage, consistent revision or quiesced maintenance, allowed fields only, manifest and digest. Do not assume Admin SDK export is a managed free backup or that client snapshot is complete. Measure actual reads, time and disk within Spark limits; use an explicitly scoped operator on existing machine. Keep current suppression/rights/operation epoch separately from old backup, check after restore into isolated store, deny live access until verification. Review current deletion and account access, schema and references, counts and checksums, then promote deliberately. Same disk copy cannot protect device loss/disk failure. Existing independent backup media and real recovery performance unverified; choose cadence/RPO/RTO only after HW-07 and owner acceptance. No sole-copy irreplaceable data until safe recovery is accepted. Incident procedure: stop affected writes/network path, preserve safe evidence, revoke/disable credentials if needed, recheck plan and privacy, isolate restore, verify no resurrection or unauthorized reads, reopen only by owner approval. No automated paid or public fallback.

## 10. Testing, technical spikes and delivery gates

Use Flutter unit, widget and integration testing [T43], rules unit tests via official emulator test tooling [T44], Python pipeline tests and real-device manual acceptance. Tests of client-side validators are not evidence for malicious request denial. Emulator is a productive local test authority but has differences from cloud transactions, compound indexes and some limits [T41]; cloud smoke with synthetic accounts must be separate. Do not use Admin SDK to demonstrate denied user reads (it bypasses Rules). All test records start NOT_RUN. No CI setup or software created by P1-04.

| Layer | Representative tests | Evidence |
| --- | --- | --- |
| Pure domain (Dart) | Exact version copy, independent IDs, anchored date/timezone, half-open overlap/unknown duration, sanitized projection, command key/revision semantics | Deterministic clock/IDs, table tests, fixture digest; INV, DC-03–07/11–13/17. |
| Repository and storage | Snapshot manifest, atomic replacement, schema migration, interrupted write, wrong account, stale revision, lost response | Real Drift temp DB/native and selected web adapter; no reliance on mock alone; DC-11–16/25/27. |
| Widget and navigation | Four sections, empty/loading/unavailable/unknown, preview vs commit, save/add distinct, accessibility and desktop keyboard | Widget test plus visual inspection; SUAT-01–05/11, UX flows. |
| Authority/rules | Anonymous, disabled, owner, viewer, unrelated member, wrong author, curator; broad query, child paths, fabricated receipt, extra keys, stale versions and direct SDK request | Auth/Firestore Emulator rules tests + integration, DC-08/09/10/18/26; user-context not Admin. |
| Data pipeline | Invalid coordinates/rights, duplicate, orphan, source withdrawal, deterministic rerun and counts | SQL DQ report, quarantine, canonical digest, previous release preserved; PDQ-01–07, DC-20/21. |
| Actual platform | Desktop Chrome/Edge, actual supported phone, cold start, kill/restart, offline owner plan, sign-out/account switch, text and image fallback | Device/OS/build/version, screenshots and no-network evidence; DC-14–16/22/27; SUAT-08. |
| Optional Spark integration | Same account web/mobile, stale concurrent edit, operation retry, index and rule limits, wrong user and quota simulation locally | Separate synthetic cloud smoke with actual no-billing evidence and redacted logs; DC-24/26/28. |
| Optional media | Wrong uid/JWT/role/issuer, unadmitted/disabled member, object URL, expiry, orphan, remove, quota pause | Private bucket test with approved dummy image only; DC-23/24; no real photos until approved. |

### 10.1 Decision spikes (entry checks, not large feature builds)

| ID | Time-boxed deliverable after authorization | Pass / decision rule | Trace |
| --- | --- | --- | --- |
| SP-01 | Actual machine/SDK/device and entitlement inventory | Existing tools fit profile and reserve; supported device path identified; otherwise reduce footprint/HOLD portable claim. | DD-04; RB-02/09; HW-01/08 |
| SP-02 | Flutter adaptive feed + trip editor prototype | Same fixture at mobile/desktop, clear navigation/actions, keyboard and touch, measured warm/cold behavior; compare narrow React flow only if meaningful failure persists. | SUAT-01/11; NFR-06/10 |
| SP-03 | Firestore direct-command rule feasibility | Representative exact copy/edit/grant/post and operation receipt positive and hostile negative tests, within size/rule limits; if critical failure, redesign or HOLD direct writes, evaluate relational replacement. | DD-01/02/05/06; DC-04–13/18/26 |
| SP-04 | Drift prepared package | Stage/replace, process restart, account switch, corrupt/interrupted package, disk full, actual phone disconnected; native/web parity only where supported. | DD-03/04; DC-14–16/27 |
| SP-05 | Bounded Python/SQL fixture release | Deterministic same input, DQ/quarantine/rights gates, versioned catalog and resource fit. | DD-08; DC-20/21/27; PDQ |
| SP-06 | Recovery and suppression | Old backup in isolation after revoke/delete/restriction, correct deny/restore and actual storage medium/time measured. | DD-09; DC-25; RB-05/06 |
| SP-07 | Optional Spark private metadata sync | Owner-approved non-billing config, real SDK indexes/limits and two surfaces same confirmed revision; stale device denied; synthetic only until gates. | DD-02/05; DC-24/26/28 |
| SP-08 | Optional Supabase private images | Owner-approved free account and custom-claim/RLS proof with dummy image, wrong-user and cleanup tests; if not proven stay bundled. | DD-07; DC-22/23/24 |

Spikes are bounded evidence tasks; no fixed elapsed time promised. Keep one active major implementation track. P1-05 assigns an actual effort cap and owner review based on capacity, not speculative dates. First three spikes can share fixtures and code; do not create throwaway full apps or parallel backend projects. Stop on hard integrity or budget failure. Success for a spike is evidence sufficient to choose or reject, not necessarily positive provider result.

### 10.2 Progressive build order

The following is a proposal for P1-05, not permission to start production implementation. Foundation TRIP-001 requires accepted product contract and TRIP-002 requires TRIP-001 plus G4 or explicit priority review. Owner's TripMate-first direction satisfies the priority branch, not contract/entry acceptance or G5.

| Increment | Practical output | Gate / dependency |
| --- | --- | --- |
| E0 — Engineering entry | P1-05 accepted scope/authority, machine/tool inventory, no-billing/local config, pinned build and fixture runner | RB-01/02/07; start disposable fixture only, no actual data; SP-01. |
| E1 — Local shared app foundation | Four routes, neutral adaptable UI, repositories, auth emulator, synthetic catalog/profiles | SP-02/05, default-deny from start, no live external dependency. |
| E2 — Living Guide planning | Guide/post/place → private Trip; create/edit dates/order, integrity/retry; Today derived | SP-03, DC-03–06/11–13/17; G5 partial, not released alone. |
| E3 — Portable read | Prepare owner snapshot, cold offline on actual phone; stale/status, no viewer cache | SP-04; actual phone supported path, no implied PWA install. |
| E4 — Social and controlled sharing | Bounded feed, profile, bookmark, composer with sanitized attachment, share/revoke; separate proofs | DC-07–10/18/22; G5 full evidence requires actual copy/edit/share, not publish. |
| E5 — Private sync admission | Emulator rule suite, then approved Spark synthetic two-device smoke; local fallback remains | SP-07; real-data gates RB-04–07 and recovery SP-06 before actual personal data. |
| E6 — Optional extensions and final private demo | Real images only SP-08 if needed; reactions/follow/comments only if effort; polish UI and portfolio case | Optional safe absence, no public release. Full applicable acceptance, restore, resource and cost checks. |

Data pipeline and rights checks needed before real data, not postponed until after feature UI. E1 synthetic corpus supports core without acquiring a real dataset. E2 release bundle requires persistence/recovery/edit controls, not merely creation. At E4, live sharing and publication prove different things. Real device offline test is mandatory for portable acceptance; if native iOS unavailable and PWA not proven, HOLD portable release while local fixture prototype can continue. E5 metadata cloud is optional candidate but highly valuable for owner-requested sync; if Spark fails, do not silently drop the cross-device goal—review explicit transfer or single-authority relational fallback with owner. Sync does not authorize images or real private data. E6 is not social public launch.

### 10.3 Acceptance crosswalk and release evidence

P1-05 should maintain one canonical manifest, not copy every scenario into this document. P1-03 DC-01–28, P1-02 v0.2 SUAT-01–12 and v0.1 UAT-01–16, and the 72 inherited AS/AX/DAT/ZT parent scenarios remain source authorities. Some scenarios may require different child variants for local versus sync and offline (e.g. AS-20, ZT-14). An omitted feature still needs safe absence where applicable. Do not count mapped as passed. Relevant scope examples:

| Contract / source group | Engineering proof in this decision | Failure disposition |
| --- | --- | --- |
| INV-01–06, AS-03–06/08; SOC-03/05/06; DC-03–05 | Exact eligible copy, source version, new independent IDs and hierarchy | Block create/reuse if any critical invariant fails. |
| INV-07–10, AS-07/09–12, DC-06/17 | Anchor/timezone and fact check semantics | No false feasible/known status, block incorrect mutation. |
| INV-11–13/18/19, AS-14/19/23/24, SUAT-05–07, DC-07–10/16/18 | Owner/viewer/sandbox/draft access, sanitized social payload and current lifecycle | Block affected share/publish/read; no UI-only security. |
| INV-14–17, AS-16–18, AX-01/02, DC-11–13/26/28 | Transaction/receipt proof, stale and lost response | HOLD direct write or sync if cannot enforce. |
| FE-29, AS-20/21, UAT-06–08, SUAT-08/09, DC-14/15 | Complete prepared device snapshot, disconnected cold start, quota fallback | No portable release until actual phone proof. |
| DAT-01–18 applicable, PDQ-01–07, DC-20–23 | Field rights, DQ, source withdrawal, media isolation | No unknown-rights dataset/image upload; keep eligible fixture. |
| ZT-01–18, BUD-01–10, ZG-01–06, DC-24/27 | Mode/network/no-billing, cap simulation, actual resource and clean rebuild | Suspend optional cloud, reduce scope, no paid fallback. |
| AX-10, DAT-12, ZT-13, DC-25, D11 RB-05/06 | Restore and current suppression reconciliation | No real-data admission until safe recovery and retention accepted. |
| DC-01/02/19/22, SUAT-01–03/10/11/12 | Consistent navigation/Save, optional engagement and graceful assets | Optional functionality absent clearly, no fabricated UI success. |

Run receipt per scenario: requirement IDs, code/build/schema, environment, identity role (fictional or redacted), fixture digest, preconditions, actual observations and artifact, PASS/FAIL/BLOCKED/NOT_RUN, reason, time, resource measurements when relevant. Negative tests verify no mutation/disclosure, not just error toast. Real cloud smoke evidence includes actual plan and before/after usage, index and rule behavior. Device proof includes actual phone and network-off/laptop-off cold start. Critical controls cannot be waived for a visually attractive demo; final MVP DoD-01–10 and RB-01–11 remain source gates. No participant recruitment required; owner experiential judgment is sufficient for design preference, not fabricated statistical results. P1-05 reconciles scope and final gate outcomes. G5 only when guide → independent trip → edit → controlled share is executed successfully. No release or test result in this document.

## 11. Engineering decision register and remaining work

These are concise ADR candidates. `RECOMMENDED` means selected direction proposed to owner and P1-05, not proven installed or approved. `CONDITIONAL` stays disabled until proof. `DEFERRED` is a non-goal, not a failed feature.

| ADR | Decision | Status | Reconsider / acceptance |
| --- | --- | --- | --- |
| ADR-01 | Flutter Mobile + Flutter Web single app, Android/web first | RECOMMENDED (mobile owner-established) | SP-01/02; React/Vite if real web gap; native iOS conditional. |
| ADR-02 | Riverpod + go_router + feature-first MVVM/repository | RECOMMENDED | Stable dependency compatibility, testability and accessibility; no mixing state frameworks. |
| ADR-03 | Firebase Auth + Firestore Emulator as default local authority | RECOMMENDED | SP-03; trusted fixture fallback if rules cannot enforce; no public ingress or actual data. |
| ADR-04 | Firestore Standard Spark single cloud authority | CONDITIONAL | SP-03/07 and account/field consent; switch single authority if unsafe, no billed Functions. |
| ADR-05 | Drift/SQLite device snapshots, no second authoritative writer | RECOMMENDED | SP-04; browser storage adapter conditional; no automatic offline merge. |
| ADR-06 | Online transactions + revision/operation receipt, bounded direct writes | RECOMMENDED contract; cloud implementation CONDITIONAL | Hostile test, safe retry horizon, no forged receipt or silent overwrite. |
| ADR-07 | Bundled/private local images; Supabase private Storage optional | RECOMMENDED local / CONDITIONAL remote | SP-08; cross-service permission and cleanup, no public bucket. |
| ADR-08 | Python + DuckDB local batch pipeline, versioned JSON release | RECOMMENDED | SP-05; actual source/rights and host fit; no orchestration service. |
| ADR-09 | Windows native toolchain, local verification, no Docker/WSL requirement | RECOMMENDED | SP-01; existing toolchain versions and resource gates. |
| ADR-10 | Text-first, optional link/map, no commercial API | RECOMMENDED | D08/D09; rights and runtime network proof. |
| ADR-11 | Offline read-only first, iPhone PWA/native path conditional | RECOMMENDED behavior | Actual phone cold-start; iOS signing and HTTPS/browser issues resolved or HOLD. |
| ADR-12 | No public hosting, paid functions/storage, real-time sync merge, messaging or AI | DEFERRED | Owner later change and evidence of need/budget; no automatic expansion. |

Open decisions before engineering entry or real data, as applicable: actual host and phone/OS (especially Mac access and Android availability); owner approval of engineering baseline and P1-05 scope; exact tested dependency versions and licenses; actual city/dataset and asset manifest; Spark account/project/region/no-billing and field consent; rule feasibility for arbitrary-client commands; private media need and identity/RLS proof; retention, retry horizon, deletion, backup and independent recovery; final visual design/prototype; actual test results. No new public service created. Source research is documentary, not contractual guarantee or practical verification. If the user only needs a local demonstration, do not block fixture engineering on optional service setup; if a requested capability is not admitted, clearly mark limitation. Neither an Android emulator nor a prepared desktop snapshot substitutes for the actual portable phone acceptance. If no existing suitable device route is feasible under 0 VND, state the blocker rather than circumventing it.

**P1-05 deliverable recommendation:** one concise Build Handoff containing approved decisions and remaining blockers, candidate technical stack, actual environment inventory or explicitly blocked measurement task, prioritized neutral UI prototype scope, single authority schema and rules spike, local setup/seed/build/test commands once authorized, canonical acceptance manifest and evidence paths, vertical slice backlog with dependency and release gates. Do not re-author Phase 0 research. Keep P1-02 v0.2 social direction and UI options open; design exploration can proceed with fixtures but no final palette is imposed by engineering. Formal user research and commercialization are outside current purpose.

## 12. Official external source register

Reviewed public documentation on 2026-11-30; exact SDK releases, plan entitlements, compatibility and installed versions are deliberately not locked from web pages. Links identify official product/maintainer documentation unless labeled MDN (web platform reference) or package registry. The claims in this report are paraphrased; no external image or dataset ingested. Consult again before installing/admitting services.

| Ref | Official or maintainer source | Evidence used |
| --- | --- | --- |
| T01 | [Flutter web FAQ](https://docs.flutter.dev/platform-integration/web/faq) | Interactive app suitability, browser targets, platform differences. |
| T02 | [Flutter adaptive/responsive design](https://docs.flutter.dev/ui/adaptive-responsive) | Adapt UI to size/input device. |
| T03 | [Flutter web accessibility](https://docs.flutter.dev/ui/accessibility/web-accessibility) | Semantics and web accessibility behavior, version caveats. |
| T04 | [React — Build a React app from scratch](https://react.dev/learn/build-a-react-app-from-scratch) | Vite/tooling and SPA trade-offs. |
| T05 | [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports) | Browser-only/static deployment, server features excluded. |
| T06 | [Riverpod providers](https://riverpod.dev/docs/concepts2/providers) | Providers and lifecycle/override/state concepts. |
| T07 | [flutter_riverpod license](https://pub.dev/packages/flutter_riverpod/license) | Package MIT licensing and platform metadata. |
| T08 | [provider package documentation](https://pub.dev/packages/provider) | Simpler inherited-widget-based alternative. |
| T09 | [Bloc architecture](https://bloclibrary.dev/architecture/) | Alternative presentation/business/data structure. |
| T10 | [Flutter app architecture guide](https://docs.flutter.dev/app-architecture/guide) | MVVM, repository/service, optional domain layer. |
| T11 | [go_router package](https://pub.dev/packages/go_router) | URL-based routes, shell and redirection. |
| T12 | [Firebase setup in Flutter](https://firebase.google.com/docs/flutter/setup) | FlutterFire plugins, supported platforms, demo project, CLI configuration. |
| T13 | [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) | Spark no payment to start; Blaze and product distinctions. |
| T14 | [Firestore usage and limits](https://firebase.google.com/docs/firestore/quotas) | One free database, quota and hard limits, billing-only features. |
| T15 | [Firestore billing](https://firebase.google.com/docs/firestore/pricing) | Document/index/rule-dependent reads, storage and network accounting. |
| T16 | [Firestore locations](https://firebase.google.com/docs/firestore/locations) | Published region options, not measured latency. |
| T17 | [Supabase pricing](https://supabase.com/pricing) | Free database/storage/egress and inactivity restrictions. |
| T18 | [Supabase Postgres Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) | RLS/grants and testing obligations. |
| T19 | [Firestore secure queries](https://firebase.google.com/docs/firestore/security/rules-query) | Query constraints, rules not filters. |
| T20 | [Firestore field access controls](https://firebase.google.com/docs/firestore/security/rules-fields) | Whole-document reads, list/map type-checking limits, Admin bypass. |
| T21 | [Firestore rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions) | Current/new state, getAfter and access-call constraints. |
| T22 | [Firestore transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions) | Transaction callback retry, offline failure, batch caveat. |
| T23 | [SQLite transactions](https://www.sqlite.org/transactional.html) | Atomic transactional behavior. |
| T24 | [Drift native platforms](https://drift.simonbinder.eu/platforms/vm/) | Native SQLite adapter. |
| T25 | [Drift web](https://drift.simonbinder.eu/platforms/web/) | WASM, worker, OPFS/IndexedDB, headers and browser support. |
| T26 | [Firestore offline data](https://firebase.google.com/docs/firestore/manage-data/enable-offline) | Persistence defaults, cache, last-write-wins, offline limitations. |
| T27 | [Flutter Android setup](https://docs.flutter.dev/platform-integration/android/setup) | Windows Android tooling, emulator/device. |
| T28 | [Flutter supported development platforms](https://docs.flutter.dev/platform-integration) | iOS macOS only; web/Android targets. |
| T29 | [Flutter iOS setup](https://docs.flutter.dev/platform-integration/ios/setup) | Xcode and device setup. |
| T30 | [Apple Developer membership comparison](https://developer.apple.com/support/compare-memberships/) | Free Personal Team and 7-day profile expiry. |
| T31 | [Flutter web FAQ — service worker configuration](https://docs.flutter.dev/platform-integration/web/faq) | No default managed caching worker; explicit offline shell. |
| T32 | [MDN Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) | Secure context and service worker scope. |
| T33 | [MDN browser storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) | Origin storage, best-effort and eviction. |
| T34 | [Firebase Cloud Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) | Blaze required for buckets. |
| T35 | [Supabase storage bucket fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals) | Private RLS, public URL and signed URL access. |
| T36 | [Supabase Firebase third-party Auth](https://supabase.com/docs/guides/auth/third-party/firebase-auth) | Project integration, role claim, token identity. |
| T37 | [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims) | Privileged claim assignment, token access. |
| T38 | [Python venv](https://docs.python.org/3/library/venv.html) | Isolated Python environment. |
| T39 | [DuckDB Python API](https://duckdb.org/docs/stable/clients/python/overview) | In-process SQL, local persistent or memory DB. |
| T40 | [Firebase Emulator Suite installation](https://firebase.google.com/docs/emulator-suite/install_and_configure) | CLI, Node/Java prerequisites. |
| T41 | [Connect Firestore Emulator](https://firebase.google.com/docs/emulator-suite/connect_firestore) | Demo project, host mapping, Java 21 notice, production differences. |
| T42 | [Firestore delete data](https://firebase.google.com/docs/firestore/manage-data/delete-data) | Explicit nested cleanup and read/delete accounting. |
| T43 | [Flutter testing overview](https://docs.flutter.dev/testing/overview) | Unit, widget and integration strategy. |
| T44 | [Firebase Rules unit tests](https://firebase.google.com/docs/rules/unit-tests) | Test SDK and security-rule behavior. |

## Appendix A. Internal source manifest and QA

The following file identities and SHA-256 digests are a read-only snapshot of the preceding artifacts in the current workspace. Direct review was targeted to the sections in §1, including the full P1-01/P1-02 v0.2 decision content and the relevant P1-03 contract sections. Other historical artifacts remain traceable through the earlier documents; this is not a new exhaustive Phase 0 audit. No predecessor was intentionally modified. File digests identify bytes, not semantic approval. All engineering results NOT_RUN.

| Artifact | SHA-256 |
| --- | --- |
| [TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md) | `f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8` |
| [TRIP-D01_Product_Charter_v0.1.md](TRIP-D01_Product_Charter_v0.1.md) | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| [TRIP-D02_Market_Competitor_Research_v0.1.md](TRIP-D02_Market_Competitor_Research_v0.1.md) | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| [TRIP-D03_Target_Users_and_Personas_v0.1.md](TRIP-D03_Target_Users_and_Personas_v0.1.md) | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| [TRIP-D04_User_Problems_and_JTBD_v0.1.md](TRIP-D04_User_Problems_and_JTBD_v0.1.md) | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| [TRIP-D05_Travel_Journey_Mapping_v0.1.md](TRIP-D05_Travel_Journey_Mapping_v0.1.md) | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| [TRIP-D06_Living_Guide_Product_Model_v0.1.md](TRIP-D06_Living_Guide_Product_Model_v0.1.md) | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| [TRIP-D07_Feature_Architecture_v0.1.md](TRIP-D07_Feature_Architecture_v0.1.md) | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |
| [TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md](TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md) | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` |
| [TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md](TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md) | `52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284` |
| [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md) | `72c53dc9340b5c33b6e3b229d9761297244fd93e301335d23f98620ce1023cd6` |
| [TRIP-D11_Risk_Assessment_v0.1.md](TRIP-D11_Risk_Assessment_v0.1.md) | `848fbd16e361315d58404891f51ecdbf7ff873cb6f362f10acff3693ba9f158c` |
| [TRIP-D12_Phase_0_Review_and_Approval_v0.1.md](TRIP-D12_Phase_0_Review_and_Approval_v0.1.md) | `5f4e9f525224b800c69f5793c6f19e361b628394ba81f72dbf7c744fa8bcaff7` |
| [TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md) | `e2dd866e893a487c0c6e96cd1af39307f74626d8b166e32ba303e7b5f10f0df2` |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md) | `845ad896cc81164835679d1ddc24adb3a72f3200526ff0e66b1d45c79fd18115` |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md) | `8eef18bf71315f277ba9c03dd12f32c0ee4bcebe472620ebbab117b3f989a97a` |
| [TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md](TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md) | `efc56089b765cfdd6a6506e5a32b174aa0c24fab61de722ad5c2dc2f2b1e8124` |
| [phucs-ecosystem-foundation-v0.1.md](phucs-ecosystem-foundation-v0.1.md) | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |

**Exit:** Engineering recommendation drafted; UI direction remains open; local/cloud/device feasibility not established. No implementation, account setup, deployment, data ingestion, runtime verification or owner approval performed. P1-05 is next.
