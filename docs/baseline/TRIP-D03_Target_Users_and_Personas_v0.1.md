# TripMate | Target Users & Personas

| Field | Value |
|---|---|
| Artifact ID | TRIP-D03 |
| Version | 0.1 |
| Prepared | 2026-11-29 |
| Workstream | TRIP / Phuc's Ecosystem |
| Phase | 0 - Product Discovery |
| Status | Segmentation hypotheses and fieldwork protocol drafted; no participants recruited or interviewed; target decision pending |
| Predecessors | TRIP-D01 Product Vision & Charter v0.1; TRIP-D02 Market & Competitor Research v0.1; Ecosystem Foundation v0.1 |
| Downstream | D04 User Problems & JTBD; D05 Travel Journey Mapping; D06 Living Guide Product Model; D07-D12 |
| Decision requested | Authorize a bounded discovery study, not a launch segment or implementation scope |

## Executive summary

**Recruit active trip planners first, not travelers in general.** The proposed research beachhead is Vietnam-based independent leisure travelers planning 3-7 day urban trips in Southeast Asia. Within it, compare lower-experience and repeat outbound planners, each in solo and small friend-group contexts. Active planners are the likely first users of Living Guide because they perform the guide-to-itinerary job. This is a recruitment hypothesis, not an observed segment ranking. Travel companions are a distinct secondary role; creators are a separate content-supply population.

D01 establishes a reusable guide, independent trip copy, editing and authorized sharing. D02 documents that direct competitors already offer overlapping mechanisms. Therefore neither itinerary copying, Vietnamese localization, AI nor feasibility checks alone establish a market gap. D03 must determine who experiences costly planning rework, what their existing alternatives actually do, and whether guide relevance and adaptation are meaningful enough to warrant another tool. Do not assume beginners need more help, groups have worse problems, or frequent travelers will switch. Include travelers satisfied with their current workflow as counterexamples.

Use two rounds of purposive, behavior-focused interviews: a working target of 12 eligible planner participants (three in each of four comparison cells), with up to three additional targeted interviews if needed, within D02's proposed 10-15 range. Aim for at least eight completed recent trips in the core sample and no more than four planned-only cases in the 12-person plan. Observe redacted planning artifacts where consent permits. Complete the behavior interview before showing any TripMate concept. Assess information richness and coverage after each round, not statistical representativeness. Two to three separate creator interviews are optional if content supply becomes a material uncertainty. [I01-I02, M01-M04]

This artifact delivers provisional segments and proto-personas, a recruitment screener and quota plan, an executable interview guide, a de-identified evidence schema, coding and synthesis rules, a segment decision rubric and downstream gates. It does not deliver validated personas, interview results, market sizing, comparative usability scores or product-market fit. A draft protocol can be handed off now; formal D03 validation requires field evidence and explicit review.

## 1. Decision context and evidence boundary

### 1.1 Inherited commitments and proposed changes

| Upstream reference | What it supports | D03 treatment |
|---|---|---|
| I01 D01 sections 2-5 | Independent travelers; guide-to-trip job; editable trip separate from guide | Carry forward mechanism and hypothesis; examine actual users and tasks |
| I01 D01 sections 6-9 | Curated guide, itinerary editing, private sharing, user control; deferred AI, expenses and public community | Respect boundaries; requests for later features are evidence, not scope approvals |
| I02 D02 sections 2.3, 6-7 | Vietnamese-first outbound city-trip candidate; competing guide-copy, localization and trust features | Treat comparative advantage as unproven; investigate who benefits |
| I02 D02 sections 4.3-4.4 | Candidate baseline and B01-B08 competitive benchmark, not yet executed | Identify the real baseline tool and high-priority comparator for future matched tests |
| I02 D02 sections 9-10 | 10-15 qualitative interviews; first/repeat and solo/group variation; optional creators | Translate into a bounded, actionable sampling and evidence protocol |
| I03 Foundation sections 3, 5, 7 | TripMate is separate from OpsLens; no silent source-guide overwrite; stack open; staged delivery | No major implementation, shared infrastructure, stack or portfolio claim authorized by D03 |

No upstream artifact is edited here. Segment definitions, sample allocation, screener cutoffs, retention windows and decision gates below are new proposed research operating choices. They may be revised with a recorded rationale before recruitment. Preserve versions rather than retroactively changing definitions after seeing outcomes.

### 1.2 Evidence taxonomy

| Code | Meaning | What it can establish |
|---|---|---|
| SEC | Secondary evidence reviewed in D02 (official counts, surveys, product docs) | Context and documented capabilities, subject to source limits; not primary evidence for TripMate |
| SELF | Participant report about a specific actual trip | Reported behavior or consequence, not independently verified fact |
| ART | Consented, redacted artifact examined in session | Evidence of a particular planning artifact and its visible content, not necessarily its past use or outcome |
| OBS | Directly observed action in a session | What the participant did in that setting, not automatically what happened on the original trip |
| PLAN | Stated future plan, intention or preference | Prospective demand signal only; not a completed behavior or adoption |
| HYP | Researcher inference, assumption, proposed persona or hypothesis | A claim to test; no measured prevalence |
| UNK | Not asked, missing, declined, uncertain or not applicable (record reason) | No conclusion; never convert to zero or a negative response |

A statement may use multiple evidence types with separate IDs. An artifact corroborating a report raises confidence in that example but does not establish generalizability. Code specific contrary episodes and satisfied users as evidence, not noise. All proto-personas in this document have status HYP. No interview quote, identity, persona photograph or measured statistic is fabricated.

### 1.3 Research questions

| ID | Question | Decision affected |
|---|---|---|
| RQ01 | Who owns the actual planning work and which person makes the final itinerary decisions? | First user and permission roles |
| RQ02 | Where does a traveler start, and how do inspirations become a usable plan? | Discovery and guide relevance |
| RQ03 | What concrete work is repeated, abandoned, or corrected? How consequential is it? | PH-01/PH-02 priority; primary job |
| RQ04 | Which existing tools or people solve the job, and when do they work well? | Comparator choice, differentiation and switching |
| RQ05 | What happens when dates, transport, budgets, interests, or fixed commitments change? | Adaptation and practical planning |
| RQ06 | Which facts are checked, why, and what happens when information is uncertain? | Provenance, freshness and D08 data needs |
| RQ07 | How are plans shared, changed, retrieved and coordinated? | Privacy, sharing and during-trip workflow |
| RQ08 | What language, device, network, access or accessibility constraints matter? | D05/D07/D08 and prototype constraints |
| RQ09 | Which travelers have a recurring or consequential enough job to justify an additional tool? | Beachhead and negative cases |
| RQ10 | What content is hard to source, and who could supply and maintain it lawfully? | Curated supply / optional creator research |

Do not equate tool fragmentation with pain. A traveler using six tools may be satisfied; a traveler using one tool may encounter severe constraints. Do not equate the number of trips with willingness to adopt, or a stated preference with behavior.

## 2. Segmentation framework

### 2.1 Unit of analysis and scope

The unit of recruitment is one adult participant with an index trip, and the primary qualitative unit of analysis is a concrete planning episode within that trip. The participant, trip and episode are distinct identifiers. A person may take many trips and may act as both planner and companion across trips. Classify using the index trip, not a permanent personality label. Count one participant once in segment comparisons; keep repeated episodes separate for analysis. If companions from the same trip are recruited, link the trip-cluster ID and do not treat them as independent corroboration of prevalence.

Working scope: Vietnam-based, comfortable interviewing in Vietnamese (accommodate other preferred languages where possible), independent leisure travel, urban destination in Southeast Asia outside Vietnam, 3-7 calendar days, solo or small group of 2-4. Independent means the participant or their group determines most itinerary activities rather than following a fixed packaged tour. Flights and accommodation may be purchased as part of a package if the day plan is independently controlled. Prioritize single-city trips; record multi-city complexity as an attribute and use it as a contrast, not a requirement. Kuala Lumpur and Singapore are candidate testbeds from D02, not mandatory destinations and not a validated commercial launch market.

Adults aged 18+ only for this initial protocol to simplify consent. No upper age, occupation, gender, income, AI-use or technology-brand requirement. Age bands and budget comfort are optional descriptive variables, not segment definitions. No passport, legal identity, immigration status or exact income is needed.

### 2.2 Behavioral segmentation dimensions

| Dimension | Operational categories / fields | Why it matters |
|---|---|---|
| Role on index trip | Primary planner, co-planner, viewer/companion, delegated/tour-managed | Distinguish who experiences the job from who benefits downstream |
| Prior independent outbound experience | 0-1 completed trips before index trip = lower experience; 2+ = repeat experience; record exact count if known | Compare guidance need against established workflows; cutoff is a proposed proxy, not skill measurement |
| Party | Solo (1), small group (2-4), other | Compare individual choice and coordination |
| Trip status | Completed in last 12 months; upcoming within 90 days with concrete planning actions; other | Separate retrospective evidence from prospective planning |
| Planning style | Structured itinerary, flexible anchors, mostly spontaneous; infer from described actions, allow mixed | Determine whether detailed guide reuse fits behavior |
| Existing workflow | Notes/Maps/chat/manual, specialist planner, AI-assisted, creator/tour guidance, mixed/other | Compare alternatives honestly; collect names and use patterns |
| Content starting point | Existing guide, several fragments, blank plan, delegated | Measure relevance of the guide-to-trip mechanism without forcing all users into it |
| Constraints | Fixed commitments, budget preferences, travel dates, transit, pace, access needs, weather, network, group preferences | Identify what actually triggers rework and which information is necessary |
| Context and recurrence | Prior trip count; recent planning frequency; next-trip intent; time available; language and device | Examine repeat opportunities without converting intent to forecast |
| Current satisfaction | Good enough, mixed, unsatisfactory, unknown; ask neutrally after reconstructing behavior | Include negative cases and estimate switching friction qualitatively |

The first two comparison axes after role are prior experience and party context. Other variables are explanatory overlays, not extra mutually exclusive personas. A person can be an occasional trip planner and an advanced app user; experience and digital confidence are not interchangeable. Record contradictions rather than force assignment.

### 2.3 Comparison cells and candidate segment implications

| ID | Cell | Possible value hypothesis | Main disconfirming condition | Candidate scope fit |
|---|---|---|---|---|
| SEG-A | Lower-experience solo planner | A practical starter guide reduces uncertainty and reconstruction | Uses a small number of reliable sources successfully; prefers loose plans | Strong guide/adaptation fit if evidenced |
| SEG-B | Lower-experience small-group planner | Shared starting plan reduces coordination and uncertainty | Main need is settlement or group chat, not itinerary adaptation; partner does most work | Potential guide/share fit; scope creep risk |
| SEG-C | Repeat solo planner | Reusable plans save time while preserving freedom and established preferences | Enjoys planning from scratch or uses a satisfactory specialist planner | Strong comparator and switching test |
| SEG-D | Repeat small-group planner | Known anchors, changes and communication make a controlled shared trip valuable | Existing planner/chat handles the task; real-time editing or expense-only job dominates | Potential repeat value; collaboration must be bounded |
| SEG-E | Companion/viewer, not an active planner on index trip | Clear access to an agreed plan, independent of another account's private data | Satisfied with screenshots/chat; no need for app account | Secondary role research, not part of planner ranking |
| SEG-F | Travel creator / guide curator | Structured guides reduce repeated content assembly and support responsible reuse | Prefers existing publishing channels; rights or upkeep too costly | Supply-side research only; not a consumer beachhead |

Out of the core sample: business travelers, fixed-tour-only travelers, large tours/families with very different planning requirements, long multi-country itineraries, professional travel operators and people with no relevant actual or concrete planned trip. They may be legitimate future users. Record exclusions; do not infer lack of need. Domestic Vietnam city trips may be useful as a later comparison if the outbound-specific localization hypothesis weakens.

### 2.4 Provisional targeting decision

Recruit all four planner cells rather than selecting SEG-A or SEG-B on intuition. Give initial product attention to the active-planner role and the guide-to-trip job. The proposed wedge is not "all first-time travelers" or "all group travelers". The winning cell, or a behavior-defined cross-cell pattern, must be identified by actual evidence. If similar jobs occur across cells, define the target using the repeated behavior and conditions, not demographic labels. If no meaningful job is supported, reconsider the product wedge.

## 3. Proto-personas (unvalidated)

These are deliberately lightweight behavioral hypotheses, not fictional demographic biographies, research results, or user quotes. Each has a context, potential job, alternative, risk and falsifier. The words below are researcher formulations. Do not put them in quotation marks as if a participant said them.

### P-A | The uncertain independent explorer (SEG-A)

- Context hypothesis: owns a solo urban trip plan, has limited prior outbound independent travel experience, wants structure without a fixed tour.
- Trigger: has a destination or useful recommendation but is unsure how to turn it into a workable sequence.
- Candidate behavior: saves places, checks transit/hours, consults multiple sources, possibly overfills days; actual workflow unknown.
- Functional job: convert a relevant reference into an understandable personal plan, including what still needs checking.
- Emotional job hypothesis: feel prepared while remaining free to change the plan. Social job may be irrelevant; do not presume anxiety.
- Candidate needs: clear day structure, language/context, adjustable pace, reliable practical information, easy navigation handoff.
- Alternatives: Maps lists, blogs, creator itineraries, chat/AI, specialist planners, asking experienced friends.
- Falsifier: the traveler has little planning work, relies on an adequate guide without rework, or values spontaneous exploration over an itinerary.
- Design implication if validated: start with small curated guides, optional stops, explicit uncertainties and a low-friction copy/editor. Do not add visa advice or guarantees by default.

### P-B | The first-time group organizer (SEG-B)

- Context hypothesis: one person or co-planner organizes a 2-4 person trip with varying preferences and possibly different arrival times or fixed activities.
- Trigger: needs to assemble suggestions into something companions can understand and use.
- Candidate behavior: gathers preferences via chat, forwards links, edits a plan or screenshots it; verify actual coordination responsibilities.
- Functional job: adapt a shared starting itinerary to group constraints and communicate the current plan.
- Emotional/social job hypothesis: avoid unnecessary coordination work and clarify expectations; do not presume the organizer is stressed or financially responsible.
- Candidate needs: clear ownership, one current itinerary, flexible changes and controlled viewer access.
- Alternatives: shared Notes/Sheets, Maps, messaging, Wanderlog/Stippl/TripUp or informal delegation.
- Falsifier: group decisions are effortless, the main problem is expense settlement, or sharing is adequately solved by chat.
- Design implication if validated: simple owner/viewer flow and visible changes. Editing rights, simultaneous collaboration and expenses are separate decisions.

### P-C | The experienced independent optimizer (SEG-C)

- Context hypothesis: repeat solo traveler with established planning habits and preferences.
- Trigger: wants to avoid repeating setup or adapt an existing plan to new dates, pace or neighborhoods.
- Candidate behavior: maintains saved places, reusable templates or a dedicated planning tool; checks practical facts selectively; may enjoy manual planning.
- Functional job: reduce repetitive preparation without losing flexibility or useful source detail.
- Emotional job hypothesis: retain confidence and agency, avoid forced automation; no assumption of higher digital skill.
- Candidate needs: fast editing, source version, optional use of guide, minimal required setup, transparent warnings.
- Alternatives: saved Maps, Notes, spreadsheets, existing trip planners, original itinerary from scratch.
- Falsifier: planning is itself a valued hobby, existing tools solve the problem, or curated templates are too generic.
- Design implication if validated: lightweight editor and optional adaptation, not compulsory AI or long onboarding.

### P-D | The repeat group coordinator (SEG-D)

- Context hypothesis: repeat outbound traveler who has planned a small trip and must balance shared anchors and individual choices.
- Trigger: dates, a venue, transport or a group member's preference changes after the initial plan.
- Candidate behavior: revises itinerary, shares new details, checks who needs the change; must observe whether this causes real inconsistency.
- Functional job: maintain a useful current itinerary while changing selected parts without accidentally disrupting agreed commitments.
- Emotional/social job hypothesis: reduce coordination effort and prevent avoidable confusion; do not assume friendship conflict.
- Candidate needs: editable days, fixed/optional activities, visible unresolved facts, predictable sharing and access revocation.
- Alternatives: shared files, chat, mature planners, screenshots and verbal coordination.
- Falsifier: existing collaboration is adequate or the only unmet need is cost splitting or live group location, outside initial scope.
- Design implication if validated: test selective adaptation and simple share semantics before real-time collaboration.

### P-E | The informed companion (SEG-E, secondary)

- Context: consumes another person's trip plan; may contribute a preference but does not own planning.
- Job hypothesis: know where to go next, what changed and what is expected of them without unnecessary setup.
- Alternatives: message thread, screenshot, pinned map, shared document.
- Evidence needed: how plan is received, accessed, updated, understood and used; ask permission preferences and what must remain private.
- Boundary: viewing need does not imply a second editor or public access; separate from planner sample and decision.

### P-F | The responsible guide curator (SEG-F, supply side)

- Context: has authored or maintained travel content for other people, whether commercial or informal.
- Job hypothesis: publish usable and reusable guidance without losing attribution, audience trust or control over personal data.
- Alternatives: blog, social media, creator pages, current guide-to-trip platforms.
- Evidence needed: actual content production/maintenance workflow, rights, update burden, source references, distribution and economics.
- Boundary: no marketplace or creator monetization commitment. Curated original content remains the pilot recommendation from D02.

### 3.1 Rule for promoting a proto-persona

After fieldwork, derive behavior clusters from coded episodes, compare contradictions and verify that each cluster has a distinct actionable job or design implication. A working evidence-backed persona should have several independent supporting cases with traceable evidence IDs, at least one concrete behavior or artifact pattern, explicit context and counterexamples, and a clear confidence/limitation note. As an initial internal rule, seek at least three independent supporting participants and evidence from more than one recruitment channel for a proposed core pattern; this is a review threshold, not statistical proof. If a cell is sparse or patterns overlap, retain a tentative label, merge or split it only with a documented rationale, and avoid claiming population prevalence. Never create a persona from an invented average, a single enthusiastic friend or hypothetical feature preference.

## 4. Hypothesis register and falsification plan

| ID | Hypothesis / link | What would support it | Counterevidence / disconfirmation | Protocol / downstream |
|---|---|---|---|---|
| H01 | PH-01: transfer and organization create meaningful effort | Specific recent episode of repeated manual assembly with consequence, or observed reconstruction | Multiple sources work well; transfer is negligible or enjoyable | Q04-Q07; D04 |
| H02 | PH-02: adapting a reference is difficult | Actual date/pace/constraint change required manual reconstruction, abandonment or unacceptable compromise | Existing template/copy workflow succeeds easily; no relevant guide needed | Q06-Q09; D06, B02-B03 |
| H03 | PH-03: group/shared plans become inconsistent | Specific stale copy, coordination failure or repeated updates, with observed artifact if available | Group uses one reliable current view; confusion not about the plan | Q10-Q12; D05-D06, B05 |
| H04 | PH-04: uncertainty and stale facts create costly rechecking | Actual verification event, uncertainty, missing or incorrect fact and consequence | Trusted source sufficient; checking is normal and not a meaningful burden | Q09, Q13; D08, B04 |
| H05 | Lower experience is associated with greater need for practical guidance | Repeated evidence from SEG-A/B and comparison to repeat cases, with context | Lower-experience cases outsource or manage easily; experienced cases need more adaptation | Q01-Q09; segment rubric |
| H06 | Small-group planning creates a distinct itinerary-sharing job | Specific group decisions/change workflow, not just expense requests | Chat/shared docs sufficient or only expense job matters | Q10-Q12; D05-D07 |
| H07 | Repeat planners may value reduced rework and repeated use | Specific reusable tasks, repeated recent trips and identifiable switch trigger | Strong current tool satisfaction or no desire to reuse guides | Q04-Q08, Q15; D10 |
| H08 | Local context and clear source/unknown status matter beyond translation | Concrete language, transit, currency/date or local guidance problems linked to actual decisions | English-language or generic tools adequate; no material local constraint | Q09, Q13-Q14; D06/D08 |
| H09 | A guide can be a useful start without restricting agency | Actual use/reuse of guides and a reason to preserve editing; concept response only secondary | Starting blank or spontaneous travel better suits the job | Q05-Q08, Q15; B01-B03, D06 |
| H10 | During-trip retrieval and changes require a practical fallback | Actual access/network failure or changed plan with consequence | Internet and current tools consistently sufficient; offline not needed | Q11-Q14; D05/D08, B07 |
| H11 | Existing alternatives leave a switch-worthy job | Concrete dissatisfaction, workaround and trade-off; subsequent matched task benefit | Incumbent meets need equally well; switching/setup cost outweighs gain | Q07, Q15-Q16; B08, D10 |
| H12 | A sustainable curated guide can cover relevant destinations and constraints | Travelers can name useful reference examples; separate curator workflow and content-rights audit support feasibility | No relevant reusable itinerary, guide maintenance/rights cost too high | Q05-Q06; optional C01-C06, D08/D09 |

Interview support does not prove causal relations or a superior solution. H05-H07 are comparative qualitative hypotheses, not statistically tested associations. H11 requires a later behavioral comparison; willingness expressed in a concept probe is PLAN, not verified switching.

## 5. Primary research design and sample

### 5.1 Design rationale

Use semi-structured individual interviews with recent-trip reconstruction and optional artifact walkthrough. A separate later prototype benchmark evaluates solution performance. The purposive sample is deliberately narrow and varied across relevant contexts; it is not a probability sample. The GOV.UK service manual recommends relatively small iterative interview rounds, varied recruitment methods and practical access accommodations. Information-power guidance treats adequacy as dependent on the research aim, sample specificity, dialogue quality and analysis strategy, not a universal interview count. [M01-M04] These sources inform the method, not TripMate's market conclusions. Twelve is a planning allocation, not a power calculation or guarantee of saturation.

### 5.2 Allocation (proposed, all counts are targets)

| Cell | Round 1 | Round 2 | Core total | Minimum completed-trip cases in core target |
|---|---:|---:|---:|---:|
| SEG-A | 2 | 1 | 3 | 2 |
| SEG-B | 1 | 2 | 3 | 2 |
| SEG-C | 1 | 2 | 3 | 2 |
| SEG-D | 2 | 1 | 3 | 2 |
| Total | 6 | 6 | 12 | 8 |

Recruit 12 as the working core target. D02 allows 10-15; a 10-11 sample can support a qualified review only if every cell has at least two cases and no essential decision is made on a single interview. Try to maintain at least two completed recent-trip participants per cell, and do not force a decision if this cannot be met. Allocate up to three extra interviews after the second round to missing coverage, negative cases, or unresolved contradictions, for a maximum core discovery target of 15 before an explicit scope review. Maintain separate planned-only and completed-trip counts; the core plan targets at most four planned-only cases in 12. For an expanded or reduced sample, preserve a majority of completed-trip cases and report the actual allocation and deviations. Two replacements for no-shows may be screened, but do not count uncompleted sessions as interviews.

Optional secondary work: interview 1-2 companions in a separate exploratory stream only if D05/D06 sharing questions remain material and capacity is approved; interview 2-3 creators/curators separately if content supply is a critical uncertainty, as proposed in D02. These do not count toward the 10-15 planner target or inflate consumer evidence. Label companion pairs sharing an index trip as linked cases. Additional research may be needed if accessibility needs or a new segment are uncovered. Do not declare saturation simply because the cap is reached.

### 5.3 Recruitment criteria and practical variation

Include: age 18+, Vietnam-based, relevant independent city leisure trip within scope, primary/co-planner who personally completed meaningful planning actions, consent and language accommodation available. Index trip is the most recent completed eligible trip in the last 12 months. If none, use a concrete upcoming eligible trip within 90 days with actual actions taken (e.g., saved a route, compared places, discussed dates or booked accommodation); do not require a booking. For a first future trip, past independent-trip count may be zero. Group size includes the participant. Calculate prior experience before the index trip, not including the completed index trip. If counts cannot be recalled accurately, record UNKNOWN and clarify; use the case as contrast rather than misclassify it. If a person has both completed and upcoming cases, use the completed case as the main episode and the upcoming case only as supplemental.

Purposive variation: recruit through at least three distinct routes when feasible; aim for at least half the core sample outside the researcher's close personal network; seek users across manual tools, specialist trip planners and AI-assisted workflows without hard equal quotas. Include at least two clearly satisfied current-workflow users if accessible; this is a counterexample target, not a reason to reject satisfied users or to demand artificially equal satisfaction groups. Vary device, travel frequency, budget flexibility, language comfort and access needs. Offer accessible remote or in-person formats; avoid excluding people for declining screen sharing or needing assistance. Record unmet coverage and avoid claiming the sample represents all Vietnamese travelers.

Channels (proposed, not contacted): independent outbound travel communities with moderator permission, university/alumni and workplace networks outside the founder's immediate friend group, general social travel groups and referrals that reach different people. Avoid mass unsolicited messaging, scraped member lists, recruiting only technology students, or relying on followers who already know TripMate. Limit one core planner per trip group; do not pressure friends or employees to participate. Track invitations, responses and refusals at an aggregate level, without recording unnecessary personal information.

### 5.4 Neutral recruitment copy (English master; translate into Vietnamese before use)

> We are researching how people in Vietnam plan independent leisure trips to cities in Southeast Asia. We would like to learn about your actual planning process, including what works well and what does not. The session is approximately 50 minutes, online or at an agreed accessible location. You do not need to use a particular app or prepare a perfect itinerary. Participation is voluntary. You may skip any question or decline to show personal material. If you are interested, please complete a short eligibility screener.

Do not advertise an AI planner, promise a better trip, or mention a desired pain point in recruitment. Any incentive should be a fixed, locally appropriate amount disclosed in advance, independent of positive feedback or concept preference; budget and payment process require approval. Do not condition it on recording consent or showing private material. Provide the information sheet before the interview. [M01, M05]

### 5.5 Screener (ready to translate and administer)

| ID | Neutral prompt | Response / routing |
|---|---|---|
| S01 | Are you 18 years old or older? | Yes / No / prefer not to say; no or unconfirmed -> out of initial adult protocol |
| S02 | Are you currently based in Vietnam? Which language is most comfortable for this interview? | Country confirmation; preferred language; no exact address |
| S03 | In the last 12 months, have you completed a leisure trip to a city in Southeast Asia outside Vietnam? If not, are you actively planning one in the next 90 days? | Completed / upcoming / neither; neither -> exclude or separate future research |
| S04 | Which city or cities, approximately when, and how many calendar days is/was the trip? | City names, month, duration; 3-7 days for core; no exact private travel dates required |
| S05 | Who decided most day-to-day activities on that trip? | Self/group / packaged-tour organizer / other; primarily fixed tour -> exclude core |
| S06 | Including yourself, how many people traveled or will travel? | 1 / 2 / 3 / 4 / 5+; 5+ -> contrast only |
| S07 | What planning activities did you personally carry out? | Open text first; examples only if needed; primary/co-planner with actual actions -> eligible; viewer -> secondary |
| S08 | Before that trip, how many independent trips outside Vietnam had you completed? | 0 / 1 / 2+ (optional exact number) / unknown; classify experience |
| S09 | Which tools or people did you use, if any? | Open response; multiple choices coded afterward; no app requirement |
| S10 | Overall, how well did your current way of planning work for you? | Worked well / mixed / poorly / not yet used / unsure; no exclusion based on satisfaction |
| S11 | What have you already done for the upcoming trip, if applicable? | Concrete actions; intention only -> not core upcoming case |
| S12 | Do you need any accommodations to participate comfortably? Preferred session format and available times? | Optional; no medical diagnosis requested |
| S13 | May we contact you to arrange a voluntary interview? | Explicit opt-in; collect minimal contact data separately |

Screen with S01-S08/S11 as eligibility and assignment. S09-S10/S12 guide variation and access, not selection for pain. In ambiguous cases verify the index trip and role without asking for sensitive proof. Avoid storing detailed contact data in the research analysis file. Do not ask for budget, age band, companion names or disability details at screening unless necessary for a justified research need.

### 5.6 Recruitment and execution stages

| Stage | Activity | Exit evidence |
|---|---|---|
| R0 Preparation | Approve scope, recruitment copy, consent, retention, budget, channels and interview guide; assign researcher role | Versioned protocol and authorized storage/contacts |
| R1 Pilot | Run one or two eligible interviews to check comprehension, time and neutrality | Revised guide with change log; include pilot data only if consent and core questions remain comparable |
| R2 Round 1 | Six total completed core sessions (eligible comparable pilots may count) | Session records, provisional codes, coverage and contradictions |
| R3 Interim synthesis | Review recurring problems, negative cases and sample gaps; adjust probes, not core selection criteria without versioning | Memo and targeted round-2 plan |
| R4 Round 2 | Six additional core sessions | 12 working-target cases, clear actual denominators and coverage |
| R5 Targeted extension | Up to three additional cases if needed; optional role/creator work separate | Evidence for unresolved comparisons or documented limits |
| R6 Decision review | Code final dataset, review counterexamples, apply segment rubric | Evidence-backed persona candidates, decision memo and D04/D05 handoff |

No participant sessions are scheduled here. Timing, recruitment spend and incentive are not approved. A single researcher may moderate and take structured notes; if a second reviewer is available, have them review interpretation of ambiguous cases. Leave time between sessions for notes and avoid overbooking. [M02, M06]

## 6. Interview protocol (50 minutes)

### 6.1 Setup and ethics

Moderator opens the session with the approved information sheet and consent. State that the research evaluates travel-planning workflows, not the person's ability; there are no preferred answers. Ask permission separately for participation, audio recording, screen observation, saving redacted artifacts, and any anonymous quote use. Participation without recording is acceptable. Never request booking codes, passports, payment details, account passwords, exact private hotel details or another person's personal information. If a screen contains private details, stop and ask the participant to hide them before continuing. Do not capture or retain a screen merely because sharing was permitted. Record a consent status and approved uses, not the participant's signature or identity in the analysis dataset. [M05]

Use the participant's preferred language. Translate the English master into natural Vietnamese, keep constructs and neutrality consistent, and pilot it. Record original Vietnamese evidence only if consent permits; add an English translation separately with a translation note. Do not silently polish a translation into a verbatim quote. Report whether a quote is exact, translated or paraphrased. Avoid letting the founder's preferred solution lead the discussion.

### 6.2 Session flow

| Time | Block | Goal |
|---:|---|---|
| 0-5 min | Introduction and consent | Confirm voluntary participation, rights, recording choices |
| 5-10 min | Index trip and planning role | Establish context and actual responsibilities |
| 10-23 min | Reconstruct pre-trip workflow | Observe sources, tools, decisions, transfers and effort |
| 23-33 min | Critical incidents, changes and verification | Capture concrete friction, alternative success and consequences |
| 33-41 min | Sharing, during-trip and constraints | Understand coordination, retrieval and context |
| 41-48 min | Alternatives, value and optional neutral concept probe | Identify actual switching triggers; keep concept separate |
| 48-50 min | Summary and close | Confirm interpretation, consented follow-up and omissions |

Use the following as a semi-structured guide, not a rigid survey. Ask the core questions in a comparable order; use probes only when not already answered. If time is limited, prioritize the recent-trip reconstruction, one concrete incident (or evidence that no material incident occurred), current alternatives and consent. Skip the concept probe before sacrificing behavioral evidence. The moderator may ask a clarifying follow-up but should not explain the proposed solution until behavior questions are finished. This approach is consistent with qualitative in-depth interviewing guidance. [M03]

### 6.3 Core questions and probes

| ID | Main question | Optional neutral probes / evidence to record | Maps to |
|---|---|---|---|
| Q01 | Tell me about the most recent trip that meets our discussion criteria. | Destination, approximate duration, party, whether completed/upcoming; no precise private dates | RQ01 |
| Q02 | Who did which parts of planning and who decided the final activities? | Example decision; shared vs delegated work; prior experience | RQ01, H06 |
| Q03 | When did you first start planning, and what did you do first? | Trigger, first artifact, sequence; how long before departure in broad units | RQ02 |
| Q04 | Walk me through the steps from that first action to the plan you actually used (or currently have). | Tools and why chosen; any transitions; show a redacted example if comfortable; note what was not done | H01, RQ02 |
| Q05 | Where did ideas for places or activities come from? What did you do with them? | Guide/video/blog/friend/search/AI/blank; what was saved, discarded or reused; why | H09, H12 |
| Q06 | Describe the last time you used another person's itinerary or other reference. If you did not, how did you start instead? | Which parts kept or changed; relevance; date/pace; manual transfer; what worked well | H02, H09 |
| Q07 | Which part of your planning worked especially well? Which, if any, took more effort than you expected? | Specific episode, actions, alternative used, assistance, estimate and confidence; what was not a problem | H01, H07, H11 |
| Q08 | Tell me about one specific change you made to the plan. If nothing changed, tell me how you kept the plan stable. | Trigger, before/after, repeated actions, known commitments, choices, outcome | H02, H07 |
| Q09 | How did you decide whether a place or activity would fit the day? | Actual hours, route, duration, timing, cost checks; what information was unavailable; no assumptions about conflict | H02, H04, H08 |
| Q10 | How did others become involved in planning or decisions, if anyone did? | Preferences, final decision, tools, examples of successful coordination; solo skip or ask if shared for another reason | H03, H06 |
| Q11 | How did you access your plan while traveling? If the trip has not happened, how do you currently access it and what do you expect to do? | Device, screenshots, network, update, failure or success; planned-only label | H03, H10 |
| Q12 | Tell me about the last time a shared detail changed, if applicable. | Who was informed, how version known, permission expectations, what went well or wrong | H03, H06 |
| Q13 | Tell me about a fact you checked before acting on it. Why did you trust or doubt it? | Source, review date, cross-check, unknown versus estimate, consequences; what no longer needed checking | H04, H08 |
| Q14 | Were there any practical circumstances that changed how you planned or accessed information? | Language, connectivity, time, access needs, pace, currency, device; ask without presuming a difficulty | H08, H10 |
| Q15 | If you plan a similar trip again, what would you keep about your current approach? What, if anything, would you change? | Actual recurring behavior vs future preference; why; what must not change | H07, H09, H11 |
| Q16 | Have you tried or abandoned any different planning tool? What happened? | Actual adoption/abandonment, setup, data import, trust, costs, switching barriers; no assumption of paid use | H11 |
| Q17 | Is there anything important we missed? Let me summarize what I heard; what would you correct? | Participant correction, disagreement, whether follow-up permitted | All |

When probing, distinguish a concrete event from a general opinion: when, what task, what happened, what was done next, what consequence, and what alternative worked. Ask for ranges rather than requiring exact historical minutes. Do not ask a participant to authenticate an account or reenact real travel transactions. For no-incident cases, record a positive or neutral episode with evidence rather than forcing a problem. In individual interviews with solo participants, mark non-applicable group coordination questions separately from unanswered questions.

### 6.4 Optional concept probe (only after behavioral interview)

Present a short, neutral storyboard with the same information for all participants who see it. Clearly state that this is a proposed workflow, not an existing tested product:

1. Browse a reusable city guide with a suggested ordered itinerary and source/review context.
2. Create an independent private trip; change dates, remove/reorder stops and retain user-selected commitments.
3. Inspect which facts need checking and share with an intended viewer.

Ask: Which step, if any, corresponds to something you actually did on the index trip? What would you still need to do elsewhere? What could make this worse than your current approach? What information or control would you need before relying on it? Would you start this way, continue your current workflow, or use neither for a similar task, and why? Record concept reactions separately as PLAN, even when enthusiastic. Do not count reactions as task success or switching. Do not ask "Would you use TripMate if it saved time?" or present fake live data. Later D10 tests compare actual behavior with equivalent inputs, not favorable opinions.

### 6.5 Optional creator and companion interview extensions

Creator questions (C01-C06, separate 25-35 minute study): describe the last published guide; how content was sourced and rights obtained; which data changes and how refresh is managed; how users currently reuse or request adaptations; what attribution, sharing, privacy and removal controls are needed; actual time/cost/revenue workflow if voluntarily disclosed and conditions under which structured curation would be useful. Do not request copyrighted materials without rights or infer marketplace viability from interest. Record supply costs as ranges with context, not platform revenue. Creator interest is not traveler demand.

Companion questions (V01-V04, separate 20-30 minute study): describe how you received the actual plan; which details you accessed while traveling and why; describe a change and whether it was understood; which access, edit or privacy permissions felt necessary and why. Record group-linked cases and distinguish viewer jobs from planner jobs. Do not expose another participant's responses to their companions.

## 7. Research data and privacy specification

### 7.1 Proposed data model (logical, no repository or database created)

Store private recruitment contacts separately from evidence. Use opaque IDs, e.g., P001 and T001; never use phone numbers or emails as research keys. Do not put raw consent, recordings, personal notes or identifiable travel material in Git, public portfolio, shared AI contexts or production app data. Only de-identified, appropriately consented extracts may be used in downstream docs. This is a proposed research-data policy, not a legal determination or a completed security audit.

| Record | Grain / key | Minimum fields |
|---|---|---|
| Recruitment log (restricted) | one invited/screened person; candidate_id | channel, eligibility status/reason, scheduling state, consent-to-contact, contact pointer in separate restricted store |
| Participant | one eligible interviewed person; participant_id | round, cell, role, experience bucket, party size, index_trip_id, trip status, tool categories, current satisfaction, access accommodation if needed, consent scope reference, session status |
| Index trip | one trip; trip_id | coarse destination(s), month or relative period, duration band/days, completed/planned, independent flag, group cluster ID if shared |
| Session | one interview; session_id | participant_id, protocol version, date, method, duration, moderator role, language, recording/observation/artifact/quote permissions, completion status, limitations |
| Episode | one concrete task/incident; episode_id | session_id, stage, trigger, task, source/tool, actions, outcome, consequence, workaround, time estimate/range and basis, evidence status, applicable hypotheses |
| Evidence | one discrete supporting or contrary observation; evidence_id | session_id, episode_id (if relevant), type, paraphrase/redacted quote reference, evidence locator, polarity, consent restrictions, uncertainty, created_at |
| Code assignment | one episode x code; episode_id + code_id | codebook version, polarity, coder, rationale, evidence IDs, severity, review status |
| Concept response | one concept question response; response_id | session_id, concept variant, response and rationale, PLAN label, no behavior-performance interpretation |
| Finding | one synthesized claim; finding_id | segment/role, claim, supporting and contrary evidence IDs, unique participant counts, applicable denominator, limitations, confidence tier, downstream decision |
| Decision | one review decision; decision_id | candidate segment, gate results, score components, evidence IDs, counterexamples, alternatives, unresolved issues, status, reviewer role, date |

Validation rules: unique keys; valid foreign keys; consent checked before attaching artifacts; no completed-trip incident derived solely from future intention; no group-sharing problem recorded for an inapplicable task; elapsed times marked observed/estimated/unknown; no zero imputation for missing values; distinct participants counted once per finding; duplicate group trip IDs flagged; documented codebook changes applied consistently or reported as non-comparable. Separate collected and excluded session counts. Record planned-only incidents as prospective or actually observed preparatory actions, never as travel outcomes. Keep original and translated text separate where consent allows.

### 7.2 Retention, access and withdrawal

Before recruitment, approve a named research contact, storage location, access control, retention and deletion process, and relevant privacy/legal obligations. Proposed minimum-retention practice: unsuccessful recruitment contacts deleted within 30 days of recruitment closure; scheduling contact data deleted within 30 days of final session/follow-up; raw audio/video and identifiable screenshots deleted within 30 days after transcription/synthesis; de-identified working notes retained for up to 12 months from D12 review for research audit, then reviewed for deletion. These are proposed maximum working windows, not law; shorten when possible and follow applicable obligations. If research is paused, do not retain data indefinitely. Store withdrawal linkage only as long as needed and inform participants of any practical limits once records are irreversibly anonymized or aggregated.

Access restricted to the authorized researcher and explicitly approved reviewers; raw data encrypted in transit and at rest where supported; no public links or AI uploads of identifiable materials. Obtain separate permission for recording, capturing artifacts and external quotation; decline without penalty. Provide contact and withdrawal route. If accidental sensitive data is collected, stop sharing, isolate and delete unnecessary data under the approved protocol; record the incident without reproducing private details. Do not publish real upcoming trip details. Confirm consent/retention controls before fieldwork rather than treating this draft as a signed consent form. [M01, M05]

### 7.3 Copy-ready participant information and consent checklist (draft)

- Purpose: learn how independent travelers plan and manage urban leisure trips; no evaluation of the participant's skill.
- What happens: approximately 50-minute conversation; optional demonstration of a redacted planning artifact; optional short concept discussion.
- Participation: voluntary, may skip questions or stop; incentive terms stated independently of feedback.
- Data: explain minimal notes, optional recording, optional saved artifacts, authorized reviewers, intended use in internal product research and any separately consented anonymous quotation.
- Contact and withdrawal: fill in the approved research contact and process; explain the retention windows and limits after irreversible anonymization before obtaining consent.
- Separate consent choices: participate; audio recording; screen observation; saving a redacted artifact; anonymous quotation outside the private research record; follow-up contact. Each optional choice may be declined. Record consent date and version.

Do not use until contact, approved storage, applicable privacy notice, retention and incentive terms are completed. Translate before recruitment. This draft is not a claim of legal compliance.

## 8. Evidence capture and analysis protocol

### 8.1 Operational episode worksheet

Complete one row per meaningful planning episode or explicitly satisfactory alternative. Example columns below are field names, not collected observations.

```text
participant_id | trip_id | session_id | episode_id | stage | trigger |
job/task | existing_tool | actions | outcome | consequence | workaround |
time_low_min | time_high_min | time_basis | severity | code_ids |
evidence_ids | polarity | hypothesis_ids | trip_status | uncertainty | notes
```

Use time_basis = OBSERVED_SESSION, RETROSPECTIVE_ESTIMATE, PROSPECTIVE_ESTIMATE or UNKNOWN. Keep observed session time separate from retrospective planning duration. If an interviewee reports spending two evenings planning, record the reported expression/range rather than fabricate minutes. Do not sum overlapping episodes into a precise total. A future matched prototype comparison must record comparable elapsed time separately.

### 8.2 Initial codebook

| Code | Include | Exclude / contrast |
|---|---|---|
| SOURCE_DISCOVERY | Finding and selecting source material | Actual plan assembly |
| TRANSFER_REWORK | Repetitive copying, organizing or re-entering information | Deliberate exploration enjoyed by participant unless meaningful burden is demonstrated |
| GUIDE_RELEVANCE | Fit or mismatch of a guide with destination, duration, interests, constraints | Unspecified positive opinion |
| ADAPT_CONSTRAINT | Changes for dates, pace, fixed events or practical constraints | Mere wish for automatic optimization |
| VERIFY_FACT | Checking hours, costs, routing or source accuracy; confidence and unknowns | Claim that all sources are unreliable without an example |
| COORDINATE | Group preferences, decisions, shared plan updates | Expense-only issue unless explicitly tied to itinerary job |
| ACCESS_RETRIEVAL | Finding and using plan, device/network/availability | Hypothetical offline problem without a relevant event (code PLAN separately) |
| AGENCY_CONTROL | User retains or loses control over choices, edits, ownership or privacy | General app aesthetic preference |
| WORKFLOW_SUCCESS | Specific current workflow or alternative adequately solves a job | Praise for TripMate concept without experience |
| SWITCH_BARRIER | Actual reasons for adoption, abandonment or refusal; setup and habit | Stated willingness without action (PLAN) |
| LOCAL_CONTEXT | Specific language, transit, currency, timing or cultural information issue | Nationality alone |
| OUT_OF_SCOPE | Expense settlement, booking, journal, social, landmark recognition or other job outside core | Automatically making a backlog commitment |
| NEGATIVE_CASE | Contradiction to an important working hypothesis, link to episode and relevant code | Missing evidence or refusal to answer |

Allow multiple codes per episode. Add inductive codes when an important behavior is not covered; maintain version, inclusion/exclusion rule, example ID and rationale. Code polarity SUPPORTS / CONTRADICTS / MIXED / NEUTRAL / UNKNOWN for each hypothesis. A user can both encounter a problem and solve it satisfactorily with a competitor; retain both. Avoid forcing every story into PH-01-PH-04. Compare across sessions and include positive current-workflow examples.

### 8.3 Severity and frequency

Severity is a qualitative ordinal rubric for an episode's actual reported or observed consequence, not the researcher's excitement about a feature.

| Level | Definition |
|---|---|
| 0 | Task completed without meaningful difficulty; current approach good enough |
| 1 | Minor inconvenience or extra action with little consequence |
| 2 | Meaningful repeated effort, delay, compromise or coordination cost, with concrete example |
| 3 | Substantial disruption, abandoned plan, missed intended activity, material cost or serious trust/coordination impact with a described consequence |
| U | Unknown, not applicable, insufficient evidence, or prospective consequence only |

Do not use severity 0 for missing evidence. Record self-report vs observed basis and approximate consequence; do not extrapolate safety or monetary impact. For planned-only cases, an actual preparatory incident can have severity, but a future hypothetical disruption cannot. Frequency: count distinct relevant participants with a coded episode, not number of mentions; also retain episode counts for detail. Record how often the event happened within the index trip only if the participant can describe it (once, repeated, unknown). Across-trip frequency needs separately described cases or explicit reported counts. Do not treat a purposive sample share as a market prevalence estimate.

### 8.4 Synthesis sequence

1. Within 24 hours of a session where feasible, create a de-identified summary, episode rows, evidence links, consent restrictions and uncertainty notes. Confirm recording/artifact retention policy. Mark missing questions explicitly.
2. Code evidence independently from feature reactions. Use a comparable codebook and polarity; keep verbatim/redacted quotation, paraphrase and inference distinct. Identify successful alternatives as well as failures.
3. After round 1, build an affinity map by job, context, trigger, consequence and workaround; compare four cells; review channel bias, missing groups and ambiguous role classifications. Revise probes with version history.
4. After round 2, review negative cases and apparent clusters; check whether differences reflect trip complexity, planning style, tools, access needs or role rather than experience alone. Use additional interviews to distinguish unresolved explanations.
5. If a second reviewer is available, independently code a subset of approximately three varied sessions and discuss disagreements; document changes and re-code affected evidence. If working alone, re-code selected cases after a break and explicitly note single-researcher bias. Do not invent inter-rater agreement.
6. Build the evidence matrix by participant and hypothesis. For each claim, list unique supporting, contrary, mixed and unknown participants, applicable denominators, strongest evidence IDs, competing explanations and actual tool baselines.
7. Draft evidence-backed working personas only when the promotion rule in section 3.1 is met. Separate core job patterns from demographics; retain unresolved proto-personas as hypotheses.
8. Apply the segment decision rubric in section 9. Handoff evidence IDs and open questions to D04/D05; never replace observations with an unsupported synthesized story.

### 8.5 Finding and persona templates (blank)

```text
Finding ID: F___
Claim and context:
Relevant segment/role and index-trip status:
Supporting evidence IDs / unique participants:
Contrary or mixed evidence IDs / unique participants:
Applicable denominator / unknown or skipped cases:
Observed artifacts or actions versus retrospective reports:
Alternative explanation and current workflow:
Confidence tier and limitation:
Decision affected / next test:
```

```text
Persona ID / version / status (HYP or evidence-backed working):
Behavior pattern and boundary conditions:
Job and triggers:
Actual workflow and alternatives:
Needs tied to consequences:
Supporting evidence IDs and counterexamples:
Coverage / confidence / unknowns:
Design implications to test (not commitments):
```

Confidence tiers: tentative = limited or primarily prospective/one case; converging = several independent specific cases with context and reviewed contradictions; stronger qualitative support = repeated concrete cases across channels with corroborating ART/OBS where available and no unresolved decisive contradiction. None establishes market prevalence or product superiority. Use a tier only when actual evidence exists. Current status for all findings/personas: not assessed.

## 9. Target-segment selection framework

### 9.1 Mandatory gates before scoring

| Gate | Requirement | Evidence |
|---|---|---|
| G-A Coverage | Sufficient comparable completed-trip and planner cases for candidate; actual cell and channel counts recorded; aim for at least 3 independent supporting cases for a distinct core pattern | Recruitment and episode matrices; case linkage and limitations |
| G-B Material job | Repeated concrete guide-to-plan/adaptation job with at least one severity-2/3 consequence or meaningful repeated effort, not merely a desire for more features | Traceable episodes, support/contradictions |
| G-C Alternative gap | Existing workflows assessed, including at least one meaningful satisfactory or contrary case in the study; specific unmet aspect or testable improvement identified | Current tools and reasons, not just concept enthusiasm |
| G-D Bounded scope | Job plausibly testable by curated guide, independent edit and controlled sharing; not dependent on expense/booking/marketplace or unverified autonomous AI | D01/D02 boundaries; candidate prototype tasks |
| G-E Ethical/data feasibility | No known blocking data rights, privacy or access issue for the proposed study/prototype; unknowns explicitly handed to D08/D11 | Consent, content-source candidate and risk note |

G-E is a discovery feasibility screen, not a substitute for a later licensing or engineering audit. Mark each gate PASS / FAIL / UNKNOWN with rationale. Missing evidence is UNKNOWN, not PASS. A FAIL or material UNKNOWN prevents a validated target recommendation, but may permit a provisional next research step with approval. Do not treat the score as a workaround for privacy or scope constraints.

### 9.2 Weighted qualitative comparison (proposed decision aid)

Use anchored scores 0-3 with evidence IDs. These are reviewer judgments on qualitative evidence, not measured market sizes or predicted conversion probabilities. Weights are proposed before fieldwork; record any change and run a sensitivity check. No scores are assigned in this version.

| Criterion | Weight | 0 | 1 | 2 | 3 |
|---|---:|---|---|---|---|
| C1 Job materiality | 25 | No meaningful issue in observed cases | Minor/isolated | Several concrete meaningful incidents | Repeated substantial or high-consequence work with corroboration |
| C2 Living Guide relevance | 20 | Guide reuse irrelevant | Occasional vague relevance | Specific reference-to-plan adaptation job | Repeated concrete reuse/adaptation task, clear required controls |
| C3 Alternative gap and switching | 20 | Current solution sufficient | Small benefit, strong switch cost | Specific gap and plausible trigger | Repeated unmet gap with actual workarounds; still requires prototype test |
| C4 Opportunity recurrence | 10 | Rare or no repeat job | Occasional, weak evidence | Recurrent job in relevant trips or meaningful single-trip burden | Repeated recent job across trips/cases with evidence |
| C5 Reach and content fit | 10 | Recruitment/content impractical | Limited access or poor coverage | Feasible bounded recruitment and guide coverage hypothesis | Clear reachable channels and evidence-informed content examples; rights still pending |
| C6 MVP feasibility | 15 | Depends on excluded capabilities | Major unvalidated dependencies | Core flow likely testable with bounded additions | Core flow directly testable; no known blocking dependencies in discovery |
| Total | 100 | | | | |

Normalized score = sum(weight_i * score_i / 3), only when all six criteria have a defensible score. If any criterion is unknown, show its missing status and score interval: lower bound from known weighted scores, upper bound adding all missing weights; this is a decision uncertainty range, not a confidence interval. Do not renormalize missing criteria or rank unknowns as zero. Report gates first, then criterion rationale and score. A numeric ranking must not override major contradictions, tiny samples, content rights, or access-control risks.

Sensitivity: compare equal weights and a predeclared alternative emphasizing MVP feasibility (C1 20, C2 20, C3 20, C4 10, C5 10, C6 20). If the recommended segment changes materially, or score intervals overlap in a way that matters, mark the choice unstable and investigate the decisive criterion. Do not present small point differences as reliable ordering. Prefer a documented behavior-defined cross-cell segment when the job pattern is consistent and more actionable than cell labels. If two cells are similar, choose the simpler bounded pilot only with explicit rationale and review, not by fabricated precision.

### 9.3 Blank comparison record (as of 2026-11-29)

| Candidate | Actual sample / evidence | Gates | C1-C6 | Score | Decision |
|---|---|---|---|---|---|
| SEG-A | None collected | UNKNOWN | Not assessed | N/A | Recruit |
| SEG-B | None collected | UNKNOWN | Not assessed | N/A | Recruit |
| SEG-C | None collected | UNKNOWN | Not assessed | N/A | Recruit |
| SEG-D | None collected | UNKNOWN | Not assessed | N/A | Recruit |

SEG-E and SEG-F are not competing consumer segments and are not scored against these four. The current active-planner beachhead is a provisional research focus, not a validated winner. No fabricated ratings or survey percentages are included.

### 9.4 Decision outcomes and approval

- GO TO PRODUCT DEFINITION / PROTOTYPE: gates supported with traceable qualitative evidence, meaningful repeated job and clear existing alternative; document a narrow target and what still needs testing. This does not authorize major implementation or prove adoption.
- ITERATE / EXTEND: evidence is mixed, cells are thin, the job is real but current concept or comparator is wrong, or content/data scope is unclear. Specify the missing evidence, recruit targeted contrast cases or adjust concept. No claim of validated persona.
- RECONSIDER: credible evidence shows current workflows are good enough, guide reuse is not desired, switch cost dominates, or the most important jobs require excluded capabilities. Reconsider segment or primary job before expanding the product.
- HOLD: consent, privacy, data-rights or practical research conditions prevent safe/valid work; resolve before continuing.

Record decision ID, date, reviewer/owner role, supporting and contrary evidence IDs, alternatives considered, scope trade-offs, unknowns, next test and review date. The project owner must explicitly approve a target and any scope amendment. An attractive score does not satisfy D10's controlled comparison or release guardrails.

## 10. Handoff to product and engineering discovery

| Destination | Inputs from D03 | Required output / dependency |
|---|---|---|
| D04 User Problems & JTBD | H01-H12 evidence, episode codes, severity, actual alternatives, counterexamples | Prioritized jobs grounded in specific situations; no unsupported frequency claims; separate feature preference from need |
| D05 Travel Journey Mapping | Index-trip stages, triggers, actions, tools, changes, access/sharing episodes | Current journey map with evidence IDs and branch cases; proposed future journey labeled separately |
| D06 Living Guide Model | Guide relevance, adaptation and trust examples, ownership/viewer needs | Guide/version/trip model and copy/update/permission semantics; preserve independent edits and explicit unknown states |
| D07 Feature Architecture | Evidence-backed jobs and candidate constraints | Dependency-aware scope; no feature parity race; identify which capabilities need further tests |
| D08 Data/API Feasibility | Actual sources and facts checked, language/network/access needs | Source rights, data freshness, attribution, coverage, cost and fallback evaluation; no provider commitment |
| D09 Business Model | Actual alternatives, recurring planning jobs, optional curator evidence | Willingness-to-pay research and bottom-up scenarios; no inference from hypothetical preferences |
| D10 MVP Scope & Success | Target hypothesis, baseline tools and high-value tasks | Matched comparison with relevant direct competitor and real current workflow; approve metric contracts and release criteria |
| D11 Risks | Bias, privacy, content, access, switching and feasibility uncertainties | Risk owner roles, mitigation and tests; unresolved critical issues block release |
| D12 Review | Evidence, decision register, upstream amendment proposal and gaps | Explicit review/approval; preserve D01/D02/D03 versions |

D02's B01-B08 remain pending. Select the direct benchmark comparator after participant evidence and product availability checks (e.g., Mindtrip, Stippl, Wanderlog, mapv.io, Tripical or TripUp where relevant); do not choose a weak baseline deliberately. D02's draft formative prototype thresholds (80% core task success, 25% lower matched median time, 80% source comprehension, 100% critical integrity tests) remain candidates for D10, not interview success metrics. Prototype comparisons require matched content/briefs, counterbalanced order, reported failures and no fake live data. D03 does not finalize provider, client stack, feature architecture, pricing or launch dates.

Maintain D01/D02 integrity principles: guide source/version reference, trip independence, no silent guide updates, authorized copy fields only, private default access, server-side permission/revocation, explicit dates/timezones and unknown facts. Do not convert a participant request for AI, budget or community into an approved MVP feature. TripMate and OpsLens remain separate, with priority governance unchanged.

## 11. Risk and mitigation register

| Risk | Effect | Proposed mitigation / evidence to review |
|---|---|---|
| Convenience and founder-network bias | Overly favorable or narrow sample | Multiple channels, outside close network, include satisfied existing-tool users; report actual composition |
| Recall and reconstruction bias | Inaccurate past duration and sequence | Anchor to recent trip, consented artifacts, ranges and evidence type; do not force exact estimates |
| Leading questions and concept priming | Confuses approval with unmet need | Behavior-first interview, neutral probes, optional concept last and separate coding |
| Planned vs completed cases mixed | Imagined outcomes treated as actual | Separate status, completed-trip minimum, no hypothetical severity or travel outcomes |
| Confounding experience and trip context | Misleading persona distinctions | Record party, role, tools, complexity, language and planning style; seek contrasts |
| Small sample / pseudo-replication | False precision and broad claims | Unique participant denominator; link group trips; no market percentages or significance tests |
| Exclusion and accessibility | Misses people with relevant access needs | Accommodations, varied recruitment, record gaps, separate follow-up as needed |
| Translation and single-coder interpretation | Lost meaning, confirmation bias | Pilot localized prompts, preserve consented original/translation, reviewer or re-code checks |
| Privacy / third-party information | Exposure of sensitive itineraries, receipts or accounts | Minimal data, separate consent and storage, redaction, restricted access, retention and withdrawal |
| Content rights and freshness | Unusable pilot guides or unsupported feasibility promises | Separate supply investigation and D08 audit; explicit unknowns and no guaranteed travel feasibility |
| Feature scope drift | Expenses or booking distract from core job | Code OUT_OF_SCOPE; use gate G-D and D10 review |
| Interview cap reached without clarity | Premature target claim | Report uncertainty, targeted extension or HOLD/ITERATE; no arbitrary saturation assertion |

## 12. Decision register, deliverables and acceptance

| ID | Decision | Status | Rationale |
|---|---|---|---|
| TRIP-D03-DEC01 | Recruit active planners within Vietnamese-first short outbound urban SEA context | Proposed | Inherits D02; bounds research and primary job |
| TRIP-D03-DEC02 | Compare four cells defined by experience and party; treat other behavior as overlays | Proposed | Avoid overlapping or demographic personas |
| TRIP-D03-DEC03 | Target 12 core interviews, 6+6, up to 3 targeted extras; separate optional populations | Proposed | Operationalizes D02's 10-15 qualitative target |
| TRIP-D03-DEC04 | Use behavior-first, consented artifact-supported study; recruit satisfactory alternatives | Proposed | Falsification and comparator evidence |
| TRIP-D03-DEC05 | Apply evidence gates and qualitative scoring only after data | Proposed | Avoid fake certainty and unsupported market selection |
| TRIP-D03-DEC06 | Keep proto-personas unvalidated until evidence promotion and review | Required research integrity rule | No primary observations exist |
| TRIP-D03-DEC07 | No upstream file changes, stack freeze, feature approval or major implementation | Carry forward | D01/D02 and Foundation boundaries |

| Exit item | Current status |
|---|---|
| Reviewed D01/D02 and inherited hypotheses/boundaries | Drafted and source-aligned |
| Operational segmentation and proto-persona hypotheses | Drafted |
| Recruitment matrix, neutral copy and screener | Drafted; budget/contact/channel approval pending |
| Interview protocol, optional roles, consent and retention proposal | Drafted; localization, privacy review and pilot pending |
| Data schema, coding rules, evidence and decision templates | Drafted; no research dataset collected |
| Actual eligible participant recruitment and interviews | Not started in this artifact |
| Evidence-backed personas and final target decision | Not assessed / pending fieldwork |
| D02 hands-on competitor benchmarks and D10 comparative test | Pending; separate from D03 drafting |

**D03 document exit:** research plan delivered for review. **D03 empirical exit:** not met. Complete or explicitly revise the sample plan; collect consented traceable evidence; analyze supporting and contrary cases; document persona/segment choice or justified uncertainty; hand off D04/D05 evidence. The next execution task is R0-R1 (approve research setup and pilot), then recruit round 1. D04 and D05 may be drafted as hypotheses in parallel but must not claim primary findings until evidence exists. No real interview, recruiter outreach, dataset, repository, app test, consent record, or approved target segment has been created by this document.

## 13. Source register and reproducibility

Internal inputs (read directly for this version):

| ID | Artifact | Relevant sections / limit |
|---|---|---|
| I01 | `TRIP-D01_Product_Charter_v0.1.md` (2026-11-29) | Sections 2-9, 11; proposed charter, not user evidence |
| I02 | `TRIP-D02_Market_Competitor_Research_v0.1.md` (2026-11-29) | Sections 2.3, 4, 6-10 and source register; desk research only, not re-audited here |
| I03 | `phucs-ecosystem-foundation-v0.1.md` (2026-11-27) | Sections 3, 5, 7-9; proposed workstream governance and boundaries |

D02 market figures and competitor statements are inherited context. Refer to its source IDs S01-S37 for provenance, population and caveats. This artifact does not refresh market numbers or independently re-test competitor functionality. D02's public-source claims should be rechecked at its own verification gate.

Method references reviewed on 2026-11-29 (used to inform protocol, not validate TripMate personas):

| ID | Reference | Use and limit |
|---|---|---|
| M01 | GOV.UK Service Manual, [Finding participants for user research](https://www.gov.uk/service-manual/user-research/find-user-research-participants) | Recruit likely users with variation and accommodations; minimize recruitment data and avoid bias; UK service guidance, not Vietnam legal advice |
| M02 | GOV.UK Service Manual, [Plan user research for your service](https://www.gov.uk/service-manual/user-research/plan-user-research-for-your-service) | Iterative small qualitative rounds; not a statistical sample rule |
| M03 | GOV.UK Service Manual, [Using in-depth interviews](https://www.gov.uk/service-manual/user-research/using-in-depth-interviews) | Interview planning, logical guide and session setup |
| M04 | Malterud K, Siersma VD, Guassora AD. Sample Size in Qualitative Interview Studies: Guided by Information Power. *Qualitative Health Research*. 2016;26(13):1753-1760. [DOI](https://doi.org/10.1177/1049732315617444), [PubMed](https://pubmed.ncbi.nlm.nih.gov/26613970/) | Information-power rationale; reviewed abstract, not a claim that 12 interviews are sufficient |
| M05 | GOV.UK Service Manual, [Getting informed consent for user research](https://www.gov.uk/service-manual/user-research/getting-users-consent-for-research) | Transparent purpose, voluntary participation, data use/retention and consent; adapt to applicable local requirements |
| M06 | GOV.UK Service Manual, [Plan a round of user research](https://www.gov.uk/service-manual/user-research/plan-round-of-user-research) | Define objectives, recruit and schedule, arrange notes/recording; operating guidance |

Version control: preserve this v0.1 as the pre-fieldwork protocol. Save actual recruitment counts, screener and interview versions, deviations, coded evidence, decision review and a new D03 revision or separate findings artifact after research. Do not put raw personal data into the project repository. Proposed path: `docs/00-discovery/TRIP-D03_Target_Users_and_Personas_v0.1.md`. No repository path has been created here.
