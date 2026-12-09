# TripMate | Feature Architecture

| Field | Value |
|---|---|
| Artifact ID | TRIP-D07 |
| Version | 0.1 |
| Date | 2026-11-29 (working discovery baseline) |
| Phase | 0 - Product Discovery |
| Workstream | TRIP / Phuc's Ecosystem |
| Status | Proposed functional architecture; review and validation pending |
| Inputs | D01-D06 v0.1 and Ecosystem Foundation v0.1, directly inspected |
| Next | D08 Data Sources, Licensing & API Feasibility; D09 Business Model; D10 MVP Scope & Success Criteria |

## Executive summary

TripMate should be decomposed by business responsibility rather than by screens, database tables, or deployable services. The central candidate vertical slice is a rights-cleared curated guide, an explicit authorized copy of a selected version into an independent private Trip, ordered manual edits, and retrieval of the committed plan. Controlled sharing is part of the inherited product direction; its smallest releaseable variant must include recipient-bound authorization, revocation and lifecycle effects. A copy button alone does not establish competitive advantage. D02 identifies direct competitors with reuse and planning mechanisms, and D03-D05 contain unvalidated research hypotheses, not observed customer demand.

This architecture groups the product into eight logical modules and 32 feature contracts. It separates a candidate core from conditional extensions, cross-cutting controls and deferred capabilities. It retains D06's proposed semantic distinctions: guide content vs availability, trip revision vs access state vs evidence freshness, operation outcome vs transport success, and scoped checks vs guarantees. The architecture permits a small complete flow using rights-cleared fixtures without a live map, route engine or AI model. Real content and personal-data release remain gated by D08/D11, user value by D03/D04 and D10, and product approval by D12.

The traceability appendix maps all D04 LG-01–10, D05 OP-01–10, and D06 INV-01–20, AS-01–24 and AX-01–12. Coverage means a planned feature responsibility and acceptance witness, not a test run. No scope is frozen, no technology selected, no code or service implemented, and no research outcome fabricated. This document is intended to guide product definition and later engineering, not to bypass the ecosystem delivery policy.

## 1. Source authority and architectural discipline

### 1.1 Reconciliation

The following source hierarchy is local to discovery. A more detailed later draft refines an earlier draft only when it states the proposal explicitly. Differences requiring approval are recorded rather than treated as an adopted amendment. The original IDs retain their meaning. D06 is the closest source of normative business behavior, but its PROP decisions are not independently approved. The user asked for functional architecture, not final MVP or stack selection.

| Source | Read sections / carried forward | Boundary for D07 |
| --- | --- | --- |
| D01 §§3–11 | PH-01–04; reusable guide to independent plan; private sharing; progressive complexity and trust | Long-term lifecycle is not launch scope; map conditional; no AI dependency. |
| D02 §§3–10 | Documented competing products; B01–08; Living Guide v0.2; comparison and provisional outcome thresholds | Do not infer a market gap, UX superiority or pricing from feature coverage. |
| D03 §§2–9 | SEG-A–D planners; SEG-E companion; SEG-F curator; H01–12 and recruitment/evidence gates | Personas are hypotheses; research roles do not grant permissions; no collected participants. |
| D04 §§2–11 | CJ-01, EJ-01, FJ/EM/SJ, PP-01–16, O-01–16, LG-01–10, T01–09 | Jobs are solution-neutral; do not assign empirical priority or conflate O-11 with user value. |
| D05 §§2–12 | JY/TB/DP, EC-01–24, OP-01–10, JS-01–06; channel and recovery boundaries | As-is maps are HYP; journeys need not be linear; optional channels do not become mandatory. |
| D06 §§2–15 | Conceptual aggregate model; lifecycles; copy/rights, time, permissions, fact status, checks, operations; INV/AS/AX | Preserve semantics; proposed minimal model (VIEW only, trip-wide revision, single-zone candidate, online-only candidate) subject to review. |
| Foundation §§3,5,7–9 | Separate product/data boundaries, standards-first engineering, one active major implementation track | No implementation priority change, shared runtime, or new project commitment. |

### 1.2 Scope vocabulary and decision rules

- **CORE**: candidate part of the minimum useful guide-to-trip journey or its inseparable enabling/control function. Not an approved MVP item.
- **COND**: useful only under a documented user, rights, coverage, operational or release decision. A dependent scenario must explicitly test safe absence. Some controls have a conditional implementation variant but become mandatory whenever the parent capability is enabled.
- **DEFER**: not in the candidate first slice. Requires separate rationale and promotion; no implicit entitlement or infrastructure build.
- **CONTROL** is a feature contract tag, not a scope tier. Applicable privacy, rights, atomicity, authorization and truthfulness constraints cannot be traded against user-value scores. Even if the UI for closure is deferred, accessible data still requires an approved removal/revocation policy before real-user release.
- **INH** denotes an inherited draft constraint, **PROP** a proposed refinement, **GATE** unresolved release/approval evidence, **HYP** unvalidated need. A synthetic test specification is **SYN**, not a completed test. The D03 SEC/SELF/ART/OBS/PLAN/HYP/UNK evidence system and D04 promotion rules are unchanged.

Decision order: lawful permitted use and authorized access; correctness/isolation; explicit traveler intent; supported scope; convenience. Avoid using absence of complaints as evidence that privacy controls can be omitted. No feature is prioritized by a fabricated RICE score. D04 materiality and D03 segmentation are separate decisions; D10 chooses MVP after evidence and feasibility review. No new external research is asserted in D07.

## 2. Capability map and functional decomposition

### 2.1 Capability layers

| Layer | Capabilities | Release reasoning |
|---|---|---|
| Traveler-facing content | Discover, preview, decide to use or leave | Test reference relevance and avoid forced setup. |
| Personal plan | Instantiate, edit, date/anchor, retrieve, manage lifecycle | Independent, atomic owned plan; preserve edits and explicit uncertainty. |
| Collaboration | Grant, accept if offered, view, revoke | Share only to intended identities; no editor/public-link shortcut. |
| Evidence and travel support | Place reference, source context, fact status, scoped checks, optional map/handoff | Basic editor works without optional provider. Missing data is visible, not filled. |
| Content operations | Curate, review, publish, restrict, reconcile rights | A bounded reviewed corpus must exist; ongoing operations not a marketplace. |
| Trust and reliability | Identity, policy, projection, revision, operation outcome, privacy, recovery | Integral, not a later feature pack. |
| Product learning | Synthetic acceptance, privacy-safe evaluation and research evidence linkage | Separate observed outcomes from business correctness; no invented telemetry. |

### 2.2 Logical modules and ownership boundaries

The modules below are capability owners, not a deployment design. A single program or separate components could realize them; physical boundaries are deliberately open. Each mutation has one authoritative business owner. Read projections and check results may combine permitted data but cannot become alternative write authorities.

| Module | Name | Owns | Does not own / boundary | Feature responsibility |
| --- | --- | --- | --- | --- |
| M-01 | Identity & Access | Principal/session, per-object and nested projection authorization; safe account switch; effective access decision | Authenticates actor, checks current Trip/ShareGrant and rights; does not decide trip content or infer permission from research persona | FE-01, FE-02 |
| M-02 | Mutation Reliability | OperationRecord outcome, dedupe, revision coordination, atomic effect protocol, client-visible recovery | Domain owner still validates and commits intended mutation; no generic write-anything interface or stale overwrite | FE-03, FE-04, FE-26 |
| M-03 | Content Governance | Guide/GuideVersion/GuideDay/GuideItem; review, publication pointer, eligibility and withdrawal | Only assigned curator scope; no derivative private-trip read; rights policy coordinates with copy and fact display | FE-05–07 |
| M-04 | Discovery & Preview | Read-only eligible catalog, no-match, structured preview, exact selection | No Trip mutation or implicit account/creator data transfer; consumes authorized content and fact projection | FE-08, FE-09 |
| M-05 | Personal Trip | Trip/TripDay/ItineraryItem, owned contextual bindings and timing, copy, edits, lifecycle | Sole plan-write authority; coordinates grants/operation outcome; no external fact overwrite; archive/reuse optional | FE-10–14, FE-23, FE-28, FE-30 |
| M-06 | Evidence & Practical Checks | Place, SourceRecord, Fact, scoped contextual status, CheckResult, allowed references and invalidation | Does not change traveler commitments or imply real-world readiness; rights and current context govern display | FE-15–18 |
| M-07 | Sharing | ShareGrant/invite lifecycle, effective grant policy coordination, owner view and viewer projection | No trip edit authority for viewer; grant never widens provider/creator rights; closure/deletion coordinated | FE-19–22 |
| M-08 | Travel Access & Learning | Current-plan presentation/handoff, optional offline/export, evaluation protocol | Reads authoritative permitted snapshots; no tracking, booking or independent plan truth; research separate from runtime | FE-24, FE-25, FE-27, FE-29, FE-31, FE-32 |

M-03 FE-05 is policy coordination, not unrestricted staff access. M-08 combines delivery surfaces and evaluation only as a grouping for discovery; evaluation storage and access are separate from personal plans. Cross-cutting accountability for rights and privacy must be explicit across all consumers. Do not infer a shared database with OpsLens or an identity service shared across the ecosystem.

### 2.3 Module interactions and consistency seams

| Interaction | Authoritative inputs | Output / invariant |
|---|---|---|
| Content → Discovery | Eligible exact GuideVersion, rights/availability policy, allowed bindings | Filtered preview; no private creator fields, draft exposure or silent substitute. |
| Discovery → Trip (explicit command) | Authenticated intent, exact version, operation identity, copy policy, allowed setup | Independent owned snapshot or no committed Trip. Revalidate at commit. |
| Trip → Evidence | Authorized trip revision, context, relevant item IDs | Scoped fact/check projection; changing facts can supersede results without advancing itinerary revision. |
| Evidence → Trip (informational) | Rights-cleared source change or status | Recheck marker; never an implicit schedule edit or relocation. |
| Trip ↔ Sharing | Current lifecycle and grant policy; owner action | Atomic access effects on close/delete; effective viewer read at current authorization boundary. This coordination is not mutual ownership. |
| Every protected read → Access | Principal, object, current lifecycle, grant and rights | Allowed projection or safe denial; nested/list/count/error/status routes included. |
| Every supported write → Reliability | Actor, intent, revision where required, operation key, domain validation | Commit once or explicit rejection/unknown; no false success. |
| Travel surfaces → Trip / Sharing / Evidence | Authorized current projection, revision and context | Text fallback, explicit stale/unavailable states, optional provider boundary. |
| Evaluation → accepted observations | Consented task record, version, fixture, eligibility, status | Separate evidence record, never a trigger to create Trips or grant rights. |

No dependency inversion may let a third-party provider or UI bypass authoritative checks. The interaction cycle Trip–Sharing is a coordinated business operation, not a build dependency cycle or a reason to introduce distributed transactions. The later engineering design must demonstrate equivalent serialized effects at the authoritative boundary.

## 3. Feature catalog and contracts

### 3.1 Contract convention

Each feature below has one primary owner, a scope tier, a purpose and explicit trigger/preconditions, normal behavior, failure behavior and acceptance references. FE identifiers are new and local to D07; upstream IDs are unchanged. Preconditions apply at request and commit/release boundaries where relevant, not just at screen entry. Every protected operation inherits FE-01/02; every supported mutation inherits FE-03/04 and FE-26; every rights-governed exposure inherits FE-05/07. These are logical control dependencies, even when the direct build prerequisites are transitively satisfied. Conditional dependencies are separated in section 4 to avoid inadvertently requiring all optional features. Evaluation readiness is a release gate, not a runtime service dependency.

#### FE-01 — Principal and session boundary

**Owner:** M-01 · **Scope:** CORE / CONTROL · **Direct prerequisites:** None (policy/evidence gates still apply).

**Trigger and preconditions.** Authenticate a traveler, viewer or assigned curator before protected operations; anonymous access is limited to eligible public catalog.

**Contract and observable result.** Resolve the current principal and explicit assigned authority; on logout or account switch discard application-controlled private transient state. Session identity is separate from SEG labels.

**Failure, limitation and recovery.** No protected data when identity is unknown, expired or switched; safe reauthentication without leaking the previous account. No identity-provider choice here.

**Trace anchors:** INV-11,19; AX-11; AS-14,19,20.

#### FE-02 — Object authorization and projection

**Owner:** M-01 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-01.

**Trigger and preconditions.** Evaluate principal, target and child identity, lifecycle, effective grant, current rights and requested operation.

**Contract and observable result.** Deny by default; owner and permitted viewer receive distinct projections; curator only sees assigned content; private notes and restricted fields excluded from nested responses, list/count/error/status paths. Recheck writes at commit; define in-flight read boundary before release.

**Failure, limitation and recovery.** Wrong actor, guessed IDs, expired/revoked grant, restricted content or stale session denies safely without existence/metadata leak. No public bearer links or implied staff override.

**Trace anchors:** INV-02,11–13,18,19; AS-04,08,14,15,19,23,24; AX-01,05,06,11,12.

#### FE-03 — Logical operation identity and outcome

**Owner:** M-02 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-01, FE-02.

**Trigger and preconditions.** One explicit logical write has principal-scoped opaque operation identity and canonical intent fingerprint; retry repeats same intent.

**Contract and observable result.** Persist or reconstruct a durable authoritative outcome atomically with the mutation. Same key/same intent returns authorized prior result or pending; same key/different intent rejects. Deliberate second copy has new key.

**Failure, limitation and recovery.** Lost response stays OUTCOME_UNKNOWN; expired key cannot silently execute a new create; reauthorize reconciliation, including deleted/revoked targets; no resurrection. Dedupe horizon and minimal retention gated.

**Trace anchors:** INV-14,15,19; AS-03,15–19,23; AX-01,02.

#### FE-04 — Atomic mutations and revision guard

**Owner:** M-02 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-02, FE-03.

**Trigger and preconditions.** Domain write with valid intent, target, current authorization and expected revision where required; validate structural references and state.

**Contract and observable result.** Commit the entire domain effect, revised state, affected invalidation and operation outcome or equivalent guarantee. Trip-wide expected revision candidate; separate access boundary for grant writes. Serialize close/delete or source restriction against conflicting writes.

**Failure, limitation and recovery.** Reject stale/cross-trip/invalid writes without partial effects; no last-write-wins or automatic stale retry; no-op distinct from meaningful edit. Reload and reapply explicit intent with new key if desired.

**Trace anchors:** INV-03,06,14–16; AS-03,05–09,16–18,22,23; AX-03,04,09.

#### FE-05 — Rights and privacy policy coordination

**Owner:** M-03 · **Scope:** CORE / CONTROL · **Direct prerequisites:** None (policy/evidence gates still apply).

**Trigger and preconditions.** Before real source ingestion or personal-data pilot, identify approved per-field rights, copy/display/share/cache/retention rules and accountable policies.

**Contract and observable result.** Policy version and applicable rights used at each exposure and copy; separate public, plan, access, provider, operational and research data. Minimize retention and external payloads. Define deletion, backup restoration, old-operation and invite expiry behavior with D08/D11.

**Failure, limitation and recovery.** Unknown rights block affected use; no fixed TTL or purge promise without policy; no real personal-data release with unresolved mandatory gates. Synthetic fixtures may test semantics only.

**Trace anchors:** INV-03,05,09,13,19,20; AS-04,06,13,19,20,23,24; AX-01,02,10–12.

#### FE-06 — Curated content and version publication

**Owner:** M-03 · **Scope:** CORE · **Direct prerequisites:** FE-02, FE-04, FE-05.

**Trigger and preconditions.** Assigned curator creates/reviews draft version with eligible reusable fields, ordered guide days/items, source context and approved policy; at least one day.

**Contract and observable result.** Publish immutable reviewed version and update current pointer atomically; supersede prior version under explicit policy. Original/rights-cleared content; operational process may be manual, no public creator tools required.

**Failure, limitation and recovery.** Reject invalid/unclassified required fields or missing review; draft inaccessible for public preview/copy; optional omissions disclosed. No creator access to derivative Trip.

**Trace anchors:** LG-10; OP-10; INV-03–05,13; AS-04–06,24; AX-03,12.

#### FE-07 — Availability, withdrawal and permitted derivatives

**Owner:** M-03 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-05, FE-06.

**Trigger and preconditions.** Authorized policy action restricts guide/version, source or fields; copy and exposure evaluate current eligibility.

**Contract and observable result.** Separate immutable snapshot from mutable availability. Block prohibited new preview/copy/list; apply approved derivative retention/removal to affected bindings, preserve unrelated lawful personal edits, retain only permitted lineage.

**Failure, limitation and recovery.** If rights or policy unclear, withhold affected values/use; no automatic full Trip deletion, no unlawful display, no latest-version substitution. Restriction races coordinated with copy.

**Trace anchors:** LG-08,10; OP-02,09,10; INV-04,05,09,13,19; AS-05,06,13,24; AX-03,12.

#### FE-08 — Bounded guide discovery and exit

**Owner:** M-04 · **Scope:** CORE · **Direct prerequisites:** FE-06, FE-07.

**Trigger and preconditions.** Traveler browses or searches eligible catalog; optional minimal constraints such as area/length/pace; can leave without account or trip creation if public policy allows.

**Contract and observable result.** Present matching authorized guides and review context; expose no-match, relax filter or exit; no mandatory setup or unrelated selection. Include accessible text and clear language.

**Failure, limitation and recovery.** Empty corpus, provider or eligibility failure does not imply unavailable destination or create a trip. No-match distinct from unavailable search; do not force conversion.

**Trace anchors:** LG-01,09,10; OP-01,08; INV-01,04,20; AS-01,02,06; AX-12.

#### FE-09 — Structured exact-version preview

**Owner:** M-04 · **Scope:** CORE · **Direct prerequisites:** FE-07, FE-08.

**Trigger and preconditions.** Traveler explicitly opens eligible guide version; check permitted public/authorized fields and source visibility.

**Contract and observable result.** Show ordered day/item suggestions, version, scope, editorial/estimate/unknown context and copy eligibility separately from readability; user may keep reading or choose exact version. Facts shown only under FE-15/18 projection rules.

**Failure, limitation and recovery.** Changed/withdrawn version returns unavailable or new preview choice, not silent replacement. Hide private/unclassified fields; no implied confirmed reservation or event.

**Trace anchors:** LG-02,08,09; OP-02,04,08; INV-01,03–05,09,13; AS-02,04–06,11,12.

#### FE-10 — Instantiate independent Trip

**Owner:** M-05 · **Scope:** CORE · **Direct prerequisites:** FE-02, FE-03, FE-04, FE-05, FE-07, FE-09.

**Trigger and preconditions.** Authenticated explicit create intent from exact eligible reviewed version; allowlisted fields, operation ID, approved setup or undated mode.

**Contract and observable result.** Atomically allocate new owner, OPEN Trip, at least one day, new day/item identities and deterministic order; copy permitted independent values, optional permitted lineage, no inherited grants; show confirmed revision only after commit.

**Failure, limitation and recovery.** Denied eligibility, missing required rights, conflict or uncertain result never yields a partial visible trip or silently copies latest. Same-key replay does not create another; retry via FE-03/26.

**Trace anchors:** LG-03,08; OP-02,09; INV-01–05,13–15; AS-03–06; AX-01–03.

#### FE-11 — Current authorized Trip read and list

**Owner:** M-05 · **Scope:** CORE · **Direct prerequisites:** FE-02, FE-10.

**Trigger and preconditions.** Owner requests list/detail; viewer path only with FE-22 if selected. Apply lifecycle/access/rights to every nested object.

**Contract and observable result.** Read current committed revision, day/item order and permitted fields; distinguish owned plan, source lineage and applicable facts. Owner may read CLOSED/ARCHIVED under adopted policy; deletion status only when permitted.

**Failure, limitation and recovery.** Unauthorized IDs, missing/deleted trip, revoked access or unavailable connection return safe state; no implicit public access or stale-as-current projection.

**Trace anchors:** LG-07,08; OP-06,09; INV-02,06,11–13,17,19; AS-08,14,19,20,23; AX-05,06,10,11.

#### FE-12 — Manual ordered itinerary editing

**Owner:** M-05 · **Scope:** CORE · **Direct prerequisites:** FE-04, FE-11.

**Trigger and preconditions.** Owner of OPEN Trip with expected revision adds/removes/edits/reorders/moves day/items; disclose affected content for destructive operations.

**Contract and observable result.** Preserve stable IDs for moves; exactly one same-trip parent, deterministic contiguous presented order, at least one day; empty day allowed; explicit remove/move behavior. CH-06 enforced at write boundary, not a warning. Unrelated fields and other copies unchanged.

**Failure, limitation and recovery.** Reject orphan, cross-trip child, invalid ordinal or stale revision atomically; last-day deletion follows explicit keep-empty/reject rule; no implicit delete trip; no auto-optimization.

**Trace anchors:** LG-04,08; OP-03,07; INV-02,06,07,14,16; AS-07,08,17,18,22; AX-04,09.

#### FE-13 — Date/zone and anchor adaptation

**Owner:** M-05 · **Scope:** CORE candidate · **Direct prerequisites:** FE-12.

**Trigger and preconditions.** Owner explicitly sets dates, timing mode and fixed commitment or edits a dated plan; candidate first slice single named zone, no device-zone inference.

**Contract and observable result.** Separate UNDATED/DATED and UNSCHEDULED/FLEXIBLE_LOCAL/FIXED_LOCAL/FIXED_INSTANT. Preview affected days/anchors, preserve fixed occurrence unless explicit change; flexible values shift per adopted rule. Retain mismatch or reject per supported behavior, invalidate contextual evidence.

**Failure, limitation and recovery.** Ambiguous/nonexistent local time, unsupported cross-zone context, missing end or unknown duration stays explicit; ask/deny without inventing instant. No auto-conversion of guide suggestion to personal reservation.

**Trace anchors:** LG-04,08; OP-03,07; INV-07,08,10,14; AS-07,09,11,12,22; AX-07.

#### FE-14 — Edit recovery, cancellation and selective reapply

**Owner:** M-05 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-04, FE-12, FE-26.

**Trigger and preconditions.** Owner previews changed intent or receives a conflict/unknown outcome; compare last confirmed revision and current authorized state.

**Contract and observable result.** Cancel before submission makes no change. After submission reconcile; explicit inverse action only if supported. Reload/reapply selected changes with new key and revision, retain unrelated commitments. Unsaved intent in memory only within supported session.

**Failure, limitation and recovery.** No fake undo, rollback promise, blind retry or background sync; if unsaved intent may be lost on exit/crash, disclose; access loss prevents reapply and protected status disclosure.

**Trace anchors:** LG-04,08,09; OP-03,07,08; INV-07,14–17; AS-07,16–18,22; AX-01,02,04.

#### FE-15 — Place reference and provenance-aware fact presentation

**Owner:** M-06 · **Scope:** CORE · **Direct prerequisites:** FE-05, FE-07, FE-09.

**Trigger and preconditions.** Project authorized reference, source/assertion and context for a guide or trip item; distinguish editorial advice, traveler intent and fact evidence.

**Contract and observable result.** Show allowed human-readable place or missing state, evidence kind/applicability/freshness/agreement/rights and derived label per D06 §8.2. Preserve units/currency, meaningful secondary qualifiers, review context and next verification action. No fabricated coordinate or zero.

**Failure, limitation and recovery.** Restricted detail hidden, missing/unsupported values UNKNOWN/UNAVAILABLE or RECHECK_REQUIRED, date-sensitive freshness unassessed not current. A source response alone is not verification.

**Trace anchors:** LG-02,05,07,08; OP-04,06; INV-05,08–10,13,17; AS-04,06,10–13,21; AX-08,09,12.

#### FE-16 — Local deterministic timing checks

**Owner:** M-06 · **Scope:** COND / CONTROL when timed · **Direct prerequisites:** FE-12, FE-13, FE-18.

**Trigger and preconditions.** Authorized current revision and supported precise timing; CH-01 anchor mismatch, CH-02 overlap using comparable instants; CH-06 stays mandatory in FE-12.

**Contract and observable result.** Return scoped CONFLICT, NO_KNOWN_CONFLICT, INSUFFICIENT_EVIDENCE or NOT_APPLICABLE with affected IDs, scope, inputs and validity. Half-open intervals: equal endpoints no overlap; point policy explicit. Acknowledgment not resolution.

**Failure, limitation and recovery.** Missing interval/zone, unsupported point or ambiguous time produces insufficient evidence, not zero or clear. Saving valid structure with unresolved warning allowed; no blanket feasible badge.

**Trace anchors:** LG-05,08; OP-04,07; INV-07–10; AS-07,09–12,22; AX-07,08.

#### FE-17 — Evidence-backed external practical checks

**Owner:** M-06 · **Scope:** COND · **Direct prerequisites:** FE-15, FE-18.

**Trigger and preconditions.** Only after D08 permits relevant facts and policy; CH-03 opening-window, CH-04 transfer minimum bound and CH-05 applicability/recheck; timing needed for relevant rules.

**Contract and observable result.** Use contextual source evidence and rule version. Travel gap below defensible minimum or known opening contradiction only when adequate inputs support it; estimate concern advisory, not hard conflict. CH-05 flags recheck, not physical conflict.

**Failure, limitation and recovery.** Missing exception, stale/conflicting evidence, quota, no route, unknown minimum or restricted source means scoped insufficient/unavailable; editor stays usable. No routing solver, global safety claim or provider requirement for copy.

**Trace anchors:** LG-05; OP-04,07; INV-08–10,17; AS-10–13,22; AX-08,09.

#### FE-18 — Context re-evaluation and check invalidation

**Owner:** M-06 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-15.

**Trigger and preconditions.** On relevant edit, source/policy change, time passage or explicit recheck, evaluate binding against current context and eligible facts. Trip integration uses FE-11/12 if enabled.

**Contract and observable result.** Preserve immutable observation and permitted provenance; supersede stale result, calculate new scoped status or show recheck needed. Evidence refresh does not advance itinerary revision or overwrite title/anchor. Reuse only with same validated input fingerprint and valid evidence.

**Failure, limitation and recovery.** Unknown/unavailable check never masquerades as current. Restrict source if required; no automatic merge, silent place relocation, or promise of continuous monitoring. Check failure need not roll back valid plan edit.

**Trace anchors:** LG-05,08; OP-04,07; INV-04,05,07,09,10,14,17; AS-05–07,10–13,22; AX-08,09.

#### FE-19 — Identity-bound direct view grant

**Owner:** M-07 · **Scope:** CORE candidate · **Direct prerequisites:** FE-02, FE-03, FE-04, FE-05, FE-11, FE-21.

**Trigger and preconditions.** Owner of OPEN Trip confirms intended existing authenticated recipient and permitted projection; approved direct-grant UX selected instead of or alongside invitation.

**Contract and observable result.** Create ACTIVE VIEW grant under current access boundary, no duplicate effective scope; explicit expiry policy or visible no expiry if approved. One owner unchanged; no note/private metadata or provider rights widening.

**Failure, limitation and recovery.** Unresolved identity, invalid role/target, unavailable sharing policy or closed trip denies; no account enumeration or public link fallback. Without any approved grant path, share not available.

**Trace anchors:** LG-06; OP-05,09; INV-11–15; AS-14,15,19,23; AX-05,06.

#### FE-20 — Identity-bound invitation and acceptance

**Owner:** M-07 · **Scope:** COND · **Direct prerequisites:** FE-02, FE-03, FE-04, FE-05, FE-11, FE-21.

**Trigger and preconditions.** Owner issues PENDING invitation to intended identity; approved delivery and expiry policy; matching authenticated recipient explicitly accepts.

**Contract and observable result.** Single-use scoped proof, PENDING not access; delivery not acceptance; ACTIVE only for matched eligible recipient before expiry. Idempotent acceptance without privilege elevation; revoke then deliberately reissue mistaken recipient.

**Failure, limitation and recovery.** Wrong/forwarded/replayed/expired/revoked invite denied without leakage; no raw token logging. If absent, support safe direct-grant path if approved; no anonymous bearer grant.

**Trace anchors:** LG-06; OP-05; INV-11–15,19; AS-14,15,19,23; AX-05.

#### FE-21 — Grant validity, expiry and revocation

**Owner:** M-07 · **Scope:** CORE / CONTROL if sharing · **Direct prerequisites:** FE-02, FE-03, FE-04, FE-05, FE-11.

**Trigger and preconditions.** Owner inspects/revokes intended pending/active grant; request evaluates state, identity, OPEN lifecycle and exact clock predicate.

**Contract and observable result.** Current effective VIEW only while ACTIVE, matching principal, and now strictly before expiry if set. Revoke/expiry terminal; no stale positive access through lists or metadata; close/delete disables active and pending grants. Regrant is new intent.

**Failure, limitation and recovery.** Deny new protected reads after effective revoke/expiry; define in-flight response policy. Previously delivered screenshots cannot be recalled; cache policy applies. Old replay cannot reactivate grant.

**Trace anchors:** LG-06,08; OP-05,09; INV-11–13,15,18,19; AS-14,15,19,23; AX-01,04,05,11.

#### FE-22 — Authorized viewer projection and current shared view

**Owner:** M-07 · **Scope:** CORE candidate · **Direct prerequisites:** FE-02, FE-11, FE-21.

**Trigger and preconditions.** Authenticated viewer with current effective VIEW grant; one selected grant path FE-19 or FE-20 must exist in release.

**Contract and observable result.** Retrieve current authorized committed plan projection, not owner-private notes or static copy. Distinguish delivered revision/currentness; no mutate, re-share authority or owner grant.

**Failure, limitation and recovery.** Denied on wrong identity, revoked/expired grant, closure or restricted fields; no stale cached authorization. Text fallback only within authorized delivered-state policy.

**Trace anchors:** LG-06,07; OP-05,06,07; INV-11–13,17–19; AS-14,15,19,20,22,23; AX-05,06,11.

#### FE-23 — Trip closure and removal boundary

**Owner:** M-05 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-02, FE-03, FE-04, FE-05, FE-11.

**Trigger and preconditions.** Owner explicitly confirms supported close/cancel/delete action and consequences, with current lifecycle/revision/access state.

**Contract and observable result.** Adopt D06 candidate OPEN→CLOSED with FINISHED/CANCELED/OTHER reason if closure offered; atomically disable grants when present. Delete enters DELETION_PENDING, blocks ordinary access; DELETED only after approved purge. Closing not deletion, no clock-triggered closure, no public publication.

**Failure, limitation and recovery.** Cancel leaves state unchanged; stale edit/close race serialized, restore cannot resurrect deleted data or grants. If closure UX deferred, approved removal/access policy still required; no unverified purge SLA.

**Trace anchors:** LG-06,08; OP-09; INV-11,12,14,18,19; AS-19,23,24; AX-01,04,10.

#### FE-24 — Travel retrieval and text-first use

**Owner:** M-08 · **Scope:** CORE · **Direct prerequisites:** FE-11, FE-26.

**Trigger and preconditions.** Owner or permitted viewer retrieves plan for travel; use explicit relevant day/item, do not infer visit completion or trip phase from time alone.

**Contract and observable result.** Show current authorized plan and actionable human-readable detail; optional next-item focus by explicit supported rule. Existing delivered in-memory snapshot can be labeled last confirmed with revision/time, not current.

**Failure, limitation and recovery.** Connection/auth loss displays unavailable or explicitly old permitted snapshot; no persistent offline read/edit promise, no GPS required. No map outage should block core plan retrieval where service remains available.

**Trace anchors:** LG-07; OP-06,07; INV-09,11,17,19; AS-13,16,19–22; AX-11.

#### FE-25 — Map representation and navigation handoff

**Owner:** M-08 · **Scope:** COND · **Direct prerequisites:** FE-05, FE-07, FE-15, FE-24.

**Trigger and preconditions.** D08 approves place identity/coordinate rights and map/handoff provider; traveler explicitly opens supported external action.

**Contract and observable result.** Display only permitted identified pins or text; identify third-party navigation boundary; pass minimum needed data, no automatic GPS, participant list or private notes.

**Failure, limitation and recovery.** Ambiguous place, denied license, timeout/no route, unsupported external app gives honest text/alternative or unavailable. No fabricated pin, duration, live navigation or arrival claim.

**Trace anchors:** LG-05,07; OP-04,06; INV-05,09,10,13,17,19; AS-13,20,21; AX-12.

#### FE-26 — Visible persistence and network recovery

**Owner:** M-02 · **Scope:** CORE / CONTROL · **Direct prerequisites:** FE-03, FE-04.

**Trigger and preconditions.** Every supported write and retrieval handles loss before send, during request, after commit and stale/out-of-session outcomes.

**Contract and observable result.** Expose LOCAL_UNSUBMITTED, SUBMITTED_PENDING, COMMITTED, REJECTED, CONFLICT, OUTCOME_UNKNOWN, CANCELED_BEFORE_SUBMIT as applicable; reconcile through authorized FE-03. Committed revision distinct from latest current revision.

**Failure, limitation and recovery.** No fake saved flag, duplicate replay, guaranteed rollback after submit or offline sync. Optional provider failure independent of core mutation. Warn about discarding unsupported local intent.

**Trace anchors:** LG-03,04,07,08; OP-02,03,06–08; INV-14–17,19; AS-03,13,16–18,20; AX-01,02,11.

#### FE-27 — Evidence and acceptance instrumentation

**Owner:** M-08 · **Scope:** CORE / CONTROL · **Direct prerequisites:** None (policy/evidence gates still apply).

**Trigger and preconditions.** Before testing, define fixture/contract/policy versions, eligible task and result, consent and comparator; no telemetry-driven creation or access.

**Contract and observable result.** Record separate research outcome and synthetic acceptance evidence; meaningful edit vs no-op, guide preview vs committed creation, task failures vs unknowns. Minimal allowed pseudonymous operational events only if D10/D11 approve; no trip text or private locations.

**Failure, limitation and recovery.** No sample data invented, no unrun case counted as pass, no personal research artifacts ingested into runtime, no claim that prototype interaction equals production behavior.

**Trace anchors:** LG-09,10; OP-08,10; INV-19,20; AS-01,02,03,04,14,16,19,23,24; all suite records.

#### FE-28 — Archive, restore and reopen

**Owner:** M-05 · **Scope:** COND · **Direct prerequisites:** FE-23.

**Trigger and preconditions.** Explicit owner action with approved retention and lifecycle policy; CLOSED→ARCHIVED, ARCHIVED→CLOSED, CLOSED→OPEN only if supported.

**Contract and observable result.** Archive read-only; reopen does not restore old grants; no implicit ownership change or automatic publication. Confirm effects and maintain authorized current state.

**Failure, limitation and recovery.** DELETION_PENDING/DELETED never restore via this path; unsupported transitions denied; no promise of backup purge timing.

**Trace anchors:** LG-08; OP-09; INV-11,12,14,18,19; AS-23; AX-04,10.

#### FE-29 — Bounded offline read

**Owner:** M-08 · **Scope:** COND · **Direct prerequisites:** FE-05, FE-11, FE-24, FE-26.

**Trigger and preconditions.** Only if H10/T06 and D08/D10/D11 establish need and approve cache/rights/principal/reconciliation policy.

**Contract and observable result.** Permitted last-confirmed snapshot labeled revision/time and limitations; no new protected retrieval without authorization; local protection and logout purge; refresh/revoke reconciliation on reconnection.

**Failure, limitation and recovery.** No promise of instantaneous remote revocation or live/current facts offline; no offline edits or replay in this variant. If policy unknown, feature absent, online-only behavior tested.

**Trace anchors:** LG-07; OP-06; INV-11,12,17,19; AS-19,20,21; AX-11.

#### FE-30 — Explicit private trip reuse

**Owner:** M-05 · **Scope:** COND · **Direct prerequisites:** FE-05, FE-10, FE-12, FE-23.

**Trigger and preconditions.** If later approved, owner explicitly selects authorized reusable material from existing Trip; rights review including derivatives and third-party details.

**Contract and observable result.** New independently owned private object, new identities and no inherited grants; sanitized allowlist, permitted lineage. No public guide or automatic publish.

**Failure, limitation and recovery.** Deny if policy or content rights insufficient; preserve original plan; safe absence for public publishing. No assumption that private copy rights imply public reuse.

**Trace anchors:** LG-03,08,10; OP-09,10; INV-02,03,05,13,18,19; AS-04,06,24; AX-01,03.

#### FE-31 — Explicit permitted static export

**Owner:** M-08 · **Scope:** COND · **Direct prerequisites:** FE-05, FE-11, FE-24.

**Trigger and preconditions.** Only after D08/D11 approve export rights, scope and retention; explicit eligible owner action (viewer export not assumed).

**Contract and observable result.** Clearly labeled static snapshot, not current shared view; apply permitted projection, attribution and restrictions, disclose inability to revoke already exported copies.

**Failure, limitation and recovery.** Deny restricted/private fields or unsupported export; no external-copy recall guarantee. Not a substitute for access-controlled live read.

**Trace anchors:** LG-06,07,08; OP-05,06,09; INV-11–13,18,19; AS-19,23,24.

#### FE-32 — Low-friction entry and matched workflow variants

**Owner:** M-08 · **Scope:** CORE candidate · **Direct prerequisites:** FE-08, FE-09, FE-10, FE-12, FE-27.

**Trigger and preconditions.** Evaluate quick copy then editor versus compact setup only when relevant, using matched briefs and actual alternatives under D02/D10.

**Contract and observable result.** Optional setup, cancel/exit and unchanged no-plan alternative; preserve explicit creation and user control. Measure total task effort and quality including setup/backtracking; not a mandatory onboarding funnel.

**Failure, limitation and recovery.** No forced AI/account beyond required protected actions, no conversion claim for preview; if incumbent equal or better, reconsider wedge, do not add features automatically.

**Trace anchors:** LG-01–04,09; OP-01–03,08; INV-01,07,20; AS-01–03,07,18.

### 3.2 Deferred capability register

These are not missing core implementation tasks. The promotion evidence and changed contracts must be reviewed in D10 or a later phase. A negative unsupported-operation test remains applicable where a user could attempt the action.

| ID | Capability | Reason for defer / promotion gate |
| --- | --- | --- |
| DF-01 | Public creator marketplace, publish guide from trip, social feed | Separate SEG-F supply and community demand, moderation, explicit sanitization, rights; AS-24 safe denial now. |
| DF-02 | Editor grants, co-ownership, transfer, real-time collaboration | H03/H06/T05 must show viewer inadequate; revise D06 permissions, concurrent mutation and lifecycle contracts. |
| DF-03 | Offline editing, persistent replay/sync, background conflict merge | H10/T06 and safe offline lifecycle/identity/rights; distinguish from conditional offline read. |
| DF-04 | Autonomous replanning, optimization, real-time alerts | Practical checks first; data bounds and user control, no automated reservation changes. |
| DF-05 | Expenses, FX and settlement | Separate financial job, native amount/currency/FX provenance and liability model; no wallet top-up treated as spending. |
| DF-06 | Booking, payments, agency/commerce | Commercial and legal review; independent user consent and provider capabilities. |
| DF-07 | AI generation, landmark recognition, personalization | Separate validated job, provenance and independent research evaluation; unknown-class abstention if applicable; no core dependency. |
| DF-08 | Journal, GPS tracking, public post-trip storytelling | Separate privacy/data collection and demand review; no passive precise location tracking. |
| DF-09 | Comprehensive multi-city/multi-zone routing and transport coverage | Need evidence beyond initial bounded urban sample; extend explicit timezone/anchor rules and D08 coverage; safe unsupported path now. |
| DF-10 | Automatic guide merge, automatic refresh of personal commitments | Contradicts isolation unless redesigned as explicit reviewed proposal; not required by D06. |
| DF-11 | Blank-trip product flow, universal import from social tools | Comparator is valid without shipping feature; investigate if guide reuse disproven, rights/import semantics separately. |

## 4. Dependency graph and release bundles

### 4.1 Direct prerequisites (acyclic construction order)

An arrow A → B means A supplies a prerequisite for B, not a service request direction. The feature contracts above list direct prerequisites. Transitive dependencies are inherited. Some integration rules are release-time bundles rather than direct edges, since a core workflow can be built or tested against synthetic fixtures before optional providers/sharing exist. No feature's absence may bypass an applicable control.

| Layer | Features (parallel conceptual prerequisites satisfied) | Interpretation |
| --- | --- | --- |
| 0 | FE-01, FE-05, FE-27 | Logical topological layer; not a sprint or staffing plan. |
| 1 | FE-02 | Logical topological layer; not a sprint or staffing plan. |
| 2 | FE-03 | Logical topological layer; not a sprint or staffing plan. |
| 3 | FE-04 | Logical topological layer; not a sprint or staffing plan. |
| 4 | FE-06, FE-26 | Logical topological layer; not a sprint or staffing plan. |
| 5 | FE-07 | Logical topological layer; not a sprint or staffing plan. |
| 6 | FE-08 | Logical topological layer; not a sprint or staffing plan. |
| 7 | FE-09 | Logical topological layer; not a sprint or staffing plan. |
| 8 | FE-10, FE-15 | Logical topological layer; not a sprint or staffing plan. |
| 9 | FE-11, FE-18 | Logical topological layer; not a sprint or staffing plan. |
| 10 | FE-12, FE-17, FE-21, FE-23, FE-24 | Logical topological layer; not a sprint or staffing plan. |
| 11 | FE-13, FE-14, FE-19, FE-20, FE-22, FE-25, FE-28, FE-29, FE-30, FE-31, FE-32 | Logical topological layer; not a sprint or staffing plan. |
| 12 | FE-16 | Logical topological layer; not a sprint or staffing plan. |

```mermaid
flowchart LR
  ID[Identity / Access] --> REL[Mutation reliability]
  POLICY[Rights / privacy policy] --> GOV[Curated publication and eligibility]
  ID --> GOV
  REL --> GOV
  GOV --> DISC[Discovery / exact preview]
  DISC --> COPY[Independent Trip creation]
  REL --> COPY
  ID --> COPY
  POLICY --> COPY
  COPY --> EDIT[Committed read and manual edits]
  REL --> EDIT
  EDIT --> DATE[Date and anchor adaptation]
  GOV --> FACT[Provenance-aware facts]
  FACT --> RECHECK[Context re-evaluation]
  DATE --> LOCAL[Optional timing checks]
  RECHECK --> LOCAL
  RECHECK --> EXT[Optional external practical checks]
  EDIT --> SHARE[Grant validity / owner-viewer workflow]
  ID --> SHARE
  EDIT --> LIFE[Closure/removal]
  EDIT --> USE[Travel retrieval]
  SHARE -. permitted viewer path .-> USE
  USE --> MAP[Optional map / offline / export]
  POLICY --> MAP
  EVAL[Evaluation and acceptance] -. release review .-> COPY
  EVAL -. release review .-> USE
```

This simplified diagram omits cross-cutting direct edges already listed per feature; dashed edges show optional integration or release review, not a build dependency. It does not mandate any component communication or storage technology. The direct FE dependency list is the authoritative proposed DAG. Mermaid source is supplied for later rendering.

### 4.2 Conditional and co-release dependencies

| Bundle / condition | Required combination or substitute | What must never happen |
|---|---|---|
| R-01 Public guide exposure | FE-05–09 + FE-15/18 for fact-bearing preview; rights review before content exposure | Preview private/draft fields or label unverified source current. |
| R-02 Independent personal Trip | FE-01–12, FE-14, FE-18 integration for any fact bindings, FE-23 removal policy, FE-26, FE-27. FE-13 if dates/timing offered; test undated safe path even if deferred. | Create partial copy, lack a removal policy, bypass atomicity or pretend a preview is creation. |
| R-03 Fact-bearing edit and view | FE-15/18 plus FE-11/12 integration; fact statuses recomputed or marked recheck at relevant read; FE-16 for supported local timing checks selected by D10, CH-06 always in FE-12 | Display stale checks as current; checks overwrite plan. |
| R-04 Controlled sharing | FE-21 + FE-22 + at least one approved FE-19 **or** FE-20 + FE-23 access effects + FE-01–05/11/26 | Ship read-only UI but no server deny/revoke; grant without recipient identity; stale authorization after close. |
| R-05 Timing / anchor | FE-13 + FE-12 + selected CH-01/02 coverage in FE-16, explicit unknown/unavailable when unsupported, FE-18 invalidation | Date shifting changes fixed occurrence silently; unknown timing becomes zero. |
| R-06 Provider-dependent check | FE-17 plus eligible D08 assertions; FE-13/16 where corresponding timed rule requires them; FE-15/18 and FE-25 only when needed for selected inputs | Mandatory route provider for basic editor; estimate promoted to defensible minimum. |
| R-07 Travel retrieval | FE-24 + FE-11/26 + fact projection FE-15/18 where shown; FE-22 if viewer path selected | Represent already delivered snapshot as current or fetch protected content after revoke. |
| R-08 Offline/map/export | Only selected FE-25/29/31 plus D08/D11 approvals and applicable identity/access controls; offline/external copy limitations explicit | Guarantee offline revocation or remote recall of delivered material; fallback silently becomes unsupported provider. |
| R-09 Closure, archive, reuse | FE-23 baseline removal; FE-28/30 optional and separately approved; if sharing enabled closure coordinates FE-21 | Automatic regrant on reopen, restored deleted data, or public publication from a private trip. |

FE-19 and FE-20 are alternatives for issuance, not AND dependencies. The CORE candidate label on FE-19 is the simpler direct-grant proposal, not a decision to exclude invitations or to ship sharing without a viable path. FE-16 is conditional in scope but required to implement the corresponding D06 timing/check contract if D10 adopts it. If evidence-bearing checks are omitted, explicitly declare unchecked scope and retain honesty/structural invariants. No release may claim an absent feature passed. Feature catalog tiers are not a minimum count of screens or a promise of scope.

## 5. Actor/action matrix and authorization seams

The D06 candidate model has one owner and authenticated VIEW grants. Actor identity and scoped authority, not a persona or URL, are the basis for access. Actors may hold multiple roles for different objects. Staff authority must be explicitly assigned and audited; it is not universal read access. The matrix is proposed behavior subject to D06 review. 'A' = authorized within applicable rights/state, 'C' = conditional feature/approved policy, 'D' = deny. 'System' is constrained execution of explicit operations or governance, not autonomous permission.

| Action | Visitor | Traveler / no grant to target | Owner | Effective viewer | Assigned curator | Rights/security operator | Control |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Browse eligible public content | A | A | A | A | A | A | FE-07–09; eligibility |
| Create private Trip from exact version | D | A | A | A | A* | A* | FE-10; explicit acting-as traveler intent |
| Read target Trip and nested public-to-viewer fields | D | D | A | A | D | D | FE-02/11/22; no metadata leak |
| Read owner-private notes | D | D | A | D | D | D | FE-02; nested projection |
| Edit/reorder/redate target Trip | D | D | A (OPEN) | D | D | D | FE-04/12/13; commit authority |
| Run or view permitted scoped check | D | D | A | C read projected result | D | D | FE-15–18; no edit entitlement |
| Issue/list/revoke grant | D | D | A (state rules) | D | D | D | FE-19–21 |
| Accept invitation to target | D | C matched identity | D for own trip | C matching pending identity | D as curator | D as operator | FE-20; PENDING not read |
| Close/delete target | D | D | A per supported state | D | D | D | FE-23; revoke effects |
| Archive/reopen/private reuse/export | D | D | C | D by default | D | D | FE-28/30/31; explicit rights |
| Draft/review/publish assigned guide | D | D | D as owner | D | A assigned scope | C policy-specific | FE-06; immutable publication |
| Restrict content by authorized policy | D | D | D | D | C assigned scope | A narrow scope | FE-05/07; no routine plan access |
| Read operational evidence | D | D | D except own safe status | D except own safe status | C own assigned content evidence | C explicit audited policy | FE-03/05/27; no raw plan payload |

* Any person who independently authenticates as a traveler may create their own trip, without privilege from staff/curator roles. The same actor in a different role is evaluated per object. Grant issuance is possible only for OPEN Trip; CLOSED owner may revoke as D06 allows, but grants should already be disabled at closure. Current grant predicate and privacy projection apply to all indirect endpoints and in-flight policy. No actor can publish a private trip publicly in the candidate scope. SEG-A–D are planner research cells; SEG-E may use viewer path only with grant, SEG-F is a separate supply research role. No product permission is derived from demographics, persona or interview participation.

## 6. End-to-end vertical slices and progressive delivery

### 6.1 Slice strategy

Each slice is a candidate demonstration with an end-to-end user or operational outcome, not a layer-only implementation milestone. The order below is dependency-directed and may be adjusted after D08-D12 review. Do not execute major implementation merely because a spec exists. Before real user pilot, all applicable critical controls and privacy/rights gates must be satisfied, including those exercised in a later synthetic slice. D02's comparative benchmark and D03's actual research can run in parallel with discovery artifacts, not as fabricated product tests.

| Slice | Outcome | Feature bundle | Walkthrough | Exit evidence / boundary | Acceptance anchors |
| --- | --- | --- | --- | --- | --- |
| VS-00 | Rights-cleared fixture and governance proof | FE-01–07,27 | Assigned curator reviews synthetic eligible V1, publishes, restricts another version/field; visitor cannot see draft/private field. | Demonstrate eligibility and access policy using synthetic data. D08 must independently approve any real source. No live ingestion or marketplace. | AS-04–06,14,24; AX-03,12 |
| VS-01 | Discover → preview → explicit copy → read | FE-08–11,15,18,26,27 + VS-00 controls | Traveler finds eligible V1, can leave with no trip, creates one independent private Trip; retries response-loss; second intentional copy distinct. | One whole committed private object, trace exact eligible version and permitted copy fields; unauthorized read denied. No forced setup. | AS-01–06,14,16; AX-01–03,06 |
| VS-02 | Copy → manual adaptation → recover → retrieve | FE-12–14,24,26; FE-13/16 timing where adopted; FE-15/18 | Move/reorder/remove items, change dates/anchor where supported, cancel, race revisions, retrieve current plan; show stale/unknown properly. | Compare saved state of A vs B and source, selected changes only; structural enforcement, no silent anchor shift or stale overwrite. Matched prototype B02/B03/B06. | AS-07–12,16–18,20,22; AX-04,07–09,11 |
| VS-03 | Controlled share → read → revoke → remove | FE-19 or FE-20,21,22,23 + base | Owner grants intended identity, viewer reads projection, wrong actor and viewer write deny, expiry/revoke/close/delete invalidate access. | Full authorization bundle including direct calls/list/error/status and race/restore behavior; no real share pilot without D11 approval. | AS-14,15,19,23,24; AX-01,04–06,10,11 |
| VS-04 | Evidence-aware planning and graceful provider failure | FE-15–18; FE-25 only if selected | Use controlled facts, overlap and missing context; change date and source; simulate provider outage then edit/retrieve. | No fake current/feasible claims; check coverage declared; text core works independently; D08 real source evidence required. | AS-09–13,20–22; AX-07–09,12 |
| VS-05 | Targeted extension and lifecycle validation | FE-28–31 only selected; FE-32 comparison | Explicit archive/reopen, private reuse, static export or offline read only when supported, otherwise safe absent; compare quick copy with setup. | Approved policy and added user value; no public publication, implicit regrant, offline write or restored deleted data. | AS-01,02,15,18–24; AX-01,02,10,11 |

VS-00–05 are proposals, not sprint commitments or actual runs. VS-03's removal and authorization controls apply already to VS-01 if private data is retained; they are not postponed until a real pilot. VS-04 may test source statuses using permitted synthetic facts while map/route functionality remains absent. VS-05 is a separate promotion gate, not required for every core release. No public real-user launch until all applicable critical controls have execution evidence and review. No dates, team size, story points or permanent technology choices inferred.

### 6.2 Candidate release sequence and go/hold gates

| Stage | Candidate output | Gate before promotion |
|---|---|---|
| Discovery (current) | D07 architecture and traceability; D08-D12 review | Source evidence gaps explicit; no major implementation or scope lock. |
| Concept and controlled prototype | Bounded guide sample, variants quick copy vs compact setup; test realistic incumbent workflows | D03/D04 fieldwork, matched D02 B01–08, D10 outcome rubric; consent and fixture disclosure. |
| Later engineering foundation | Adopted domain/feature contracts translated to API, physical schema, transaction/access and test design | D08 rights/provider feasibility, D11 security/privacy, D12 decision; no unapproved sharing/data release. |
| Internal vertical slice | VS-00–03 in controlled environment, VS-04 supported checks using fixtures | Traceable actual AS/AX results, no unresolved critical defects, explicit unsupported scope. |
| Closed pilot | Selected feature set with verified relevant content and approved policies | All applicable critical tests pass, D10 thresholds reviewed; approved retention/rights/access/failure operations; scoped pilot plan. |
| Extensions | VS-05 or deferred capabilities re-evaluated | Specific unmet job and feasibility evidence; revise affected contracts before expansion. |

## 7. Failure dependencies, degradation and operational responsibilities

A dependency failure must be classified by affected authority. Optional provider data failure is not equivalent to loss of authoritative personal plan storage. A warning is not a substitute for a failed write, and retry is not a universal fallback. The following failure matrix defines user-visible and authoritative behavior; engineering must later select mechanisms and prove these outcomes.

| FD | Dependency / condition | Affected features | Required safe behavior | Recovery / verification |
| --- | --- | --- | --- | --- |
| FD-01 | No eligible guide / empty corpus | FE-08/09/10 | No match, unavailable vs no-result distinguished; no implicit create/selection. | Relax filter, leave or alternative; AS-01/02. |
| FD-02 | Version superseded/restricted during preview/copy | FE-06/07/09/10 | Eligibility rechecked at commit; exact version or denial; no latest substitution. | Fresh preview and new deliberate intent; AS-05/06, AX-03/12. |
| FD-03 | Provider rights removed / unclear | FE-05/07/15/17/25/29/31 | Block affected fields and new use; preserve lawful unrelated edits; no prohibited cache/export. | Approved derivative policy and re-evaluation; AS-06/13/24. |
| FD-04 | Authoritative plan service unavailable | FE-10–14/19–24/26 | No false committed/current status; show unavailable or outcome unknown. Previously delivered permitted snapshot labeled old. | Reauthenticate/reconcile same operation under retention policy; AS-03/16/20. |
| FD-05 | Response lost around commit / duplicate retry | FE-03/04/10/12/19–23/26 | At most one commit per logical intent, changed key payload rejected; no fresh create on old ambiguous key. | Authorized status and safe replay; AS-03/16/18, AX-01/02. |
| FD-06 | Revision conflict / cross-trip ID | FE-02/04/12–14/23 | Reject atomically; previous committed state remains; no stale overwrite or leaked target. | Reload permitted state and explicit reapply; AS-08/17/18, AX-04. |
| FD-07 | Session switch / expired or revoked grant | FE-01/02/11/21/22/24/29 | Deny new protected requests; clear app-controlled private transient state; no stale authorization or account-cross cache. | Correct authentication or owner regrant; AS-14/15/19/20, AX-05/11. |
| FD-08 | Invitation delivery failure or forwarded invite | FE-20/21/22 | PENDING is not access; delivery not acceptance; wrong principal denied. | Revoke/reissue deliberate new grant or direct grant if approved; AS-14/15. |
| FD-09 | Missing/ambiguous local time or fixed-anchor mismatch | FE-13/16/18 | Explicit unresolved/unknown; no fabricated UTC/date; preserve fixed occurrence. | User chooses explicit timing or leaves unresolved/rejects as supported; AS-07/09/11, AX-07. |
| FD-10 | Fact stale/disagreeing or context changed | FE-15–18 | Supersede invalid check, show qualifier and verification need; no silent schedule mutation. | Re-evaluate permitted evidence or leave unknown; AS-10–12/22, AX-08/09. |
| FD-11 | Map/routing API timeout, rate limit, missing route | FE-17/25 | Scoped unavailable/insufficient evidence; text/core plan remains if authorized and available; no made-up route. | Retry allowed provider action or manual/alternate reference; AS-13/21. |
| FD-12 | Close/delete or backup restore races with access | FE-04/05/21/23/28/29/31 | Disable ordinary reads/grants as required; purge status only supported; restore reapplies tombstone/revoke rules. | Audit policy and test restoration before serving; AS-19/23, AX-01/04/10. |
| FD-13 | Research evidence missing, mixed or contrary | FE-27/32; promotion gate | No validated demand claim, no prioritization score filled, no rollout justified by test specs. | Recruit or reconsider through D03/D04/D10; INV-20. |
| FD-14 | Optional feature absent or unsupported context | FE-16/17/20/25/28–31, DF-* | Explicit unsupported/unavailable, no silent approximation and no false pass; safe core path where allowed. | Record scope decision/N/A and test denial; AS-09/13/15/20/21/23/24. |

### 7.1 Interface obligations without API or stack selection

A later interface contract must carry sufficient business context: exact version and allowed copy policy for creation, expected revision and operation identity for write, target identity and scope for access, applicable time/zone and fact evidence for checks, and safe outcome reference for reconciliation. Define meaningful distinguishable outcomes for success, no-op, rejected input, conflict, denial, pending, unknown and unavailable; the names are semantic, not HTTP codes. Error text and telemetry must not disclose hidden object existence, restricted facts or private notes. A transport response, notification dispatch or provider acknowledgment is not proof of a committed trip or accepted grant. No API route, auth vendor, framework, physical persistence or network protocol is selected.

### 7.2 Cross-cutting quality and human factors

Proposed baseline UX expectations: keyboard/touch-accessible ordering alternative, readable status labels not color alone, deterministic presentation, explicit confirmations for destructive changes and sharing, understandable Vietnamese-first research prompts with source language retained where useful, no forced precise GPS, and no compulsory AI onboarding. Validate accessibility with actual tasks and participants; platform and design system are not locked. Performance targets require actual environment, workload, provider cost, network and device assumptions; no latency SLA or throughput fabricated. Show recovery state quickly enough to avoid repeated user submission, but set measurable threshold only in later definition. Security and privacy review must cover authorization at commit and read, token secrecy, account switch, restricted fields, minimal logs, retention and restore tests; no blanket compliance certification.

## 8. Acceptance traceability

### 8.1 How to use the matrices

D07 maintains exact upstream IDs. Each row identifies responsible feature(s) and acceptance witness; the D06 Given/When/Then specification remains authoritative, including subcases. The matrices are bidirectional navigation aids, not replacement test cases. FE references that have conditional scope require explicit supported/absent decision. All AS/AX are NOT_RUN at D07. Critical tests from D06 must all pass for adopted scope; N/A requires approved rationale and safe-absence test where applicable. Count actual passes, failures, blocked, not run and N/A separately; never claim coverage equals successful execution.

### 8.2 D04 Living Guide mechanisms (10/10 mapping)

| Upstream ID | Source mechanism (D04 §11.1) | Responsible features | Acceptance / outcome anchor |
| --- | --- | --- | --- |
| LG-01 | Browse a small curated set with length, area, pace, review context | FE-08, FE-09, FE-32 | AS-01,02; B01/O-02 |
| LG-02 | Preview structured ordered activities with constraints and source context | FE-09, FE-15, FE-18 | AS-02,04,11,12; B01/B02/O-04 |
| LG-03 | Create independent editable trip from selected guide version | FE-03, FE-04, FE-10, FE-30 | AS-03–06,24; B02/B06/O-03,11 |
| LG-04 | Edit dates, ordered activities, fixed/optional choices and pace manually | FE-12, FE-13, FE-14, FE-16, FE-18, FE-32 | AS-07–09,17,18,22; B03/O-05,06,13 |
| LG-05 | Show selected fact provenance/status and simple known-conflict warnings | FE-15, FE-16, FE-17, FE-18, FE-25 | AS-10–13,21,22; B04/O-07–09,15 |
| LG-06 | Private trip ownership, explicit authorized view share and revocation | FE-02, FE-19, FE-20, FE-21, FE-22, FE-23 | AS-14,15,19,23; B05/O-10,11 |
| LG-07 | Retrieve current plan, next activity, supported navigation handoff | FE-11, FE-24, FE-25, FE-26, FE-29 | AS-13,16,19–22; B07/O-12,13 |
| LG-08 | Show source version/change context; no silent update | FE-06, FE-07, FE-10, FE-12, FE-14, FE-18, FE-23 | AS-05–07,12,17,22,23; B06/O-06,11 |
| LG-09 | Low-friction entry and escape to existing workflow | FE-08, FE-09, FE-14, FE-27, FE-32 | AS-01,02,18; B08/O-14 |
| LG-10 | Original curated content review process | FE-05, FE-06, FE-07, FE-27, FE-30 | AS-04–06,24; D08/O-16 |

### 8.3 D05 opportunities (10/10 mapping)

| Upstream ID | Source opportunity (D05 §9) | Responsible features | Validation / acceptance anchor |
| --- | --- | --- | --- |
| OP-01 | Relevant, bounded discoverability | FE-06, FE-08, FE-09, FE-32 | T01,T07; B01; AS-01,02 |
| OP-02 | Structured preview and independent reuse | FE-03, FE-07, FE-09, FE-10, FE-15 | T02,T09; B02,B06; AS-03–06 |
| OP-03 | Adapt with low rework and explicit anchors | FE-12, FE-13, FE-14, FE-16, FE-18, FE-32 | T03,T09; B03,B06; AS-07–09,17,18 |
| OP-04 | Evidence-aware facts and practical checks | FE-15, FE-16, FE-17, FE-18, FE-25 | T04,T07; B04; AS-10–13 |
| OP-05 | Bounded sharing and common understanding | FE-02, FE-19, FE-20, FE-21, FE-22 | T05,T09; B05; AS-14,15,19 |
| OP-06 | Retrieval and practical handoff | FE-11, FE-24, FE-25, FE-26, FE-29 | T06; B07; AS-13,16,20,21 |
| OP-07 | Selective change recovery | FE-12, FE-13, FE-14, FE-18, FE-22, FE-24, FE-26 | T03–06,T09; B03–07; AS-07,12,16–18,22 |
| OP-08 | Agency and low-friction adoption | FE-08, FE-09, FE-14, FE-27, FE-32 | T08; B08; AS-01,02,18 |
| OP-09 | Ownership and deliberate closure | FE-02, FE-05, FE-10, FE-21, FE-23, FE-28, FE-30, FE-31 | T09; B05,B06; AS-03–06,19,23,24 |
| OP-10 | Sustainable curated guidance | FE-05, FE-06, FE-07, FE-27, FE-30 | T07,H12; D08/D09; AS-04–06,24 |

### 8.4 D06 business invariant ownership (20/20 mapping)

Source basis is preserved verbatim in the Basis column (INH/PROP/GATE). The source requirement text below is the exact D06 invariant, not a new user-approved commitment.

| ID | D06 invariant | Basis | Enforcing features | Acceptance witness |
| --- | --- | --- | --- | --- |
| INV-01 | Browsing/preview does not create a Trip, grant access or publish private data without explicit intent. | INH/PROP | FE-08, FE-09, FE-10, FE-27, FE-32 | AS-01,02,03 |
| INV-02 | An accessible Trip has exactly one independent owner; source guide and other Trips never share mutable itinerary fields. | INH | FE-02, FE-10, FE-11, FE-12, FE-30 | AS-03–06,08,14,24 |
| INV-03 | Create uses one exact authorized copy-eligible version and a deny-by-default reusable field policy; new IDs, no inherited grants/private fields. | INH/PROP | FE-05, FE-06, FE-07, FE-09, FE-10, FE-30 | AS-03–06,24; AX-03 |
| INV-04 | Published content snapshot is stable; availability/rights are separately mutable; no silent latest-version substitution or automatic merge. | INH/PROP | FE-06, FE-07, FE-09, FE-10, FE-18 | AS-05,06; AX-03,12 |
| INV-05 | Source restrictions block prohibited new use; derivative retention follows explicit rights; unrelated lawful personal edits are not silently erased. | INH/GATE | FE-05, FE-07, FE-15, FE-18, FE-25, FE-29, FE-30, FE-31 | AS-06,13,24; AX-03,12 |
| INV-06 | Every accessible day/item belongs to exactly one Trip hierarchy; sequence unique and deterministic; no orphan/cross-trip mutation. | PROP | FE-04, FE-10, FE-11, FE-12 | AS-07,08,17 |
| INV-07 | Fixed commitments change only through explicit owner intent; date/zone/length edits preserve anchors or show unresolved mismatch/reject. | INH/PROP | FE-12, FE-13, FE-14, FE-16, FE-18 | AS-07,09,22 |
| INV-08 | Undated, unscheduled and ambiguous temporal inputs remain explicit; no invented instant, timezone, date, duration or zero default. | INH/PROP | FE-13, FE-15, FE-16, FE-17 | AS-09,10,11; AX-07 |
| INV-09 | Fact assertion, user intent and editorial suggestion are distinguishable; provenance, applicability, freshness, agreement and rights govern claims. | INH/PROP | FE-05, FE-07, FE-15, FE-17, FE-18, FE-25 | AS-10–13,21,22; AX-08,09 |
| INV-10 | Known conflict never marked clear; missing/unsupported evidence never proof of conflict or feasibility; checks tied to actual context/revision. | INH/PROP | FE-12, FE-16, FE-17, FE-18 | AS-07,10–13,22; AX-07–09 |
| INV-11 | Private-by-default access; server authorization on every protected read/list/mutation and child reference; viewer cannot write; no implicit public/bearer-link access. | INH/PROP | FE-01, FE-02, FE-11, FE-19, FE-20, FE-21, FE-22, FE-23 | AS-08,14,15,19,23,24; AX-05,06,11,12 |
| INV-12 | Effective grant matches intended authenticated identity, current lifecycle, state and expiry; revoke/close/delete block future authorized reads and writes. | INH/PROP | FE-02, FE-19, FE-20, FE-21, FE-22, FE-23, FE-28, FE-29 | AS-14,15,19,23; AX-01,04,05,10 |
| INV-13 | Grant and copy do not confer wider provider/creator/recipient rights than underlying policy or reveal private metadata. | INH/PROP | FE-02, FE-05, FE-07, FE-09, FE-10, FE-15, FE-19, FE-20, FE-22, FE-30, FE-31 | AS-04,06,14,19,24; AX-06 |
| INV-14 | Supported mutations are atomic, authorized at commit, and based on expected current revision; stale writes never silently overwrite. | PROP | FE-03, FE-04, FE-10, FE-12, FE-13, FE-14, FE-18, FE-19, FE-20, FE-21, FE-23, FE-26 | AS-03,08,16–18,22,23; AX-03,04,09 |
| INV-15 | One logical operation commits at most once; retries distinguish committed, rejected, pending and unknown; intentional distinct copies permitted. | PROP | FE-03, FE-04, FE-10, FE-14, FE-19, FE-20, FE-21, FE-26 | AS-03,15–19; AX-01,02 |
| INV-16 | Canceled unsubmitted edit leaves confirmed state unchanged; post-submit cancellation does not falsely promise rollback. | PROP | FE-04, FE-14, FE-26 | AS-16,18 |
| INV-17 | Provider or network failure does not produce fabricated data, false save or false current state; editor degrades within supported contract. | INH/PROP | FE-11, FE-14, FE-15, FE-17, FE-18, FE-24, FE-25, FE-26, FE-29 | AS-13,16,20,21; AX-08,11 |
| INV-18 | Sharing/closure/reuse never automatically publishes private trip; later reuse requires explicit sanitized and rights-reviewed operation. | INH/PROP | FE-02, FE-21, FE-23, FE-28, FE-30, FE-31 | AS-19,23,24; AX-04,10 |
| INV-19 | Protected data and operational records are minimized; cache, deletion, backup and retention effects documented and approved before release. | INH/GATE | FE-01, FE-02, FE-03, FE-05, FE-07, FE-21, FE-23, FE-25, FE-27, FE-28, FE-29, FE-30, FE-31 | AS-06,19,20,23,24; AX-01,02,10,11 |
| INV-20 | Integrity tests and research evidence are separate; no untested capability, fabricated interviews, or unsupported live/AI claim presented as verified. | INH | FE-08, FE-09, FE-15, FE-17, FE-24, FE-27, FE-32 | All AS/AX status records; D03/D04/D10 distinct |

### 8.5 AS-01–24 crosswalk (one-to-one D05 EC mapping)

Class is read directly from the D06 AS/EC table: C critical, F functional, D conditional (including combined classes). The witness is what later tests must capture, not a reported result. Use D06 F0 fixture and exact full scenarios; this compact table does not weaken or replace their expected outcomes.

| D06 scenario / D05 edge / class | Features | Evidence witness / assertion | Scope treatment | Execution |
| --- | --- | --- | --- | --- |
| AS-01 / EC-01 / F | FE-08, FE-09, FE-32 | No-match vs unavailable; verify no trip/grant/create event before/after. | Discovery | NOT_RUN |
| AS-02 / EC-02 / F | FE-08, FE-09, FE-27, FE-32 | Preview-and-exit fixture; state remains unchanged, no forced create or success event. | Discovery | NOT_RUN |
| AS-03 / EC-03 / C | FE-03, FE-04, FE-07, FE-10, FE-26 | Fault injection before/after commit, concurrent identical keys, changed payload, deliberate new key; compare trip counts/IDs/owner and safe result. | Core copy; critical | NOT_RUN |
| AS-04 / EC-04 / C | FE-02, FE-05, FE-06, FE-09, FE-10, FE-15 | Compare serialized preview and persisted copy against allowlist; private/unclassified absent, no inherited grants. | Core copy; critical | NOT_RUN |
| AS-05 / EC-05 / C | FE-04, FE-06, FE-07, FE-09, FE-10, FE-18 | Publish V2 while V1 preview/copy; verify eligibility, exact source version, unchanged A/B/V1 across edit/publish. | Core copy; critical | NOT_RUN |
| AS-06 / EC-06 / C/D | FE-05, FE-07, FE-10, FE-15, FE-18, FE-30 | Policies A/B from D06; compare allowed/restricted derivative values and unrelated edits; rights gate and race proof. | Critical safe restriction; derivative variant conditional D08 | NOT_RUN |
| AS-07 / EC-07 / C/F | FE-04, FE-12, FE-13, FE-14, FE-16, FE-18 | Dated anchor/shortening fixture, preview/cancel/commit; compare original occurrence, hierarchy and invalidated facts. | Timing candidate; critical when supported; safe absence | NOT_RUN |
| AS-08 / EC-08 / C | FE-02, FE-04, FE-10, FE-12 | Reorder/remove/move; stable IDs, deterministic sequence, cross-trip ID rejection and no partial or orphan. | Core editing; critical | NOT_RUN |
| AS-09 / EC-09 / C | FE-13, FE-15, FE-16 | Undated and named-zone fixture incl ambiguous/nonexistent time and unsupported cross-zone; compare explicit state, no fabricated instant. | Temporal semantics critical; multi-zone conditional | NOT_RUN |
| AS-10 / EC-10 / C | FE-15, FE-16, FE-17, FE-18 | Known overlap, closure if supported, adjacent non-overlap; scoped result/evidence and unresolved acknowledgment. | Applicable timing/fact rules critical; CH-03 gated | NOT_RUN |
| AS-11 / EC-11 / C | FE-13, FE-15, FE-16, FE-17, FE-18 | Remove hours/duration/route bound, retain known pair; no zero or global clear, unknown separately. | Honest uncertainty critical; checks conditional | NOT_RUN |
| AS-12 / EC-12 / C | FE-07, FE-15, FE-17, FE-18 | Contradictory/estimate/stale assertions and new date; check qualifiers, old result superseded, unrelated edit unchanged. | Fact display critical; refresh/provider conditional | NOT_RUN |
| AS-13 / EC-13 / C/D | FE-05, FE-07, FE-12, FE-15, FE-17, FE-18, FE-24, FE-25, FE-26 | Inject timeout/rate limit/no route/restriction; text fallback, permitted cache only, edit still commits if core available. | Critical safe absence; provider variant conditional | NOT_RUN |
| AS-14 / EC-14 / C | FE-01, FE-02, FE-11, FE-19, FE-20, FE-21, FE-22 | Owner/viewer/outsider/wrong invite; direct read/write/list/count/error/status tests incl nested note. | Private access critical; invitation variant conditional | NOT_RUN |
| AS-15 / EC-15 / C/F | FE-02, FE-03, FE-19, FE-20, FE-21, FE-22 | Controlled clock, wrong identity, expiry, revoke/reissue and accept once; direct grant variant if invites absent. | Sharing critical; selected issuance path | NOT_RUN |
| AS-16 / EC-16 / C | FE-03, FE-04, FE-12, FE-14, FE-24, FE-26 | Inject loss before send/during/after commit; distinguish operation states, reconcile same key, compare revision. | Write reliability critical | NOT_RUN |
| AS-17 / EC-17 / C | FE-04, FE-12, FE-14, FE-26 | Two clients at R1, first R2, stale second rejects; explicit reload/reapply R3 if supported; unrelated trip unchanged. | Concurrency critical | NOT_RUN |
| AS-18 / EC-18 / C/F | FE-03, FE-04, FE-14, FE-26 | Cancel before send vs after uncertain submit; no mutation vs reconcile; explicit inverse only if offered. | Cancellation integrity critical | NOT_RUN |
| AS-19 / EC-19 / C | FE-01, FE-02, FE-03, FE-21, FE-22, FE-23, FE-24, FE-29, FE-31 | Revoke then old URL/read/write/list/status/cache and in-flight policy; deny new reads, document previously delivered limit. | Access critical; cache/export conditional | NOT_RUN |
| AS-20 / EC-20 / D | FE-01, FE-05, FE-11, FE-24, FE-26, FE-29 | Disconnect and account context; online unavailable/old label; approved offline variant cache policy and stale snapshot. | Safe online behavior; offline conditional | NOT_RUN |
| AS-21 / EC-21 / F/D | FE-05, FE-15, FE-24, FE-25 | Unknown place/invalid external map; authorized human-readable reference, no fabricated pin/GPS. | Text fallback; map conditional | NOT_RUN |
| AS-22 / EC-22 / F/C | FE-04, FE-12, FE-13, FE-14, FE-18, FE-22, FE-24 | Change selected unavailable stop/shared commitment; unaffected anchor/B retained, affected checks invalidated, viewer reads current projection. | Edit critical; viewer/check variant as scoped | NOT_RUN |
| AS-23 / EC-23 / C | FE-02, FE-03, FE-04, FE-05, FE-21, FE-23, FE-28, FE-29 | Cancel close, then explicit close/delete; stale edit/old viewer denies; no regrant, purge status only supported. | Removal and lifecycle critical; archive/reopen conditional | NOT_RUN |
| AS-24 / EC-24 / C/D | FE-02, FE-05, FE-07, FE-10, FE-23, FE-30, FE-31 | Attempt public publish, no side effect; optional private reuse sanitization/rights/new IDs/no inherited grants. | Public-publish denial critical; reuse conditional | NOT_RUN |

### 8.6 AX-01–12 crosswalk (additional D06 contract-level subcases)

| AX ID / D06 focus | Parent AS (D06) | Features | Evidence witness | Execution |
| --- | --- | --- | --- | --- |
| AX-01 — Idempotency key reuse after target deletion or loss of authority | AS-03,19,23 | FE-02, FE-03, FE-10, FE-21, FE-23, FE-26, FE-30 | Replay old operation after delete/loss of authority; no resurrection/duplicate/private result. | NOT_RUN |
| AX-02 — Old retry beyond supported dedupe horizon | AS-03,16 | FE-03, FE-05, FE-26 | Controlled dedupe expiry; no silent new mutation, safe authorized resolution or explicit new intent. | NOT_RUN |
| AX-03 — Source restriction races with create | AS-05,06 | FE-04, FE-05, FE-06, FE-07, FE-10 | Race copy and source withdrawal under authoritative policy; no unauthorized new derivative. | NOT_RUN |
| AX-04 — Owner close races with stale edit | AS-17,23 | FE-04, FE-12, FE-14, FE-21, FE-23, FE-28 | Race close and stale edit; serialized outcome, no reopened state/orphan grant. | NOT_RUN |
| AX-05 — Viewer grant expires at boundary while list/detail requested | AS-14,15,19 | FE-02, FE-19, FE-20, FE-21, FE-22 | Exact expiry clock boundary for list/detail; no stale positive metadata. | NOT_RUN |
| AX-06 — Private note included in projected item response | AS-04,14 | FE-02, FE-09, FE-10, FE-11, FE-22 | Nested owner-private note in viewer/copy projection; no exposure absent explicit authorized scope. | NOT_RUN |
| AX-07 — Adjacent half-open intervals and actual zero point marker | AS-10,11 | FE-13, FE-16, FE-17 | Equal interval endpoints, true zero point, missing duration; no invented overlap or zero. | NOT_RUN |
| AX-08 — Date-sensitive fact expires without Trip revision change | AS-12 | FE-15, FE-16, FE-17, FE-18 | Advance controlled clock without trip edit; prior result superseded on next relevant read/check. | NOT_RUN |
| AX-09 — Provider assertion correction while owner edits title | AS-12,17,22 | FE-04, FE-12, FE-15, FE-18 | Source correction races owner title edit; preserve title/anchor, no false trip revision increment. | NOT_RUN |
| AX-10 — Restore from backup after deletion | AS-23 | FE-02, FE-05, FE-21, FE-23, FE-28, FE-29 | Restore controlled backup after deletion; reapply approved tombstone/revoke policy before serving. | NOT_RUN |
| AX-11 — Account switch or logout on same client | AS-19,20 | FE-01, FE-02, FE-11, FE-22, FE-24, FE-26, FE-29 | Logout/switch accounts; app-controlled prior trip/note/token not accessible. | NOT_RUN |
| AX-12 — Catalog listing after source restriction | AS-06,14 | FE-02, FE-05, FE-07, FE-08, FE-09, FE-15, FE-25 | Restrict source then catalog listing/detail; no leaked metadata beyond allowed public policy. | NOT_RUN |

### 8.7 Evidence collection protocol and denominator discipline

Use D06 synthetic F0: reviewed G/V1, V2 draft/publication, restricted field, independent A/B trips with U1/U2, intended U3, outsider U4 and curator C1. Controlled clock and revision R1/R2, allowed/restricted policy variants, fixed and unscheduled events, known overlap/non-overlap and missing/stale/conflicting assertions. Record exact scope/policy version. Fault injection and concurrent operations are essential for uncertain commit and authorization races. A UI demo alone is inadequate: test authoritative read/list/detail/write/status/projection and persisted state. Test unsupported options via safe denial where applicable. Do not test actual customer credentials, private receipts or real third-party data without approval.

Record per scenario: case/subcase ID; feature IDs; invariant IDs; adopted source versions; fixture; supported/unsupported scope; actor and starting state; exact action; expected result; actual result; revision and grant state before/after; evidence reference; outcome PASS/FAIL/BLOCKED/NOT_RUN/N/A; approved rationale for N/A; defect and retest evidence. Denominator = applicable critical cases/subcases after approved scope review; zero denominator is N/A, not 100%. Any applicable critical failure blocks pilot. Current table contains no executed results and no pass rate.

D02/D03/D04/D05 user tests stay independent of AS/AX. Use the existing 8–12 participant formative comparison proposal only after fieldwork and review; matched tasks, comparable content, counterbalanced order and actual incumbent. Report raw eligible attempts and failures, elapsed time for matched successes with failed attempts separately, corrections, source comprehension, user agency and safe sharing. The D02 80% core success, 25% matched-time improvement, 80% comprehension and 100% critical integrity are candidate thresholds for D10; the critical integrity gate is distinct from preference or comparative value. No claim of actual benefit from feature presence or coverage. B01–08, H01–12 and T01–09 are pending research/test anchors, not status PASSED.

### 8.8 Hypothesis and outcome handoff (research, not implementation backlog)

| Research hypothesis group | Candidate features | Outcome / next test | Disconfirmation / decision |
| --- | --- | --- | --- |
| H01/H02/H09; T01–03 | FE-08–14,32 | O-01–06,13; B01–03/06; reference fit, re-entry, anchor preservation and effort | If blank/current workflow better, revise wedge or setup; not a mandate for feature expansion. |
| H03/H06; T05 | FE-19–23 | O-10,11,15; B05; recipient comprehension, current view, separate access checks | If sharing job mostly financial or existing chat sufficient, narrow sharing UI, never weaken privacy. |
| H04/H08; T04/T07 | FE-15–18,25 | O-07–09,15; B04; status comprehension and scoped known conflicts; local context | If sources adequate or data infeasible, reduce provider scope or revise content; retain explicit unknowns. |
| H10; T06 | FE-24–26,29 | O-12,13; B07; retrieval under controlled network and change | If connectivity/current tools sufficient, defer persistent offline; no claim offline already supported. |
| H05/H07/H11; T08 | FE-08,09,12,27,32 | O-14,15; B08; compare segments and incumbent net benefit | No winner without evidence; keep satisfied-tool/no-plan counterexamples. |
| H12; T07 | FE-05–07,27,30 | O-16; separate curator interviews and D08/D09 rights/cost/coverage | If sustainable supply infeasible, change source strategy or hold product. |
| T09; all actors | FE-01–07,10–14,19–23,26–29 | O-11; AS/AX applicable suite | Any critical failure blocks pilot; no tradeoff against conversion. |

## 9. Scope recommendation without MVP freeze

### 9.1 Candidate minimum useful architecture

The proposed small demonstration comprises bounded original/rights-cleared guides, read-only discovery and exact preview, independent private copy, manual ordered edit (with an explicit timing policy), honest provenance/unknown display, current committed read, operation reconciliation and appropriate removal/access policy. Controlled owner/viewer share is part of the inherited direction and a candidate core bundle, not a standalone shortcut. The exact grant issuance, timing/check coverage, client form, content corpus, real data policy and launch scope require decisions. If D10 selects an earlier private-only prototype, record that sharing is untested/absent and do not describe it as completion of the full inherited guide-to-share product journey.

Conditional features: external provider-based checks/map/handoff, invitation delivery, persistent offline read, archive/reopen, private reuse/export, and multi-zone expansion (DF-09 is deferred until separately promoted). Simple date and overlap behavior is a candidate tied to actual timing inputs; CH-06 is a required structural write rule. No provider is required for core copy/edit. No RICE scores, implementation budget, fixed launch date or monetization gate invented. Controls are mandatory for their applicable scope, even when user-visible functionality is reduced. This is a proposed scope decomposition for D10, not a signed MVP.

### 9.2 Decision register

| ID | Proposed decision | Basis / resolution |
| --- | --- | --- |
| D07-DEC01 | Eight logical modules and 32 feature responsibilities; not services | D06 aggregate boundaries; later engineering chooses implementation. |
| D07-DEC02 | Separate core candidate, conditional and deferred capabilities; controls apply by scope | D01/D02/D06; D10 review, no MVP approval. |
| D07-DEC03 | Read-only discovery/preview with explicit create and valid exit | D05 TB-01–04; D10 compare variants. |
| D07-DEC04 | Use D06 independent copy, exact version, deny-by-default rights | INH/PROP; D08 policy and acceptance before release. |
| D07-DEC05 | Retain D06 proposed single owner/viewer model and direct-grant alternative | D06-DEC03; H03/H06/T05, D11 identity proof, D10 scope. |
| D07-DEC06 | Co-release revocation/removal and identity checks with sharing | INH/PROP; D06-DEC04 and AS-14/15/19/23; approve closure UI policy. |
| D07-DEC07 | Evidence/check authority separate from plan mutation; no global feasible label | D06-DEC06/07; D08 fact and check feasibility. |
| D07-DEC08 | Candidate trip-wide revision, safe operation retry and visible unknown state | D06-DEC08; later engineering verify races and dedupe retention. |
| D07-DEC09 | Online-only initial read/write candidate; text-first, optional map/offline read | D06-DEC09; H10/T06, D08/D10/D11 may revise. |
| D07-DEC10 | Use vertical slices and complete release bundles rather than horizontal feature parity | D01/D05/D06; review sequence after feasibility and fieldwork. |
| D07-DEC11 | Acceptance crosswalk is planning coverage only; no test pass or demand claim | INV-20; execution and primary research later. |
| D07-DEC12 | No technology stack, physical schema/API, implementation, dates or ecosystem priority change | Foundation and user request; D08–D12 gates. |

## 10. Risk, open gates and downstream handoff

### 10.1 Open dependency and release risks

| Risk | Affected capability | Required evidence or action | Proposed accountable role |
|---|---|---|---|
| Rights-cleared content and derivative policy absent | FE-05–10,15,17,25,29–31 | D08 field-level rights, attribution, retention and withdrawal matrix; block affected imports/exposure | Product owner + content/rights reviewer |
| Relevant corpus too costly or limited | FE-06,08,09 | D03 curator research, D08 coverage, D09 effort/cost scenarios; no fake throughput | Product/content lead |
| Identity resolution / token safety inadequate | FE-01,02,19–22 | D11 threat model, effective authorization boundary, safe denial and clock/race tests | Engineering/security role |
| Storage/outcome ambiguity or race | FE-03,04,10,12–14,23,26 | Later engineering atomicity/isolation/dedupe proof, fault injection, retention horizon | Engineering role |
| Date semantics insufficient or misunderstood | FE-13,16,17 | D10 supported timing and scenario set; named zone/anchor proof | Product/engineering roles |
| Provider fact/check overclaim | FE-15–18,25 | D08 contextual evidence policy and coverage; explicit unsupported states; no universal readiness | Data/content and product roles |
| Offline and revocation trade-off | FE-21,24,29,31 | D08 rights, D11 cache and restore policy; T06 evidence; explicit limits | Security/data/product roles |
| Privacy retention and removal unapproved | FE-05,23,28–31 | Approve account/backup/log/export/purge policy and user disclosure; block real data pilot | Product + privacy/security reviewer |
| Incumbent or no-plan alternative sufficient | FE-08–14,32 | D03/D04 evidence and D10 B01–08 matched task results; reconsider product wedge | Product/research role |
| Scope/architecture inflation | All | Keep logical modules independent of deployment, defer parity features, no new services without justified consumers | Product owner |

Roles are proposed accountability, not assigned people or proof of review. No unresolved critical control may be waived by a favorable commercial estimate. Avoid introducing shared user data or services with other ecosystem projects absent a separate documented decision.

### 10.2 Handoff packages

| Destination | Required D07 handoff | Exit question |
|---|---|---|
| D08 Data Sources, Licensing & API Feasibility | FE-05–09,15–18,25,29–31; R-01/03/06/08, FD-02/03/10/11; D06 fact and copy contracts | Which source/field operations (retrieve, display, copy, store, cache, derive, refresh, share, export, withdraw) are permitted and affordable? What scope works without live provider? |
| D09 Business Model Exploration | FE-06–09 curator costs, FE-19/20 delivery burden, conditional provider/retention cost, deferred commercial functions | What sustainable supply and cost model exists; what willingness evidence supports monetization? No pricing frozen. |
| D10 MVP Scope & Success Criteria | FE catalog/tiers, R bundles, slices, AS/AX, LG/OP/H/T/B/O mappings | Which exact supported variants, task metrics, comparison and critical cases are adopted? Record safe absence and release criteria. |
| D11 Risk Assessment | Failure matrix, actor matrix, rights/retention/restore, race/operation state, private data boundaries | Who owns each risk, controls and evidence? Threat review, test plan, residual risks and blocking gates. |
| D12 Phase 0 Review | D07 decisions, source hashes and remaining research/feasibility gaps | Approve/amend/reject proposal and ecosystem priority; do not equate documentation with validation. |
| Later product/engineering phases | Adopted contracts, module responsibility and dependency DAG | Design information architecture, physical schema/API/error contracts, implementation boundaries, transactions, security and actual test artifacts only after review. |

### 10.3 D07 exit and audit record

Delivered: capability map and functional decomposition; module boundary and interaction contracts; detailed feature catalog, logical dependency graph and co-release gates; actor/action matrix; end-to-end vertical slices and progression; failure dependencies; scope tiers and deferred register; full upstream acceptance mappings. D07 document drafting is complete subject to review. Primary fieldwork and comparator runs remain pending. No implementation repo inspected, code written, API or stack chosen, MVP or feature priority approved, deployment or test executed. Synthetic fixture descriptions are test plans only. The original D01–D06 and Foundation are unchanged. Product approval remains D12; this is one of twelve planned Discovery artifacts, not percentage of product completion.

## 11. Source register and reproducibility

All files below were opened directly in the current project and relevant sections/ID tables inspected. Section references throughout this document identify the basis. No new external product fact is introduced; D02's research findings remain secondary documented claims, not revalidated at D07. Hashes identify exact input bytes; they are not evidence of empirical validation. No source file is modified.

| Source | File | SHA-256 |
| --- | --- | --- |
| D01 | TRIP-D01_Product_Charter_v0.1.md | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| D02 | TRIP-D02_Market_Competitor_Research_v0.1.md | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| D03 | TRIP-D03_Target_Users_and_Personas_v0.1.md | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| D04 | TRIP-D04_User_Problems_and_JTBD_v0.1.md | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| D05 | TRIP-D05_Travel_Journey_Mapping_v0.1.md | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| D06 | TRIP-D06_Living_Guide_Product_Model_v0.1.md | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| Foundation | phucs-ecosystem-foundation-v0.1.md | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |

Recommended repository path: `docs/00-discovery/TRIP-D07_Feature_Architecture_v0.1.md`.

Document validation: source ID sets and counts checked; FE prerequisite IDs checked and topologically sorted; acceptance mapping includes all listed upstream IDs. Markdown table widths and fenced source blocks are checked in the authoring environment. Mermaid diagrams are source only, not rendered in target application. This is static document QA, not product testing.
