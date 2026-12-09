# TripMate | Build Handoff & Implementation Readiness

**ID:** TRIP-P1-05 · **Version:** v0.1 · **Date:** 30 November 2026  
**Status:** Proposed consolidated build baseline; owner scope/engineering acceptance pending; no executable implementation evidence.  
**Working baseline:** B1-SOCIAL-PORTABLE v0.1 (candidate). **Audience:** owner and implementation agent. **Distribution:** private.

## Executive summary

Build one private social travel application, not a planner with a decorative social tab. The minimum product loop is discover useful travel content, save it, create or adapt an independent private trip, use a prepared plan on the phone, and deliberately publish a sanitized experience that another admitted profile can reuse. The separate Living Guide copy/edit/controlled-share path remains Foundation G5. All four primary destinations (Today, Explore, Trips, Community) must be present, with meaningful cross-navigation rather than four unrelated applications. Flutter mobile and a web experience are owner directions; a shared Flutter Web codebase, Riverpod, go_router, feature-first MVVM, Firebase emulator, Drift and a small Python/DuckDB pipeline are the recommended first engineering choices, subject to technical checks. Spark metadata sync is valuable and explicitly under consideration, but not admitted by this document. No paid backend, storage, hosting or API is necessary for the local fixture path.

Phase 1 documentation is ready for an owner decision, not a verified product. Recommend **CONDITIONAL GO for a bounded UI/engineering preparation pass**, then fixture construction only after the entry conditions in §4. **HOLD** actual personal data, cloud account activation, native iOS claims, and private MVP release until their distinct gates pass. Use this document as the single execution queue, with predecessor contracts linked instead of recreated. Do not equate synthetic demos, document checks, or design approval with working software. Preserve 128 inherited scenario parents in a canonical acceptance index; all are NOT_RUN. The index includes optional-positive cases and safe-absence variants, not 128 independent product claims.

## 1. Authority and effective product scope

Apply P1-01 OD-01–07 and the owner's subsequent social direction first, then P1-02 v0.2 for product/UX, P1-03 for compatible domain and P1-04 for engineering candidates. Retain v0.1 PRD compatible flows and UATs. ADD01 remains the controlling cost/private-purpose overlay; D06, D07, D08, D09, D10, D11 and D12 supply integrity, rights, dependency, operational and gate contracts. Earlier research is input to product judgment, not an empirical validation obligation. Foundation is unchanged on disk. OD-01 satisfies the priority-review alternative in TRIP-002 (TripMate before OpsLens); TRIP-001 product contract acceptance and engineering entry are still necessary. G5 remains unearned. No approval of every ADR or cloud account is inferred from the owner's request to prepare this handoff.

| Boundary | Effective baseline | Authority |
| --- | --- | --- |
| Product | Social Travel Platform & Portable Travel Companion; four named destinations | OWNER, PRD v0.2 §1 |
| Purpose | Personal, noncommercial, private; no public hosting or app store launch | OWNER, ADD01 / OD-07 |
| Budget | VND 0 incremental spend using legitimate existing hardware and free eligible resources; time, electricity and existing Internet not new purchased services | OWNER, D09 |
| Research | Multi-source desk insights and owner evaluation; no mandatory interviews or statistical claims | OWNER, OD-02/03 |
| Platforms | Flutter mobile and web, local development first; web implementation candidate Flutter Web | OWNER for surfaces; PROPOSED for shared web |
| Portability | Owner-prepared itinerary readable without laptop or network, on actual supported phone | PROPOSED mandatory acceptance implementing OD-06 |
| Cloud | Firebase Auth/Firestore Spark private metadata sync candidate, only explicit consent and actual entitlement | CONDITIONAL; not a provisioned account |
| Data | One city, 20–50 places, 1–2 original/eligible guides, 3 fictional profiles, 8–12 fictional posts, a few independent trips | PROPOSED fixture targets; not acquired data |
| UI | Prior green/cream Dayline rejected. Palette, typography, logo, interaction styling and exact navigation placement OPEN | OWNER rejection; design proposals below |

**Core journeys:** SF-01–08 in [PRD v0.2](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md#6-critical-cross-feature-flows). Explore is destination/place-led; Community is people/post-led. Both resolve the same canonical Place/Guide/Post identities. Today is a derived personal view, Trips is the private planning workspace. Saved is private, not a social signal. Save, Add, Use itinerary, direct Share and Publish are distinct commands. No trip is public by virtue of publication, follow, bookmark, URL or guessed identifier. A published itinerary is a separate redacted immutable template, not a permission grant to an owner trip. Exact-version guide copy still works independently of social content. No social engagement is required to make planning useful.

### 1.1 Scope reconciliation

The 32 inherited FE contracts remain stable IDs; see the complete dependency register in Appendix A. Proposed inherited scope is 25 Must (including FE-29), 2 Should (FE-25/32), 5 Deferred (FE-17/20/28/30/31). FE-25 means explicit external navigation handoff at most; no embedded/routing service required. FE-32 means a small matched workflow comparison if useful, not a new research program. FE-30 general private trip reuse/guide authoring and FE-31 static export remain deferred; the narrowly scoped SOC-06 sanitized social template and operator backup are not those features. FE-29 owner offline read is required, not automatic sync or offline write. FE-17 external opening-hour/routing checks stay unsupported; local CH-01/02, structural CH-06 and status invalidation are required. Unknown evidence is not a zero duration, closure, or feasibility guarantee. The single named trip timezone/undated draft proposal remains; unsupported cross-zone and ambiguous input must be rejected or explicitly clarified.

| Social contract | Proposed scope | Delivery owner (backlog ID) | Minimum behavior |
| --- | --- | --- | --- |
| SOC-01 | Must | B04 | Closed member feed and eligible fictional profiles, bounded chronological pages |
| SOC-02 | Must | B09 | Post detail and composer; preview, explicit publish, edit/remove; local eligible images optional |
| SOC-03 | Must | B04/B05 | Eligible typed Place/GuideVersion attachment; exact preview |
| SOC-04 | Must | B04 | Typed private bookmarks, save/unsave, unavailable target |
| SOC-05 | Must | B05/B06 | Post/place to private trip, day or unscheduled; intentional duplicate visits |
| SOC-06 | Must | B09 | Separate sanitized reusable template and independent copy, no private origin |
| SOC-07 | Must | B03/B09 | Member/author/current-parent authorization, safe removal, no indirect private leakage from first access |
| SOC-08 | Should | B15 | Own idempotent reaction, no untrusted counter or access grant |
| SOC-09 | Should | B15 | Follow/unfollow known profiles, optional following filter, no extra access |
| SOC-10 | Should | B15 | Bounded flat comments, own deletion and suppression; report/hide if others admitted |

No Could bucket is needed. There are 7 social Must and 3 Should **in a different namespace** from the 32 FE; do not describe this as 32 new screens, or treat a sum as an effort estimate. No public signup/feed, messaging, stories/reels, live location, booking, expenses, settlement, marketplace, creator payouts, recommendation/AI, worldwide map, real-time collaborative editing, or authoritative offline writes. Remote real-image upload is conditional, not a blocker for text-first/bundled-image Community. No paid fallback. Do not extend access to actual outside members without a later explicit audience, privacy and moderation decision. A seeded account cannot be described as a real user. If scope is cut, first drop Should features, imagery extras and geography breadth; do not remove the social loop, portable read, exact-copy, authorization, recovery or cost invariants without owner review and a recorded new baseline.

## 2. Engineering baseline and operating modes

| Component | First choice (not installed/locked) | Acceptance or fallback |
| --- | --- | --- |
| Client | Flutter stable, bundled Dart; single app with adaptive Android/mobile and desktop web layouts | SP-01/02; pin actual version; React + Vite only after documented web failure; native iOS conditional |
| Navigation / state | go_router + flutter_riverpod stable providers, feature-first MVVM and repositories | Unit/widget tests, restored context, DI override; no second state framework or mandatory codegen |
| Authority | Firebase Auth + Firestore Emulator, synthetic demo project; explicit environment selection | SP-03; trusted local fixture fallback if direct-client enforcement fails; do not claim cloud equivalence |
| Cloud candidate | Non-SMS Firebase Auth + single default Standard Firestore Spark database, enabled member list | SP-03/07; rule/index/size/negative tests, no billing; relational Supabase replacement only if necessary, never dual authoritative writers |
| Offline | Drift/SQLite on native; browser Drift WASM/OPFS or IndexedDB only after compatibility proof | SP-04; separate complete read-only owner package, no second writable Trip database |
| Media | Eligible bundled assets and app-private draft files, text fallback | SP-08 only if needed; conditional private Supabase Storage Free; no Firebase Storage or blobs in Firestore |
| Data engineering | Python venv + DuckDB SQL + JSON/CSV/hash tools | SP-05; deterministic bounded batch release; not runtime service |
| Maps | Readable place/address first, optional explicit external URL | No paid key, no invented route, no automatic live location; local MapLibre only later if justified |
| Tests / tools | Flutter unit/widget/integration, Firebase rules unit tests, Python pytest or unittest; Git, Windows native SDKs | No paid CI, WSL/Docker requirement, or production cloud service setup |

Source: [P1-04 §§3–10](TRIP-P1-04_Engineering_and_Technology_Selection_v0.1.md). Its official sources and review date are retained there; no new provider terms verification is claimed by P1-05. Version pins are an actual setup output, not guessed latest releases. Avoid FastAPI/Redis/PostgreSQL server/Functions as default dependencies. Use one explicit authority per mode; if direct Firestore cannot enforce a critical command under arbitrary-client requests, stop that cloud write and review a single-authority replacement instead of trusting Flutter validation. Local fixture authority does not prove remote authorization.

```mermaid
flowchart TD
  UI[Flutter adaptive shell] --> VM[Feature view models]
  VM --> R[Shared repositories and domain commands]
  R --> M{Explicit environment}
  M --> L[Local fixture authority: emulator]
  M --> C[Private sync: admitted Spark only]
  R --> O[Validated owner offline package: read only]
  P[Python / DuckDB batch pipeline] --> K[Versioned eligible catalog]
  K --> L
  K -. approved operator publication .-> C
  A[Eligible bundled assets] --> UI
```

| Mode | Authoritative actions | Offline / failure behavior |
| --- | --- | --- |
| LOCAL_FIXTURE | One local synthetic authority, two sessions can exercise concurrency | Core works with external Internet denied after setup, local server still needed for authoritative commands |
| OWNER_PREPARED | No authoritative mutation; local read/remove only | Complete verified package survives process death; never requires laptop; labels age/revision and unsupported features |
| OFFLINE_UNPREPARED | No mutation or fabricated plan | Explain unavailable and preparation requirement |
| PRIVATE_SYNC | Admitted online transactions in one cloud authority | No queued authoritative writes; last valid prepared owner read if eligible; no auto-upgrade |

### 2.1 Non-negotiable implementation seams

- Follow [P1-03 §§3–8](TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md): bounded tripMeta/tripPlans/tripPrivate, separate current grant, posts/current version/templates/drafts, private bookmarks and actor operation receipts. Firestore reads entire documents; no owner-only fields in viewer-readable docs. Parent/current audience checks apply to nested versions, queries, index pointers, status and media. Today derives from confirmed trip/snapshot; do not persist a parallel Today record. No real social audience beyond enabled private membership. Local identity and authorization are required for fixture acceptance; UI hiding is not an authority check.
- Atomic exact-version copy and revision check, actor-scoped operation ID + payload fingerprint, outcome reconciliation and safe retry horizon; same key changed intent rejects, explicit new key for deliberate distinct copy. Commit plan, meta, relevant private extension and receipt coherently. Check current rights and revision at commit; guide/post source update cannot overwrite personal plan. Do not label pending/offline local state saved. No offline authoritative transactions/last-write-wins merge. Receipt read reauthorizes result and cannot resurrect after deletion.
- Prepared owner package: account/device/environment/trip, schema, confirmed revision, timezone, eligible fields/source/rights, day/item/reference counts and digest. Stage, validate, recheck current revision/access/policy, atomically promote. Keep prior valid package on disk-full/interrupt. Cold start requires approved local session and validated package; no claim of fresh server auth. No persistent Viewer package; clear account state on logout/switch. Reauthorize before current online view or refreshing snapshot, suppress forbidden data. Device loss, offline copies and screenshots cannot be universally recalled.
- Sanitize Trip-to-Post into independently versioned relative days/places/template with allowed fields only; no private origin ID, booking, lodging, companions, notes, exact upcoming dates/locations or grants by default. Explicit preview/confirm. Parent withdrawal/removal blocks old version and saved references; lawful previous independent Trip survives except affected restricted fields. Edit/remove post and profile authorization from day one. Optional media needs its own enforceable audience; a URL is not authorization. Omit controls if not admitted.
- One bounded importer: raw eligible input + source/version/terms/attribution, normalize, deterministic keys, quarantine unknown rights and invalid data, reviewed aliases, reconcile counts at input-row grain, publish versioned catalog only if valid. Separate run timestamp from content hash. Same inputs/config rerun same normalized digest; prior eligible catalog and personal edits survive failure. P1-03 PDQ-01–07 apply; keep raw/private/restricted data out of git/cloud. No use of unlicensed media or cracked tools. Source notes are compact, not a paperwork project.

### 2.2 Proposed repository skeleton (create only at authorized engineering entry)

```text
tripmate/
  README.md                    # local setup, supported modes and limitations
  .gitignore                   # secrets, raw/private data, local state, backups
  app/
    lib/app/                   # bootstrap, explicit environment, routes, shell
    lib/core/domain/           # value objects, time, rules, commands, projections
    lib/core/data/             # repositories, emulator adapter, offline package
    lib/core/ui/               # tokens/components, final visuals OPEN
    lib/features/{today,explore,trips,community,account}/
    assets/catalog/            # eligible compiled release + manifest
    assets/media/              # original/eligible small fixture assets only
    test/ integration_test/
    pubspec.yaml pubspec.lock
  firebase/                    # demo-only config, rules, indexes, rules tests
  data_pipeline/               # venv lock, SQL, importer, deterministic tests
  data/                        # ignored raw/staged/private; committed synthetic fixtures separately
  scripts/                     # Windows PowerShell local setup/seed/run/verify/backup
  docs/
    baseline/                  # all predecessor docs as siblings, including P1-05
    decisions/                 # short ADR/owner delta records only
    design/                    # chosen design and compact prototype comparison
    evidence/                  # sanitized test/measurement receipts; private by default
```

No repository has been created by P1-05. At implementation choose actual scripts and lockfiles after resolving dependencies; `docs/evidence/` holds sanitized receipts, not raw personal dumps. Keep project-specific keys/data separate from OpsLens and other ecosystem projects. No shared runtime before a real second consumer.

## 3. UI/UX workstream — design before polish, not before every experiment

The owner rejected the previous green/cream and layout; do not reuse it as a default. PRD v0.2 §§3,5–7 are the UX authority. Design artifacts are a parallel workstream inside the build, not another twelve-document phase. The functional shell can be tested with neutral tokens while the visual candidates are evaluated. High-fidelity screens and design tokens are not delivered by this handoff.

| Step | Practical deliverable | Exit evidence |
| --- | --- | --- |
| UX-D1 | Inspect actual reference patterns for social feed, place-first discovery, trip editor, saved content and portable day view. Compare Modern Editorial, Urban Digital, Contemporary Travel. | Compact reference board with source URL, observed pattern, reason to adopt/avoid; no copied branding. |
| UX-D2 | Three visual directions on the same four mobile screens and one wide planning screen per direction. Original/eligible photos or marked placeholders; same content and actions. | Comparable 15 frames; assess visual identity, editorial imagery, type, contrast, density, hierarchy and clarity. Owner picks one or requests targeted revision. |
| UX-D3 | Neutral interactive flow prototype and responsive layouts (mobile native/touch; desktop keyboard/mouse). | Walk SF-01–05/07; preserved back/scroll/day context, explicit Save/Add/Use/Publish, empty/error/loading/denied/stale states; SP-02. |
| UX-D4 | One compact design system for selected direction: semantic color tokens, typography, spacing, radii, navigation, buttons, form controls, feed/article, timeline, attachment, status/recovery and motion. | Owner-reviewed light/dark treatment, accessible contrast, readable focus/state labels, reduced-motion alternative; no unsupported decorative controls. |
| UX-D5 | Apply tokens to working slices; refine with actual interaction and performance. | Screenshot/device evidence of actual app; no mock screens counted as implemented functions. |

Minimum prototype comparison: Today (active/no trip, visible next planned commitment without claiming actual location), Explore (destinations/typed results, real editorial hierarchy), Trips (day selector, timeline, inspector on desktop, add/reorder with keyboard alternative), Community (feed with structured attachment and visible actionable Save/Add/Use). One trip planning screen on wide web per candidate; responsive behavior also test phone-width web. Design for viewport sizes confirmed by SP-01; candidate widths 360–430 logical px mobile, 768 tablet, 1024+ desktop, with large text and keyboard/focus tests. Use consistent sample content rather than attractive but incompatible screens. Mobile bottom bar and desktop side/top navigation remain candidates. Profile/avatar and Saved entry points need not be fifth tabs. Respect back gesture/browser back; no loss of unsent edits without clear choice. Keep photo loading/failure and image-less layouts deliberate. No feed engagement tricks, animation dependency for core actions, or style approval inferred from an icon/palette suggestion.

Screen families (implementation groupings, not 16 separate pages):

| UX ID group (PRD v0.2 §5) | Build increment | What is exercised |
| --- | --- | --- |
| UX-01/11 | B03/B10/B12 | Private identity, mode, access, sign-out, lifecycle, settings/credits |
| UX-02/10 | B07/B08 | Today states, prepared snapshot, sync/recovery, status and remove |
| UX-03/04/05 | B04/B05 | Typed search, no match, version preview, blank/derived create |
| UX-06/07/08/09 | B05/B06 | Owned/shared list, day editor, detail, plan check and save/cancel |
| UX-12/13/14/16 | B04/B09 | Community feed/post/profile, shared content and typed Saved |
| UX-15 | B09 | Draft, attachment select, audience preview, explicit publish and remove |

## 4. Entry gates and current readiness

Owner is the decision authority and primary evaluator; the implementation agent records evidence. These gates are staged, not a demand to finish implementation tests before starting code. No actual setup, cloud access, hardware inventory or approval has been executed here.

| Gate | When and required evidence | Current status | If not satisfied |
| --- | --- | --- | --- |
| EG-01 | Before persistent product build: owner accepts this scope, unresolved supported modes, ADR candidates for spikes, and TRIP-001 contract; OD-01 priority recorded | OPEN; priority branch recorded | Disposable design review may proceed; no TRIP-002 acceptance or scope freeze |
| EG-02 | Before environment setup/build: actual Windows host, phone platform/OS, Mac/Android access, disk/RAM reserve, existing legitimate tools; SP-01; RB-02/07 | NOT_RUN | Reduce footprint, use physical device if feasible, no purchase; HOLD unsupported target |
| EG-03 | Before fixture feature writes: pinned tools, explicit LOCAL_FIXTURE environment, demo project, no unapproved network, seed/authority tests, default deny; RB-03/07 | NOT_RUN | Only neutral UI/fake read prototype clearly labeled; no protected writes or cloud |
| EG-04 | Before any real dataset or personal data: actual source field rights, DQ, approved session/retention/deletion/retry and restore policy, protected device, independent recovery risk; RB-04–06 | OPEN/NOT_RUN | Synthetic fixture only; no actual-data upload |
| EG-05 | Before portable claim: SP-04 actual owner phone disconnected cold start and account isolation; if actual phone is iPhone, prove native or PWA path without paid signing/host | NOT_RUN | HOLD portable acceptance, desktop/emulator only as labeled |
| EG-06 | Before any real Spark project/sync: explicit account/field/mode approval, no billing/payment, SP-03 hostile rules feasibility; after approved synthetic smoke SP-07, no real data until EG-04 | OPEN/NOT_RUN | Keep emulator/local; reassess explicit transfer or single-authority replacement; no secret creation or paid Functions |
| EG-07 | Before private cloud images: need established, legitimate no-card free account/terms, Firebase identity bridging and independent RLS authorization, cleanup and budget; SP-08 | OPEN/NOT_RUN | Bundled/local only; text fallback; no public bucket or service-role key on client |
| EG-08 | Before private MVP release: all applicable core acceptance/negative variants, D11 RB-08–11, measured rebuild and recovery, portable proof, owner evaluation and G5 | NOT_RUN | HOLD, do not relabel incomplete demo as MVP |

**Engineering-entry recommendation:** conditional approval to start B01 and design with synthetic fixtures, followed by B02/B03 only after EG-01/02; the cloud gate is not an engineering-entry prerequisite. Phase 1 formal acceptance is pending until the owner records the baseline and unsupported modes. If the owner explicitly wants synced metadata as part of their personal release, EG-06 must pass or a no-cost alternate transfer/single authority must be approved and proven; a local-only demo may not silently replace that goal. Portable proof remains mandatory for the stated product direction.

### 4.1 Windows setup checklist (future execution, no commands run)

1. Inspect the actual host, not the authoring container: OS/architecture, CPU, RAM/idle usage, project volume capacity/free space, virtualization, backup medium. Identify existing Android/phone/iPhone OS, available Mac and connectivity; redact serials and account IDs. Use existing hardware. Record an H-profile and a stop threshold before downloads.
2. Verify or install official Git, Flutter stable/bundled Dart, editor, Chrome/Edge, Android SDK/platform tools. Record `git --version`, `flutter --version`, `flutter doctor -v`, `flutter devices`, `adb devices` (redacted); no invented versions. Accept only legitimate SDK terms. Native iOS needs Mac/Xcode and viable no-fee signing path; free personal signing expiry is a practical constraint. If only iPhone and no Mac, test secure-origin PWA/offline app-shell + storage with a private no-cost approach or HOLD. Flutter Web does not automatically supply offline service worker behavior. LAN HTTP on a phone is not equivalent to a secure PWA origin. Do not public-host or buy signing to fix it without owner change.
3. Create private local repo, commit baseline and `.gitignore` first; no secrets/raw data/credentials. Resolve compatible FlutterFire, Riverpod, go_router, Drift packages, record exact `pubspec.lock`, SDK version and license notes. Check platform build and storage compatibility. Add only packages required for first slice. Do not indiscriminately upgrade dependencies.
4. Create isolated Python venv and pin DuckDB/test dependencies; verify Python version and deterministic fixture command. Install/verify Node, JDK and Firebase CLI per current SDK requirements from P1-04 sources. Separate environment config; use a `demo-` project ID, emulator rules/tests and local-only endpoints. Verify `node --version`, `java -version`, `firebase --version` and emulator startup. No default production credentials, no service-account JSON in app. Local run scripts should fail closed on environment mismatch.
5. Implement scripts `setup`, `seed`, `run-local`, `verify`, `backup-fixture`, `restore-fixture` as needed; exact filenames/commands settled in B02. Typical checks: `flutter analyze`, `flutter test`, `flutter build web`, Android smoke install, emulator rules tests and pipeline tests. Record actual exit codes. Use loopback by default; Android emulator and real phone endpoint mappings differ. Prefer USB/ADB reverse or explicitly restricted private LAN for synthetic tests. No disabling firewall broadly, no production user data on emulator HTTP. Stable web origin for storage tests. Pin all relevant test/build/fixture versions.
6. After dependency setup, deny external Internet for fixture runtime (allow local emulator and required local assets only); inspect network audit including fonts, SDK endpoints, telemetry and media. Test cold restart and restore. Use GitHub Private only if desired and entitlement checked; no public repo or forced cloud CI. Account setup and optional cloud smoke belong to B13/B14, never setup default.

### 4.2 Resource and cost guardrails

Use P1-04 §9 and D09, D10 NFR-06/07. Candidate H1/H2/H3: approximately 8/16/32+ GB RAM and 5/15/30 GB project working disk ceilings (toolchains/caches measured separately). Keep at least max(10 GB, 15% of project volume) free after peak staging; aim total RAM below 80% sustained, no heavy paging. No concurrent Android emulator on H1 unless measured fit. One importer at a time. Warm local p95 read/save target under 1 s each, at least 30 representative operations of each kind; report failure rate, p50/p95, cold start, frame behavior, memory/disk, host/device/version and fixture digest. These are proposed targets, not measured results; if missed, investigate and reduce workload rather than hide results. No world-wide data or GPU training. Resource spike and UI design may be sequential to conserve RAM.

Firestore documented allowance and P1-04 example (not bill): 50,000 reads, 20,000 writes, 20,000 deletes/day, 1 GiB stored, 10 GiB/month outbound. Three device model with 3x planning multiplier 2,322 reads/720 writes daily is illustrative only. Internal soft ceilings 5,000 reads, 2,000 writes, 1,000 deletes/day, 100 MiB DB, 1 GiB/month outbound. Default feed page 12 headers; bound queries and retry, at most one justified active-trip watcher; no polling/prefetch storm. Confirm current terms/account before optional use, no billing link, no Blaze, paid Storage/Functions/managed backups/TTL, metered map or hidden fallback. Soft counters/alerts are not provider hard caps; use no-billing entitlement and stop on uncertainty. Simulate quota/pause locally, never exhaust real free quotas deliberately. Record before/after usage, plan, approved endpoint list and no new charges/obligations. Optional image experiment separate 100 MiB stored / 1 GB delivery internal soft budget from P1-03; verify actual quota categories and RLS before real media. Do not call missing provider or billing evidence a zero invoice.

## 5. Delivery queue and vertical slices

One active build track, one application, one canonical backlog. B01–B15 below are *proposed executable tickets*, not extra discovery deliverables. Use one private task log with status TODO / DOING / BLOCKED / DONE, dependencies, scope, actual effort and receipt references. No velocity or dates invented. Owner approves a bounded effort cap for each spike based on actual availability: initially propose at most one focused session per spike, extend only with documented decision; if cap exceeded stop, record failure evidence and select smaller supported path. Fixes to a failed critical control have priority over optional UI/features. B01 contains SP-01, B02/B03 set up, later tasks implement only minimum relevant contract. Keep branch/commit review small. Gates apply from first relevant use, not after the last slice.

| ID | Priority / stage | Task and concrete outcome | Depends on | Acceptance / evidence |
| --- | --- | --- | --- | --- |
| B01 | P0 E0 | Confirm owner baseline; inventory host/device/free tools; record supported modes, resource cap, SP-01 | None | EG-01/02; RB-01/02; owner record and actual inventory; no automatic iOS claim |
| B02 | P0 E0 | Initialize repo, pin tools/deps, scripts, emulator demo config, fixture environment and test runner | B01 | EG-03 setup portion; ZT-01/03/12/17; clean scaffold, no unapproved runtime egress |
| B03 | P0 E1 | Shared shell, four routes, auth/member boundary, command/receipt and revision guard skeleton; SP-02 neutral UI and SP-03 representative hostile command spike | B02 | FE-01–05/26/27; DC-01/11–13/18/26 (spike proof only); reject arbitrary-client bypass; UX-D1–3 |
| B04 | P0 E1 | Synthetic catalog/pipeline SP-05, seeded profiles/feed/detail, exact guide preview, place/fact/source, typed Saved | B03 | FE-06–09/15/18; SOC-01/03/04/07; DC-01/02/20/21; AS-01/02; no hidden create or broad queries |
| B05 | P0 E2 | Blank / exact guide or eligible seeded post template to independent Trip; authorized list/read and initial close/delete boundary | B04 | FE-10/11/23/24; DC-04/05/12; AS-03–06; separate copies and denied restricted version |
| B06 | P0 E2 | Day/item editor, Save/Add/move/order, timezone/anchor, local check/unknown, stale/cancel/retry, selective edits | B05 | FE-12–14/16; SOC-05; DC-03/06/11–13/17; AS-07–13/16–18/22; S2 create/edit bundle now coherent |
| B07 | P0 E2 | Derive Today and textual trip retrieval; upcoming/active/closed/undated/multiple states; editor/read parity | B06 | FE-24; UAT-06/11; SF-03/04; no guessed time or location |
| B08 | P0 E3 | Drift prepared owner package SP-04, complete stage/validate/atomic promotion, sign-out/reconnect, phone cold offline | B07 | FE-29; DC-14–16/22/27; AS-20/21; EG-05 actual device, no viewer persistent cache |
| B09 | P0 E4 | Post draft/detail/edit/remove, sanitized immutable itinerary template, preview/explicit publish, copy from eligible post; bounded feed refresh | B06, B04 | SOC-02/06/07; DC-07/08/10/18/22; SUAT-05–07; AS-24 social variant; deny old version/private origin |
| B10 | P0 E4 | Identity-bound direct view grant, current viewer projection, expiry/revoke/close; no invite/public link | B06 | FE-19/21/22; DC-09/18; AS-14/15/19/22/23; G5 execution with two distinct principals |
| B11 | P0 E4 | Real corpus admission: one eligible city/guide/place release, PDQ/rights/attribution and suppressed-field behavior; no personal records until B12 | B04, B01 | EG-04 rights/DQ portion; PDQ-01–07; DAT matrix; source manifest, rerun and resource evidence; if not cleared remain synthetic |
| B12 | P0 E4 | Finalize session/retention/dedupe/deletion and backup/restore SP-06; negative access, suppression, device/session protection; owner approves actual data | B08, B09, B10, B11 | EG-04 completion; DC-25; AX-10/11; DAT-12; ZT-13; RB-04–06; safe restore and risk disposition |
| B13 | P1 E5 | Conditional private Spark admission SP-07: actual entitlement, synthetic metadata two devices, revision/conflict/rules/index/usage evidence, then only approved fields | B03, B08, B09, B10, B12 | EG-06, DC-24/26/28; UAT-09; SUAT-09; no new billing; HOLD if rules fail |
| B14 | P2 E6 | Conditional image experiment SP-08 if cross-device images needed: private Storage RLS/identity, size, cleanup, text fallback | B09, B12, B13 | EG-07, DC-23/24; no remote images otherwise, no Firestore blobs |
| B15 | P0 E6 core review; P2 optional | UX-D4/5 and final end-to-end private demo, canonical rerun/benchmark/owner task. Only if capacity: FE-25/32 and SOC-08–10 subtask separately admitted and tested | B08, B09, B10, B11, B12; B13 if sync claimed; B14 only if remote media claimed | EG-08, DoD-01–10, applicable 128-parent manifest, G5, limitations and portfolio receipts; no synthetic traction claims |

Construction dependencies are acyclic; B05 may implement close boundary before the later grant feature but the grant-aware close behavior is not accepted until B10. B04 includes seed/publication and provenance to support FE prerequisites; B09 uses the seeded attachment copy contract from B05. For B11 use only eligible non-personal content; private user data admission waits B12. Select UX-D4 after UX-D2/D3 owner review, before investing in final component styling; B15 verifies and refines the chosen design. B03 is a spike and skeleton, not full pass of DC-26; actual production limits/index smoke is B13 only. The local baseline can reach B15 with B13/B14 disabled and explicit limitation, but not claim cross-device sync. Do not block required UI polish on optional extensions; mark each optional subtask separately. If a prerequisite design is invalid, change one adapter/contract with an ADR and rerun affected cases, not build two backends concurrently.

| Increment | User-visible vertical proof / exit | Release status |
| --- | --- | --- |
| E0 B01–02 | Local setup reproducible, candidate stack accepted for spikes, actual resource and phone path | Internal only |
| E1 B03–04 | Four-shell navigation, browse/preview, feed/profile/save and valid synthetic release | Internal fixture; no live data |
| E2 B05–07 | Discover/use → private independent trip → edit → review → Today; persistence/recovery | Internal checkpoint; creation alone is not a release; G5 partial |
| E3 B08 | Prepare and read complete trip on actual phone disconnected with laptop off | Portable proof only after EG-05; no sync claim |
| E4 B09–12 | Post → trip → sanitized post plus separate direct share/revoke; rights, privacy, backup/recovery | Candidate local private functional baseline; G5 assessed with actual evidence |
| E5 B13 | Optional admitted cloud web/mobile confirmed revision, stale edit rejection, quota failure fallback | Private only; explicit owner/account and data admission |
| E6 B14–15 | Selected design system, polished end-to-end flow and reproducible private demonstration; optional features with separate evidence | EG-08 and owner review, never public by default |

## 6. Canonical acceptance plan

Maintain one manifest keyed by original scenario ID; no renumbering historical contracts. Appendix B indexes all 72 parent cases from D10 Appendix B, 16 UAT (PRD v0.1), 12 SUAT (PRD v0.2), and 28 DC (P1-03). Source cells are pointers to the exact governing tables, not rewritten test scripts. Every row is NOT_RUN. A parent may map to multiple runnable test IDs/variants; merge duplicate executions only when the same evidence actually proves each requirement. AS and EC are one parent mapping, not two test denominators. Optional positive cases are not failures if explicitly deferred; prove safe absence and record the excluded variant separately. Do not turn optional absence into PASS for the omitted capability. Never remove a failed mandatory case retroactively. Distinguish source requirement coverage from test execution.

**Mode tags in Appendix B:** `CORE` means positive and negative fixture/private behavior required; `PORT` requires prepared owner actual-phone evidence; `MIXED` means mandatory core/absence variants plus optional positives only when admitted; `SYNC` requires actual private cross-device smoke if admitted, otherwise record unsupported with safe absence; `MEDIA` requires conditional storage proof, otherwise local fallback and safe absence; `DOC` is owner/documentary/operational evidence as well as any required checks. All modes also require applicable RB/ZG/DoD checks. Tests that used to be online-only in D10 must now include owner offline-positive branch (AS-20/ZT-14/DAT-15) and viewer-negative/unknown rights. AS-24 must still deny general public publication/reuse/export, but add SOC-06 separate sanitized publication and template copy. AS-14/15 retain direct grant and invite absence; AS-10/11/13 retain local checks and unsupported external ones. ZT-01 external Internet denial does not mean turning off emulator process for authoritative commands. No fake remote service or actual provider call is required for negative fixture cases. DC-26 has emulator feasibility and conditional cloud smoke subcases; UAT-10/DC-11 require local concurrency even without cloud. Preserve exact source outcomes where compatible.

Run record template (to be populated only after execution):

```text
scenario parent / concrete variant:
source requirements / mode / admitted features:
code commit, schema, fixture digest, device, OS, tool versions:
actor role (synthetic/redacted), clock/timezone, initial revision:
preconditions / action / expected observation:
actual observation / state diff / network or resource evidence:
status: PASS | FAIL | BLOCKED | NOT_RUN | UNSUPPORTED (variant only)
reason, evidence path, reviewer, retest reference:
```

Unit tests: pure copy/rights/time/fact/order/projection/receipt logic, fixed anchor, missing duration, adjacency and ambiguous dates, deterministic clock. Widget tests: all four routes, preserved tab context, action meaning, loading/error/empty/unavailable/stale, keyboard alternative, no false success. Emulator integration and Rules tests: owner/viewer/outsider/admitted member, direct requests with forged fields/roles/nested IDs/receipts, parent current-version checks, invalid broad query, concurrent revision, retry loss, deny mutation/disclosure and no partial state. Use independent actor sessions and inspect authoritative before/after, not just toast. Pipeline tests: bad coordinates, duplicate/ambiguous aliases, unknown rights, orphan refs, input/accepted/quarantine/dedupe counts, same normalized digest and last valid release. Actual device: process kill/restart, airplane mode/laptop off, complete day/item/eligible reference, corrupt package/low disk, account switch, removal, reconnect. Optional real cloud: actual no-billing entitlement and approved synthetic two-device round trip, index/rule budgets/limits and denied stale request, before/after usage. Backup/restore: isolated old snapshot with current suppression record, deny resurrection, check counts/digests, reauthorize before promotion; no overwrite sole live store. Resource tests: measured host and device, clean rebuild, network deny, quota simulation and failure observations. Use fake data only until EG-04.

### 6.1 Control coverage and Definition of Done

The acceptance index is not the whole control system. Keep INV-01–20 from D06 §12, LG-01–10 / OP-01–10 traces in D07 §8, BUD-01–10 and HW-01–08 from D09, NFR-01–12 / ZG-01–06 / DQ-01–07 and DoD from D10, RB-01–11 and RK-01–36 from D11, PDQ-01–07 from P1-03 and SP-01–08 from P1-04. Risk remains open until concrete evidence and residual-risk decision; do not assert numerical residual scores. Group evidence by controlling source rather than duplicate tests in each gate.

| DoD | Consolidated release condition (D10 §8.2 + portable/social delta) | Evidence and gate |
| --- | --- | --- |
| DoD-01 | Owner accepted B1 scope/authority, TripMate-first, local/private zero spend, support matrix and ADR changes | EG-01, RB-01; decision record; OPEN |
| DoD-02 | Four destinations and SF-01–05/07/08 run with real app and fixture; independent guide copy/edit/share and social publication/reuse separately proven; SF-06 only admitted engagements | B05–10, SUAT/DC; G5 not screenshots; NOT_RUN |
| DoD-03 | All applicable INV and mandatory AS/AX/SUAT/DC variants pass; no unresolved critical defect; no fake zero-denominator pass | Appendix B and D06/D11; NOT_RUN |
| DoD-04 | Actual eligible bounded corpus, field policy/attribution/withdrawal, PDQ and DQ, deterministic release and DAT checks | B11, EG-04, RB-04; BLOCKED pending eligibility |
| DoD-05 | Current owner/viewer/member/author boundaries, parent/child reads, denial, grant revocation, sanitized posts, session/deletion and no viewer persistent package; real data protected | B03/08–12, RB-03/05; NOT_RUN |
| DoD-06 | Actual no-cost configuration, mode-specific egress, H-profile reserve, measured performance and all applicable HW/BUD/ZG/ZT; if optional cloud actual plan/usage proof | EG-02/06/07, RB-07/09; NOT_RUN |
| DoD-07 | Pinned clean build/run, reproducible seed/import and isolated restore with current suppression, independent medium or documented residual device-loss risk | B02/11/12/15, RB-06/09; NOT_RUN |
| DoD-08 | Owner completes useful mobile/web task, UI chosen by owner, accessible focus/contrast/recovery, actual prepared phone cold start; explicit unavailable capabilities | EG-05, UX-D4/5, UAT/SUAT; NOT_RUN |
| DoD-09 | Canonical receipts, manifest, data dictionary, architecture, actual pipeline and tests, known limitations, private case study and retrospective | B15, RB-11; OPEN |
| DoD-10 | G5 judged on actual guide → independent trip → edit → authorized share, not social publish. Owner resolves real sync/remote limitations, private distribution and portable acceptance; no market/traction claim | EG-08 and owner review; OPEN |

**Stop immediately** on private data leakage or unauthorized mutation, silent overwrite or lost confirmed state, source-rights violation, billing requirement/charge uncertainty, secret exposure, restore resurrection or resource reserve breach. Disable affected write/feature, preserve eligible confirmed state and minimal redacted evidence, rotate exposed secrets if relevant, isolate backup/restore and retest. No feature release on HARD failures. Do not treat a successful unit test as provider authorization, actual user value or zero-cost account proof. All inherited D11 RB-01–11 remain stage gates; RB-10 is now portable/social plus separate G5. Local fixture proof, real-data admission, cloud admission and release are distinct.

### 6.2 Personal success and portfolio evidence

No adoption/revenue KPIs, interviews or user recruitment required. One honest owner case (a prepared travel story) on both supported surfaces: find a post/place/guide, save, copy, change fixed/optional items, see Today, prepare phone offline, create sanitized post, grant/revoke and retrieve. Compare planning effort with owner's existing Notes/Sheets/map workflow only if useful; record actual elapsed time, mistakes, steps, task outcome and subjective preference, label as personal evaluation. D10 25% improvement is exploratory target not release blocker or claimed demand. Do not claim real community engagement from fixtures. Portfolio case includes concise problem/insight, screenshot/video of actual app, data manifest + reproducible SQL/Python normalization/DQ evidence, permissions/atomicity tests, offline proof, resource and cost assumptions vs actual measurements, explicit exclusions. Keep artifacts private until separate owner approval; remove personal dates, locations, tokens and identifiers. No public hosting necessary.

## 7. Decisions and immediate handoff

| Decision | Proposed resolution / owner action | Evidence required |
| --- | --- | --- |
| H-01 | Adopt B1-SOCIAL-PORTABLE scope as candidate for build; preserve 25+2+5 inherited FE and 7+3 social grouping | Owner accepts or revises; TRIP-001 decision recorded; not every predecessor proposal automatically approved |
| H-02 | Accept Flutter Web first, Riverpod/go_router, MVVM/repository, emulator first, Drift; pin versions after checks | SP-01/02/03/04; if failed reconsider named component only |
| H-03 | Choose actual phone path; Android first if available, native iOS only with available Mac/signing, secure-origin PWA alternative otherwise | Actual device admission and EG-05; cannot claim iOS or portable readiness from emulator |
| H-04 | Decide Firebase metadata sync explicitly after local proof, no billing | SP-03/07; consent for exact fields/account/region; retain single authority |
| H-05 | Approve initial city and actual data/asset manifest; keep small and legitimate | SP-05 + PDQ/DAT; no real source acquisition here |
| H-06 | Decide session, retention, operation retry horizon and stale receipt policy, deletion/account removal, backup cadence/RPO/RTO and existing independent medium | B12/SP-06; do not allow old snapshot to restore revoked/deleted data; real-data blocker |
| H-07 | Select visual direction after comparable screens, not by engineering | UX-D1–4; owner review; UI OPEN |
| H-08 | Admit optional engagement, map/navigation, matched workflow variants, real-image storage only when useful | Explicit per-feature proof and effort cap; private scope remains |

**First executable work packet:** B01 inventory and baseline decision, UX-D1/D2 visual exploration in parallel only if it does not require engineering setup. Then B02 authorized local repository/toolchain and B03 small shared-shell spike; do not start B13/B14. Suggested owner response: approve or adjust candidate baseline, indicate actual phone/Mac path if known, allow local setup after inventory. Do not make unresolved real-data details block disposable synthetic prototype work. Phase 1 packages P1-01 through P1-05 are drafted; formal baseline approval and all runtime evidence pending. Implementation is HOLD until entry gate; no code, account, project, dataset or app created. This file is a handoff, not an assertion of release readiness.

## Appendix A. Inherited feature dependency register

Source: [D10 Appendix A.1](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md#appendix-a-complete-fe-catalog-dependency-closure-and-research-trace), derived from D07 §4. All source prerequisites are preserved. FE-29 alone is promoted from deferred to Must. The construction graph is acyclic; all Must prerequisites are Must; all Should prerequisites are Must or Should. Co-release conditions from D07 §4.2 still apply.

| FE | Exact source feature | Priority | Direct prerequisite IDs | Delivery |
| --- | --- | --- | --- | --- |
| FE-01 | Principal and session boundary | Must | None | B03 |
| FE-02 | Object authorization and projection | Must | FE-01 | B03 |
| FE-03 | Logical operation identity and outcome | Must | FE-01, FE-02 | B03 |
| FE-04 | Atomic mutations and revision guard | Must | FE-02, FE-03 | B03 |
| FE-05 | Rights and privacy policy coordination | Must | None | B03 |
| FE-06 | Curated content and version publication | Must | FE-02, FE-04, FE-05 | B04 |
| FE-07 | Availability, withdrawal and permitted derivatives | Must | FE-05, FE-06 | B04 |
| FE-08 | Bounded guide discovery and exit | Must | FE-06, FE-07 | B04 |
| FE-09 | Structured exact-version preview | Must | FE-07, FE-08 | B04 |
| FE-10 | Instantiate independent Trip | Must | FE-02, FE-03, FE-04, FE-05, FE-07, FE-09 | B05 |
| FE-11 | Current authorized Trip read and list | Must | FE-02, FE-10 | B05 |
| FE-12 | Manual ordered itinerary editing | Must | FE-04, FE-11 | B06 |
| FE-13 | Date/zone and anchor adaptation | Must | FE-12 | B06 |
| FE-14 | Edit recovery, cancellation and selective reapply | Must | FE-04, FE-12, FE-26 | B06 |
| FE-15 | Place reference and provenance-aware fact presentation | Must | FE-05, FE-07, FE-09 | B04 |
| FE-16 | Local deterministic timing checks | Must | FE-12, FE-13, FE-18 | B06 |
| FE-17 | Evidence-backed external practical checks | Deferred | FE-15, FE-18 | Deferred |
| FE-18 | Context re-evaluation and check invalidation | Must | FE-15 | B04 |
| FE-19 | Identity-bound direct view grant | Must | FE-02, FE-03, FE-04, FE-05, FE-11, FE-21 | B10 |
| FE-20 | Identity-bound invitation and acceptance | Deferred | FE-02, FE-03, FE-04, FE-05, FE-11, FE-21 | Deferred |
| FE-21 | Grant validity, expiry and revocation | Must | FE-02, FE-03, FE-04, FE-05, FE-11 | B10 |
| FE-22 | Authorized viewer projection and current shared view | Must | FE-02, FE-11, FE-21 | B10 |
| FE-23 | Trip closure and removal boundary | Must | FE-02, FE-03, FE-04, FE-05, FE-11 | B05/B10/B12 |
| FE-24 | Travel retrieval and text-first use | Must | FE-11, FE-26 | B07 |
| FE-25 | Map representation and navigation handoff | Should | FE-05, FE-07, FE-15, FE-24 | B15 optional |
| FE-26 | Visible persistence and network recovery | Must | FE-03, FE-04 | B03/B06 |
| FE-27 | Evidence and acceptance instrumentation | Must | None | B03/B15 |
| FE-28 | Archive, restore and reopen | Deferred | FE-23 | Deferred |
| FE-29 | Bounded offline read | Must | FE-05, FE-11, FE-24, FE-26 | B08 |
| FE-30 | Explicit private trip reuse | Deferred | FE-05, FE-10, FE-12, FE-23 | Deferred |
| FE-31 | Explicit permitted static export | Deferred | FE-05, FE-11, FE-24 | Deferred |
| FE-32 | Low-friction entry and matched workflow variants | Should | FE-08, FE-09, FE-10, FE-12, FE-27 | B15 optional |

## Appendix B. Canonical acceptance index (128 parents)

Each exact expected outcome remains in the referenced source table. The focus column identifies the handoff delta or key execution boundary, not a replacement for the source test. Line numbers are for the immutable supplied files in Appendix C; the file link is the source authority. `NOT_RUN` is not a result.

### AS (24) — [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| AS-01 | 408 | B04 | CORE | No match; exit without creation | NOT_RUN |
| AS-02 | 409 | B04 | CORE | Preview and exit; sandbox only | NOT_RUN |
| AS-03 | 410 | B05/B06 | CORE | Lost response, same key and distinct intent | NOT_RUN |
| AS-04 | 411 | B05 | CORE | Authorized fields only; fresh IDs | NOT_RUN |
| AS-05 | 412 | B05 | CORE | Pin exact version, independent copies | NOT_RUN |
| AS-06 | 413 | B04/B05/B11 | CORE | Withdrawal and rights race; preserve lawful edits | NOT_RUN |
| AS-07 | 414 | B06 | CORE | Fixed anchor and date shift | NOT_RUN |
| AS-08 | 415 | B06 | CORE | Order, removal, cross-trip rejection | NOT_RUN |
| AS-09 | 416 | B06 | MIXED | Undated/one zone; unsupported zone/ambiguous time denied | NOT_RUN |
| AS-10 | 417 | B06 | MIXED | Local overlap; external closure check absent | NOT_RUN |
| AS-11 | 418 | B06 | MIXED | Unknown duration/hours/route; scoped checks only | NOT_RUN |
| AS-12 | 419 | B06 | CORE | Stale/disagreeing facts and context invalidation | NOT_RUN |
| AS-13 | 420 | B06/B07 | MIXED | Unavailable provider; text fallback; no fabricated route | NOT_RUN |
| AS-14 | 421 | B10/B09 | MIXED | Viewer/outsider denial; no bearer invitation; social paths | NOT_RUN |
| AS-15 | 422 | B10 | MIXED | Direct grant expiry/wrong principal; invitation absent | NOT_RUN |
| AS-16 | 423 | B05/B06 | CORE | Fault before/during/after commit, reconcile | NOT_RUN |
| AS-17 | 424 | B06 | CORE | Two sessions stale revision; cloud variant B13 | NOT_RUN |
| AS-18 | 425 | B06 | CORE | Pre-send cancel vs submitted uncertain | NOT_RUN |
| AS-19 | 426 | B10/B08 | CORE | Revoke/expire; no persistent viewer package | NOT_RUN |
| AS-20 | 427 | B08 | PORT | Promote owner prepared-read positive; unprepared and viewer denial | NOT_RUN |
| AS-21 | 428 | B07/B08 | MIXED | Readable offline reference; external handoff only if admitted | NOT_RUN |
| AS-22 | 429 | B06/B10 | CORE | Selective change; current viewer projection | NOT_RUN |
| AS-23 | 430 | B10/B12 | MIXED | Close/delete and revoke; archive/reopen absent | NOT_RUN |
| AS-24 | 431 | B09 | MIXED | Deny general public reuse; require separate sanitized SOC-06 publish/copy | NOT_RUN |

### AX (12) — [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| AX-01 | 437 | B05/B12 | CORE | No retry resurrection after deletion | NOT_RUN |
| AX-02 | 438 | B05/B12 | CORE | Expired retry horizon rejects stale intent | NOT_RUN |
| AX-03 | 439 | B05/B11 | CORE | Restriction races with create | NOT_RUN |
| AX-04 | 440 | B06/B10 | CORE | Close vs stale edit | NOT_RUN |
| AX-05 | 441 | B10 | CORE | Exact expiry boundary | NOT_RUN |
| AX-06 | 442 | B10/B09 | CORE | Private fields in all projections denied | NOT_RUN |
| AX-07 | 443 | B06 | CORE | Adjacent intervals; zero vs unknown | NOT_RUN |
| AX-08 | 444 | B06 | CORE | Fact expiry without plan revision | NOT_RUN |
| AX-09 | 445 | B06/B11 | CORE | Correction does not overwrite user edit | NOT_RUN |
| AX-10 | 446 | B12 | CORE | Restore suppresses removed data including posts | NOT_RUN |
| AX-11 | 447 | B08/B03 | PORT | Sign-out/switch account; prepared state isolation | NOT_RUN |
| AX-12 | 448 | B04/B09/B11 | CORE | Restricted catalog/post version safe absence | NOT_RUN |

### DAT (18) — [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| DAT-01 | 454 | B04/B11 | CORE | Unknown field rights deny | NOT_RUN |
| DAT-02 | 455 | B05 | CORE | Allowed durable copy only | NOT_RUN |
| DAT-03 | 456 | B05/B11 | CORE | Rights race at commit | NOT_RUN |
| DAT-04 | 457 | B04/B11 | CORE | Ambiguous place aliases reviewed | NOT_RUN |
| DAT-05 | 458 | B06 | MIXED | Unknown holiday applicability; no closure claim | NOT_RUN |
| DAT-06 | 459 | B06 | CORE | Disagreement and estimate stay distinct | NOT_RUN |
| DAT-07 | 460 | B06 | CORE | Fact expiry invalidates check | NOT_RUN |
| DAT-08 | 461 | B07 | MIXED | No fabricated map/route; disabled provider | NOT_RUN |
| DAT-09 | 462 | B10/B09/B08 | CORE | Grant/publication/offline cannot enlarge field rights | NOT_RUN |
| DAT-10 | 463 | B08 | PORT | Viewer logout and next account denial | NOT_RUN |
| DAT-11 | 464 | B06/B11 | CORE | Withdrawal preserves unrelated edit | NOT_RUN |
| DAT-12 | 465 | B12 | CORE | Restore current suppression and rights | NOT_RUN |
| DAT-13 | 466 | B06 | MIXED | Estimate not hard route check | NOT_RUN |
| DAT-14 | 467 | B04/B11 | CORE | Extra photos/reviews denied persistence/logging | NOT_RUN |
| DAT-15 | 468 | B08 | MIXED | Owner offline positive only eligible fields; viewer/export denied | NOT_RUN |
| DAT-16 | 469 | B03/B13 | MIXED | Simulated quota stop; no paid fallback | NOT_RUN |
| DAT-17 | 470 | B11/B10/B08 | MIXED | Attribution in eligible projection/snapshot; export absent | NOT_RUN |
| DAT-18 | 471 | B03/B15 | CORE | Minimal diagnostics, no restricted payload | NOT_RUN |

### ZT (18) — [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| ZT-01 | 477 | B02/B15 | CORE | Local emulator allowed, external runtime denied; core loop | NOT_RUN |
| ZT-02 | 478 | B04/B11 | CORE | Reject unknown rights | NOT_RUN |
| ZT-03 | 479 | B02/B13 | CORE | Billing-dependent config fails closed | NOT_RUN |
| ZT-04 | 480 | B03/B13 | MIXED | Simulated cap/concurrent retry and service denial | NOT_RUN |
| ZT-05 | 481 | B07 | MIXED | Map absent; text remains | NOT_RUN |
| ZT-06 | 482 | B15 | MIXED | Optional explicit navigation minimal fields; safe absence | NOT_RUN |
| ZT-07 | 483 | B05/B06 | CORE | Source update keeps independent edits | NOT_RUN |
| ZT-08 | 484 | B06 | CORE | Local stale revision/lost response; cloud if admitted | NOT_RUN |
| ZT-09 | 485 | B10 | CORE | Viewer denial and revoke | NOT_RUN |
| ZT-10 | 486 | B02/B15 | CORE | Private/secrets scan, redact | NOT_RUN |
| ZT-11 | 487 | B04/B11 | CORE | RAM/disk stop preserves release | NOT_RUN |
| ZT-12 | 488 | B02/B15 | CORE | Pinned clean rebuild | NOT_RUN |
| ZT-13 | 489 | B12 | CORE | Isolated restore current deletion/restriction | NOT_RUN |
| ZT-14 | 490 | B08 | PORT | Laptop off: prepared phone positive; unprepared unavailable | NOT_RUN |
| ZT-15 | 491 | B13 | MIXED | Optional hosted pause; local prepared fallback; no paid upgrade | NOT_RUN |
| ZT-16 | 492 | B13/B14 | MIXED | Actual cost review only if admitted; disabled local evidence otherwise | NOT_RUN |
| ZT-17 | 493 | B02/B15 | CORE | Deny public deployment/repo | NOT_RUN |
| ZT-18 | 494 | B15 | DOC | Owner-only evaluation, no market claims | NOT_RUN |

### UAT (16) — [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| UAT-01 | 341 | B04/B05 | CORE | No match/preview/blank create | NOT_RUN |
| UAT-02 | 342 | B05 | CORE | Exact authorized independent copy | NOT_RUN |
| UAT-03 | 343 | B05/B11 | CORE | New source retains copies | NOT_RUN |
| UAT-04 | 344 | B06 | CORE | Anchor/order/cancel | NOT_RUN |
| UAT-05 | 345 | B06 | CORE | Known overlap and unknown coexist | NOT_RUN |
| UAT-06 | 346 | B07/B08 | PORT | Today matches confirmed plan | NOT_RUN |
| UAT-07 | 347 | B08 | PORT | Actual phone, cold start, laptop off and airplane mode | NOT_RUN |
| UAT-08 | 348 | B08 | PORT | Interrupted snapshot and account isolation | NOT_RUN |
| UAT-09 | 349 | B13 | SYNC | Confirmed web to phone and reverse; local mode not sync | NOT_RUN |
| UAT-10 | 350 | B06/B13 | CORE | Stale edit and unknown response; local required, cloud conditional | NOT_RUN |
| UAT-11 | 351 | B07/B15 | MIXED | Text fallback; optional navigation | NOT_RUN |
| UAT-12 | 352 | B10/B08 | CORE | Live grant current projection; viewer offline deny | NOT_RUN |
| UAT-13 | 353 | B03/B15 | CORE | Mobile/desktop accessibility and recovery | NOT_RUN |
| UAT-14 | 354 | B15 | PORT | Actual host/phone performance and memory | NOT_RUN |
| UAT-15 | 355 | B02/B13 | MIXED | No billing, local egress denied, optional quota simulation | NOT_RUN |
| UAT-16 | 356 | B12 | CORE | Close/delete and isolated restore | NOT_RUN |

### SUAT (12) — [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| SUAT-01 | 186 | B03/B04 | CORE | Four destinations and canonical IDs | NOT_RUN |
| SUAT-02 | 187 | B04 | CORE | Save/unsave separate from Trip | NOT_RUN |
| SUAT-03 | 188 | B06 | CORE | Add/cancel/intentional repeated visit | NOT_RUN |
| SUAT-04 | 189 | B05/B09 | CORE | Exact guide/attachment copy, rights recheck | NOT_RUN |
| SUAT-05 | 190 | B09 | CORE | Audience preview and single publish | NOT_RUN |
| SUAT-06 | 191 | B09/B10 | CORE | No indirect private leak | NOT_RUN |
| SUAT-07 | 192 | B09/B12 | CORE | Edit/remove and restore suppression | NOT_RUN |
| SUAT-08 | 193 | B08 | PORT | Complete owner phone offline | NOT_RUN |
| SUAT-09 | 194 | B06/B08/B13 | MIXED | Local stale conflict required; optional sync/quota branch | NOT_RUN |
| SUAT-10 | 195 | B15 | MIXED | Engagement only if admitted; safe absence | NOT_RUN |
| SUAT-11 | 196 | B03/B15 | CORE | Both layouts and owner visual review | NOT_RUN |
| SUAT-12 | 197 | B02/B15 | CORE | Local core, no billing/public/real fixtures | NOT_RUN |

### DC (28) — [TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md](TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md)

| Parent | Source line | Evidence task | Mode | Execution focus / delta | Status |
| --- | --- | --- | --- | --- | --- |
| DC-01 | 486 | B03/B04 | CORE | Four read models, same identities | NOT_RUN |
| DC-02 | 487 | B04 | CORE | Private typed bookmark dedupe | NOT_RUN |
| DC-03 | 488 | B06 | CORE | Intentional duplicate and cancel | NOT_RUN |
| DC-04 | 489 | B05/B09 | CORE | Independent exact template/guide copies | NOT_RUN |
| DC-05 | 490 | B05/B11 | CORE | Source change/rights recheck | NOT_RUN |
| DC-06 | 491 | B06 | CORE | Anchor/unknown/adjacent | NOT_RUN |
| DC-07 | 492 | B09 | CORE | Sanitized publish and receipt | NOT_RUN |
| DC-08 | 493 | B03/B09/B10 | CORE | Guessed paths, current parent/media denial | NOT_RUN |
| DC-09 | 494 | B10 | CORE | Grant expiry/revoke/close and viewer write deny | NOT_RUN |
| DC-10 | 495 | B09 | CORE | Post edit/remove; eligible prior copy | NOT_RUN |
| DC-11 | 496 | B06/B13 | CORE | Local concurrency, cloud if admitted | NOT_RUN |
| DC-12 | 497 | B05/B12 | CORE | Lost response, digest/horizon/replay | NOT_RUN |
| DC-13 | 498 | B06 | CORE | Persistence states and cancel | NOT_RUN |
| DC-14 | 499 | B08 | PORT | Actual phone cold offline | NOT_RUN |
| DC-15 | 500 | B08 | PORT | Interrupted/disk-full/corrupt package | NOT_RUN |
| DC-16 | 501 | B08/B03 | PORT | Sign-out/switch/Viewer/reconnect restrictions | NOT_RUN |
| DC-17 | 502 | B06/B11 | CORE | Fact context invalidation and independent revision | NOT_RUN |
| DC-18 | 503 | B03/B09/B10 | CORE | Arbitrary-client negative request/query | NOT_RUN |
| DC-19 | 504 | B15 | MIXED | Optional engagements or safe absence | NOT_RUN |
| DC-20 | 505 | B04/B11 | CORE | DQ/quarantine counts and bad publication denial | NOT_RUN |
| DC-21 | 506 | B04/B11 | CORE | Deterministic rerun/withdrawal | NOT_RUN |
| DC-22 | 507 | B04/B08 | CORE | Local image/text fallback | NOT_RUN |
| DC-23 | 508 | B14 | MEDIA | Private image wrong-user/cleanup, or no remote images | NOT_RUN |
| DC-24 | 509 | B02/B13 | MIXED | Quota simulation and network/no billing | NOT_RUN |
| DC-25 | 510 | B12 | CORE | Suppression on restore | NOT_RUN |
| DC-26 | 511 | B03/B13 | MIXED | Emulator atomic feasibility required; real cloud limits only if admitted | NOT_RUN |
| DC-27 | 512 | B02/B15 | CORE | Clean rebuild, resource/payload caps | NOT_RUN |
| DC-28 | 513 | B13/B08 | SYNC | Actual two-device sync only if admitted; portable proof separate | NOT_RUN |

## Appendix C. Source manifest and document QA

Direct review this turn: P1-01 owner directions/precedence, P1-02 v0.2 scope/screen/flow/offline/acceptance, P1-02 v0.1 scope and UAT, P1-03 authority/collections/permissions/snapshot/pipeline/acceptance, P1-04 stack/setup/spikes/delivery/ADR, D10 scope/FE/dependencies/acceptance/DoD, D11 stage blockers, ADD01 amendments and Foundation priority/G5/backlog. Other Phase 0 contracts are inherited via the reviewed cross-references; this is a focused implementation handoff, not a new full Phase 0 audit or a provider-terms refresh. All predecessor bytes are preserved; hashes below identify the exact available files. Links are sibling-relative in this delivery; preserve them together in a baseline folder or update paths deliberately on repository import.

| File | SHA-256 | Review role |
| --- | --- | --- |
| [TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md) | `f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8` | Direct targeted read |
| [TRIP-D01_Product_Charter_v0.1.md](TRIP-D01_Product_Charter_v0.1.md) | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` | Inherited reference / hash inventory |
| [TRIP-D02_Market_Competitor_Research_v0.1.md](TRIP-D02_Market_Competitor_Research_v0.1.md) | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` | Inherited reference / hash inventory |
| [TRIP-D03_Target_Users_and_Personas_v0.1.md](TRIP-D03_Target_Users_and_Personas_v0.1.md) | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` | Inherited reference / hash inventory |
| [TRIP-D04_User_Problems_and_JTBD_v0.1.md](TRIP-D04_User_Problems_and_JTBD_v0.1.md) | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` | Inherited reference / hash inventory |
| [TRIP-D05_Travel_Journey_Mapping_v0.1.md](TRIP-D05_Travel_Journey_Mapping_v0.1.md) | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` | Inherited reference / hash inventory |
| [TRIP-D06_Living_Guide_Product_Model_v0.1.md](TRIP-D06_Living_Guide_Product_Model_v0.1.md) | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` | Inherited reference / hash inventory |
| [TRIP-D07_Feature_Architecture_v0.1.md](TRIP-D07_Feature_Architecture_v0.1.md) | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` | Inherited reference / hash inventory |
| [TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md](TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md) | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` | Inherited reference / hash inventory |
| [TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md](TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md) | `52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284` | Inherited reference / hash inventory |
| [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md) | `72c53dc9340b5c33b6e3b229d9761297244fd93e301335d23f98620ce1023cd6` | Direct targeted read |
| [TRIP-D11_Risk_Assessment_v0.1.md](TRIP-D11_Risk_Assessment_v0.1.md) | `848fbd16e361315d58404891f51ecdbf7ff873cb6f362f10acff3693ba9f158c` | Direct targeted read |
| [TRIP-D12_Phase_0_Review_and_Approval_v0.1.md](TRIP-D12_Phase_0_Review_and_Approval_v0.1.md) | `5f4e9f525224b800c69f5793c6f19e361b628394ba81f72dbf7c744fa8bcaff7` | Inherited reference / hash inventory |
| [TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md) | `e2dd866e893a487c0c6e96cd1af39307f74626d8b166e32ba303e7b5f10f0df2` | Direct targeted read |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md) | `845ad896cc81164835679d1ddc24adb3a72f3200526ff0e66b1d45c79fd18115` | Direct targeted read |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md) | `8eef18bf71315f277ba9c03dd12f32c0ee4bcebe472620ebbab117b3f989a97a` | Direct targeted read |
| [TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md](TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md) | `efc56089b765cfdd6a6506e5a32b174aa0c24fab61de722ad5c2dc2f2b1e8124` | Direct targeted read |
| [TRIP-P1-04_Engineering_and_Technology_Selection_v0.1.md](TRIP-P1-04_Engineering_and_Technology_Selection_v0.1.md) | `28639e5bd292e559e1eda45b696b23314577c8412c1e0cabad9f2bb02d672e77` | Direct targeted read |
| [phucs-ecosystem-foundation-v0.1.md](phucs-ecosystem-foundation-v0.1.md) | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` | Direct targeted read |

Document QA: verified 32 FE rows against D10, 87 prerequisite edges, 25/2/5 inherited priority counts, dependency closure and acyclic graph; seven plus three SOC contracts from PRD v0.2; exactly 128 unique acceptance parent IDs and source row locations, all NOT_RUN. Check Markdown table widths, code fences, links and backlog references after writing. Mermaid is source only, not rendered. No production code, test executions, external service actions, owner approval or actual data acquisition occurred.

