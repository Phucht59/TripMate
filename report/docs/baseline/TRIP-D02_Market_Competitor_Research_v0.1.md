# TripMate | Market & Competitor Research

| Field | Value |
|---|---|
| Artifact ID | TRIP-D02 |
| Version | 0.1 |
| Research cutoff | 2026-11-29 |
| Workstream | TRIP / Phuc's Ecosystem |
| Phase | 0 - Product Discovery |
| Status | Desk research delivered; hands-on benchmark, primary user validation and approval pending |
| Predecessor | TRIP-D01 Product Vision & Charter v0.1; Ecosystem Foundation v0.1 |
| Downstream | TRIP-D03 through D12 |
| Decision recommendation | Continue discovery; revise positioning; do not freeze the MVP or begin major implementation |

## Executive summary

**Living Guide is a valid product mechanism, but it is not a unique competitive advantage.** Mindtrip converts published guides into trips; Stippl supports creator itineraries and copies shared trips into another account; TripSet and Wanderlust offer full itinerary cloning; mapv.io explicitly documents independent clones and date-specific practical checks. Even Vietnam's Tripical announced copying free itineraries in its older Android listing. [S07-S09, S13-S14, S18-S22, S24] The original D01 hypothesis must therefore be tested against established implementations, not only static blogs.

There is a relevant market context, not yet a quantified addressable market. UN Tourism reports 1.544 billion provisional international arrivals in 2025. Vietnam recorded 6.7 million outbound citizen departures in 2025 (+26.4% YoY) and approximately 4.3 million in the first nine months of 2026 (-21.2% YoY). Agoda's November 2026 survey of 3,395 travelers across 11 Asian markets reports Vietnamese AI planning use rising from 30% to 63%. [S01-S04] These are different populations and measures; none establishes demand, willingness to pay or a count of TripMate customers.

Recommend a narrow initial hypothesis: **a Vietnamese-first, evidence-aware, editable city-trip starter for independent travelers taking short trips within Southeast Asia.** Compete on the outcome of getting from a relevant guide to a feasible, understood, personally controlled plan with fewer manual corrections, not on one-click copy, AI, language, or the breadth of an all-in-one platform. Feasibility checks and sourced guides are already marketed by competitors; their combination is a testable wedge, not a demonstrated market gap.

Keep the existing guide/trip separation, independent edits, and access control as non-negotiable integrity contracts. Investigate versioned guide provenance, practical local content, explicit uncertainty, and simple date/pace adaptation. Recruit users before choosing the exact segment, platform, map provider, AI capability, monetization or stack. If users prefer incumbents or do not experience a measurable benefit, narrow or reconsider the Living Guide proposition rather than adding unrelated modules.

## 1. Research scope and method

### 1.1 Questions and decisions

- RQ1: What external evidence supports a relevant travel-planning context, especially in Vietnam and Southeast Asia?
- RQ2: Which direct products already cover the Living Guide workflow, and which adjacent products substitute for individual jobs?
- RQ3: What can be inferred from documented UX flows, features, business models and content supply mechanisms?
- RQ4: Which D01 assumptions survive the competitor evidence, and what must change?
- RQ5: What primary research and implementation constraints should D03-D12 investigate?

### 1.2 Method and evidence quality

This is a purposive desktop research study, not an exhaustive census or a statistically representative consumer survey. The reviewed sample prioritizes direct guide-to-trip products, Vietnamese alternatives, broad trip planners and adjacent tools. Sources are public official product pages, support documentation, app-store listings, government data, a commercial survey and one illustrative community discussion. The evidence cutoff is the report date; dynamic pages can change. Source dates are recorded when available; undated pages are access-dated. Web-indexed extracts are used where full-page retrieval was unavailable. No source repository, authenticated account, installed app, paid subscription or live product workflow was tested. No competitor feature quality, latency, reliability, conversion or revenue was independently measured.

Evidence conventions:

| Code | Meaning |
|---|---|
| D | Documented by a reviewed provider page, help article, or store listing; not independently executed |
| P | Partial/related documented functionality; exact requested behavior not established |
| ? | Not established in reviewed material; never interpreted as absent |
| H | Hypothesis or recommended product decision; needs validation |

Official market counts have high relevance for the defined population only. Vendor surveys are directional and may be commercially motivated; survey wording, sampling and weighting matter. Product documentation is stronger for stated functionality than for actual task performance. A Reddit post is anecdotal and is not evidence of prevalence. Prices are published snapshots, not checkout quotes, and geographic taxes, currency, tiers and billing conditions can differ.

Internal basis: `TRIP-D01_Product_Charter_v0.1.md`, especially sections 2-9; `phucs-ecosystem-foundation-v0.1.md`, especially sections 3, 5 and 7. These are planning inputs, not market proof. No project priority override is implied.

## 2. Market context and demand signals

### 2.1 Observed market context

| Metric | Period / population | Published observation | Interpretation and limit |
|---|---|---:|---|
| International tourist arrivals | Global, 2025 | 1.544 billion, provisional | Broad travel volume, not unique users or app demand. [S01] |
| Outbound Vietnamese people | Vietnam, calendar 2025 | 6.7 million; +26.4% YoY | Departure count, not unique leisure travelers or SEA city trips. [S02] |
| Outbound Vietnamese citizens | Vietnam, Jan-Sep 2026 | 4.3 million; -21.2% YoY | Same-period comparison reported by NSO; do not compare directly to full-year 2025. [S03] |
| AI use in trip planning | Agoda surveyed Vietnamese travelers, 2025 / 2026 | 30% / 63% | Survey-reported use, not product adoption or population prevalence. [S04] |
| AI use in trip planning | Agoda surveyed travelers across 11 Asian markets, 2025 / 2026 | 33% / 53% | Regional survey comparison, not a census. [S04] |
| Preference for booking hotels themselves | Agoda 2026 survey respondents | 57% | Supports testing human control; does not imply refusal of all AI. [S04] |
| Lower travel costs would help travel more | Agoda 2026 survey respondents | 45% | Regional value sensitivity, not willingness to pay for software. [S04] |

The most recent Agoda survey was fielded in September-October 2026 (3,395 total respondents from 11 Asian markets); Vietnam-specific sample size and weighting were not established in the retrieved release. Visa's June 2026 Global Travel Intentions release reports over 47,000 respondents globally, over 17,000 in APAC and over 1,000 from Vietnam, with a directional emphasis on flexibility, deliberate planning and confidence. [S05] These separate commercial studies motivate research, not a precise estimate of pain or adoption. Do not conflate AI intent with usage or combine separate surveys into a trend series.

### 2.2 Addressable market: intentionally not estimated

Tourist arrivals, border departures, software accounts, itineraries and paid subscriptions have different grains. There is insufficient evidence for a credible numerical TAM/SAM/SOM, and total travel spending would be an inappropriate software revenue TAM. D09 should build a bottom-up opportunity model once these inputs exist:

- Annual unique Vietnamese leisure travelers taking relevant independent city trips (not border departures).
- Share with a meaningful guide-to-plan job, digitally reachable and willing to use an additional planning tool.
- Annual relevant trips per traveler, activation, usage and paid conversion; avoid multiplying person and trip denominators twice.
- If monetized via a subscription: eligible unique users x adoption x paid share x net annual revenue per payer. If per-trip: eligible trip opportunities x activation x purchase rate x net price. Use distinct cohorts for add-on revenue and avoid double counting.
- SOM must reflect acquisition reach, guide coverage, content operating capacity and measured funnel performance; it is not an arbitrary percentage of global tourism.

No input values or revenue forecasts are frozen. A future model should use low/base/high sensitivity, explicit geography and survey sampling limitations. Acquire outbound leisure-specific destination statistics if available and validate segment frequency and willingness to pay directly.

### 2.3 Candidate initial segments

| Segment hypothesis | Why investigate | Counter-risk | Proposed decision |
|---|---|---|---|
| Vietnam-based independent leisure travelers, 3-7 day urban SEA trips | Concrete, repeatable content structure; local language, cost, transit and travel-day constraints can matter | Incumbents and ordinary maps may already suffice; seasonality and different travel styles | Primary recruitment hypothesis, not approved market |
| Small friend groups, 2-4 people | Shared plan and trade-offs can be observed; future expense needs | Collaboration and settlement broaden scope substantially | Include subgroup in discovery; no real-time editing commitment |
| Repeat independent travelers | Have a strong baseline workflow and can assess switching friction | Existing tool loyalty, preference for starting from scratch | Include as comparison group |
| First/occasional outbound travelers | May value concrete transport and practical guidance | Safety/visa reliance, high content maintenance, less frequent use | Include subgroup; no guarantees or automated legal advice |
| Travel creators | Potential content and distribution supply | Marketplace cold start, rights and creator economics | Interview separately; curated supply first |

Start with Kuala Lumpur and Singapore as candidate content testbeds (not exclusive launch markets); a short single-city guide is the initial benchmark, with a cross-city trip as a later stress case. This follows the project's existing travel scenario, not evidence of relative city-market demand. D03 should confirm where participants actually plan to travel.

## 3. Competitive landscape

### 3.1 Sampling and classification

Direct rivals solve the same job: turn published travel knowledge or another person's itinerary into a plan that the traveler can change. Broad planners compete for the whole trip workflow. Adjacent tools compete for an individual job. The classification concerns job overlap, not business size, market share or a ranked quality score.

| Product | Competitive role | Documented overlap | Implication |
|---|---|---|---|
| Mindtrip | Direct: guide-to-trip and AI companion | Interactive creator guides, trip creation, maps, editing, collaboration, bookings [S07-S09] | Nearly matches original vision; do not compete on feature breadth |
| Stippl | Direct: full-lifecycle planner | Creator trips, shared-trip copying, day/route planning, expenses, journal [S11-S14] | Copying, multi-city travel and post-trip loop are not unique |
| Wanderlog | Direct/broad planner | Guides, one-click place addition, itinerary/map, editing and collaboration; published day guides with start-planning CTA [S15-S17] | Core planning baseline; test whole-guide instantiation, not assume it absent |
| mapv.io | Direct: practicality and independent cloning | Public-trip clone, time/route/booking checks, stale data warnings [S18-S19] | Strongest comparator for feasible itinerary hypothesis |
| Wanderlust | Direct: sourced guides and cloning | Sourced city guides, three-day starter itinerary, editable public-trip copies [S20] | Content provenance plus copy is already marketed |
| TripSet | Direct: traveler-authored itinerary reuse | Full itinerary clone, independent ownership, group editing, export [S21-S22] | The independent-copy integrity rule is explicitly already described |
| JRNEY | Direct: creator routes and AI planning | Copy published itinerary, editable days and timings, map [S23] | Copy plus AI is not sufficient differentiation |
| Tripical | Local direct/adjacent | Older Android release describes free itinerary copy; newer iOS Pin n' Trip describes saved pins, AI and shared trips [S24-S26] | Vietnamese-first and copy are not unique; exact current cross-platform parity unverified |
| TripUp | Local broad planner | Vietnamese group planning, templates, AI, VND expenses, settlement [S27-S28] | Group travel and localization are competitive spaces |
| Polarsteps | Adjacent lifecycle / broad planning | Explore guides, add destination as planned step, AI destination suggestions, travel books [S29-S31] | Strong post-trip inspiration and memory loop |
| TripIt | Adjacent: reservation logistics | Auto-import confirmations, itinerary, sharing, offline access, alerts [S32] | Focused practical utility can justify paid tiers |
| Google Maps | Adjacent/default substitute | Save, share, follow and collaboratively edit place lists [S33] | Familiar low-friction place collection; integrate outbound navigation rather than replace it |
| Splitwise | Adjacent: expense settlement | Group expense workflow; Pro includes currency conversion and receipt handling [S34] | Later feature requires correct ledger and settlement rules, not just UI |

Additional product Watchlist: Visit Vietnam and NAVI Trip market AI-supported local travel planning; NAVI markets real-cost estimates, a travel mode and replanning. [S35-S36] They are useful regional research candidates, not evidence of successful execution or active user counts.

### 3.2 Feature evidence matrix - core workflow

D = documented; P = partial or related; ? = not established. Whole-copy requires documented reuse of a guide or published/shared trip as a new trip, not merely adding places or following a list. Independent-copy semantics require an explicit separation statement, or documentation that the copy is created in the recipient's account (P for account copy without an explicit later-update policy). The matrix does not certify implementation behavior.

| Product | Published/curated guide or public trip | Whole reusable plan | Separate copy semantics | Day/ordered editing | Map | Sharing/collaboration |
|---|---|---|---|---|---|---|
| Mindtrip [S07-S09] | D | D | ? | D | D | D |
| Stippl [S11-S14] | D | D | P | D | D | D |
| Wanderlog [S15-S17] | D | P | ? | D | D | D |
| mapv.io [S18-S19] | D | D | D | D | D | D |
| Wanderlust [S20] | D | D | P | D | P | D |
| TripSet [S21-S22] | D | D | D | D | D | D |
| JRNEY [S23] | D | D | ? | D | D | ? |
| Tripical [S24-S26] | D (older Android) | D (older Android) | P (older Android) | D (iOS) | D | D (iOS) |
| TripUp [S27-S28] | D | P (manual template use documented) | ? | D | ? | D |
| Polarsteps [S29-S30] | D | P (destination import) | ? | P (planned steps) | ? | ? |
| TripIt [S32] | ? | ? | ? | D | D | D |
| Google Maps [S33] | P (shared lists) | P (follow lists) | ? | P (place lists) | D | D |
| Splitwise [S34] | ? | ? | ? | ? | ? | P (expense groups) |

### 3.3 Feature evidence matrix - extension and trust

| Product | AI planning | Practical route/timing checks | Source/freshness transparency | Expenses | Post-trip sharing / memory | Offline plan access |
|---|---|---|---|---|---|---|
| Mindtrip [S07-S09] | D | ? | P (claimed data and source ecosystem; no item freshness contract) | ? | P | ? |
| Stippl [S11-S14] | D | P (route optimization) | P (AI source links; verify important facts) | D | D | D (read, online edits) |
| Wanderlog [S15-S17] | D | D (route and travel time) | P (place info and references) | D | D | D (Pro) |
| mapv.io [S18-S19] | P (assisted fixes) | D | D (stale data warnings; not proof of accuracy) | ? | ? | ? |
| Wanderlust [S20] | D | P (day optimization) | D (sources for deeper guides) | P (cost context, not ledger) | P (journal/public trips) | ? |
| TripSet [S21-S22] | ? (visual prompts are not AI itinerary planning) | ? | P (traveler-authored claim; verification unknown) | D | D | P (GPX/KML export) |
| JRNEY [S23] | D | P (timing/travel legs) | ? | ? | ? | ? |
| Tripical [S24-S26] | D (iOS) | P (AI arrangement) | ? | P (older estimate) | P (photo-derived pins) | ? |
| TripUp [S27-S28] | D | P (group by area) | P (template price/hour omissions disclosed) | D | D (marketed memories) | ? |
| Polarsteps [S29-S31] | D | ? | ? | ? | D | ? |
| TripIt [S32] | ? | P (logistics alerts) | P (reservation/alert data) | ? | ? | D |
| Google Maps [S33] | ? | ? (not audited here) | ? | ? | ? | ? (not audited here) |
| Splitwise [S34] | ? | ? | P (receipt/transaction context) | D | ? | ? |

Do not count D cells as a product score: coverage is not usability, evidence completeness differs by product, and the value of capabilities varies by persona. No numeric rankings are asserted.

## 4. UX and workflow analysis

### 4.1 Documented flow walkthroughs (not hands-on usability tests)

| Comparator | Entry -> action -> next state, as documented | UX principle to investigate | Critical unanswered question |
|---|---|---|---|
| Mindtrip [S07-S09] | Open a published guide -> Plan a trip -> personalize, collaborate, book | Inspiration becomes an action without manually retyping everything; guide/map view | What is actually copied, and are guide updates isolated from trip edits? |
| Stippl [S11-S14] | Discover guides or shared trip -> copy from web share view or trip menu -> choose content when duplicating in app -> day planner | Selective reuse reduces unwanted inherited data; separate route and daily planning | Does creator-trip reuse preserve only public data, handle dates and support revocation? |
| Wanderlog [S15-S17] | Explore guide -> save places / start planning with dates -> use itinerary and color-coded map -> reorder and share | Planning and spatial context together; flexible lists plus scheduled days | How many actions to reuse an entire guide? Does a complete guide maintain ordering and notes? |
| mapv.io [S18-S19] | Explore public trip -> clone -> change dates, stays and fixed bookings -> inspect warnings -> apply chosen corrections | An editable plan can surface specific issues rather than silently rewriting them | Warning precision, data coverage and local transit behavior in SEA? |
| Wanderlust [S20] | Read a city guide or shared trip -> copy -> set own dates -> change stops / optimize a day | Undated templates and source links support reuse | Quality and freshness of sourced data? Exact guest/access behavior? |
| TripSet [S21-S22] | Discover a public itinerary -> copy -> new draft -> edit and export/share | Clear independent ownership and an explicit publisher choice about cloning | Dates, sensitive fields, attribution and revocation semantics in practice? |
| JRNEY [S23] | Explore creator itinerary -> copy -> change stops/times or use an AI draft | Creator route and generated route share an editable structure | Does the copy preserve attribution, private data isolation and local constraints? |
| Tripical [S24-S26] | Older listing: choose/copy a free itinerary; current iOS listing: capture pins -> group into trip -> share | Quick capture before requiring a complete plan | Verify version differences, actual available guide catalog and whole-copy journey today |
| TripUp [S27-S28] | Select a suggested group template -> create trip -> add desired places -> invite group -> later settle | Vietnamese content and collaboration are first-class; manual transfer is a possible friction point | Is template reuse still manual in the actual app? |

For implementation design, the evidence suggests testing a compact editorial guide preview, a single primary plan action, an optional short setup step, a persistent day list, and a contextual map. No UI screen count, time, accessibility score, visual quality, or competitor ease-of-use ranking was measured. Do not build a complicated dashboard simply because competitors expose many modules; neither assume it is worse because it has many modules.

### 4.2 Qualitative friction signals and validation limits

An r/travelplanning discussion reports a user's preference for rich visualization but frustration with daily planning complexity, AI-generated timing and inconsistent route feasibility. The same thread mentions mapv.io as a preferred solution. [S37] This is a single self-selected anecdote (including possible promotional bias), not a measured trend. The actionable research question is whether our target segment experiences similar friction with their *actual* tools and whether a narrower workflow improves outcomes.

### 4.3 Baseline workflow to observe, not assume

Candidate manual baseline: discover a video or blog -> save places in Maps -> assemble an ordered plan in Notes/Sheets -> check venue and transit information -> share by chat. Some users instead prefer a full planner or AI chat. Ask each participant to show their real last-trip process. Compare against the actual tools they choose rather than an intentionally inefficient strawman.

### 4.4 Hands-on competitive benchmark protocol (pending)

Use the same brief and equivalent source information for each alternative. A proposed synthetic brief: a 3-day Kuala Lumpur city trip, two travelers, budget preference, one fixed event on day 2, hotel location, a day with a deliberately conflicting opening window, and a later date change. Mark fixtures as synthetic; do not present estimated cost, hours or routing as real-world verified. For human tasks, recruit separate users and use counterbalanced order with two matched variants. For product capability tests, document exact device, region, account tier, app build, date and data sources.

| Test | Procedure | Capture |
|---|---|---|
| B01 Discover | Find a guide matching trip length/area/interests | Relevance, time to first eligible guide, dead ends |
| B02 Instantiate | Reuse guide or public trip into own account | Steps, login friction, copied fields, manual reconstruction, source attribution |
| B03 Adapt | Set dates; remove a stop; reorder one day; add one place; keep fixed event | Completion, time, backtracking, unintended changes |
| B04 Verify | Identify closed/overlapping stop and one unknown datum | Warnings, false positives, missed conflicts, source and freshness visibility |
| B05 Share | Share with test viewer; test edit access and revocation in test accounts | Explicit authorization, read/edit separation, accidental exposure |
| B06 Source change | Update a test source after copying; retrieve existing copy | Isolation, visible provenance, explicit update control |
| B07 During travel | Retrieve next activity after network interruption; change plan | Offline behavior, data loss, fallback, recovery |
| B08 Compare | Repeat with participant's preferred baseline and direct competitor | Matched task time, task success, plan usefulness, qualitative preference |

Never use real private reservation codes, payment details or unsuspecting users. Record screen captures only when permitted. Rank products only after consistent measurement. Initial hands-on priority: Mindtrip, Stippl, Wanderlog, mapv.io, Wanderlust, TripSet, Tripical and TripUp; prioritize four to six based on participant usage and access. Desktop research is complete within its scope; none of B01-B08 has been executed.

## 5. Business model and content supply

### 5.1 Published competitor commercial models

| Product | Publicly observed model | Published offer (snapshot; not net revenue) | Lesson |
|---|---|---|---|
| Mindtrip [S08-S09] | Free traveler tool; paid tourism/hotel business offering; booking-linked creator commissions and referrals | Creator terms vary by partner; no general traveler fee stated | Free consumer access can coexist with distribution/booking/business revenue |
| Stippl [S12-S14] | Free planning, Pro, booking/eSIM links, photobooks, creator program | Tracker page advertises Pro from EUR 3/month; creator page advertises EUR 0.50 per referred activated planner, 80% paid-guide revenue after payment fees, creator affiliate links | Multiple monetization surfaces; operational burden should not be underestimated |
| Wanderlog [S16-S17] | Freemium subscription; older FAQ reports booking commissions | Pro starting USD 39.99/year or USD 16.99/month | Free core collaboration creates competitive pressure; premium power features can monetize |
| mapv.io [S18] | Free publicly marketed product, AI daily limit | No paid plan required per website | Free advanced feasibility checking raises the comparison bar; revenue model unknown |
| Wanderlust [S20] | Free guides and copies; Pro adds AI, extra tips and invites | No reliable price established in reviewed source | Copying may be free even if premium exists |
| TripSet [S21-S22] | Free planner and publishing; external creator donation links | No payment processing for donations by TripSet according to its docs | Creator publishing does not require platform payment processing |
| JRNEY [S23] | Publicly marketed free planning and copying | Revenue model unknown | Free alternatives reduce case for a basic-copy paywall |
| Tripical [S25-S26] | Free limits plus premium / lifetime purchase in newer iOS app | Vietnam App Store lists VND 149,000 monthly; VND 1,199,000 annual; VND 1,999,000 lifetime | Local price reference only; do not infer local willingness to pay |
| TripUp [S28] | Free core planner and expense tools; optional premium AI limits | No reviewed exact price | Basic planning and splitting are already offered free locally |
| Polarsteps [S31] | Free app, physical travel books and accommodation referrals | CEO describes company revenue sources; no comparable tier price used | Memories can monetize independently of planning |
| TripIt [S32] | Free organizer plus Pro | USD 49/year for Pro | Paid utility linked to repeated logistics problems |
| Splitwise [S34] | Free plus Pro | Currency conversion, receipt tools and higher usage limits; price not captured | Expense features can monetize separately but require accuracy and trust |

Pricing and creator payouts cannot be compared as identical products. Do not use gross booking value as platform revenue, creator earnings as platform take-rate, or the pricing table to claim profitability. No competitor unit economics or revenue estimates are modeled.

### 5.2 TripMate monetization hypotheses, deferred to D09

| Hypothesis | Potential payer / reason | First validation | Major risk |
|---|---|---|---|
| Free core + optional per-trip utility | Traveler pays for high-value preparation, offline or advanced export when relevant | Interview and non-charging choice test; assess frequency | Free incumbent alternatives; charging for essential data access may hurt trust |
| Curated paid guides or bundles | Traveler pays for demonstrably useful niche expertise | Test free versus premium content value and rights | Content costs, inconsistent guide quality, refund expectations |
| Affiliate referral | Partner pays for qualifying booking through a disclosed link | Verify terms, geographic coverage and intent without enabling checkout | Bias, disclosure, attribution, partner dependency |
| Creator/DMO tools | Creator or organization pays for structured publishing/distribution | Later content-supply interviews and integration feasibility | B2B sales complexity and marketplace cold start |

Recommendation: core discovery, copying, editing and controlled sharing should be free during MVP validation; do not introduce paid-only fixes for integrity or privacy. No payment processing, booking, commission, subscription price or creator payout is approved here. Prioritize evidence of recurring value, then economics. D09 should model content verification labor, maps/routing costs, support, storage and acquisition per active trip in addition to revenue.

### 5.3 Content cold-start and trust operating model (hypothesis)

The product depends on useful, maintainable guide supply. Do not start with a public marketplace. Candidate starter set: 2 cities x 2 guide variants (four guides total), e.g. a compact city highlights route and an alternative pace/budget route for each city. This is a planning assumption, not a measured launch requirement; adjust based on D03-D05. Build original summaries and legally usable imagery, cite direct venue/operator sources, and track responsibility for review. Guides should have an editorial owner, locale, coverage, revision date, rights/attribution, and a list of facts requiring recheck. Published guide edits create new versions; a trip remains anchored to the copied version. Content replacement must not silently update user itinerary intent.

Assess editorial effort by recording minutes per guide, number of independently sourced facts, source-change frequency, recheck effort and unresolved fields. D08 must check third-party data storage, display, caching, derived data, attribution, content import rights and map-provider costs before use. Do not scrape competitor guides or treat provider material as reusable seed content. All MVP content should be authorized or originally authored.

## 6. Market gaps: supported observations vs hypotheses

| Opportunity hypothesis | Counterevidence | What remains possible | Required test |
|---|---|---|---|
| One-click guide-to-trip | Mindtrip, Stippl, TripSet, Wanderlust, JRNEY and older Tripical document similar functionality [S07, S13, S20-S24] | Faster or more appropriate execution for a segment | B01-B03 vs direct competitor; not a novelty claim |
| Independent guide/trip copies | mapv.io and TripSet explicitly describe separate copies [S19, S22] | More transparent version, attribution and selective recheck behavior | B05-B06 and user comprehension; internal integrity tests |
| Realistic, explainable itinerary | mapv.io documents practical constraint checks; Wanderlog route timing; NAVI markets practical replanning [S15, S18, S36] | Local coverage and clearer warning UX may differ | B04 with matched fixtures and error analysis |
| Trustworthy guide data | Wanderlust publishes sourced guides; mapv.io flags stale data; TripUp discloses missing price/hour verification [S18, S20, S27] | Clear per-fact provenance and refresh decisions for local travelers | Test ability to distinguish verified, estimated, unknown and outdated claims |
| Vietnamese-first | Tripical and TripUp are local; Visit Vietnam and NAVI also market local planning [S24-S28, S35-S36] | Tailored outbound SEA context rather than language alone | Compare specific guide needs, trip completion and switching willingness |
| Simpler interface | No measured UX comparison; one anecdote suggests complexity friction [S37] | Focused default flow could outperform bloated alternatives for some users | Counterbalanced usability sessions; no visual-style-only evidence |
| All-in-one trip companion | Stippl, Wanderlog, Mindtrip, TripUp already market broad workflows [S07-S17, S28] | Long-term expansion only after core value proven | Retain boundary; test requested next jobs from real trips |

**No defensible market whitespace or moat has been established by desk research.** A narrow bundle of localized content depth, provenance, reversible adaptation and low-friction itinerary editing could be worthwhile if users value it and existing alternatives underperform in matched tests. A future advantage might derive from maintained content and distribution, but copying features and adding AI do not establish defensibility.

## 7. Re-evaluating D01 and recommended positioning

### 7.1 Problem hypothesis register

| D01 ID | Desk research status | Rationale | Next evidence |
|---|---|---|---|
| PH-01 Fragmented research/manual assembly | Plausible, not validated | Many products explicitly address scattered sources; anecdotal manual-friction signal. This proves perceived competition, not actual prevalence. [S07, S11, S15, S37] | D03-D05 recent-trip interviews with artifacts and time/effort observations |
| PH-02 Static itineraries difficult to adapt | Mechanism commercially evidenced; unmet need unproven | Numerous products already permit plan reuse; baseline concept is not unique. [S07, S13, S19-S24] | Compare actual tasks with guides, blank plan and best available product |
| PH-03 Plans change and shared copies become inconsistent | Plausible, not validated | Competing products offer editing/sharing; no evidence of common synchronization or consistency failures in target segment. [S11, S15, S19] | Observe real changes, sharing behaviors and permission comprehension |
| PH-04 Current facts vs stale estimates hard to distinguish | Directionally motivated, not validated | Survey signals source confidence; existing freshness checks and sourced guides show competitive attention. [S04, S18, S20] | Fact-verification tasks, content maintenance audit, unknown-data handling |

### 7.2 Recommended product statement (for review)

For Vietnamese independent travelers planning short city trips in Southeast Asia who have found a relevant itinerary but need to adapt it to their dates, travel pace and practical constraints, TripMate is a guide-to-trip workspace that turns curated travel knowledge into a personal, editable plan with transparent assumptions and safe sharing. We aim to reduce planning rework while keeping travelers in control of the plan and its data.

This is a positioning hypothesis, not a claim of superiority, unique functionality or proven product-market fit. The long-term Travel Companion vision remains. The Living Guide mechanism is retained as the starting point, not the moat. Suggested D01 amendment: replace the static-guide-only contrast with a measurable comparative outcome against direct guide-to-trip products and real workflows.

### 7.3 Living Guide v0.2 concept (proposal, not contract)

1. **Discover:** browse a small curated set with trip length, pace, locale and important caveats. Show who created it and when it was reviewed. Distinguish editorial guidance from current provider facts.
2. **Preview:** show ordered days, approximate activity durations and key fixed/optional stops, with map links or view subject to D08. Highlight assumptions and missing information; no automatic guarantee.
3. **Instantiate:** create a private trip from a known guide version with explicit dates (or undated draft), timezone(s) where needed, and editable itinerary. Do not copy publisher private bookings, member identities, live location, or spending history.
4. **Adapt:** allow explicit reorder, removal, replacement and date/pace edits. Keep fixed commitments visible. A lightweight deterministic check may flag overlaps or missing data; advanced routing/AI depends on evidence and provider feasibility.
5. **Review:** preserve user edits, show unresolved warnings and source/freshness status. A later guide update may be offered as information, never silently merged. D06 defines revision and diff policy; full sync is not MVP.
6. **Share:** grant an intended recipient explicit view access; editor permission only if D06/D10 define and test it. Revocation and ownership must be verifiable. Public guide visibility is separate from private trip visibility.
7. **Use:** retrieve plan and navigate via supported links; offline read access is a candidate requiring D05/D08 validation. Never imply real-time itinerary accuracy without data.
8. **After trip (later):** optionally publish a reviewed, sanitized guide derived from actual experience; no automatic publication.

### 7.4 Example user scenario (synthetic)

A traveler wants a three-day Kuala Lumpur trip with a fixed evening event and a preference for a slower pace. They select a guide rather than drafting every day manually. The app creates an independent trip, allows the traveler to remove one optional stop and keep the fixed event, and displays which hours/costs are unknown or need confirmation. On date change, the app retains edits and flags affected facts for review. A shared viewer sees the intended itinerary, not the source author's original private data. This demonstrates intended behavior, not an implemented or tested product.

## 8. Implications for MVP and design

D01 scope remains the baseline until D10. The following priorities are research recommendations, not frozen backlog commitments.

| Priority | Candidate | Evidence/decision rationale |
|---|---|---|
| P0 | Curated guide discovery and preview | Required for testing reuse; start small |
| P0 | Independent guide-to-trip creation with source-version reference | Core correctness and measurable workflow |
| P0 | Add/remove/reorder/edit ordered day items; date handling | Essential to adaptation test |
| P0 | Private trip ownership, authorized view share, revocation | Trust and integrity guardrails, server-side enforcement |
| P0 | Explicit source/estimate/unknown states on selected practical facts | Differentiation hypothesis and risk control; use original curated data |
| P0 candidate | Simple conflict/overlap warnings with available fixture data | Test usefulness; avoid mandatory routing dependency or guarantee |
| P0 candidate | Basic map representation or navigation links | Subject to D08 licensing/cost and usability; do not build full navigation |
| P1 candidate | Offline read, limited collaboration, more advanced adaptation | Promote only if evidence shows need; don't promise offline sync |
| Later | Automated route optimization, live replanning, expenses and settlement, booking, AI, landmark recognition, marketplace, journal | Separate validation and cost/quality gates; no feature-parity race |

Recommended early design experiment: two prototype variations with same data. A: quick copy with direct editor; B: compact trip setup (dates, pace and fixed commitments) with an explicit preview. Compare actual plan outcomes and correction effort, not aesthetic preference alone. Include a manual blank-plan baseline and a direct competitor workflow with comparable content. No design system, client technology, database, API provider or architecture is approved by D02.

### Integrity contracts carried forward

- Source guide/version identity, trip ownership and copying policy are explicit.
- Copy public/authorized guide fields only; no private creator metadata or reservations.
- Editing/deleting/reordering in one trip does not change source guide or another trip.
- Source revision does not silently mutate copied trips; warnings and proposed updates are separate.
- Membership, share grants and revocation are enforced server-side; read-only shares cannot mutate.
- Dates and local timezones are explicit; do not reuse obsolete dated prices or reservations as facts for a new date.
- Unknown duration, hours, costs and travel times remain unknown, never default to zero or confirmed.
- Warnings identify data/constraint limitations and are not guarantees of safety or feasibility.
- Preserve authorized data provenance and comply with licensing and retention policies.

## 9. Validation plan and decision gates

### 9.1 D03-D05 primary research

Proposed discovery sample: 10-15 Vietnam-based independent travelers with a recent or planned relevant leisure trip, purposively recruiting first-time and repeat travelers and solo/small-group travelers. Add 2-3 creator interviews separately if content supply is a material risk. These are qualitative planning targets, not a representative sample or power calculation. Recruit across actual tools used, not only friends who already like the concept. Obtain consent before recording and minimize personal information.

Ask participants to reconstruct their last planning process: sources, where information was stored, manual transfer, time/effort, last change, which facts required rechecking, what they shared, what broke, and their alternatives. Avoid leading questions about Living Guide until the behavior interview is complete. Collect de-identified artifacts or descriptions with permission. Code themes, severity, frequency within the sample, and counterexamples separately. D04 should distinguish problem frequency from solution preference. D05 should map pre-trip, during-trip and post-trip jobs with evidence.

### 9.2 Controlled prototype comparison (after discovery)

Proposed formative test: 8-12 eligible participants, matched briefs and content, counterbalanced order. Conditions: current preferred workflow, a direct competitor selected based on D02/D03, and TripMate prototype. For limited sessions use two conditions per participant and balance assignments; report actual pairs and sample size. Equalize guide relevance, data quality, task brief, starting state and allowed resources. Record assistance, completion, elapsed time (including failures separately), manual corrections, comprehension of uncertainty, perceived utility and preference. No fake live maps, data, or bookings; prototype labels must be clear.

| Candidate measure | Definition / unit | Draft decision threshold (for D10 review, not observed) |
|---|---|---|
| Core task success | Participants completing create + specified edits + retrieve/share without moderator help / eligible attempts per condition | At least 80% in prototype; report raw count and denominator |
| Planning effort | Median elapsed time among matched successful trials plus separate failures and manual action counts | Target >=25% lower matched time against chosen comparator, without sacrificing plan correctness; also report per-user differences |
| Plan quality | Required stops/constraints satisfied and no known hard conflict in controlled fixture | No hard-conflict pass silently marked valid; evaluate unknowns separately |
| Source comprehension | Correct identification of verified, estimated, unknown and stale facts / applicable test questions | Target >=80%; raw counts, per-fact errors |
| Guide-to-trip activation | Eligible guide-view sessions with a completed new trip / eligible guide-view sessions | Instrument only; threshold deferred until baseline and eligibility/session definitions |
| Share integrity | Authorized/unauthorized/revoked access and mutation cases that behave as expected / applicable tests | 100% critical authorization and source isolation checks before pilot |
| Usefulness / preference | Participant rating and behavioral choice after matched tasks | Majority preference proposed for iteration, not market-wide inference; document reasons and non-users |

Draft thresholds are deliberately hypotheses, not statistically validated success metrics; D10 must approve or replace them. Report failures and abandonments even if median successful times improve. Do not conflate prototype task success with retention or real trip completion. Use field pilot only after safe functionality and data quality gates.

### 9.3 Go / iterate / reconsider

- GO to product definition/prototype if primary evidence shows a repeated, meaningful planning job and a specific improvement to test; retain the narrow MVP scope.
- ITERATE if users want the content but adaptation, trust, sharing, or relevance fails; fix the identified failure and retest, rather than automatically expanding scope.
- RECONSIDER the wedge if the best available competitor or actual workflow satisfies the job equally well, users will not switch, or guide maintenance economics are infeasible. Consider narrowing the audience or a different primary job. Do not claim a competitive win from this desk report.
- Implementation release gate remains separate: no critical data integrity/access-control failures, licensed data, tested clean setup, and approved MVP definition before pilot.

## 10. Risks, decisions and handoff

### 10.1 Risk register additions

| Risk | Severity (qualitative proposal) | Evidence / mitigation | Destination |
|---|---|---|---|
| Competitive parity | High | Direct guide cloning already documented; test outcomes against incumbents | D03-D06, D10 |
| Feasibility claim without accurate data | High | Existing products market checks; stale/unknown data must not become guarantees | D06, D08, D11 |
| Guide supply and maintenance | High | Creator tools already exist; measure own curation labor and rights | D06, D08, D09 |
| Localization mistaken for moat | High | Local apps already provide Vietnamese workflows; test outbound specificity | D03-D05 |
| Market count misinterpretation | High | Departures and survey use are not addressable app users | D09, D10 |
| Product complexity / feature race | High | Broad competing products; test focused outcomes rather than parity | D07, D10 |
| Privacy and copying | High | Independent copy is baseline; ensure sanitization and authorization | D06, D11 |
| Paid tier pressure | Medium-high | Many alternatives offer core reuse free | D09 |
| AI/provider dependence | Medium-high | Competitor AI is widespread, but correctness and costs need validation | D08, D10-D11 |
| Evidence staleness | Medium | Dynamic pages and app versions can change | Refresh key comparators before D12 |

### 10.2 Proposed decision register

| Decision | Proposed status | Reason / prerequisite |
|---|---|---|
| TRIP-D02-DEC01 Retain Living Guide as mechanism, not unique USP | Recommend | Direct competitor evidence defeats novelty claim |
| TRIP-D02-DEC02 Explore Vietnamese-first outbound urban trip segment | Hypothesis | Candidate recruitment context, not validated demand |
| TRIP-D02-DEC03 Test localized evidence-aware adaptation and reduced rework | Hypothesis | Counterexamples exist; comparative performance must establish value |
| TRIP-D02-DEC04 Keep core independent-copy, private sharing contracts | Carry forward from D01 | Integrity requirement, not differentiation claim |
| TRIP-D02-DEC05 Keep AI optional; defer expenses, booking, marketplace and journal | Recommend | Avoid parity race and premature complexity |
| TRIP-D02-DEC06 Curated original guide supply for pilot | Recommend | Bounded content quality and rights validation |
| TRIP-D02-DEC07 No stack, pricing, launch schedule or market size frozen | Carry forward | Critical evidence gaps |
| TRIP-D02-DEC08 Update D01 after review; no silent overwrite | Pending approval | Preserve decision provenance and original charter |

### 10.3 Downstream work packages

| ID | Required input from D02 | Deliverable / acceptance evidence |
|---|---|---|
| D03 Target users & personas | Candidate segment and recruitment criteria | Interview guide, recruitment matrix, observed personas supported by records; separate assumptions |
| D04 User problems & JTBD | PH-01 to PH-04 register | Prioritized jobs with actual behavior, severity, alternatives, counterexamples |
| D05 Travel journey | Baseline workflow and B01-B08 | Current journey map, failure points, change scenarios and evidence of desired future journey |
| D06 Living Guide model | Core mechanism, copy contract and freshness hypothesis | Guide/version/trip model, field-copy policy, dates and update semantics, content ownership, role/grant/revocation rules, explicit unknown states |
| D07 Feature architecture | P0/P1 candidates and competitive flows | Dependency-aware feature map, prototype scope and exclusions |
| D08 Data sources and API feasibility | Guide content costs, licensing and trust risks | Provider evaluation, rights/storage/caching/attribution matrix, data coverage and freshness policy, cost envelope, fallback paths |
| D09 Business model | Published alternatives and market limits | Bottom-up scenario assumptions, actual pricing/willingness evidence, content/unit-cost model, no fabricated TAM |
| D10 MVP scope and success criteria | Benchmark tests, draft thresholds, competing baselines | Approved MVP, measured baselines, precise metrics, pilot acceptance and integrity gates |
| D11 Risk assessment | New competitive, privacy and provider risks | Risk owners, mitigation tests, residual risk and release blockers |
| D12 Phase 0 review | D01 change requests and all research evidence | Explicit approval/changes, prioritized work packages, decisions and unresolved items |

D02 status: desk-research artifact delivered; no primary interviews, interactive competitor testing, user benchmark scores, licensing audit or commercial validation completed. The decision is a conditional recommendation to continue Discovery, not permission to start major implementation or override OpsLens delivery governance. If D02 requires hands-on evidence for formal completion, it remains open until B01-B08 or an explicitly approved reduced benchmark is recorded. No upstream file was modified.

## 11. Source register

All public sources retrieved via web search on 2026-11-29; titles, publication/updated dates are noted where available. Undated entries are provider pages or listings whose contents may change. URLs are retained for review; citations throughout identify claims, not endorsements. The report uses paraphrases rather than reproducing source text. Source type: G = government/intergovernmental; V = vendor or developer documentation; A = app-store listing; C = community anecdote.

| ID | Type | Source and link | Evidence / limitation |
|---|---|---|---|
| S01 | G | UN Tourism, [World Tourism Report](https://wtr.untourism.int/), data as of Oct 2026 | 2025 provisional international arrivals, 1,544m; not unique people |
| S02 | G | Vietnam NSO, [Q4 and 2025 socioeconomic press release](https://www.nso.gov.vn/en/data-and-statistics/2026/01/press-release-social-economic-situation-in-the-fourth-quarter-and-2025/), Jan 2026 | Outbound Vietnamese count and YoY growth; not leisure-only |
| S03 | G | Vietnam NSO, [Q3 and nine months of 2026 press release](https://www.nso.gov.vn/en/data-and-statistics/2026/11/press-release-socio-economic-performance-in-the-q3-and-the-nine-months-of-2026/), Nov 2026 URL | Outbound nine-month count and same-period change; rounded, web extract retrieved, subsequent full-page open failed |
| S04 | V | Agoda, [2027 Asia Travel Pulse](https://www.agoda.com/press/th-th/agoda-2027-asia-travel-pulse/), 4 Nov 2026 | Survey size, fieldwork dates, AI use, cost sensitivity and decision control; commercial survey, country sample details unavailable |
| S05 | V | Visa, [2026 Global Travel Intentions study Vietnam release](https://www.visa.com.vn/en_VN/about-visa/newsroom/press-releases/vietnam-gains-popularity-as-asia-pacific-travelers-prioritize-familiarity-flexibility-visa-report.html), 25 Jun 2026 | Directional flexibility/intent/confidence; commercial survey |
| S06 | V | Agoda, [2026 Travel Outlook Vietnam release](https://www.agoda.com/press/81-of-vietnamese-travelers-want-to-use-ai-to-plan-their-next-trip-agoda-report-finds/), 11 Mar 2026 | Earlier intention survey, distinct from S04 use; not used as comparable series |
| S07 | V | Mindtrip, [Create and edit a guide](https://resources.mindtrip.ai/creators/creator-academy/how-to-create-and-edit-a-guide) | Published guide creation, structure, Plan a trip action |
| S08 | V | Mindtrip, [Traveler FAQs](https://resources.mindtrip.ai/travelers/help/traveler-faqs) | Consumer free, paid business, itinerary/edit/booking/collaboration |
| S09 | V | Mindtrip, [How to earn](https://resources.mindtrip.ai/creators/creator-academy/how-to-earn-on-mindtrip) | Creator referral, booking, external payments and tips; not platform revenue |
| S10 | V | Mindtrip, [Business guide editing](https://resources.mindtrip.ai/business/dmo-playbook/how-to-create-edit-guides) | Guide publishing and subsequent edits; no proof of trip-copy update semantics |
| S11 | V | Stippl, [Getting started](https://stippl.crisp.help/en/article/getting-started-with-stippl-1w9kqmw/) | Day planning, discovery, expenses, roles, guide content |
| S12 | V | Stippl, [Home and product FAQ](https://www.stippl.io/) | Free core, booking links, offline limits, trip planning |
| S13 | V | Stippl, [Delete, duplicate or leave a trip](https://stippl.crisp.help/en/article/how-do-i-delete-duplicate-or-leave-a-trip-14mas3g/) and [Creator program](https://sites.stippl.io/creators) | Selective app duplication, shared web trip copy, creator terms |
| S14 | V | Stippl, [Travel tracker](https://go.stippl.io/travel-tracker) and [Ask Stippl](https://stippl.crisp.help/en/article/how-do-i-use-ask-stippl-the-ai-chat-1levksk/) | Journal, photobook, price snapshot, AI source links and cautions |
| S15 | V | Wanderlog, [Product](https://wanderlog.com/en) and [Getting started](https://wanderlog.com/docs/getting-started) | Planner, guide place import, map, live collaboration, expenses, AI |
| S16 | V | Wanderlog, [Pro](https://wanderlog.com/pro?eventToTrackOnLoad=Click+to+learn+more+about+pro+subscriptions+on+the+landing+page) | Free vs paid feature and price snapshot |
| S17 | V | Wanderlog, [FAQ](https://wanderlog.com/blog/faq/) and [Example 3-day itinerary](https://wanderlog.com/list/itinerary/6927/count-day-geoname-itinerary) (updated 20 Aug 2026) | Older FAQ for revenue statement only; later official feature docs take precedence. Example confirms guide/CTA, not completed copy |
| S18 | V | mapv.io, [Planner](https://mapv.io/) and [Itinerary checker](https://mapv.io/itinerary-checker) | Free planner; marketed timing, booking, route, stale-data checks; no independent accuracy test |
| S19 | V | mapv.io, [Share, explore and clone](https://mapv.io/help/articles/share-explore-and-clone-trips) | Explicit independent cloning and rechecking after date changes |
| S20 | V | Wanderlust, [Guides and itineraries](https://www.wanderlustapp.io/guides-and-itineraries) | Sourced deeper guides, copying, editable days, free/Pro boundary |
| S21 | V | TripSet, [Product](https://tripset.io/) | Public routes, full clone, editing, export, free claim |
| S22 | V | TripSet, [Publishing and cloning](https://tripset.io/features/publish) | Separate clone ownership, creator control, external donation links |
| S23 | V | JRNEY, [Explore itineraries](https://jrney.travel/explore/itineraries) | Published itinerary copy, AI draft, editing and free claim |
| S24 | A | Tripical, [Older Android listing](https://play.google.com/store/apps/details?hl=vi&id=vn.tripical.app), updated 3 Nov 2024 | Copy free itinerary documented in release notes; current availability not tested |
| S25 | A | Tripical, [Vietnam App Store Pin n' Trip listing](https://apps.apple.com/vn/app/travel-pin-n-trip-tripical/id6766872182) | Newer iOS features, subscription prices; no cross-version feature parity claim |
| S26 | V | Tripical, [In-app purchase policy](https://policies.tripical.vn/inapppurchase/) | Free/premium limits and lifetime terms |
| S27 | V | TripUp, [Sample itineraries](https://tripup.life/lich-trinh) | Manual template-use instructions and unverified-hours/price omission |
| S28 | V | TripUp, [Product](https://tripup.life/) | Vietnamese group workflow, expenses, AI and free/premium model |
| S29 | V | Polarsteps, [Explore tab](https://support.polarsteps.com/hc/en-us/articles/34772880134034-How-do-I-use-the-Explore-tab?cky_preview=true) | Curated guides, add destination as planned step; not whole-copy evidence |
| S30 | V | Polarsteps, [AI itinerary builder](https://support.polarsteps.com/hc/en-us/articles/27170922889874-How-do-I-use-the-AI-powered-itinerary-builder-to-plan-my-trip) | Suggested destination itinerary, credits, beta caveat |
| S31 | V | Polarsteps, [CEO interview on revenue streams](https://www.polarsteps.com/stories/the-people-behind-the-app-ceo-clare-jones-on-accelerating-growth-diverse-revenue-streams-and-company-culture) | Travel Books and affiliate accommodation model, company self-report |
| S32 | V | TripIt, [Pricing](https://www.tripit.com/web/pro/pricing) | Free/Pro, USD 49 annual offer, booking import, offline and alerts |
| S33 | V | Google Maps, [Create a list of places](https://support.google.com/maps/answer/7280933) | Save, share, follow, edit list, privacy settings; scope limited to list workflow |
| S34 | V | Splitwise, [What is Pro?](https://kb.splitwise.com/pro/what-is-splitwise-pro) | Group currency conversion, receipt scanning and expense features |
| S35 | V | Visit Vietnam, [Product](https://www.visitvietnam.asia/vi/) | Marketed free AI and editable local travel itineraries |
| S36 | A | NAVI Trip, [Google Play listing](https://play.google.com/store/apps/details?id=vn.naviwebsite.navitrip), updated 27 Aug 2026 | Marketed Vietnam travel mode, costs, replanning; untested |
| S37 | C | Reddit, [Travel planner discussion](https://www.reddit.com/r/travelplanning/comments/1vt0fm8/any_good_itinerary_planners/) | One self-selected anecdote about complexity, visual appeal and practical checks; possible promotional bias |

### Source recheck and reproducibility

Before formal D12 approval, re-open high-impact sources S07, S13, S18-S24 and S27-S28, confirm availability in the target region/device, record live workflow tests and archive permissible notes/screenshots with source dates. If a page changes or a workflow cannot be accessed, record the discrepancy as unknown rather than retroactively assuming absence. Use the same D01 version, matrix definitions and synthetic benchmark fixture when refreshing. Preserve earlier research revisions and explicitly document changed conclusions.
