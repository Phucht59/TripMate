# TripMate | Product Vision & Charter

| Field | Value |
|---|---|
| Artifact ID | TRIP-D01 |
| Version | 0.1 |
| Date | 2026-11-29 |
| Workstream | TRIP / Phuc's Ecosystem |
| Phase | 0 - Product Discovery |
| Status | Draft; direction and assumptions pending review |
| Predecessor | Ecosystem Foundation v0.1, sections 1, 3, 5, 7-9 |
| Successor | TRIP-D02 - Market & Competitor Research |

## 1. Executive intent

TripMate is a consumer travel product whose initial purpose is to turn reusable travel guidance into a personal, editable and shareable trip. Its long-term ambition is to support travelers before, during and after a journey. Living Guide is the initial product mechanism, not a commitment to launch all travel-related capabilities at once.

## 2. Vision, mission and positioning

**Vision:** Help travelers turn inspiration into real-world experiences with less planning friction and greater confidence.

**Mission:** Connect trustworthy travel guidance, personal planning and trip execution in a coherent experience, while keeping travelers in control of their decisions.

**Positioning hypothesis:** For independent travelers who want a flexible plan without starting from a blank page, TripMate is a travel companion that turns a reusable guide into their own trip, unlike a static guide that must be manually transferred into a separate planning workflow. This is a proposed value proposition, not a verified claim of market uniqueness.

**Working brand line:** Discover more. Plan less. Experience better. Branding and naming are not legally or commercially validated in this charter.

## 3. Problem hypotheses

| ID | Hypothesis | Intended outcome |
|---|---|---|
| PH-01 | Travelers gather useful information from disconnected sources and manually assemble it into a plan. | Reduce repetitive transfer and organization. |
| PH-02 | A static itinerary is difficult to adapt to dates, pace and preferences. | Make a guide reusable without removing personal control. |
| PH-03 | Plans change during travel and shared copies can become inconsistent. | Make itinerary editing and controlled sharing reliable. |
| PH-04 | Travelers struggle to distinguish current, verified information from estimates or outdated recommendations. | Preserve provenance, freshness and uncertainty where relevant. |

These hypotheses have not been validated through interviews, observed behavior or comparative testing. A personal travel scenario may help discover edge cases but does not establish market demand.

## 4. Target audience and jobs to be done

Primary segment hypothesis: independent leisure travelers planning short or multi-day city trips, alone or with a small group, who prefer flexibility over a fixed tour. Vietnamese travelers visiting Southeast Asian cities are a candidate initial recruitment and content segment, not a permanent geographic restriction. Segment, trip duration, language and market must be tested in TRIP-D02 through D05.

Secondary candidates: experienced itinerary creators and travel companions who need to view or coordinate a plan. Travel agencies, business travel managers and professional tour operators are outside initial discovery scope.

**Primary job:** When I find a useful travel itinerary, help me adapt it into a plan I can actually use, so I spend less time reorganizing information and can travel at my own pace.

Supporting jobs: discover a relevant guide; understand the proposed itinerary; adjust it to my needs; share a consistent plan with intended people; access the plan while traveling. The relative importance of these jobs remains unknown.

## 5. Core value and product mechanism

The Living Guide is a reusable, structured travel artifact. A Trip is a separate user-owned planning object instantiated from a guide. A trip has its own itinerary and access policy. The source guide is not the user's trip.

Core journey: discover a guide -> inspect its itinerary -> create an independent trip -> edit ordered itinerary items -> share with intended people -> use the plan while traveling.

Proposed lifecycle:
- A guide is authored and published under its own ownership and visibility rules.
- Creating a trip copies the applicable guide content into an independent itinerary and records source provenance, preferably including a guide version identifier.
- User edits affect the trip only. Later guide changes must not silently overwrite the trip.
- Sharing is private by default; intended recipients receive only the permissions authorized by the trip owner. Exact roles, invitations, revocation and conflict semantics are defined later.
- Potential later loop: a traveler may choose to publish a new guide from a completed trip after reviewing content and removing private information. No automatic publication.

This mechanism is a product hypothesis. Its value must be tested against a blank itinerary and a realistic existing workflow, including products that already support itinerary copying.

## 6. Product scope and boundaries

| Capability | Initial MVP candidate | Later / excluded from MVP |
|---|---|---|
| Guide discovery | Curated guides and basic search/browse | Public creator marketplace and advanced ranking |
| Guide-to-trip | Create independent, editable trip from a guide | Automatic merging of later guide revisions |
| Itinerary | Day-based ordered items; add, edit, remove and reorder | Advanced route optimization and autonomous replanning |
| Place information | Basic place references; map view subject to licensing/feasibility | Live transport, booking or comprehensive coverage |
| Sharing | Explicit, access-controlled sharing; minimal permission model | Real-time multi-user conflict resolution |
| Financial tools | None required for core validation | Expenses, multi-currency, settlement |
| AI | No AI dependency in the core workflow | Landmark recognition, recommendations, assistants |
| Post-trip | No public publishing required in MVP | Journal, community guides, creator tools |

MVP scope is provisional until TRIP-D10. The product will not initially become an online travel agency, payment intermediary, social network, or all-purpose travel assistant.

## 7. Product principles and guardrails

1. Travel utility first: each feature must help a meaningful traveler job.
2. Structured guidance rather than static content alone: preserve editability and usability.
3. Traveler agency: suggestions are editable; do not imply a generated plan is guaranteed feasible.
4. Trust and provenance: record source, data freshness and uncertainty; distinguish estimates from confirmed facts.
5. Privacy by default: separate guide visibility from trip access; do not expose personal trip data or locations without permission.
6. Graceful degradation: the core planning workflow must not depend on an AI model. Evaluate offline and provider-failure behavior before choosing implementation scope.
7. Sustainable content and data: verify licensing, provider terms, attribution, refresh responsibilities and cost before relying on third-party data.
8. Progressive complexity: prioritize a small, usable vertical slice and add modules only when evidence supports them.

## 8. Success and validation approach

Candidate primary outcome: a traveler can turn a guide into a usable personal trip with less effort than their current workflow. A trip being created is not sufficient evidence of user value.

| Signal | Draft measurement | Interpretation |
|---|---|---|
| Guide-to-trip conversion | Eligible guide-view sessions that create a trip / eligible guide-view sessions | Interest in the mechanism, not actual trip quality |
| Core task success | Test participants who independently create, meaningfully edit and retrieve/share a trip as instructed / participants attempting the task | Usability of the complete workflow |
| Planning effort | Time and manual steps for a matched planning task, compared with a baseline workflow | Friction reduction |
| Plan usefulness | Structured feedback on whether a plan is usable, and what still needs to be changed | Perceived value and missing information |
| Trip integrity | Passing cases for source-copy isolation, ordering, persistence and authorized access / applicable test cases | Correctness and privacy guardrail |

Metric definitions and thresholds are preliminary and will be finalized in D10 after discovery. A pilot should record individual task outcomes and qualitative failures; small samples should not be generalized into market-wide claims. No commercial traction or validated product-market fit is claimed.

## 9. Risks and open decisions

| Risk / uncertainty | Discovery or mitigation |
|---|---|
| Existing products already solve guide reuse well | Benchmark complete tasks and compare actual user workflows in D02. |
| Content supply, freshness or rights are insufficient | Evaluate curation, versioning, licensing and API feasibility in D06/D08. |
| Broad target audience weakens the value proposition | Recruit and compare candidate users in D03-D05. |
| Trip changes or unauthorized sharing damage trust | Specify ownership, version isolation and access rules in D06; test at MVP release. |
| Offline, routing or API costs exceed constraints | Validate real usage needs, provider terms, cost and client trade-offs before stack selection. |
| Scope expands into bookings, social features and AI prematurely | Enforce the MVP boundary and phase gates. |

Open decisions: initial market and language, curated guide supply model, mobile versus responsive web, map and place provider, offline depth, collaboration permissions, monetization, measurable acceptance thresholds, delivery budget and timeline. None is frozen here.

## 10. Ecosystem relationship and governance

TripMate is a distinct B2C product. OpsLens remains a separate B2B workstream. Reuse engineering conventions, not shared user data or infrastructure by default. The Landmark Recognition research track can be evaluated separately and integrated only after a validated TripMate use case and sufficient model evidence. Do not use AI or analytics as a substitute for validated traveler value. The ecosystem's proposed one-major-implementation-track policy is not changed by this discovery charter.

Proposed release gates: validated product definition -> prototype and usability evidence -> engineering foundation -> tested guide-to-trip MVP -> pilot and release decision -> evidence-based expansions. No implementation or release dates are committed before scope and capacity review.

## 11. D01 exit record

- Defined: purpose, vision, mission, positioning hypothesis, target hypothesis, core journey, initial boundary, product principles, success signals and material risks.
- Preserved from foundation: Living Guide, independent trip copy, editable itinerary, controlled sharing, deferred expenses and landmark recognition.
- Proposed in this charter: initial segment, positioning, optional provenance/version detail, measurement candidates and governance details.
- Pending: user review; competitor and market research; user evidence; data and API feasibility; final MVP scope and stack.

D01 delivery status: draft artifact produced, not approved or validated. D02 can begin without treating the hypotheses as settled facts. The charter should be revised after D02-D05 evidence and finalized during Phase 0 review.

## Source basis

Phuc's Ecosystem | Foundation v0.1 (2026-11-27), especially sections 1, 3, 5, 7-9; TripMate Product Development Plan v0.1 (conversation, 2026-11-29). This charter is an internal planning artifact, not a market research report. No external competitor audit, customer interview, repository inspection, deployment or trademark check was performed for D01.
