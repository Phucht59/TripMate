# TripMate | Travel Journey Mapping

| Field | Value |
|---|---|
| Artifact ID | TRIP-D05 |
| Version | 0.1 |
| Date | 2026-11-29 |
| Workstream | TRIP / Phuc's Ecosystem |
| Phase | 0 - Product Discovery |
| Status | Pre-fieldwork journey hypotheses, target service blueprint and validation specification; no empirical journey findings |
| Predecessors | D01 Product Vision & Charter; D02 Market & Competitor Research; D03 Target Users & Personas; D04 User Problems & JTBD (all v0.1) |
| Successors | D06 Living Guide Product Model; D07 Feature Architecture; D08 Data Sources, Licensing & API Feasibility; D09-D12 |
| Decision requested | Review a bounded journey and research contract; do not approve implementation or claim validated demand |

## Executive summary

TripMate should test **continuity of a usable, traveler-controlled plan** from discovery through preparation and actual use, rather than build separate full products for before, during and after travel. Its initial wedge remains D04's EJ-01: adapting relevant guidance into a personal plan ready enough to use, in service of the broader CJ-01. Direct competitors already document guide reuse, editing, sharing and practical checks (D02). The decision is therefore whether this specific journey removes meaningful residual effort or uncertainty for a defined user, compared with their actual preferred workflow and a credible direct competitor. The mechanism is not a unique feature claim. [I01-I04]

The proposed journey is deliberately non-linear. A traveler can reject a guide, plan from anchors, browse without creating a trip, return to a prior decision, skip sharing, stop after planning, or use an incumbent instead. Before travel is the initial validation focus. During travel tests limited retrieval and deliberate edits; reliable recovery must be defined for whatever capabilities are offered. After travel closes the ownership/access lifecycle. Public publication, journal, expenses, booking, autonomous replanning, live tracking and broad social features are not required to validate the wedge. Map data and offline depth remain subject to D08. The candidate service must not guarantee feasibility from incomplete information or silently replace traveler decisions with source changes.

This specification provides a 12-stage As-Is hypothesis, a distinct To-Be service flow, actor/channel and decision registers, a layered service blueprint, 24 failure/edge cases, ten linked opportunity families, scenario extensions to D04, a journey evidence model, and handoff gates. No participants have been recruited or interviewed in the available upstream record; no product or provider has been tested here. No journey frequency, emotion curve, time saving, conversion rate, segment ranking or gate pass is fabricated. A research specification can be handed to D06 now; a validated current-state map and a release-approved target journey require evidence and review.

## 1. Scope, evidence and source reconciliation

### 1.1 Inherited commitments and decisions

| Input | Source-supported commitment or working direction | D05 interpretation and limit |
|---|---|---|
| I01 D01 §§2-7 | Reusable Living Guide; independent editable Trip; explicit sharing; before/during/after ambition; no silent source overwrite | Preserve separation and user control. Do not treat every lifecycle stage as an MVP feature. |
| I02 D02 §§4,7-9 | Candidate current workflows; B01-B08 pending; Discover → Preview → Instantiate → Adapt → Review → Share → Use; optional later publication | Use documented comparator mechanisms and proposed matched tasks, not measured competitor superiority. |
| I03 D03 §§1-6,8-10 | Active planners in SEG-A-D; SEG-E viewer and SEG-F curator separately; H01-H12, RQ01-RQ10, Q01-Q17; behavior-first protocol | Use the same people and research records. Do not create another sample or fictional persona journey. |
| I04 D04 §§3-6,8-12 | CJ-01/EJ-01; JM-01-08; PP-01-16; O-01-16; T01-09; LG-01-10; SC-01-05; PG/SG gates | Add chronological touchpoints and state transitions, not a new JTBD hierarchy or scored backlog. |
| I01-I04 | Stack, approved target segment, launch scope, source/provider and delivery timeline open | Keep all open; no OpsLens priority change or shared customer data implied. |

D05 adds stage IDs `JY-01`–`JY-12`, target interaction IDs `TB-01`–`TB-12`, touchpoints `TP-01`–`TP-12`, decisions `DP-01`–`DP-14`, blueprint lanes, recovery cases `EC-01`–`EC-24`, opportunity IDs `OP-01`–`OP-10`, and scenario extensions `JS-01`–`JS-06`. These are local identifiers, not replacements for upstream IDs. D05 proposes behavior contracts for D06/D07; no database schema, API endpoint, client platform, provider, retry implementation or collaboration protocol is frozen.

### 1.2 Evidence levels and map labels

Use the exact D03 evidence taxonomy: `SEC` (secondary context), `SELF` (specific participant report), `ART` (consented artifact), `OBS` (observed action in a session), `PLAN` (stated future intention), `HYP` (inference/proposal), `UNK` (missing, declined, uncertain or inapplicable, with reason). A published competitor flow is SEC; it is not a finding about a TripMate user. A personal example or a synthetic scenario is not a study participant. A completed-trip account is SELF unless separately observed/corroborated; a planned-only account cannot prove a during-trip outcome. Do not use a composite story as if it were one real person's experience.

- **As-Is hypothesis:** every JY row below is HYP / UNTESTED; no primary evidence IDs are available. Existing alternatives are plausible or documented in D02, not measured preferences.
- **As-Is observed map:** a future version derived from episode-level records, with evidence links, applicability, context, positive paths and counterexamples. Empty stages remain UNK, not automatically friction-free.
- **To-Be target map:** a proposed service response, not an observed or implemented experience. Its success depends on materiality, comparative value and feasibility tests.
- **Normative integrity requirements:** inherited separation, privacy, authorization and honest uncertainty are constraints on any implementation. They are not empirical proof of pain prevalence or differentiation.
- **Synthetic fixtures:** deterministic test inputs and expected behavior, with no actual trip advice or fake participant responses.

Keep D04's synthesis states UNTESTED, EMERGING, SUPPORTED-IN-SAMPLE, MIXED, DISCONFIRMED-IN-SAMPLE and OUT-OF-SCOPE. In particular, the proposed promotion rule requires at least three independent supporting participants in a coherent context, more than one recruitment channel, a concrete behavior/artifact pattern, a material consequence or repeated burden, and contrary-case review. Shared-trip accounts are linked, not treated as independent incidents. Do not infer a mental state from a touchpoint or missing action. Emotional and social jobs are hypotheses until stated or evidenced in context. No decorative emotional curve with invented values is included.

### 1.3 Population and journey boundary

Retain D03's provisional recruitment context: adults based in Vietnam, independent leisure travelers organizing a 3–7 calendar-day urban trip in Southeast Asia outside Vietnam; solo or small party of 2–4; completed trip within the last 12 months or concrete preparatory actions for an upcoming trip within 90 days. Prefer single-city completed cases; record multi-city trips as contrast. Interview language preference and access needs are context, not eligibility proxies for skill. No final launch-market commitment.

The core executor is the primary planner/co-planner on the index trip. The unit of the map is a situated episode in that trip; the unit of recruitment and participant-level comparisons remains a distinct participant. Do not confuse party size with planner count, or treat a companion receiving an itinerary as a planner. A curator's content journey is a distinct supply-side lane, not another stage that every traveler performs. Future planned-only evidence may inform pre-trip actions actually performed but does not establish realized travel outcomes.

| Segment / persona | Journey emphasis to investigate (HYP) | Branch or counterexample to retain |
|---|---|---|
| SEG-A / P-A | Relevant starter guide, explicit facts and flexibility (JY-02,03,05,06) | A trusted friend or a loose list is already sufficient. |
| SEG-B / P-B | Adapted starting point plus group decisions (JY-04,05,07,10) | Other member plans; only settlement matters; chat works. |
| SEG-C / P-C | Low re-entry, retained edits, quick adaptation (JY-04,05,10) | Enjoys manual research or uses an adequate specialist planner. |
| SEG-D / P-D | Anchors, agreement, retrieval and change communication (JY-07–11) | Shared document is adequate; live multi-editor needs are outside slice. |
| SEG-E / P-E | Receive the intended details and understand changes (JY-07–11) | Screenshot or chat is sufficient; no account desired. |
| SEG-F / P-F | Produce/review usable rights-cleared content (separate supply lane) | Current publishing channel suffices; upkeep or rights infeasible. |

No segment receives a journey score. Preserve the D03 cell definitions (0–1 versus 2+ prior independent outbound trips; solo versus party 2–4) and evaluate actual experience, complexity, planning style and roles rather than assuming the rows differ.

## 2. Journey architecture and stage dictionary

### 2.1 Mapping JTBD to time and context

D04's JM-01–JM-08 is a solution-neutral functional job map (Define, Locate, Prepare, Confirm, Execute, Monitor, Modify, Conclude). D05 overlays chronology and contact channels; the mapping is many-to-many. A job can occur in more than one lifecycle phase. A traveler may never need every stage. Trip dates can be undecided; planning and actual travel are not mutually exclusive timestamps. Preparatory changes can occur after departure; during-trip monitoring may happen without opening TripMate; after-trip privacy actions may occur much later.

| Phase | Stage ID | Stage objective | Primary JM link | D01 lifecycle |
|---|---|---|---|---|
| Before | JY-01 Frame | Decide trip goals, constraints and desired planning depth | JM-01 | Discover / Plan |
| Before | JY-02 Explore | Collect or recall possible references/places | JM-02 | Discover |
| Before | JY-03 Select | Decide whether guidance fits or an alternative is better | JM-02,01 | Discover / Plan |
| Before | JY-04 Assemble | Establish a usable personal representation | JM-03 | Plan |
| Before | JY-05 Adapt | Fit activities to actual dates, anchors and preferences | JM-03,07 | Plan |
| Before | JY-06 Check | Decide whether facts, constraints and unresolved items are acceptable | JM-04 | Prepare |
| Before / During | JY-07 Align | Share or agree on commitments with intended people, if applicable | JM-04,07 | Prepare / Travel |
| Before / During | JY-08 Retrieve | Find the information needed for the next action | JM-05 | Travel |
| During (also before) | JY-09 Monitor | Recognize a changed fact, constraint or shared commitment | JM-06 | Travel |
| During (also before) | JY-10 Adjust | Resolve or acknowledge change without losing unrelated decisions | JM-07,04 | Travel / Plan |
| After (also at cancellation) | JY-11 Close | Retain, archive, discard or adjust access as appropriate | JM-08 | Remember |
| After, optional | JY-12 Reuse | Reuse knowledge privately or deliberately prepare new public guidance later | JM-08,01 | Share / Discover |

### 2.2 Non-linear transition map

```mermaid
flowchart TD
  A["JY-01 Frame"] --> B["JY-02 Explore"]
  A --> C["JY-03 Select approach"]
  B --> C
  C -->|Useful reference or own plan| D["JY-04 Assemble"]
  C -->|No match, reconsider| B
  C -->|Lightweight or external approach| X["Use chosen alternative / stop"]
  D --> E["JY-05 Adapt"]
  E --> F["JY-06 Check"]
  F -->|Needs changes| E
  F -->|Sharing applicable| G["JY-07 Align"]
  F -->|No sharing needed| H["JY-08 Retrieve / use"]
  G --> H
  G -->|Plan changed| E
  F -->|Planning-only job complete| X
  H --> I["JY-09 Monitor"]
  I -->|Change matters| J["JY-10 Adjust"]
  I -->|No change| H
  J --> F
  J --> H
  H --> K["JY-11 Close"]
  X -->|If a retained plan exists| K
  K -->|Optional| L["JY-12 Reuse"]
  L -->|New independent trip| A
```

The diagram encodes candidate transitions, not measured paths or a required navigation sequence. Cancellation, no trip creation, withdrawal, external navigation, and use of a different tool are legitimate exits. No automatic feedback loop publishes a personal trip. Use the user's real time/order in observed maps; never reorder evidence solely to match this diagram.

## 3. As-Is journey hypotheses

### 3.1 Before travel: discover, plan and prepare

All rows are HYP / UNTESTED. Channels are candidate alternatives from D02 §4 and D04 §7. Expected emotions are deliberately not scored. An episode may be satisfactory even when several tools are involved.

| Stage | Candidate trigger, action and touchpoints | Potential failure / consequence | Satisfactory alternative or negative case | Evidence route |
|---|---|---|---|---|
| JY-01 Frame | Trip idea, available dates or fixed event; discuss, write notes, decide pace or remain flexible (TP-01) | Unclear constraints or setup overhead; plan too detailed for intended job (PP-05,14) | One or two anchors suffice; flexible dates deliberately undecided | FJ-01,12; H05,09,11; Q01–03,Q15–16; O-01,14 |
| JY-02 Explore | Search, save video/blog/map pins, ask friends, revisit previous notes (TP-02,03) | Cannot recover saved reference; repeated search; limited guide supply (PP-01,02,16) | A single familiar map list or reliable source covers needs; exploration is enjoyable | FJ-02,12; H01,05,09,12; Q04–06; JP-01,08; O-02,16 |
| JY-03 Select | Compare itineraries, judge geographic/time fit, decide whether to use guide, AI, blank or minimal plan (TP-02,03) | Reference mismatched, source details unclear, tool friction (PP-01,08,14) | Competitor copy is effortless; a reference is inspiration only; no itinerary needed | FJ-02,05,12; H05,08,09,11,12; Q05–09,Q13,Q15–16; B01,B08 |
| JY-04 Assemble | Copy selected places and notes into a personal list, specialist planner or document (TP-04) | Re-entry, omitted details, lost origin, unwanted copied content (PP-03,04,15) | Linked notes, map list or existing structured reuse preserves all needed detail | FJ-03,07; H01,02,07,09,11; Q04–08,Q13; JP-01,02; B02,B06 |
| JY-05 Adapt | Assign days, change dates, remove/reorder/add stops, preserve fixed events, adjust pace (TP-04,05) | Rebuilding itinerary, cascades into anchors, loss of control (PP-05,06,13,15) | Manual rearrangement is quick; existing editor or loosely scheduled plan fits | FJ-04,07,10; H02,05,07,09; Q06–09,Q12; JP-04; B03,B06 |
| JY-06 Check | Look up hours, dates, transit, language, cost context; decide what needs confirmation (TP-05,06) | Conflict found late, fact misunderstood, local information missing, source uncertainty hidden (PP-04,07,08,09) | Trusted official source or current planner is sufficient; selectively checking is normal work | FJ-05,06; H02,04,08; Q09,Q13–14; JP-03; B04 |

### 3.2 Before/during travel: align, retrieve and react

| Stage | Candidate trigger, action and touchpoints | Potential failure / consequence | Satisfactory alternative or negative case | Evidence route |
|---|---|---|---|---|
| JY-07 Align | Send link, screenshot or shared doc; agree on anchors; communicate changes to a group or other intended person (TP-07) | Divergent copies, repeated explanation, wrong access or exposure (PP-10,11,15) | Solo and no recipient is N/A; chat/shared doc has reliable current details | FJ-08; CJ-02; H03,06; Q10–12; V01–04 separately; B05 |
| JY-08 Retrieve | At departure, station or venue, find next action, name/address/time; open navigation or fallback (TP-08,09) | Plan unavailable or obsolete in context; search again or delay (PP-12,08,10) | Screenshot, notes or online current tool works; no detailed itinerary needed | FJ-09; H03,10; Q11,Q14; JP-05; B07 |
| JY-09 Monitor | Receive information from venue/person, observe change, compare with plan or verify independently (TP-05,06,10) | Stale fact, inconsistency or change missed; cannot determine affected item (PP-08,10,13) | User checks only relevant details at a suitable time; change irrelevant | FJ-05,09,10; H03,04,10; Q11–14; JP-03,04; B04,B07 |
| JY-10 Adjust | Change selected items; recheck affected facts; inform relevant recipients; continue or abandon selected plan (TP-04,07,10) | Cascading edits, conflicting versions, saved edit lost, repeated work (PP-05,06,07,10,13,15) | Verbal agreement or existing tool resolves change without extra management | FJ-04,06,07,08,10; H02,03,09,10; Q08,Q11–12; JP-04,05; B03,B05–07 |

### 3.3 After travel: close and optionally reuse

| Stage | Candidate trigger, action and touchpoints | Potential failure / consequence | Satisfactory alternative or negative case | Evidence route |
|---|---|---|---|---|
| JY-11 Close | Trip completed, canceled or no longer relevant; retain notes, revoke access, delete unwanted material (TP-11) | Unclear ownership/retention/access or accidental ongoing exposure (PP-11,15) | Existing storage and permissions are satisfactory; user chooses no archive | FJ-11,07; H03,09,11; Q12,Q15–17; JP-05,06; O-11 |
| JY-12 Reuse | Recall useful places for another trip or choose to share experience (TP-11,12) | Re-enter information; private data accidentally carried into public reuse; stale facts copied (PP-03,04,08,14–16) | No desire to publish; private notes or existing social channel suffices | FJ-11,12; CJ-03/SJ-05 only when applicable; H07,09,12; Q05–06,Q15–17; C01–06 separate; O-16 |

The after-trip traveler may never publish or reuse anything. Do not use a post-trip concept probe to infer creator demand. Where the actual trip is not completed, do not invent closing or during-trip experiences; record planning-only behavior and future expectations separately.

### 3.4 Emotions and social needs: evidence plan rather than invented sentiment

| Stage context | D04 emotional / social jobs to investigate | Neutral evidence prompt and interpretation |
|---|---|---|
| JY-01–03 | EM-01,02,03 | Ask what made the planning approach appropriate and whether research was valued; no assumed beginner anxiety. |
| JY-04–06 | EM-01,02,03,05 | Ask which actual choice or source changed the person's confidence, what remained uncertain, and how it affected the decision. |
| JY-07 | EM-06; SJ-01,02,03 | Ask who needed what, how agreement was reached, and whether reputation/privacy mattered to that participant. |
| JY-08–10 | EM-02,04,05,06; SJ-01,04 | Ask about a concrete change or successful retrieval and any stated feelings; distinguish self-report from observer interpretation. |
| JY-11–12 | EM-02,06; SJ-05 | Ask what the person retained or intentionally did not share; optional publication is not universal progress. |

Use JP-07 only when relevant; use JP-08 for successful paths. Capture a participant's own descriptions and evidence references with consent, never an invented quote or sentiment score. If later journey visualization includes affect, use context-bound reported categories and missingness, not an interpolated line across people or unobserved stages.

## 4. To-Be journey: proposed traveler experience

### 4.1 Target interactions and observable completion

All interactions are candidate solutions, not committed screens. Scope classification: **Core** = directly tests the D01/D02 wedge; **Conditional** = include only if applicability/evidence/feasibility warrants; **Boundary** = required lifecycle/ownership semantics when offering core functionality, depth pending; **Later** = outside initial slice. A core candidate is not a P0 implementation approval.

| Target ID / stage | Proposed interaction and completion condition | Mechanism / outcome | Scope and alternative |
|---|---|---|---|
| TB-01 / JY-01 | State minimal known constraints or leave dates undecided; decide whether guide-based approach is useful; avoid mandatory exhaustive preferences | LG-09; O-01,14 | Core entry experiment; external or blank baseline permitted, blank-trip feature not required by charter |
| TB-02 / JY-02 | Browse/search bounded curated guides; see what each covers; no-match is explicit | LG-01,10; O-02,16 | Core; no broad feed, social network or ranking promise |
| TB-03 / JY-03 | Preview ordered activities, editorial assumptions, review context and fact limitations; decide to use, keep browsing or leave | LG-02,05; O-02,04,07,15 | Core; preview-only is a valid outcome |
| TB-04 / JY-04 | Explicit create action from a known guide version; copy authorized reusable data into a new private independent trip; show result or definite failure | LG-03; O-03,04,11 | Core; no publisher private bookings, member data or spending history; no mandatory AI |
| TB-05 / JY-05 | Add/remove/reorder/edit days and items; preserve user-set anchors; preview or confirm destructive/cascading changes; show persistence status | LG-04,08; O-05,06,13 | Core; compare quick-copy editor with compact setup, no auto-optimization |
| TB-06 / JY-06 | Display meaningful provenance and unknown/stale/estimate distinctions; surface known conflicts if supported; leave unresolved items explicit | LG-05,08; O-07–09,15 | Conditional check depth (D08); honest uncertainty and no false readiness are constraints |
| TB-07 / JY-07 | If intended sharing, grant defined access; confirm recipient scope and revoke when needed; distinguish current view from external static export | LG-06; O-10,11,15 | Core candidate access-controlled share; no live multi-editor promise |
| TB-08 / JY-08 | Retrieve current authorized plan and next relevant activity; open external navigation if supported; disclose offline/stale state | LG-07; O-12 | Conditional offline/map depth; basic persisted retrieval required for core usability |
| TB-09 / JY-09 | On manual change or detected source status change, identify affected facts/items and allow independent recheck; no implied continuous monitoring | LG-05,08; O-07,08,13 | Conditional; no live disruption/traffic alert assumption |
| TB-10 / JY-10 | Make a deliberate edit, retain unrelated content, re-evaluate affected constraints, show intended current shared version | LG-04,06–08; O-06,10,11,13 | Core editing behavior in all contexts; conditional collaboration/fallback depth |
| TB-11 / JY-11 | Explicit ownership/access lifecycle: retain, revoke or remove within supported policy; distinguish archived from deleted | LG-06,08; O-11,14 | Boundary; D06 decides archive/delete semantics and access policy; no automatic publication |
| TB-12 / JY-12 | Optional later creation of new sanitized, reviewed guide from a trip or private reuse; preserve provenance and explicit intent | LG-03,08,10; O-04,11,16 | Later public publishing/creator tools; no implicit copy of private trip data |

### 4.2 Entry-path experiment: do not force a universal onboarding

In D02's two prototype variants, hold guide content, data quality, brief and allowed resources constant. Variant A uses quick copy followed by direct editing; Variant B uses a compact optional setup (dates, pace, fixed commitments) and explicit preview before instantiation. Compare total task success, time including setup and corrections, retained anchors, unintended changes, and comprehension of uncertainty. Include the participant's actual preferred workflow and an appropriate direct competitor under D02 B08. A blank/anchor-based approach is a legitimate comparator, not necessarily an approved TripMate feature. If reference relevance fails, do not interpret copy time as product value. A useful guide may remain a read-only resource with no trip creation.

### 4.3 Candidate trip lifecycle versus journey stages

The following labels describe service behavior, not a finalized enum or database design. Journey phase, content state, operation state, access state and fact quality must not collapse into one status. A trip can be a draft with an authorized viewer; an ongoing trip can have unknown facts; a closed trip can still be private and retained. D06 must decide exact persisted state vocabulary and permitted transitions.

| Dimension | Proposed semantics / candidate states | Guardrail |
|---|---|---|
| Guide availability | Previewable authorized version / unavailable / withdrawn or restricted | A source withdrawal must not create an unauthorized copy or automatically delete a lawful existing trip; D08/D06 decide rights obligations. |
| Trip existence | Not created / independent draft / retained or closed / removed according to policy | Create is an explicit action, not a side effect of reading a guide. No public visibility inherited. |
| Trip timing | Undated or dated; local date/time and timezone as applicable; travel phase may be user-indicated | Do not invent a date, shift a fixed event implicitly or assume phase from a timer alone. |
| Plan review | Known conflicts, unknown relevant facts, or no known conflict within checked scope | These can coexist. No binary 'safe/ready' assertion from missing inputs. |
| Write operation | Local unsubmitted change (only if offered) / pending / confirmed / failed or conflict | Never report a failed/unknown write as saved; distinguish committed server revision from local draft. |
| Access | Owner / explicit authorized viewer; no access or revoked / other roles deferred | Server-authorized requests only. Offline copies and static exports cannot be universally recalled. |
| Fact status | Candidate: verified for specified source/time, estimate, stale/needs recheck, unknown | Status is contextual, not a guarantee about future real conditions. D06/D08 define scope, rights and refresh. |

## 5. Touchpoint register and channel handoffs

Touchpoint is an interaction with a person, tool, artifact or service. It is not an automatic integration requirement. TP identifiers are a catalog; a single episode may involve more than one. Keep app and non-app channels visible, including direct conversations and external sources. No precise user location, continuous GPS or social account access is required to test the core journey.

| ID | Touchpoint / channel | Candidate user exchange | What must travel across the boundary if supported | Failure / handoff condition |
|---|---|---|---|---|
| TP-01 | Personal discussion, calendar, notes | Establish dates, pace, party, constraints | Known or undecided parameters, user-defined anchors | No automatic ingestion of private calendars; manual input acceptable. |
| TP-02 | Search, blogs, creators, friends, AI | Find candidate ideas/reference | Authorized link or curated guide identity, language/context | No scraped private content; external content remains external unless rights allow. |
| TP-03 | Guide catalog and preview | Select or reject reference | Guide/version identity, relevance and review context | No match is an explicit outcome; user may leave or revise criteria. |
| TP-04 | Personal planner/editor | Create, order and alter activities | Trip identity, date/sequence, anchor, revision and persistence result | Failed/conflicting operation shown; retain unrelated confirmed state. |
| TP-05 | Practical source or place details | Check hours, approximate duration, transit/cost context | Fact source/time/status and supported locale; date/zone where needed | Unknown or stale remains visible; external confirmation when material. |
| TP-06 | Maps/navigation and transport source | Understand spatial context or open route | Supported place reference, authorized coordinates or link | Missing route/time does not block basic editor; no full navigation or live routing guarantee. |
| TP-07 | Shared view, link, chat, conversation | Agree on and communicate plan | Intended recipient/access scope, current revision if accessible, static snapshot label if offered | Revocation/denial handled; external chat/screenshot not automatically synchronized. |
| TP-08 | Current trip view | Retrieve next relevant details | Authorized current or explicitly stale representation; date/time/identity | Offline availability not guaranteed; expose last confirmed status if cache supported. |
| TP-09 | User-selected fallback | Consult own notes/screenshot or allowed export | Only information the user has rights to retain; timestamp/revision if product-generated | Do not promise ability to revoke external copies. No sensitive export by default. |
| TP-10 | Real-world observation / change | Receive change from a person/source; edit | User-selected affected activities, source/constraint recheck status, save outcome | No automatic assumption about cause, live alert or completed visit. |
| TP-11 | Account/trip access lifecycle | Close, keep, remove, revoke | Ownership and documented retention/deletion/access effects | Archive does not equal deletion; no public content by default. |
| TP-12 | Curator workflow / later publisher | Review and publish reusable content | Rights, guide provenance, version, allowed fields, approval record | Keep separate from private trip; no auto-publication, source maintenance not assumed free. |

Track channel switches only when meaningful. For a traveler using six tools successfully, the handoff itself is not a pain. If a map opens externally, record whether the traveler completes the actual retrieval job rather than treating an app click as success. Map/link availability and third-party data handling depend on D08; do not send private trip/member context to a provider unnecessarily.

## 6. Decision points and branch logic

| Decision | Actor and input | Explicit branches / outcome | Traceability |
|---|---|---|---|
| DP-01 Planning depth | Planner, goal and constraints | Structured guide / existing workflow / loose anchors / no detailed plan | JY-01; FJ-01,12; H09,11; T01,T08 |
| DP-02 Reference fit | Planner, guide preview | Use / keep browsing / no match / exit | JY-02–03; PP-01,02,16; B01; T01,T07 |
| DP-03 Create now? | Planner, authorized version | Create independent draft / continue reading / cancel; failed create is not a trip | JY-04; PP-03,15; B02,B06; T09 |
| DP-04 Dates and anchors | Planner, date status/commitments | Undated / explicitly set dates; designate fixed vs flexible; ask if ambiguous | JY-05; PP-05,06; B03; T03 |
| DP-05 Changed activity affects constraint? | Planner with service evidence | Preserve unaffected state / review proposed change / cancel; unresolved if insufficient information | JY-05,10; PP-06,13,15; O-06,13 |
| DP-06 Fact adequate for decision? | Planner, source/status | Use cautiously / confirm externally / leave unknown / remove item | JY-06,09; PP-08,09; B04; T04 |
| DP-07 Known conflict? | Planner, checked inputs | Known conflict / no known conflict in checked scope / insufficient evidence; known and unknown issues may coexist | JY-06,10; PP-07,08; O-08; T04 |
| DP-08 Share needed? | Owner, intended recipient and scope | No share / explicit grant / decline or revoke; no inherited public access | JY-07; PP-10,11; B05; T05,T09 |
| DP-09 Recipient authorized? | Service checks grant/identity | Allow specified read / deny mutation or access / return safe error; owner can change grant | JY-07–08; PP-11,15; O-11 |
| DP-10 Plan available now? | Traveler, access/network state | Current authorized result / permitted labeled cache if implemented / unavailable and fallback | JY-08; PP-12; B07; T06 |
| DP-11 Change warrants action? | Traveler, observed/reported change | No change / independently verify / adjust selected items / external alternative | JY-09–10; PP-08,13; T04,T06 |
| DP-12 Save outcome known? | Editor and service, operation and revision | Confirmed / retry safely or reconcile / conflict requires explicit decision / discard unsaved edit | JY-05,10; PP-13,15; O-06,11,13 |
| DP-13 Close or retain? | Owner, current sharing and retention policy | Keep / archive if offered / revoke / remove with explicit effects; cancel close action | JY-11; PP-11,15; O-11 |
| DP-14 Reuse/publish? | Owner or curator with rights | Private reuse if supported / no reuse / later reviewed public guide; never automatic | JY-12; PP-04,15,16; H12; T07,T09 |

DP-06 and DP-07 are not automated decisions about what a traveler should do. A service can identify a known conflict only from adequate facts within defined checks; it must not equate missing hours or route time with confirmed closure or a valid route. DP-09 is an enforced access decision, not a preference. DP-12 is required for reliable persistence but does not commit to offline edits or collaborative merging. DP-13–14 require further policy detail before implementation. When a traveler declines a suggestion, do not count that as a failure unless a predeclared task actually required that action.

## 7. Service blueprint (candidate operating model)

### 7.1 Lanes and visibility boundary

The blueprint separates customer actions, visible service responses, invisible responsibilities, supporting processes and evidence. It is a logical operating model, not a microservice diagram, an architecture decision or a staffing commitment. A single modular implementation may satisfy these responsibilities. Actor roles below are responsibilities to assign later, not named staff or verified capacity.

| Lane | Description | Example boundary |
|---|---|---|
| Traveler / planner | Goal, selection, edits, verification, sharing and deliberate exits | Makes choices, may use external tools. |
| Companion (optional) | Receives and interprets the intended plan | Not assumed to be a co-editor or app customer. |
| Frontstage | Visible guide preview, editor, access prompts, uncertainty and recovery messages | Distinguish proposed vs saved state and supported vs unavailable actions. |
| Line of visibility | Below this line, service work may be invisible but its effects and limitations are communicated | A spinner is not proof of a committed write. |
| Backstage | Authorized retrieval, version/copy, persistence, conflict checks, grant enforcement, fact-status derivation | Keep private trip separate from public guide. |
| Supporting processes | Curator review, licensed data, operations/security, release QA, research instrumentation | Do not assume live data, staffed support or new shared service. |
| Evidence and control | Test fixtures, expected state, safe operation records and measured user outcome | No production telemetry claims; minimization and consent. |

### 7.2 Blueprint: discover → create → adapt

| Lane | Discover and select (TB-01–03) | Instantiate (TB-04) | Adapt (TB-05) | Review (TB-06) |
|---|---|---|---|---|
| Traveler action | Set minimal context; browse and preview or leave | Confirm source and create a personal trip | Add/remove/reorder; set dates and anchors | Inspect facts and checks; decide whether to adjust or verify externally |
| Frontstage | Relevant guide attributes, known limitations, no-result state | Explicit progress and confirmed new private trip or actionable error | Editable representation, explicit save status, warning for destructive consequences | Show evidence source/status and specific unresolved checks; never blanket assurance |
| Backstage | Retrieve authorized guide/version; filter within actual catalog | Validate source accessibility and allowed fields, create isolated owned records, preserve provenance; prevent ambiguous duplicate creation | Authorize actor, validate ordering/date invariants, preserve unaffected fields, handle stale writes according to D06 | Evaluate only supported known constraints, retain unknowns and scope of check; invalidate affected stale assumptions |
| Support | Curator owns rights/review policy; D08 coverage | Copy policy, version and retention tests; no private fields | Persistence, date/time and edit test fixtures | Source licensing, freshness/coverage, explicit test of false positive/negative warnings |
| Handoff/data | Guide/version reference and selected context, not private history | Trip ID/owner, version reference and commit result | Current revision, relevant items and anchor choices | Fact reference/status and check result tied to applicable date/context/revision |
| Acceptance evidence | B01/O-02; no-match and successful alternatives | B02,B06/O-03,04,11; EC-03–06 | B03/O-05,06; EC-07–09,16–18 | B04/O-07–09,15; EC-10–13 |

### 7.3 Blueprint: share → retrieve → recover → close

| Lane | Share (TB-07) | Retrieve (TB-08) | Monitor/adjust (TB-09–10) | Close / optional reuse (TB-11–12) |
|---|---|---|---|---|
| Traveler action | Choose recipient and permissions, or skip | Open relevant trip detail or use fallback | Respond to an actual change, recheck and save | Retain, revoke or remove; later opt in to reviewed reuse |
| Companion action | Receive intended access, understand plan | View authorized current or permitted stale content | Check intended update; optionally communicate through existing channel | Access ends according to policy; external copies may remain |
| Frontstage | Preview scope, grant/revoke outcome; no public default | Show current/stale/unavailable status; external map handoff only if supported | Specific conflict/save/recovery state, retained edits, explicit unresolved facts | Explain consequences; distinguish archive/delete/share revocation; no automatic publish |
| Backstage | Enforce access on read/write and grants; no read-only mutation | Check access and return correct revision; cache only within agreed policy | Authorize each operation, reject/resolve stale version safely, recheck only affected data; never silently overwrite from guide | Apply retention/access policy and restrict reuse to authorized fields; rights-based source withdrawal policy |
| Support | Security review/test accounts and access matrix | Provider failure and network tests; cache/revocation threat model | Reliability and conflict tests, no dependency on AI | Privacy/deletion and content governance; publisher review separate |
| Handoff/data | Access grant and scoped current trip, not creator private data | Confirmed trip revision, status/time and next detail as applicable | Current revision, operation result, affected checks and audience | Closure decision, access result, permitted provenance/reference only |
| Acceptance evidence | B05/O-10,11; EC-14,15,19 | B07/O-12; EC-16,20,21 | B03,B04,B06,B07/O-06,08,13; EC-07–13,16–18,22 | T09/O-11; EC-19,23,24; publishing deferred |

### 7.4 Supply-side service lane (SEG-F, CJ-03; separate from planner sample)

| Step | Candidate curator responsibility | Quality / rights boundary | Downstream dependency |
|---|---|---|---|
| Curate | Select a narrow guide theme with useful scope and source references | Original/authorized inputs only; no private trip ingestion; identify coverage gaps | D08 rights and relevance; O-16 |
| Review | Distinguish editorial recommendation from externally sourced facts; document status/time | Fact-specific review, language and timezone context, no invented TTL | D06 field/status semantics; D08 feasibility |
| Publish version | Make an authorized reviewed version discoverable under own visibility rules | Stable source/version identity; immutable snapshot or equivalent traceability | D06 lifecycle and copy contract |
| Maintain | Evaluate change, correction, restriction or withdrawal | Do not silently overwrite existing user trips; honor legal/rights constraints through explicit policy | D06/D08/D11; EC-05,06 |
| Learn | Observe approved non-sensitive aggregate evidence of relevance and update effort | No creator access to individual private trip edits or travel details by default | D09 cost hypothesis, D10 measurement approval |

Curated original content is D02's pilot recommendation, not a verified supply capacity. No marketplace, payment, public upload or creator analytics implementation is approved. A product may fail because guides are not maintainable even when the traveler job is real. Keep content economics and customer demand separate.

## 8. Edge cases, failure states and recovery register

All EC rows are proposed acceptance or discovery scenarios, not observed incidents. Priority labels: **C** = critical integrity/access/correctness case if the relevant capability is implemented; any violation blocks the affected pilot/release. **F** = functional/usability behavior to validate; no population frequency implied. **D** = conditional dependency or later capability, test before making a promise. Several cases contain both an integrity guardrail and a conditional feature: the guardrail still applies when the feature exists. Severity of actual user episodes must be coded separately using D03/D04.

| ID | Trigger / controlled setup | Required service response and recovery | Expected invariant / no-go condition | Link / class |
|---|---|---|---|---|
| EC-01 | Catalog contains no guide matching relevant constraints | Explain no match; permit revise filters, browse, external/blank alternative or stop | Never silently replace with unrelated recommendation or force create | PP-01,14,16; H09,12; B01; F |
| EC-02 | Traveler only wants to read or keep a loose plan | Let preview end; do not infer intent or force account/setup beyond legitimate access need | No unrequested trip, account sharing or creation success event | PP-14; T01,T08; B08; F |
| EC-03 | Create request loses response after possible commit; user retries | Resolve outcome or safely retry without producing accidental duplicate; give confirmed trip or explicit failure | One logical intended creation; distinct deliberate copies allowed; no orphan partial trip | PP-03,15; T09; B02; C |
| EC-04 | Guide contains public content and private creator details | Copy only authorized reusable fields from identified version; exclude private bookings, identities, locations and spend | New trip private, owned independently; no sensitive fields transferred | PP-04,11,15; B02,B06; T09; C |
| EC-05 | Guide revised while previewing or after trip creation | Bind explicit copy to known allowed version or require fresh confirmation if unavailable; show later source context separately where offered | No silent change of copied content or other trip; version trace retained | PP-04,15; B06; T09; C |
| EC-06 | Source guide restricted/withdrawn after preview or copy | Deny unauthorized new retrieval/copy; communicate availability limits; apply explicit rights/retention policy to existing lawful data | Neither continue prohibited use nor silently erase unrelated personal edits; D08 policy blocker unresolved | PP-15,16; H12; T09; C/D |
| EC-07 | User shifts dates or shortens trip containing fixed event | Show affected items/anchors; preserve fixed choice unless user explicitly changes it; warn or leave conflict unresolved | No silent anchor shift, orphan item or false clear status; dated facts require recheck | PP-05,06,13; O-05,06; B03; C/F |
| EC-08 | Remove or reorder activities, including day with dependent item | Preview/confirm destructive effect if material; update ordering coherently or reject with recoverable error | No duplicates/orphan items or unintended changes to unrelated days/other trips | PP-05,06,15; B03,B06; C |
| EC-09 | Date/time undecided or trip crosses local dates/timezones | Retain undated/flexible state; ask only necessary clarifier; represent local date/time/zone when applicable | No assumed time, timezone conversion or fixed-event mutation without defined semantics | PP-05,07,09; O-01,06,08; C |
| EC-10 | Known overlapping/closed activity in controlled fixture | Show specific conflict, evidence scope and options; user edits or explicitly leaves unresolved | Known conflict not silently marked clear; warning is not guarantee of alternative | PP-07; H02,04; B04; C |
| EC-11 | Missing hours/duration/routing input; known non-conflict elsewhere | Show unknown/insufficient evidence separately; allow manual edit/external check | Unknown not zero, confirmed, closed or proof of no conflict; known non-conflict scoped | PP-07,08; O-07,08; T04; C |
| EC-12 | Source disagreeing, stale or estimate after date change | Retain source context and status; indicate recheck; avoid automatic conversion to confirmed; if resolved use traceable allowed data | No misleading certainty or date-specific obsolete fact presented as current | PP-04,08,09; B04; T04; C |
| EC-13 | Place/route provider unavailable, rate-limited, coverage missing or rights uncertain | Preserve editor; disclose unavailable map/fact, use authorized reference or manual context if possible | No invented route/time/cost or unsupported cache; do not block all editing unnecessarily | PP-08,09,12; D08; B04,B07; C/D |
| EC-14 | Viewer attempts edit, outsider guesses trip ID, or link forwarded beyond policy | Enforce authorization at resource access/mutation; return minimal safe denial; owner can review permitted sharing | No data leakage (including via metadata), unauthorized mutation or implicit public access | PP-11,15; B05; T09; C |
| EC-15 | Invitation expired, recipient cannot authenticate as required or wrong recipient chosen | Show grant state to owner; permit safe resend/revoke with explicit scope; recipient gets minimal safe explanation | No permission elevation or link bypass to reduce friction | PP-10,11; B05; T05,T09; C/F |
| EC-16 | Network drops before/during a write | Distinguish confirmed state from uncertain/unsubmitted changes; do not pretend saved; retry/reconcile under supported contract | Preserve last committed revision; no silent data loss or duplicate mutation; offline editing not promised | PP-12,13,15; B07; T06,T09; C |
| EC-17 | Owner changes same trip in two tabs/devices using stale revision | Detect conflicting write or enforce defined deterministic policy; offer reload, review/retry or discard unsaved change | No silent overwrite of protected unrelated edits; exact concurrency contract D06 | PP-06,13,15; B03,B06; T09; C |
| EC-18 | User cancels an edit or revises a proposed change | Keep previously confirmed state; distinguish cancellation from delete/save; allow undo where explicitly supported | No invisible persistent mutation or implied undo not offered | PP-06,15; O-06,11; C/F |
| EC-19 | Grant revoked or owner removes access while recipient retains link or old view | Deny future server-authorized retrieval/mutation according to policy; clearly define supported cache handling; explain static export limits | No new authorized server access after effective revocation; no promise to erase external screenshots; policy tests required | PP-11,15; O-11; T09; C |
| EC-20 | Offline traveler needs next action | If offline read approved, show permitted last-confirmed revision/time, limitations; otherwise clear unavailable state and user-controlled fallback | Do not label stale content current; no unauthorized cache or guaranteed live navigation | PP-12; B07; T06; D |
| EC-21 | Map link/place details inaccessible or cannot be interpreted in context | Provide available human-readable authorized place reference and explicit missing information; allow external tool or another choice | No fabricated route or requirement to disclose precise location; accessibility not popularity-dependent | PP-09,12; O-09,12; D08; F/D |
| EC-22 | User learns a stop is unavailable during trip; change affects group | Let user adjust selected items, recheck affected facts and show current saved revision; use existing communication channel if appropriate | No autonomous rebooking, change of other members' private data or fake notification delivery | PP-06,10,13; B03,B05,B07; T03,T05,T06; F/C |
| EC-23 | Trip canceled, closed, archived or deleted; outstanding sharing grant | Explain supported state and effects, require explicit destructive intent; apply authorized access and retention policy | No public disclosure or undocumented retention/deletion claim; restore only if offered and authorized | PP-11,15; T09; C |
| EC-24 | Owner attempts to reuse private trip as guide (later) or copy into a new trip | Separate deliberate reviewed reuse from source trip; exclude private/sensitive fields and verify rights; publication out of MVP | No automatic public publishing or transfer of private third-party data; later gate | PP-04,15,16; H12; T07,T09; C/D |

### 8.1 Recovery contract pattern (behavior level)

For any operation with persistent or privacy consequences, the service must define: initiating actor and intended object; precondition and authorization; the expected current revision or equivalent concurrency semantics; what has been committed; what remains unsaved; safe retry/reconciliation; postconditions; what evidence is visible to the user; and when the action is blocked rather than degraded. Record outcome as success, definite failure, unresolved/pending, conflict, canceled or not applicable according to the later operation contract. Do not conflate network success with transaction success. An idempotency key or equivalent mechanism is a D06/D07 implementation candidate; the invariant is avoiding accidental duplicates for the same logical operation while allowing intentionally distinct operations.

For facts and checks, explicitly scope to the inputs available and the applicable date/place/context. If provider unavailable, retain independently authored editable content and only data permitted under licensing; external recheck or clear absence is preferable to guessing. If data rights, access policy or exact fact semantics cannot be defined, hold affected capability. Critical access and privacy behavior cannot be downgraded to a soft warning. Do not expose precise travel details in error reports, telemetry, cache keys or support messages. User-facing recovery text should explain what is known and what action is available, without claiming a fix that did not happen.

### 8.2 Candidate visible recovery messages (English master, not final UX copy)

| Situation | Proposed message intent |
|---|---|
| Source changed since preview | The guide version is no longer available for this action. Review the available version before creating a new trip. |
| Source updated after copy | Your trip has not been changed. Review the source information if it matters to your plan. |
| Fact missing | Opening hours are not available for this date. Check an appropriate source before relying on this stop. |
| Known conflict | These activities overlap under the shown inputs. Adjust them or leave the conflict unresolved for later review. |
| Save outcome unknown | We could not confirm whether your change was saved. Check the current version before retrying. |
| Stale permitted cache | Showing the last saved plan available on this device; it may not include recent changes. |
| Unauthorized recipient | This trip is not available to you. Ask the owner if you believe you should have access. |
| Static export | This copy reflects the plan at export time. Later changes and access revocation do not update copies outside TripMate. |

Only display a message if the underlying state and supported recovery are real. For example, never offer cached content, retry, undo, re-invitation or an export that has not been implemented and authorized. Translate and test comprehension later; the English text is a specification example, not a finalized design system.

## 9. Opportunity mapping and priority discipline

D04's R1–R4 investigation order remains intact: R1 (relevance/assembly/adaptation setup/switching), R2 (anchors, practical facts, disruption), R3 (sharing, retrieval, isolation), R4 (supply). D05 maps opportunities to stages, jobs and tests rather than assigning unsupported scores. Critical integrity work is required when the feature is offered, irrespective of user-reported frequency. Comparative value must pass D04 SG gates; legal/privacy feasibility and correctness cannot be compensated by a high score. OP status for every row is INVESTIGATE (some include mandatory conditional guardrails); primary evidence, problem score and comparative result remain N/A.

| OP | Candidate opportunity | Journey / pain / job mapping | LG and desired outcomes | Decision test and scope |
|---|---|---|---|---|
| OP-01 | Relevant, bounded discoverability | JY-01–03; PP-01,02,16; FJ-01,02 | LG-01,10; O-01,02,16 | T01,T07; B01; compare no guide and incumbent, no marketplace |
| OP-02 | Structured preview and independent reuse | JY-03–04; PP-03,04,15; FJ-03,07; EJ-01 | LG-02,03,08; O-03,04,11 | T02,T09; B02,B06; core candidate, authorized fields only |
| OP-03 | Adapt with low rework and explicit anchors | JY-05,10; PP-05,06,13,15; FJ-04,07,10 | LG-04,08; O-05,06,13 | T03,T09; B03,B06; compare quick copy vs compact setup; no autonomous routing |
| OP-04 | Evidence-aware facts and practical checks | JY-06,09,10; PP-04,07–09; FJ-05,06 | LG-02,05,08; O-07–09,15 | T04,T07; B04; D08 data/rights gate; simple supported checks only |
| OP-05 | Bounded sharing and common understanding | JY-07,10; PP-10,11,15; FJ-08; CJ-02 | LG-06; O-10,11,15 | T05,T09; B05; conditional recipient need, mandatory authorization; no real-time editing assumption |
| OP-06 | Retrieval and practical handoff | JY-08; PP-09,12; FJ-09 | LG-07; O-09,12 | T06; B07; external navigation or permitted fallback, offline depth conditional |
| OP-07 | Selective change recovery | JY-09–10; PP-06,08,10,13,15; FJ-05,07,08,10 | LG-04–08; O-06,10,11,13 | T03–06,T09; B03–07; explicit changes, no autonomous monitoring or booking |
| OP-08 | Agency and low-friction adoption | All applicable; PP-14; FJ-12; EM-02 | LG-09; O-14,15 | T08; B08; include satisfied/incumbent/no-plan cases; no lock-in |
| OP-09 | Ownership and deliberate closure | JY-04,07,10–12; PP-11,15; FJ-07,08,11 | LG-03,06,08; O-06,11 | T09; B05,B06; lifecycle semantics required, archive/export depth pending |
| OP-10 | Sustainable curated guidance | JY-02–03,12 and curator lane; PP-16; CJ-03 | LG-10; O-16 | T07; H12; D08/D09; independent feasibility; public creator tools later |

### 9.1 Coverage crosswalk

Every D04 functional job, pain, mechanism, outcome and decision-test ID has a journey destination. The mappings are many-to-many; coverage does not validate a feature. Preserve D03 H05–H07 as comparative context questions rather than inventing segment-specific measured paths.

| D03 hypothesis | Journey focus | D04 validation link |
|---|---|---|
| H01 | JY-02,04: assembly and transfer burden | PP-02–04; T01,T02; B02 |
| H02 | JY-03–06,10: actual adaptation | PP-05–07,13,15; T01,T03,T09; B03 |
| H03 | JY-07,09–11: shared plan and change | PP-06,10,11,13; T05,T09; B05 |
| H04 | JY-04,06,09: trust and rechecking | PP-04,07,08; T04; B04 |
| H05 | JY-01–06 across A/B vs C/D with overlays | PP-01,05,08; D03 segment rubric; no assumed effect |
| H06 | JY-07–10, separate SEG-E | PP-10,11; CJ-02; T05 |
| H07 | JY-04,05,12 across repeat contexts | PP-03,05,14; T02,T08 |
| H08 | JY-03,06,08–09: local context/status | PP-08,09; T04,T07; D08 |
| H09 | JY-01–05,10–12: guide value and agency | PP-01,05,14,15; EJ-01; T01,T03,T09 |
| H10 | JY-08–10: retrieval and change | PP-12,13; T06; B07 |
| H11 | JY-01,03,04,11–12: alternative choice/switch | PP-14 and actual unmet problem; T02,T08; B08 |
| H12 | JY-02,03,12 and supply lane | PP-01,16; CJ-03; T07; D08/D09 |

A supported problem can justify a prototype candidate only after relevant D04 PG-01–04 and conceptual SG-01 review; SG-02–05 remain needed to establish comparative benefit, data feasibility, bounded effort and integrity. No new weighted rubric is introduced. Use D04 PC1–PC4 for problems and D03 C1–C6 for segments, not a new arbitrary opportunity score. If evidence favors a different wedge, update D01/D02 through review rather than expanding the product to rescue the original premise.

## 10. Scenario walkthroughs and validation design

### 10.1 Reuse D04 scenarios; add journey-oriented variants

SC-01–05 remain the canonical upstream synthetic specifications. The JS variants add journey transitions, expected conditions and recovery cases; they do not replace SC IDs or represent real travelers. D02's 3-day Kuala Lumpur setting is a controlled design fixture only. All dates, times, costs, places/constraints used in test data must be synthetic or rights-cleared with explicit fixture version; do not use real venue hours or route estimates as verified advice. No personal trip data or account credentials needed.

| ID | Parent / initial conditions | Required traveler task and service branch | Expected check / outcome |
|---|---|---|---|
| JS-01 | SC-01, SC-05; relevant and irrelevant guide, two travelers, fixed day-2 event, pace preference | Frame, explore, select or reject reference, create only if wanted, modify activities and dates | O-01–06,14; B01–03,B08; record explicit non-use separately; EC-01–09; compare equivalent start/end states |
| JS-02 | SC-02; known overlap/closure, known non-conflict, missing hours, stale fact, labeled estimate | Inspect facts, explain what can be concluded, adjust or leave unresolved; recheck affected dates | O-07–09,15; B04; EC-10–13; known vs unknown correctly distinguished, no false guarantee |
| JS-03 | SC-03; two trips from same authorized version, edit A, revise source, share with test viewer | Retrieve both copies; verify owner edits preserved, viewer sees intended scope; deny mutation, revoke and retry | O-04,06,10,11; B02,B05,B06; EC-03–06,14–15,17,19; critical integrity checks all pass before release |
| JS-04 | SC-04; network interruption or provider failure under predeclared supported contract | Retrieve needed detail or clearly unavailable fallback; attempt supported edit and recover confirmed result | O-12,13,11; B07; EC-13,16,20–21; no fake live result or implicit offline sync |
| JS-05 | SC-01,SC-04; change during trip affects one stop and a group commitment | Selectively edit, preserve unrelated anchors, review affected facts, share intended current view or use existing channel | O-06,08,10,11,13; B03–05,B07; EC-07,10–12,16–18,22; compare current workaround |
| JS-06 | SC-03,SC-05; canceled/finished trip, outstanding grant, optional future reuse | Explain access and closure effects; revoke or keep as intended; demonstrate no public publication | O-11,14; B05,B06; EC-19,23–24; no actual deletion/reuse feature promise until contract approved |

Positive paths and deliberate non-use are first-class scenarios. A participant who chooses not to create a trip because the task is already solved is not a usability failure unless the controlled task explicitly requires creating a trip and the analysis distinguishes refusal from inability. Report why they chose an alternative and whether the task outcome was achieved. Keep a separate integrity suite: a prototype may be suitable for usability testing with test data but not capable of demonstrating real server-side access, concurrency or persistence. Label those cases untested until implementation exists.

### 10.2 D02 B01–B08 benchmark crosswalk

| Benchmark | D05 transition | Candidate evidence captured |
|---|---|---|
| B01 Discover | JY-02–03 / TB-02–03 | Eligible guide found, relevance, dead end, choice to leave |
| B02 Instantiate | JY-04 / TB-04 | Required authorized fields preserved, omitted/unwanted fields, effort, confirmed copy |
| B03 Adapt | JY-05,10 / TB-05,10 | Required edits, anchor correctness, affected vs unaffected choices, assistance and effort |
| B04 Verify | JY-06,09 / TB-06,09 | Known conflicts, false warnings, unknowns, status comprehension and next decision |
| B05 Share | JY-07,11 / TB-07,11 | Intended current detail, authorization/denial/revocation results, static copy limits |
| B06 Source change | JY-04,05,09–10 / TB-04,05,09–10 | Isolation of source and sibling trip, provenance, no silent overwrite |
| B07 During travel | JY-08–10 / TB-08–10 | Retrieval and change under declared network/provider condition; confirmed save and fallback |
| B08 Compare | Entire applicable entry-to-use task | Task outcome, setup+correction effort, quality, actual alternatives and preference separately |

D02's benchmark has not been executed. Select comparator after D03 evidence and verify current region, device, version, account tier, data inputs and supported tasks. Compare matched content and constraints, counterbalanced order, equal allowed resources, report failures and assistance. Use D02's 8–12 participant formative proposal only after study approval; it is not a statistical power calculation and may be separate from D03's interviews. No fake live provider, private accounts, bookings or payments. Test the direct competitor as well as the participant's actual workflow; do not use a deliberately weak static guide baseline alone.

### 10.3 Measurement and denominator discipline

Reuse D04 O-01–16 definitions. The following is a stage-level lens for D10, not new approved KPIs. One usability result per participant × task × condition × variant; record eligibility, stage applicability, start/end, assistance, completion, elapsed seconds, errors, fixture version, raw evidence and unknown reason. For product activation, D10 must define eligible sessions and deduplicate confirmed logical creations; do not confuse preview, intent or retries with activation.

| Journey signal | Proposed measurement / decision | Guardrail |
|---|---|---|
| Discovery/relevance (O-01,02) | Correct brief constraints; elapsed to eligible guide in matched corpus; separate no-match, deliberate non-use and exits | Guide discovery is not universally applicable; do not force a choice. |
| Assembly and adaptation (O-03–06) | Required edits completed, required authorized context retained, manual actions, elapsed and unintended mutations | Include setup and correction; report failed attempts separately; faster but unusable plan is not success. |
| Fact/constraint understanding (O-07–09,15) | Correct fact/status answers, known conflicts found, false warnings, unknown cases | Correct/eligible questions with unanswered recorded; answered-only diagnostic; D10 freezes denominator. |
| Sharing (O-10,11,15) | Intended current commitment understood in applicable recipient task; critical access/copy cases pass | Not applicable for non-sharing travelers; separate companion and planner cohorts; no access bypass. |
| Retrieval/recovery (O-12,13) | Correct retrieval/adjustment by network condition; time, lost/unintended edits, unresolved constraints | Label supported online/cache contract; no fake offline success; record failed/abandoned trials. |
| Net benefit (O-14) | Matched participant task success and time, corrections, subsequent actual task choice; subjective preference separately | Report paired successful n and all failures; no adoption or retention claim from one test. |
| Content supply (O-16) | Eligible reviewed guides relative to defined pilot coverage, rights completeness and observed review/update effort | Curator sample separate; no forecast from speculative hours or conversion. |

D02's draft thresholds (80% core task success, 25% lower matched median time, 80% source comprehension, 100% applicable critical integrity cases) remain candidates for D10, not achieved results. For the time comparison use matched successful pairs, report per-user differences, all failed/censored results and rubric; do not treat a fast failure as a time saving. All applicable critical access, independent-copy and protected-data cases must pass before pilot; no weighted average offsets a failure. Do not infer actual trip completion, safety, satisfaction, retention or commercial conversion from guide views or a simulated itinerary.

### 10.4 Minimal candidate instrumentation (not production tracking)

Propose events only to support approved D10 questions. A conceptual event name is not a deployed analytics contract. Exact identifiers, event grain, deduplication, consent/notice, retention, event ordering and delivery are deferred to D07/D10/D11. Do not capture route histories, raw trip text, booking IDs, contact details, exact location, recipient identity or private content for analytics. Use opaque IDs only when appropriate and approved. Do not expose one product's data to OpsLens by default.

| Candidate event | Grain / condition | Needed fields (minimal conceptual) | Do not infer |
|---|---|---|---|
| guide_previewed | One qualifying preview interaction, eligibility defined later | anonymous/session reference if allowed, authorized guide/version, test context | Actual travel intent |
| trip_create_outcome | One logical create operation and terminal or unresolved state | operation reference, outcome, relevant source version, safe reason | Repeated delivery is additional users/trips |
| trip_edit_outcome | One logical edit operation | opaque operation/trip scope, operation type, outcome, safe revision context | User emotion or correctness of real journey |
| fact_check_presented / responded | One applicable controlled check/question or later approved interaction | check type/status, outcome category, fixture version when test | User read/understood warning merely because rendered |
| share_access_case | One authorized security test or later approved non-sensitive operational record | scenario/role, allow/deny/revoke result, reason category | Recipient identity or inferred relationships |
| retrieval_outcome | One task attempt under defined condition | task ID, condition, outcome, freshness category | Continuous location or trip completion |

Keep security audit records separate from product analytics and research evidence; don't assume these conceptual events fulfill security logging. D10 locks success metrics and event eligibility; D11 reviews retention, privacy and incident handling. No production tracking or accounts created here.

## 11. Research execution, data and observed-map promotion

### 11.1 Extend D03 fieldwork rather than repeat it

Use the existing two-round 6+6 planner interview plan, up to three targeted extras after review; aim for at least eight completed cases in the core 12 and at least two completed cases per cell. Preserve the approved scope review if recruitment varies, separate planned-only cases, and use optional SEG-E/F streams only where justified. Do not recruit in this document. D03's R0/R1 consent, recruitment and pilot prerequisites, data minimization, recording/artifact permissions and retention controls apply. Use Q01–Q17 before concept discussion. D04 JP-01–08 are conditional prompts, not an additional mandatory interview. Any added time should be piloted within the 50-minute format or explicitly approved as a follow-up.

Ask for actual temporal sequence and alternative paths, not agreement with this map. Suggested neutral prompts (optional if the original question already captures the detail): what happened immediately before/after this episode; which person made the decision; which artifact or channel changed; what was known at that time; how did the participant recognize success or failure; what did they do instead; did the same approach work elsewhere? For after-trip behavior, ask what was deliberately retained/removed or not reused, only if completed and relevant. Do not show TB labels to participants until the behavior interview is finished. If a participant declines artifacts, do not penalize or assume no evidence; mark limitations.

### 11.2 Add journey annotations to existing logical data model

No new participant database. Use D03 Participant, Index trip, Session, Episode, Evidence, Code assignment, Finding and Decision; use D04 Episode-job link, Episode-pain assessment and Coverage. Add derived annotation records with source references and catalog version. One episode may span stages; split into evidence-supported subepisodes only when warranted, or annotate primary and secondary stages without double counting. Chronology based on known order or partial order; relative time/range allowed. Never fabricate timestamps or sum overlapping retrospective durations.

| Logical record | Grain / key | Fields and validity conditions |
|---|---|---|
| Journey annotation | episode_id + journey_stage_id + map_version | primary/secondary role, phase, order relation or unknown, trigger/context, actual outcome, evidence_ids, inference flag, review state; episode FK to D03 |
| Touchpoint annotation | episode_id + touchpoint occurrence identifier | TP ID, actor role, channel/tool category, inbound/outbound artifact type, context, evidence refs, handoff success/unknown; allow repeated same TP |
| Transition annotation | trip_id + transition identifier + version | predecessor/successor episode IDs if known; decision point (if applicable), actual branch, order certainty, reason and evidence refs; no artificial complete path |
| Journey coverage | participant_id + stage_id + round | applicable/inapplicable/uncertain, assessed/not asked/declined/incomplete, completed vs planned, cluster ID, reason; stage not observed is not failure |
| Observed map finding | finding_id + revision | defined cohort/context, stage/TP/DP and job/pain links, support/contrary/mixed/neutral/unknown unique cases, evidence IDs, limitations, promotion state and reviewer |
| Candidate service scenario | scenario_id + version | source SC/B/T/O references, synthetic fixture, preconditions, branch/expected outcome, supported capabilities, test status; never primary interview evidence |

Maintain the D03 evidence type and D04 polarity vocabulary. A finding must link to an actual episode or reviewed source appropriate to its evidence type. Check consent before artifact attachment; store de-identified derivatives only, raw contacts and consent outside shared docs/Git. If a withdrawal or correction invalidates data, revise affected annotations, findings and decisions. Link participants sharing a trip; distinguish participant count from episode count and trip cluster count. A chronological map is not a funnel; travelers may repeat, skip or leave stages.

### 11.3 Blank journey episode capture sheet

```text
participant_id / trip_id / trip_cluster_id:
session_id / episode_id / map_version:
trip_status: completed | planned
phase and JY stage(s), primary / secondary:
relative order or known time basis (do not fabricate):
trigger / circumstance / goal:
actor(s) and role(s):
actual actions, channel/tool, TP occurrence(s):
DP branch or decision observed/reported (if any):
input and output artifact type (redacted or description):
what happened next / actual outcome and consequence:
workaround or satisfactory alternative:
FJ/CJ/EJ, PP and H links (only justified):
reported EM/SJ context, if stated; inference separately:
severity and applicability per D03/D04:
evidence IDs, evidence type, polarity, consent restrictions:
order uncertainty, alternate explanation, counterexample:
coder / review status:
```

### 11.4 Blank observed journey matrix (no collected records)

| Stage | Assessed / applicable participants | Supporting / contrary / mixed evidence | Outcome / consequence patterns | State |
|---|---|---|---|---|
| JY-01 Frame | N/A | None collected | Unknown | UNTESTED |
| JY-02 Explore | N/A | None collected | Unknown | UNTESTED |
| JY-03 Select | N/A | None collected | Unknown | UNTESTED |
| JY-04 Assemble | N/A | None collected | Unknown | UNTESTED |
| JY-05 Adapt | N/A | None collected | Unknown | UNTESTED |
| JY-06 Check | N/A | None collected | Unknown | UNTESTED |
| JY-07 Align | N/A | None collected | Unknown | UNTESTED |
| JY-08 Retrieve | N/A | None collected | Unknown | UNTESTED |
| JY-09 Monitor | N/A | None collected | Unknown | UNTESTED |
| JY-10 Adjust | N/A | None collected | Unknown | UNTESTED |
| JY-11 Close | N/A | None collected | Unknown | UNTESTED |
| JY-12 Reuse | N/A | None collected | Unknown | UNTESTED |

### 11.5 Synthesis and review procedure

1. Approve recruitment, consent, storage, pilot protocol and coding definitions before fieldwork; retain D03 privacy decisions and record deviations. Conduct the behavior interview before concept prompts.
2. Reconstruct each actual index-trip path with explicit chronology uncertainty. Preserve relevant successes, non-use, external workflows, interruptions and branches. Annotate D04 jobs/pains and evidence polarity; mark applicability separately from missingness.
3. Check IDs, consent, stage coverage, linked trips, actual/planned separation, contradictory reports and alternate explanations. Do not collapse multiple personas into a fictional journey. Review a varied subset with another authorized reviewer if available; otherwise re-code selected cases and document single-researcher limitation (D03/D04).
4. After each round compare within context and across SEG-A–D only where evidence is comparable; use separate SEG-E/F views. Report assessed applicable participant counts and independent trip clusters, not percentages generalized to a population. Do not add episode counts as distinct users. Review cases where the problem was absent or the incumbent worked.
5. Produce an observed map v0.2 only when evidence supports the relevant stage transitions and claims. Show evidence links, sample/context, unresolved gaps and counterexamples. Apply D04 promotion rules per finding, not a blanket promotion of the entire map. An unobserved stage remains visibly unknown.
6. Use D03 segment gates and D04 materiality/solution gates to decide which opportunities deserve prototype comparison. If the desired job differs from EJ-01, reconsider the wedge. If existing alternatives solve it, keep them as legitimate outcomes rather than forcing a new feature.
7. Execute approved D02/D10 matched tests, update To-Be behavior based on results and hold affected capability for rights/privacy/critical correctness failures. Keep original v0.1 hypotheses as traceable baseline; record proposed changes and evidence rather than silently rewriting the charter.

## 12. Dependencies, risk and downstream handoff

### 12.1 Explicit D06 product-model decisions

D06 should turn the blueprint and edge cases into a conceptual object/state and permission contract, not simply a UI feature list. The following are requested decisions, not frozen schema fields.

| Contract area | Required clarification | D05 traceability / minimum invariant |
|---|---|---|
| Guide/version and availability | Version identity, publish/restrict/withdraw rules, copy eligibility and lawful retention | TB-02–04, EC-04–06; independent authorized version provenance |
| Trip copy and ownership | Allowed copy fields, owner identity, no inherited grants, duplicate operation semantics | TB-04, EC-03–06; separate trips/source; no private fields |
| Itinerary and time | Day/item order, undated draft, explicit local time/zone, flexible/fixed anchors, day removal/date change | TB-01,05,10, EC-07–09; no silent unintended anchor shifts |
| Persistence and edits | Revision/concurrency, commit/unknown/failure, safe retry/cancel; offline edit boundary | TB-05,10, EC-03,16–18; no lost committed state or false save claim |
| Fact and check model | Editorial vs fact, source/time/status, applicable context, known conflict/no-known-conflict/unknown scope, recheck semantics | TB-06,09, EC-10–13; unknown never invented or treated as feasibility |
| Sharing and access | Owner/viewer allowed actions, invite/expiry/revoke, mutation checks, recipient identity, static snapshot/cache limits | TB-07–08,11, EC-14–15,19–20,23; private default and server enforcement |
| Retention/closure | Archive/delete/revoke interactions, source withdrawal and legal obligations; later sanitized reuse | TB-11–12, EC-06,19,23–24; no automatic public publication |
| External handoff/fallback | What plan details and authorized place refs can be retrieved without provider; supported offline read, if any | TB-08, EC-13,16,20–21; no fake live/offline support |

D06 does not get permission to select a vendor or implement a permanent stack. If a proposed control requires significant scope, define the safe minimum, then evaluate benefit/cost in D07/D08/D10; never weaken critical access or isolation simply to shrink MVP. No live editing, automatic merge, precise GPS tracking, booking or AI dependency is introduced by this table.

### 12.2 Downstream work packages

| Destination | D05 input | Requested output / blocking condition |
|---|---|---|
| D03-D04 validation | Stage/branch coverage, episode annotations, negative cases, OP links | Real evidence and revised findings; no fabricated ratings; D03/D04 gates remain separate |
| D06 | TB, DP, blueprint, EC, JS, dimensions and §12.1 | Guide/trip/version/itinerary/access/fact and operation contracts, transition rules, edge-case acceptance; open decisions explicit |
| D07 | OP mapping and scope classification | Dependency-aware candidate feature architecture and alternatives, link to supported jobs and outcomes, minimal vertical slice |
| D08 | TP-02,05,06,08,09,12; EC-06,09–13,20–21 | Rights, coverage, freshness/cost, source withdrawal, data/cache/privacy and mapping fallback; hold unverified claims |
| D09 | Content supply lane, O-16 and OP-08/10 | Test curation costs, actual alternatives and willingness to pay separately; no pricing decision from lifecycle map |
| D10 | JS/SC/B/T/O crosswalk, metrics, integrity cases | Freeze MVP, supported network behavior, acceptance thresholds and fair comparator; evidence-based scope and release tests |
| D11 | EC risks, data handling, operational obligations | Threat/failure review, accountable roles, mitigation, tests and residual risk; critical rights/privacy/consistency blockers |
| D12 | Decision register, source versions, missing observations | Explicit review of provisional scope and updated evidence; hold or narrow where gates unknown; version amendments |

### 12.3 Journey risk additions (qualitative proposals, not realized incidents)

| ID | Risk | Mitigation and trigger for escalation |
|---|---|---|
| JR-01 | Linear map biases interview or excludes spontaneous planners | Behavior-first chronology, explicit skip/non-use/positive paths, D03/D04 negative-case review. |
| JR-02 | Treat hypothetical map as actual journey | HYP labels, blank evidence matrix, no invented sentiment or participant counts; version observed maps separately. |
| JR-03 | Copy-first solution ignores strong incumbent | B01–03/B08 against relevant comparator; retire/narrow EJ-01 if T01/T08 fail. |
| JR-04 | False feasibility from unknown/stale inputs | EC-09–13, supported checks only; D06/D08 fact and refresh contract; T04. |
| JR-05 | Lost edits, partial copy or silent source change | EC-03–08,16–18; D06 atomic/equivalent persistence and concurrency semantics; T09 blocks release. |
| JR-06 | Unauthorized sharing, metadata or retained-cache exposure | EC-04,14–15,19–20,23–24; server-side auth, scoped data, retention and revocation threat model. |
| JR-07 | During-trip experience exceeds offline/provider support | Declare supported contract, compare fallback, EC-13,16,20–21; no false live claims. |
| JR-08 | Unmaintainable content or rights restriction | Separate curator research, D08 rights and coverage, explicit withdrawal policy, narrow corpus/hold as needed. |
| JR-09 | Phase expansion into booking, expense, tracking, publication | D01 scope, explicit later tier, D07/D10 review; no feature addition from a single request. |
| JR-10 | Journey analytics exposes private travel or overstates progress | Minimal event design, consent/retention, separate metrics and audit, no location or raw content; D10/D11. |
| JR-11 | Accessibility, language or device constraints hidden by sample | Ask and accommodate in D03, test applicable critical interactions, include limitations rather than inferring from nationality. |

### 12.4 Decision register

| Decision ID | Proposed status | Rationale / remaining evidence |
|---|---|---|
| D05-DEC01 | Recommend | Test continuity of one traveler-owned plan across lifecycle; before-travel wedge first; verify relevance through D03/T01. |
| D05-DEC02 | Recommend | Use 12 local stages with non-linear branches and non-use outcomes; observed maps only from actual evidence. |
| D05-DEC03 | Carry forward | Preserve source version, independent copy, private default, explicit access and no silent overwrite as integrity constraints. |
| D05-DEC04 | Propose | Separate timing, review quality, persistence and access state dimensions; D06 defines exact contract. |
| D05-DEC05 | Propose | Bounded retrieval/adjustment; no default offline sync, live monitoring or collaborative editing promise; D08/D10 determine depth. |
| D05-DEC06 | Propose | Use EC-01–24 and JS-01–06 as synthetic coverage register; engineering and user tests remain unexecuted. |
| D05-DEC07 | Carry forward | No public publishing, bookings, expenses, AI, marketplace or journal dependency in initial wedge; after-trip depth pending. |
| D05-DEC08 | Propose | Add annotations to D03/D04 research model, not new participant system; no production tracking approved. |

All decisions are working proposals or inherited constraints for review. No priority shift from OpsLens, target winner, product stack, launch market, schedule, provider or pricing is approved here. D01–D04 remain unchanged.

## 13. Exit criteria and completion record

| Gate | Acceptance evidence | Current status |
|---|---|---|
| D05-SPEC-01 | Directly reconcile D01–D04 and preserve ID crosswalk | Draft specification complete; source identity recorded below |
| D05-SPEC-02 | As-Is hypothesis distinct from To-Be; before/during/after, success/negative paths, optional roles | Draft complete |
| D05-SPEC-03 | Touchpoints, decisions, service lanes, edge/recovery cases and opportunity mappings | Draft complete; not tested |
| D05-SPEC-04 | Scenario/measurement design, blank evidence capture and downstream contracts | Draft complete; pending owner review |
| D05-VAL-01 | D03 fieldwork executed with consent and adequate coverage; actual episode records | NOT STARTED in available evidence; no participant findings |
| D05-VAL-02 | Evidence-linked observed map with applicable stage coverage, negative cases, role/context and uncertainty | UNKNOWN / pending fieldwork |
| D05-VAL-03 | Materiality and segment decisions grounded in D03/D04 gates, relevant comparator selected | UNKNOWN |
| D05-VAL-04 | Target journey evaluated against actual alternatives and supported data/operation constraints | UNKNOWN; D06–D10 dependencies |
| D05-REL-01 | Applicable critical integrity and data-rights cases pass on implementation | NOT TESTED; not a Discovery draft exit |

**Current disposition:** D05 specification drafted, empirical validation pending. D06 may proceed as a provisional conceptual product-model exercise with the explicit caveat that user evidence, comparator testing and provider feasibility remain open. Formal MVP scope and any pilot release require D10/D11/D12 review and applicable gates. Progress may be counted as five of twelve drafted Discovery artifacts, not as 41.7% empirical validation or implementation. Do not label the Phase 0 evidence gates complete based on document count.

## 14. Source register and reproducibility

The exact four local predecessor Markdown files were reopened for this task. Internal references point to the documents and sections, not a new external fact check. D02's secondary-source register and D03/D04 method references remain the source of inherited public research; no current market statistics, competitor features, external methodology claims or real travel facts were newly introduced or reverified. The specification is an original proposed synthesis of those documents. No interview, repository, competitor execution, data provider integration or product implementation was inspected as evidence for a completed journey.

| Ref | Document (relative repository link) | Sections used | SHA-256 of inspected version |
|---|---|---|---|
| I01 | [TRIP-D01 Product Charter v0.1](TRIP-D01_Product_Charter_v0.1.md) | §§2–10: vision, hypotheses, mechanism, scope, principles and governance | a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4 |
| I02 | [TRIP-D02 Market & Competitor Research v0.1](TRIP-D02_Market_Competitor_Research_v0.1.md) | §§3–10: documented competition, baseline, B01–08, proposed Living Guide v0.2, validation and risks | 9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689 |
| I03 | [TRIP-D03 Target Users & Personas v0.1](TRIP-D03_Target_Users_and_Personas_v0.1.md) | §§1–12: evidence taxonomy, segments, H01–12, research design, Q01–17, privacy, codebook, rubric and handoff | c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd |
| I04 | [TRIP-D04 User Problems & JTBD v0.1](TRIP-D04_User_Problems_and_JTBD_v0.1.md) | §§1–12: CJ/EJ, FJ/EM/SJ, JM, PP/O, H/T, PG/SG, LG and SC contracts | f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b |

Place D05 alongside D01–D04 in `docs/00-discovery/` when a repository exists. Relative predecessor links assume that location; no repository has been created or modified here. Mermaid is optional rendering support; the stage table and prose remain authoritative in plain Markdown. The IDs, tables and diagrams are design/research specifications, not empirical datasets. Preserve this version and hashes; future research updates should explicitly identify changed source versions and support decisions with consented evidence references.
