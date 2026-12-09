# Phuc's Ecosystem | Foundation v0.1

Status: Proposed working baseline (not approved or implemented in a repository)  
Date: 2026-11-27  
Scope: Phase 0 - ecosystem decomposition and delivery setup

## 1. Charter

Build two distinct products, two applied/research AI workstreams and an analytics capability program, supported by reusable engineering standards. Convert verified work into a recruiter-facing portfolio. Each deliverable must create user value, prove a capability, or establish a reusable asset. A capability claim needs evidence; a product claim needs a working product or documented validation.

### Product and workstream register

| ID | Workstream | Type | Initial objective | Evidence status | Delivery state |
|---|---|---|---|---|---|
| OPS | OpsLens | B2B product | Detect and resolve operational performance and data-quality problems | CV lists QC and data experience; no product repo or deployment inspected | Discovery proposed |
| TRIP | TripMate | B2C product | Make a reusable guide into an editable, shareable trip | Living Guide direction established; no implementation inspected | Discovery queued |
| ANALYTICS | Business & Data Analytics | Capability program | Turn business questions into tested metrics, insights and actions | SQL/Python/Excel listed in CV; BI and operational depth need evidence | Embedded in OPS |
| VISION | Landmark Recognition | Applied AI | Recognize supported landmarks; abstain on unknowns; return place identifiers | Existing CV lists face recognition, not landmark accuracy | Research queued |
| LAB | AI Research Lab / Thesis V2 | Research | Reproduce and extend early student risk prediction and safe action ranking | Thesis reports experiments; artifacts have not been rerun here | Existing research baseline; extension queued |
| ENG | Shared Engineering Foundation | Enabling capability | Reuse standards first, services only where justified | Current repositories and infrastructure not verified | Standards proposed |
| PORT | Professional Portfolio | Presentation layer | Publish independently verifiable case studies | CV available; portfolio implementation not audited | Update when evidence exists |

Non-goals: build all tracks in parallel; create a universal BI platform initially; merge B2B and B2C user data; claim production or real-world intervention efficacy based on offline experiments; assume other projects are cancelled.

## 2. Evidence inventory

Sources: supplied CV and August 2026 graduation thesis; supplied ecosystem diagram; prior Living Guide direction. No source repository, running service, customer interview, pilot, or raw dataset was inspected for this baseline.

- CV: Python, SQL, Pandas, NumPy, Excel, PostgreSQL, SQL Server, SQLite, scikit-learn and PyTorch are listed. These are self-reported skills, not independently tested proficiency.
- CV: QC internship at ACACY, May-August 2026, involved record and image-submission validation, issue documentation, and secondary checks. No employer records are authorized for this project.
- CV: prior student-risk prediction, review search/sentiment and face attendance projects. Preserve them as portfolio evidence, not new product obligations.
- Thesis: UCI S2 AP 0.9101; OULAD 35% AP 0.8058; OULAD 100% AP 0.9204, the latter not an early-intervention result. Recommendation NDCG@3 0.88785 on a weak-label independent panel, with zero invalid actions under hard feasibility rules. No demonstrated intervention effect; XGBoost was competitive with Hybrid on OULAD. References: thesis Tables 4.3, 4.4, 4.5 and 4.7.
- Evidence gaps: business requirements, formal metric definitions, BI semantic model, operational ingestion, tested transformations, reproducible deployments, user validation, and production monitoring.

## 3. Proposed delivery policy

One active major implementation track at a time. Use OpsLens as the first career-aligned track, while maintaining TripMate as a separate product with a bounded discovery backlog. Promote Vision only when TripMate has a validated use case for it. Preserve the thesis baseline before starting new research. Review priority after each gate instead of committing fixed dates before capacity and requirements are known.

| Gate | Deliverable | Exit condition |
|---|---|---|
| G0 | Ecosystem foundation | Workstreams, scope, evidence, ownership and decisions recorded; priority and assumptions accepted |
| G1 | OpsLens discovery | Named persona, one workflow, business questions, source/grain, metric definitions and validation plan |
| G2 | OpsLens data slice | Reproducible synthetic fixture, ingestion, DQ checks, tested SQL, documented outputs |
| G3 | OpsLens decision slice | Dashboard answers questions; drill-down reconciles to detail; action status and report export demonstrated |
| G4 | OpsLens delivery | Clean-environment rerun, tests, deployment or local demo, limitations and case study |
| G5 | TripMate Living Guide MVP | Guide -> independent trip copy -> editable itinerary -> access-controlled sharing |
| G6 | Research integration | Landmark and thesis experiments evaluated separately before any production promotion |

## 4. First discovery brief: OPS-DISC-001

Status: Draft complete; domain choice is proposed, not user-approved. This brief is not evidence that target customers have been interviewed.

### Problem hypothesis

A small operations team receives recurring field submissions. Reviewers may find missing information, inconsistent records or unreadable evidence. Managers need to see what is waiting, what is failing review, where delays occur, and which issues require action. Fragmented spreadsheets or reports may make it difficult to reconcile the status of a submission. Validate this hypothesis before describing it as a real customer pain point.

### Personas and decisions

- Operations manager: which work needs attention today, and where are quality or turnaround deteriorating?
- QC reviewer: what is in my review queue and why was an item flagged?
- Analyst: can the reported KPI be traced to its source records and reproduced?

### First vertical slice (scope)

1. Load a deterministic synthetic batch; retain original rows and ingestion metadata.
2. Validate keys, required fields, timestamps and supported status values. Quarantine malformed rows; never silently discard them.
3. Build a clean submission fact and review-event history with explicit grain.
4. Compute transparent operational metrics and expose a row-level exception queue.
5. Show overview, drill-down and an action status for one workflow.
6. Export a reproducible report and document data limitations.

Not in the first slice: AI quality inspection, generalized connectors, forecasting, multi-tenant billing, complex RBAC, real employer records, fully automated workflows or separate microservices.

### Proposed data contract (for validation)

- `submission`: one row per submission, `submission_id` primary key; `submitted_at_utc`, `team_id`, `source_id`, `source_record_id`, required evidence metadata.
- `review_event`: one row per review event, `review_event_id` primary key; `submission_id` FK; `reviewed_at_utc`, `reviewer_id`, `decision` in PASS/FAIL/NEEDS_CORRECTION, `reason_code` where applicable.
- `ingestion_batch`: one row per source delivery; immutable `batch_id`, source and ingest timestamp; content fingerprint for replay/deduplication.
- `data_quality_issue`: one row per detected rule violation; source/batch reference, rule ID, observed value or safe diagnostic, detection time, resolution status.
- `operation_action`: one row per tracked action; linked submission or issue, owner role, status and timestamps. Workflow actions are distinct from data-quality issues.

Business time zone proposed: Asia/Ho_Chi_Minh; store UTC instants, convert for reporting. Use synthetic IDs and metadata only. No real employee photos or personally identifiable information are needed. Define historical as-of state by the latest eligible event, not the current row status. Corrections and repeated reviews require an explicit history policy.

### Metric contract draft

All ratios are NULL/N/A when their denominator is zero; dates use explicit report intervals [start, end). Test with duplicate, missing, late and repeated-review examples. Keep ingestion data-quality metrics separate from QC business decisions.

| Metric | Proposed definition | Decision |
|---|---|---|
| Submitted volume | Distinct valid submission IDs submitted in the reporting interval | Workload planning |
| Reviewed volume | Distinct valid submissions with at least one review event in the interval | Review throughput |
| First-pass rate | Among submissions whose first review is in the interval: count first decision PASS / count first-reviewed submissions | Initial submission quality |
| Rework rate | Among submissions whose first review is in the interval: count first decision FAIL or NEEDS_CORRECTION / count first-reviewed submissions | Prioritize recurring issues |
| Pending queue as of cutoff | Distinct valid submissions submitted before cutoff with no review event before cutoff, plus submissions requiring correction that remain unresolved under the state policy | Queue staffing |
| First-review turnaround | Median time from submission to first review, for submissions whose first review is in interval | Review responsiveness |
| Ingestion invalid-row rate | Count source rows failing any hard ingestion rule / count received source rows within the same ingestion-batch cohort | Source data quality |

Pending state, status transitions and correction semantics must be finalized with the workflow before implementing the query. First-pass and rework rates use identical cohorts and mutually exclusive first decisions. No arbitrary SLA or target is claimed; set these only after a baseline and stakeholder input.

### Validation gate

- One workflow diagram and one example of each decision path.
- Confirm which personas and business questions are genuinely important; use an authorized stakeholder or label the workflow a simulated case study.
- Define review corrections, repeated reviews, late data, team ownership and report cutoffs.
- Metric grain, cohort, numerator, denominator, null handling, and source mapping are explicit.
- Synthetic data is clearly labeled; no implied ACACY endorsement or internal data.
- Each KPI can be reconciled manually against a small fixture.

## 5. Initial TripMate scope

Core journey: discover a Living Guide -> create an independent trip from it -> edit ordered itinerary items -> share with intended collaborators/viewers. Changing a source guide must not silently overwrite an existing trip. Define access and ownership before sharing. Expense management, companion settlement, landmark recognition and broader community features are subsequent milestones. Validate guide creation, discovery and editing workflows before picking a permanent client stack. For later expense features store native amount, currency, FX provenance/time and settlement separately; do not equate wallet top-ups with spending.

## 6. Research contracts

VISION: choose a bounded landmark geography and authorized images; define landmark IDs, dataset provenance, duplicate-aware splits, Top-1/Top-5 and unknown-class behavior. Validate on held-out data before an inference API or TripMate integration. Do not claim open-world recognition from a closed-set benchmark.

LAB: freeze the existing thesis artifact manifest (data versions, splits, preprocessors, checkpoint/config, evaluation scripts); reproduce baseline; compare against classical models on the same cohort and cutoff. Preserve leakage prevention, recommendation eligibility rules, weak-label limitations and uncertainty routing. Improve calibration and expert evaluation before real educational deployment. Student data access and ethics are separate gates.

## 7. Engineering baseline proposal

Start with a modular architecture per product and isolated databases. Reuse conventions, not necessarily infrastructure. Candidate OpsLens stack: Python, PostgreSQL, SQL, Power BI, Docker Compose, Git and automated tests; add an API/framework only after a use case needs it. TripMate stack remains open until product requirements are defined. Research can keep its existing tools.

- Keep code, docs, data fixtures, migrations and tests versioned; no secrets in repositories.
- Maintain immutable raw inputs or equivalent traceability; transformations must be rerunnable and ingestion idempotent.
- Record source provenance, data classification, retention and access boundaries.
- Require a clean setup guide, test evidence, known limitations and an artifact manifest for each release.
- Do not create shared runtime services until at least two verified consumers need the same capability and boundaries are understood.

## 8. Master backlog

| ID | Priority | Task | Depends on | Acceptance evidence | Status |
|---|---|---|---|---|---|
| ECO-001 | P0 | Ecosystem workstream and evidence register | - | Section 1-2 | Drafted |
| ECO-002 | P0 | Delivery policy and decision log | ECO-001 | Sections 3, 9 | Drafted |
| OPS-001 | P0 | Define pilot workflow, persona, scope | ECO-002 | Discovery brief; stakeholder validation or simulated-case label | Drafted; validation pending |
| OPS-002 | P0 | Finalize business states and metrics | OPS-001 | State table, metric dictionary, manual example | Drafted; validation pending |
| OPS-003 | P0 | Initialize product repo and environment | OPS-002 | README, dependency lock, schema, setup passes | Not started |
| OPS-004 | P0 | Build deterministic synthetic dataset and ingestion | OPS-003 | Fixtures, replay test, quarantine test | Not started |
| OPS-005 | P0 | Implement transformation and analytics mart | OPS-004 | SQL models and reconciliation tests | Not started |
| OPS-006 | P0 | Build operational dashboard | OPS-005 | KPI overview and detail; totals reconcile | Not started |
| OPS-007 | P1 | Add exception/action workflow and report export | OPS-006 | End-to-end recorded demo | Not started |
| OPS-008 | P1 | Package deployment and case study | OPS-007 | Clean run, tests, architecture, evidence and limitations | Not started |
| TRIP-001 | P1 | Living Guide discovery and product contract | ECO-002 | Journey map, guide/trip ownership and sharing policy | Queued |
| TRIP-002 | P1 | Implement guide-to-trip MVP | TRIP-001, G4 or priority review | Independent trip copy, edit, share tests | Queued |
| VISION-001 | P2 | Data and experiment protocol | TRIP-001 | Dataset manifest, split policy, eval protocol | Queued |
| LAB-001 | P2 | Inventory and reproduce thesis artifacts | ECO-002 | Rerun logs, metrics, versioned baseline | Queued |
| ENG-001 | P1 | Apply reusable engineering conventions to OPS | OPS-003 | Repo checklist, tests, documented conventions | Queued |
| PORT-001 | P1 | Publish evidence-based case study | OPS-008 | Reproducible evidence and honest limitations | Queued |

## 9. Decision register

| Decision | Status | Rationale |
|---|---|---|
| Two primary products: OpsLens and TripMate | User-established | Ecosystem diagram and prior direction |
| Living Guide as TripMate core | Prior working direction | Bounded journey, later expansion |
| OpsLens first active delivery track | Proposed | Direct career alignment and reuse of analytics/QC background |
| QC/field submission workflow as first OpsLens domain | Proposed | Concrete simulation grounded in relevant experience; not customer validated |
| Synthetic data only for first OpsLens slice | Proposed safety/data boundary | No authorized company records provided |
| Standards before shared services | Proposed | Avoid premature coupling and infrastructure overhead |
| Preserve thesis V1 and separately evaluate V2 | Proposed | Reproducibility, honest research claims |
| No third product or other project cancellation implied | Scope boundary | No user instruction to change other projects |

## 10. Next execution

Complete OPS-001/002 by creating a workflow state machine and a small manually reconcilable dataset specification, then initialize OPS-003. Treat G0/G1 as provisional until scope is validated; do not claim completion of code, repository, interview or deployment. Dates are intentionally unassigned until availability and scope are known.
