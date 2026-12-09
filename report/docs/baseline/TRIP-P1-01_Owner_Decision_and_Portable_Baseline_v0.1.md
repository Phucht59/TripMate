# TripMate | Owner Decision & Portable Product Baseline

**ID:** TRIP-P1-01 / Phase 0 decision overlay  
**Version:** v0.1  
**Date:** 30 November 2026  
**Status:** Owner directions recorded; revised implementation profile proposed; Phase 1 product definition may proceed.  
**Authority:** Owner's response immediately following TRIP-D12. This record is not a fabricated signature, test result, or blanket approval of every predecessor proposal.

## Executive decision

TripMate is the next active major project in the ecosystem, ahead of OpsLens. It is a private, zero-incremental-cash personal software product, directed toward a Portable Travel Companion rather than a laptop-only planner. Develop a Flutter mobile experience and a web experience locally before considering any hosting or public distribution. Replace formal empirical user research with pragmatic multi-source desk research, insight synthesis, design judgment and personal product evaluation. Use free, open or already available legitimate data and tools. Preserve the Living Guide to independent editable Trip to controlled sharing journey.

The owner explicitly accepts subjective insights for product design and does not require recruitment, scientific validation or formal permission requests as a research process. This does not establish empirical market claims, permit use of private records belonging to others without authorization, or establish rights to redistribute a dataset. Prefer a short source/terms record instead of a burdensome legal review. Do not use cracked executables, stolen or leaked datasets, circumvention of paid access, or unverified downloads as dependencies. They are unnecessary for the zero-budget objective and undermine security and reproducibility.

## 1. Recorded owner directions

| ID | Direction | Status |
| --- | --- | --- |
| OD-01 | Prioritize TripMate implementation ahead of OpsLens. | OWNER ESTABLISHED |
| OD-02 | Research through reading multiple sources and synthesizing insights; accept subjective product judgments. | OWNER ESTABLISHED |
| OD-03 | No scientific study, formal interviews, recruitment or statistical validation is required for this personal project. | OWNER ESTABLISHED |
| OD-04 | Build a Flutter mobile experience and a web experience; develop and test locally first, without hosting. | OWNER ESTABLISHED |
| OD-05 | Prefer free or already available datasets, without unnecessary permission paperwork. | OWNER ESTABLISHED; use eligible legitimate data as the operating interpretation |
| OD-06 | Portable Travel Companion is the desired use context. | OWNER ESTABLISHED |
| OD-07 | Zero incremental cash spend, personal use, no current commercialization or public release. | CARRIED FORWARD from ADD01 and prior explicit direction |

The owner's message also expressed willingness to use cracked resources. This is recorded as a desire to avoid cost, not as an approved dependency acquisition policy. Authorized free/open alternatives are the default. No acquisition, download, external account setup, deployment or source edit was performed by this record.

## 2. Effective precedence and reconciliation

Read explicit owner directions above first; retain ADD01 for unchanged constraints; use D12 as historical audit and decision register; use D06/D07 for domain contracts and D10/D11 for scoped acceptance and controls where compatible. This overlay supersedes conflicting *proposed* assumptions, not evidence or source-specific terms. Preserve all historical files and IDs. Do not propagate new scope as a tested result.

| Source | Change of interpretation |
| --- | --- |
| Ecosystem Foundation §§3, 8–10 | Explicit priority review now favors TripMate. OpsLens is deferred as active major implementation, not cancelled or completed. The G4-or-priority-review branch of TRIP-002 is satisfied in direction by OD-01; TRIP-001 contract acceptance and applicable engineering-entry controls still need evidence. G5 is unchanged and not achieved. |
| D01 | Travel Companion direction is now the owner's desired use context. Personal utility supersedes launch framing. |
| D02 | Competitor evidence is a source of product insights, not proof of demand or differentiation. No compulsory hands-on market benchmark or commercial validation. |
| D03 | The 12–15 interview/recruitment plan and persona validation gate are deferred for current scope. Proto-personas remain hypotheses. No replacement participant counts or fabricated evidence. |
| D04 | Jobs and pain points inform prioritization through desk synthesis and owner judgment. Formal empirical problem-scoring gates no longer block personal product design. |
| D05 | Before/During/After remains a useful journey model; During Travel retrieval becomes a first-class design objective. No observed journey is claimed. |
| D06 | Independent copy, exact version, owner/viewer permissions, fact provenance, honest status, revision/retry and deletion rules remain relevant. Revisit online-only and single-host proposals for portability. |
| D07 | Eight boundaries remain logical, not services. Reassess FE-24/25/29/31 and their dependencies for portable retrieval and controlled transfer. Do not promote unrelated features. |
| D08 | Prioritize original guides and bounded free/open data; paid API models remain reference only. Use concise source/version/terms/attribution notes and deny unknown restricted fields. No need for custom permission requests where an applicable license already grants use. |
| D09 | Zero-cost/local-first unchanged. Mobile + web replaces web-only preference. Hardware and iOS tooling admission still unresolved. |
| D10 | P0-L host-only/single-client/online-only is not sufficient as the final product target. The 24 Must/2 Should/6 deferred catalog is a reference, not a newly approved portable scope count. Reclassify only capabilities needed by the new topology. |
| D11 | Reopen relevant security, offline, cache/transfer, revocation, backup, device-loss and resource risks. Simplify documentation and keep actual integrity/cost controls. |
| ADD01 | ADD-05 and ADD-10 are superseded by OD-02/03 and OD-01. ADD-04's open topology is narrowed by OD-04/06; other owner constraints remain. |
| D12 | Resolve priority and reduced research direction. Replace B0-PERSONAL-L as the proposed end-state with B1-PORTABLE-PERSONAL. Device/network details and portable architecture remain open; approval of all 15 D12 decisions is not inferred. |

## 3. Revised product baseline — B1-PORTABLE-PERSONAL (candidate)

**Core promise:** Discover a useful guide, turn it into a personal itinerary, adjust it, and have the plan available on the trip.

| Surface | Proposed responsibility |
| --- | --- |
| Mobile (Flutter) | Primary travel companion; trip/day view, details, personal edits as supported, explicit data freshness and offline availability. |
| Web | Comfortable planning on desktop: discover/preview, create, organize days and activities, review and manage trips. May use Flutter Web and shared packages, or a separate web UI if justified; the owner has not selected a web framework. |
| Local data/authority | Persist eligible guide versions and independent trips; enforce access and revision rules. Do not assume two independently writable databases are synchronized. |
| Portable retrieval | Minimum proposed acceptance: the owner can open a prepared trip on the phone with the laptop switched off and network unavailable. Test on actual supported device; no automatic sync implied. |
| Transfer | Evaluate explicit authorized local transfer of a bounded trip package or device-first authority; preserve IDs, source version, order, time zone, rights and revision. No silent overwrite or public link. |
| Mapping | Text and eligible coordinates first; local map or external navigation optional. External navigation may need connectivity; never promise offline navigation by default. |
| Data supply | Start with a small original guide and an eligible bounded dataset; simple normalization, duplicate checks, attribution and repeatable import. |
| Sharing | Retain access-controlled sharing intent from G5. Distinguish live authoritative views from deliberately exported owner copies. Do not call a copied file revocable or current after handoff. |

Proposed first corpus remains one city, one or two guides and roughly 20–50 eligible places, subject to actual usefulness and resources. No city or actual itinerary selected here. No marketplace, creator platform, booking, expense management, AI engine, real-time editing, public accounts, paid hosting, or world-scale geospatial processing in the first slice.

### 3.1 Portable operating model options (not selected)

| Option | Model | Trade-off |
| --- | --- | --- |
| A — Flutter shared codebase | Flutter mobile and Flutter Web; shared domain, data format, UI components where useful. | Fewer client codebases; native and browser storage, lifecycle and accessibility need separate tests. |
| B — Flutter mobile + separate web UI | Share schema and business contracts; web client uses a separate framework. | Web-specific ergonomics may improve; more implementation and duplicated UI effort. |
| C — Device-first authority | Mobile owns the portable trip; web plans a draft or uses a deliberate local transfer flow. | Works away from laptop; needs clear transfer/import rules and ownership boundary. |

A/B are client choices; C is an authority topology and can coexist with either. Prefer testing A with a device-first or explicitly transferred portable plan before committing to additional client infrastructure. A localhost web application alone does not satisfy portability. Flutter Web/PWA can be explored as a no-cost fallback on the actual phone; browser storage durability, secure-context installation and offline behavior must be demonstrated rather than assumed. D09 §3 and references Z12–Z13 document macOS/Xcode and constrained free personal iOS provisioning; Mac availability and actual supported device are not established by this decision. If native iOS cannot be built under existing resources, preserve Flutter development direction, test a legitimate no-cost web/offline path, and disclose the limitation; do not purchase signing or hardware or use unauthorized signing bypasses.

### 3.2 Minimal portable data contract to resolve in Phase 1

- Define one authoritative writer per trip revision at a time or deliberately support a validated conflict policy. Do not add distributed sync by default.
- Keep user-owned offline data on the device only as permitted. Imported restricted provider payloads are excluded. Mark snapshot timestamp/version and any stale or unknown information.
- A phone with no connection may display a previously authorized owner-owned copy; never imply instantaneous remote revocation, server-verified freshness or live collaborator updates. Viewer persistent offline access is not automatically permitted.
- Use explicit transfer identity, versioned format, validation and transactional acceptance; reject malformed, wrong-owner, unknown-rights or incompatible packages; repeat import cannot create unintended duplicates. Choose import semantics later.
- Device loss, local backups, lock-screen access and deletion are assessed with the actual topology; independent backup and restore remain important, not automatic cloud upload.
- Keep privacy/security/retention decisions proportionate to actual data; use synthetic fixtures for negative authorization and failure tests. No research-participant personal data needed.

## 4. Insight-driven product development

Use a lightweight source-to-feature chain:

`Source observation -> interpretation -> user problem/job -> feature idea -> personal task/acceptance check -> decision`

Sources can include official competitor documentation, public app reviews, travel communities, videos/blogs, official travel information and personal experiences. Public comments are self-selected; vendor descriptions are marketing evidence; the owner's experience is one case. Cite/link the source and date when useful, paraphrase rather than copy protected expression, identify contrary examples, and label inference as judgment. Do not invent interview quotes, survey results, prevalence estimates or validated personas. No sampling quota, formal interview protocol, statistical significance test or academic citation style is an entry gate.

Use a compact insight record only when it changes a design decision: source/URL or personal observation, observed behavior, inferred need, linked PP/FJ/OP/FE ID where relevant, proposed feature, alternative, confidence/limitation, intended personal test. Reuse D01–D12 findings; do not rewrite their research documents. Product inspiration from existing UX is allowed; avoid copying proprietary assets or entire designs. For real content, retain minimal source/version/terms/attribution metadata and respect applicable usage restrictions. No need to contact a data provider when the terms already clearly permit the planned operation.

Success is personal task usefulness and technical correctness, not market conversion or a statistically validated improvement. A short walkthrough on the actual target device plus repeatable fixtures is sufficient formative evaluation. Existing 25% planning-effort proposal is a directional comparison only, not a mandatory research threshold.

## 5. Gate disposition and owner decision crosswalk

| D12 decision | Current disposition |
| --- | --- |
| DEC12-01 | Owner intent confirmed. |
| DEC12-02 | Revise P0-L for mobile + web and portable use; precise feature scope remains candidate. |
| DEC12-03 | Portable selected; actual device, offline read/edit depth and sharing topology open. |
| DEC12-04 | Replace formal empirical research gate for personal project with desk insights and personal evaluation; no market validation claim. |
| DEC12-05 | Explicit priority review: TripMate first. TRIP-001 closure and entry evidence remain distinct. |
| DEC12-06 | Existing hardware/free entitlement constraint retained; Flutter selected as mobile framework, web framework/backend/database open. |
| DEC12-07 | Free/open/existing eligible data direction established; exact release/fields and corpus still open. |
| DEC12-08–11 | Domain integrity remains; revise timing, sharing, local persistence, retention and recovery for portable design. Exact policies open. |
| DEC12-12 | Zero-cost/no paid fallback remains; runtime configuration evidence not obtained. |
| DEC12-13 | Preserve 72 inherited scenario parents, reclassify applicability with portable topology; add targeted mobile/transfer cases, no fabricated results. |
| DEC12-14 | One major implementation track, short slices and practical scope control recommended. |
| DEC12-15 | Private distribution unchanged; no public hosting or portfolio publication authorized here. |

Phase 0 document production: complete (12/12 + ADD01). Phase 0 direction: owner revisions recorded; proceed with revised Phase 1 definition rather than seek formal participant evidence. This is not a blanket owner signature accepting every proposed scope, threshold or residual risk. Phase 1: GO for bounded product definition. Engineering entry: resolve portable authority/device path, basic local setup and source/fixture plan before building the affected slice; do not hold for interviews, monetization, or an unused provider benchmark. G5/MVP release: NOT_RUN, no implementation evidence. Public release and new spending: outside scope.

## 6. Phase 1 — shorter, actionable work plan

| Package | Practical deliverable | Exit |
| --- | --- | --- |
| P1-01 Owner decision | This overlay and revised target; open device/transfer choices noted. | Owner directions recorded; not a full scope approval. |
| P1-02 Product & UX | One concise PRD, mobile/web information architecture, core screens and prototype; Before/During emphasis. | Walk through guide -> trip -> edit -> portable retrieve/share; prioritize fewer screens. |
| P1-03 Data & domain | Small fixture/corpus plan, data contracts, one authority/transfer strategy, privacy and recovery behavior. | No silent overwrite, unauthorized access, unknown-rights copy or false freshness. |
| P1-04 Engineering options | Inspect existing OS/devices/RAM/disk, test Flutter mobile/web tooling and local portable storage options; choose minimal architecture. | Existing resources and legitimate free tooling fit; no required billable service. |
| P1-05 Build handoff | Scope reconciliation, compact acceptance matrix, vertical slices and resource gates. | Clear supported/unsupported modes and testable entry/exit; no extra research documentation needed. |

Proceed to P1-02 next. Keep P1-03/04 focused and combine overlapping decisions. Proposed first build order: small synthetic guide -> independent trip -> edit -> save and recover -> portable retrieval with laptop off/network off -> controlled sharing -> bounded eligible dataset import -> local reproducible validation. Revisit actual dependency order at handoff. A temporary fixture checkpoint is not a private MVP release. No fixed duration promised.

## 7. Open items for the next design pass

1. Confirm target phone OS, existing build tools and whether a compatible Mac is available if native iOS is required; actual hardware measurements pending.
2. Decide whether web is Flutter Web or a separate UI, and whether it edits the authoritative trip or produces a transferable draft.
3. Decide minimum portable read versus offline edit, manual transfer versus direct local communication, and what sharing means when devices are disconnected.
4. Choose a useful first city/guide and actual eligible dataset. A private owner case can be selected during design; no external participants needed.
5. Revisit FE-29 and FE-31 in D10, FE-24 and FE-25, and mobile-specific recovery/security cases. No feature-count or test-pass claim until revised scope is reviewed and tested.

These are design choices and engineering questions, not a questionnaire or blockers to starting UX work. Default to no spending, no public hosting, no external service dependency, and no avoidable complexity. The project must eventually be usable, not merely well documented.

## Source notes

- `TRIP-D12_Phase_0_Review_and_Approval_v0.1.md`: §§2–3, 7–9; AUD-01–03, AUD-05–11, AUD-15–17 and DEC12-01–15.
- `TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md`: ADD-01–10, document-by-document overlay.
- `phucs-ecosystem-foundation-v0.1.md`: §§3, 5, 7–10, G5, TRIP-001/002 and proposed OpsLens-first policy.
- `TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md`: §§2–3, 6, 8–10, FE scope, ZG and DoD.
- `TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md`: native iOS and browser constraints, FT-10, DEP-03/05, ZR-12, sources Z12/Z13. Historical source snapshot; no new live verification in this record.
- Owner message following D12 is the authority for OD-01–06. Historical sources remain unchanged.
