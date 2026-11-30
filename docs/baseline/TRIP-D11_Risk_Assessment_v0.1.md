# TripMate | Consolidated Risk Assessment & Release Assurance

| Field | Value |
| --- | --- |
| Artifact | TRIP-D11 |
| Version | 0.1 |
| Prepared | 2026-11-30 |
| Phase | 0 — Product Discovery |
| Status | Risk specification drafted; no controls implemented, verified or accepted; D12 review pending |
| Candidate scope | D10 P0-L, subject to approval; P0-F fixture checkpoint is not a personal MVP |
| Authority | Personal project, VND 0 incremental cash, local-first, no current commercial/public release |
| Inputs | D01–D10, ADD01 and Ecosystem Foundation (actual snapshot manifest in Appendix C) |
| Decision requested | Approve, narrow or hold risk treatment and phase gates; no spending, implementation, stack selection or release authorized |

## Executive summary

TripMate's immediate risk is not market share or monetization. It is failure to deliver a useful, safe, recoverable local product within existing equipment and owner capacity. The proposed P0-L scope still includes identity-bound sharing, durable independent copies, versioned content, source rights, deterministic time checks, atomic edits and reliable recovery. Those are correctness responsibilities rather than optional complexity. By contrast, paid provider APIs, public hosting, native distribution, automated external checks, offline synchronization, collaborative editing, creator publishing and commercial growth do not belong in the default release boundary.

The main exposure clusters are (1) unauthorized access or content retention, (2) lost or duplicated personal edits and resurrection on restore, (3) hidden network calls and charge obligations, and (4) delivery/resource pressure and a laptop-only mode that may not meet actual travel needs. All are prospective risks, not incident findings. Prior documents specify many controls but no actual implementation or evidence of effectiveness is available. This report uses an explicitly judgment-based ordinal screening matrix, not estimated incident probabilities or expected losses. A hard blocker is independent of score; an attractive demo, low likelihood, or favorable task timing cannot compensate for a critical violation.

Recommend fixture-only, loopback-only engineering after scope and ecosystem priority approval. Before real content or personal data use, require source/field/operation clearance, a reviewed identity/session/retention model, measured resource fit, backup and restore policy, and tested negative cases. Before private MVP acceptance require actual end-to-end and canonical evidence, all applicable critical tests, zero incremental cash obligation and no unapproved egress. Explicitly disclose the local-only G5 interpretation and research limitations. Any uncertain rights, charge, access or restore condition fails closed. No software has been written; no hardware measured, accounts audited, data imported, interview conducted or acceptance test executed.

## 1. Scope, evidence and authority

### 1.1 Direct predecessor review

The attached Markdown snapshots were opened directly. The risk assessment synthesizes their specific risks and gates rather than replacing their terminology. The original files and historical assumptions remain unchanged. ADD01 is controlling for commercial and budget assumptions, not a blanket waiver of integrity, research or rights obligations. D10 remains a proposed scope and acceptance plan. Risk controls added in D11 are proposed until reviewed and implemented. The actual user constraints are effective now. The Foundation's TRIP-002 dependency on TRIP-001 and G4 or explicit priority review remains; no implementation authorization is inferred.

| Input | Risk evidence / anchor | Treatment in D11 |
| --- | --- | --- |
| Foundation | §3 one major implementation track, G4/G5; §7 reproducibility and separate data; §9 TRIP-001/002 | RK-01,31,34,36; separate entry and G5 gates |
| D01 | §5–9 independent copy, controlled sharing, broad scope and content/rights/competitive risks | RK-02,04,11,14,17,19 |
| D02 | §4.4 B01–08; §6–10 competitor parity, localization, trust, supply, complexity, evidence staleness | RK-03,04,14,15; historical desk research only; no new commercial validation |
| D03 | §7–9 privacy, sample and gate; §11 research risks, H01–12 | RK-03,30,33; owner-only evidence separated; ADD-05 proposed |
| D04 | §8 T01–09; §10 materiality versus solution/integrity; §12.2 DR-01–11 | RK-02–04,11,15,19,21,30,32; do not score unobserved problems |
| D05 | §8 EC-01–24; §12.3 JR-01–11; recovery and journey assumptions | RK-03,05,12,15,17–21,29,33; preserve EC↔AS IDs |
| D06 | §7 authorization, §10 operation identity/revision, §11 privacy, §12 INV, §13 AS/AX, §15.2 risks | Domain hard blockers; proposed retention, dedupe and in-flight policy below |
| D07 | §3 FE-01–32, §6 slices, §7 FD-01–14, §10.1 dependency risks | Failure ownership and supported/absent paths, not deployment units |
| D08 | §5 field rights, §6 fallback, §9 security, §11 DAT/DD decisions | RK-11–15,21–22,27,35–36; source review, no actual data clearance |
| D09 | §5 BUD-01–10, §6 HW-01–08, §9 ZT and ZR-01–14 | Full mapping and no-fee controls; no new hardware or paid service |
| ADD01 | ADD-01–10 and §3 overlays | User boundaries effective; proposed changes to research, deployment, G5 limitations need D12 |
| D10 | §2–10 P0-L, FR/NFR/DQ/ZG, K/G, DoD, slices; Appendix B 72 scenarios | Primary risk applicability reference, all NOT_RUN; no scope freeze |

### 1.2 Status vocabulary and limits

- **USER**: VND 0 incremental spend; personal/noncommercial and not public; local-first. No automatic changes to these constraints. Existing electricity, time and equipment wear are resources, not proven zero total cost.
- **INH**: carried obligation or working baseline, such as Guide/Trip isolation, private access, no silent overwrite, G5 and priority dependency. D06 marks some implementation details PROP/GATE; that distinction remains.
- **PROP**: suggested P0-L scope, ranking, mitigation design, topology, threshold or procedure. Not owner approval, stack or service choice.
- **OPEN / NOT_RUN**: no evidence yet. **BLOCKED**: required prerequisite missing. **UNSUPPORTED**: capability intentionally absent; negative safe-absence tests still required where specified. **PASS/FAIL** require actual recorded evidence; never assigned here. A conditional risk is not automatically closed because its probability is low.
- **Entry** permits only work whose scope/priority/resource assumptions are accepted; **fixture checkpoint** permits only synthetic/cleared nonpersonal data; **real-data admission** and **private MVP acceptance** are separate. Public or commercial release is not an available gate.

D11 is an internal design assessment, not an external legal opinion, security audit, penetration test, resource benchmark or current provider-account audit. No new external claims or changing prices are introduced; the provider and tool documentation in D08/D09 remains historical, must be rechecked at actual admission, and cannot grant rights automatically. The accountable roles below are proposed hats worn by a solo owner, not assigned staff or proof of independent review. If specialist review is unavailable, exclude ambiguous sources/capabilities rather than presume clearance.

## 2. Risk method and decision matrix

### 2.1 Assessment grain

One risk is an uncertain cause/event and a consequential outcome under the proposed P0-L deployment. RK identifiers are new consolidation IDs, not replacements for DR, JR, FD or ZR. Separate inherent planning rating (assuming exposure if controls absent) from residual exposure after verified controls. Since no controls have been tested, actual residual risk is UNKNOWN for every row. A stated residual limitation is a predicted remaining exposure, not a post-control score. Do not use a numeric score to waive a binding condition. Re-rate with real evidence at each slice or after material change; record reason, prior rating, evidence and decision. Scores are ordinal screening only, no probability multiplication, statistical model, expected monetary loss, or risk-adjusted schedule.

| Level | Likelihood (planning judgment, not frequency) | Impact (worst credible consequence in declared scope) |
| --- | --- | --- |
| 1 | Unlikely in current bounded mode; would require unusual condition | Minor inconvenience; local reversible issue, no integrity/rights/cost impact |
| 2 | Possible when a dependency/edge case is encountered | Local rework or degraded optional function; no critical breach |
| 3 | Plausible under normal iteration, interruptions or changes | Major rework, unusable core task, serious resource or availability limitation |
| 4 | Expected pressure/repeated exposure in development, absent prevention | Critical unauthorized access, data corruption/loss, prohibited rights/charge, or governance violation preventing safe work/release |

Screening score = L × I (1–16). 1–3 LOW; 4–6 MODERATE; 8–9 HIGH; 12–16 CRITICAL. Not all integer scores are possible. A score of 4 can be a hard blocker (low likelihood, critical impact). All ratings below are author proposals based on predecessor constraints, not measurements. The matrix uses four levels to avoid pseudo-precision.

| Impact / Likelihood | L1 | L2 | L3 | L4 |
| --- | --- | --- | --- | --- |
| I4 | 4 MODERATE | 8 HIGH | 12 CRITICAL | 16 CRITICAL |
| I3 | 3 LOW | 6 MODERATE | 9 HIGH | 12 CRITICAL |
| I2 | 2 LOW | 4 MODERATE | 6 MODERATE | 8 HIGH |
| I1 | 1 LOW | 2 LOW | 3 LOW | 4 MODERATE |

### 2.2 Disposition overrides

| Class | Rule |
| --- | --- |
| HARD | Block affected operation or release until mandatory controls and evidence are satisfied. No discretionary acceptance of unauthorized access, invalid rights, corrupt/duplicated committed state, hidden cost or false verification. Fixture-only work may test the control in isolated disposable conditions after entry approval. |
| ENTRY | Before starting affected engineering work require authority, scope and safe resource admission. Unresolved priority, unsupported hardware or unbounded workload means HOLD or reduce scope. |
| REAL_DATA | Block collection/ingestion or sole-copy personal use until consent, retention, recovery and rights policy fit. Fixture work may proceed within approved scope. |
| CONDITIONAL | Default disabled. No positive capability claimed. Safe-absence evidence required; adoption requires separate approval and re-evaluation of all applicable hard controls. |
| REVIEW | Product/effort/context limitation can be accepted only with explicit scope, evidence or disclosed uncertainty and owner review. Cannot override HARD or USER conditions. |

For risk reporting use a frozen list and status per row, not a blended readiness percent. New risks are appended; duplicate concerns may reference existing RK rather than inflate counts. Any newly identified critical failure is reported immediately, irrespective of initial rating. Do not treat D11 as risk acceptance.

## 3. Consolidated risk register (all OPEN / NOT_RUN)

The table summarizes inherent screening and primary accountability. Section 3.2 contains the concrete prevention, detection, stop and residual treatment for each row. L/I estimates are intentionally conservative planning judgments. No probability or actual loss has been calculated.

| ID | Domain | Risk event / consequence | L | I | Score / band | Disposition | Proposed role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RK-01 | Governance | Implementation starts before priority/scope approval, splitting effort across ecosystem tracks | 3 | 4 | 12 CRITICAL | ENTRY | Owner |
| RK-02 | Scope | Feature parity, maps, AI, expenses or infrastructure inflate the core | 4 | 3 | 12 CRITICAL | ENTRY | Owner |
| RK-03 | Evidence | Research assumptions or founder preferences treated as validated demand | 3 | 3 | 9 HIGH | REVIEW | Owner / research role |
| RK-04 | Value | Current workflow or spontaneous/no-plan alternative is equally useful; effort exceeds benefit | 3 | 3 | 9 HIGH | REVIEW | Owner / research role |
| RK-05 | Availability | Localhost inaccessible on phone or away from host; travel companion expectation exceeds actual mode | 4 | 3 | 12 CRITICAL | REVIEW | Owner / engineering role |
| RK-06 | Cost | Metered API, paid trial, billing attachment or shared entitlement creates obligation | 2 | 4 | 8 HIGH | HARD | Owner / operator |
| RK-07 | Cost / privacy | Hidden egress via assets, fonts, telemetry, map glyphs, SDK or automatic fallback | 3 | 4 | 12 CRITICAL | HARD | Engineering / operator |
| RK-08 | Availability / cost | Optional free hosting pauses, quotas drift or service disappears | 2 | 3 | 6 MODERATE | CONDITIONAL | Operator |
| RK-09 | Resource | RAM/disk or competing processes insufficient for local toolchain or imports | 3 | 3 | 9 HIGH | ENTRY | Operator / engineering |
| RK-10 | Resource / delivery | Native iOS, emulator, large spatial engine or platform choice incompatible with existing devices | 3 | 3 | 9 HIGH | CONDITIONAL | Owner / engineering |
| RK-11 | Licensing | Unknown or incompatible source-field-operation rights; private use mistaken for license exemption | 3 | 4 | 12 CRITICAL | HARD | Owner / content-rights role |
| RK-12 | Licensing / integrity | Withdrawal or license change races with copy, or lawful personal edits erased | 3 | 4 | 12 CRITICAL | HARD | Engineering / content-rights role |
| RK-13 | Data quality | Ambiguous entity matches, duplicates, orphan rows or invalid sequence corrupt catalog | 3 | 3 | 9 HIGH | HARD | Data / engineering role |
| RK-14 | Content | Curation effort exceeds benefit or available guide coverage too narrow | 3 | 3 | 9 HIGH | REVIEW | Owner / curator |
| RK-15 | Trust | Stale, missing, disputed or estimated facts imply readiness or verified truth | 3 | 4 | 12 CRITICAL | HARD | Data / engineering role |
| RK-16 | Time | Date shift, zone ambiguity, cross-midnight or fixed event silently changes commitment | 3 | 4 | 12 CRITICAL | HARD | Engineering / product role |
| RK-17 | Integrity | Guide versions or multiple Trips share mutable fields; copy creates private-data leak or partial plan | 3 | 4 | 12 CRITICAL | HARD | Engineering / data role |
| RK-18 | Integrity | Concurrent stale edits, cancel after submit or retry cause overwrite, duplicate or false success | 3 | 4 | 12 CRITICAL | HARD | Engineering role |
| RK-19 | Authorization | Local role toggle, object/child ID guessing or stale access leaks another Trip or private notes | 3 | 4 | 12 CRITICAL | HARD | Engineering / security role |
| RK-20 | Authorization | Expiry, revoke, close or delete races with in-flight read or mutation; old grant resurrected | 3 | 4 | 12 CRITICAL | HARD | Engineering / security role |
| RK-21 | Privacy | Local logs, browser storage, screenshots, telemetry, repository or portfolio expose itinerary/identity | 3 | 4 | 12 CRITICAL | HARD | Owner / privacy/security role |
| RK-22 | Privacy / retention | Undefined retention/purge or deletion semantics leaves accessible data or excessive records | 3 | 4 | 12 CRITICAL | HARD | Owner / privacy/security role |
| RK-23 | Network security | Local service exposed unintentionally through wildcard bind, proxy, forwarded port, public repo or tunnel | 2 | 4 | 8 HIGH | HARD | Operator / security role |
| RK-24 | Application security | Untrusted guide text, source/import fields or browser request causes injection or unauthorized action | 2 | 4 | 8 HIGH | HARD | Engineering / security role |
| RK-25 | Supply chain | Dependency vulnerabilities, secrets or non-reproducible installers compromise local system or evidence | 2 | 4 | 8 HIGH | HARD | Engineering / operator |
| RK-26 | Recovery | Crash, failed migration or interrupted import corrupts last valid store or falsely publishes version | 3 | 4 | 12 CRITICAL | HARD | Engineering / operator |
| RK-27 | Recovery / privacy | Backup restore resurrects deleted data, revoked grants or restricted source fields | 3 | 4 | 12 CRITICAL | HARD | Operator / security / rights role |
| RK-28 | Recovery | Single disk failure, device theft or missing independent recovery media loses personal plan | 3 | 4 | 12 CRITICAL | REAL_DATA | Owner / operator |
| RK-29 | Operational | Host failure, stale snapshot or provider failure displayed as successful current state | 3 | 3 | 9 HIGH | HARD | Engineering / operator |
| RK-30 | Privacy / research | Volunteer consent, third-party info or raw recordings leak or become production training data | 2 | 4 | 8 HIGH | REAL_DATA | Owner / research role |
| RK-31 | Delivery / debt | Time and workload underestimated; technical debt prevents finishing/rebuild | 4 | 3 | 12 CRITICAL | REVIEW | Owner / engineering role |
| RK-32 | Quality / evidence | Tests counted as passed from mapping, fixtures mistaken for real clearance or safe absence treated as feature | 3 | 4 | 12 CRITICAL | HARD | Owner / verification role |
| RK-33 | Usability | Desktop-only, dense UI, unclear status or keyboard/focus issue defeats personal utility | 3 | 3 | 9 HIGH | REVIEW | Owner / UX role |
| RK-34 | Governance / privacy | Cross-project credentials/data or unintended publication violates private scope | 2 | 4 | 8 HIGH | HARD | Owner / operator |
| RK-35 | Licensing / privacy | Optional navigation, cache, export or reuse bypasses rights and private scope | 2 | 4 | 8 HIGH | CONDITIONAL | Owner / rights/security role |
| RK-36 | Data / release | No independently reviewed corpus or measured resource/rights proof, yet G5 labeled passed | 3 | 4 | 12 CRITICAL | HARD | Owner / verification role |

### 3.1 Matrix placement and interpretation

| Impact / Likelihood | L1 | L2 | L3 | L4 |
| --- | --- | --- | --- | --- |
| I4 | — | RK-06, RK-23, RK-24, RK-25, RK-30, RK-34, RK-35 | RK-01, RK-07, RK-11, RK-12, RK-15, RK-16, RK-17, RK-18, RK-19, RK-20, RK-21, RK-22, RK-26, RK-27, RK-28, RK-32, RK-36 | — |
| I3 | — | RK-08 | RK-03, RK-04, RK-09, RK-10, RK-13, RK-14, RK-29, RK-33 | RK-02, RK-05, RK-31 |
| I2 | — | — | — | — |
| I1 | — | — | — | — |

Screening totals: 36 risks; 20 CRITICAL, 15 HIGH, 1 MODERATE, 0 LOW. Disposition totals: 3 CONDITIONAL, 3 ENTRY, 22 HARD, 2 REAL_DATA, 6 REVIEW. These are counts of proposed risk entries, not observed incidents. Prioritize HARD and ENTRY even when lower-scored; review feasibility and owner utility early rather than waiting for S6. All controls remain proposed/unverified.

### 3.2 Risk treatment cards

#### RK-01 — Implementation starts before priority/scope approval, splitting effort across ecosystem tracks

**Basis:** Foundation §3 and §9 TRIP-001/002; ADD-10; D10-DEC12. **Trace:** DoD-01, DoD-10, ZT-18, INV-20. **Treatment:** ENTRY; proposed accountable role: Owner.

**Prevention and mitigation:** Require D12 decision and evidence of G4 or explicit priority review; one active major implementation track; separate data and credentials.

**Detection, stop or closure evidence:** Before S1, record accepted scope and priority; stop on unresolved gate or competing major track.

**Residual exposure after proposed controls:** Even approved priority can change; replan at slice gate, not by silently reallocating resources. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-02 — Feature parity, maps, AI, expenses or infrastructure inflate the core

**Basis:** D01 §6/9; D02 §10; DR-09; JR-09; ZR-10; D07 §9; D10 §2/9. **Trace:** DoD-01, DoD-02, ZT-12, ZT-18, INV-20, BUD-09. **Treatment:** ENTRY; proposed accountable role: Owner.

**Prevention and mitigation:** Freeze candidate P0-L only at D12; one demonstrable vertical slice at a time; no new feature without job, dependency, test and replacement scope; remove Should first.

**Detection, stop or closure evidence:** At each slice compare actual work with FE catalog and non-goals; hold unapproved changes.

**Residual exposure after proposed controls:** 24 Must contracts still require care; contract count is not effort or number of screens. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-03 — Research assumptions or founder preferences treated as validated demand

**Basis:** D02 §9–10; D03 §11; DR-01 DR-02 DR-03 DR-04 DR-05 DR-06; JR-01 JR-02 JR-11; ZR-11. **Trace:** INV-20, ZT-18, DoD-08, DoD-09, DoD-10. **Treatment:** REVIEW; proposed accountable role: Owner / research role.

**Prevention and mitigation:** Label HYP and secondary sources, keep owner case separate from volunteers; record negative evidence, actual denominator, linked trips and missing measures; no saturation or population claim.

**Detection, stop or closure evidence:** D12 explicitly dispositions original empirical gate; review raw task/consent records before claims.

**Residual exposure after proposed controls:** Small sample, self-evaluation, recall, translation and accessibility bias persist; limited personal inference only. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-04 — Current workflow or spontaneous/no-plan alternative is equally useful; effort exceeds benefit

**Basis:** D02 §6–10 competitive parity/localization; D03 H09/H11; DR-11; JR-03; D04 T01/T08; D10 K-01–03. **Trace:** AS-01, AS-02, INV-01, INV-20, ZT-18, DoD-08, DoD-10. **Treatment:** REVIEW; proposed accountable role: Owner / research role.

**Prevention and mitigation:** Predeclare equivalent briefs and free baseline; record active/elapsed time, assistance, correctness and learning bias; preserve browse/exit; avoid commercial differentiation claim.

**Detection, stop or closure evidence:** After S6 compare successful matched pairs and failed attempts, owner utility; reconsider if owner prefers existing method.

**Residual exposure after proposed controls:** 25% improvement is aspirational not measured; no comparator means improvement N/A, not failure or success by fiat. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-05 — Localhost inaccessible on phone or away from host; travel companion expectation exceeds actual mode

**Basis:** D05 JR-07; D07 FD-04/14; ZR-04 ZR-12; D10 §2/9. **Trace:** AS-20, AS-21, INV-17, ZT-05, ZT-14, DoD-02, DoD-08, DoD-10. **Treatment:** REVIEW; proposed accountable role: Owner / engineering role.

**Prevention and mitigation:** Declare supported host and client mode; text-first; show unavailable/last confirmed, not current; do not claim offline sync; no tunnel or paid iOS workaround.

**Detection, stop or closure evidence:** Stop host and demonstrate failure state; D12 decides whether desktop-only utility is acceptable and whether G5 local interpretation needs review.

**Residual exposure after proposed controls:** Actual travel-away-from-host use unavailable unless separately approved deployment/offline scope; not solved by LAN. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-06 — Metered API, paid trial, billing attachment or shared entitlement creates obligation

**Basis:** D08 DD-05/06 as amended; ZR-01 ZR-14; D09 §5; ADD-02; D10 ZG-01/05/06. **Trace:** BUD-01, BUD-04, BUD-08, BUD-09, BUD-10, ZT-03, ZT-16, DAT-16, DoD-06. **Treatment:** HARD; proposed accountable role: Owner / operator.

**Prevention and mitigation:** No purchases or billed accounts; empty runtime provider allowlist; inventory legitimate entitlements and shared quota; unknown hard-stop denies optional service.

**Detection, stop or closure evidence:** Any fee/obligation, credit requirement, uncertainty or plan change: disable path, review actual obligation; no fabricated invoice.

**Residual exposure after proposed controls:** No charge guaranteed by free label; terms/other account use can change; optional service remains disabled unless explicitly re-admitted. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-07 — Hidden egress via assets, fonts, telemetry, map glyphs, SDK or automatic fallback

**Basis:** D08 §6/9; ZR-01 ZR-08; D09 BUD; D10 NFR-01/02/11. **Trace:** BUD-02, BUD-03, BUD-05, BUD-06, BUD-07, ZT-01, ZT-05, ZT-10, DAT-14, DAT-18, INV-17, INV-19, DoD-05, DoD-06. **Treatment:** HARD; proposed accountable role: Engineering / operator.

**Prevention and mitigation:** Separate acquisition and runtime; self-contained permitted assets; deny external runtime destinations; scan transitive dependencies and logs; bound retries; no fallback provider.

**Detection, stop or closure evidence:** Observe core workflow with egress denied and audit allowed local IPC; any unauthorized request blocks affected build.

**Residual exposure after proposed controls:** OS, browser and package tooling may have independent traffic; audit application attribution and document scope, not whole-device zero network claim. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-08 — Optional free hosting pauses, quotas drift or service disappears

**Basis:** ZR-02; D09 §4/5; D10 FE-17/25/29 and ZG-05. **Trace:** BUD-04, BUD-05, BUD-07, BUD-08, BUD-10, ZT-04, ZT-15, DAT-16, AS-13, DoD-06. **Treatment:** CONDITIONAL; proposed accountable role: Operator.

**Prevention and mitigation:** No hosted dependency in P0-L; optional admission needs provider hard-deny, privacy, legal and owner approval; local canonical data and recovery remain.

**Detection, stop or closure evidence:** Negative configuration test verifies disabled service; if later admitted, measure actual quota and pause behavior without triggering fees.

**Residual exposure after proposed controls:** Free account policy can change; no SLA, no auto-upgrade. Positive hosted tests N/A while absent. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-09 — RAM/disk or competing processes insufficient for local toolchain or imports

**Basis:** ZR-03; D09 §6; D10 NFR-06/07 §6.1. **Trace:** BUD-09, ZT-11, ZT-12, DoD-06, DoD-07. **Treatment:** ENTRY; proposed accountable role: Operator / engineering.

**Prevention and mitigation:** Inventory actual machine; measure incremental and whole-system use; one bounded worker; reserve max(10 GB,15% volume) proposed; stop import before reserve breach; remove optional layers.

**Detection, stop or closure evidence:** HW-01/02/03/06/07 evidence, fixture workload and peak/cleanup; if below reserve or severe paging, stop/reduce and remeasure.

**Residual exposure after proposed controls:** Peak amplification and hardware aging unknown; no new hardware authorized. Resource thresholds proposals, not achieved SLA. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-10 — Native iOS, emulator, large spatial engine or platform choice incompatible with existing devices

**Basis:** ZR-03 ZR-12; D09 §3/6; D10-DEC07. **Trace:** BUD-09, ZT-11, ZT-14, DoD-01, DoD-06, DoD-08. **Treatment:** CONDITIONAL; proposed accountable role: Owner / engineering.

**Prevention and mitigation:** Evaluate actual OS/client capability; responsive browser candidate, text-first; no emulator/full-planet import required; no paid signing or hardware purchase.

**Detection, stop or closure evidence:** Before adopting native or maps, run selected HW-04/05/08 and confirm legitimate tooling; otherwise leave absent.

**Residual exposure after proposed controls:** Browser/host support differs; native phone utility not validated; no stack selection. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-11 — Unknown or incompatible source-field-operation rights; private use mistaken for license exemption

**Basis:** D01 §9; D08 §5 DD-01–03; ZR-05 ZR-13; DR-10; JR-08. **Trace:** INV-03, INV-05, INV-13, DAT-01, DAT-02, DAT-03, DAT-09, DAT-14, DAT-15, DAT-17, ZT-02, ZG-03, DoD-04. **Treatment:** HARD; proposed accountable role: Owner / content-rights role.

**Prevention and mitigation:** Deny by default; review exact source release, field, operation/context, derivative, cache, attribution, retention and withdrawal; use synthetic/original eligible corpus only.

**Detection, stop or closure evidence:** Before real ingest or publish, archive applicable permissions and approved field matrix; unknown restricts affected field/source. Fixture permission test not legal clearance.

**Residual exposure after proposed controls:** Terms and dataset lineage vary; unresolved legal interpretation excludes source; no broad compliance claim. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-12 — Withdrawal or license change races with copy, or lawful personal edits erased

**Basis:** D06 §5/11 INV; D07 FD-02/03; D08 DD-07; ZR-05 ZR-07; JR-05 JR-08. **Trace:** INV-03, INV-04, INV-05, INV-13, INV-14, AS-05, AS-06, AX-03, AX-12, DAT-03, DAT-11, ZT-07, DoD-03, DoD-04. **Treatment:** HARD; proposed accountable role: Engineering / content-rights role.

**Prevention and mitigation:** Serialize authorization/rights at commit; separate availability from immutable snapshot; deny new prohibited use; retain/remove derivative fields per approved policy, preserve unrelated lawful edits.

**Detection, stop or closure evidence:** Test restriction both before commit and after existing copies; two policy variants; inspect projection, stored values and unaffected revisions.

**Residual exposure after proposed controls:** Unknown derivative policy blocks affected use; original source may vanish; no promise all historical content survives. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-13 — Ambiguous entity matches, duplicates, orphan rows or invalid sequence corrupt catalog

**Basis:** D08 DAT-04; ZR-05; D10 DQ-02/03/04/06/07. **Trace:** INV-06, INV-09, DAT-04, ZT-11, ZT-12, AS-08, DoD-03, DoD-04. **Treatment:** HARD; proposed accountable role: Data / engineering role.

**Prevention and mitigation:** Namespace identifiers; do not auto-merge ambiguity; validate parent/child/sequence, quarantine with reason, reconcile row counts; publish only complete eligible version.

**Detection, stop or closure evidence:** Review accepted+quarantined+excluded reconciliation, DQ queries, stable canonical output; hold publication on broken integrity.

**Residual exposure after proposed controls:** Open data incomplete, aliases unresolved; leave uncertain rather than fabricate. No geographic accuracy claim. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-14 — Curation effort exceeds benefit or available guide coverage too narrow

**Basis:** D01 §9; D02 §5/10; DR-10; JR-08; ZR-06; D07 §10. **Trace:** AS-01, AS-02, INV-01, INV-20, DAT-01, ZT-11, DoD-04, DoD-08. **Treatment:** REVIEW; proposed accountable role: Owner / curator.

**Prevention and mitigation:** Start one city, 1–2 guides and 20–50 references proposed; original/manual curation and bounded batch; record authoring/refresh time and source changes.

**Detection, stop or closure evidence:** At S5 review actual maintenance time, relevance and lawful corpus; if burdensome shrink geography/corpus; do not scrape substitutes.

**Residual exposure after proposed controls:** Limited city coverage and uncertain update cadence accepted only as explicit limitation; no content supply market claim. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-15 — Stale, missing, disputed or estimated facts imply readiness or verified truth

**Basis:** DR-07; JR-04; D06 §8/9; D08 DD-10; D07 FD-10/11. **Trace:** INV-08, INV-09, INV-10, INV-17, AS-10, AS-11, AS-12, AS-13, AS-22, AX-08, AX-09, DAT-05, DAT-06, DAT-07, DAT-08, DAT-13, ZT-07, DoD-03, DoD-04. **Treatment:** HARD; proposed accountable role: Data / engineering role.

**Prevention and mitigation:** Separate evidence kind, applicability, freshness, agreement, rights; no fake default; invalidate by time/context/source without changing personal revision; CH-03/04 unsupported.

**Detection, stop or closure evidence:** Controlled clock, conflicting sources and no route fixture; examine known conflict vs insufficient evidence vs scoped no-known-conflict.

**Residual exposure after proposed controls:** Real-world facts may change after check; no guarantee open, safe or feasible; external checks absent. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-16 — Date shift, zone ambiguity, cross-midnight or fixed event silently changes commitment

**Basis:** D06 §6/9; D07 FD-09; D10 FR-07/08. **Trace:** INV-06, INV-07, INV-08, INV-10, AS-07, AS-09, AS-10, AS-11, AS-22, AX-07, DoD-03. **Treatment:** HARD; proposed accountable role: Engineering / product role.

**Prevention and mitigation:** Explicit timing basis; one named zone or undated candidate; preserve fixed occurrence; reject ambiguous/nonexistent/cross-zone unsupported; half-open interval rule and no duration default.

**Detection, stop or closure evidence:** Before/after anchor assertions, cancel/no side effect, adjacent/overlap/point cases; require explicit resolution on date or length changes.

**Residual exposure after proposed controls:** Timezone data changes and unsupported multi-zone contexts remain; reject rather than silently convert. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-17 — Guide versions or multiple Trips share mutable fields; copy creates private-data leak or partial plan

**Basis:** D01 §5; Foundation G5; JR-05 JR-06; D06 INV; D07 FD-02. **Trace:** INV-01, INV-02, INV-03, INV-04, INV-06, INV-13, AS-01, AS-02, AS-03, AS-04, AS-05, AS-08, AS-24, DAT-02, ZT-07, DoD-02, DoD-03. **Treatment:** HARD; proposed accountable role: Engineering / data role.

**Prevention and mitigation:** Exact version and new IDs; allowlist reusable fields; no inherited grants/private creator fields; atomic all-or-nothing copy, independent edit and restart.

**Detection, stop or closure evidence:** Two Trips from eligible V1, publish V2, edit A; assert B/V1 unchanged, expected owner/children, no forbidden fields; inspect durable and serialized projections.

**Residual exposure after proposed controls:** Rights withdrawal may restrict fields by policy; independent copy never means unconditional license. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-18 — Concurrent stale edits, cancel after submit or retry cause overwrite, duplicate or false success

**Basis:** JR-05; D06 §10; D07 FD-04/05/06; D10 FR-11/12. **Trace:** INV-14, INV-15, INV-16, INV-17, AS-03, AS-16, AS-17, AS-18, AX-01, AX-02, AX-04, ZT-08, DoD-03, DoD-07. **Treatment:** HARD; proposed accountable role: Engineering role.

**Prevention and mitigation:** One authoritative state; atomic mutation with expected revision and commit-time authorization; stable operation identity; distinguish not sent/unknown/committed; no automatic fresh retry after horizon.

**Detection, stop or closure evidence:** Inject pre/during/post-commit response loss, concurrent duplicates, changed payload, stale R1 and cancel; compare stored records and revisions.

**Residual exposure after proposed controls:** Client cannot always know outcome immediately; do not promise undo; horizon/retention approval still open. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-19 — Local role toggle, object/child ID guessing or stale access leaks another Trip or private notes

**Basis:** DR-08; JR-06; D06 §7; D07 FD-06/07; D10 FR-01/13/14. **Trace:** INV-11, INV-12, INV-13, AS-04, AS-08, AS-14, AS-15, AS-19, AX-05, AX-06, AX-11, DAT-09, DAT-10, ZT-09, DoD-05. **Treatment:** HARD; proposed accountable role: Engineering / security role.

**Prevention and mitigation:** Separate authenticated identities, authority-side checks on every protected action/list/count/status/child and field projection; no role from client; default deny; clear app-controlled session state.

**Detection, stop or closure evidence:** Owner/viewer/outsider negative matrix including direct authority requests, nested data, guessed references, account switch and no state change.

**Residual exposure after proposed controls:** OS administrator or already delivered copies not controlled by app authorization; disclose limits. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-20 — Expiry, revoke, close or delete races with in-flight read or mutation; old grant resurrected

**Basis:** JR-06; D06 §7/11; D07 FD-07/12; D10-DEC02. **Trace:** INV-11, INV-12, INV-14, INV-18, INV-19, AS-15, AS-19, AS-23, AX-01, AX-04, AX-05, AX-10, ZT-09, ZT-13, DoD-05, DoD-07. **Treatment:** HARD; proposed accountable role: Engineering / security role.

**Prevention and mitigation:** Check current state, principal and clock at effective access/commit boundary; serialize lifecycle and mutations; deny later access; no reopen/regrant by replay; define in-flight read policy before real data.

**Detection, stop or closure evidence:** Controlled clock at expiry, revoke vs read, close vs edit, delete vs retry; inspect allowed-before/denied-after outcomes and old URL denial.

**Residual exposure after proposed controls:** Already emitted bytes/screenshots cannot be recalled. Policy for in-flight projection is proposed; must be adopted/tested. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-21 — Local logs, browser storage, screenshots, telemetry, repository or portfolio expose itinerary/identity

**Basis:** D03 §7/11; DR-08; JR-06 JR-10; ZR-08; D10 NFR-11. **Trace:** INV-13, INV-18, INV-19, INV-20, AS-04, AS-19, AS-24, AX-06, AX-11, DAT-10, DAT-14, DAT-18, ZT-10, ZT-17, DoD-05, DoD-09. **Treatment:** HARD; proposed accountable role: Owner / privacy/security role.

**Prevention and mitigation:** Minimize payloads, no raw restricted responses or private itinerary in logs; separate research/fixture/product data; private repo and sanitized evidence; clear controlled transient storage on logout.

**Detection, stop or closure evidence:** Scan repository including relevant history/artifacts, browser controlled state, backup metadata, diagnostic output; stop if real secret or trip exposed.

**Residual exposure after proposed controls:** Physical screenshots, OS/third-party copies may persist; do not promise deletion of delivered material; no public demo authorized. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-22 — Undefined retention/purge or deletion semantics leaves accessible data or excessive records

**Basis:** D06 §11.2; D08 DD-07; D07 FD-12; ADD01 §3.7; D10 FR-15. **Trace:** INV-12, INV-18, INV-19, AS-06, AS-19, AS-23, AS-24, AX-01, AX-02, AX-10, DAT-12, DAT-15, ZT-13, DoD-04, DoD-05, DoD-07. **Treatment:** HARD; proposed accountable role: Owner / privacy/security role.

**Prevention and mitigation:** Approve data-class schedule, purpose, deletion and tombstone/backup/dedupe interactions; deny normal access at deletion pending; no deletion-complete claim before approved cleanup.

**Detection, stop or closure evidence:** Before real data, document retention windows and exceptions, test purge, log/cache/backups and old retry; otherwise fixture-only.

**Residual exposure after proposed controls:** Retention and applicable legal obligations unresolved; minimal suppression records themselves need retention; cannot claim certified erasure. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-23 — Local service exposed unintentionally through wildcard bind, proxy, forwarded port, public repo or tunnel

**Basis:** ZR-08; D09 §7/8; ADD-07; D10 NFR-02. **Trace:** INV-11, INV-12, INV-19, BUD-06, BUD-09, ZT-09, ZT-10, ZT-17, DoD-05, DoD-06. **Treatment:** HARD; proposed accountable role: Operator / security role.

**Prevention and mitigation:** Loopback default; restrict interface/port and firewall; no tunnel, public ingress or automatic deploy; verify origin/host boundary and authenticated sessions; LAN requires separate review.

**Detection, stop or closure evidence:** Inspect listeners, port forwards, firewall, repo visibility and local denial; stop unexpected external reachability before using private data.

**Residual exposure after proposed controls:** Loopback still reachable by other local processes/users; not an authentication mechanism; LAN/remote not supported by default. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-24 — Untrusted guide text, source/import fields or browser request causes injection or unauthorized action

**Basis:** D06 §7/11; D07 FE-01/02/05; D10 FR-01/19 (D11 extension). **Trace:** INV-11, INV-13, INV-14, INV-19, AS-04, AS-08, AS-14, DAT-14, ZT-10, DoD-03, DoD-05. **Treatment:** HARD; proposed accountable role: Engineering / security role.

**Prevention and mitigation:** Schema validation, bounded lengths/types, safe output encoding, parameterized data operations, no executable import content, request-origin protections if browser session, reject unexpected fields.

**Detection, stop or closure evidence:** Negative fixture for malformed/oversized records, inert script-like text and unauthorized cross-origin mutation in chosen runtime; no exposure or side effects.

**Residual exposure after proposed controls:** Actual stack vulnerabilities not assessable before selection; no penetration test or security certification implied. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-25 — Dependency vulnerabilities, secrets or non-reproducible installers compromise local system or evidence

**Basis:** Foundation §7; ZR-08 ZR-14; D09 §2/5; D10 NFR-08/12 (D11 extension). **Trace:** BUD-01, BUD-03, BUD-06, ZT-10, ZT-12, ZT-17, INV-19, INV-20, DoD-05, DoD-07, DoD-09. **Treatment:** HARD; proposed accountable role: Engineering / operator.

**Prevention and mitigation:** Pin legitimate tools/dependencies and review licenses/checksums; minimize dependencies; separate secrets from repo; inspect security advisories using selected toolchain; no unknown scripts/automatic paid extensions.

**Detection, stop or closure evidence:** Before running new tool and release, manifest/secret/security review and clean setup; block unresolved critical exploitable dependency.

**Residual exposure after proposed controls:** Known-issue scans incomplete; later updates require re-review; no claim zero vulnerabilities. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-26 — Crash, failed migration or interrupted import corrupts last valid store or falsely publishes version

**Basis:** D06 §10; D07 FD-04/05; ZR-03 ZR-06; D10 FR-19/20. **Trace:** INV-04, INV-06, INV-14, INV-15, INV-17, AS-03, AS-16, AS-17, DAT-11, ZT-08, ZT-11, ZT-12, DoD-03, DoD-07. **Treatment:** HARD; proposed accountable role: Engineering / operator.

**Prevention and mitigation:** Separate staging from eligible release; consistent snapshot before migration; atomic/equivalent commit, bounded temp and failed import cleanup; never overwrite only working copy.

**Detection, stop or closure evidence:** Fault before/after commit, restart and migration failure on disposable fixture; verify manifest/hash/count and recovery.

**Residual exposure after proposed controls:** Power or disk failure may lose unsaved work; no durability guarantee beyond confirmed tested behavior. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-27 — Backup restore resurrects deleted data, revoked grants or restricted source fields

**Basis:** ZR-07 ZR-09; D06 §11; D08 DAT-12; D07 FD-12; D10 FR-20. **Trace:** INV-05, INV-12, INV-18, INV-19, AS-06, AS-19, AS-23, AX-10, AX-12, DAT-12, ZT-13, DoD-04, DoD-05, DoD-07. **Treatment:** HARD; proposed accountable role: Operator / security / rights role.

**Prevention and mitigation:** Restore to quarantined separate path, no service until current authoritative suppression and rights reconciled; if missing/untrusted, deny exposure; preserve lawful unrelated edits.

**Detection, stop or closure evidence:** Restore snapshot preceding deletion/revoke/withdrawal, verify current denials before serve; separate restore path and immutable backup proof.

**Residual exposure after proposed controls:** If latest suppression ledger lost, cannot safely revive old personal backup; rebuild safe fixture or hold, not assume old copy authorized. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-28 — Single disk failure, device theft or missing independent recovery media loses personal plan

**Basis:** ZR-09; D09 §7; D10 DoD-07 §8.2. **Trace:** INV-19, ZT-12, ZT-13, DoD-05, DoD-07. **Treatment:** REAL_DATA; proposed accountable role: Owner / operator.

**Prevention and mitigation:** Inventory existing independent storage; consistent backup, access protection and restore drill; use fixture rebuild if no media; no cloud upload or purchase by default.

**Detection, stop or closure evidence:** Before sole-copy real data use, owner reviews recovery/retention risks and independent storage availability; if unacceptable, remain fixture/non-sole-copy use.

**Residual exposure after proposed controls:** Same-disk copy protects logical rollback only; physical loss residual remains even if same-path restore passes; owner decision cannot waive access/rights. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-29 — Host failure, stale snapshot or provider failure displayed as successful current state

**Basis:** JR-07; D07 FD-04/11/14; ZR-04; D06 §11.3. **Trace:** INV-10, INV-17, AS-13, AS-16, AS-20, AS-21, DAT-08, ZT-01, ZT-05, ZT-14, DoD-02, DoD-03, DoD-08. **Treatment:** HARD; proposed accountable role: Engineering / operator.

**Prevention and mitigation:** Distinguish last confirmed revision/time, not available, pending and unknown; core local text if authority available; no automatic offline persistence or paid fallback.

**Detection, stop or closure evidence:** Stop authority and deny external egress separately; observe UI and state; reconnect/reconcile same operation.

**Residual exposure after proposed controls:** No access when host unavailable and no offline feature; cannot promise uninterrupted during-trip use. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-30 — Volunteer consent, third-party info or raw recordings leak or become production training data

**Basis:** D03 §7/11; DR-03 DR-08; JR-10; ADD-05/07. **Trace:** INV-19, INV-20, DAT-18, ZT-10, ZT-18, DoD-05, DoD-08, DoD-09. **Treatment:** REAL_DATA; proposed accountable role: Owner / research role.

**Prevention and mitigation:** No participants needed for fixture tests; optional consented private formative study only after review; minimize, separate, redact, honor withdrawal; no production ingestion.

**Detection, stop or closure evidence:** Before any volunteer recruitment/data collection, review consent, access, retention and deletion; audit evidence package.

**Residual exposure after proposed controls:** Small study cannot establish market demand; withdrawal and third-party data handling remain review obligations. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-31 — Time and workload underestimated; technical debt prevents finishing/rebuild

**Basis:** Foundation §3/7; ZR-06 ZR-10; D07 §6; D10 §9. **Trace:** BUD-09, ZT-12, INV-20, DoD-01, DoD-07, DoD-09. **Treatment:** REVIEW; proposed accountable role: Owner / engineering role.

**Prevention and mitigation:** Track actual focused hours, blocked time, defects and remaining slices; limit WIP; small reversible decisions; document migration/setup; no extra platform for portfolio optics.

**Detection, stop or closure evidence:** At each slice forecast from actual throughput range; if owner capacity exceeded, pause, remove Should or propose scope reduction and D12 amendment.

**Residual exposure after proposed controls:** No delivery date or effort baseline yet; learning and interruptions unpredictable; do not waive controls. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-32 — Tests counted as passed from mapping, fixtures mistaken for real clearance or safe absence treated as feature

**Basis:** DR-02 DR-04 DR-05 DR-06; JR-02; D10 §8/Appendix B; Foundation §7. **Trace:** INV-20, ZT-18, ZT-12, DoD-03, DoD-04, DoD-06, DoD-07, DoD-09, DoD-10. **Treatment:** HARD; proposed accountable role: Owner / verification role.

**Prevention and mitigation:** Freeze applicability before runs; retain 72 parent IDs and mandatory children; separate documentary/manual/fixture evidence; no count inflation; status NOT_RUN until actual evidence.

**Detection, stop or closure evidence:** Canonical test manifest, exact version, actual outputs, failures and denied unsupported paths; missing/blocked critical not PASS.

**Residual exposure after proposed controls:** Tests cover defined scenarios, not all possible defects; no validated persona, API quality or production claim from test suite. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-33 — Desktop-only, dense UI, unclear status or keyboard/focus issue defeats personal utility

**Basis:** D03 §11 accessibility; JR-11; D10 NFR-10 K-01–03. **Trace:** AS-01, AS-02, AS-07, AS-18, AS-20, INV-01, INV-17, ZT-18, DoD-08. **Treatment:** REVIEW; proposed accountable role: Owner / UX role.

**Prevention and mitigation:** Use actual selected browser/device and keyboard; legible text, status not color-only, explicit destructive and failure states; matched task and negative case.

**Detection, stop or closure evidence:** Manual accessibility sanity checks and owner task success; report missing context and errors rather than claiming certification.

**Residual exposure after proposed controls:** No broader accessibility/user sample evidence; owner can choose narrower supported device context. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-34 — Cross-project credentials/data or unintended publication violates private scope

**Basis:** Foundation §7–9; ADD-07/09/10; ZR-14; D10 §10. **Trace:** INV-13, INV-18, INV-19, INV-20, BUD-01, BUD-06, BUD-09, ZT-10, ZT-16, ZT-17, DoD-01, DoD-05, DoD-06, DoD-09, DoD-10. **Treatment:** HARD; proposed accountable role: Owner / operator.

**Prevention and mitigation:** Isolate stores, fixture sources and keys from OpsLens/Vision; private artifact access; no public release or recruiter demo without explicit separate approval.

**Detection, stop or closure evidence:** Inspect dependency and data manifest, private repo/deployment config and demo content; stop on cross-project/private exposure.

**Residual exposure after proposed controls:** Private repository is third-party storage if used; no personal data upload by default; future publication requires review. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-35 — Optional navigation, cache, export or reuse bypasses rights and private scope

**Basis:** D06 §11.3; D08 DD-09; D07 FD-14; D10 FE-25/29/30/31. **Trace:** INV-05, INV-13, INV-17, INV-18, INV-19, AS-13, AS-20, AS-21, AS-24, DAT-09, DAT-15, DAT-17, ZT-05, ZT-06, BUD-05, DoD-04, DoD-05, DoD-06. **Treatment:** CONDITIONAL; proposed accountable role: Owner / rights/security role.

**Prevention and mitigation:** Default absent; if FE-25 approved, explicit user action with minimal permitted destination only; no private notes/GPS/response ingestion; separate license/cache/reuse review before expansion.

**Detection, stop or closure evidence:** Safe-absence tests now; conditional positive link payload and attribution test only if feature admitted. No export/reuse or public link side effects.

**Residual exposure after proposed controls:** Third-party navigation after handoff outside app control; delivered material cannot be recalled; no offline/export claims. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

#### RK-36 — No independently reviewed corpus or measured resource/rights proof, yet G5 labeled passed

**Basis:** D08 DD-02/03/08; D10 §8–10; Foundation G5; ADD-06/08. **Trace:** INV-20, DAT-01, DAT-17, ZT-11, ZT-12, ZT-18, DoD-02, DoD-04, DoD-06, DoD-08, DoD-10. **Treatment:** HARD; proposed accountable role: Owner / verification role.

**Prevention and mitigation:** Separate P0-F fixture milestone from P0-L usable product; actual approved local corpus, current access and canonical evidence required; document unsupported remote/phone mode.

**Detection, stop or closure evidence:** D12 chooses scope before engineering; final review independently checks full DoD and G5 evidence, no claim based on document count.

**Residual exposure after proposed controls:** Scope reduced relative to original market/provider plan; D12 must explicitly disposition unresolved empirical and geographic gates. Current effectiveness: NOT_RUN; actual residual rating: UNKNOWN; acceptance: OPEN.

## 4. Threat model — proposed local trust boundary

### 4.1 Scope, assumptions and assets

The protected target is P0-L, not a hosted SaaS. Candidate topology: one local authority and one authoritative store, local client(s) and local curator/operator tooling; no mandatory external service. Use the D10 eight logical module boundaries rather than eight deployed services. The client is not trusted to decide access. This remains true even if the same physical person controls multiple test accounts or everything runs on a single laptop. Owner, Viewer, Curator and outsider are logical principals with distinct authority. Operator access to the machine is a separate privileged role, not a normal app grant. A curator cannot read personal Trips solely because they authored a guide. No unauthenticated public catalog endpoint is implied by an eligible catalog. Treat operating system administrators, compromised host, malware, physical theft and screenshots as residual trust boundaries; application checks cannot guarantee protection against full host compromise.

```mermaid
flowchart TD
  C[Local client / separate principals] -->|Authenticated commands and reads| A[Local authority]
  A -->|Authorized projection only| C
  A -->|Atomic writes / committed reads| S[(Authoritative store)]
  I[Curator or bounded ingestion] --> Q[Staging and rights validation]
  Q -->|Approved version only| A
  S -->|Consistent snapshot| B[(Protected backup)]
  B --> R[Quarantined restore]
  P[Current deletion, revocation and rights evidence] --> R
  R -->|Only after reconciliation| S
  A --> E[Minimized local evidence]
  X[External services] -.->|Disabled by default| A
```

The arrows describe trust transitions, not a network protocol or stack. D12 must approve the supported local topology. In P0-L, external network access for package/source acquisition is a separate, manually approved setup operation, not permission for runtime enrichment. Use synthetic fixtures without personal data for early tests.

| Asset | Required protection | Trust boundary / failure example |
| --- | --- | --- |
| Trip/day/item, dates, notes, anchors | Confidentiality, independent ownership, committed integrity, availability within declared mode | Client → authority; another local account guesses item ID or sees cached owner note |
| Guide and immutable version | Authorized publication, exact copy, current eligibility, attribution | Curator/import → staging → authority; stale preview copied after restriction |
| Place/fact/source policy | Provenance, rights, freshness, scoped uncertainty | External file → staging → publish; restricted payload or misleading status |
| Principal, session, ShareGrant | Authentication, least privilege, expiry/revoke and lifecycle | Browser or local caller → authority; stale session, shared device, wrong identity |
| Operation record/revision | Minimal safe outcome, atomic mutation, dedupe and authorized status | Client retry → authority; duplicate or old key replays deleted trip |
| Local logs/research/portfolio | Minimization, controlled retention, no secret/real itinerary exposure | Authority or researcher → artifact/repo; screenshots or raw payload leak |
| Backups, suppression records, config | Integrity, access restriction, recoverability without resurrection | Store → backup → restore; old grants/rights no longer valid |
| Host, toolchain, disk, external entitlement | Capacity, safe network boundary, zero incremental obligations | Untrusted dependency/install, wildcard bind, billed SDK or disk full |

### 4.2 Threat and misuse scenarios

Use a STRIDE-inspired grouping (spoofing, tampering, repudiation/outcome ambiguity, information disclosure, denial of service and privilege escalation) as a review vocabulary. These are design threats, not known vulnerabilities. Test only owned local/disposable environments, not third-party infrastructure. Actual controls must be adapted to the selected architecture. Never attack an external service to prove zero-cost compliance. The following table defines expected secure behavior and evidence; all threat checks remain NOT_RUN.

| Threat | Class | Misuse | Risk | Proposed control | Verification / expected denial | Trace |
| --- | --- | --- | --- | --- | --- | --- |
| TM-01 | Spoofing | Local client supplies identity or role in request instead of authenticated principal | RK-19,23 | Authority resolves verified session; reject fabricated role/recipient, expire session; no global UI role switch as proof | Separate A/B/C sessions; send viewer mutation as owner; inspect denial and unchanged store | AS-14/15; ZT-09; DoD-05 |
| TM-02 | Elevation / disclosure | Outsider guesses parent/child ID, list/count/status or operation identity | RK-17,19 | Object and field authorization on all paths including child and error/projection; no metadata oracle | Unauthorized read/write/list/count/status and cross-trip child; no protected response or changed records | AS-08/14/19; AX-06; INV-11/13 |
| TM-03 | Disclosure | Viewer obtains private note or creator/contact metadata via nested object, copy, or diagnostic | RK-17,19,21 | Deny-by-default projection; exact reusable field allowlist; no inherited grants; minimal log fields | Inspect serialized response, persisted copy and logs, not merely rendered screen | AS-04/14; AX-06; DAT-14/18 |
| TM-04 | Spoofing / disclosure | Logout or account switch leaves cached trip, active token, back navigation or stale tab | RK-19,21 | Revalidate every protected request; clear app-controlled transient state, invalidate session per adopted model; disable persistent offline cache | Switch identities on same client; old link, refresh/back and token invalidation; documented delivered-copy boundary | AX-11; DAT-10; AS-19/20 |
| TM-05 | Tampering / elevation | Expiry/revoke/closure races with view or write; session or grant remains positive | RK-20,22 | Serialize authority boundary, check effective state and expiry, cancel uncommitted protected result where possible; no reactivation by replay | Controlled clock and concurrent transitions; after effective boundary no new protected response; document bytes already emitted | AS-15/19/23; AX-04/05; ZT-09 |
| TM-06 | Tampering | Source restricted after preview; race creates prohibited derivative or replaces V1 with V2 | RK-11,12,17 | Exact version and current rights at commit; unknown denies; separate lawful personal edits | Concurrent restriction/copy; both orderings, derivative retention/removal policy fixtures | AS-05/06; AX-03/12; DAT-03/11 |
| TM-07 | Repudiation / tampering | Lost response, duplicate logical request, altered payload or old key resurrects mutation | RK-18,20 | Persist safe outcome and fingerprint under scope/authority; atomic dedupe; old ambiguous retry not fresh intent; authorization before result replay | Response loss and concurrency; same key vs changed key; after delete/expired horizon; inspect commit count | AS-03/16/18; AX-01/02; ZT-08 |
| TM-08 | Tampering | Two local sessions edit same trip, stale revision silently wins | RK-18,26 | Expected revision and atomic consistency, current authorization; explicit reload/reapply | R1→R2 then stale R1; same and different day, cancellation and close race | AS-17/18; AX-04; INV-14 |
| TM-09 | Tampering / disclosure | Malformed data/import, oversized input, executable text or unsafe browser request | RK-24,25 | Constrain schema/size, treat content as inert text, parameterize store operations, origin/CSRF protection if applicable; no executable imported assets | Disposable malformed fixtures and benign markup text, invalid types, unauthorized request; reject or safely render | D11 TM-09; FR-01/19; INV-11/14 |
| TM-10 | Disclosure | Unexpected network destinations through UI dependencies, analytics or map fallback | RK-06,07,35 | Empty runtime allowlist; no keys; offline assets or no feature; no provider fallback; minimal explicit navigation if approved | Application-origin network audit with local IPC allowed; disabled config and explicit opt-in path if admitted | ZT-01/03/05/06/10; BUD-02/05 |
| TM-11 | Denial of service / integrity | Disk/RAM exhausted or import interrupted; half-published catalog or lost last good state | RK-09,26 | Bound admission; staged validation; atomic publication, preserve old version, stop on capacity trigger | Synthetic quota fault (not deliberate full host disk) and measured peak; verify old store/read and cleanup | ZT-11; DQ-07; HW-03 |
| TM-12 | Tampering / disclosure | Restore old backup after Trip delete, grant revoke or source withdrawal | RK-22,27,28 | Quarantine separate path; current authoritative suppression and rights before expose; if unavailable hold | Restore snapshot preceding lifecycle/rights changes, prove no resurrected content/grants or prohibited fields | AX-10/12; DAT-12; ZT-13 |
| TM-13 | Disclosure / elevation | Local wildcard binding, public tunnel, auto-deploy or shared LAN without secure transport | RK-23,34 | Loopback, private config, review listen/forward/origin settings; no public deployment. LAN requires new threat review | Inspect actual interfaces, bind/port/firewall and repo settings; verify unreachable from unauthorized interface without publishing | ZT-17; NFR-02; DoD-05 |
| TM-14 | Tampering / disclosure | Dependency update, untrusted package or secret in repository compromises authority | RK-25,34 | Pin/version manifest, minimize packages, verify origin, use legitimate entitlements, review advisories and secret scans, segregate projects | Clean rebuild and scan actual artifacts/lock files; hold critical issues and rotate compromised credentials if any | ZT-10/12/17; BUD-03/06; DoD-07 |
| TM-15 | Disclosure / loss | Stolen laptop, local admin, screenshots or independent backup compromise | RK-21,28 | Host access protection, restricted file permissions, assess existing device encryption/backup protection; minimize real data, explain limits | Review actual OS/storage and recovery posture; test app-level access, not claim against admin compromise | INV-19; DoD-05/07 |
| TM-16 | Denial / misleading evidence | Host stops, clock moves, unavailable map or fact expiry still shows current/ready | RK-05,15,16,29 | Separate authoritative current vs last confirmed, scoped check invalidation, explicit unknown; no automatic route or time value | Host loss separately from denied egress; controlled clock, stale facts and unsupported routing | AS-10–13/20/21; AX-08; DAT-07/08; ZT-14 |

### 4.3 Session, authority and in-flight access decision proposals

The following proposals make D06/D10 contracts testable without choosing tokens, cookies, frameworks or databases. They do not alter D06's established access invariants. D12 should record explicit acceptance or replacement.

- **TH-P01 — authoritative principal.** An authenticated principal, resource owner and active intended-viewer identity must be evaluated at the authority, not inferred from an untrusted user ID, link or browser state. A viewer can read only an allowed projection, never mutate. Curator privileges are scoped to assigned guide content. A machine operator can administer storage under documented least privilege, not use operational privilege as an ordinary application identity. Local OS administrator is outside ordinary app isolation assurance.
- **TH-P02 — effective grant.** For the candidate direct grant, access is allowed only for the intended authenticated identity, OPEN Trip, ACTIVE grant, current instant strictly before expiry and current underlying field rights. Equality at expiry denies. Owner lifecycle action and source restriction supersede stale positive access. Creation of a grant does not authorize public links or automatic publishing. Authentication failure, ambiguous clock/context or missing policy denies protected access. Define the actual session lifetime and logout behavior before real use; no guessed duration here.
- **TH-P03 — in-flight boundary.** Define an authority serialization point for mutations: validate current authorization, lifecycle, rights, expected revision and operation identity at the committed transition. A write that commits before close may stand; after close it denies. For protected reads, validate at the final response/projection boundary before emission and discard a not-yet-emitted response invalidated by revoke/expiry/close/withdrawal. If streaming cannot enforce the chosen boundary, disable streaming of protected results in this scope or specify a separate reviewed policy. Requests beginning after effective revocation must never succeed. Bytes already transmitted or user-created screenshots cannot be recalled; the UI must not promise remote erasure. Test both interleavings, clock equality, account change and old links/status results, not just button behavior.
- **TH-P04 — operation outcome.** Use a scoped logical operation identity tied to actor, intent and safe payload fingerprint; do not expose another principal's committed result. Same identity and same intent may return an authorized prior outcome; same identity different intent denies. Commit at most once. After ambiguous timeout the UI reconciles or shows UNKNOWN, never automatically issues a fresh mutation. Select a bounded dedupe/retention horizon at D12 or engineering policy review. An old retry beyond the horizon must not become a fresh mutation merely because the record expired; choose a demonstrable old-intent rejection/reconciliation design. Do not delete necessary denial evidence before the retry/restore boundary is safe. Explicit new owner intent is a separate action and key. A positive historic create outcome never grants access to a deleted/revoked target.
- **TH-P05 — browser/local interface.** Loopback by default; inspect actual bind and accessible interfaces. If browser cookies or equivalent credentials are selected, use appropriate session invalidation, origin checks, request forgery protections, and no permissive cross-origin credential sharing. Treat origin and host-header validation as relevant even locally. Use appropriate secure storage; avoid embedding secrets in client code. Document which protections are actually supported by the chosen runtime rather than promising a generic encryption or TLS configuration today. No real-data deployment until selected protections are reviewed and tested. Private LAN is not localhost, and requires explicit interface, authentication, transport, firewall and device review; do not expose a tunnel to bypass a laptop-only limitation.

## 5. Privacy, retention and licensing risk treatment

### 5.1 Data-class policy register (proposed, not final TTLs)

Keep research, curated eligible content, personal planning, operations, test fixtures and portfolio evidence separate. A source field that can be viewed is not automatically eligible for storage, snapshotting, derivative copy, sharing, export or backup. A user-created note may include third-party private details; it remains sensitive even if stored locally. Do not collect GPS/device tracking, passport, financial history, booking credentials or contacts by default. A private repository or optional hosted tool still crosses a third-party boundary; no real private data uploads absent reviewed permission. No applicable-law exemption follows merely from personal use. D08's field-level matrix remains the controlling documentary basis until actual source-specific admission.

| Class | Purpose / candidate access | Retention trigger and safe behavior | Open decision / evidence |
| --- | --- | --- | --- |
| Eligible guide version, place, fact, source metadata | Curator/operator manages; authority projects eligible fields; retain only lawful data | Keep versioned eligible reference per source policy; re-evaluate rights/freshness; withdraw affected fields and derivative use as required | Exact source release, attribution, derivative/backup and withdrawal rights; D08 DD-01–03/07; DAT-01/02/03/17 |
| Trip, day, item and private note | Owner; viewer only intended projection; no curator implicit access | Owner retains until explicit close/delete under policy; close is not delete; delete-pending denies ordinary access; purge/de-identify as approved | Owner/account closure, access and deletion timing, purge verification; AS-19/23; AX-10 |
| Principal/session/grant | Authentication and scoped access/audit; minimal identity | Expire/revoke grants; delete tokens on approved schedule; keep minimal necessary audit; no auto-regrant on restore | Session lifetime, grant expiry, revocation/audit retention, clock policy; AX-05/11 |
| Operation outcome/revision | Safe reconciliation and integrity; minimal scoped outcome/fingerprint | Retain necessary dedupe evidence within approved horizon, reject old ambiguous retries, no raw request content | Dedupe horizon, tombstone interaction and old retry strategy; AX-01/02 |
| Deletion/revocation/source suppression | Prevent resurrection and unauthorized rights on restore | Retain minimum necessary suppression evidence through relevant backup/restore horizons and approved purpose; restrict ledger access | If retention conflicts with restoring old backups, invalidate affected backups rather than silently revive; DAT-12/ZT-13 |
| Diagnostic/test logs | Local minimized run/outcome metadata; no raw sensitive fields | Bound size and rotation; remove private or restricted payload before retention; no external analytics | Access, purpose, rotation window, evidence sanitization and scan; DAT-14/18/ZT-10 |
| Research / participant evidence | Separate consented study; owner/research role only | Apply D03-specific consent/withdrawal schedule if approved; no product ingestion; redact third-party info | No volunteers collected; decide consent, removal and retention first; ZT-18 |
| Backup and restore workspace | Operator restricted; consistent recovery and rollback | Snapshot only permitted payload; no serving quarantine; expire/delete per approved policy; restore reapply current restrictions | Inventory media and protection; retention/recovery schedule, deletion and backup expiry proof; DoD-07 |
| Static evidence, demo and fixture | Synthetic reproducibility; private documentation | Sanitize before saving or sharing, retain only permitted assets; no public distribution | Private repo scope and future separate publication approval; ZT-10/12/17 |

A concrete schedule must identify class, purpose, storage locations including caches/builds/backups, exact retention start, purge event or duration, access role, exception authority, evidence, and recovery consequences. No product TTL has been fixed by D06/D10; D11 does not invent a binding deadline. Suggested operational rule is to use the shortest justified period that still satisfies required retry, audit and recovery semantics. Before real-data admission, the owner must approve a coherent set of windows and disclose the limitations. If a policy requires removing a field before a backup can safely expire, ensure restore blocks that field; if safe reconciliation is not possible, invalidate that backup or hold restoration. Retention is not a reason to keep data indefinitely; suppression metadata must itself be minimized and subject to reviewed lawful purpose. Account removal does not transfer ownership automatically. Deletion completion is not claimed until the approved scope of cleanup is verified. The inability to erase a screenshot or physically inaccessible backup must be disclosed rather than misrepresented.

### 5.2 Field-level rights admission and withdrawal

At S5, choose a corpus only after D08 review. No provider is selected. Begin with original independently authored guide and lawful references; independently reviewed open release(s) optional. Do not copy official tourism website text because it is public; do not treat open-source renderer code as permission for map tiles or imagery. No commercial API key, downloaded restricted content or cross-project data. Documentary admission record must identify exact release/URL, version/date, rights holder/license and applicable clauses, field, operation, context, permitted retention/cache, derivatives, attribution, downstream grant/backup/export, restriction/withdrawal and reviewer. If absent or ambiguous, deny actual use; prefer replacing the affected field with original lawful content or explicit unavailable. Synthetic fixtures may demonstrate policy enforcement but do not establish an actual source's rights.

Example policy-flow (conceptual): acquisition approved → stage permitted fields only → verify schema, license and provenance → quarantine excluded/unknown fields with safe reason (not full restricted value) → validate DQ → publish immutable eligible version → copy using current source/field policy → project only authorized fields → refresh/withdraw → reconcile old copies and backups. An existing user's lawful unrelated edits survive a withdrawal, but a restricted third-party field may have to be withheld or removed. Never preserve all provider payloads under an assumption that user-owned Trip grants override license rights. Preserve attribution in each permitted representation. Separate source-policy status from fact evidence status: a well-supported value may still be prohibited to store/show; a lawfully stored estimate is not verified. Test DAT-01–03,09,11–12,14–15,17–18 with synthetic cases before actual corpus review, and then record actual documentary evidence separately.

## 6. Zero-cost, resource and deployment assurance

### 6.1 Budget incident prevention and evidence

USER VND 0 is a hard boundary, not a target to average over months. No paid services, billing attachment, card-required trial, paid app signing, domain, tunnel, additional hardware or auto-upgrades. Existing entitlement use is allowed only if legitimate and incremental obligations absent. D09 BUD-01–10 remain intact. No mandatory external runtime API; proposed P0-L empty external allowlist. A legitimate package/download at setup is separate from runtime and must be recorded. An alert, a theoretical free-tier amount, an unused subscription or a historical free price is not a hard stop. Do not test billing by intentionally incurring a small charge. No fallback to a paid provider on timeout, quota or missing assets.

An optional service is CONDITIONAL, disabled until all of ZG-05 and BUD-01/04/06/07/08/09 are satisfied, including actual account eligibility, shared usage, hard-deny behavior, renewal, current terms and rights/privacy. If one is unknown, leave disabled. If later approved, account quota reservation must precede concurrent/retry consumption and use correct provider units and reset basis; reserve conservative headroom only within a verified hard-deny service. Never conflate local counter with provider guarantee. No new service is approved here. Keep a ledger with operation, entitlement evidence date, scope, hard-stop, allowed cost VND 0, actual obligation, reviewer and status; blank means not approved. If no billed account exists, document no-billing-account and configuration evidence rather than inventing an invoice. If a dependency requests payment or creates an obligation, suspend the path, revoke access as appropriate, inspect actual incurred obligation with owner, and record incident. Never conceal charge or shift it to another ecosystem project.

### 6.2 Capacity and hardware control plan

D09 H1/H2/H3 and D10 NFR-06/07 are proposals. Actual current CPU, RAM, SSD capacity/free, OS, toolchain, concurrent workloads and spare independent backup media are unknown. Do not infer availability from old hardware or purchase to satisfy a planning profile. Inventory the actual project volume and host, including toolchain, temporary/decompressed input, indexes, build caches, logs, retained releases, backup and restore workspace. Measure idle baseline and peak whole-system RAM, not only process memory. Use actual safe limits rather than advertised RAM or theoretical compressed file sizes.

| Control | Proposed threshold / rule | Measurement or stop action |
| --- | --- | --- |
| H1 / H2 / H3 working disk | 5 / 15 / 30 GB working project ceiling respectively; selected only after inventory | If workload exceeds chosen envelope, shrink corpus/runtime, remove optional features and measure again |
| Disk reserve | max(10 GB, 15% of actual volume capacity), provisional D09/D10 threshold | Preflight peak estimate and observed consumption; no import if reserve cannot be kept; abort safely before exhaustion |
| Sustained system RAM | Under 80% and no prolonged heavy paging, proposed | Record peak and sustained use in actual workload; stop optional processes, reduce batch/concurrency; do not disable protections |
| Local save/read responsiveness | Warm p95 under 1 s each, 30 repeatable operations per type minimum (D10) | Measure warm/cold separately, retain errors; latency is secondary to integrity; if not met iterate or approve narrower scope |
| Ingestion | One bounded sequential worker; 50 then 1,000 synthetic rows if safe, 10,000 optional | No global import or routing graph; measured peak/temp cleanup, row reconciliation, failure retains last valid version |
| Build and recovery | Space for separate restore and clean rebuild; no overwrite of only valid store | If reserve insufficient, do not run destructive migration or restore; use smaller eligible fixture |
| External/phone/map workload | Disabled unless separately approved; HW-04/05/08 conditional | Do not promise remote travel access, native iOS or route generation; evaluate only on actual existing device/resource fit |

HW-01/02/03/06/07 are baseline candidates per D10; HW-04/05/08 conditional. Use a run record with machine inventory, tool versions, manifest, synthetic or real corpus identity, network mode, date, exact workload, wall time, p50/p95 where relevant, peak and sustained memory/disk, failures, deviations, cleanup and evidence path. Synthetic resource-failure injection should emulate quota/denied write without actually filling or destabilizing the host. If capacity cannot support even a small local fixture safely, HOLD rather than buy hardware. Do not silently trade away correctness for a performance target.

### 6.3 Local deployment review

Default candidate: local authority on loopback; local client on the same host; authenticated distinct test principals. No public ingress, externally exposed port, public repository, tunnel, app store distribution or mandatory cloud. Validate actual bind, interface, firewall, launch configuration, allowed destinations, local file permissions, secrets and artifact visibility. Document start/stop and recovery. An existing host needs to be running for networked retrieval; a browser UI is not proof of offline capability. Phone via approved LAN would require additional transport, origin, session, network and device-loss review; still does not support travel-away-from-host. Owner can decide desktop-only context is enough or change scope through D12; do not market it as a complete in-trip companion. No automatic migration to cloud when host is stopped.

## 7. Backup, restore and incident recovery

### 7.1 Recovery objectives and limits

The objective is a consistent, private, lawfully recoverable local store and reproducible synthetic demo. There is no measured recovery point objective (RPO) or recovery time objective (RTO) yet. Do not promise a number without inventory, tested snapshots and actual restore time. Before using real data, the owner must decide how much loss/downtime is tolerable, available independent storage, snapshot cadence/retention and rights restrictions. A same-volume backup may assist rollback of logical errors; it cannot protect against physical disk failure, theft or loss of the host. A spare device/media is not known to exist. No new storage purchase or cloud is authorized. If sufficient independent recovery cannot be established, keep valuable real data out of sole-copy use, or explicitly accept limited non-sole-copy personal use with evidence and no weakened privacy/rights control. An owner preference cannot approve unauthorized retention or restore. Use a reproducible fixture as fallback, not claim actual personal data recovered.

### 7.2 Proposed backup/restore runbook

1. **Inventory and classify.** Identify authoritative store, eligible source/manifests, migrations, local policy/suppression evidence, toolchain configuration and secret locations. Exclude prohibited fields, raw research recordings, unnecessary logs and secrets; restrict access to any necessary protected backup. Backup only what is lawful and needed. Record snapshot scope, version, time and checksum; never record raw private payload in portfolio.
2. **Take consistent snapshot.** Quiesce writes or use a tested consistent snapshot mechanism of the selected store. No copying a live mutable file by assumption. Ensure space and reserve for snapshot and isolated restore; don't overwrite sole valid copy. Capture known revision, operation status and references. Keep current suppression and rights records in a protected, separately recoverable authority or otherwise demonstrate safe reconciliation.
3. **Stage restore in isolation.** Stop serving affected data; restore to a separate controlled path with no ordinary client reads, no external ingress. Verify snapshot identity, checksums, schema/migrations, expected counts and referential integrity. If wrong/corrupt/incomplete, preserve original and stop; do not repair by inventing records.
4. **Reconcile current policy.** Compare current owner deletion/closure, revoked/expired grants, account changes, current source/field rights, withdrawal and dedupe horizon against restored state. Restrict/remove prohibited fields, invalidate stale grants and sessions, deny old retries. Preserve lawful unrelated personal edits only where recoverable and authorized. If current authoritative suppression/rights evidence is absent, untrusted or inconsistent, HOLD affected data; do not expose restored state. Rebuild eligible synthetic catalog instead if appropriate. Never assume a backup grants perpetual retention.
5. **Validate before serving.** Rerun owner/viewer/outsider, deleted ID, old operation ID, revoked grant, source restriction, known invariant and read/write checks using fixture or approved restored data. Compare expected rows and revision/ownership; verify no restricted resurrection. Record recovery result, missing changes, actual time and measured loss window, not just success text.
6. **Controlled promotion.** Only after approval replace or promote isolated validated authority; keep previous eligible state under approved retention, secure paths and cleanup. Confirm current configuration and no egress. Communicate any lost unsaved work, stale snapshots and limits. No restore automatically changes grants or republishes content.
7. **Cleanup and review.** Apply retention to temporary restoration, obsolete copies and logs. Record evidence and incident follow-up, reconsider cadence and independent storage. Never claim physical secure erasure or deletion of external screenshots without actual evidence. DoD-07 requires a real separate-path restore and suppression proof, not the existence of a backup file.

### 7.3 Stop-and-recover incident playbook

The following are response proposals for the owner/operator. Every incident record must separate observed facts from inference, protect privacy, contain affected build/version, time, impacted entities/classes, boundary, evidence, containment, recovery and approval. Do not capture secrets or real itineraries in diagnostic evidence. Do not use an automation that incurs cost. Preserve a minimal lawful record without expanding disclosure.

| Trigger | Containment | Recovery / restart evidence |
| --- | --- | --- |
| Suspected unauthorized read/write, viewer escalation, stale grant, leaked secret | Stop affected authority/access path; revoke credentials/grants if safe; contain local exposure; no public link; protect minimal evidence | Review projection/auth/lifecycle/config, rotate compromised secret where applicable, rerun negative cases and evaluate affected data/notification obligations before real use |
| Unapproved egress or potential charge | Disable dependency/key/path, stop retries or auto-deploy; do not upgrade or test fee | Check actual entitlement/obligation with owner, remove billable path, re-run egress/config and safe-absence checks; no fabricated zero bill |
| Unknown source rights or withdrawal | Stop affected acquisition/publish/copy/display; quarantine allowed metadata only | Review exact field/operation policy, remove/restrict affected payload per policy, preserve unrelated edits, revalidate attribution and restore |
| Corruption, duplicate or lost committed edit | Freeze affected mutation and preserve last valid authorized state; do not blindly replay | Reconcile operation outcome/revision, restore if needed to separate path, run integrity and retry cases; no silent data repair |
| Disk/memory threshold, failed import or migration | Stop before further writes/temp growth; keep last valid store; no new hardware purchase | Clean only known safe temporary artifacts; reduce workload, verify checksums/counts and measure again; restore only after rights reconciliation |
| Host failure/device loss | Declare unavailable; no claim of offline access; secure accounts/device where possible | Assess recovery media and policy; restore verified eligible state or rebuild fixture; disclose actual data loss and missing suppression evidence |
| Scope/time overrun or owner unable to complete task | Pause work and freeze additions; do not drop hard gates | Review scope, effort and local context; remove Should, simplify implementation or formal scope revision; re-evaluate G5 and priority |

## 8. Delivery risk, technical debt and effort governance

### 8.1 Scope pressure and anti-overengineering

D10 classifies all FE-01–32: 24 Must at bounded depth, 2 Should (FE-25/32) and 6 Won't-now (FE-17/20/28/29/30/31). This is candidate P0-L, not a fixed project commitment. The 24 contracts include shared foundations and do not represent 24 separate services or screens. No commercial parity objective. Protect the G5 journey and invariant bundle, not implementation complexity. One local deployable with logical modules is a candidate; a single store and synchronous/local authority are preferred unless actual evidence justifies a different topology. No microservices, message broker, streaming platform, cloud orchestration, distributed cache, real-time collaboration, global map ingestion or dedicated AI pipeline merely to look impressive. Do not add dependency because it is free if maintenance, privacy or memory costs are disproportionate. Distinguish user-facing offline persistence from local-first development. Do not implement both native and web clients merely to show breadth.

A new capability proposal must record user job/actual evidence, related FE/LG/OP, dependency closure, rights/budget/resource admission, acceptance cases and feature to remove or phase to defer. Owner approves before work; update scope manifest and test applicability prospectively. No retroactive reclassification of a failed critical test as out of scope. If G5 copy/edit/share cannot fit, report P0-F fixture or narrower milestone honestly and seek explicit priority/scope revision. Do not silently declare sharing optional and still claim G5. If a user only wants owner planning, D12 may revise Foundation interpretation with owner decision, not this risk document.

### 8.2 Effort estimation without invented velocity

There is no approved stack, machine profile, codebase, available hours or observed throughput. Do not issue delivery dates or a false precision total. Estimate only after entry approval and S1 measurements; use actual work in a small backlog. Track per slice: planned outcome, FE IDs, tasks (design/implementation/test/data/recovery/docs), dependencies, open decisions, estimated low/likely/high focused hours, actual focused hours, waiting/blocked hours, rework, remaining tasks and evidence. Separate elapsed calendar time from focused effort. Include maintenance/curation, data audit, tests, fixes, restore and clean setup, not just UI coding. Owner sets available weekly hours and competing ecosystem work before schedule. Use ranges for remaining effort, explicitly identify risk-driven uncertainty, and compare against actual measured capacity; no evidence supports a numeric estimate in D11.

Suggested planning formula after actual task estimates: remaining focused effort range = sum of low/high remaining task estimates plus explicit known review/rework items (avoid double-counting). Remaining weeks range may be calculated only with positive actual available focused hours/week, accounting for unavailable weeks separately; if unknown, N/A. Avoid applying speculative probability scores as multipliers. Review after every slice: actual vs planned, open blockers, residual capacity and one next outcome. If no meaningful progress or forecast exceeds owner capacity, stop new features, remove Should, shrink eligible corpus or simplify implementation. Keep tests and controls. Owner may accept a narrower feature milestone with updated scope, but not violation of USER cost/rights/privacy or mislabel G5.

### 8.3 Debt register and quality gate

Every debt record needs ID, affected boundary/FE, reason, risk, observed consequence (or hypothetical label), evidence, temporary safeguard, owner role, proposed resolution, trigger/gate and status. Do not defer critical debt to a later phase: identity isolation, current rights, atomicity, operation replay safety, no-charge config, deletion/restore and unapproved exposure are blockers. Noncritical refactoring (component naming, UI polish, minor performance within approved constraints, optional extension) can be deferred with bounded effect and review. No speculative debt backlog pretending actual defects exist. Keep a small dependency manifest, decisions and migration/rebuild instructions, tests and fixture data as portfolio evidence, not screenshots alone.

| Example debt candidate (not observed) | Defer? | Condition |
| --- | --- | --- |
| Visual polish or optional navigation presentation | Yes | Core task remains usable, no misleading state, FE-25 conditional |
| Small internal duplication with bounded test coverage | Yes, reviewed | No repeated authorization implementation that can diverge; owner records trigger |
| Unknown license field, stale writes, viewer write access, false saved state | No | Block affected operation/release; prove fix with relevant regression |
| Untested migration or restore on actual personal data | No | Fixture-only until recovery proof; DoD-07 |
| Optional provider absent or unsupported phone mode | Not debt by default | Explicit non-goal, safe absence and documented limitation; revisit only if evidence warrants |

## 9. Release blockers, stop conditions and residual risk decisions

### 9.1 Stage gates (proposed)

D12 is a discovery/decision gate, not acceptance of an unimplemented product. Distinguish GO to approved fixture engineering from GO to real data and final private MVP. Gate records should identify scope/version, owner decision, evidence paths, remaining blockers and excluded functionality. No automatic promotion based on document count or elapsed time.

| Blocker | Gate | Condition / evidence | Risk | Trace | Failure disposition |
| --- | --- | --- | --- | --- | --- |
| RB-01 | Entry: governance | D12 scope decision, TRIP-001 and G4 or explicit priority review; one major track | RK-01/02/34 | DoD-01/10 | HOLD implementation until recorded; no schedule or stack lock from D11. |
| RB-02 | Entry: hardware/entitlements | Actual inventory; legitimate no-fee tools; reserve and safe setup plan | RK-06/09/10/25 | ZG-01/04; BUD-01/03/09; DoD-06 | HOLD unsafe setup; reduce footprint; no new purchase. |
| RB-03 | Fixture: access and data isolation | Test identities, private by default, exact version, authorized operations, no real data | RK-17–20/24 | INV-01–06/11–16; DoD-03/05 | Block affected function on violation; disposable fixtures only. |
| RB-04 | Real data: rights and content | Approved source × field × operation × context, attribution, derivative/withdrawal and actual corpus | RK-11–15/35/36 | ZG-03; DAT-01–18 applicable; DoD-04 | Unknown rights block source/field; original/synthetic eligible alternative only. |
| RB-05 | Real data: privacy/retention/security | Approved session, in-flight, retention, purge, dedupe, local topology and consent if study | RK-19–25/30/34 | INV-11–13/18/19; DoD-05 | No actual protected data or volunteers until review and negative proof. |
| RB-06 | Real data: recovery | Consistent snapshot, separate-path restore, current suppression/rights and independent-media risk disposition | RK-26–28 | AX-10; DAT-12; ZT-13; DoD-07 | No sole-copy valuable real data if safe recovery not acceptable; fail closed restore. |
| RB-07 | Any use: cost and network | No payment/obligation, no unapproved application egress, no billed fallback | RK-06–08/23/34/35 | BUD-01–10; ZG-01–06 applicable; DoD-06 | Disable unsafe path on uncertainty, actual fee or exposure; no silent exceptions. |
| RB-08 | Private MVP: functional/integrity | All applicable mandatory cases and subcases pass; no unresolved critical defect, explicit safe-absence evidence | RK-12–20/26/29/32 | INV-01–20; AS/AX/DAT/ZT; DoD-02/03 | HOLD release; no denominator manipulation or unsupported feature claim. |
| RB-09 | Private MVP: capacity and rebuild | Measured local fit, clean canonical rebuild, recovery evidence, actual test manifest | RK-09/25–28/31/32 | HW baseline; ZG-04; DoD-06/07/09 | Iterate scope/runtime on failure; correctness not waived. |
| RB-10 | Private MVP: utility and G5 | Owner actual task, independent copy/edit/share with separate identities, declared local-only/unsupported modes and limitations | RK-03–05/14/29/33/36 | K-01–03; DoD-08/10; G5 | Reconsider if host-only context insufficient; no G5 pass based on fixture or document. |
| RB-11 | Any release: privacy of evidence | Private repo/demo, sanitized records, no public deploy or cross-project exposure | RK-21/25/30/34 | ZT-10/17/18; DoD-05/09/10 | No public release authorized; stop on exposure; separate future publication decision. |

### 9.2 Immediate stop conditions

Stop the affected operation immediately (or all work if boundary cannot be isolated) when: any cost obligation or unknown billing exposure appears; unapproved egress, public ingress or third-party/private data transfer is detected; source/field rights are unknown/revoked; another principal can read/write protected data or metadata; a confirmed write is lost/duplicated/overwritten; fixed anchors or known conflicts are falsified; restored data or grants violate current deletion/rights; resource reserve cannot be maintained; actual work exceeds approved scope/priority or unsafe environment; or evidence is fabricated or mismatched. Stop does not mean erase evidence or destroy the only valid store. Preserve authorized state and minimal diagnostic record, isolate the affected capability, evaluate owner-approved recovery, and rerun appropriate tests. If unresolved hard control, remain HOLD even with high usability. Lower scope by removing optional work rather than making an unsafe claim. Do not conflate no-map with no-plan, no provider with no verification, or no user sample with successful validation.

### 9.3 Residual risk acceptance (proposed)

A low residual exposure can be explicitly accepted only after relevant controls are evidenced, or a capability absent is documented and safe absence verified. Current residual rating for all rows remains UNKNOWN. No user authorization to accept residual risks has been given here. For non-waivable USER and integrity/privacy/rights gates, acceptance cannot authorize a violation. The owner may accept a transparent limitation: one city, local-only host availability, no offline or external routing, no public deployment, limited research, small corpus, optional maps absent, no proven market advantage, and a documented recovery limitation for fixture/non-sole-copy use. A compromised host or already delivered screenshot is outside ordinary app authority; disclose the limit and minimize data. Do not represent local application security as host security certification.

Residual decision record fields: RK ID, scope/version, original rating, control evidence, current residual rating and rationale or UNKNOWN, remaining consequence and affected actor, allowed/disallowed data/use mode, review role, explicit owner decision and date, expiry/review trigger, linked gate and evidence paths. A new data release, provider, dependency, topology, device, session/retention policy, external access, budget or publication intent reopens relevant risks. A security/rights incident or failed regression reopens all affected gates. Review at each slice, before real-data admission and before final demo. A risk with no evidence remains OPEN, not silently closed because planned controls exist.

## 10. Verification strategy and D12 handoff

### 10.1 Canonical evidence contract

Use D10 Appendix B as the acceptance baseline, not reconstructed summaries. Preserve the 72 parent IDs (24 AS, 12 AX, 18 DAT, 18 ZT); D06 AS/EC crosswalk is not a second independent test count. Each risk may map to several scenarios; each scenario may serve several risks. Additional D11 threat tests and gate reviews are supplemental, not an inflation of inherited PASS totals. Assign child IDs only in the eventual test manifest, with declared precondition, actor, exact operation, expected result, criticality, supported/absence variant, evidence type (fixture, documentary, manual, measured, owner task), fixture/config hash, environment, run ID, version, observed result and status. D12 freezes applicability prospectively. For unsupported capabilities, execute the safe-absence negative path when specified and mark positive functionality UNSUPPORTED, not PASS. For unresolved real rights or hardware, mark documentary/measurement gate BLOCKED separately; a fixture pass does not clear them. For any mandatory critical test, FAIL/BLOCKED/NOT_RUN is not a pass. Actual score and denominator are determined only from approved manifest. D10 G-01 requires 100% mandatory critical cases pass; G-02 VND 0 and zero unapproved egress. Keep K-01–03 personal usefulness separate from technical gates. No observed test counts or outcomes in D11.

D11 additional review items: controlled authorization/rights at commit and response boundary, local network configuration, selected session protection, origin/CSRF when applicable, injection-safe import/render, dependency review, real retention/purge and dedupe horizons, restore evidence without current suppression ledger, independent-media loss disclosure, actual no-charge account/entitlement check, no hidden assets egress, capacity inventory and effort record. Link to TM, RK and relevant DoD; do not automatically add these as a new fixed denominator before D12 applicability review. Run only in owned local/disposable environment and do not deliberately expose private data or incur fees.

### 10.2 D12 decision register (all unresolved except USER constraints)

| Decision | Question | Risk / blockers | Required D12 disposition or evidence |
| --- | --- | --- | --- |
| D11-DEC01 | Review effective USER boundary and P0-L scope; preserve P0-F distinction | RK-01/02/36; RB-01/10 | Approve/revise/hold scope; Foundation priority evidence, 24 Must/2 Should/6 deferred disposition, non-goals |
| D11-DEC02 | Actual use context and G5 local-sharing interpretation | RK-05/29/33/36; RB-10 | Desktop/host-only acceptance or changed scope; separate identities, no remote promise, owner task plan |
| D11-DEC03 | Authorize fixture-only entry and choose resource envelope after inventory | RK-09/10/25; RB-02 | Actual CPU/RAM/free disk/OS/device/backup inventory and entitlement evidence; no stack frozen here |
| D11-DEC04 | Select lawful corpus strategy and data-class rights review | RK-11–15; RB-04 | Exact releases/permissions/field matrix; fixture vs real admission; one-city proposal review |
| D11-DEC05 | Approve identity, direct-grant, expiry and in-flight read/write contract | RK-19/20/23/24; RB-05 | TH-P01–03/05 review; current principal/lifecycle/clock, protected response boundary, local topology |
| D11-DEC06 | Approve retention, purge and operation horizon | RK-18/21/22/27; RB-05/06 | TH-P04, exact class windows, old retry and suppression/restore compatibility; no guessed TTL |
| D11-DEC07 | Approve backup/restore policy and independent media risk | RK-26–28; RB-06/09 | Existing media inventory, acceptable loss/time and separate-path restore, no resurrected data; fixture-only if unsafe |
| D11-DEC08 | Confirm zero-cost admission and no external runtime path | RK-06–08/34/35; RB-07 | BUD/ZG control evidence plan, empty allowlist, optional services absent; no payment or billed trial |
| D11-DEC09 | Disposition original research/benchmark gates and personal formative plan | RK-03/04/14/30/33; RB-10 | No invented participants or market claims; owner case, optional consented volunteers, actual limitations, D08 reduced benchmark |
| D11-DEC10 | Freeze test applicability and criticality; scope/DoD acceptance plan | RK-32/36; RB-08/09 | 72 parent IDs, mandatory variants, documentary/fixture distinction; negative safe absence; NOT_RUN before execution |
| D11-DEC11 | Review sustainable capacity and technical debt rules | RK-02/31; RB-01/09 | One slice, effort ledger and actual owner hours, no fixed timeline; shrink optional work without lowering controls |
| D11-DEC12 | Private evidence and future-change policy | RK-21/25/34; RB-11 | Separate project data, sanitized private demo, no external publication; re-evaluate material changes |

D12 must not imply implementation completed, infer source clearance from public URLs, set a launch date without capacity, or treat risk ranking as tested probability. It may approve a fixture-only scope after explicit priority decision while keeping real-data and acceptance gates open. Unresolved hard gates remain blockers at their applicable stage; not every future release test must have run before a discovery review, but do not mark G5 or full MVP PASS. Document whether original D03/D08 empirical goals are revised by owner or still outstanding; no claim of validated target or SEA-wide data quality. Do not modify D01–D10 or ADD01 silently. The actual build and canonical evidence will be produced only after authorization in later phases.

### 10.3 D11 exit record

Drafted: consolidated risk register, qualitative matrix, threat model, mitigation and residual controls, retention/rights and local security proposals, zero-cost and resource plan, restore runbook, stop conditions, release blockers, effort/debt governance, and exact inherited traceability. No product code, deployment, billing, dataset import, device inspection, user study, implementation test or incident occurred. All proposed risks OPEN, actual residual UNKNOWN, all scenario executions NOT_RUN. The direct predecessor files remain unchanged. D11 is ready for document review, not risk acceptance or phase completion.

## Appendix A. Inherited risk crosswalk

Preserve source risk namespaces; new RK IDs consolidate them without asserting identical grain. D01–D03, D06/D07 and D08 use descriptive rows or decisions rather than one shared risk ID. Section 1 records their anchors and §3.2 identifies detailed treatment. The following maps named DR/JR/FD/ZR entries directly to treatment and avoids double-counting them as new incidents. Descriptions below are from the exact source rows (condensed by using the source risk column, not newly invented outcomes).

### DR — D04

| Source ID | Source risk / dependency | Treatment RK |
| --- | --- | --- |
| DR-01 | Define job in terms of own product (solution bias) | RK-03 |
| DR-02 | Treat market context/competitor features as primary user evidence | RK-03, RK-32 |
| DR-03 | Confirmation and friend-channel bias | RK-03, RK-30 |
| DR-04 | Double count repeated episodes or linked companions | RK-03, RK-32 |
| DR-05 | False precision from tiny ordinal sample | RK-03, RK-32 |
| DR-06 | Conflate problem severity, solution usefulness and guardrail | RK-03, RK-32 |
| DR-07 | Misleading practical checks or provenance | RK-15 |
| DR-08 | Privacy breach in research or sharing | RK-19, RK-21, RK-30 |
| DR-09 | Scope creep from adjacent jobs | RK-02 |
| DR-10 | Supply/maintenance or provider dependency makes core infeasible | RK-11, RK-14 |
| DR-11 | Incumbent wins but team keeps building | RK-04 |

### JR — D05

| Source ID | Source risk / dependency | Treatment RK |
| --- | --- | --- |
| JR-01 | Linear map biases interview or excludes spontaneous planners | RK-03 |
| JR-02 | Treat hypothetical map as actual journey | RK-03, RK-32 |
| JR-03 | Copy-first solution ignores strong incumbent | RK-04 |
| JR-04 | False feasibility from unknown/stale inputs | RK-15 |
| JR-05 | Lost edits, partial copy or silent source change | RK-12, RK-17, RK-18 |
| JR-06 | Unauthorized sharing, metadata or retained-cache exposure | RK-19, RK-20, RK-21 |
| JR-07 | During-trip experience exceeds offline/provider support | RK-05, RK-29 |
| JR-08 | Unmaintainable content or rights restriction | RK-11, RK-12, RK-14 |
| JR-09 | Phase expansion into booking, expense, tracking, publication | RK-02 |
| JR-10 | Journey analytics exposes private travel or overstates progress | RK-21, RK-30 |
| JR-11 | Accessibility, language or device constraints hidden by sample | RK-03, RK-33 |

### FD — D07

| Source ID | Source risk / dependency | Treatment RK |
| --- | --- | --- |
| FD-01 | No eligible guide / empty corpus | RK-04, RK-14 |
| FD-02 | Version superseded/restricted during preview/copy | RK-12, RK-17 |
| FD-03 | Provider rights removed / unclear | RK-11, RK-12 |
| FD-04 | Authoritative plan service unavailable | RK-18, RK-29 |
| FD-05 | Response lost around commit / duplicate retry | RK-18 |
| FD-06 | Revision conflict / cross-trip ID | RK-18, RK-19 |
| FD-07 | Session switch / expired or revoked grant | RK-19, RK-20 |
| FD-08 | Invitation delivery failure or forwarded invite | RK-19, RK-20, RK-35 |
| FD-09 | Missing/ambiguous local time or fixed-anchor mismatch | RK-16 |
| FD-10 | Fact stale/disagreeing or context changed | RK-15, RK-16 |
| FD-11 | Map/routing API timeout, rate limit, missing route | RK-07, RK-08, RK-15, RK-29, RK-35 |
| FD-12 | Close/delete or backup restore races with access | RK-20, RK-22, RK-27 |
| FD-13 | Research evidence missing, mixed or contrary | RK-03, RK-04, RK-32 |
| FD-14 | Optional feature absent or unsupported context | RK-05, RK-29, RK-35 |

## Appendix B. Exact reverse traceability and evidence status

Source row keys are parsed from the actual input snapshots. The risk register links to every identifier below at least once. For scenario rows, the original D10 P0-L disposition is retained verbatim in the last substantive column, including RUN + ABSENCE and ABSENCE. These are proposed test instructions, not evidence of execution. All scenario statuses remain NOT_RUN; control and risk statuses OPEN. Parent IDs are counted once regardless of the number of mappings. Each actual test will need child variants and its original full D10 precondition/expected result; this index does not replace Appendix B of D10 or D06/D08/D09 source contracts.

### B.1 INV coverage (20/20 mapped)

| ID | Source control / risk / gate | Mapped risks | D11 status |
| --- | --- | --- | --- |
| INV-01 | Browsing/preview does not create a Trip, grant access or publish private data without explicit intent. | RK-04, RK-14, RK-17, RK-33 | OPEN / NOT_RUN |
| INV-02 | An accessible Trip has exactly one independent owner; source guide and other Trips never share mutable itinerary fields. | RK-17 | OPEN / NOT_RUN |
| INV-03 | Create uses one exact authorized copy-eligible version and a deny-by-default reusable field policy; new IDs, no inherited grants/private fields. | RK-11, RK-12, RK-17 | OPEN / NOT_RUN |
| INV-04 | Published content snapshot is stable; availability/rights are separately mutable; no silent latest-version substitution or automatic merge. | RK-12, RK-17, RK-26 | OPEN / NOT_RUN |
| INV-05 | Source restrictions block prohibited new use; derivative retention follows explicit rights; unrelated lawful personal edits are not silently erased. | RK-11, RK-12, RK-27, RK-35 | OPEN / NOT_RUN |
| INV-06 | Every accessible day/item belongs to exactly one Trip hierarchy; sequence unique and deterministic; no orphan/cross-trip mutation. | RK-13, RK-16, RK-17, RK-26 | OPEN / NOT_RUN |
| INV-07 | Fixed commitments change only through explicit owner intent; date/zone/length edits preserve anchors or show unresolved mismatch/reject. | RK-16 | OPEN / NOT_RUN |
| INV-08 | Undated, unscheduled and ambiguous temporal inputs remain explicit; no invented instant, timezone, date, duration or zero default. | RK-15, RK-16 | OPEN / NOT_RUN |
| INV-09 | Fact assertion, user intent and editorial suggestion are distinguishable; provenance, applicability, freshness, agreement and rights govern claims. | RK-13, RK-15 | OPEN / NOT_RUN |
| INV-10 | Known conflict never marked clear; missing/unsupported evidence never proof of conflict or feasibility; checks tied to actual context/revision. | RK-15, RK-16, RK-29 | OPEN / NOT_RUN |
| INV-11 | Private-by-default access; server authorization on every protected read/list/mutation and child reference; viewer cannot write; no implicit public/bearer-link access. | RK-19, RK-20, RK-23, RK-24 | OPEN / NOT_RUN |
| INV-12 | Effective grant matches intended authenticated identity, current lifecycle, state and expiry; revoke/close/delete block future authorized reads and writes. | RK-19, RK-20, RK-22, RK-23, RK-27 | OPEN / NOT_RUN |
| INV-13 | Grant and copy do not confer wider provider/creator/recipient rights than underlying policy or reveal private metadata. | RK-11, RK-12, RK-17, RK-19, RK-21, RK-24, RK-34, RK-35 | OPEN / NOT_RUN |
| INV-14 | Supported mutations are atomic, authorized at commit, and based on expected current revision; stale writes never silently overwrite. | RK-12, RK-18, RK-20, RK-24, RK-26 | OPEN / NOT_RUN |
| INV-15 | One logical operation commits at most once; retries distinguish committed, rejected, pending and unknown; intentional distinct copies permitted. | RK-18, RK-26 | OPEN / NOT_RUN |
| INV-16 | Canceled unsubmitted edit leaves confirmed state unchanged; post-submit cancellation does not falsely promise rollback. | RK-18 | OPEN / NOT_RUN |
| INV-17 | Provider or network failure does not produce fabricated data, false save or false current state; editor degrades within supported contract. | RK-05, RK-07, RK-15, RK-18, RK-26, RK-29, RK-33, RK-35 | OPEN / NOT_RUN |
| INV-18 | Sharing/closure/reuse never automatically publishes private trip; later reuse requires explicit sanitized and rights-reviewed operation. | RK-20, RK-21, RK-22, RK-27, RK-34, RK-35 | OPEN / NOT_RUN |
| INV-19 | Protected data and operational records are minimized; cache, deletion, backup and retention effects documented and approved before release. | RK-07, RK-20, RK-21, RK-22, RK-23, RK-24, RK-25, RK-27, RK-28, RK-30, RK-34, RK-35 | OPEN / NOT_RUN |
| INV-20 | Integrity tests and research evidence are separate; no untested capability, fabricated interviews, or unsupported live/AI claim presented as verified. | RK-01, RK-02, RK-03, RK-04, RK-14, RK-21, RK-25, RK-30, RK-31, RK-32, RK-34, RK-36 | OPEN / NOT_RUN |

### B.2 AS coverage (24/24 mapped)

| ID | Source requirement / scenario | Mapped risks | D10 disposition | Execution |
| --- | --- | --- | --- | --- |
| AS-01 | Catalog has only an ineligible guide for supplied constraints; traveler browses then relaxes a filter or exits. | RK-04, RK-14, RK-17, RK-33 | RUN — local no-match and unavailable, no hidden create; no FE-32 variant required. | NOT_RUN |
| AS-02 | Visitor previews eligible V1, reads and exits without create. | RK-04, RK-14, RK-17, RK-33 | RUN — read and leave eligible local catalog; no public preview promise or forced create. | NOT_RUN |
| AS-03 | U1 sends create K1; inject response loss before commit and after commit in separate runs; replay K1, including simultaneous duplicates; send K2 deliberately. | RK-17, RK-18, RK-26 | RUN — local IPC interruption before/after commit and concurrent identical keys; intentional second copy. | NOT_RUN |
| AS-04 | V1 test fixture includes allowed title/order/place reference, private creator identity/contact/spend/booking and unclassified field. U1 previews/copies. | RK-17, RK-19, RK-21, RK-24 | RUN — curator-private and restricted fields denied; new IDs/owner. | NOT_RUN |
| AS-05 | U1 previews V1; C1 publishes V2 before create; separately create A/B from V1 while eligible, edit A, publish V2. | RK-12, RK-17 | RUN — exact-version preview/create and two already-created trips; no substitution. | NOT_RUN |
| AS-06 | Restrict/withdraw G/V1 after preview and after existing copies. Test policy A allows retained derivative values, policy B requires removal of selected fields. | RK-12, RK-22, RK-27 | RUN — fixture withdrawal, current rights recheck and lawful edit preservation; documentary real rights separate. | NOT_RUN |
| AS-07 | A dated trip has fixed event and flexible activity. U1 changes start date or shortens days. Cancel once, then explicitly resolve or retain mismatch under supported behavior. | RK-16, RK-33 | RUN — date/length shift with fixed anchor; reject unresolved invalid edit or require explicit resolution. | NOT_RUN |
| AS-08 | U1 reorders items, removes nonempty day and attempts cross-trip child ID injection. | RK-13, RK-17, RK-19, RK-24 | RUN — reorder/remove/move/cross-trip child; confirm material deletion and atomicity. | NOT_RUN |
| AS-09 | Create undated draft; set dated local schedule, supply ambiguous/nonexistent wall time and cross-zone event; use unsupported multi-zone mode if absent. | RK-16 | RUN + ABSENCE — undated and one named zone; reject unsupported cross-zone/ambiguous/nonexistent input explicitly. | NOT_RUN |
| AS-10 | Synthetic precisely timed items overlap; supported known closure and adjacent non-overlap available. Run applicable checks. | RK-15, RK-16 | RUN + ABSENCE — overlap, adjacent and scoped local CH-01/02; closure claim not evaluated by CH-03, show eligible fact/status and explicit unchecked state. | NOT_RUN |
| AS-11 | Remove hours, duration or travel bound; preserve another known non-overlap. | RK-15, RK-16 | RUN + ABSENCE — missing duration/hours/routing stays unknown; evaluated local result separate from unsupported external checks. | NOT_RUN |
| AS-12 | Two sources disagree, one estimate; change target date to outside known applicability; try recheck with new permitted assertion. | RK-15 | RUN — stale/disagreeing/estimate fixtures, date/clock invalidation; no auto-verified or personal edit mutation. | NOT_RUN |
| AS-13 | Inject provider timeout, rate limit, no route and rights restriction; attempt normal independent edit. | RK-08, RK-15, RK-29, RK-35 | RUN + ABSENCE — no external provider enabled; injected unavailable reference/asset and disabled provider path; text and editor intact, no fabricated result. | NOT_RUN |
| AS-14 | U3 with VIEW attempts write; U4 guesses Trip/child ID; forwarded invite opened by U4; check lists/counts/errors. | RK-19, RK-24 | RUN + ABSENCE — direct owner/viewer/outsider, nested projection; invitation/public link absent. | NOT_RUN |
| AS-15 | Invite expires at controlled instant; wrong identity attempts accept; owner revokes mistaken invite then issues new intended grant. | RK-19, RK-20 | RUN + ABSENCE — direct grant, wrong recipient, expiry boundary, revoke/reissue; no invite delivery/acceptance. | NOT_RUN |
| AS-16 | Inject connection loss before send, during mutation and after commit for edit of A. Reconnect and reconcile same operation. | RK-18, RK-26, RK-29 | RUN — fault before/during/after local write, last confirmed state and retry/reconciliation. | NOT_RUN |
| AS-17 | U1 opens A at R1 in two clients, commits change from first, sends second based on R1 (same or different day). | RK-18, RK-26 | RUN — two sessions on same host, R1/R2, stale reject and explicit reapply. | NOT_RUN |
| AS-18 | Owner cancels pre-submit edit; separately attempts cancel after transmission with lost response. | RK-18, RK-33 | RUN — cancel unsent vs uncertain submitted; no undo promise. | NOT_RUN |
| AS-19 | U3 accesses A legitimately; U1 revokes grant, then U3 retries old URL, read and mutation, including cached/in-flight variants. | RK-19, RK-20, RK-21, RK-22, RK-27 | RUN + ABSENCE — effective revoke, old URL/list/status/session; no offline cache/export; already delivered material limitation. | NOT_RUN |
| AS-20 | Disconnect traveler who needs next item; exercise default online-only slice and optional offline-read variant only if approved. | RK-05, RK-29, RK-33, RK-35 | RUN + ABSENCE — host unavailable explicit, no persistent offline reads or sync; account isolation. | NOT_RUN |
| AS-21 | Map handoff invalid or place identity uncertain; traveler needs human-readable reference without GPS. | RK-05, RK-29, RK-35 | RUN + ABSENCE — authorized human-readable place; map/link unavailable, no invented coordinates. Positive link variant only if FE-25 adopted. | NOT_RUN |
| AS-22 | Owner learns one stop unavailable, changes it and one shared commitment; another fixed anchor unrelated. | RK-15, RK-16 | RUN — selected stop change, preserve anchor/unrelated Trip, invalidate status and viewer current view. | NOT_RUN |
| AS-23 | OPEN A with active/pending grant; owner cancels close once, then closes/cancels, optionally archives and deletes. Try old viewer access and stale edit after closure. | RK-20, RK-22, RK-27 | RUN + ABSENCE — explicit close/delete, grant effects, stale edit; archive/reopen absent; restore control AX-10 separately. | NOT_RUN |
| AS-24 | Owner tries public guide publication from private trip and optional private reuse path. Fixture contains private third-party details and restricted source field. | RK-17, RK-21, RK-22, RK-35 | ABSENCE — deny reuse/publish/export of private Trip without side effect; ordinary guide-to-Trip copy remains covered by AS-03–06. | NOT_RUN |

### B.3 AX coverage (12/12 mapped)

| ID | Source requirement / scenario | Mapped risks | D10 disposition | Execution |
| --- | --- | --- | --- | --- |
| AX-01 | Idempotency key reuse after target deletion or loss of authority | RK-18, RK-20, RK-22 | RUN — old key after delete or lost authority; no private result or resurrection. | NOT_RUN |
| AX-02 | Old retry beyond supported dedupe horizon | RK-18, RK-22 | RUN — controlled expiry horizon (policy gate), no silent fresh write. | NOT_RUN |
| AX-03 | Source restriction races with create | RK-12 | RUN — serialized source restriction/create race. | NOT_RUN |
| AX-04 | Owner close races with stale edit | RK-18, RK-20 | RUN — close versus stale edit; no reopen or orphan grant. | NOT_RUN |
| AX-05 | Viewer grant expires at boundary while list/detail requested | RK-19, RK-20 | RUN — exact direct-grant expiry boundary, list/detail denied. | NOT_RUN |
| AX-06 | Private note included in projected item response | RK-19, RK-21 | RUN — nested private note excluded from viewer and copy. | NOT_RUN |
| AX-07 | Adjacent half-open intervals and actual zero point marker | RK-16 | RUN — local half-open intervals, point event and missing duration; no external route rule. | NOT_RUN |
| AX-08 | Date-sensitive fact expires without Trip revision change | RK-15 | RUN — advance clock without Trip revision, stale status supersedes prior result. | NOT_RUN |
| AX-09 | Provider assertion correction while owner edits title | RK-15 | RUN — local source correction concurrent with title edit; preserve intent and revision boundary. | NOT_RUN |
| AX-10 | Restore from backup after deletion | RK-20, RK-22, RK-27 | RUN — operator restore after deletion; current tombstone/rights before service, no user archive UI. | NOT_RUN |
| AX-11 | Account switch or logout on same client | RK-19, RK-21 | RUN — logout/switch clears app-controlled state; no offline cache. | NOT_RUN |
| AX-12 | Catalog listing after source restriction | RK-12, RK-27 | RUN — catalog listing/detail after source restriction; no metadata leak. | NOT_RUN |

### B.4 DAT coverage (18/18 mapped)

| ID | Source requirement / scenario | Mapped risks | D10 disposition | Execution |
| --- | --- | --- | --- | --- |
| DAT-01 | Attempt publish with unknown field license | RK-11, RK-14, RK-36 | RUN — synthetic unknown rights deny publication; real source clearance required. | NOT_RUN |
| DAT-02 | Copy eligible version with lawful fields and a restricted live field | RK-11, RK-17 | RUN — allowed durable fields only; restricted live field excluded. | NOT_RUN |
| DAT-03 | Restrict source after preview, before commit | RK-11, RK-12 | RUN — restrict between preview and commit; current policy wins. | NOT_RUN |
| DAT-04 | Same place returned by two providers, one ambiguous alias | RK-13 | RUN — source-scoped identity with two synthetic source records; no auto-merge. | NOT_RUN |
| DAT-05 | Regular hours but unknown holiday exception | RK-15 | RUN + ABSENCE — unknown holiday applicability visible; no automatic CH-03. | NOT_RUN |
| DAT-06 | Disagreeing hours from eligible sources, one estimate | RK-15 | RUN — disagreement and estimate retained as such in local fact fixture. | NOT_RUN |
| DAT-07 | Fact expires without changing Trip revision | RK-15 | RUN — controlled expiry and invalidation without Trip edit. | NOT_RUN |
| DAT-08 | Missing route, unsupported mode, quota rejection or tile timeout | RK-15, RK-29 | RUN + ABSENCE — unsupported route/tile/provider explicitly unavailable; text fallback. | NOT_RUN |
| DAT-09 | Restrict provider cache or redistribution with active viewer grant | RK-11, RK-19, RK-35 | RUN + ABSENCE — active grant cannot enlarge field rights; export/cache absent. | NOT_RUN |
| DAT-10 | Viewer logs out, another account enters on same device | RK-19, RK-21 | RUN — account switch, no cross-account state or outbound payload. | NOT_RUN |
| DAT-11 | Withdraw source while owner edits unrelated title/anchor | RK-12, RK-26 | RUN — withdrawal during unrelated edit; preserve lawful title/anchor. | NOT_RUN |
| DAT-12 | Restore backup after rights restriction and Trip deletion | RK-22, RK-27 | RUN — restore with current tombstones and restriction reconciliation. | NOT_RUN |
| DAT-13 | Attempt route check with an estimate only | RK-15 | RUN + ABSENCE — CH-04 not evaluated; estimate cannot establish hard route feasibility. | NOT_RUN |
| DAT-14 | Source response includes extra photos/reviews beyond allowlist | RK-07, RK-11, RK-21, RK-24 | RUN — injected extra restricted fields quarantined/excluded, no full-payload logs. | NOT_RUN |
| DAT-15 | Optional offline/export requested without field-level clearance | RK-11, RK-22, RK-35 | ABSENCE — offline/export unavailable and no hidden copy. | NOT_RUN |
| DAT-16 | Budget ceiling hit mid-session | RK-06, RK-08 | RUN + ABSENCE — no runtime provider; deny paid or quota-unsafe config, injected failure; actual quota test only if approved service. | NOT_RUN |
| DAT-17 | Attribution-required record in guide, viewer projection and export | RK-11, RK-35, RK-36 | RUN + ABSENCE — attribution in guide and viewer; export absent. | NOT_RUN |
| DAT-18 | Analytics or diagnostics receive private origin or restricted result | RK-07, RK-21, RK-30 | RUN — local diagnostic minimization; reject/redact private or restricted payload. | NOT_RUN |

### B.5 ZT coverage (18/18 mapped)

| ID | Source requirement / scenario | Mapped risks | D10 disposition | Execution |
| --- | --- | --- | --- | --- |
| ZT-01 | Core runtime with all paid provider keys absent, network denied after setup | RK-07, RK-29 | RUN — paid keys absent, external egress denied, local IPC allowed, core journey succeeds. | NOT_RUN |
| ZT-02 | Missing/invalid source rights on imported field | RK-11 | RUN — deny unknown license field, no restricted caching. | NOT_RUN |
| ZT-03 | Attempt enabling service requiring billing or unknown hard-stop | RK-06 | RUN — reject billing-required or unknown-hard-stop configuration. | NOT_RUN |
| ZT-04 | Approved optional no-fee service reaches cap with concurrent retry | RK-08 | ABSENCE — optional service remains disabled; positive cap concurrency only if approved, no metered fallback. | NOT_RUN |
| ZT-05 | Optional map missing local asset or network request blocked | RK-05, RK-07, RK-29, RK-35 | RUN + ABSENCE — text plan works without map; missing/disabled capability clear. | NOT_RUN |
| ZT-06 | User invokes external navigation link | RK-35 | ABSENCE — external navigation absent by default; if FE-25 promoted, minimum permitted user-initiated payload test. | NOT_RUN |
| ZT-07 | Source update with two existing Trips and user edits | RK-12, RK-15, RK-17 | RUN — local source update, two Trips and owner edits stable, fact invalidation. | NOT_RUN |
| ZT-08 | Local device B submits stale revision; lost response then retry | RK-18, RK-26 | RUN — two local sessions, stale revision and lost response/retry. | NOT_RUN |
| ZT-09 | Two local accounts; viewer attempts write; revoke or close | RK-19, RK-20, RK-23 | RUN — owner/viewer/outsider direct grants, revoke/close effects. | NOT_RUN |
| ZT-10 | Private data or secrets appear in fixture/repo/diagnostic scan | RK-07, RK-21, RK-23, RK-24, RK-25, RK-30, RK-34 | RUN — fixture/repo/diagnostic scan and reject/redact. | NOT_RUN |
| ZT-11 | Controlled import approaches disk/RAM threshold | RK-09, RK-10, RK-13, RK-14, RK-26, RK-36 | RUN — simulated resource ceiling plus measured bounded import; preserve valid release. | NOT_RUN |
| ZT-12 | Clean environment rebuild with pinned versions and permitted fixture | RK-02, RK-09, RK-13, RK-25, RK-26, RK-28, RK-31, RK-32, RK-36 | RUN — clean rebuild with pinned setup/fixture and evidence. | NOT_RUN |
| ZT-13 | Restore prior backup after deletion or source restriction | RK-20, RK-22, RK-27, RK-28 | RUN — operator restore after delete/restriction, deny resurrection. | NOT_RUN |
| ZT-14 | Phone cannot reach stopped local host | RK-05, RK-10, RK-29 | RUN + ABSENCE — local host stopped/disconnected, explicit failure; no phone/offline promise, phone variant only if approved. | NOT_RUN |
| ZT-15 | Free hosted service pauses or access protection unavailable | RK-08 | ABSENCE — no hosted dependency, attempt enable rejected; hosted pause experiment not run. | NOT_RUN |
| ZT-16 | Billing review after optional use; shared account other usage | RK-06, RK-34 | RUN + ABSENCE — no-billing-account/config review; admitted account charge review only if any approved; no invented invoice. | NOT_RUN |
| ZT-17 | Unapproved public deploy or public repository setting | RK-21, RK-23, RK-25, RK-34 | RUN — public deploy/repository release gate; no actual exposure attempted. | NOT_RUN |
| ZT-18 | Small personal evaluation with no participants | RK-01, RK-02, RK-03, RK-04, RK-30, RK-32, RK-33, RK-36 | RUN — evidence review: no invented participant; owner and fixture results separately, original empirical gap documented. | NOT_RUN |

### B.6 BUD coverage (10/10 mapped)

| ID | Source control / risk / gate | Mapped risks | D11 status |
| --- | --- | --- | --- |
| BUD-01 | No purchase, paid subscriptions, billing account attachment or credit-card requirement | RK-06, RK-25, RK-34 | OPEN / NOT_RUN |
| BUD-02 | External provider allowlist defaults empty for runtime; no keys shipped by default | RK-07 | OPEN / NOT_RUN |
| BUD-03 | Separate development-time package/dataset acquisition from runtime calls | RK-07, RK-25 | OPEN / NOT_RUN |
| BUD-04 | Verify hard-deny overage for each approved optional product, shared billing scope and renewal | RK-06, RK-08 | OPEN / NOT_RUN |
| BUD-05 | No silent fallback to paid service, new account, alternate paid endpoint or automatic plan upgrade | RK-07, RK-08, RK-35 | OPEN / NOT_RUN |
| BUD-06 | Restrict credentials and network destinations; avoid client-embedded secrets | RK-07, RK-23, RK-25, RK-34 | OPEN / NOT_RUN |
| BUD-07 | Bound attempts, retry, parallelism, result size, timeout and deduplication for admitted services | RK-07, RK-08 | OPEN / NOT_RUN |
| BUD-08 | Monthly review of actual charges for admitted accounts; zero obligation before/after experiment | RK-06, RK-08 | OPEN / NOT_RUN |
| BUD-09 | No new hardware, recurring tunnel, domain, paid app signing, SMS or hosted AI/analytics | RK-02, RK-06, RK-09, RK-10, RK-23, RK-31, RK-34 | OPEN / NOT_RUN |
| BUD-10 | Offboarding and incident handling | RK-06, RK-08 | OPEN / NOT_RUN |

### B.7 ZR coverage (14/14 mapped)

| ID | Source control / risk / gate | Mapped risks | D11 status |
| --- | --- | --- | --- |
| ZR-01 | Unexpected metered fee or trial conversion | RK-06, RK-07 | OPEN / NOT_RUN |
| ZR-02 | Free tier pauses, changes terms or loses data | RK-08 | OPEN / NOT_RUN |
| ZR-03 | Local machine lacks capacity | RK-09, RK-10, RK-26 | OPEN / NOT_RUN |
| ZR-04 | Wrong assumption that local = phone offline | RK-05, RK-29 | OPEN / NOT_RUN |
| ZR-05 | Open dataset has restricted subfields, incomplete hours or conflicting identity | RK-11, RK-12, RK-13 | OPEN / NOT_RUN |
| ZR-06 | Unmaintainable curation or data engineering | RK-14, RK-26, RK-31 | OPEN / NOT_RUN |
| ZR-07 | Source withdrawal/deleted trip restored from backup | RK-12, RK-27 | OPEN / NOT_RUN |
| ZR-08 | LAN/private cloud exposure or leaked credentials | RK-07, RK-21, RK-23, RK-25 | OPEN / NOT_RUN |
| ZR-09 | Disk failure and no independent storage | RK-27, RK-28 | OPEN / NOT_RUN |
| ZR-10 | Scope inflation for portfolio or incumbent parity | RK-02, RK-31 | OPEN / NOT_RUN |
| ZR-11 | Research evidence weaker after sample reduction | RK-03 | OPEN / NOT_RUN |
| ZR-12 | Native iOS unavailable without Mac or paid distribution | RK-05, RK-10 | OPEN / NOT_RUN |
| ZR-13 | Local/private usage interpreted as license exemption | RK-11 | OPEN / NOT_RUN |
| ZR-14 | Existing subscription/credits shared across projects | RK-06, RK-25, RK-34 | OPEN / NOT_RUN |

### B.8 ZG coverage (6/6 mapped)

| ID | Source control / risk / gate | Mapped risks | D11 status |
| --- | --- | --- | --- |
| ZG-01 | Legitimate existing entitlements, dependency manifest, no purchases/billing/new hardware | RK-06, RK-25 | OPEN / NOT_RUN |
| ZG-02 | Empty external allowlist, no keys/hidden calls, core journey with egress denied | RK-07, RK-29 | OPEN / NOT_RUN |
| ZG-03 | Approved source × field × operation × context rights, retention and bounded size | RK-11, RK-12 | OPEN / NOT_RUN |
| ZG-04 | Measured fit, reserve, clean rebuild and restore | RK-09, RK-28 | OPEN / NOT_RUN |
| ZG-05 | Separate owner approval, actual entitlement, hard-deny overage, bounded retries/parallelism, privacy and rights | RK-06, RK-08, RK-35 | OPEN / NOT_RUN |
| ZG-06 | Configuration evidence, owner record of incremental obligations; charge report if an optional account was admitted; private demo checklist | RK-06, RK-32, RK-34 | OPEN / NOT_RUN |

### B.9 DoD coverage (10/10 mapped)

| ID | Source control / risk / gate | Mapped risks | D11 status |
| --- | --- | --- | --- |
| DoD-01 | D12 accepts scope/authority, priority and explicit unsupported modes; changes versioned | RK-01, RK-02, RK-10, RK-31, RK-34 | OPEN / NOT_RUN |
| DoD-02 | UF-01–08 implemented end-to-end in declared runtime; independent copy/edit/share demonstrated, not screenshots alone | RK-02, RK-05, RK-17, RK-29, RK-36 | OPEN / NOT_RUN |
| DoD-03 | All applicable INV-01–20 and required AS/AX variants pass; zero critical defect | RK-12, RK-13, RK-15, RK-16, RK-17, RK-18, RK-24, RK-26, RK-29, RK-32 | OPEN / NOT_RUN |
| DoD-04 | Actual eligible corpus, source/field permissions, attribution and retention approved; DQ and DAT cases pass | RK-11, RK-12, RK-13, RK-14, RK-15, RK-22, RK-27, RK-32, RK-35, RK-36 | OPEN / NOT_RUN |
| DoD-05 | Server/authority denies outsider, viewer writes, expired/revoked/closed access; real-data threat and retention review complete | RK-07, RK-19, RK-20, RK-21, RK-22, RK-23, RK-24, RK-25, RK-27, RK-28, RK-30, RK-34, RK-35 | OPEN / NOT_RUN |
| DoD-06 | All mandatory ZG/ZT/HW controls pass, no charge or unapproved egress, measured capacity | RK-06, RK-07, RK-08, RK-09, RK-10, RK-23, RK-32, RK-34, RK-35, RK-36 | OPEN / NOT_RUN |
| DoD-07 | Clean local setup and canonical rerun; consistent backup and separate-path restore; no deleted/restricted resurrection | RK-09, RK-18, RK-20, RK-22, RK-25, RK-26, RK-27, RK-28, RK-31, RK-32 | OPEN / NOT_RUN |
| DoD-08 | Owner can complete core task in declared environment, accessible status/recovery checked; missing use contexts documented | RK-03, RK-04, RK-05, RK-10, RK-14, RK-29, RK-30, RK-33, RK-36 | OPEN / NOT_RUN |
| DoD-09 | Actual test manifest, fixtures, data dictionary, pipeline run, limitations, versioned private demo and retrospective | RK-03, RK-21, RK-25, RK-30, RK-31, RK-32, RK-34 | OPEN / NOT_RUN |
| DoD-10 | G5 assessed with real evidence; remote limitation explicitly accepted or scope revised; no public deployment or misleading market claims | RK-01, RK-03, RK-04, RK-05, RK-32, RK-34, RK-36 | OPEN / NOT_RUN |

### Coverage reconciliation

| Namespace | Source rows | Rows mapped | Interpretation |
| --- | --- | --- | --- |
| INV | 20 | 20 | Business invariants, not test count |
| AS | 24 | 24 | Acceptance parents |
| AX | 12 | 12 | Additional contract parents |
| DAT | 18 | 18 | Data/rights parents |
| ZT | 18 | 18 | Resource/zero-cost parents |
| BUD | 10 | 10 | Budget controls |
| ZR | 14 | 14 | Inherited zero-cost risks |
| DoD | 10 | 10 | D10 definition-of-done gates |
| ZG | 6 | 6 | D10 zero-cost release gates |

The eight requested namespaces total 126 source IDs (20+24+12+18+18+10+14+10). Including the additional 6 ZG gates, 132/132 mapped. The 72 test parents are NOT_RUN; no test execution result. DR/JR/FD crosswalks are additional 36 source risk/dependency rows, not part of 126 or 132. Mapping coverage measures document completeness, not assurance effectiveness or product readiness.

## Appendix C. Source manifest, reproducibility and document QA

All source filenames refer to directly opened files in the current workspace. Hashes below identify the exact bytes, not approval or completeness of research. D08/D09 contain official references reviewed historically; no new vendor/price claim is introduced in D11. The report's threat method, ordinal scoring, treatment, gate, decision and runbook design are proposals derived from the source constraints, not an external audit. No source file was edited.

| Source file | SHA-256 |
| --- | --- |
| TRIP-D01_Product_Charter_v0.1.md | a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4 |
| TRIP-D02_Market_Competitor_Research_v0.1.md | 9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689 |
| TRIP-D03_Target_Users_and_Personas_v0.1.md | c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd |
| TRIP-D04_User_Problems_and_JTBD_v0.1.md | f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b |
| TRIP-D05_Travel_Journey_Mapping_v0.1.md | 528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23 |
| TRIP-D06_Living_Guide_Product_Model_v0.1.md | a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256 |
| TRIP-D07_Feature_Architecture_v0.1.md | ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8 |
| TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md | 4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948 |
| TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md | 52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284 |
| TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md | 72c53dc9340b5c33b6e3b229d9761297244fd93e301335d23f98620ce1023cd6 |
| TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md | f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8 |
| phucs-ecosystem-foundation-v0.1.md | 318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8 |

### Blank reusable records (not evidence)

| Risk ID | Scope/version | Observed evidence | Control status | Residual rating | Owner decision / review trigger |
| --- | --- | --- | --- | --- | --- |
| TBD | TBD | None yet | OPEN | UNKNOWN | Not approved |

| Test parent / variant | Run and environment | Fixture/source/config hash | Expected result | Actual result / evidence | Status |
| --- | --- | --- | --- | --- | --- |
| TBD | TBD | TBD | Refer to approved scenario | None | NOT_RUN |

| Incident ID | Trigger/time | Affected boundary | Containment | Recovery and retest | Decision |
| --- | --- | --- | --- | --- | --- |
| TBD | Not observed | TBD | TBD | TBD | OPEN |

| Slice | FE / outcome | Estimate low/likely/high | Actual focused / blocked hours | Remaining work / risk | Evidence / decision |
| --- | --- | --- | --- | --- | --- |
| TBD | TBD | N/A | N/A | TBD | Not started |

| Debt ID | Boundary / risk | Observed or hypothetical | Safeguard | Resolution trigger | Status |
| --- | --- | --- | --- | --- | --- |
| TBD | TBD | Hypothetical | TBD | TBD | OPEN |

**End of TRIP-D11 v0.1.**
