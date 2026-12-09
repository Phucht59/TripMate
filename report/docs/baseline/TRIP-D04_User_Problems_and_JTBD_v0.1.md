# TripMate | User Problems & Jobs To Be Done

| Field | Value |
|---|---|
| Artifact ID | TRIP-D04 |
| Version | 0.1 |
| Date | 2026-11-29 |
| Workstream | TRIP / Phuc's Ecosystem |
| Phase | 0 - Product Discovery |
| Status | Pre-fieldwork problem specification and analysis protocol; empirical findings pending |
| Predecessors | TRIP-D01 Product Vision & Charter; TRIP-D02 Market & Competitor Research; TRIP-D03 Target Users & Personas (all v0.1) |
| Downstream | D05 Travel Journey Mapping; D06 Living Guide Product Model; D07-D12 |
| Decision | Investigate the reference-to-usable-plan job; do not approve a segment, feature priority or implementation on hypothetical evidence |

## Executive summary

TripMate's central customer job should be defined independently of its proposed solution: **create and maintain a usable travel plan that fits the traveler's actual circumstances.** Living Guide is one candidate mechanism for this job, particularly where a traveler starts from a reference itinerary and needs to adapt it. The core functional job is not copying a guide, opening an app, or using AI. A traveler who achieves the job with a map, a short note, a friend or no detailed itinerary is a legitimate contrary case.

D01's PH-01 through PH-04 describe potential manual assembly, adaptation, coordination and information-trust problems. D02 documented direct competitors with guide reuse, independent copies, sourced content and practical checks. It did not establish an underserved market or a superior TripMate experience. D03 specifies a study of active Vietnamese planners on short independent urban trips in Southeast Asia, across four experience/party cells; no participant evidence has been collected. [I01-I03] The strongest immediate research question is whether reference-to-plan adaptation creates meaningful residual work that a better bounded workflow can remove without sacrificing agency, plan correctness or privacy.

This specification defines a solution-neutral job map, a functional/emotional/social job catalog, 16 potential pain points, an outcome and measurement dictionary, testable hypotheses, an evidence capture and prioritization procedure, and explicit downstream contracts. Every user-specific claim in the catalog is HYP, not a finding. No prevalence, ranking, satisfaction score, interview quotation, adoption claim or empirical gate pass is asserted. The D03 fieldwork and D02 comparative benchmark remain necessary. D04 may be drafted now, but a decision to freeze MVP scope requires subsequent evidence and approval.

## 1. Evidence boundary and decision context

### 1.1 Source reconciliation

| Input | What is carried forward | What must not be inferred |
|---|---|---|
| I01 D01 §§3-8 | PH-01-PH-04; primary reference-to-plan job; guide/trip independence; private default; preliminary scope and success signals | The problems are common; Living Guide is unique; MVP or stack approved |
| I02 D02 §§3-9 | Documented competition; B01-B08 test IDs; Living Guide v0.2 proposal; trust and adaptation focus; comparative metrics | Actual competitor UX scores, verified implementation, market whitespace or willingness to switch |
| I03 D03 §§1-9 | Active-planner recruitment focus; SEG-A-F; H01-H12, RQ01-RQ10, Q01-Q17, evidence types, codes, severity, sample plan and segment gates | Validated personas, observed episodes, final segment or representative statistics |
| I04 Ecosystem Foundation §5 | Discover guide, create independent trip, edit ordered itinerary, share under access policy; later expenses and AI | Shared product data, architecture, operational priority change or completed implementation |

D04 adds operational definitions without silently replacing any upstream ID or file. CJ-01 extends the wording of the D01 primary job to be solution-neutral. The narrower reference-to-plan entry job below retains D01's wedge. This is a proposed clarification for D12 review, not an amendment already approved. D02's v0.2 Living Guide is a concept, not a contract. D03's provisional targeting and scoring method remains unchanged; D04 scores problems rather than segments.

### 1.2 Research scope and unit

The primary job executor is the primary planner or co-planner on the index trip. Use the D03 inclusion and exclusion criteria: adults based in Vietnam, independent leisure, urban Southeast Asian destination outside Vietnam, 3-7 calendar days, solo or group of 2-4, with recent completed trip or concrete upcoming planning actions. Prefer the most recent completed eligible trip in the last 12 months; upcoming within 90 days is eligible if actual preparatory actions exist. Prioritize single-city cases; multi-city is a contrast. Record the actual role, language, pace, constraints, accessibility, tools and whether the traveler needs a detailed itinerary. The context is a research boundary, not a validated market or permanent product limit.

The unit of evidence is a specific episode, nested in participant, index trip and session. The unit of synthesis is a defined job/problem within a context. The unit for frequency is a distinct applicable participant; link participants who describe the same trip to a common cluster. The unit for a benchmark is a participant × task × condition × fixture variant. Do not pool creator/viewer evidence with planner evidence. SEG-E (companion) and SEG-F (curator) are separate optional research streams.

### 1.3 Evidence classifications and promotion

Reuse D03's exact taxonomy: SEC = secondary context; SELF = specific participant report; ART = consented artifact; OBS = directly observed action; PLAN = intention/preference; HYP = researcher hypothesis; UNK = missing/inapplicable/uncertain with reason. A recorded ART can show what is in a planning document, not necessarily what happened in the city. An OBS in a test session is behavior in that test, not an observed vacation. PLAN is never counted as evidence of a past failure or actual adoption.

Use the following D04 synthesis labels, separate from evidence type and D03 severity:

| State | Rule |
|---|---|
| UNTESTED | No applicable primary evidence; all catalog entries begin here |
| EMERGING | One or two independent relevant cases, or thin/mixed evidence; follow up rather than promote |
| SUPPORTED-IN-SAMPLE | At least three independent supporting participants for a coherent context/job, more than one recruitment channel, at least one concrete behavior/artifact pattern, material consequence or repeated burden, and explicit contrary-case review. If linked to one shared trip, do not count those accounts as three independent cases |
| MIXED | Support and meaningful contradictory evidence coexist, or context/alternative explains variation |
| DISCONFIRMED-IN-SAMPLE | Credible applicable contrary cases undermine the stated hypothesis in the investigated context after review; record scope and alternative explanation. Never claim population-wide falsification |
| OUT-OF-SCOPE | Real or plausible job, but outside the approved discovery boundary; may require a separate track |

These labels are proposed qualitative review states. They are not statistical confidence levels. If evidence is thin, label uncertainty instead of calling a problem absent. Maintain explicit evidence polarity SUPPORTS / CONTRADICTS / MIXED / NEUTRAL / UNKNOWN per hypothesis. Do not conflate observing a problem with proving that a user would adopt the solution.

### 1.4 Method and interpretation

Use the circumstances and progress lens of JTBD (Christensen Institute [M01]) and adapt Strategyn's eight-stage functional job map [M02] to TripMate. These are complementary lenses, not a claim to implement a full proprietary ODI research program. GOV.UK's research guidance supports separating observed material, findings and actions [M03-M04]. D03's behavior-first interviews and episode coding are the collection method; D04 is the synthesis and decision layer. Secondary sources inform research design only. This version does not refresh market numbers, re-test products or collect primary observations.

## 2. Problem taxonomy

A problem is a condition that obstructs a desired outcome in a particular circumstance and has a consequence. A task is not automatically a problem. Using several tools can be efficient or enjoyable; a missing feature is not a pain without evidence of impaired progress. Separate trigger, action, symptom, consequence, current workaround and inferred cause. Causes require evidence and alternative explanations. Never assume digital literacy, anxiety, financial stress or social conflict from age, experience or group size.

| Taxonomy | Domain | Observable candidate failure | Parent hypothesis | D03 codes |
|---|---|---|---|---|
| PT-01 | Discovery and relevance | Cannot select a sufficiently useful reference; searches again | PH-01, PH-02 | SOURCE_DISCOVERY, GUIDE_RELEVANCE |
| PT-02 | Assembly and representation | Re-enters or loses information when converting ideas into a plan | PH-01 | TRANSFER_REWORK |
| PT-03 | Personal adaptation and constraints | Changes dates/pace/activities but creates rework or unwanted compromise | PH-02, PH-03 | ADAPT_CONSTRAINT, AGENCY_CONTROL |
| PT-04 | Fact verification and practical feasibility | Important hours, timing, cost context or source uncertainty is misunderstood | PH-04, PH-02 | VERIFY_FACT, LOCAL_CONTEXT |
| PT-05 | Coordination and controlled sharing | Recipients cannot identify or access the intended current plan | PH-03 | COORDINATE, AGENCY_CONTROL |
| PT-06 | Retrieval, monitoring and disruption | Cannot find next action or preserve the plan through a change | PH-03, PH-04 | ACCESS_RETRIEVAL, ADAPT_CONSTRAINT |
| PT-07 | Control, adoption and continuity | Existing tool friction, unwanted permissions, forced setup or loss of useful edits outweigh benefit | Cross-cutting PH-01-PH-04 | AGENCY_CONTROL, SWITCH_BARRIER, WORKFLOW_SUCCESS |
| PT-08 | Supply and content maintenance | Relevant, rights-cleared guidance is unavailable or difficult to maintain | H12 (D03); enables PH-02/04 tests | GUIDE_RELEVANCE, VERIFY_FACT, OUT_OF_SCOPE where appropriate |
| PT-X | Adjacent job (not initial core) | Expense-only, reservations, journal, social matching, landmark recognition or other work | Separate future discovery | OUT_OF_SCOPE |

Taxonomy rules: choose one primary PT code per episode for reporting (the dominant blocked outcome), allow secondary categories and multiple D03 codes; do not count the same participant twice within one problem. If an episode genuinely contains two distinct events with different outcomes, split the episode only with a documented reason and retain a shared parent reference. A successful alternative may be tagged WORKFLOW_SUCCESS and the applicable PT category without implying a pain. NEGATIVE_CASE indicates counterevidence, not a separate problem type. Add inductive categories only after reviewing actual evidence; preserve codebook version and re-code affected rows. No taxonomy completeness claim is made.

## 3. Jobs To Be Done framework

### 3.1 Core job and entry wedge

**CJ-01 — Create and maintain a usable travel plan that fits the traveler's actual circumstances.** The job can begin when a traveler decides to organize a trip and ends when the plan has served its purpose or is deliberately abandoned. A usable plan can be minimal (a few fixed commitments and a shortlist); it does not have to be a fully scheduled itinerary. Execution of a trip includes events outside the product's control. CJ-01 is an organizing hypothesis, not a claim everyone plans.

**EJ-01 — Adapt relevant travel guidance into a personal plan that is ready enough to use.** This is the D01 reference-led entry wedge (EJ means entry job, not emotional job). It occurs only when relevant reference content helps the person accomplish CJ-01. If references are irrelevant or their existing method is sufficient, the wedge may fail even if CJ-01 is important.

Situational statement (researcher-authored, not a quote): When I am organizing a short independent city trip and have useful guidance but different dates, priorities or constraints, I want to turn that guidance into a plan I can understand and change, so I can spend less unnecessary preparation effort and retain control of my experience.

A companion's job is to understand the current shared commitments with minimal unnecessary setup (CJ-02, conditional); a curator's job is to create and maintain reusable, rights-cleared guidance that serves intended travelers (CJ-03, supply-side). Neither is the consumer beachhead. Do not bundle their needs into CJ-01 scores. Booking, paying, immigration, emergency assistance, expense settlement and memory creation are related but independently scoped jobs.

### 3.2 Functional jobs (candidate)

The verbs describe traveler outcomes, not requested screens or implementation. All are HYP / UNTESTED.

| ID | Functional job | Applicable circumstances / completion condition | D01/D03 links |
|---|---|---|---|
| FJ-01 | Establish trip requirements | Know destination, time window, priorities, constraints and which are undecided; if flexible, record flexibility | PH-02; H05, H09 |
| FJ-02 | Locate relevant guidance | Identify a sufficiently useful reference or decide none is needed | PH-01/02; H05, H09, H12 |
| FJ-03 | Consolidate selected information | Retain chosen places and essential details in an actionable representation without unnecessary re-entry | PH-01; H01, H07 |
| FJ-04 | Fit activities to personal constraints | Adjust duration, dates, pace, areas, preferences and accessibility; preserve explicit fixed commitments | PH-02; H02, H09 |
| FJ-05 | Check practical information | Understand which facts are supported, approximate, stale or missing, and what requires independent confirmation | PH-04; H04, H08 |
| FJ-06 | Resolve known plan conflicts | Detect and address known overlaps and incompatible constraints or explicitly leave them unresolved | PH-02/04; H02, H04 |
| FJ-07 | Retain control over the plan | Know which parts belong to the traveler, what can be changed, and what would change on revision | PH-02/03; H02, H09 |
| FJ-08 | Communicate intended commitments | Provide the current relevant plan to intended recipients, if any, with acceptable access | PH-03; H03, H06 |
| FJ-09 | Retrieve actionable trip information | Locate next activity, time/place and required details when needed, including appropriate fallback | PH-03/04; H10 |
| FJ-10 | Adjust a plan after change | Update affected activities, retain unaffected choices, communicate the intended change and recheck affected facts | PH-02/03/04; H02-H04, H10 |
| FJ-11 | Finish or archive planning work | Keep only desired records, revoke access if needed, or discard plan; optional future reuse | PH-03; H07, H09 |
| FJ-12 | Select an appropriate planning approach | Choose among tools, human help or lightweight/no-plan alternatives without disproportionate setup or switching cost | PH-01/02; H11 |

FJ-01-FJ-07 are primary pre-trip investigation candidates, FJ-08 is conditional on sharing, FJ-09-FJ-10 test continuity during travel, FJ-11 is a lifecycle boundary rather than a public journal requirement, FJ-12 is a cross-cutting adoption job. None is assigned a measured priority here. A minimal blank/anchor-based plan is an appropriate comparator, not a failure of guide discovery.

### 3.3 Emotional jobs (candidate)

Do not assert emotions from behavior alone. Ask how an actual event affected the participant, what they wanted to feel and what evidence or control mattered. A statement of feeling is SELF; its inferred cause remains HYP. Preserve exceptions and neutral/no-emotion cases.

| ID | Desired emotional progress | Example circumstance to investigate | Evidence / counterexample |
|---|---|---|---|
| EM-01 | Feel appropriately prepared | Before departure or fixed event | Participant describes how a specific check increased confidence; or prefers improvisation and reports no concern |
| EM-02 | Feel free to make one's own choices | When adapting a recommendation | Actual unwanted constraint or valued flexibility; or accepts a fixed plan willingly |
| EM-03 | Avoid unnecessary cognitive burden | When combining or revising details | Specific effort perceived as burdensome; or enjoys research as part of travel |
| EM-04 | Feel able to recover from a change | Venue closure, changed arrival or network loss | Actual coping episode and stated experience; or change causes no concern |
| EM-05 | Trust the information without false reassurance | Fact uncertainty or source disagreement | Described trust decision and action; or a reliable incumbent already provides clarity |
| EM-06 | Feel comfortable sharing only intended information | Sending plan or changing permissions | Explicit privacy preference linked to an action; or no need to share |

Emotional success cannot be inferred from fewer clicks or more confident-sounding AI output. Elicit confidence in specific facts, compare with correctness, and record calibration failures. An uncertainty warning can be useful even if confidence decreases appropriately.

### 3.4 Social jobs (candidate)

| ID | Desired social progress | Applicability | Evidence / counterexample |
|---|---|---|---|
| SJ-01 | Build shared understanding of group commitments | SEG-B/D and relevant SEG-E | Concrete agreement or confusion; single traveler with no sharing is N/A |
| SJ-02 | Respect companions' different preferences | Small group decisions | Observed/reported trade-off and who made decision; no assumption of interpersonal conflict |
| SJ-03 | Be perceived as a dependable organizer when it matters | Planner voluntarily identifies this concern | Participant's own account and context; organizer may not care about reputation |
| SJ-04 | Communicate changes without avoidable repeated explanation | Shared itinerary change | Actual notification effort/recipient understanding; existing chat may be sufficient |
| SJ-05 | Share useful travel knowledge responsibly | Optional SEG-F or post-trip traveler research | Actual publishing behavior, attribution and permissions; no automatic sharing or marketplace implication |

EM and SJ may motivate adoption, but each is tied to an actual situation and evidence. A group request for a voting tool or live location is a possible solution preference, not proof of SJ-01 or a requirement. Never force a social job onto solo travelers.

### 3.5 Job executor and segment matrix (not priority scores)

P = plausible primary relevance; C = conditional; N = not in scope for that executor. This is research coverage, not observed frequency, demand or importance. SEG-E/F remain separate roles.

| Job cluster | SEG-A | SEG-B | SEG-C | SEG-D | SEG-E | SEG-F |
|---|---|---|---|---|---|---|
| Requirements, guidance and assembly (FJ-01-03) | P | P | P | P | C | C (content supply only) |
| Adaptation and control (FJ-04,07,10) | P | P | P | P | C | N |
| Fact checks/conflicts (FJ-05,06) | P | P | P | P | C | C (source maintenance) |
| Share and coordinate (FJ-08, SJ-01-04) | C | P | C | P | P (receive) | N |
| Retrieve and finish (FJ-09,11) | P | P | P | P | P (retrieve) | N |
| Choose approach (FJ-12) | P | P | P | P | C | C (publishing alternatives) |
| Responsible publication (CJ-03, SJ-05) | C (future) | C (future) | C (future) | C (future) | N | P |

D03 distinguishes experience 0-1 prior independent outbound trips vs 2+, solo vs 2-4. Do not assume A/B need more guidance or C/D have more severe rework; H05-H07 test those relationships. Compare within similar trip complexity, planning style, starting point and role. Group-share applicability requires an actual intended recipient, not simply group membership.

## 4. Functional job map (pre-fieldwork)

Adapt the eight steps of the universal job map [M02] to CJ-01. This represents a candidate logical process, not a measured chronological user journey, interface design, or mandatory linear flow. D05 will separately map actual before/during/after actions and channels, including branches and failure paths.

| Step ID | Universal stage | Traveler objective | Input / completion signal | Candidate jobs | Candidate failure / D03 probes |
|---|---|---|---|---|---|
| JM-01 | Define | Determine trip goals and limits | Known/undecided dates, duration, party, anchors, flexible choices; can explain priorities | FJ-01,12 | Unclear constraints or unnecessary detail; Q01-Q03 |
| JM-02 | Locate | Find relevant travel inputs | Select useful references/places or decide to start blank; understand relevance | FJ-02,12 | Search dead ends, irrelevant references; Q04-Q06 |
| JM-03 | Prepare | Organize activities into a personal plan | Ordered activities, flexible slots and anchors, editable representation | FJ-03,04,07 | Re-entry, lost detail, generic plan; Q04-Q08 |
| JM-04 | Confirm | Assess readiness of the intended plan | Identify known conflicts and unknown facts; decide which require recheck; confirm intended sharing | FJ-05,06,08 | Misunderstood source status, overlap, wrong audience; Q09-Q10,Q13 |
| JM-05 | Execute | Use the plan to guide the next activity | Access needed action/place/commitment; complete task or make explicit alternative choice | FJ-09 | Lost or inaccessible plan; Q11,Q14 |
| JM-06 | Monitor | Recognize changes affecting the plan | Know which facts/activities changed and what remains valid, without assuming live updates exist | FJ-05,09,10 | Stale information or inconsistent shared view; Q11-Q13 |
| JM-07 | Modify | Adjust affected commitments | Resolve or acknowledge conflicts; retain unaffected decisions; make changes available to authorized recipients | FJ-04,06,07,08,10 | Cascading rework or divergence; Q08,Q12 |
| JM-08 | Conclude | Close the planning loop | Retain, archive, discard or revoke access deliberately; optional reuse only with consent | FJ-11,12 | Unwanted persistence, public disclosure or redundant setup; Q15-Q17 |

Typical branches to test, not observed: JM-02 may return to JM-01 when no useful guide exists; a spontaneous traveler may use anchors only and skip detailed preparation; JM-04 can return to JM-03 if a known conflict remains; JM-06/JM-07 repeat and may return to JM-04; an actual change may require independent checks or external navigation. A user can stop after JM-04 for a planning-only job, or delegate. Post-trip sharing is not required to finish CJ-01. A guide can be consulted without ever creating a trip.

## 5. Pain point register (all hypotheses)

Register grain: one distinct candidate failure mechanism linked to a job step, not a participant count. Status for all rows = HYP / UNTESTED; primary evidence IDs = none; observed frequency/severity = N/A. The labels 'core investigation', 'conditional' and 'later' denote research scope, not feature implementation priority. All rows may be retired, revised, merged or split after fieldwork.

| Pain ID | Taxonomy / job map | Potential failure and consequence | Existing alternative or contrary case | Evidence route | Research scope |
|---|---|---|---|---|---|
| PP-01 | PT-01 / JM-02 | Reference does not fit duration, area, pace or constraints; search restarts or key activities discarded | Relevant guide found quickly, or no guide needed | H09/H12; Q05-Q06; B01 | Core |
| PP-02 | PT-01 / JM-02 | Saved inspiration cannot be located or judged when planning begins; repeated search | Maps lists, browser bookmarks or one trusted source suffice | H01/H09; Q04-Q06 | Core |
| PP-03 | PT-02 / JM-03 | Manual copying/re-entry between sources causes meaningful effort or omissions | Manual method fast/enjoyed; incumbent reuse works | H01/H07; Q04-Q07; B02 | Core |
| PP-04 | PT-02 / JM-03 | Useful place context or source reference lost during consolidation; later rechecking | Linked note or existing planner retains necessary information | H01/H04; Q04,Q13; B02/B04 | Core |
| PP-05 | PT-03 / JM-03,07 | Date/pace mismatch requires rebuilding parts of an itinerary | Template adjusts easily; flexible anchor plan avoids issue | H02/H09; Q06,Q08-Q09; B03 | Core |
| PP-06 | PT-03 / JM-07 | Changing one activity inadvertently disrupts a fixed commitment or unrelated edits | Current method preserves anchors; user expects cascading change | H02/H03; Q08,Q12; B03 | Core |
| PP-07 | PT-04 / JM-04 | Known overlap or incompatible opening window discovered too late; extra correction or missed activity | User checks selectively or existing planner catches it | H02/H04; Q09,Q13; B04 | Core |
| PP-08 | PT-04 / JM-04,06 | Cannot distinguish supported fact, estimate, stale information or missing value; unnecessary rechecking or action on wrong assumption | Trusted sources and normal verification sufficient | H04/H08; Q09,Q13-Q14; B04 | Core |
| PP-09 | PT-04 / JM-04 | Destination-specific language, transport, date/time or cost context not understandable; extra effort or poor choice | Generic/English tools adequate; issue not material | H08; Q09,Q13-Q14; B04 | Core (conditional context) |
| PP-10 | PT-05 / JM-04,07 | Shared screenshot or file version no longer reflects intended current plan; repeated communication | Shared doc/chat/incumbent reliably conveys current plan | H03/H06; Q10-Q12; B05 | Conditional on sharing |
| PP-11 | PT-05 / JM-04,08 | Person cannot access intended details, or sharing exposes unintended information; trust or coordination affected | Current permissions/screenshot meet legitimate needs | H03/H06; Q10-Q12; B05 | Conditional on sharing; critical integrity guardrail |
| PP-12 | PT-06 / JM-05 | Cannot retrieve needed plan information in relevant device/network situation; delay or alternative sought | Internet, screenshots or offline planner consistently adequate | H10; Q11,Q14; B07 | Conditional on observed retrieval need |
| PP-13 | PT-06 / JM-06,07 | Unexpected change requires duplicating work, missing commitment, or uncertain update | Verbal change, map or current planner solves it | H02/H03/H10; Q08,Q11-Q12; B07 | Core adaptation / conditional during travel |
| PP-14 | PT-07 / JM-01,03 | Switching/setup costs or rigid flow exceed benefit; abandonment or workaround | Current tool good enough; blank/flexible planning preferred | H09/H11; Q07,Q15-Q16; B08 | Core falsification |
| PP-15 | PT-07 / JM-07,08 | Unwanted overwrites, lost personal edits or retention/permission uncertainty after reuse | Independent copy or existing privacy controls already sufficient | H02/H09/H11; Q06,Q08,Q12,Q16; B05/B06 | Integrity guardrail; behavioral need unverified |
| PP-16 | PT-08 / JM-02 (supply dependency) | Relevant guide is absent, costly to maintain or lacks rights/credible sources; cannot support consistent reuse | Small original guide corpus is viable; alternative sources meet job | H12; Q05-Q06; optional curator protocol; D08 | Supply feasibility, separate from consumer ranking |

Related but deferred registers: expense settlement, booking management, emergency/safety advice, visas/immigration, public creator marketplace, journal, AI/landmark recognition and companion matching. Record actual evidence with PT-X / OUT_OF_SCOPE; do not turn it into a P0 backlog item. An accessibility or privacy issue is not dismissed as an extension request: accessibility is a design and research constraint, critical privacy and safety remain gating requirements. Route unknown data to D08, not to fabricated values.

### 5.1 Pain root-cause inquiry

For each episode, distinguish actual antecedent from suspected mechanism. For PP-03, possible causes include fragmented source formats, copying restrictions, a preferred manual routine, or irrelevant content. For PP-05, alternatives include mismatched dates/pace, unavailable place facts, changing preferences, or overambitious planning. For PP-10, distinguish the source of divergence from the group's communication norms, app permission model or asynchronous availability. For PP-08, distinguish source age from fact volatility and participant comprehension. Record at least one plausible alternate explanation where it matters; use negative cases and follow-up rather than asserting causality. If source provenance itself is not the issue, do not force a provenance feature.

## 6. Desired outcome and measurement dictionary

These are proposed operational outcomes, not survey findings. Outcomes should be observable or measurable in a specified context. Primary interviews collect actual episodes and qualitative consequences; matched prototype/competitor tasks collect comparable elapsed time, errors and correctness. Some measures are diagnostic only and must not be used as product KPIs until D10 approval. Tests should permit unresolved facts rather than treating unsupported values as known.

| ID | Job / problem | Desired outcome | Measurement design (unit / denominator) | Evidence phase |
|---|---|---|---|---|
| O-01 | FJ-01 / PP-05 | Clarify the required constraints with little unnecessary setup | Required brief constraints correctly represented / applicable fixture constraints; setup elapsed seconds and abandonment separately | D10 matched task |
| O-02 | FJ-02 / PP-01,02 | Find an eligible reference faster when one is useful | Time to first eligible guide in fixed matched corpus; no-result counted separately; relevance by predefined rubric plus participant judgment | B01/D10 |
| O-03 | FJ-03 / PP-03 | Reduce unnecessary transfer and re-entry | Manual re-entry actions per attempted matched create/edit task; total task time, failures separately | D03 actual episodes; B02/D10 |
| O-04 | FJ-03 / PP-04 | Retain needed context/source | Applicable required fields retained / required authorized fields in fixture; omissions and unwanted copies separate | B02/D06/D10 |
| O-05 | FJ-04 / PP-05 | Adapt dates and pace with fewer corrections | Specified edits completed without help / edits required; manual correction count; elapsed time | B03/D10 |
| O-06 | FJ-04,07 / PP-06,15 | Preserve fixed commitments and unaffected choices | Number of unintended mutations per task; required anchors preserved / required anchors | B03/B06/D06 |
| O-07 | FJ-05 / PP-08 | Recognize status and next verification action | Correct fact-status classifications / applicable answered fixture questions; separately report skipped/unanswered out of eligible questions and per-status errors | B04/D10 |
| O-08 | FJ-06 / PP-07 | Identify and address known conflicts | Known fixture conflicts identified / applicable known conflicts; false warnings / known non-conflict cases; unknowns reported separately; unresolved conflicts not marked clear | B04/D10 |
| O-09 | FJ-05 / PP-09 | Understand relevant local context | Required local facts interpreted correctly / applicable fixture questions; language/access difficulty and consequence codes | D03/D08/D10 |
| O-10 | FJ-08 / PP-10 | Communicate the intended current plan | Recipients correctly identify requested current commitment / applicable recipient tasks; stale view incidents and correction effort | D03/D05/B05 |
| O-11 | FJ-08 / PP-11,15 | Restrict access and mutation to authorized actors | Passing critical allow/deny/revoke/copy-isolation cases / applicable critical cases; any failure blocks pilot | D06/D10 |
| O-12 | FJ-09 / PP-12 | Retrieve actionable details with acceptable fallback | Unassisted correct retrieval / applicable retrieval attempts; time and failures by controlled network condition | B07/D08/D10 |
| O-13 | FJ-10 / PP-13 | Recover from change without avoidable rework | Time to correct agreed scenario and number of unintended changes; revalidation of affected facts; known unmet constraints separately | B03/B07/D10 |
| O-14 | FJ-12 / PP-14 | Choose a workflow with net useful benefit | Paired task success, elapsed seconds, corrections and actual task choice after equivalent conditions; onboarding/import costs included consistently | B08/D10 |
| O-15 | EM-01/02/05, SJ-01/04 | Retain agency and appropriately calibrated understanding | Participant explanation of what remains unknown, who can edit and what will change; rubric scored on correct understanding, self-reported experience separate | D03/D10 |
| O-16 | CJ-03 / PP-16 | Maintain enough relevant usable guidance lawfully | Eligible reviewed guides / defined pilot coverage needs; curator effort per review and update, source-rights coverage, known gaps; no invented throughput | D08/D09 separate |

### 6.1 Measurement rules

- Define matched start and end states, task brief, permitted resources, device/region/account tier and content version before testing. Record assisted completion, failure, abandonment and missing results, not only successes. Measure timing from equivalent task start until completion or stop; predefine time cap if used and report censored/failed trials separately. Do not sum overlapping retrospective time estimates.
- Record one result per participant × task × condition × variant. Preserve raw elapsed time, step count and errors, assistance flag, rubric version, test date and task/fixture identifiers. Use matched successful pairs for time comparisons; report the paired n and all failure counts by condition. Do not compare an incomplete task's time to completed plans as if equivalent. Use participant-level outcomes for overall task success so multiple subtasks do not inflate n.
- For question-based proportions report correct / eligible questions as primary if nonresponse is a failure; report answered-only sensitivity separately, explicitly label when nonresponse is legitimately non-applicable. For O-07, retain all eligible questions, unanswered count, and answered-only diagnostic; D10 locks the primary denominator. Unknown means no warranted factual conclusion; it is not a zero duration/cost, false conflict or verified fact. Missing responses are not zero unless a predeclared task rubric classifies an applicable skipped item as unsuccessful; distinguish missing from wrong in raw data.
- Critical constraints are fixture-defined before testing: e.g., user-designated fixed event, copy isolation, authorized access and known conflict handling. A plan with unknown routing/hours cannot be called feasible in the real world. Hard conflict present is not the same as an unknown. Warnings may be acknowledged without resolving every unknown; do not misrepresent that as verification.
- Planning effort should measure unnecessary work, not eliminate enjoyable exploration. A fast but unusable plan is not a success. Preference and stated intent (PLAN) are separate from task behavior and repeated product use. Do not infer retention from a single session.
- D02 proposes 80% core task success, 25% lower matched median time against chosen comparator, 80% source comprehension, and 100% applicable critical integrity tests. Carry these forward as D10 candidates, not D04 evidence or newly approved targets. D10 must specify exact metric definitions, matched baseline(s), comparability, stop rules, sample size and acceptance. No causal or market-wide significance claim from a small formative sample.

## 7. Current alternatives and forces of progress

A traveler may combine multiple alternatives; identify what each accomplishes, why it works, what remains unresolved and what is valued. The D02 documented product comparison is not a measured quality ranking. [I02 §§3-4,6] Treat each alternative as a possible satisfactory solution until demonstrated otherwise.

| Alternative class | Job it may accomplish | Research question / comparator |
|---|---|---|
| Blank note, spreadsheet or document | Manual assembly, control, sharing | Is customization faster than guide reuse? Is manual research valued? |
| Maps place lists and external navigation | Place discovery, retrieval, routes | Is an ordered day plan needed beyond saved places? |
| Blog, creator itinerary, friend advice | Relevant starting material | Does it already fit, or is meaningful adaptation needed? |
| AI chat or generic planner | Generate suggestions or summarize research | What is checked, edited or discarded? Is accuracy/agency acceptable? |
| Mindtrip, Stippl, TripSet, Wanderlust, JRNEY, Tripical (version caveat) | Reference reuse and editing | Test B01-B03 against appropriate available app, not only static blog |
| Wanderlog, mapv.io | Practical planning, timing, independent-copy features where documented | B03-B04/B06, compare actual tasks; no assumed superiority |
| TripUp, shared docs and messaging | Group planning, coordination | B05/B08; group expense-only demand excluded from core |
| TripIt / screenshots / offline planner | Retrieve logistics or plan | B07 if material; not a requirement to replace booking tools |
| Delegated planning / flexible anchors / no detailed itinerary | Avoid unnecessary planning | Could be best fit; record no-plan success and refusal to switch |

Use the forces-of-progress lens as an interview aid [M01], not a survey result. Investigate four competing explanations for adoption: push (specific existing problem); pull (specific attractive progress); anxiety (risk of new tool, uncertainty, privacy or loss of control); habit (value in established routines, saved data, familiar people/tools). Ask about the last real change or abandoned tool (Q15-Q16), timing, alternative choices, actual setup cost and what the participant retained. Capture both change and non-change cases. A push without a credible pull does not justify building; a pull based only on novelty is PLAN; anxiety and habit are hypotheses until described or observed. Switching may not mean full replacement: using a guide and continuing external navigation may be a rational choice. Do not interpret tool count as fragmentation pain or willingness to pay.

## 8. Falsifiable hypothesis register

### 8.1 Inherited hypothesis traceability

Keep the H01-H12 definitions and interview questions from D03 unchanged. The following crosswalk identifies problem and test destinations, not new evidence. All remain UNTESTED at the primary-research level; D02 secondary context may challenge novelty but cannot validate demand.

| D03 ID | D04 target / problem IDs | Evidence route | Key disconfirmation |
|---|---|---|---|
| H01 (PH-01) | PP-02-04; FJ-03 | Q04-Q07; B02/B08 | Transfer negligible or enjoyable, existing workflow good enough |
| H02 (PH-02) | PP-05-07,13,15; FJ-04,06,07,10 | Q06-Q09; B02-B03/B06 | Existing adaptation easy; no relevant guide needed |
| H03 (PH-03) | PP-06,10,11,13; FJ-08,10 | Q10-Q12; B05/B07 | Shared view current and sufficient; changes not an itinerary issue |
| H04 (PH-04) | PP-04,07,08; FJ-05,06 | Q09,Q13; B04 | Trusted source sufficient; no meaningful rechecking burden |
| H05 | PP-01,05,08; segment context | Q01-Q09; compare A/B vs C/D with overlays | Experience effect reversed, absent or explained by other conditions |
| H06 | PP-10,11; CJ-02/FJ-08 | Q10-Q12; separate SEG-E | Chat or shared doc sufficient; only settlement matters |
| H07 | PP-03,05,14; FJ-03,12 | Q04-Q08,Q15; B08 | Repeat planning valued; satisfactory tools; no reuse need |
| H08 | PP-08,09; FJ-05 | Q09,Q13-Q14; B04/D08 | Generic guidance adequate, no material local issue |
| H09 | PP-01,05,14,15; EJ-01 | Q05-Q08,Q15; B01-B03 | Blank or spontaneous approach preferable; guide limits control |
| H10 | PP-12,13; FJ-09,10 | Q11-Q14; B07 | Existing retrieval/network workflow works; no material fallback need |
| H11 | PP-14 plus actual unmet problem; FJ-12 | Q07,Q15-Q16; B08 | Incumbent equally good or switching cost dominates |
| H12 | PP-01,16; CJ-03 | Q05-Q06; optional C01-C06; D08/D09 | Useful reference absent, rights/maintenance burden infeasible |

### 8.2 D04-specific decision tests

IDs T01-T09 are D04 test hypotheses, not replacements for H01-H12 or D02 B01-B08. Predeclare evaluation criteria before fieldwork or prototype testing and record any change. Qualitative support requires applicable actual episodes and independent-case review (§1.3); a failing case is retained even if others support the pattern. For comparative tests below, use D02's controlled prototype protocol and D10-approved metrics. No thresholds have been approved or achieved.

| Test ID / claim to challenge | Observation that would support | Evidence that would undermine or redirect | Decision consequence |
|---|---|---|---|
| T01 Reference-led wedge is a material job (H01,H02,H09) | Repeated recent reference-to-plan episodes with meaningful remaining effort, relevant across applicable planners | No usable reference needed, references used only for inspiration, or existing reuse effortless; after adequate coverage, no material residual problem | Keep, narrow to specific context, or reconsider EJ-01 |
| T02 Residual transfer/rework can be reduced (H01,H07,H11) | Specific avoidable re-entry; matched comparator shows reduced time/corrections while success and quality preserved | Copy adds setup, removes needed detail, or best alternative equal/better | Try simpler entry or abandon copy-first claim |
| T03 Compact adaptation preserves agency (H02,H09) | Dates/pace/anchor changes are real tasks; matched quick-copy vs guided setup shows better correction/anchor outcomes without worse effort | Long setup or forced constraints impair users; direct edits sufficient | Choose only supported adaptation depth |
| T04 Evidence-aware planning improves decisions (H04,H08) | Actual source/unknown issues; participants correctly identify status and next action on comparable fixture | Users already check effectively, indicators misunderstood, freshness/cost impractical | Revise provenance UX/data scope, retain honest unknown state |
| T05 Controlled sharing solves a coordination job (H03,H06) | Specific version/access failures and usable owner/viewer workflow; critical integrity tests pass | Sharing already satisfactory, second editor/expense need dominates, privacy controls fail | Retain minimal share integrity; defer or narrow collaboration |
| T06 Retrieval/fallback has material value (H10) | Actual retrieval disruption and correct matched fallback with acceptable cost | Existing screenshots or connectivity sufficient; offline complexity disproportionate | Consider lightweight fallback or defer offline beyond minimal reliable retrieval |
| T07 Local practical content matters beyond language (H08,H12) | Concrete local constraint affects decision, relevant original guides feasible and supported | Generic content adequate or content unavailable/rights blocked | Change content wedge/destination or reconsider supply |
| T08 Existing alternatives leave a switch-worthy improvement (H11) | Concrete incumbent gap plus controlled comparison advantage and acceptable setup/behavioral choice | Satisfied incumbent cases, failed or worse comparative results, switching cost overwhelms benefit | Do not claim differentiation; iterate or reconsider |
| T09 User edits and intended access survive copy/change (H02,H03,H09) | Controlled independent-trip, version, permission and revocation tests all pass | Any unauthorized disclosure/mutation or silent source overwrite | Block pilot; correct integrity; not a negotiable score |

T01/T07 interview evidence can support a job pattern but cannot prove TripMate performance. T02-T06/T08 require appropriate behavioral testing to validate solution benefit, not concept preference. T09 is an engineering correctness gate independent of participant demand. A meaningful problem may have no feasible TripMate solution; an integrity requirement may remain necessary even if rare in interviews. For a material UNKNOWN in any decision test, define the exact next observation and do not promote it as supported. D03's segment gates remain separate.

## 9. Evidence collection and synthesis operating procedure

### 9.1 Reuse D03 fieldwork, do not duplicate it

Keep the 50-minute D03 interview protocol and 12-person target (6+6, up to 3 targeted extras), with at least 8 recent completed cases in the core target and the four SEG-A-D cells. The sample is purposive, not representative. D03's R0-R1 approval/pilot, consent, recruitment, privacy and retention conditions remain prerequisites. No new interviews are claimed in D04. Optional SEG-E and SEG-F sessions are separate. Use neutral Q01-Q17 before any concept prompt; use D03 optional creator and companion questions only where relevant. Record actual successful alternatives as deliberately as failures.

During or immediately after the session, capture episode-level evidence using D03's existing IDs, preserve SELF/ART/OBS/PLAN separation, and label any inferred job or cause HYP. Use the following follow-up probes if an applicable episode appears, not as an additional mandatory interview script:

| Probe | Trigger | Neutral follow-up | Capture |
|---|---|---|---|
| JP-01 | A reference was used or rejected | Which parts did you keep? What did you change? What did you do instead? | Starting point, usable detail, relevance, alternative, actual outcome |
| JP-02 | Transfer or correction occurred | What did you do next? Was that work necessary or something you would rather avoid? | Actions, burden, consequence, time basis, successful alternative |
| JP-03 | A fact or constraint mattered | What did you know at that moment? What did you check, and what remained uncertain? | Fact type, source, status understood, decision, consequence |
| JP-04 | Plan was changed | What had to remain unchanged? What else changed? How did you notice? | Anchors, edits, consequences, unintended effects |
| JP-05 | Plan was shared or retrieved | Who needed which information? How did they know it was current? What worked? | Recipient role, access, alternative, permission expectation |
| JP-06 | Tool was selected or rejected | What were you using before? What made you keep it or change? What did the change cost? | Actual behavior, switching trigger, habit and effort |
| JP-07 | Emotional/social detail volunteered | What did that mean to you at the time? What would have been different if it worked? | Participant-stated desired progress; no inferred emotion as fact |
| JP-08 | No meaningful difficulty | How did you make that work? Is there anything you would deliberately keep the same? | Positive workflow, context and contrary evidence |

Do not introduce the names of pain IDs to participants or presuppose a failed experience. No need to collect travel dates precisely, raw bookings, passport numbers, private locations, contact lists or third-party messages. If an artifact cannot be shared, accept a redacted description or skip; do not penalize refusal. D03 consent/retention applies; store only de-identified derivatives with authorized references in project artifacts.

### 9.2 Extend the D03 logical research model

Do not create a parallel participant database. Use D03 records as source of truth and add these logical derived records after approved collection. IDs in the definitions below are field names, not populated records.

| Record | Grain / key | Required fields and linkage |
|---|---|---|
| Job catalog | job_id + catalog_version | statement, type, applicable context, exclusions, linked hypothesis IDs, version, state |
| Pain catalog | pain_id + catalog_version | PT domain, JM step, description, applicability, linked jobs, alternatives, state |
| Episode-job link | episode_id + job_id + catalog_version | source evidence_ids, context, rationale, inference flag, applicability |
| Episode-pain assessment | episode_id + pain_id + catalog_version | evidence_ids, applicability, severity (0-3/U), polarity, primary taxonomy, cause hypothesis, actual consequence, current alternative, coder/review status |
| Coverage | participant_id + pain_id + research_round | applicable / inapplicable / uncertain; assessed / not asked / declined / incomplete; reason; completed/planned basis; trip_cluster_id |
| Finding | finding_id + revision (D03 extension) | job/pain IDs, defined cohort, support/contrary/mixed/neutral/unknown IDs, episode IDs, evidence types, severity distribution, limits, alternate explanations, state, reviewer |
| Test result | participant_id + task_id + condition_id + variant_id | benchmark version, fixture version, task success, assistance, failure reason, elapsed time, anchor/constraint results, fact comprehension, preference recorded separately; no production credentials |
| Problem decision | decision_id + revision | scope, gate outcomes, criterion ratings/unknowns and rationale, source finding IDs, counterexamples, review outcome, next evidence, date, reviewer role |

The D03 code assignment retains episode × code grain; D04 assessment is episode × pain and should not overwrite original codes. Keep one canonical participant ID for the same person across rounds, explicitly link shared trips, and retain separate index-trip IDs. Episode IDs must exist in D03; no orphan derived records. Store one assessment per episode/pain/version, not one per quote. Attach multiple evidence IDs to that assessment. Never include directly identifying data or raw consent in the downstream artifact. Keep original and translated statements distinct when authorized. If a withdrawal or correction invalidates evidence, update dependent findings and decision status rather than leaving unsupported ratings.

### 9.3 Blank templates (operational, not synthetic interview results)

**Episode interpretation worksheet** (complete only after evidence is available):

```text
participant_id:
trip_id / trip_cluster_id:
session_id / episode_id:
trip_status and time_basis:
job_id(s) / primary_taxonomy / pain_id(s):
trigger and circumstance:
actual actions and alternative used:
actual outcome and consequence:
reported effort (range / units / basis):
severity (0-3 or U):
applicability and coverage reason:
evidence_ids and type(s):
polarity per hypothesis:
observed fact vs researcher interpretation:
plausible alternate explanation / contrary case:
consent limitations / coder / review state:
```

**Finding review card**:

```text
finding_id / revision / date:
job_id / pain_id / hypothesis_id:
claim (bounded to the actual sample and circumstances):
applicable cohort and exclusions:
unique support / contrary / mixed / neutral / unknown counts:
linked trip clusters and channels:
severity distribution among assessed applicable participants:
strongest evidence IDs and source types:
contrary evidence and alternative explanations:
confidence state and limitations:
implication for D05/D06/D07/D08/D10:
next discriminating observation or test:
reviewer role and decision status:
```

**Benchmark record**:

```text
benchmark_id / protocol_version / fixture_version:
participant_id / task_id / condition_id / variant_id:
start state / allowed sources / assistance rules / order:
eligibility / result / elapsed seconds / failure or abandonment:
required constraints / known conflicts / unknown facts:
required edits and anchors / unintended mutations:
fact-status responses (including missing and incorrect):
permission test result (test account only):
subjective usefulness and actual task choice (separate fields):
limitations / evidence reference / reviewer:
```

### 9.4 Frequency, severity and evidence aggregation

Use D03's severity rubric unchanged: 0 = satisfactory/no meaningful difficulty; 1 = minor inconvenience; 2 = meaningful repeated effort, delay, compromise or coordination cost; 3 = substantial actual disruption, abandonment, missed intended activity, material cost or serious coordination/trust consequence; U = unknown, prospective or insufficient evidence. Do not derive severity from frustration adjectives alone. Capture observed vs self-reported basis. A future planned failure cannot have actual travel severity; actual preparatory episodes may be assessed. If an event was described twice, link rather than count twice.

For each pain × cohort × observation window, first assign participant applicability. Define eligible participants as those for whom the job actually applied in the index trip or relevant preparation. Separate inapplicable, unknown applicability and eligible-but-unassessed. Then classify each assessed eligible participant once: SUPPORT-ONLY (at least one concrete relevant painful incident, no meaningful contrary example in the specified context); CONTRARY-ONLY (specific adequate/contradictory alternative and no supporting incident); MIXED (both); NEUTRAL (assessed but no directional conclusion); UNKNOWN (insufficient, not asked or declined). MIXED is not a duplicate participant. Record a positive job outcome as a contrary case only if it actually contradicts the stated problem in its relevant context, not because another unrelated task succeeded.

Report raw counts and denominators; do not present a percentage for small cells as population prevalence. Let N_app be the number with known applicability = yes, N_assessed the number with an interpretable actual episode or adequately assessed absence of difficulty (excluding UNKNOWN), and N_support = SUPPORT-ONLY + MIXED. Descriptive encountered-pain share among assessed = N_support / N_assessed when the denominator is positive; report N_app - N_assessed, unknown applicability, actual/planned status and distinct trip-cluster count alongside it. Do not impute missing as zero or as contradictory. For severity distribution use the maximum justified severity across applicable episodes for each participant/problem and report all episode severities separately. Max is a documented summary choice; review context and severe outliers, not average an ordinal score as if interval data. If all severity assessments are U, participant severity remains U. For recurring burden, distinguish multiple episodes within one trip from across-trip repetition; the latter requires actual prior examples or explicit self-report.

Blank coverage table (pre-fieldwork; none of these cells contains an observation):

| Problem | Applicable n | Assessed n | Support-only | Contrary-only | Mixed | Neutral | Unknown assessed status | Severity 0/1/2/3/U | Evidence IDs |
|---|---|---|---|---|---|---|---|---|---|
| PP-01 through PP-16 (one row each after collection) | N/A | N/A | N/A | N/A | N/A | N/A | N/A | N/A | None |

Data quality checklist: participant categories reconcile to N_app; N_support ≤ N_assessed ≤ N_app; no duplication across repeated sessions; severity requires appropriate evidence and actual consequence; future intention excluded from observed past incidents; group-sharing denominator excludes genuinely inapplicable solo cases; missing vs inapplicable tracked separately; no private identifiers exported; verify one version of coding per aggregation; retain evidence links and all contrary cases. No output number exists until actual rows pass these checks.

### 9.5 Synthesis rounds and decisions

1. Before collection: approve D03 research setup, review D04 applicability and coding, pilot neutral wording and log protocol deviations. Do not expose hypotheses as conclusions.
2. After each session: de-identify, assign episode IDs, separate direct observations from inference, code D03 categories then map to job/pain IDs; mark unasked questions. Capture corrections by participant.
3. After round 1: build a participant × problem evidence matrix, review completed vs planned cases, compare across cells and actual planning style/complexity. Seek satisfied users and missing relevant contexts in round 2 rather than simply adding confirmations. Maintain version history for changed taxonomy.
4. After round 2: review clusters, strongest contrary episodes, causal alternatives and supply constraints. Re-code a varied subset, preferably with second reviewer; otherwise follow D03's solo-review mitigation. Recruit targeted extra cases within D03 cap if needed, or explicitly request revised scope. No saturation claim from reaching 12 or 15.
5. Promote or retire problem hypotheses using §1.3; then apply §10. Capture disputed decisions and evidence limitations. Do not infer unmeasured emotional states, severity or prevalence from a synthesized persona.
6. Handoff problem evidence to D05/D06; select baseline(s) for D02 B01-B08 and D10; review D03 segment gates independently. No public claim or feature commitment based only on a concept probe.

## 10. Problem prioritization and decision rules

### 10.1 Three separate decisions

Do not use a feature prioritization formula (RICE or similar) without reach, outcome impact, confidence and effort data. D03 already has a target-segment scoring method; do not substitute it for problem priority. D04 uses three separate layers:

- **User problem materiality:** Is this a meaningful, under-served job in a defined context? Evaluate on observed/reported episodes and alternatives, not implementation appeal.
- **Solution opportunity:** Can a bounded Living Guide workflow materially improve the outcome compared with the best relevant baseline, considering rights, cost and effort? Test rather than assume.
- **Non-negotiable guardrails:** Is the proposed solution correct, private, transparent and safe within its stated limits? A critical failure blocks release regardless of popularity.

A problem may be material but out of scope; a product requirement may be mandatory but not an empirically frequent pain (e.g., independent-copy isolation). Do not mix these into a single feature ranking.

### 10.2 Qualitative materiality gates

| Gate | Requirement | Current status |
|---|---|---|
| PG-01 Applicability and coverage | Context defined; actual assessed/applicable counts, trip status, channels and independent clusters documented | UNKNOWN |
| PG-02 Concrete progress obstruction | Traceable actual incident(s) with consequence or repeated meaningful effort, distinct from feature preference | UNKNOWN |
| PG-03 Alternative gap | Best actual current method and satisfactory/contrary examples investigated; residual burden specific | UNKNOWN |
| PG-04 Evidence strength | Coherent pattern reviewed with support/contrary cases, no unsupported causal claim; §1.3 promotion criteria met for a supported finding | UNKNOWN |

If any gate is FAIL or materially UNKNOWN, do not declare the problem a validated priority. It may still be a research question; urgent isolated accessibility/privacy issues may require a mitigation without claiming frequency. If PG-03 fails because the incumbent solves the job well, distinguish genuine need from an unmet opportunity. If the evidence is primarily PLAN, stay at UNTESTED/EMERGING rather than forcing a score.

### 10.3 Anchored problem rating (proposed decision aid)

Only after applicable fieldwork, rate four dimensions 0-3 with evidence IDs. The proposed weights describe the problem's materiality, not market demand or build effort. Do not rate UNK as 0. D03 segment weights remain unchanged. Criteria are separate judgments; severity considers observed impact; recurrence concerns breadth/repetition; gap concerns the residual after alternatives; centrality concerns the user's goal and trade-off, not the fit to Living Guide.

| Criterion | Weight | 0 | 1 | 2 | 3 |
|---|---:|---|---|---|---|
| PC1 Consequence | 35 | Assessed and no meaningful burden | Minor inconvenience | Concrete material effort/delay/compromise | Substantial actual disruption or high-consequence pattern with review |
| PC2 Recurrence in investigated context | 20 | Adequate coverage shows no relevant repeated issue | Isolated episode, weak recurrence | Repeats within relevant trips or across independent cases | Consistent across independent cases with clear context and meaningful repetition |
| PC3 Residual alternative gap | 30 | Existing approach adequately solves it | Small residual effort, acceptable trade-off | Concrete unmet aspect despite actual workaround | Repeated material residual burden even with credible alternative(s) |
| PC4 Job centrality | 15 | Not relevant to the intended progress | Optional convenience | Helps achieve an important step | Blocks or materially compromises the user's intended job |
| Total | 100 | | | | |

Normalized problem rating = sum(weight_i × score_i / 3) for all four defensible scores. If one or more criteria unknown, report a range: lower bound = known weighted contributions, upper bound = lower bound + total unknown weights; mark as incomplete and do not rank as if precise. This is a judgment range, not a statistical confidence interval. Retain raw scores, rationale, source IDs, coverage and counterexamples. Do not use numeric score to override gates or a critical safety/privacy issue. Scores must not be averaged across different contexts without documenting why comparable.

Sensitivity: compare equal 25% weights and a residual-gap emphasis (PC1 30, PC2 15, PC3 40, PC4 15). If rankings or recommended actions change materially or intervals overlap, mark uncertain and collect discriminating evidence. Do not declare a fixed score cutoff for MVP selection in this draft; D12 review and D10 scope approval remain necessary.

### 10.4 Solution opportunity screen (unscored, distinct from problem rating)

| Gate | Test / consequence |
|---|---|
| SG-01 Mechanism fit | Link a specific job to a candidate Living Guide capability; compare a simpler or non-guide alternative. If no plausible mechanism, record problem as later/out of scope. |
| SG-02 Comparative value | Use B01-B08 as relevant with matched current workflow and direct competitor; measured benefit remains UNKNOWN until test. A fair comparator must support the relevant job where possible. |
| SG-03 Content and data feasibility | D08 verifies source rights, coverage, freshness, cost, uncertainty and fallback. No known blocking dependency before pilot. |
| SG-04 Scope and effort | D07/D10 define a bounded implementation and operational effort; no budget, stack or delivery time presumed. Avoid marketplace, booking, expense or autonomous AI dependency. |
| SG-05 Integrity | D06/D10 prove guide/trip isolation, private defaults, server-side permission enforcement, no silent overwrite, honest data status and defined limitations. Failure blocks pilot. |

Current SG-01 is a conceptual mapping only; SG-02 through SG-05 are UNKNOWN or untested. Use decision outcomes: INVESTIGATE (hypothesis still relevant); PROTOTYPE-CANDIDATE (evidence supports material job and plausible bounded solution, with explicit review); ITERATE (specific failure to correct and retest); DEFER (real job but not viable/core); RECONSIDER (current alternatives or different job dominate); HOLD (rights/privacy/critical feasibility blocker); RETIRE (specific hypothesis contradicted with sufficient review). A prototype candidate is not a production commitment.

### 10.5 Pre-fieldwork decision register

All empirical materiality scores are N/A and all PG gates UNKNOWN. The order below is the proposed research sequence, chosen to resolve the highest strategic uncertainty first, not a ranking of user pain. Traceable IDs in the register are unique. PP-11 and PP-15 remain integrity checks even if qualitative frequency is low.

| Research order | Problem IDs | Why investigate now | Current decision |
|---|---|---|---|
| R1 | PP-01,02,03,04,05,14 | Test relevance and avoidable rework vs existing solutions; if these fail, the core wedge may fail | INVESTIGATE |
| R2 | PP-06,07,08,09,13 | Test selective adaptation and trustworthy practical facts; distinguish existing alternatives and data limits | INVESTIGATE |
| R3 | PP-10,11,12,15 | Test conditional sharing/retrieval and necessary integrity; keep collaboration/offline bounded | INVESTIGATE / guardrail |
| R4 | PP-16 | Parallel supply feasibility, separate curator stream and D08; do not mix into planner materiality score | INVESTIGATE / dependency |

For all individual pain IDs PP-01-PP-16: frequency, severity, PC1-PC4 and score = N/A; evidence IDs = none; state = UNTESTED. This register does not fabricate a completed prioritization. For a new real problem outside the taxonomy, add a versioned ID and run the same gates before proposing scope.

## 11. Living Guide opportunity mapping and guardrails

### 11.1 From problem to testable solution (not approved backlog)

D02 v0.2 proposes Discover, Preview, Instantiate, Adapt, Review, Share and Use, with optional post-trip publication later. The mapping below specifies a small candidate mechanism and the outcome that could disconfirm it. It is not a UI spec or API contract. Keep optionality: a traveler may browse a guide without creating a trip; a blank/anchor baseline remains legitimate. Prioritize comparison rather than feature parity.

| Mechanism ID | Candidate Living Guide capability | Linked pain / job | Comparative or acceptance test | Boundary |
|---|---|---|---|---|
| LG-01 | Browse a small curated set with length, area, pace, review context | PP-01,02 / FJ-02 | B01/O-02: find appropriate reference; if no fit, state no match | No broad creator marketplace or algorithmic ranking |
| LG-02 | Preview structured ordered activities with constraints and source context | PP-04,05,08 / FJ-03,04,05 | B01/B02/O-04: user selects relevant details and identifies gaps | No promise of verified live hours/costs |
| LG-03 | Create independent editable trip from selected guide version | PP-03,15 / FJ-03,07 | B02/B06/O-03,04,11: compare transfer effort and isolate copies | Authorized fields only; no private author/member/booking data |
| LG-04 | Edit dates, ordered activities, fixed/optional choices and pace manually | PP-05,06,13 / FJ-04,07,10 | B03/O-05,06,13: specified edits and anchors retained; compare quick copy vs compact setup | No autonomous route optimization; user explicit changes |
| LG-05 | Show selected fact provenance/status and simple known-conflict warnings | PP-07,08,09 / FJ-05,06 | B04/O-07,08,09,15: comprehension, known conflicts, false warnings | D08 feasibility; unknown remains unknown; no guarantee of real-world feasibility |
| LG-06 | Private trip ownership, explicit authorized view share and revocation | PP-10,11,15 / FJ-08 | B05/O-10,11: correct recipient understanding and permission outcomes | No real-time editing until separately defined and justified |
| LG-07 | Retrieve current plan, next activity, supported navigation handoff | PP-12,13 / FJ-09,10 | B07/O-12,13: meaningful retrieval and change tasks; fallback only if supported | No live route/traffic guarantee; offline depth pending |
| LG-08 | Show source version/change context; no silent update | PP-04,15 / FJ-05,07,10 | B06/O-06,11: source revision never mutates copied trip; explicit recheck | No automatic merge in MVP; revision/diff scope pending D06 |
| LG-09 | Low-friction entry and escape to existing workflow | PP-14 / FJ-12 | B08/O-14: matched benefit includes setup and backtracking | No compulsory AI, long onboarding or lock-in claim |
| LG-10 | Original curated content review process | PP-16 / CJ-03 | D08/O-16: rights, coverage, update effort and provenance | No public publishing or monetization until separate evidence |

Map all proposed mechanisms back to problems and desired outcomes before accepting D07 feature candidates. LG-05/LG-07 feasibility depth remains a candidate; O-11 and independent-copy semantics are mandatory if guide-to-trip and sharing are implemented, even if users do not articulate them as pain points. Minimal reliability and accessibility should be designed regardless of popularity. No actual implementation or UI test exists here.

### 11.2 Behavioral scenarios for D05/D06/D10 (synthetic test specifications, no interview data)

**SC-01 Reference fit and adaptation:** D02's proposed controlled 3-day Kuala Lumpur fixture, two travelers, a fixed day-2 event, relevant and irrelevant references, an explicit budget preference and date change. Give every condition equivalent invented or rights-cleared inputs. Tasks: select a reference or deliberately start blank, create a personal plan, remove/reorder/add items, change dates and retain the fixed anchor. Assess O-01-06 and O-14. Test guide relevance independently of copy speed; if the chosen reference is unsuitable, record it rather than forcing copy. All durations, opening windows and costs in the fixture are test data, not live travel advice.

**SC-02 Fact uncertainty:** Use a controlled fixture with one known closed/overlapping stop, one known non-conflict, one missing opening time, one stale fact and one clearly labeled estimate. Ask participants what they can conclude, what must be rechecked and how to alter the plan. Compare O-07/O-08 and error types. A missing fact must never be treated as a known conflict or proof of no conflict. A warning is informative, not a guarantee. D08 determines feasible actual sources and refresh rules.

**SC-03 Change and ownership:** Two test trips from one version; edit trip A, revise source guide, then retrieve A and B. Verify A's edits remain, B unchanged, source identity retained and any source-change notice clearly separated from actual edits. Test authorized viewer, unauthorized actor, revoked grant and read-only mutation. Use only test accounts and synthetic details. Any silent overwrite or unauthorized access/mutation is critical failure. This is primarily an engineering acceptance test, not a demand survey.

**SC-04 Retrieval and disruption:** Controlled temporary network interruption or unavailable provider, only if validated job warrants testing. Ask participant to retrieve the next agreed commitment or use defined fallback; after reconnection, verify no lost edit within the supported contract. Label supported online/read-only/offline behavior explicitly. Do not simulate provider success or claim offline sync. Compare with participant's current fallback, including screenshot/notes if relevant.

**SC-05 Deliberate non-use:** Include a traveler who prefers flexible anchors or is satisfied with a specialist tool. Ask them to complete the same intended job with their preferred approach. If a detailed guide is unnecessary, that is a meaningful result. Do not count non-use as failure to understand the product. If TripMate only adds setup, revisit EJ-01.

### 11.3 Inherited integrity and data rules (D06/D08 handoff)

- Guide, GuideVersion and Trip are distinct conceptual entities. Copy only authorized reusable fields; preserve source/version identity. A trip is owned independently, and its edits never silently mutate a guide or another trip. Later guide revision may be an informational signal, not a silent merge.
- Keep fixed commitments explicitly traveler-defined, not model-guessed. Date/time semantics include local timezone and undated draft handling; date change invalidates affected assumptions for recheck, not all unrelated edits. Do not reuse obsolete date-specific booking details or estimates as confirmed facts.
- Fact provenance and fact status are distinct from editorial recommendation. D06/D08 must specify the precise model; candidate statuses include verified for stated source/time, estimate, stale/needs recheck, and unknown. Even verified source information can change; do not imply guaranteed future opening, transit or safety. Do not invent a time-to-live or provider license.
- Trip visibility is private by default and independent from public guide visibility. Explicit intended recipients and least privilege, server-side allow/deny/revocation, no read-only mutation, no implicit public sharing, and no unauthorized transfer of private author or traveler data. D06 defines invitation, role, concurrency and revoked-access behavior; no real-time collaboration promise.
- User can edit or abandon a suggested plan. Core planning remains useful without AI. No expense ledger, settlement, booking, social network, creator marketplace, journal or landmark recognition in the initial core unless later approved. Preserve separate financial/AI workstreams and no shared B2B/B2C data by default.
- Show limitations and graceful degradation; any offline/routing provider dependence requires D08 feasibility and D10 tests. Do not misstate estimates or missing data as confirmed. Treat access, privacy, licensing and critical correctness as gates rather than scores.

## 12. Downstream handoff, risks and review

### 12.1 Traceable handoff

| Next artifact | D04 input | Required output / boundary |
|---|---|---|
| D03 fieldwork | Pain catalog, JP-01-08 optional probes, coverage and assessment fields | Actual consented evidence, fieldwork deviations, evidence-backed or still tentative personas; no need for new duplicate interview protocol |
| D05 Travel Journey Mapping | JM-01-08, episode stage, context, current alternatives, PP IDs | Evidence-linked current journey (before/during/after) and separate hypothetical future map; loops, handoffs, failure/positive paths; no fake user emotions |
| D06 Living Guide Product Model | CJ-01/EJ-01, LG-01-10, SC-01-04, §11.3 | Conceptual objects, source-version/copy/ownership/date/status/share rules, state transitions and edge cases; still provisional pending D10 approval |
| D07 Feature Architecture | Supported job/problem IDs (when available), decision states, LG dependencies | Candidate features mapped to outcomes, dependencies, scope tiers and excluded features; no assumed ranking from hypothetical severity |
| D08 Data Sources, Licensing & API Feasibility | PP-04,07-09,12,16; O-04,07-09,12,16; fact status semantics | Rights-cleared sources, attribution, data freshness/coverage, locale/timezone/cost/fallback evaluation; no provider commitment without test |
| D09 Business Model | PP-14,16, current alternatives, recurrence and curator effort | Separate willingness-to-pay evidence and content economics; no conversion forecast from interviews |
| D10 MVP Scope & Success Criteria | O-01-16, T01-T09, B01-B08, gates, SC fixtures | Matched prototype comparison, metric contracts, approved targets, critical integrity cases, non-goals and review decision |
| D11 Risk Assessment | Risk register below, unresolved counterexamples, guardrails | Accountable role, mitigation, verification and residual risks; block release for unresolved critical issues |
| D12 Phase 0 Review | D01-D04 decision IDs and empirical exit status | Approve/revise target and job, explicitly accept uncertainty or hold, version amendments; no silent overwrite of charter |

### 12.2 Risk register additions

These are proposed risk categories, not likelihood estimates or realized incidents.

| ID | Risk | Mitigation / trigger for review |
|---|---|---|
| DR-01 | Define job in terms of own product (solution bias) | Use CJ-01 and actual alternatives; retain blank/no-plan cases; retire EJ-01 if unsupported |
| DR-02 | Treat market context/competitor features as primary user evidence | Keep SEC/HYP/SELF/ART/OBS/PLAN/UNK distinct; recheck D02 benchmark separately |
| DR-03 | Confirmation and friend-channel bias | D03 multi-channel sampling, negative cases, neutral behavior-first probes; review linked trips |
| DR-04 | Double count repeated episodes or linked companions | Participant/problem grain, trip cluster and coverage checks; report separate episode counts |
| DR-05 | False precision from tiny ordinal sample | Unknowns separate, raw counts, no representative prevalence or arbitrary score cutoff; sensitivity and contrary review |
| DR-06 | Conflate problem severity, solution usefulness and guardrail | Separate PG/PC, SG, T09 and critical release tests; no feature promotion from score alone |
| DR-07 | Misleading practical checks or provenance | D08 fact status, known conflict vs unknown, no fabricated live data; D10 comprehension and correctness tests |
| DR-08 | Privacy breach in research or sharing | D03 consent and retention; test accounts, de-identification; D06 access and copy rules; hold on critical issues |
| DR-09 | Scope creep from adjacent jobs | PT-X, separate future research; do not substitute AI/expenses for weak core value |
| DR-10 | Supply/maintenance or provider dependency makes core infeasible | D08 source rights/coverage and content review cost; narrow destination, scope or reconsider |
| DR-11 | Incumbent wins but team keeps building | Predeclared comparator and failure decisions; review D02/D03/D10; reconsider if no material improvement |

### 12.3 Decision register

| ID | Decision | Status | Basis / prerequisite |
|---|---|---|---|
| TRIP-D04-DEC01 | Define CJ-01 independently of Living Guide; retain EJ-01 as wedge | Proposed | D01-D02 problem and competition context; D03 fieldwork needed |
| TRIP-D04-DEC02 | Preserve PH-01-PH-04, H01-H12, SEG-A-F, B01-B08 and D03 evidence taxonomy | Carry forward | Upstream versions read; no silent amendment |
| TRIP-D04-DEC03 | Treat 16 pain candidates and job catalog as UNTESTED | Required research integrity | No primary observations collected |
| TRIP-D04-DEC04 | Use problem materiality gates, anchored ratings and separate solution/guardrail gates | Proposed | Avoid false precision; approve before scoring |
| TRIP-D04-DEC05 | Focus first research on relevance, residual transfer/rework, adaptation and alternatives | Proposed | Strategic test of wedge, not user pain ranking |
| TRIP-D04-DEC06 | Investigate factual trust, conditional sharing/retrieval and supply; preserve mandatory integrity | Proposed / carry forward | D02 v0.2 and D01 core contracts; D08/D06/D10 required |
| TRIP-D04-DEC07 | Use D03 fieldwork plus D02 matched comparisons, no fabricated findings | Required | D03 empirical exit and D02 B01-B08 pending |
| TRIP-D04-DEC08 | No feature, segment, pricing, stack, repository, schedule or OpsLens priority frozen | Carry forward | D12 approval and Foundation governance |

### 12.4 Exit record

| Deliverable / exit criterion | Status |
|---|---|
| Read D01-D03 and map original hypotheses, evidence vocabulary and dependencies | Draft complete; source hashes recorded |
| Solution-neutral core job and entry wedge, functional/emotional/social jobs | Draft complete; all HYP |
| Problem taxonomy, job map, pain register and desired outcome dictionary | Draft complete; all primary findings UNTESTED |
| Falsifiable hypotheses and comparison/test conditions | Draft complete; execution pending |
| Evidence capture, coverage, severity, priority and decision rules | Draft complete; review/pilot pending |
| Living Guide mapping, guardrails and D05-D12 handoff | Draft complete; proposed only |
| Actual D03 recruitment, sessions, coded episodes and persona validation | Not performed in D04; pending |
| Problem ratings, empirical problem/segment selection and approved priority | N/A / not assessed |
| D02 hands-on benchmark and D10 prototype performance | Not performed; pending |
| Product owner review and formal Phase 0 acceptance | Pending |

**Document exit:** D04 draft delivered for review and research execution. **Empirical exit:** NOT MET. To meet the empirical exit, collect and code real D03 evidence; review support, contradiction, applicability and alternatives; update the pain register, job map and job/segment decisions; run or schedule the relevant controlled tests under later approved protocols; explicitly record any remaining uncertainty and owner decision. D05 may be drafted in parallel as a hypothesis map, not a current journey claimed as observed. Next operational action remains D03 R0-R1 (approve research setup and pilot). No primary user research, competitor trial, app implementation, recruitment outreach or live data access is claimed by this artifact.

## 13. Sources and reproducibility

### 13.1 Internal sources (read directly)

| ID | File | Relevant sections / limits |
|---|---|---|
| I01 | `TRIP-D01_Product_Charter_v0.1.md` | §§2-11: charter, PH-01-04, primary job, scope and success signals; proposed, not validated |
| I02 | `TRIP-D02_Market_Competitor_Research_v0.1.md` | §§3-4,6-10: competitor evidence, B01-B08, v0.2 proposal, measures and decision gates; source register S01-S37 is inherited, not re-audited |
| I03 | `TRIP-D03_Target_Users_and_Personas_v0.1.md` | §§1-10,12-13: SEG-A-F, H01-H12, RQ01-10, Q01-17, sample, evidence codebook, segment rubric; pre-fieldwork plan |
| I04 | `phucs-ecosystem-foundation-v0.1.md` | §§3,5,7-9: governance, core scope, isolated product data and backlog; proposed foundation |

Internal input fingerprints (SHA-256, exact reviewed D01-D03 files):

```text
a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4  TRIP-D01_Product_Charter_v0.1.md
9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689  TRIP-D02_Market_Competitor_Research_v0.1.md
c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd  TRIP-D03_Target_Users_and_Personas_v0.1.md
```

### 13.2 External method references

These web references were reviewed for methodology on 2026-11-29. They do not validate TripMate-specific user needs. D02 public competitor claims remain attributed to its own source register and are not updated here.

| ID | Reference | Use / limit |
|---|---|---|
| M01 | Christensen Institute, [Jobs to Be Done Theory](https://www.christenseninstitute.org/theory/jobs-to-be-done/) | Circumstances, progress, functional/social/emotional dimensions and adoption forces; adapted as hypothesis prompts, no traveler findings |
| M02 | Strategyn, [Building Your Job Map](https://strategyn.com/jobs-to-be-done/jobs-to-be-done-playbook/build-your-job-map/) | Eight universal job stages; adapted to a candidate functional job map, not an implemented full ODI study |
| M03 | GOV.UK Service Manual, [Learning about users and their needs](https://www.gov.uk/service-manual/user-research/start-by-learning-user-needs) | Evidence-led, problem-focused user needs; operating guidance, not market data |
| M04 | GOV.UK Service Manual, [Analyse a research session](https://www.gov.uk/service-manual/user-research/analyse-a-research-session) | Separate observations, group patterns, derive findings and actions; D03 protocol remains governing method |

Version policy: preserve D04 v0.1 as the pre-fieldwork specification, not a findings report. Save an evidence-backed revision or separate D04 findings artifact after approved fieldwork, with protocol version, data cutoff, coded evidence IDs, comparison results, unresolved contradictions, changed weights/gates and approval record. Keep raw identifying data out of Git and shared AI contexts. Suggested path: `docs/00-discovery/TRIP-D04_User_Problems_and_JTBD_v0.1.md`. No repository path, actual field dataset, live service or upstream modification was created by this document.
