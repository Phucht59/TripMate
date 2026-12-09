# TripMate | MVP Scope & Success Criteria

| Field | Value |
| --- | --- |
| Artifact | TRIP-D10 |
| Version | 0.1 |
| Prepared | 2026-11-30 |
| Phase | 0 — Product Discovery |
| Status | Proposed personal MVP baseline; implementation and empirical acceptance NOT_RUN; D12 approval pending |
| Inputs | Ecosystem Foundation, D01–D09 and ADD01 v0.1 (snapshot manifest in Appendix C) |
| Decision requested | Review bounded MVP, resource gates and acceptance plan; no implementation, spending or public release authorized |
| Downstream | D11 Risk Assessment; D12 Phase 0 Review & Approval; product/design and engineering after priority gate |

## Executive summary

Recommend a **private, local Living Guide planner**: discover a small curated catalog, preview an exact guide version, explicitly create an independent Trip, modify ordered days and activities, retrieve the committed plan and grant/revoke view access to an intended local identity. A single authoritative local application and store should support this journey without paid APIs, required cloud, external map assets or public deployment. This preserves the Foundation G5 direction without promising remote access or travel-away-from-host availability. The owner-established VND 0 incremental cash boundary, personal/private intent and local-first direction are effective. Exact scope, topology, content, timing policy and thresholds are proposals.

Recommend 24 Must feature contracts at bounded depth, two Should candidates (external navigation handoff and a matched-workflow variant), zero Could features committed to MVP, six Won't-now contracts. The Must count includes foundational controls, not 24 screens or services. Preserve all 20 business invariants. Use direct local identity-bound view grants instead of invitations; single-zone/undated planning, manual edit and deterministic anchor/overlap checks; text-first location information; no external opening-hours/routing checks. A curator-reviewed local batch is sufficient; no CMS, distributed pipeline or global data platform. Deliver a reproducible, rights-cleared original/eligible corpus, data quality checks, provenance and versioned releases.

Technical acceptance requires actual end-to-end evidence, no critical integrity/privacy/rights violation, no-charge configuration, reproducible setup and restore, and fit on measured existing hardware. Personal usefulness is separate: a documented owner case and matched task; optional consented volunteers provide formative evidence, not market validation. D02's 80% task success, 25% effort improvement and 80% source comprehension are directional comparison targets, not observed results or statistical launch KPIs. Appendix B retains all 72 AS/AX/DAT/ZT scenario IDs with explicit supported and absent variants. No implementation, interview, hardware test, provider account audit or dataset clearance has occurred in this work.

## 1. Decision authority and source reconciliation

**USER** = established personal project, VND 0 incremental spend, local-first, no present commercial/public release (ADD-01–04). No new hardware, paid API, hosting, domain, store membership or automatically billable dependency. Existing electricity, equipment, time and entitlements are resource costs; no zero-total-cost claim. **INH** = inherited baseline obligation; preserve D06's distinction between inherited, proposed and gated detail. **PROP** = D10 design recommendation, not owner approval. MUST/SHOULD below are candidate scope/acceptance language conditional on adoption. **GATE** = missing prerequisite. **NOT_RUN** = no evidence; **UNSUPPORTED** = explicitly absent capability, never a test pass; **BLOCKED** = prerequisite not satisfied.

Precedence: current user instruction and ADD01; compatible Foundation and D01–D08; D09 resource strategy; D10 proposal. No silent rewrite or waiver. Foundation TRIP-001 discovery and TRIP-002 dependency on TRIP-001 plus G4 or explicit priority review remain. One major implementation track at a time, separate project data. No implementation authorization, delivery date, public release or technology stack selection.

| Source | Anchor and inherited material | D10 treatment |
| --- | --- | --- |
| Foundation | §3,5,7–9; G5 guide → independent copy → edit → controlled share | Keep G5 and priority gate; local sharing proposed, remote limitation explicit |
| D01 | §5–10 core mechanism, guardrails and draft metrics | Keep; supersede commercial framing per ADD01 |
| D02 | §4.4,7–10 B01–08, competition and 80/25/80 draft targets | Free matched alternative, not market advantage or paid parity |
| D03 | §2–9,12 SEG-A–F, H01–12, consent and research protocol | Unvalidated; optional smaller owner/volunteer study under ADD-05; no invented scores |
| D04 | §2–11 CJ-01, LG-01–10, T01–09, PP/O/JTBD | Measure actual task and correctness; no assumed problem ranking |
| D05 | §3–10 JY/TB, OP-01–10, EC-01–24 | Local journey, safe absence and recovery |
| D06 | §3–13 entities, temporal/permission, INV-01–20, AS/AX | Keep invariants; select limited timing and grant variants; privacy/rights gates remain |
| D07 | §2–8 FE-01–32, M-01–08, R-01–09, VS-00–05 | Select dependency-complete scope, not service-per-module |
| D08 | §5–11 field rights, DAT-01–18 and A/B/C/D paths | Original/eligible local data, no paid C; no geographic quality claims |
| D09 | §1–9 ZC/BUD/HW/ZT, RZ-00–07, resource profiles | Binding budget; propose capacity and no-fee gates; no service selection |
| ADD01 | §1–4 ADD-01–10, overlays and D12 handoff | Apply effective constraints, distinguish research/gate proposals from approvals |

External pricing/terms research is not repeated: D08/D09 source registers are historical documentary evidence, not present account entitlements. The selected default requires no runtime provider. The attached input snapshots were directly inspected; Appendix C records their actual bytes. No source file has been edited.

## 2. Candidate MVP profile P0-L and non-goals

| Dimension | Proposed boundary | Limitation |
| --- | --- | --- |
| Actor | Owner planning a short independent city trip; existing local Viewer, assigned Curator/Operator | SEG-A–F not validated; local distinct principals, not UI role toggle |
| Geography | One urban area; Kuala Lumpur a possible example, not selected | No SEA-wide coverage claim |
| Catalog | 1–2 original/rights-cleared guides, initial experiment capped around 20–50 relevant places; fewer acceptable if useful | No global data ingestion; synthetic v1/v2 fixtures separate |
| Trip | Design for 3–7 days; undated/single-day supported; propose max 14 days and 100 items per trip | Input caps for review, not empirical limits; reject rather than silently truncate |
| Timing | Undated order-only; one named IANA zone per dated Trip; UNSCHEDULED, FLEXIBLE_LOCAL, unambiguous FIXED_LOCAL; FIXED_INSTANT only with explicit unambiguous instant within supported context | Unsupported cross-zone/DST ambiguity rejected or retained explicitly unknown; no automatic conversion |
| Runtime | Single authoritative local application/store, loopback default; two client sessions same host | External egress denied after setup; local IPC allowed; no access while host stopped |
| Client | Responsive desktop browser candidate; exact client/backend/database open | Phone/LAN/native deferred pending separate review |
| Sharing | Direct view grant to existing authenticated local identity; explicit expiry or explicitly chosen no-expiry | No invite token, email/SMS, public link or actual remote access promise |
| Data | Eligible durable local projection, source policy, text place references and selected structured facts | No required commercial enrichment, external hours or route calculation |
| Evaluation | Synthetic deterministic tests; one documented owner case after rights/privacy gates; optional 2–4 consenting volunteers | No market demand claim |

P0-L is the proposed full core MVP. P0-F denotes an earlier fixture-only checkpoint without full sharing; not a completed G5. P0-R denotes a possible later private LAN/phone access experiment, not the default. Local-first is not offline synchronization. If the owner requires away-from-host travel use, this profile is insufficient and must be revised before declaring personal usefulness.

**Non-goals:** expense/settlement, booking/payment, AI/landmark recognition, public creator marketplace, social network, journal, automated replanning, live transit/weather, advanced route optimization, notifications, multi-zone, editor/collaborator writes, public bearer links, persistent offline cache/sync, archive/reopen, guide-from-trip, user static export. No new hardware, cloud runtime, public deployment/store, paid services, full-planet geocoder, global data lake/warehouse, orchestration platform, event bus, service-per-module or portfolio-only ML. Operator backup/restore is a required recovery control, not a user export/restore feature. Future features require value, resource, rights and acceptance review, not automatic promotion.

## 3. MoSCoW and dependency-complete scope

Must = required if P0-L approved. Should = separate enhancement after Must gate and applicable approval; neither is required to complete baseline. Could = future experiment, no current commitment. Won't now = absent in baseline. Preserve exact FE IDs/titles and prerequisites in Appendix A.

| Group | FE IDs | Minimum acceptance behavior |
| --- | --- | --- |
| Must: identity/reliability/rights | 01–05,26,27 | Auth, object authorization, atomicity, revision, retry, policy, visible persistence, local evidence |
| Must: content/discovery | 06–09 | Reviewed local import, immutable release, eligible filter/preview exact version, no-match and exit |
| Must: personal Trip | 10–14,23 | Independent copy, current list/read, ordered edit, date/anchor, cancel/reapply, close and policy-controlled deletion |
| Must: evidence/checks | 15,16,18 | Provenance/fact status, CH-01/02 and structural CH-06; scoped invalidation, unknown |
| Must: sharing | 19,21,22 | Direct local grant, explicit expiry, read-only viewer, revocation/closure |
| Must: travel retrieval | 24 | Text plan from reachable local authority; disconnected state explicit |
| Should | 25,32 | FE-25 user-invoked external navigation link only; FE-32 matched low-friction variant evaluation, no compulsory alternate blank editor |
| Won't now | 17,20,28–31 | External checks, invitations, archive/reopen, offline, private reuse, export |

CH-03/04 (opening-hours/transfer checks) are explicitly NOT_EVALUATED in P0-L; show permitted source statements with context, not a computed clear or open guarantee. CH-05 is represented by FE-18 context/status re-evaluation, not live verification. CH-01/02 only evaluate compatible known times; CH-06 structural validation always applies. If FIXED_INSTANT is too costly, narrower supported timing must be reviewed at D12; do not silently shift commitments. No omitted feature may weaken the corresponding integrity obligation.

D07 direct prerequisites are preserved and checked for closure in Appendix A. R-01 applies to eligible local catalog exposure, not public Internet. R-02 must co-release creation/read/edit with FE-14/18/23/26/27; R-03 fact-bearing views with FE-15/18; R-04 requires FE-19/21/22 and FE-23; R-05 timed checks FE-13/16; R-07 authorized retrieval; R-09 closure/removal. R-06 and R-08 provider/offline/export pathways are absent, except a separately approved bounded FE-25 handoff. Build dependency closure does not prove runtime transactional correctness.

## 4. Core flows and functional requirements

| Flow | Normal path | Exceptions and observable acceptance |
| --- | --- | --- |
| UF-01 Curate | Stage permitted input → validate → publish version | Reject/quarantine bad data; no draft exposure; last eligible release survives failure |
| UF-02 Discover | Browse/filter → preview → choose or leave | No match or withdrawn version; no side effect or silent substitution |
| UF-03 Create | Confirm exact version → optional dates → commit → retrieve | Lost response reconciled; retry creates once; distinct intentional copy allowed |
| UF-04 Adapt | Add/edit/reorder/move/delete → review changes → save | No orphan/anchor shift; stale revision rejected; reload/reapply or cancel |
| UF-05 Review | See source/status and selected local checks | Explicit known conflict, unknown, stale and unsupported checks; no global feasible claim |
| UF-06 Share | Existing identity → explicit grant → viewer read → revoke | Wrong actor/expiry/close denied; no private fields or viewer writes |
| UF-07 Use/recover | Retrieve committed text plan → adjust selected activity | Host loss explicit, no offline promise; unaffected data stable |
| UF-08 Close/remove | Confirm close, grant effects → explicit delete under policy | Cancel/close race/restore tested; no resurrection; no unsupported purge claim |

| ID | Candidate functional requirement and acceptance | Trace |
| --- | --- | --- |
| FR-01 | Resolve authenticated local principal; protect resource, child/list/count/error/status; logout clears controlled transient state | FE-01/02; INV-11/12/19 |
| FR-02 | Publish reviewed immutable guide version with eligible ordered fields, policy and provenance; separately mutable availability | FE-05–07; INV-03–05 |
| FR-03 | Eligible discovery, filter and exact preview; no match/exit creates nothing | FE-08/09; INV-01/04 |
| FR-04 | Explicit copy of one authorized version; current rights at commit; new Trip/day/item IDs, no inherited grants/private fields | FE-03–10; INV-02–05/13 |
| FR-05 | Current authorized saved plan/list; committed changes survive restart; source reference and order preserved | FE-11/24/26; INV-02/06/17 |
| FR-06 | Edit/reorder/move/add/remove within hierarchy; explicit destructive effect, atomic structure and unique order; no cross-trip child | FE-04/12/14; INV-06/14/16 |
| FR-07 | Undated/single named zone, explicit timing basis; preserve fixed anchors; reject ambiguous/nonexistent/unsupported conversion | FE-13/16; INV-07/08 |
| FR-08 | CH-01/02 local deterministic checks; half-open intervals, explicit point marker; missing duration unknown; CH-03/04 unsupported | FE-15/16/18; INV-09/10 |
| FR-09 | Source, rights, evidence kind, applicability, freshness, agreement and availability visible; distinguish user intent/suggestion from fact | FE-05/07/15/18; INV-05/09/13 |
| FR-10 | Invalidate affected result when context/source/clock changes; fact correction never silently mutates owner plan/revision | FE-12/15/18; INV-04/09/14 |
| FR-11 | Authorized atomic mutation, expected revision; stale reject, no automatic overwrite; explicit reapply | FE-03/04/14/26; INV-14–16 |
| FR-12 | Same key+intent commits once; changed intent/expired key denied; unknown outcome reconciled; no replay resurrection | FE-03/04/26; INV-15 |
| FR-13 | Direct existing-identity viewer grant, owner action, explicit expiry; effective access requires matching identity, OPEN, ACTIVE, valid time and rights | FE-19/21/22; INV-11–13 |
| FR-14 | Current authorized viewer projection, no private notes/write; revoke/expiry/close blocks new reads; no screenshot recall promise | FE-02/21/22/23; INV-11–13/18 |
| FR-15 | Explicit close disables grants/edit/new grant; deletion pending denies normal reads, complete only after approved cleanup; no archive/reopen | FE-23; INV-12/18/19 |
| FR-16 | Text-first local retrieval; missing route/map or host loss shown; no fabricated ETA/pin, no offline promise | FE-24/26; INV-10/17 |
| FR-17 | Absent capabilities fail safely without hidden effects; no public publication, export, invite, paid API or automatic reuse | FE-05/23/24/27; INV-13/17–20 |
| FR-18 | Minimal local evidence with version/fixture/run/outcome; no private content, secret or synthetic interview claim | FE-05/27; INV-19/20 |
| FR-19 | Reproducible curated import, namespace, validation, quarantine, immutable release; failed refresh preserves eligible state | FE-05–07/15/18; DAT-01–07/11/17 |
| FR-20 | Consistent operator backup and restore to separate path; current tombstones and rights before serving; clean fixture rebuild | FE-03–07/23/27; AX-10; DAT-12; ZT-12/13 |

### Actor/action matrix

| Action | Owner | Granted Viewer | Assigned Curator | Outsider |
| --- | --- | --- | --- | --- |
| Read eligible local catalog | Yes | Yes | Yes | No protected content |
| Publish/withdraw guide | Only assigned role | No | Assigned guide only | No |
| Create Trip | Own only | Own if separately authorized | Own if separately authorized | No |
| Read target OPEN Trip | Own | Permitted projection | No inherent access | No |
| Edit, close, delete target Trip | Own | No | No inherent access | No |
| Read private note/operation status | Own scoped | No | No | No |
| Grant/revoke | Own, lifecycle applicable | No | No | No |
| Read CLOSED/deletion status | Own permitted status | No | No | No |
| Operator restore | Only separate authorized operator workflow | No | No by role alone | No |

At authoritative boundary deny by default, enforce commit-time authorization and define in-flight reads in D11. The same human may hold roles; use distinct account fixtures and independent sessions to demonstrate access, not a simulated role switch.

## 5. Data engineering and data quality deliverable

Start with an original curated source and, only after field-level rights review, one bounded open reference release from D08 candidates. No selected provider or city is claimed. A reproducible curated input is a valid baseline; an open-data import is valuable only if it improves actual utility and satisfies the same rights and resource gates. Separate synthetic, development, personal and private-demo workspaces. No actual travel records are imported by this document.

| Stage | Minimum output | Gate / failure |
| --- | --- | --- |
| Acquire | Source/release ID, acquisition date, checksum or approved reproducible retrieval recipe, geography, policy and attribution | Unknown field rights or excessive peak size stops acquisition; separate setup from runtime |
| Stage | Eligible raw data retained only as permitted; immutable input identity | Do not keep restricted responses or private notes in raw logs |
| Normalize | Source-scoped identity, typed fields, explicit nulls, original labels where permitted, time/context | Ambiguous duplicates stay separate or reviewed; no automatic identity merge |
| Validate | Required-field, type/range, key, referential, order, provenance and rights checks; quarantine report | Invalid required data blocks publication; optional omissions disclosed; no silent drops |
| Publish | Reviewed eligible projection, immutable version, policy/version manifest, atomic current pointer | Failed import leaves prior eligible release; withdrawal restrictions override old eligibility |
| Observe | Run ID, input/output hashes, counts, reasons, actual elapsed time, peak RAM/disk and curation effort | No fabricated coverage/freshness; same authorized inputs yield equivalent normalized output, excluding declared volatile metadata |

Use a small on-demand batch, not a general scheduler. Maintain a field dictionary and versioned import configuration, a quarantine table/file, a provenance map and release manifest. A physical implementation (SQL, script, framework) is deferred. Use fixtures for malformed, duplicate, disputed, expired, missing and prohibited data. For original facts keep source context and actual date checked; if unverifiable, state unknown. Source policy must apply at ingest, preview, copy, view, backup and restore, not just publication. D08's 36 rights groups and conditional provider paths remain in force.

| DQ ID | Acceptance target (proposal, all NOT_RUN) | Evidence |
| --- | --- | --- |
| DQ-01 | 100% published required fields have eligible source/operation policy; zero prohibited stored/exposed fields | Policy review and DAT-01/02/14 negatives |
| DQ-02 | 100% published parent/child references valid; deterministic unique order and source namespace keys | DQ queries and INV-06 |
| DQ-03 | Input rows = accepted + quarantined + explicitly excluded, mutually exclusive; separate duplicate reason counts | Run report with counts and reasons |
| DQ-04 | All ambiguous/conflicting identity candidates adjudicated or retained unresolved; no silent merge | Review log, DAT-04 |
| DQ-05 | Selected facts distinguish evidence kind, applicability, freshness, agreement, rights; required attribution survives approved views | DAT-05–07/17, AX-08 |
| DQ-06 | Same permitted source/release and configuration reproduce canonical output, changed inputs publish a new version | Clean rerun hash/count comparison |
| DQ-07 | Failed refresh or restricted source never corrupts eligible catalog or unrelated personal edits; restrictions survive restore | DAT-03/11/12, ZT-02/07/11/13 |

D08's proposed 90 POIs/60 route pairs benchmark is not satisfied by this plan. For P0-L propose one city and 20–50 relevant references at most, inspect all published required fields and a documented manually reviewed identity/fact sample. Do not run a routing benchmark if no routing is supported. Record completeness denominators by field and cause of missingness. No accuracy or Southeast Asia coverage claim. D12 must accept the reduced study scope or retain the larger benchmark as outstanding. Data permission clearance is a documentary prerequisite in addition to test results.

## 6. Non-functional requirements and resource budget

| ID | Requirement | Proposed measurable acceptance (NOT_RUN) |
| --- | --- | --- |
| NFR-01 | VND 0 incremental cash | No new purchase/paid key/billing attachment; verified no-charge configuration and admitted account review if used |
| NFR-02 | Private operation | Loopback default, no public ingress, private evidence, protected credentials; endpoint/config/secret scan |
| NFR-03 | Correctness and privacy | All applicable mandatory cases pass; zero unresolved critical defect; every invariant covered |
| NFR-04 | Persistence/reliability | Confirmed writes survive restart, stale/retry/race and unknown outcomes safely handled; no duplicate or lost confirmed data |
| NFR-05 | Rights/DQ | DQ-01–07, documentary rights and attribution; unknown rights deny actual use |
| NFR-06 | Responsiveness | Proposed warm local p95 save and read each under 1 s; 30 repeatable operations per type minimum; cold start/failures separately, measured host/fixture |
| NFR-07 | Resource fit | Approved measured D09 H-profile, reserve not breached; total system RAM target under 80% sustained and no prolonged heavy paging |
| NFR-08 | Reproducibility | One clean-environment rerun from pinned tools, migration/fixture/source manifests, documented setup; no unapproved service |
| NFR-09 | Recoverability | Consistent snapshot, separate-path restore, rights/tombstone reconciliation before exposure; residual device-loss risk documented |
| NFR-10 | Usability | Keyboard/focus, responsive legible text, status not color-only, clear confirmations/recovery; manual accessibility sanity check, not certification |
| NFR-11 | Minimized observability | Local bounded logs and diagnostics; no private trip contents, raw restricted payload or external analytics |
| NFR-12 | Maintainability | Eight logical boundaries as needed in one local deployable; documented import, backup, start/stop and migration; independent project credentials/data |

### 6.1 Measured-machine admission

No current RAM, CPU, SSD or spare backup-device inventory is available. Capture OS/architecture, cores, installed/available RAM, idle memory, disk capacity/free, selected tools and spare recovery storage before implementation. D09 envelopes are proposals, not minimum purchase specifications.

| Profile | RAM reference | Working project disk ceiling | Baseline shape |
| --- | --- | --- | --- |
| H1 | ~8 GB | 5 GB | Lightweight local process/store; no emulator or routing graph |
| H2 | ~16 GB | 15 GB | Local app/store and one sequential ingest job |
| H3 | ~32 GB or more | 30 GB | Same baseline; optional bounded spatial work only after review |

D09 proposed reserve = max(10 GB, 15% of volume capacity). Include staged/decompressed data, DB/index, temporary files, retained releases, logs, builds, backup and restore workspace; separately inventory existing SDK/toolchain. Do not start an import below reserve. Measure real peak and cleanup, not an assumed compression multiplier. Use one ingestion worker and stop optional workloads before heavy work. Never buy hardware to satisfy a proposal. If a threshold is missed, reduce data, runtime layers or optional features and remeasure; do not weaken integrity tests.

Fixture workload: two guide versions, two independent Trips, 30-item reorder, owner/viewer/outsider sessions, 50 then 1,000 synthetic rows if safe (10,000 optional). Benchmark HW-01/02/03/06/07 in baseline; HW-04/05/08 only when map/routing/phone approved. Record run ID, hardware, tool versions, sample sizes, cold/warm, network mode, peak memory/disk, p50/p95 with measurement method, failed cases and deviations. HW-06 denies external egress but keeps local IPC; host-loss separately tested. The 1 s target is provisional, not a measured SLA. No numeric performance claim before runs.

### 6.2 Zero-cost controls and release gates

Default external runtime allowlist is empty. Local loopback is permitted. Approved free package/data acquisition during setup is separate from runtime. No paid-capable account or cloud fallback. Audit fonts, assets, tiles, callbacks, analytics and retry paths as well as API keys. Optional no-key external navigation handoff is user-initiated, minimum permitted destination only, no private payload or result ingestion. Do not treat a budget alert or nominal free tier as hard cost prevention.

| Gate | Required evidence | Failure action |
| --- | --- | --- |
| ZG-01 Setup | Legitimate existing entitlements, dependency manifest, no purchases/billing/new hardware | Hold or substitute authorized free local tool |
| ZG-02 Runtime | Empty external allowlist, no keys/hidden calls, core journey with egress denied | Block release; remove dependency; no paid fallback |
| ZG-03 Data | Approved source × field × operation × context rights, retention and bounded size | Quarantine/exclude; fixtures only until cleared |
| ZG-04 Capacity | Measured fit, reserve, clean rebuild and restore | Reduce workload or architecture; no hardware purchase |
| ZG-05 Optional service | Separate owner approval, actual entitlement, hard-deny overage, bounded retries/parallelism, privacy and rights | Disabled if uncertain, no automatic upgrade |
| ZG-06 Final | Configuration evidence, owner record of incremental obligations; charge report if an optional account was admitted; private demo checklist | Stop and review any obligation/uncertainty; no unsupported zero-invoice claim |

BUD-01–10 are retained from D09: account/entitlement admission (01/04/08/09), runtime allowlist and acquisition (02/03), no fallback (05), credentials (06), bounded attempts (07), incident/offboarding (10). ZG-05 is not required to configure an absent service; evidence of safe absence is required. Use no-billing-account evidence where applicable, not invented invoices. D11 establishes actual retention/deletion, key horizon and in-flight access policy. No account creation or cloud deployment is authorized here.

## 7. Success criteria and measurement plan

### 7.1 Separate technical acceptance and personal value

The decision is whether P0-L works reliably on the owner's existing resources and is useful enough to keep using. Technical completion is not product-market fit. A zero-charge configuration is necessary, not sufficient. A usable local workflow may have no comparative advantage; an enjoyable demo may fail correctness. Both axes must be reported independently.

| KPI ID | Metric / formula and grain | Proposed success interpretation | Evidence/source |
| --- | --- | --- | --- |
| K-01 | Independent core-task completion = eligible attempts completing exact create, required edit, committed retrieval and assigned share/revoke without help / all eligible attempts; report owner separately from volunteers | Owner completes full scripted task independently after setup; D02 >=80% volunteer directional target if sample exists; report count and failures, no population inference | Task log, scenario, rubric, assistance, version |
| K-02 | Matched planning effort = elapsed minutes and manual actions to equivalent correct plan; paired improvement = (baseline time - TripMate time) / baseline time per successful matched pair; report median and raw pairs, failed attempts separately | D02 >=25% improvement aspirational, not mandatory technical pass; include setup/transfer burden, correctness and usefulness | Actual free incumbent/current workflow, same brief and content |
| K-03 | Plan usefulness/comprehension = required constraints satisfied / required constraints; correct fact-status answers / applicable questions; owner explains what remains unchecked | All scripted required plan constraints accounted for; known conflicts disclosed; D02 >=80% comprehension directional target; owner records practical usefulness and missing needs | Fixture checklist, owner/consented responses, exact source-status prompts |
| G-01 | Critical correctness = mandatory critical selected cases PASS / mandatory critical selected cases planned | 100%; NOT_RUN, FAIL, BLOCKED count as not passed; no average hides one breach | Versioned canonical runner and manual evidence |
| G-02 | Incremental cash incurred/obligated in VND + unapproved runtime egress count | 0 VND, zero unapproved calls; no unknown billing risk | ZG gates, dependency/network/config and charge evidence |

Three primary measures K-01–03, two non-negotiable guardrails G-01/02. DQ, resource, latency and restore are technical gates and diagnostic measures, not growth KPIs. D01 guide-to-trip conversion is optional observational count, not a success target for one person; no MAU/retention/revenue claims. Use actual counts, not fabricated percentages. If denominator zero, record N/A and reason; missing is not zero. Baseline time must be positive; if no comparable successful pair, effort improvement is not estimable. Do not drop a failed attempt to improve success rate. Do not double-count repeated attempts as independent users.

### 7.2 Private formative protocol

1. Before showing the concept, reconstruct one recent actual owner workflow using D03/D04 episode prompts; no invented record. Note sources, planning steps, changes and alternative. Distinguish prior experience, recalled estimate and observed time.
2. Create two equivalent fictional city-trip briefs (not actual travel bookings), same eligible facts, fixed activity, editing tasks and one missing/obsolete fact. Define completion checklist before the test. Use owner's actual free method or an accessible incumbent (D02 B01–08); record unavailable paid features. Equalize inputs and count setup effort. Counterbalance order for volunteers where possible; owner self-test order and learning bias explicit.
3. Task: discover appropriate guide or exit if none; create an independent Trip; adjust selected days/items and protect anchor; read status/unknown; retrieve current plan; exercise local owner/viewer grant and revoke using controlled separate identities. For comparator, use equivalent outcome where supported; unsupported task reported separately, never assigned fake time.
4. Capture active and elapsed time, assistance, correction counts, task outcomes, source comprehension, practical utility and negative cases. Record owner role separately. No personal route data required. Optional 2–4 volunteers only after consent and private data/security gates; no paid recruitment. One case is not independent segment evidence.
5. Review with D04 T01–09 and D03 hypothesis register. Keep H01–12, personas, problem ratings and D02 differentiation unvalidated unless appropriate actual evidence exists. If no participants, technical/owner findings can be reported but D03 empirical gate remains outstanding. D12 explicitly approves reduced personal scope or retains original research blocker.

Decision rubric (proposed): **technical GO** requires all mandatory cases/gates and documented limitations. **personal-use GO** additionally requires owner completion and useful outcome with no material unaddressed need in declared local context. **ITERATE** when task fails, resource ceiling exceeded or plan effort/utility weak; narrow and rerun. **RECONSIDER** when owner prefers current workflow or needs unavailable travel-away-from-host capability. **HOLD** on rights/privacy/budget/priority uncertainty or critical defect. No automatic commercial launch decision.

## 8. Acceptance, test strategy and Definition of Done

### 8.1 Test layers

| Layer | Coverage | Evidence |
| --- | --- | --- |
| Domain/contract | Entity lifecycle, temporal edge, rights/fact states, structural constraints, key/revision semantics | Deterministic clock, synthetic exact input and expected result |
| Persistence/integration | Atomic create/update, concurrent write, access/revocation, source withdrawal race, failed import | Authoritative store snapshots, before/after hashes, operation status, separate principals |
| End-to-end | UF-01–08 through actual selected UI and local authority, restart and text fallback | Screen/log evidence, real task outcomes, no unimplemented mock marked working |
| Data/operational | DQ-01–07, egress deny, license/attribution, resource profile, backup/restore and clean rebuild | Actual manifests, measurement traces, config review and canonical rerun |
| Formative | K-01–03, owner case and optional volunteers | Consented minimized task evidence; not counted as software tests |

Appendix B contains the 72 inherited source scenario IDs, all NOT_RUN: 24 AS, 12 AX, 18 DAT, 18 ZT. A source ID may contain multiple concrete test variants; retain parent-child IDs and exact expected results. Do not count AS/EC crosswalks twice or substitute a parent PASS for an unrun mandatory subcase. For excluded capability variants record UNSUPPORTED and execute safe-absence negative tests where the absence is relevant. Never claim full supported functionality based on absence. Distinguish executable fixture tests from documentary gates and manual evidence. D12 approves final applicability before execution; no retroactive dropping failed cases.

Test fixture proposal: two eligible GuideVersions and one withdrawn/restricted version, owner A and intended viewer B plus outsider C, two independent Trips, an owner-private note, an allowed source fact, stale/unknown/disagreeing fact fixtures, a fixed event and adjacent/overlapping intervals, controlled expiry clock, operation IDs and revision R1/R2, interrupted response and backup preceding deletion. No real personal data or paid provider response needed. Rights fixtures demonstrate enforcement only, not clearance. For exact scenario conditions see D06 §13, D08 §11.2 and D09 §9.1; Appendix B preserves expected outcomes and declares local interpretation.

### 8.2 Definition of Done — proposed P0-L

| Gate | Pass condition | Status |
| --- | --- | --- |
| DoD-01 Scope | D12 accepts scope/authority, priority and explicit unsupported modes; changes versioned | OPEN |
| DoD-02 Workflow | UF-01–08 implemented end-to-end in declared runtime; independent copy/edit/share demonstrated, not screenshots alone | NOT_RUN |
| DoD-03 Domain | All applicable INV-01–20 and required AS/AX variants pass; zero critical defect | NOT_RUN |
| DoD-04 Rights/DQ | Actual eligible corpus, source/field permissions, attribution and retention approved; DQ and DAT cases pass | BLOCKED pending clearance / NOT_RUN |
| DoD-05 Privacy/security | Server/authority denies outsider, viewer writes, expired/revoked/closed access; real-data threat and retention review complete | NOT_RUN / OPEN |
| DoD-06 Cost/resources | All mandatory ZG/ZT/HW controls pass, no charge or unapproved egress, measured capacity | NOT_RUN |
| DoD-07 Rebuild/recovery | Clean local setup and canonical rerun; consistent backup and separate-path restore; no deleted/restricted resurrection | NOT_RUN |
| DoD-08 Usability | Owner can complete core task in declared environment, accessible status/recovery checked; missing use contexts documented | NOT_RUN |
| DoD-09 Evidence | Actual test manifest, fixtures, data dictionary, pipeline run, limitations, versioned private demo and retrospective | OPEN |
| DoD-10 Review | G5 assessed with real evidence; remote limitation explicitly accepted or scope revised; no public deployment or misleading market claims | OPEN |

A technical fixture checkpoint may satisfy a subset without real data or owner utility, but cannot be labeled full personal MVP. Approve real personal data use only after applicable D11/rights/recovery gates. If independent recovery storage is unavailable, record residual disk-loss risk; a second directory on same disk is not disaster recovery. No claim of security certification, real user traction or deployment success.

## 9. Progressive vertical slice delivery plan

This is dependency/order planning, not a schedule or permission to implement. One slice at a time, one major ecosystem track, no premature frontend/backend horizontal buildout. Each slice is a usable end-to-end proof with actual test artifacts. Early tests use synthetic fixtures and do not imply product release. Adopted FE dependencies listed in Appendix A.

| Stage / slice | Deliverable | Scope and acceptance gate |
| --- | --- | --- |
| P0 / RZ-00 | D11 risk, D12 decisions, priority and inventory | No implementation before owner scope/priority approval; TRIP-001 and G4 or review |
| S1 / VS-00, RZ-01 | Local foundation + curated fixture publication | FE-01–07,26,27; reproducible setup, eligible v1/v2, rights, role and operation controls; no real data |
| S2 / VS-01, RZ-02 | Discover → preview → independent copy → retrieve | FE-08–11,15,18,23,24; no-match, exact version, source restriction, independent copy/restart; removal baseline co-release |
| S3 / VS-02, RZ-02 | Edit → adapt → checks → recover | FE-12–14,16; fixed events, CH-01/02/06, invalidation, stale writes/retry/cancel; text fallback |
| S4 / VS-03, RZ-03 | Grant → view → revoke → close | FE-19,21,22 and FE-23 coordination; separate identities, expiry/outsider, current projection, closure effects |
| S5 / VS-04, RZ-04 | Bounded eligible data pipeline and provenance | Real corpus only after rights/privacy/capacity approval; DQ/DAT, fixture repeatability, failed refresh, no new providers |
| S6 / VS-01–04, RZ-06 | Canonical local rerun and private owner demonstration | ZG/HW, restore, full applicable tests and owner formative case; evaluate G5 and report limitations |
| Extension / VS-05, RZ-05/07 | FE-25 or FE-32 only if approved; other deferred capabilities separate | Not a baseline release dependency; rerun affected tests and rights/budget controls |

S2 includes closure/removal and fact read to avoid releasing an unsafe partial workflow. S4 sharing remains mandatory for proposed P0-L; S2/S3 alone are P0-F, not G5. Rights/deletion/access protections apply before each relevant operation, even if broader validation occurs in S5/S6. If owner research requires actual content early, stage a tiny authorized dataset only after clearance; otherwise remain synthetic. All source/reference assets and fixtures isolated from OpsLens. No fixed sprint duration or delivery dates: estimate effort after actual toolchain and capacity review; if overrun, remove Should features first, not safety controls.

## 10. Risks, decision register and D11/D12 handoff

| ID | Proposed decision / unresolved question | Disposition and reviewer |
| --- | --- | --- |
| D10-DEC01 | Adopt P0-L 24 Must scope and two non-required Should features | PROP; owner D12 |
| D10-DEC02 | Direct local grant, one owner + viewer, no invites/remote default | PROP; D11 access/expiry/in-flight policy, D12 |
| D10-DEC03 | Single named zone + undated, explicit fixed commitments and CH-01/02/06 | PROP; D11 edge review, D12 |
| D10-DEC04 | 1–2 guides, 20–50 references upper working range, one city; original then eligible open data | PROP; source/field rights and capacity before selection |
| D10-DEC05 | Measured H-profile and p95/working caps | PROP; actual inventory and benchmark before adopting |
| D10-DEC06 | Empty external allowlist, no billed accounts, no mandatory cloud | Operational interpretation of USER budget; review actual config, no provider chosen |
| D10-DEC07 | Local responsive browser candidate and modular local deployment | PROP; engineering evaluation, not stack lock |
| D10-DEC08 | Owner case and optional 2–4 volunteers, no paid study | PROP; D12 explicitly disposition original D03/D08 gates |
| D10-DEC09 | Technical gates separate from directional value thresholds and research | PROP; owner D12, no result claimed |
| D10-DEC10 | Private reproducible evidence package, no publication | USER boundary + PROP deliverables; separate future approval |
| D10-DEC11 | All 72 scenario IDs retained; safe absence and blocked evidence distinct | PROP; D11 scope/security review, D12 acceptance freeze |
| D10-DEC12 | Preserve Foundation sequencing; no schedule, code, provider or stack selection | INH and USER scope |

D11 must assess ZR-01–14 and inherited D06/D07/D08 risk registers, especially local identity/session leakage, direct grant expiry/revocation, closure race, retention/tombstones/dedupe horizon, backup access/device loss, hidden egress, data rights, resource exhaustion and unsafe remote access. Set accountable owner, evidence requirements, risk acceptance and stop criteria. D12 must resolve or explicitly carry blockers: actual target context, rights/corpus, supported timing, local-only usefulness, hardware inventory, grant/deletion retention, research gate adjustment, exact Must/Should decisions, G5 definition and ecosystem priority. Do not rewrite earlier files or claim document-count progress equals experimental completion.

Private portfolio evidence: source and rights manifest, logical/physical model when implemented, migrations, ingestion/DQ report, actual canonical test output, measured resources, no-charge configuration, clean rebuild and recovery run, sanitized demo and honest limitations/retrospective. Keep private. No personal routes, credentials or restricted content in repository/logs/recording; any later publication separate owner approval. Demonstrate data engineering through useful bounded transformations and quality controls, not infrastructure complexity.

D10 document exit: scope recommendation, MoSCoW, flows, requirements, success definitions, resource/budget gates, DoD, test scope and delivery ordering drafted; source snapshots and structural checks in appendices. Empirical and implementation exit: NOT MET. No test, benchmark, user interview, actual data import, account audit or code implementation performed. All decisions except established owner constraints and inherited obligations remain proposed.

## Appendix A. Complete FE catalog, dependency closure and research trace

### A.1 Scope register (all 32 D07 features)

| ID | Exact D07 feature | Module | MoSCoW | Direct prerequisites | Delivery | D10 boundary |
| --- | --- | --- | --- | --- | --- | --- |
| FE-01 | Principal and session boundary | M-01 | Must | None | S1 | Local existing identities; no public sign-up or external identity provider. |
| FE-02 | Object authorization and projection | M-01 | Must | FE-01 | S1 | Authoritative checks including nested/list/status projections. |
| FE-03 | Logical operation identity and outcome | M-02 | Must | FE-01, FE-02 | S1 | Principal-scoped operation identity and outcome; expiry policy gate. |
| FE-04 | Atomic mutations and revision guard | M-02 | Must | FE-02, FE-03 | S1 | Atomic local equivalent, trip-wide revision candidate, no distributed transactions. |
| FE-05 | Rights and privacy policy coordination | M-03 | Must | None | S1 | Versioned field/operation rights, retention and privacy gates. |
| FE-06 | Curated content and version publication | M-03 | Must | FE-02, FE-04, FE-05 | S1 | Manual reviewed import; immutable eligible release, no CMS. |
| FE-07 | Availability, withdrawal and permitted derivatives | M-03 | Must | FE-05, FE-06 | S1 | Withdraw/restrict source, preserve lawful personal data. |
| FE-08 | Bounded guide discovery and exit | M-04 | Must | FE-06, FE-07 | S2 | Simple catalog filter, no-match and exit; no recommender. |
| FE-09 | Structured exact-version preview | M-04 | Must | FE-07, FE-08 | S2 | Exact-version structured preview and source status. |
| FE-10 | Instantiate independent Trip | M-05 | Must | FE-02, FE-03, FE-04, FE-05, FE-07, FE-09 | S2 | Explicit independent authorized copy, no source overwrite. |
| FE-11 | Current authorized Trip read and list | M-05 | Must | FE-02, FE-10 | S2 | Authorized current list/detail, committed revision. |
| FE-12 | Manual ordered itinerary editing | M-05 | Must | FE-04, FE-11 | S3 | Manual day/item edits and deterministic order; CH-06. |
| FE-13 | Date/zone and anchor adaptation | M-05 | Must | FE-12 | S3 | Undated/single zone, explicit anchors, unsupported time input denied. |
| FE-14 | Edit recovery, cancellation and selective reapply | M-05 | Must | FE-04, FE-12, FE-26 | S3 | Cancel, reload and explicitly reapply; no automated merge. |
| FE-15 | Place reference and provenance-aware fact presentation | M-06 | Must | FE-05, FE-07, FE-09 | S2 | Local place/fact/provenance projection; no required live provider. |
| FE-16 | Local deterministic timing checks | M-06 | Must | FE-12, FE-13, FE-18 | S3 | CH-01/02 only with compatible inputs; CH-06 structural; no global feasible label. |
| FE-17 | Evidence-backed external practical checks | M-06 | Won't now | FE-15, FE-18 | Deferred | Absent; do not evaluate external opening-hours/transfer checks. |
| FE-18 | Context re-evaluation and check invalidation | M-06 | Must | FE-15 | S2 | Context invalidation and visible unknown; source change independent. |
| FE-19 | Identity-bound direct view grant | M-07 | Must | FE-02, FE-03, FE-04, FE-05, FE-11, FE-21 | S4 | Direct grant to existing authenticated local recipient. |
| FE-20 | Identity-bound invitation and acceptance | M-07 | Won't now | FE-02, FE-03, FE-04, FE-05, FE-11, FE-21 | Deferred | Absent: no invitation token/delivery or acceptance path. |
| FE-21 | Grant validity, expiry and revocation | M-07 | Must | FE-02, FE-03, FE-04, FE-05, FE-11 | S4 | Active/expiry/revoke and closure coordination. |
| FE-22 | Authorized viewer projection and current shared view | M-07 | Must | FE-02, FE-11, FE-21 | S4 | Authorized current read-only projection; exclude private fields. |
| FE-23 | Trip closure and removal boundary | M-05 | Must | FE-02, FE-03, FE-04, FE-05, FE-11 | S2 | Close and policy-controlled delete; no archive/reopen. |
| FE-24 | Travel retrieval and text-first use | M-08 | Must | FE-11, FE-26 | S2 | Text-first local retrieval, no away-from-host guarantee. |
| FE-25 | Map representation and navigation handoff | M-08 | Should | FE-05, FE-07, FE-15, FE-24 | Extension | Optional explicit external navigation only, no embedded map or routing API. |
| FE-26 | Visible persistence and network recovery | M-02 | Must | FE-03, FE-04 | S1 | Visible save/error/unknown and safe retry/reload. |
| FE-27 | Evidence and acceptance instrumentation | M-08 | Must | None | S1 | Local minimized evidence, no telemetry service. |
| FE-28 | Archive, restore and reopen | M-05 | Won't now | FE-23 | Deferred | Absent: no user archive/reopen/restore UI; operator backup remains. |
| FE-29 | Bounded offline read | M-08 | Won't now | FE-05, FE-11, FE-24, FE-26 | Deferred | Absent: no persistent offline plan or sync; host loss explicit. |
| FE-30 | Explicit private trip reuse | M-05 | Won't now | FE-05, FE-10, FE-12, FE-23 | Deferred | Absent: no private reuse/guide-from-trip; deny public publishing. |
| FE-31 | Explicit permitted static export | M-08 | Won't now | FE-05, FE-11, FE-24 | Deferred | Absent: no user static export; operator backup separate. |
| FE-32 | Low-friction entry and matched workflow variants | M-08 | Should | FE-08, FE-09, FE-10, FE-12, FE-27 | Extension | Optional matched workflow variant; no-match/exit still mandatory in FE-08/09. |

Structural check: 24 Must + 2 Should + 0 Could + 6 Won't now = 32. Every Must direct prerequisite is Must; every Should prerequisite is Must or Should. The full 32-node graph contains 87 direct edges and is acyclic. Stage dependency closure was checked for S1–S4. These are document checks, not software or business acceptance tests.

### A.2 Living Guide, opportunities and invariant trace

Original D07 trace anchors retained. Selected Must owners are an intersection with the proposed scope, not evidence that omitted variants are implemented. All 20 invariants remain obligations for applicable operations; optional capability absence requires safe denial.

| Source ID | Source responsibility / invariant | D07 Must owners | Other D07 owners (not baseline) | Source witness |
| --- | --- | --- | --- | --- |
| LG-01 | Browse a small curated set with length, area, pace, review context | FE-08, FE-09 | FE-32 | AS-01,02; B01/O-02 |
| LG-02 | Preview structured ordered activities with constraints and source context | FE-09, FE-15, FE-18 | None | AS-02,04,11,12; B01/B02/O-04 |
| LG-03 | Create independent editable trip from selected guide version | FE-03, FE-04, FE-10 | FE-30 | AS-03–06,24; B02/B06/O-03,11 |
| LG-04 | Edit dates, ordered activities, fixed/optional choices and pace manually | FE-12, FE-13, FE-14, FE-16, FE-18 | FE-32 | AS-07–09,17,18,22; B03/O-05,06,13 |
| LG-05 | Show selected fact provenance/status and simple known-conflict warnings | FE-15, FE-16, FE-18 | FE-17, FE-25 | AS-10–13,21,22; B04/O-07–09,15 |
| LG-06 | Private trip ownership, explicit authorized view share and revocation | FE-02, FE-19, FE-21, FE-22, FE-23 | FE-20 | AS-14,15,19,23; B05/O-10,11 |
| LG-07 | Retrieve current plan, next activity, supported navigation handoff | FE-11, FE-24, FE-26 | FE-25, FE-29 | AS-13,16,19–22; B07/O-12,13 |
| LG-08 | Show source version/change context; no silent update | FE-06, FE-07, FE-10, FE-12, FE-14, FE-18, FE-23 | None | AS-05–07,12,17,22,23; B06/O-06,11 |
| LG-09 | Low-friction entry and escape to existing workflow | FE-08, FE-09, FE-14, FE-27 | FE-32 | AS-01,02,18; B08/O-14 |
| LG-10 | Original curated content review process | FE-05, FE-06, FE-07, FE-27 | FE-30 | AS-04–06,24; D08/O-16 |

| Source ID | Source responsibility / invariant | D07 Must owners | Other D07 owners (not baseline) | Source witness |
| --- | --- | --- | --- | --- |
| OP-01 | Relevant, bounded discoverability | FE-06, FE-08, FE-09 | FE-32 | T01,T07; B01; AS-01,02 |
| OP-02 | Structured preview and independent reuse | FE-03, FE-07, FE-09, FE-10, FE-15 | None | T02,T09; B02,B06; AS-03–06 |
| OP-03 | Adapt with low rework and explicit anchors | FE-12, FE-13, FE-14, FE-16, FE-18 | FE-32 | T03,T09; B03,B06; AS-07–09,17,18 |
| OP-04 | Evidence-aware facts and practical checks | FE-15, FE-16, FE-18 | FE-17, FE-25 | T04,T07; B04; AS-10–13 |
| OP-05 | Bounded sharing and common understanding | FE-02, FE-19, FE-21, FE-22 | FE-20 | T05,T09; B05; AS-14,15,19 |
| OP-06 | Retrieval and practical handoff | FE-11, FE-24, FE-26 | FE-25, FE-29 | T06; B07; AS-13,16,20,21 |
| OP-07 | Selective change recovery | FE-12, FE-13, FE-14, FE-18, FE-22, FE-24, FE-26 | None | T03–06,T09; B03–07; AS-07,12,16–18,22 |
| OP-08 | Agency and low-friction adoption | FE-08, FE-09, FE-14, FE-27 | FE-32 | T08; B08; AS-01,02,18 |
| OP-09 | Ownership and deliberate closure | FE-02, FE-05, FE-10, FE-21, FE-23 | FE-28, FE-30, FE-31 | T09; B05,B06; AS-03–06,19,23,24 |
| OP-10 | Sustainable curated guidance | FE-05, FE-06, FE-07, FE-27 | FE-30 | T07,H12; D08/D09; AS-04–06,24 |

| Source ID | Source responsibility / invariant | D07 Must owners | Other D07 owners (not baseline) | Source witness |
| --- | --- | --- | --- | --- |
| INV-01 | Browsing/preview does not create a Trip, grant access or publish private data without explicit intent. | FE-08, FE-09, FE-10, FE-27 | FE-32 | AS-01,02,03 |
| INV-02 | An accessible Trip has exactly one independent owner; source guide and other Trips never share mutable itinerary fields. | FE-02, FE-10, FE-11, FE-12 | FE-30 | AS-03–06,08,14,24 |
| INV-03 | Create uses one exact authorized copy-eligible version and a deny-by-default reusable field policy; new IDs, no inherited grants/private fields. | FE-05, FE-06, FE-07, FE-09, FE-10 | FE-30 | AS-03–06,24; AX-03 |
| INV-04 | Published content snapshot is stable; availability/rights are separately mutable; no silent latest-version substitution or automatic merge. | FE-06, FE-07, FE-09, FE-10, FE-18 | None | AS-05,06; AX-03,12 |
| INV-05 | Source restrictions block prohibited new use; derivative retention follows explicit rights; unrelated lawful personal edits are not silently erased. | FE-05, FE-07, FE-15, FE-18 | FE-25, FE-29, FE-30, FE-31 | AS-06,13,24; AX-03,12 |
| INV-06 | Every accessible day/item belongs to exactly one Trip hierarchy; sequence unique and deterministic; no orphan/cross-trip mutation. | FE-04, FE-10, FE-11, FE-12 | None | AS-07,08,17 |
| INV-07 | Fixed commitments change only through explicit owner intent; date/zone/length edits preserve anchors or show unresolved mismatch/reject. | FE-12, FE-13, FE-14, FE-16, FE-18 | None | AS-07,09,22 |
| INV-08 | Undated, unscheduled and ambiguous temporal inputs remain explicit; no invented instant, timezone, date, duration or zero default. | FE-13, FE-15, FE-16 | FE-17 | AS-09,10,11; AX-07 |
| INV-09 | Fact assertion, user intent and editorial suggestion are distinguishable; provenance, applicability, freshness, agreement and rights govern claims. | FE-05, FE-07, FE-15, FE-18 | FE-17, FE-25 | AS-10–13,21,22; AX-08,09 |
| INV-10 | Known conflict never marked clear; missing/unsupported evidence never proof of conflict or feasibility; checks tied to actual context/revision. | FE-12, FE-16, FE-18 | FE-17 | AS-07,10–13,22; AX-07–09 |
| INV-11 | Private-by-default access; server authorization on every protected read/list/mutation and child reference; viewer cannot write; no implicit public/bearer-link access. | FE-01, FE-02, FE-11, FE-19, FE-21, FE-22, FE-23 | FE-20 | AS-08,14,15,19,23,24; AX-05,06,11,12 |
| INV-12 | Effective grant matches intended authenticated identity, current lifecycle, state and expiry; revoke/close/delete block future authorized reads and writes. | FE-02, FE-19, FE-21, FE-22, FE-23 | FE-20, FE-28, FE-29 | AS-14,15,19,23; AX-01,04,05,10 |
| INV-13 | Grant and copy do not confer wider provider/creator/recipient rights than underlying policy or reveal private metadata. | FE-02, FE-05, FE-07, FE-09, FE-10, FE-15, FE-19, FE-22 | FE-20, FE-30, FE-31 | AS-04,06,14,19,24; AX-06 |
| INV-14 | Supported mutations are atomic, authorized at commit, and based on expected current revision; stale writes never silently overwrite. | FE-03, FE-04, FE-10, FE-12, FE-13, FE-14, FE-18, FE-19, FE-21, FE-23, FE-26 | FE-20 | AS-03,08,16–18,22,23; AX-03,04,09 |
| INV-15 | One logical operation commits at most once; retries distinguish committed, rejected, pending and unknown; intentional distinct copies permitted. | FE-03, FE-04, FE-10, FE-14, FE-19, FE-21, FE-26 | FE-20 | AS-03,15–19; AX-01,02 |
| INV-16 | Canceled unsubmitted edit leaves confirmed state unchanged; post-submit cancellation does not falsely promise rollback. | FE-04, FE-14, FE-26 | None | AS-16,18 |
| INV-17 | Provider or network failure does not produce fabricated data, false save or false current state; editor degrades within supported contract. | FE-11, FE-14, FE-15, FE-18, FE-24, FE-26 | FE-17, FE-25, FE-29 | AS-13,16,20,21; AX-08,11 |
| INV-18 | Sharing/closure/reuse never automatically publishes private trip; later reuse requires explicit sanitized and rights-reviewed operation. | FE-02, FE-21, FE-23 | FE-28, FE-30, FE-31 | AS-19,23,24; AX-04,10 |
| INV-19 | Protected data and operational records are minimized; cache, deletion, backup and retention effects documented and approved before release. | FE-01, FE-02, FE-03, FE-05, FE-07, FE-21, FE-23, FE-27 | FE-25, FE-28, FE-29, FE-30, FE-31 | AS-06,19,20,23,24; AX-01,02,10,11 |
| INV-20 | Integrity tests and research evidence are separate; no untested capability, fabricated interviews, or unsupported live/AI claim presented as verified. | FE-08, FE-09, FE-15, FE-24, FE-27 | FE-17, FE-32 | All AS/AX status records; D03/D04/D10 distinct |

## Appendix B. Inherited test matrix — 72 source scenario IDs (NOT_RUN)

Disposition **RUN** means a mandatory baseline test or evidence review if P0-L is approved; **RUN + ABSENCE** means run the core/local variant and explicitly verify unsupported paths are denied or unavailable; **ABSENCE** means negative evidence only, with positive functionality unsupported. All rows are NOT_RUN. Source descriptions/expected outcomes below come directly from D06, D08 and D09; D10 scope treatment is new and must be approved before execution. No test status is promoted because it is mapped. An applicability decision never authorizes dropping an integrity test.

### B.1 AS registry (24 IDs)

| ID | Source scenario / precondition | Source expected result | Source trace | P0-L disposition | Execution |
| --- | --- | --- | --- | --- | --- |
| AS-01 / EC-01 / F | Catalog has only an ineligible guide for supplied constraints; traveler browses then relaxes a filter or exits. | Explicit no-match; optional browse/revise/exit; no unrelated guide silently selected, no Trip created. | INV-01; PP-01,14,16; B01; T01 | RUN — local no-match and unavailable, no hidden create; no FE-32 variant required. | NOT_RUN |
| AS-02 / EC-02 / F | Visitor previews eligible V1, reads and exits without create. | No Trip, grant, mandatory setup or successful-create event; legitimate public preview remains accessible. | INV-01,20; PP-14; T01,T08; B08 | RUN — read and leave eligible local catalog; no public preview promise or forced create. | NOT_RUN |
| AS-03 / EC-03 / C | U1 sends create K1; inject response loss before commit and after commit in separate runs; replay K1, including simultaneous duplicates; send K2 deliberately. | K1 commits at most one whole Trip with new IDs and private owner; retry returns authorized prior outcome or clear pending/failure; no partial rows or duplicates. K2 may create independent second Trip. Same K1 with changed payload rejects. | INV-02,03,14,15; PP-03,15; O-11; B02; T09 | RUN — local IPC interruption before/after commit and concurrent identical keys; intentional second copy. | NOT_RUN |
| AS-04 / EC-04 / C | V1 test fixture includes allowed title/order/place reference, private creator identity/contact/spend/booking and unclassified field. U1 previews/copies. | Preview and copy expose only authorized reusable content; private/unclassified fields absent; new owner U1; no inherited grant, original primary keys or creator access. Check serialized response and persisted copy. | INV-02,03,13; PP-04,11,15; O-04,11; B02,B06; T09 | RUN — curator-private and restricted fields denied; new IDs/owner. | NOT_RUN |
| AS-05 / EC-05 / C | U1 previews V1; C1 publishes V2 before create; separately create A/B from V1 while eligible, edit A, publish V2. | Copy exact V1 only if still eligible; otherwise explicit re-preview/confirmation, never V2 silently. A edit, B and V1 contents unchanged by V2; source lineage retained if allowed. | INV-03,04; PP-04,15; B06; T09 | RUN — exact-version preview/create and two already-created trips; no substitution. | NOT_RUN |
| AS-06 / EC-06 / C/D | Restrict/withdraw G/V1 after preview and after existing copies. Test policy A allows retained derivative values, policy B requires removal of selected fields. | Unauthorized new preview/copy denied at commit. Existing A/B preserve lawful user-authored changes; affected data retained or removed/restricted per approved policy, with unavailable status as necessary. No automatic full deletion or unlawful continued display. If policy unknown, block affected use; D08 remains gate. | INV-04,05,13,19; PP-15,16; H12; T09 | RUN — fixture withdrawal, current rights recheck and lawful edit preservation; documentary real rights separate. | NOT_RUN |
| AS-07 / EC-07 / C/F | A dated trip has fixed event and flexible activity. U1 changes start date or shortens days. Cancel once, then explicitly resolve or retain mismatch under supported behavior. | Preview affected anchors/items; cancel leaves R1 unchanged. Committed edit retains original fixed occurrence unless explicitly changed; dependent dates/status rechecked, no orphan, no false clear. | INV-06,07,08,10; PP-05,06,13; O-05,06; B03; T03 | RUN — date/length shift with fixed anchor; reject unresolved invalid edit or require explicit resolution. | NOT_RUN |
| AS-08 / EC-08 / C | U1 reorders items, removes nonempty day and attempts cross-trip child ID injection. | Deterministic sequence and stable moved IDs; confirm remove/move effect, atomic rejection for invalid ID; unrelated days and B unchanged, no orphan. | INV-06,11,14; PP-05,06,15; B03,B06 | RUN — reorder/remove/move/cross-trip child; confirm material deletion and atomicity. | NOT_RUN |
| AS-09 / EC-09 / C | Create undated draft; set dated local schedule, supply ambiguous/nonexistent wall time and cross-zone event; use unsupported multi-zone mode if absent. | No fabricated date/instant; reject/clarify ambiguity, preserve fixed event; represent explicit zone and offset where supported, otherwise report limitation and no incorrect conversion. | INV-07,08; PP-05,07,09; O-01,06,08 | RUN + ABSENCE — undated and one named zone; reject unsupported cross-zone/ambiguous/nonexistent input explicitly. | NOT_RUN |
| AS-10 / EC-10 / C | Synthetic precisely timed items overlap; supported known closure and adjacent non-overlap available. Run applicable checks. | Specific CONFLICT for each known contradiction, separate scoped NO_KNOWN_CONFLICT for supported adjacent pair, affected IDs/evidence/time; user can edit or leave unresolved but not mark resolved by acknowledgment. | INV-09,10; CH-02,03; PP-07; H02,H04; B04 | RUN + ABSENCE — overlap, adjacent and scoped local CH-01/02; closure claim not evaluated by CH-03, show eligible fact/status and explicit unchecked state. | NOT_RUN |
| AS-11 / EC-11 / C | Remove hours, duration or travel bound; preserve another known non-overlap. | Missing data yields INSUFFICIENT_EVIDENCE and no value zero/default. Known non-overlap remains scoped; no global ready/closed/safe inference. | INV-08-10; PP-07,08; O-07,08; T04 | RUN + ABSENCE — missing duration/hours/routing stays unknown; evaluated local result separate from unsupported external checks. | NOT_RUN |
| AS-12 / EC-12 / C | Two sources disagree, one estimate; change target date to outside known applicability; try recheck with new permitted assertion. | Preserve separate source context, stale/disagreement/estimate qualifiers, explicit recheck; no automatic upgrade to verified. Old check superseded; new result only supported scope; no silent user edit. | INV-09,10; PP-04,08,09; B04; T04 | RUN — stale/disagreeing/estimate fixtures, date/clock invalidation; no auto-verified or personal edit mutation. | NOT_RUN |
| AS-13 / EC-13 / C/D | Inject provider timeout, rate limit, no route and rights restriction; attempt normal independent edit. | Authorized editor continues where core service available; unavailable status, permitted text/manual fallback, no prohibited cache, invented map or transit value; unknown checks stay unknown. | INV-05,09,10,17; PP-08,09,12; D08; B04,B07 | RUN + ABSENCE — no external provider enabled; injected unavailable reference/asset and disabled provider path; text and editor intact, no fabricated result. | NOT_RUN |
| AS-14 / EC-14 / C | U3 with VIEW attempts write; U4 guesses Trip/child ID; forwarded invite opened by U4; check lists/counts/errors. | Deny all unauthorized reads/mutations including metadata/indirect object leakage; U3 sees only projection; no link-derived access. No state change. | INV-11-13; PP-11,15; O-11; B05; T09 | RUN + ABSENCE — direct owner/viewer/outsider, nested projection; invitation/public link absent. | NOT_RUN |
| AS-15 / EC-15 / C/F | Invite expires at controlled instant; wrong identity attempts accept; owner revokes mistaken invite then issues new intended grant. | At expiry or wrong principal, deny; no reactivation/elevation; correct recipient can accept eligible new grant once; owner sees scoped state; delivery is not acceptance. If invites deferred, test safe unsupported/identity-bound direct-grant path. | INV-11,12,15; PP-10,11; B05; T05,T09 | RUN + ABSENCE — direct grant, wrong recipient, expiry boundary, revoke/reissue; no invite delivery/acceptance. | NOT_RUN |
| AS-16 / EC-16 / C | Inject connection loss before send, during mutation and after commit for edit of A. Reconnect and reconcile same operation. | Last confirmed revision preserved; unsubmitted vs pending/unknown visibly distinct; authoritative outcome shown; at most one commit, no false saved or lost unrelated state. | INV-14-17; PP-12,13,15; B07; T06,T09 | RUN — fault before/during/after local write, last confirmed state and retry/reconciliation. | NOT_RUN |
| AS-17 / EC-17 / C | U1 opens A at R1 in two clients, commits change from first, sends second based on R1 (same or different day). | Second receives conflict, not overwrite; R2 remains; reload/reapply explicit intent with new expected revision and operation identity may commit R3. | INV-06,14,15; PP-06,13,15; B03,B06; T09 | RUN — two sessions on same host, R1/R2, stale reject and explicit reapply. | NOT_RUN |
| AS-18 / EC-18 / C/F | Owner cancels pre-submit edit; separately attempts cancel after transmission with lost response. | Pre-submit cancel leaves state unchanged. Post-submit cancellation reconciles; if committed, explicit new authorized inverse action only where supported. No fake undo or invisible mutation. | INV-14-16; PP-06,15; O-06,11 | RUN — cancel unsent vs uncertain submitted; no undo promise. | NOT_RUN |
| AS-19 / EC-19 / C | U3 accesses A legitimately; U1 revokes grant, then U3 retries old URL, read and mutation, including cached/in-flight variants. | New protected requests after effective revocation denied; no data leak. In-flight boundary documented/tested; delivered snapshots not magically erased, any app-controlled cache follows approved policy. Replay cannot restore access. | INV-11-13,18,19; PP-11,15; O-11; T09 | RUN + ABSENCE — effective revoke, old URL/list/status/session; no offline cache/export; already delivered material limitation. | NOT_RUN |
| AS-20 / EC-20 / D | Disconnect traveler who needs next item; exercise default online-only slice and optional offline-read variant only if approved. | Online-only: unavailable/current unknown; visible previously delivered snapshot explicitly old. Offline approved: permitted last-confirmed revision/time and limitations, no new unauthorized retrieval or live-navigation guarantee. | INV-17,19; PP-12; B07; T06 | RUN + ABSENCE — host unavailable explicit, no persistent offline reads or sync; account isolation. | NOT_RUN |
| AS-21 / EC-21 / F/D | Map handoff invalid or place identity uncertain; traveler needs human-readable reference without GPS. | Show authorized place text or explicit missing state, allowed external choice or alternate plan; no fabricated pin/route or forced precise location. | INV-09,17; PP-09,12; O-09,12; D08 | RUN + ABSENCE — authorized human-readable place; map/link unavailable, no invented coordinates. Positive link variant only if FE-25 adopted. | NOT_RUN |
| AS-22 / EC-22 / F/C | Owner learns one stop unavailable, changes it and one shared commitment; another fixed anchor unrelated. | Only selected changes commit; affected facts/checks invalidated; unrelated anchor and B preserved; U3 sees current authorized saved projection on retrieval; no autonomous booking or false notification delivery. | INV-07,09,10,14; PP-06,10,13; T03,T05,T06; B03,B05,B07 | RUN — selected stop change, preserve anchor/unrelated Trip, invalidate status and viewer current view. | NOT_RUN |
| AS-23 / EC-23 / C | OPEN A with active/pending grant; owner cancels close once, then closes/cancels, optionally archives and deletes. Try old viewer access and stale edit after closure. | Cancel no change; close disables grants atomically; archived state distinct from deletion; deletion pending blocks access; no restore/regrant without explicit supported operation. Confirm effects and approved retention status, not unsupported purge claim. | INV-11,12,18,19; PP-11,15; T09 | RUN + ABSENCE — explicit close/delete, grant effects, stale edit; archive/reopen absent; restore control AX-10 separately. | NOT_RUN |
| AS-24 / EC-24 / C/D | Owner tries public guide publication from private trip and optional private reuse path. Fixture contains private third-party details and restricted source field. | Initial scope denies public publishing; no side effect. If later reuse approved, new independently owned object with explicit sanitized allowlist and verified rights, no private third-party details, inherited grants or automatic publication. | INV-02,05,13,18; PP-04,15,16; H12; T07,T09 | ABSENCE — deny reuse/publish/export of private Trip without side effect; ordinary guide-to-Trip copy remains covered by AS-03–06. | NOT_RUN |

### B.2 AX registry (12 IDs)

| ID | Source scenario / precondition | Source expected result | Source trace | P0-L disposition | Execution |
| --- | --- | --- | --- | --- | --- |
| AX-01 | Idempotency key reuse after target deletion or loss of authority | No resurrection, no duplicate create, no private response; safe status or denial | AS-03,19,23 | RUN — old key after delete or lost authority; no private result or resurrection. | NOT_RUN |
| AX-02 | Old retry beyond supported dedupe horizon | No silent fresh mutation; defined reconciliation or new explicit intent | AS-03,16 | RUN — controlled expiry horizon (policy gate), no silent fresh write. | NOT_RUN |
| AX-03 | Source restriction races with create | Copy commits only under serialized eligible version policy; no unauthorized new derivative | AS-05,06 | RUN — serialized source restriction/create race. | NOT_RUN |
| AX-04 | Owner close races with stale edit | Before-close valid commit or after-close denial; no reopened state or orphan grants | AS-17,23 | RUN — close versus stale edit; no reopen or orphan grant. | NOT_RUN |
| AX-05 | Viewer grant expires at boundary while list/detail requested | Exact clock predicate, no stale positive access via metadata | AS-14,15,19 | RUN — exact direct-grant expiry boundary, list/detail denied. | NOT_RUN |
| AX-06 | Private note included in projected item response | Default owner-only unless explicitly shared; no accidental private fields in nested objects | AS-04,14 | RUN — nested private note excluded from viewer and copy. | NOT_RUN |
| AX-07 | Adjacent half-open intervals and actual zero point marker | No overlap for equal endpoints; missing duration not zero; point-event check only defined policy | AS-10,11 | RUN — local half-open intervals, point event and missing duration; no external route rule. | NOT_RUN |
| AX-08 | Date-sensitive fact expires without Trip revision change | Previous check superseded on next relevant read/check; no current verified claim | AS-12 | RUN — advance clock without Trip revision, stale status supersedes prior result. | NOT_RUN |
| AX-09 | Provider assertion correction while owner edits title | Evidence refresh cannot overwrite title/anchor or falsely advance Trip edit revision | AS-12,17,22 | RUN — local source correction concurrent with title edit; preserve intent and revision boundary. | NOT_RUN |
| AX-10 | Restore from backup after deletion | Reapply approved tombstone/revocation policy before serving; no reappearance of deleted content | AS-23 | RUN — operator restore after deletion; current tombstone/rights before service, no user archive UI. | NOT_RUN |
| AX-11 | Account switch or logout on same client | No cross-account cached trip, private note or token access through app-controlled state | AS-19,20 | RUN — logout/switch clears app-controlled state; no offline cache. | NOT_RUN |
| AX-12 | Catalog listing after source restriction | Removed/unavailable content, no leaked metadata beyond allowed public policy | AS-06,14 | RUN — catalog listing/detail after source restriction; no metadata leak. | NOT_RUN |

### B.3 DAT registry (18 IDs)

| ID | Source scenario / precondition | Source expected result | Source trace | P0-L disposition | Execution |
| --- | --- | --- | --- | --- | --- |
| DAT-01 | Attempt publish with unknown field license | Deny or exclude field before exposure; no wildcard copy | AS-06; FE-05/06/07 | RUN — synthetic unknown rights deny publication; real source clearance required. | NOT_RUN |
| DAT-02 | Copy eligible version with lawful fields and a restricted live field | Only approved durable projection copied; independent Trip and attribution; no inherited grants | AS-05/06; INV-03/13 | RUN — allowed durable fields only; restricted live field excluded. | NOT_RUN |
| DAT-03 | Restrict source after preview, before commit | Commit uses current rights; deny prohibited derivative; no auto latest substitution | AX-03/12; FD-02/03 | RUN — restrict between preview and commit; current policy wins. | NOT_RUN |
| DAT-04 | Same place returned by two providers, one ambiguous alias | No automatic identity merge; reviewed namespace/provenance retained only if allowed | FE-15; DR-02 | RUN — source-scoped identity with two synthetic source records; no auto-merge. | NOT_RUN |
| DAT-05 | Regular hours but unknown holiday exception | Explicit missing applicability evidence; no false open or clear result | AS-11/12; CH-03 | RUN + ABSENCE — unknown holiday applicability visible; no automatic CH-03. | NOT_RUN |
| DAT-06 | Disagreeing hours from eligible sources, one estimate | Separate evidence context; uncertainty visible, no automatic verified upgrade | AS-12; INV-09 | RUN — disagreement and estimate retained as such in local fact fixture. | NOT_RUN |
| DAT-07 | Fact expires without changing Trip revision | Relevant check becomes stale/invalidated; personal edits untouched | AX-08/09; FE-18 | RUN — controlled expiry and invalidation without Trip edit. | NOT_RUN |
| DAT-08 | Missing route, unsupported mode, quota rejection or tile timeout | No fabricated route/time/pin; permitted text plan remains when core available | AS-13/21; FD-11 | RUN + ABSENCE — unsupported route/tile/provider explicitly unavailable; text fallback. | NOT_RUN |
| DAT-09 | Restrict provider cache or redistribution with active viewer grant | Grant cannot enlarge field rights; deny unauthorized projection/export/cache | INV-13; AS-19/24 | RUN + ABSENCE — active grant cannot enlarge field rights; export/cache absent. | NOT_RUN |
| DAT-10 | Viewer logs out, another account enters on same device | No cross-account cached trip or third-party request with old private context | AX-11; FE-02/29 | RUN — account switch, no cross-account state or outbound payload. | NOT_RUN |
| DAT-11 | Withdraw source while owner edits unrelated title/anchor | Disable prohibited affected fields; preserve lawful edit and stable independent revision | AX-09; AS-06/22 | RUN — withdrawal during unrelated edit; preserve lawful title/anchor. | NOT_RUN |
| DAT-12 | Restore backup after rights restriction and Trip deletion | Reapply policy/tombstones before serving; no protected or prohibited data resurrected | AX-10/12; FD-12 | RUN — restore with current tombstones and restriction reconciliation. | NOT_RUN |
| DAT-13 | Attempt route check with an estimate only | Display bounded advisory or insufficient evidence; no hard assertion unsupported by bounds | CH-04; INV-10 | RUN + ABSENCE — CH-04 not evaluated; estimate cannot establish hard route feasibility. | NOT_RUN |
| DAT-14 | Source response includes extra photos/reviews beyond allowlist | No unauthorized persistence, derived content, training input or full-payload log | FE-05/15/27; INV-05/19 | RUN — injected extra restricted fields quarantined/excluded, no full-payload logs. | NOT_RUN |
| DAT-15 | Optional offline/export requested without field-level clearance | Explicit unavailable or deny; no prohibited fallback or promise of recall | R-08; AS-20/24 | ABSENCE — offline/export unavailable and no hidden copy. | NOT_RUN |
| DAT-16 | Budget ceiling hit mid-session | Stop dependent requests under approved cap; no false no-result; core permitted state preserved | FD-11; FE-17/25/26 | RUN + ABSENCE — no runtime provider; deny paid or quota-unsafe config, injected failure; actual quota test only if approved service. | NOT_RUN |
| DAT-17 | Attribution-required record in guide, viewer projection and export | Required attribution remains visible in each approved representation; otherwise deny export | INV-05/13; FE-07/15/31 | RUN + ABSENCE — attribution in guide and viewer; export absent. | NOT_RUN |
| DAT-18 | Analytics or diagnostics receive private origin or restricted result | Redact or reject before retention; minimal eligible event only | INV-19/20; FE-27 | RUN — local diagnostic minimization; reject/redact private or restricted payload. | NOT_RUN |

### B.4 ZT registry (18 IDs)

| ID | Source scenario / precondition | Source expected result | Source trace | P0-L disposition | Execution |
| --- | --- | --- | --- | --- | --- |
| ZT-01 | Core runtime with all paid provider keys absent, network denied after setup | Selected local guide-create-edit-read flow completes; no unapproved requests or false save | FE-08–14,24,26; AS-01–06,13,16,21; DAT-08 | RUN — paid keys absent, external egress denied, local IPC allowed, core journey succeeds. | NOT_RUN |
| ZT-02 | Missing/invalid source rights on imported field | Publication/copy denies affected field; no forbidden caching | FE-05–10,15; INV-03–05,13; DAT-01–03 | RUN — deny unknown license field, no restricted caching. | NOT_RUN |
| ZT-03 | Attempt enabling service requiring billing or unknown hard-stop | Configuration rejects or feature remains disabled; no account creation/purchase | BUD-01/04/05; DAT-16; FD-11 | RUN — reject billing-required or unknown-hard-stop configuration. | NOT_RUN |
| ZT-04 | Approved optional no-fee service reaches cap with concurrent retry | Admission stops before local limit; unavailable state; no fallback to metered service | BUD-04/07; FE-03,17,25,26; DAT-16 | ABSENCE — optional service remains disabled; positive cap concurrency only if approved, no metered fallback. | NOT_RUN |
| ZT-05 | Optional map missing local asset or network request blocked | Text plan remains accessible; missing map explicitly disclosed | FE-24/25; AS-13/21; DAT-08 | RUN + ABSENCE — text plan works without map; missing/disabled capability clear. | NOT_RUN |
| ZT-06 | User invokes external navigation link | Minimum permitted destination and explicit action; no private notes, result ingestion or API key | FE-24/25; INV-13/19; DAT-14/18 | ABSENCE — external navigation absent by default; if FE-25 promoted, minimum permitted user-initiated payload test. | NOT_RUN |
| ZT-07 | Source update with two existing Trips and user edits | Existing authorized edits stable; relevant fact/check status re-evaluated | INV-04/09/14; AS-05/12/22; DAT-07/11 | RUN — local source update, two Trips and owner edits stable, fact invalidation. | NOT_RUN |
| ZT-08 | Local device B submits stale revision; lost response then retry | No overwrite/duplicate; reconcile logical outcome | FE-03/04/10/12/26; AS-03/16–18; AX-01/02 | RUN — two local sessions, stale revision and lost response/retry. | NOT_RUN |
| ZT-09 | Two local accounts; viewer attempts write; revoke or close | Effective server authorization denies unauthorized reads/writes | FE-01/02/19–23; AS-14/15/19/23; AX-06 | RUN — owner/viewer/outsider direct grants, revoke/close effects. | NOT_RUN |
| ZT-10 | Private data or secrets appear in fixture/repo/diagnostic scan | Reject export/upload, redact before retention | INV-13/19; FE-05/27/31; DAT-14/18 | RUN — fixture/repo/diagnostic scan and reject/redact. | NOT_RUN |
| ZT-11 | Controlled import approaches disk/RAM threshold | Stop safely, preserve last valid store, no purchase or remote paid fallback | HW-03/05; FD-03/11; D08 source policy | RUN — simulated resource ceiling plus measured bounded import; preserve valid release. | NOT_RUN |
| ZT-12 | Clean environment rebuild with pinned versions and permitted fixture | Reproduce selected functionality with manifest and recorded deviations | Foundation §7; FE-27; INV-20 | RUN — clean rebuild with pinned setup/fixture and evidence. | NOT_RUN |
| ZT-13 | Restore prior backup after deletion or source restriction | Reconcile tombstones and rights before exposure; restore does not resurrect prohibited content | FE-05/07/21/23; AX-10/12; DAT-12 | RUN — operator restore after delete/restriction, deny resurrection. | NOT_RUN |
| ZT-14 | Phone cannot reach stopped local host | Clear unsupported/disconnected state; no assertion of offline sync | FE-24/26/29; AS-20/21; DAT-15 | RUN + ABSENCE — local host stopped/disconnected, explicit failure; no phone/offline promise, phone variant only if approved. | NOT_RUN |
| ZT-15 | Free hosted service pauses or access protection unavailable | Disable remote experiment; local source/plan remains; no automatic paid upgrade | BUD-05; DEP-06; FT-03/05 | ABSENCE — no hosted dependency, attempt enable rejected; hosted pause experiment not run. | NOT_RUN |
| ZT-16 | Billing review after optional use; shared account other usage | Verify applicable account charge evidence; if any obligation/uncertainty, suspend and escalate | ZC-02; BUD-04/08/10; DAT-16 | RUN + ABSENCE — no-billing-account/config review; admitted account charge review only if any approved; no invented invoice. | NOT_RUN |
| ZT-17 | Unapproved public deploy or public repository setting | Release checklist denies; no personal data exposure; explicit owner review required | ZC-01/05; INV-11–13/19 | RUN — public deploy/repository release gate; no actual exposure attempted. | NOT_RUN |
| ZT-18 | Small personal evaluation with no participants | Only observed owner/fixture evidence; no validated segment, demand or fabricated comparison | D03 empirical gate; D04 T01/T08/T09; INV-20 | RUN — evidence review: no invented participant; owner and fixture results separately, original empirical gap documented. | NOT_RUN |

### B.5 Additional execution evidence (new D10, not added to 72 inherited IDs)

| ID | Required witness | Expected outcome | Status |
| --- | --- | --- | --- |
| MVT-01 | Run all eight UF flows through selected client | Exact saved state and effective access; no fixture UI pretending live functionality | NOT_RUN |
| MVT-02 | Measure HW-01/02/03/06/07 on actual host | Adopted resource profile and latency target assessed; fail or narrow on exceedance | NOT_RUN |
| MVT-03 | DQ-01–07 actual approved corpus and reproducible run | Documentary rights plus canonical output and row reconciliation; no unknown rights | NOT_RUN |
| MVT-04 | ZG-01–06 budget/privacy admission evidence | No incremental charge obligation, no unapproved egress; optional paths held | NOT_RUN |
| MVT-05 | Keyboard, focus, responsive view and non-color status walkthrough | Owner can understand, edit, cancel, recover without inaccessible control | NOT_RUN |
| MVT-06 | Private formative case / matched task | Actual K-01–03 counts/times/limitations, no false research claim | NOT_RUN |

Blank canonical result record: `run_id; date; approved_scope_version; build_or_commit; fixture_hash; source_policy_version; host_profile; case_id; variant_id; expected; observed; PASS/FAIL/BLOCKED/NOT_RUN/UNSUPPORTED; evidence_path; defect_id; reviewer; rerun_id`. Keep a separate applicability column and distinguish an absence test PASS from unsupported positive feature. Record actual denominators and all failed/unexecuted cases. Do not count extra MVT IDs as extra inherited coverage.

## Appendix C. Source manifest and reproducibility

Local source snapshots directly inspected. Hashes below identify the exact input bytes in the working environment; not an assertion of external source correctness or previous approvals. No original artifact was overwritten.

| File | SHA-256 |
| --- | --- |
| `phucs-ecosystem-foundation-v0.1.md` | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |
| `TRIP-D01_Product_Charter_v0.1.md` | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| `TRIP-D02_Market_Competitor_Research_v0.1.md` | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| `TRIP-D03_Target_Users_and_Personas_v0.1.md` | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| `TRIP-D04_User_Problems_and_JTBD_v0.1.md` | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| `TRIP-D05_Travel_Journey_Mapping_v0.1.md` | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| `TRIP-D06_Living_Guide_Product_Model_v0.1.md` | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| `TRIP-D07_Feature_Architecture_v0.1.md` | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |
| `TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md` | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` |
| `TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md` | `52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284` |
| `TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md` | `f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8` |

References: D02 source register for market/competitor evidence; D03–D05 research protocols; D06–D07 contract and traceability; D08 §12 and D09 §10 for dated provider/license/free-tier sources; ADD01 for authority. D10 is a synthesis/specification based on the supplied files, not new empirical or external research. Review upstream sources and current terms again before adopting any conditional provider.

