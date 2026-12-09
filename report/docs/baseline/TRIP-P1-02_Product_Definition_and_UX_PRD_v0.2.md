# TripMate | Product Definition & UX — Social Travel Platform

**ID:** TRIP-P1-02 | **Version:** v0.2 | **Date:** 2026-11-30  
**Status:** Revised product-definition draft; social direction confirmed by owner; detailed feature scope and visual design proposed.  
**Supersedes:** [P1-02 v0.1](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md) for positioning, navigation, social scope and design direction. Preserve its compatible functional contracts, acceptance scenarios and research record.  
**Authority:** [P1-01](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md), [ADD01](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md), owner feedback after P1-02 v0.1 and subsequent acknowledgment.

## Executive summary

TripMate is a **social travel platform and portable travel companion**, not merely an itinerary editor with an optional feed. Its product loop is Discover → Save → Plan → Experience → Share → Discover again. The differentiating design hypothesis is actionable travel content: a place, post or reusable guide can become a useful input to an independent personal trip without copying sensitive details or requiring the traveler to reconstruct a plan from screenshots.

Four stable destinations anchor the product: **Today, Explore, Trips and Community** (Community is a working label). The first is personal and time-sensitive; the second is destination-led; the third is an owned planning workspace; the fourth is people-led. They share structured content and a consistent saved library, not four duplicate feeds. Mobile serves inspiration and actual travel; web supports both social browsing and more spacious planning. The prior Dayline direction and green/cream palette are rejected; neither replacement colors nor a final navigation layout or high-fidelity design are approved.

A small private social sandbox is sufficient to demonstrate the loop. Use fictional profiles, original or eligible media and a small curated corpus. No public registration or distribution, paid APIs, monetization, or actual community growth is required. Flutter mobile and web remain owner directions. Firebase Spark is a candidate for authenticated metadata sync, not a selected infrastructure or general-purpose media store. Prepared offline reading remains core; automatic offline writes, media upload infrastructure and real-time collaboration are not prerequisites. Preserve guide version isolation, trip ownership, authorization, fact provenance and recovery. The goal is a usable personal product with a coherent social experience, not an Instagram-scale implementation.

## 1. Decision overlay and boundaries

| Decision | Status | Implication |
| --- | --- | --- |
| Social travel network as product direction | Owner established, latest feedback | Community is a primary destination, not merely a deferred post-trip feature. |
| Today / Explore / Trips / social area | Owner established | Four top-level destinations; exact order, label and icon remain design candidates. |
| Reject prior UI colors and layout | Owner established | Do not treat Dayline tokens, green/cream palette or previous wireframes as final. |
| Flutter mobile + web; local development first | Owner established, P1-01 OD-04 | Both surfaces support the core loop; web framework remains open. |
| Portable use and zero incremental cash | Owner established, OD-06/07 | Prepared phone access independent of laptop/network; no paid dependency. |
| Insight-driven desk research | Owner established, OD-02/03 | Use observations and design judgment; no recruitment or statistical validation gate. |
| Private distribution, noncommercial | Owner established | Social functionality is demonstrated inside a closed sandbox; do not equate social with public internet. |
| Actionable posts, minimal feed and saved-place model | Product proposal | Review scope during P1-03/05; no automatic blanket approval inferred from acknowledgment. |
| Optional Firebase sync | Candidate | Prove permissions, quota and revision behavior; no real-data upload authorization inferred. |

Historical references remain immutable. D01's broader vision already allows later community; this revision advances a small Community slice into the proposed first product scope. P1-01's exclusion of public accounts and marketplace remains intact. P1-02 v0.1's positioning as explicitly not a social network, three destinations, Dayline palette and broad exclusion of trip publication no longer govern the revised PRD. FE-30 remains deferred for general trip-to-guide authoring; the narrowly scoped, sanitized reusable itinerary attachment proposed below is a separate social contract. D06/D07 and D10/D11 controls still apply. Foundation G5 remains guide → independent trip → editable itinerary → access-controlled sharing; social posting cannot substitute for any of those checks. No code or gate result is implied by this PRD.

## 2. Design research: mechanisms rather than market proof

Sources [S01–S07] were reviewed for this revision. Retain [P1-02 v0.1 §2 and §10](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md) for earlier travel and portability research. Official pages describe advertised functionality; they do not prove satisfaction, actual performance, differentiation or demand. No competitor account was tested. The following are subjective product insights, not interview findings.

| Insight | Observed reference | Proposed TripMate behavior |
| --- | --- | --- |
| SI-01 — Inspiration becomes valuable when recoverable | Pinterest boards organize saved Pins [S01]; v0.1 I-07/I-08 identifies notes/maps switching | One Saved library: save a post, place or guide by type; access from Explore and Trips, avoid duplicate collections systems. |
| SI-02 — Social and planning can be connected | Stippl describes published trip discovery and reuse, profiles and following [S02] | Posts may attach a place or reusable itinerary. Each attachment has a clear action; reuse creates a separate private trip. This is not a novel mechanism by itself. |
| SI-03 — Audiences are different from ownership | Stippl distinguishes read-only shared itinerary from private budgets and documents [S03] | Maintain a separate social projection, explicit live Trip sharing, and private owner records. Do not share via unrestricted bearer link. |
| SI-04 — Travel visibility is sensitive | Polarsteps offers separate profile/trip and location visibility controls [S04] | Omit precise live location, lodging, exact upcoming dates and private notes from social defaults. Preview the actual audience projection. |
| SI-05 — Appreciation differs from practical intent | Pinterest distinguishes reaction from saving [S05] | Like/reaction is optional social signal; Save records private retrieval intent; Add to Trip is a deliberate planning action. Never conflate these. |
| SI-06 — The product must work without a network | v0.1 I-02/I-05/I-09, Firestore cache limitations [S06] | Today reads a verified local snapshot without depending on remote photos/feed; no implication of live freshness. |
| SI-07 — Fast planning matters more than visual density | v0.1 I-06/I-07 and D04 transfer/adaptation jobs | Contextual actions, one trip picker, minimal setup and explicit confirmation; desktop supports a split editor. |
| SI-08 — Cross-device behavior must be predictable | Firestore documents same-document last-write-wins and transaction constraints [S06/S07] | Confirm revision, distinguish prepared/pending/current state, avoid background overwrite; require actual device proof. |

Design judgment: use travel photography and editorial hierarchy to create energy without loud surfaces. Social products are references for interaction patterns, not templates to clone. Previous discussion identified Instagram, Lemon8, Rhyme and Otta as further research candidates; no feature claims about those products are newly verified here. Explore their actual mobile/web flows in a later visual-design pass rather than expanding the PRD endlessly.

## 3. Product architecture and information architecture

```mermaid
flowchart LR
    E[Explore: destinations and places] --> S[Saved library]
    C[Community: people and posts] --> S
    E --> G[Guide preview]
    C --> G
    S --> T[Trips: private planning]
    G --> T
    T --> D[Today: travel execution]
    D --> T
    T --> P[Explicit sanitized post composer]
    P --> C
```

The feed and Explore can reference the same Post/Place/Guide, but neither owns the other. A guide is versioned reusable content. A trip is an independently owned editable plan. A post is a separately owned social publication, not a Trip made public. A bookmark is a private relationship to content; adding to a trip creates a planning record. A direct ShareGrant authorizes an existing account to see a defined live trip projection; a post does not grant that access.

| Destination | Primary question | Primary content and actions | Boundary |
| --- | --- | --- | --- |
| Today | What matters to me now? | Upcoming trip, current day, next planned commitment, offline readiness, resume planning | No algorithmic feed; no claim about actual location or venue availability. |
| Explore | Where could I go and what could I do? | Destination browsing, places, guides, curated collections, relevant posts, search, Save/Add/Use guide | Place/topic-led, not a clone of following feed. |
| Trips | What have I planned or saved for this trip? | Trip library, creation, day editor, unscheduled items, reviews, offline preparation, controlled sharing | Private by default; publish is separate and explicit. |
| Community | What are other travelers sharing? | Chronological feed, post detail, profile, composer, structured attachments, save and lightweight interaction | Closed sandbox only; no access to private trips merely by following. |

Shared entry points: account/profile via avatar; Saved from Explore and Trips; place/guide detail opened from any tab; contextual Create post in Community (not a fifth tab). Back returns to previous tab/scroll/day context. Retain selected tab and trip when switching; do not lose unsaved edits. Opening a Place or Post must preserve the origin and return path. If destination search returns a post, label it as a post and use the same detail view as Community. Do not duplicate records per tab.

### Today states

| State | Layout priority | Primary action |
| --- | --- | --- |
| No trip | Welcome, one clear route to Explore, recent saves if available | Explore / Start trip |
| Undated draft | Resume current trip, unresolved planning tasks | Continue planning |
| Upcoming dated trip | Countdown calculated in trip timezone, preparation status | Open trip / Prepare offline |
| Active trip | Today date, next known scheduled commitment, compact timeline, unscheduled items | View item / Open trip |
| Multiple active trips | Explicit trip selector; remember selected trip | Select trip |
| Completed or closed trip | Last trip summary and optional explicit post composer | Browse trips / Share selected experience |

No background location or automated reminders are necessary. Dates, timezones and missing times retain D06 semantics; 'Next' is determined by recorded plan, not verified real-world availability. On an undated plan, show day number rather than fabricate a current date.

## 4. Proposed scope: one social loop, not a full social network

Retain the portable catalog of 25 Must, 2 Should, 5 Deferred in P1-02 v0.1 §3.3 as a starting proposal for inherited FE-01–32. Revisit D07/D10 dependencies in P1-05. The counts below are new *product-level social contracts*, not additions to the historical FE identifiers or a commitment to a final effort estimate.

| ID | Priority candidate | Contract | Minimum proof |
| --- | --- | --- | --- |
| SOC-01 | Must | Private social feed and seeded profiles | Two or more fictional accounts, bounded chronological feed, profile drilldown, no public access. |
| SOC-02 | Must | Post detail and composer | Text plus optional eligible bundled image reference; explicit author, preview, publish/edit/remove; draft and failed states. |
| SOC-03 | Must | Structured place/guide attachment | Open an eligible Place or immutable GuideVersion; save or start independent trip. No inferred place identity from free text. |
| SOC-04 | Must | Saved library | Save/unsave posts, places, guides; retrieve by type; unavailable source handled gracefully. |
| SOC-05 | Must | Place to trip / post to trip | Add a selected place to an existing trip/day or unscheduled; use a guide only via exact version preview and copy. |
| SOC-06 | Must | Sanitized itinerary attachment | Select shareable items from own trip, preview redacted projection, publish separate reusable snapshot after confirmation; copy eligible snapshot into independent trip. |
| SOC-07 | Must | Minimal social access and lifecycle | Authenticated sandbox audience; author-only mutation; removal and blocked access cannot leak content via feed or references. |
| SOC-08 | Should | Reactions | Toggle own reaction, no duplicate counts or private data leak; deterministic fixture proof. |
| SOC-09 | Should | Follow | Follow/unfollow known profiles; optional Following filter, no recommendation service. |
| SOC-10 | Should | Comments | Flat text comments, author deletion, bounded page, report/hide control if other people admitted. |

This adds one thin end-to-end social vertical slice, not ten separate screens/services. Must contracts can share one composer and detail UI; if effort expands, deliver SOC-01–05 first, then SOC-06/07 as a gated publish milestone. SOC-07 access controls apply to all real social data from the beginning; it cannot be postponed. The product is not complete as a social travel companion if the social-to-trip loop is missing. Proposed fixture bounds: one city, 20–50 eligible places, one or two guides, three fictional profiles, 8–12 short posts, a few owned trips. Counts are development targets, not actual acquired data.

**Not now:** public discovery/registration, creator payouts, marketplace, advertising, DMs, group chat, stories/reels, live location, live collaboration, recommendation models, automated moderation at scale, bookings, expense settlement, large media uploads, offline social writes and world-wide data. A photo-rich experience can be demonstrated with original local assets and text-first fallback. Do not require a paid storage service or embed image bytes in Firestore documents. Real multi-user admission needs an explicit privacy and moderation review; synthetic accounts alone are enough for personal development. Owner may change scope later without converting this draft into evidence.

## 5. Screen inventory and layout behavior

| Family | Mobile | Web | Key states/actions |
| --- | --- | --- | --- |
| UX-01 Identity | Welcome / private sign-in | Same purpose | Fixture vs sync mode; no public signup; offline prepared owner path. |
| UX-02 Today | Read-first day view | Compact personal overview | Empty/upcoming/active/closed; trip selector; offline status. |
| UX-03 Explore | Editorial browse and search | Responsive destination gallery | Results typed as Place, Guide, Post; no-match, filter, save. |
| UX-04 Guide preview | Header and ordered days | Preview beside gallery or full page | Exact version, source, copy summary; unavailable re-preview. |
| UX-05 Create trip | Compact form | Dialog or workspace entry | Blank/guide; explicit confirm; uncertain create recovery. |
| UX-06 Trips | Owned/shared groups | Trip library | Distinct access and prepared state; resume/create. |
| UX-07 Workspace | Day strip and editable timeline | Day rail, timeline, conditional inspector | Add/move/edit, review, save/cancel, date change, reorder. |
| UX-08 Place/item detail | Sheet or page | Contextual inspector | Address, source status, Add to trip; item-specific notes/time; no private leak. |
| UX-09 Plan review | Issues linked to timeline | Inline review panel | Known conflict and unknown coexist, no blanket clearance. |
| UX-10 Prepare/sync | Device-scoped status sheet | Trip panel | Download/update/remove; revision, network, quota and recovery. |
| UX-11 Access/settings | Contextual account/trip panels | Same contracts | Grant/revoke, close/delete, privacy, sign-out, credits. |
| UX-12 Community | Feed with stable scroll | Centered reading column, contextual side rail only if useful | Chronological, pagination, empty/error/offline, composer. |
| UX-13 Post detail | Photo/text + attachment action | Dedicated reading view | Save, place/guide reuse, optional reaction/comments, author menu. |
| UX-14 Profile | Avatar, bio, eligible posts | Profile and post gallery | Own/other/removed; no trip inventory leakage; optional follow. |
| UX-15 Composer | Full screen, preview step | Dialog or dedicated form | Draft, attachment select, audience preview, confirm publish, edit/remove. |
| UX-16 Saved | Typed filters and search | Library with list/gallery | Save/unsave, open, add to trip, unavailable reference. |

A bottom bar is the mobile candidate; desktop uses side navigation or top navigation based on prototype evaluation. Keep the same destination labels. A contextual primary action should not displace navigation. Use accessible text labels, touch targets, keyboard alternatives to drag, visible focus, scalable typography, safe areas, reduced motion and contrast verification. Preserve user context across modal/route transitions.

## 6. Critical cross-feature flows

All flows below are design contracts, not executed scenarios. Compatible F-01–08 in v0.1 remain binding candidates for guide, trip, recovery and access behavior.

**SF-01 — Casual inspiration:** Community → post detail → Save post → return to feed with scroll preserved → later Saved → open attached place → Add to trip. The save itself creates no itinerary. Explore offers the same place detail. Use an explicit trip/day picker, allow unscheduled. If an equivalent place already exists, show its current planned location and allow deliberate separate visit instead of silently duplicating or deleting it.

**SF-02 — Reusable content:** Explore or Community → guide attachment → exact version preview → confirm title/date (optional) and timezone if dated → independent Trip. If the post or source is withdrawn before confirmation, recheck eligibility; do not substitute content. Copy only permitted fields and preserve provenance; no social comments, private notes or grants. Reuse after a source change follows D06 rights policy and never silently updates previous trips.

**SF-03 — Plan on web:** open trip → select day → add saved place, edit time or move item → review fixed commitment and known overlap → save against confirmed revision → see result. A stale device sees review/reapply/discard, not a silent overwrite. Reordering must have a keyboard alternative. Mobile uses the same contract with a shorter form. Unknown travel time remains unknown.

**SF-04 — Prepare and travel:** owner prepares a complete trip on phone → validate eligible required references and snapshot revision → atomic local promotion → airplane mode and laptop off → cold start Today → select day, read itinerary and copy permitted address. No dependency on feed, remote image, map or fresh authentication round trip for the prepared owner session. If never prepared, explain unavailability. A previously prepared snapshot is labeled with its time and revision. Reconnect checks ownership, status and current policies. Offline authoritative edits are deferred; optional separate drafts require later conflict proof.

**SF-05 — Post an experience:** Community Create or completed Trip's optional action → enter original text → select eligible local media and optional places or itinerary items → remove private details from a separate social projection → preview audience → publish explicitly online in sync mode (local authority in fixture mode). Cancel never posts. An itinerary attachment uses a separately identified immutable sanitized version, not a live trip reference. Omit private notes, booking identifiers, companion identities, actual lodging details and precise future times/locations by default. Let author inspect all visible fields; do not include personal dates unless explicitly allowed by later policy. Removal of the post does not erase another person's eligible independent trip; restrictions and source rights still apply. An uncertain publish outcome reconciles one logical operation before retrying.

**SF-06 — Social engagement:** open eligible post/profile, optionally react/follow/comment in admitted slice. Each change is identity-bound, idempotent where relevant, and reflected only after confirmation or clearly marked pending. No action grants trip access. Unfollow does not delete an unrelated saved item. Removing a post hides linked content; Saved displays unavailable without exposing former private metadata. No infinite fetch loop or fake notifications.

**SF-07 — Direct share versus social publish:** Owner → Trip access → grant a known Viewer → Viewer opens current authorized projection online → Owner revokes → later access denied. Community post or follow does not create a ShareGrant. Viewer cannot edit, publish the private trip, or see owner-only notes. No persistent offline Viewer package in first release. Screenshots and already received information cannot be universally recalled.

**SF-08 — Source refresh and recovery:** bounded local import with source/version/terms → validate → publish immutable content. A failure preserves the previous eligible release. A removed or disallowed item must be suppressed according to field-level policy; unrelated lawful private edits survive. Backup restore is isolated, rechecks deletions/revocations and must not resurrect a removed social post.

## 7. Visual exploration — no final palette

The former Dayline design and its green/cream tokens are rejected. Do not simply recolor that layout. First compare alternatives using the same content and task set; the owner decides after seeing actual prototypes. Neutral, high-contrast test wireframes are a layout tool, not an approved brand.

| Candidate | Character | Composition to investigate | Failure to avoid |
| --- | --- | --- | --- |
| V-A Modern editorial | Photography, strong type, quiet chrome | Full-width cover where earned, asymmetric editorial Explore, readable post details | Oversized hero pushing actions off screen, tiny captions. |
| V-B Urban digital | Crisp neutral surfaces, one controlled accent, dense but clear | Compact timeline, structured place chips, clean social feed, purposeful motion | Generic SaaS dashboard, excessive borders and pills. |
| V-C Contemporary travel | Bolder crops and contrast, selective expressive color | Immersive cover, distinctive Today header, adaptable light/dark surfaces | Neon overload, glossy AI imagery, text on busy photos. |

Prototype each direction on the same four mobile destinations plus one wide web planning screen. Use a single consistent travel story with eligible photography or labeled placeholders. Evaluate hierarchy at a glance, clarity of Save versus Add, navigation recognition, scrolling density, fixed commitment visibility, comfortable contrast and device fit. Compare light and dark as a system, not separate products. Reserve color for action, state and character; never communicate status by color alone. Avoid stock-like AI collages, decorative gradients, stacked rounded cards, oversized empty panels and copying a reference application's identity. Final type, palette, icons, spacing, radius, logo, motion and imagery system are OPEN. No high-fidelity render is attached in this revision.

## 8. Offline, sync, data and cost constraints

| Surface/state | Supported first behavior | Explicit limitation |
| --- | --- | --- |
| Local fixture | All core flows using synthetic data; one local logical authority | No claim of cross-device cloud sync. |
| Online private sync candidate | Authenticated metadata read/write across mobile and web | Only if Spark entitlement, access rules and revision/recovery are proven. |
| Prepared owner offline | Full eligible trip and essential local references | Not a live feed or offline navigation; no authoritative mutation. |
| Community offline | Honest unavailable or eligible cached preview marked stale | No complete feed promise, no publish/comment/reaction writes queued automatically. |
| Viewer offline | No persistent offline private trip package | Do not promise revocable offline copies. |
| Reconnect | Check current access; reconcile operation and revision; update valid snapshot | No last-write-wins as business conflict policy. |

Firestore caches accessed data, which can be partial/stale; default behavior is insufficient for complete trip preparation [S06]. Use an explicit device-scoped manifest and validated snapshot as specified in v0.1 §7. Keep private trip storage distinct from social projections and read rules. Real data sync needs separate owner consent on fields and verified account. Do not activate billing or Blaze, Cloud Storage, paid Functions, paid backup or a public host. Use local fixtures and bundled media references; image uploads across devices remain open unless a genuinely no-cost lawful design is admitted. A missing remote image must never block reading or actions. Bounded feed pages and controlled refresh; no unbounded listeners or automated polling. No media blobs in the structured cloud store. If quotas are hit, show unavailable sync while retaining local prepared plan. No paid fallback.

P1-03 must define minimal conceptual Profile, Post, PostVersion/attachment snapshot, Bookmark, optional Reaction/Follow/Comment and audience authorization, alongside existing Guide/GuideVersion/Trip/TripDay/ItineraryItem/Place/Fact/ShareGrant. Reuse common Place identities; do not merge social text with verified Fact evidence. Keep source rights, actor ownership, version, operation ID, status, and timestamps explicit. One authority per mode, separate read model and private data boundary, no schema/collection freeze yet. Need enforceable owner/viewer/social permissions, cached data isolation, sign-out/delete/restore, media eligibility and bounded local ingestion. P1-04 assesses Flutter web vs separate UI, existing device and native iOS build constraints, Firebase emulator/Spark and local fallback. No production code now.

## 9. Acceptance and delivery

Retain the 72 inherited scenario parents and v0.1 UAT-01–16; P1-05 reclassifies their applicability for portable social mode. Add the following acceptance candidates; all NOT_RUN. These are concrete checks for personal development, not scientific outcomes.

| ID | Pass condition | Trace |
| --- | --- | --- |
| SUAT-01 | Navigate all four destinations; back restores context; Explore and Community organize the same item differently without duplicate records. | UX-02–03/06/12; SOC-01 |
| SUAT-02 | Save post/place/guide, find in Saved, unsave without mutating a trip or social author. | SOC-04; SF-01 |
| SUAT-03 | Add eligible place to chosen trip/day or unscheduled; deliberate duplicate visit is distinguishable; cancel changes nothing. | SOC-05; FE-12/14 |
| SUAT-04 | Reuse exact guide/attachment; fresh private trip IDs and independent edits; withdrawn unauthorized copy denied. | SOC-03/06; AS-03–06 |
| SUAT-05 | Publish selected sanitized content only after audience preview; canceled draft and uncertain retry do not create duplicate post. | SOC-02/06; FE-03/04/05 |
| SUAT-06 | Other account cannot read private trip through post, attachment, profile, guessed ID, follow or feed; only current ShareGrant permits defined projection. | SOC-07; AS-14/19; INV access |
| SUAT-07 | Edit/remove own post; another author cannot mutate; stale saves/links show safe unavailable state; restore cannot resurrect removed post. | SOC-07; D11 recovery |
| SUAT-08 | Prepared trip opens on actual phone with laptop off and network off, including day/item/source and readable place reference; missing media/feed does not block. | FE-29; UAT-07/08 |
| SUAT-09 | Two devices edit stale revision; no silent overwrite; unconfirmed write reconciles; quota loss keeps last valid prepared trip. | FE-03/04/26; UAT-09/10 |
| SUAT-10 | Optional like/follow/comment operations honor authorization, bounded fetch, retry and owner removal; if deferred, omit controls rather than simulate success. | SOC-08–10 |
| SUAT-11 | Both layouts expose the same action meanings, keyboard/touch alternatives, adequate contrast and no clipping at agreed widths; visual candidate chosen by owner. | UX-01–16; V-A/B/C |
| SUAT-12 | Run local core without billing or paid API, synthetic social content clearly identified in demo; no public endpoint, private dataset upload or unapproved media. | ADD01; BUD/ZT; D08 |

Delivery order (proposal): **A** build one local fixture story and neutral layout prototype across four sections; **B** prove guide/post/place → save → private trip → edit → Today; **C** prove prepared phone read and source/version isolation; **D** prove explicit sanitized publishing and live ShareGrant independently; **E** admit optional Firebase private sync only with quota/security/conflict evidence; **F** add reactions/follow/comments if effort allows, refine visual system and record portfolio demo. Local identity and authorization, data integrity and rights apply from first relevant slice, not just at D or E. P1-03/04/05 and engineering entry review still precede production implementation. Use a brief task log, not a new research program. Success means owner can follow the loop on both surfaces, retrieve a prepared trip offline, demonstrate controlled sharing and sanitized social publishing without unauthorized disclosure or incremental spending, and reproduce the bounded data import. No market claims, public user counts or fabricated pass results.

## 10. Sources and handoff

New sources reviewed 2026-11-30. Source claims are paraphrased and limited to described behavior; no external images or content ingested. Earlier references and acceptance details remain in v0.1.

| Ref | Source | Use |
| --- | --- | --- |
| S01 | [Pinterest Help — Manage your boards](https://help.pinterest.com/en/article/boards) | Saved organization and private/public distinction. |
| S02 | [Stippl — Travel Community](https://www.stippl.io/social-travel-platform) | Social travel profiles, follows and published trip reuse; advertised functionality. |
| S03 | [Stippl Help — What do people see when I share my trip link?](https://stippl.crisp.help/en/article/what-do-people-see-when-i-share-my-trip-link-iiqaos/) | Separation of shared itinerary and sensitive records; TripMate does not adopt public links. |
| S04 | [Polarsteps — Account and trip privacy](https://www.polarsteps.com/account-and-trip-privacy) | Distinct audience and location controls. |
| S05 | [Pinterest Help — Interact with Pins](https://help.pinterest.com/en/article/interact-with-pins) | Distinction between saving and reactions. |
| S06 | [Firebase — Access data offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline) | Cache limits, stale/incomplete snapshots, last-write-wins. |
| S07 | [Firebase — Transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions) | Atomic operation and online transaction caveats. |

Direct internal review focused on P1-01, P1-02 v0.1 (including flows, scope, offline contract, existing sources and acceptance), D10 feature table and Foundation G5/TRIP-001/002. Other Phase 0 references are inherited through the prior PRD's reviewed manifest, not claimed as a new exhaustive audit. The owner conversation is the authority for the social direction, four destinations and rejection of prior visuals. No prior files modified. Scope, social mechanics, visual alternatives, ordering and test thresholds are proposed. Actual device compatibility, cloud account, media strategy, privacy/retention and real dataset rights remain unresolved. Next: P1-03 data and domain contracts including social publication boundary; visual prototypes may be reviewed in parallel without locking a palette. Phase 1 remains in product definition; G5 is not achieved.
