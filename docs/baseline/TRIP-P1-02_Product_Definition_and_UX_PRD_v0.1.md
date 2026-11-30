# TripMate | Product Definition & UX — Portable Travel Companion

**Document ID:** TRIP-P1-02  
**Version:** v0.1 | **Date:** 2026-11-30  
**Status:** Product definition candidate for owner review; Phase 1, not a build authorization.  
**Primary deliverable:** English PRD, mobile/web information architecture, interaction and low-fidelity design specification.  
**Authority:** P1-01 owner directions OD-01–07, ADD01 and the owner's subsequent Firebase synchronization question. The latter permits investigation of cloud synchronization; it is not a verified account entitlement or permission to upload real data.

## Executive summary

TripMate should turn a useful travel guide into an independently editable trip, then make that trip useful away from the planning desk. The same trip supports two complementary surfaces: a spacious web planning workspace and a Flutter mobile companion whose first screen answers what is happening today. The core experience is **Explore → Make it mine → Prepare → Travel → Adjust**. The first useful release is not a general travel super-app, social network, booking system or AI assistant.

The proposed design, **Dayline**, combines editorial guide discovery with a calm, chronological itinerary. It deliberately separates inspiration from commitments and active travel from editing. The traveler can copy an exact guide version, change days, move activities, preserve fixed events, identify uncertain facts, retrieve a complete prepared trip on a phone without a laptop or network, and grant an intended viewer access when online. A small original guide and a bounded eligible place corpus are sufficient to demonstrate this product. Text-first place information is always usable; an external map handoff is optional, not a routing engine.

Firebase Authentication and Cloud Firestore on Spark are a promising *candidate* for optional online synchronization without hosting the web client. This PRD proposes a deliberately safe initial offline experience: complete owner-only prepared trip reading, online editing on both clients, explicit revision-checked synchronization, and no promise of automatic offline multi-device editing. An offline draft extension may follow after conflict and recovery contracts are proven. Generic Firestore caching is not a complete prepared trip, and last-write-wins is not an acceptable business conflict policy. Local fixture development must work without a live cloud project. P1-03/04 decide the actual authority, storage, sync, authentication, supported device and fallback transfer mechanism.

No paid service, public deployment, study recruitment, market validation or new hardware purchase is required. Owner desk research and product judgment are the accepted design basis, with honest evidence labels. The document contains implementable behavior and reviewable wireframes, not pixel-perfect design assets, executed tests or a technology freeze.

## 1. Product authority and boundaries

Use the current owner decisions before historical proposals. Preserve the core integrity contract, not every historical implementation assumption. Internal source references in brackets refer to the relative files listed at the end. External references [R01–R18] are public pages consulted for this design pass. They support documented mechanisms or anecdotes, not observed TripMate behavior.

| Topic | Effective direction | Status |
| --- | --- | --- |
| Ecosystem order | TripMate first; OpsLens deferred, not cancelled | Owner established, P1-01 OD-01; Foundation priority-review branch addressed |
| Purpose | Personal portable travel product; not a launch or monetization project | Owner established, OD-06/07 |
| Platforms | Flutter mobile and web experience; local development before hosting | Owner established, OD-04; web framework OPEN |
| Research | Multi-source reading, subjective insight synthesis, owner evaluation; no recruitment or scientific proof prerequisite | Owner established, OD-02/03 |
| Budget and distribution | VND 0 incremental cash, no new hardware/paid tools, private, not public | Owner established, ADD01/OD-07 |
| Content | Free/open/existing eligible data and original content; lightweight provenance | Owner established direction; exact sources OPEN, D08 rights still apply |
| Cloud synchronization | Evaluate Firebase Spark for private cross-device sync; no billing attachment, no mandatory cloud dependency for prepared read | New candidate prompted by owner; no actual project/account created or approved for real data |
| Portable read | Prepared owner's trip must open on phone with laptop and network off | Proposed release requirement from P1-01 §3; device proof pending |
| Offline edits | Read first; online edits on both surfaces; optional local draft after safe reapply is proven | P1-02 proposed narrowing; not a silent removal of owner intent |
| Sharing | Private by default; identified viewer, online grant/revoke; no persistent viewer offline copy in first release | Foundation §5, D06 INV-11–13; proposed portable adaptation |

### 1.1 Reconciliation, not a rewrite

- Foundation TRIP-001/002 and G5: preserve explicit guide-copy-edit-share acceptance. OD-01 changes priority, not acceptance. P1-02 does not close TRIP-001, claim G5 or authorize starting production implementation.
- D01–D05: the Living Guide, adaptation jobs, practical review and travel retrieval survive. D03 interviews, D04 empirical promotion and market demand gates are no longer required for this personal design. Prior hypotheses remain hypotheses.
- D06–D07: independent versions, rights, explicit times, scoped checks, authorization, revision and retry remain. The online-only proposal must change for owner portable reads. Module boundaries do not become services.
- D08–D09: prefer bounded data, free legitimate sources, no mandatory map/paid API; revise default egress only for an explicitly admitted sync mode. No public data, analytics SDK or cloud backup by implication.
- D10–D12: historical P0-L and 24/2/6 scope are not the portable final baseline. This PRD proposes FE-29 promotion, a restricted sharing and synchronization mode, and adds mobile acceptance cases. D11 release blockers still apply, amended by P1-03/04 evidence, not waived.
- P1-01: B1-PORTABLE-PERSONAL is the governing candidate. The PRD is the next overlay, with concrete screens/flows rather than a replacement for D06's domain contract.

## 2. Desk insights → product decisions

Use qualitative evidence intentionally. Competitor help and marketing show what is documented, not comparative usability scores. Community comments are self-selected and may be outdated, promotional, or atypical. No user interviews, app installation, hands-on competitor testing or market sample occurred. D02 is historical desk research. The owner can choose a direction without proving demand.

| ID | Evidence / observation | Interpretation (subjective) | Design decision and evaluation |
| --- | --- | --- | --- |
| I-01 | Wanderlog documents integrated itinerary/map and offline access (Pro) [R01]; D02 §4 describes planning + spatial context. | Geography is useful while planning, but map rendering need not block a plan. | Show ordered day list always; place name/address available without map; optional external navigation. Test UAT-06/11. |
| I-02 | TripIt describes static offline access until reconnect when signed in [R02]. | In travel mode, predictability and retrieval are more important than a live feed. | Download/prepare trip explicitly; display snapshot timestamp; open Today after cold offline start. UAT-07/08. |
| I-03 | Stippl describes stage-dependent Home, guide discovery, and day scheduling [R03]. | One trip can have distinct preparation and on-the-road views without separate products. | Today is context-sensitive, Trips is the full library, Explore is inspiration. UAT-01/06. |
| I-04 | Mindtrip documents editable guide creation with list and itinerary structures [R04]; D02 records guide reuse flows across several products. | Structure is reusable; copying alone is not unique. | Preview exact source version; create an independent trip with one explicit confirmation; preserve origin. UAT-02/03. |
| I-05 | A Wanderlog discussion reports valuable drive-time/context functions but lag impaired on-trip use [R05]. | Responsiveness of the daily view deserves more attention than feature count. | Render text and local data first; no map/remote call required for Today; benchmark cold start and scroll. UAT-07/14. |
| I-06 | A discussion asks for a simpler itinerary app without AI or sales features; replies mention Notes and spreadsheets [R06]. | A narrow product can be a rational preference; this does not imply most users dislike AI. | No shopping feed, bookings, AI or paywall. Empty states with one useful action. UAT-01/02. |
| I-07 | A discussion describes spreadsheets plus maps and switching between them [R07]; another prefers a digestible final itinerary after independent research [R08]. | During travel, the plan should be consumable rather than a dense editor. | A read-first Today screen, expandable details, and a direct map handoff. UAT-06/11. |
| I-08 | A community discussion describes keeping initial ideas in a document, then dates and map pins [R09]; D04 PP-03/04/05 identifies transfer and adaptation hypotheses. | Do not require scheduling every place when collecting ideas. | Flexible and unscheduled items in the same trip, day assignment later; permit blank trip if no guide fits. UAT-01/04. |
| I-09 | Google documents limitations of offline navigation, including walking/transit on downloaded maps [R10]. | An offline itinerary is not offline navigation. | Make map optional, preserve text address, clearly describe limitations. UAT-11. |
| I-10 | Firebase documents actively used cache, possible stale/incomplete data, and last-write-wins for same document [R11]; offline transactions fail [R12]. | A service cache is not a complete offline product or conflict resolver. | Prepared snapshot manifest, confirmed vs pending status, explicit revision conflict UI, no offline authoritative mutation initially. UAT-07–10. |
| I-11 | Apple tab-bar guidance separates navigation/actions [R13]; Flutter adaptive guidance distinguishes fitting from usability [R14]. | Sharing UI patterns is valuable; forcing identical layouts is not. | Three stable sections, contextual actions, desktop split editor, keyboard/reorder alternatives. UAT-13. |

Retain D02's comparison against actual manual workflow only as a private formative exercise. Do not claim feature uniqueness, benchmark wins, population demand or measured savings from these sources.

## 3. Product experience and use cases

### 3.1 Jobs and target use context

The primary user is the owner or a similar self-directed traveler organizing a short city visit. The secondary actor is an explicitly authorized companion who needs the current shared plan. The curator is initially the owner/operator preparing the corpus, not a public role. These are design roles, not validated personas. Before travel: find a usable starting point and fit it to dates. During travel: know the next commitment and how to get there, and adjust if circumstances change. After travel: keep or close the trip, control access and delete when desired. Focus on D04 CJ-01/EJ-01/CJ-02 and D05 JY-02–10; later publishing and supply marketplace are excluded.

### 3.2 Scope and product principles

**Promise:** "Make the guide yours. Take the plan with you."

1. The plan is the primary object, not the map, AI chat, or feed. One action per critical moment; no forced guide, no forced date if undecided, no unsolicited copy or publication.
2. Every action that changes an authoritative trip must have a visible result or recovery path. Local preparation, online confirmation and synchronization are different states.
3. Fixed commitments are protected; estimates are not facts; incomplete checks cannot produce a blanket green check.
4. Mobile is read-first on the move, not read-only overall. Online mobile editing should be practical; use the full web workspace for intensive editing. Reuse components/contracts, not cramped desktop UI.
5. The minimum portable plan works with no map, remote image, API key, or network after successful preparation. Cloud sync is convenience, not a prerequisite to read the prepared plan.

### 3.3 Proposed feature scope reconciliation

D10 originally classified 24 Must, 2 Should, 6 Won't for P0-L. Proposed portable scope promotes FE-29 only at minimum owner offline-read depth. Thus 25 Must, 2 Should, 5 Deferred of the original 32 IDs. New sync and device requirements below are explicit extensions to existing contracts, not counted as additional D07 IDs. The 25 count is a contract count, not screen count or effort estimate. All predecessor dependencies still require confirmation in P1-05.

| Scope | FE IDs | Product expression |
| --- | --- | --- |
| Must — foundation | FE-01–05 | Identity/access, logical operation outcomes, atomic revision checks, data rights; no separate user-facing module for each |
| Must — content | FE-06–09 | Curated import/publish, source availability, browse, exact preview |
| Must — planning | FE-10–14 | Create independent trip, read/list, edit ordered days/items, adapt dates/anchors, recover/cancel |
| Must — evidence | FE-15/16/18 | Place/fact details, local deterministic timing checks, recheck/invalidate on context change |
| Must — sharing | FE-19/21/22 | Intended existing identity, read-only current authorized projection, expiry and revoke online |
| Must — retrieval/lifecycle | FE-23/24/29 | Close/delete, read-first daily view, explicit verified owner-only offline snapshot |
| Must — reliability/evaluation | FE-26/27 | Visible save/sync/recovery states and local evidence log |
| Should | FE-25/32 | External map handoff (strong preference for utility, no API key); test short versus compact creation |
| Deferred | FE-17/20/28/30/31 | External automated checks, invitations, archive/reopen, reuse/publish trip, general static export |

**Conditional capability C-SYNC:** online cross-device synchronization via admitted Firebase Spark (preferred candidate), otherwise a reviewed explicit owner-only transfer or device-first model. Web must not misrepresent independent drafts as synchronized. Sync is high-priority for the desired two-surface product, not required for fixture-only milestones. The core portable release requires a demonstrated supported path from web-created plan to phone. If no no-fee safe path works, HOLD that release and revisit scope; never silently ship a laptop-only travel companion. FE-31 general export stays deferred; a constrained owner transfer, if selected instead of Firebase, is a narrow portability operation with separate review, not public export or unrestricted backup.

**Non-goals:** expenses/FX/settlement, booking/confirmation email import, AI/landmark recognition, social feed/marketplace, loyalty, live traffic/route optimization, worldwide coverage, full offline map tiles, background tracking, public links, multi-editor realtime collaboration, automatic merge of guide revisions, public hosting, analytics SaaS and public app store release. Later features require their own owner decision. Preserve Foundation financial semantics if expenses return.

## 4. Information architecture and navigation

### 4.1 Three stable destinations

| Destination | Mobile | Web |
| --- | --- | --- |
| Today | Default after setup; current or selected upcoming trip, next fixed commitment, day's ordered activities, offline status. No trip: explore or create. | Same context summary and optional preview; remember last planning workspace on return. |
| Explore | Bounded editorial guide catalog, search/filter, guide preview and use guide action. | Broader grid/list, filter bar, preview alongside guide list where space allows. |
| Trips | All owned and currently authorized shared trips, active/upcoming/undated/closed grouping, trip detail and editor. | Primary workspace: trips list then day navigation + editable itinerary + context pane. |

Account/Settings is accessed by a profile/control icon, not a fourth mandatory tab. Sync/download and sharing are scoped to the selected trip; no separate global "Tools" tab. Bottom bar contains destinations, not a create button. Create lives in Trips and guide preview. Back returns to prior scroll/day state; modal changes are temporary. Viewer receives same navigation with only authorized trips and no mutation controls. Curator import is operator workflow outside consumer nav. Avoid exposing an unreadable empty Settings tab or hiding a destination when offline; explain what is unavailable instead.

```text
App shell
├─ Today
│  ├─ Active/selected trip · day strip · next commitment
│  └─ Item detail → place text / source / optional external map
├─ Explore
│  ├─ Guide catalog → guide preview (exact version)
│  └─ Create from guide → compact setup → Trip workspace
├─ Trips
│  ├─ Owned / Shared with me
│  ├─ Blank trip creation
│  └─ Trip workspace
│     ├─ Itinerary (day list + items + unscheduled)
│     ├─ Review (known issues + unchecked context)
│     ├─ Prepare offline / sync status
│     └─ Access / close / delete
└─ Account & settings
   ├─ Sign-in / device trust / private mode
   └─ Device data, sync status, credits and attribution
```

Logical routes: `/today`, `/explore`, `/explore/guide/:guideId/:versionId`, `/trips`, `/trips/:tripId`, `/trips/:tripId/day/:dayId`, and contextual panels for item, review, prepare and access. These are route concepts, not a chosen router or API. On deep link, check identity and object access before displaying any metadata; denied IDs produce a neutral message. Back/refresh must not repeat a create operation. Today derives travel-local date only for a dated selected trip and valid zone; explicit date picker always available. Never pick a trip based on GPS. If more than one trip overlaps, show selection rather than guessing.

### 4.2 Screen inventory and responsibilities

A screen is a user task surface; mobile sheet/web pane variants do not count as separate products. Use eleven core screen families; prefer components and panels over new routes for every function.

| ID | Screen / surface | Primary content and action | State and acceptance focus |
| --- | --- | --- | --- |
| UX-01 | Welcome / identity | Local demo or approved private sign-in; explain local vs sync; enter product | No paid account, permission prompts or mandatory survey. No anonymous cloud read/write. First offline install without prepared data is honest. |
| UX-02 | Today | Trip switcher, local day/date, next commitment, day timeline, offline freshness | Empty, upcoming, undated, in-trip, closed; next item not guaranteed open; owner can switch day. |
| UX-03 | Explore | Curated guide cards, title/city/duration, pace/interest tags only if authored, simple local search | No matches and source withdrawal; no infinite feed or remote image dependency. |
| UX-04 | Guide preview | Editorial header, summary, ordered days, source/version/attribution, what copying includes | Use this guide; optional leave without create; unavailable version explains re-preview. |
| UX-05 | Create trip | Title, date or undecided, timezone when dated, copy summary; confirm | No public grants inherited; unknown response opens reconciliation not duplicate create; blank alternative supported. |
| UX-06 | My trips | Owned/shared grouping, status/date, prepared-on-device indicator where applicable, create | Re-fetch on permission changes; local owner list and shared online view kept distinct; no private metadata leakage. |
| UX-07 | Trip workspace | Day strip/rail, ordered items, unscheduled, add/edit/move, Trip header, review/offline/access panels | Drag + explicit move controls, date mismatch, stale revision, retry, cancel, empty day and deletion effects. |
| UX-08 | Item / place detail & editor | Title, intent, date/time/duration, notes, reference, fact status, save/cancel; optional map | Fixed-time explicit unlock/change; missing hours unknown; private note isolated; viewer read projection only. |
| UX-09 | Review & adjustment | Specific known timing/anchor issues and separate unchecked inputs; links to affected items | Recompute on revision/context; no global feasibility guarantee; no external route/hours automation. |
| UX-10 | Prepare & sync | Snapshot completeness, device availability, last confirmed revision/time, download/update/remove; sync/conflict recovery | Incomplete download cannot replace older valid snapshot; quota/error/offline shown; no false current/synced. |
| UX-11 | Access & settings panels | Existing identity grant/revoke/expiry; close/delete confirmations; device cache removal, sign-out, credits | Online authority required for sharing; no public link; explain local copy limits; operator restore not end-user export. |

UX-11 groups small contextual panels, not one bloated settings screen. Detailed trip close/delete is a confirmation dialog within workspace; account settings does not own trip permissions. Curator's structured import has CLI/admin fixture proof later and no public CMS. Mobile and web share field labels and validation; layouts adapt to width/input.

## 5. Interaction contracts and core flows

### F-01 Explore without commitment

Explore → choose a guide → preview day structure, estimated pace only when authored, relevant source/version and copy boundary → Back or Use this guide. Browsing never creates a trip. No-match shows clear filters and Start blank; do not present unrelated content as a fit. Version withdrawn between preview/confirmation: block prohibited copy and offer available version with explicit new preview. Never substitute silently.

### F-02 Make it mine

Guide preview → compact setup (title, optional date, explicit zone when dated; default title suggestion editable) → confirm copy → authoritative operation → new independent Trip → workspace. Copy only eligible guide fields, fresh trip/day/item IDs, owner identity and source version; private grants and creator details excluded. Confirmed trip only appears once after uncertain response. A deliberate second copy is a separate intention. No auto-merge on source update. Undated guides keep day sequence rather than fake dates. In fixture/local mode authority is local; in admitted sync mode creation needs online confirmation in this first slice. If offline while cloud mode active, explain requirement; do not generate an invisible unsynced second authority. Blank creation shares the same form and integrity rules, with no guide source.

### F-03 Plan and adapt

Open Trip → select day → add from local catalog or manual title/reference → choose unscheduled, flexible or fixed time → save. Owner can move item via drag or explicit Move to day and position. For date shifts preview affected fixed commitments, preserve their actual date/time semantics, flag mismatch or require explicit reassignment. Shortening a trip with activities prompts reassignment/removal review; cancel keeps last confirmed state. Day deletion is not implicit loss of its items. Reorder atomically, deterministic ordering, no cross-trip mutation. Cancel discards unsubmitted form; submitted write cannot be falsely rolled back. If version stale, show confirmed current plan and local change intent; choose discard or deliberately reapply after review. No automatic merge.

### F-04 Prepare to travel

From Trip header: Prepare offline → inspect scope (all eligible days/items, required text references, relevant notes, fact status and source identifiers, timezone and revision; no map tiles or restricted media) → explicit local download/build → validate completeness and rights → atomic promote prepared snapshot. Show device-specific "Available offline · saved 28 Nov 18:42" only after completion, and note this is a snapshot, not guaranteed current. On update, retain previous valid snapshot until new one validates. If storage low, network fails, revoked rights or source changes, report limitation, apply current policy when known; do not claim fresh success. Remove device copy independently of deleting trip. On phone cold start without network/laptop, owner can open a previously prepared permitted plan. In first release viewer offline persistence is disabled; no promise of revocable offline sharing.

### F-05 Today and travel

Today → select trip/day → see next scheduled commitment (based on known time, not real-time GPS) → expand item → copy eligible address or open external map if allowed. Past times remain in timeline; unscheduled items grouped clearly. A traveler may select any day, including undated Day 1. "Next" is derived from plan, not live availability. Known conflict appears near affected item; unknown venue hours/route remain unchecked, not blank green. No automated cancellation, notification delivery, reroute or rebooking. For a venue change, open Edit, adjust selected item online, recheck affected facts, then update prepared snapshot. Offline baseline reads; if a draft extension is admitted later, collect local-only change intent, explicitly reconcile after online. Until then disabled edit shows "Connect to edit this trip" and never discards confirmed plan.

### F-06 Sync between web and phone

Web local client and Flutter mobile can use the same admitted private account, authoritative trip identifier and confirmed revision. After a confirmed edit, receiving device retrieves newer authorized version. Show per-trip status rather than promising instant sync. Do not sync the full place corpus or media; use only allowed trip fields and bounded content. Same account does not erase device trust, logout or cache rules. Offline prepared snapshot remains usable, but does not imply a fresh server read. A remote change, stale edit or missing commit response is handled by explicit revision and operation reconciliation. See §7.

### F-07 Share and lifecycle

Owner selects an existing known account, sees exactly what is shared, explicitly grants viewer; viewer can open only current authorized projection online. Access screen shows recipient, state and expiry when applicable; revoke blocks future authorized reads. Viewer cannot mutate, grant, see owner-only notes or use forwarded identifiers as credentials. Revocation cannot recall screenshots or information already seen. No static export, invite email, arbitrary public link or offline viewer package. Close trip: show consequences, including grants per D06/D12 proposal, keep closed read as policy permits; reopen deferred. Delete: confirm, show deletion outcome and retention limitations, revoke grants, suppress stale caches/backup restore per approved policy. Never imply immediate universal deletion across disconnected devices. Real-data use waits for privacy/recovery design in P1-03.

### F-08 Content refresh / operator

Operator prepares a small legitimate source release, normalizes data, validates identities, provenance and rights, publishes immutable guide version. Failed import retains last eligible version. Source update never changes a personal itinerary without explicit authorized action; restrictions may require removal of affected prohibited fields, not erasure of unrelated lawful personal edits. Keep catalog and trip copy separate. No public curator marketplace.

## 6. Visual and experience direction — Dayline

Design hypothesis: a compact travel fieldbook, not a dashboard. Editorial imagery is optional and rights-cleared; the itinerary is a clean, high-contrast timeline. Avoid decorative gradients, glass stacks, oversize empty hero banners, loud neon, AI-generated stock-like destination collages, and four levels of nested cards. Use typography, alignment, day numbers, intentional whitespace and limited linework to create character. No new fonts/assets need purchasing. Design tokens and components should be shared in spirit across Flutter and web; visual direction is a candidate, not a final branding decision.

### 6.1 Proposed visual system

| Token / component | Candidate rule |
| --- | --- |
| Canvas | Light warm off-white #F7F7F2; dark #171A18 optional after core, not two independent designs |
| Content | White/light surface #FFFFFF, text #202722, secondary #5F6A62; use simple dividers, not card around every row |
| Accent | Deep green #245B43 for primary actions and selected day; one accent only; verify actual text contrast at implementation |
| Semantic | Warning #89530C, error #A12625, info #295780; label and icon in addition to color |
| Type | Platform/system sans; tabular numbers for times, clear hierarchy 28–32 title, 20–22 section, 16 body, 13–14 metadata (logical units), scalable text |
| Rhythm | 4/8 unit spacing, mobile 16–20 edge, desktop 24–32; corner 10–14; avoid decorative pills for ordinary fields |
| Controls | Touch targets at least 48 logical px proposed, accessible names, keyboard alternatives, visible focus, reduced motion; native safe areas |
| Motion | 120–220 ms candidate for navigation/state transitions; no blocking cinematic intro; avoid animated reflow on sync updates |
| Imagery | Only eligible local asset; text-first fallback with city initials/abstract graphic authored by owner; no remote image required offline |
| Timeline | Day number/date, time rail, item title/category, fixed marker, one-line place, selected item expansion; status only when meaningful |

Proposed design widths: mobile 360–430 logical px, test 320 and large font; tablet/medium 600–1023; wide web ≥1024. These are design test anchors, not fixed device-specific routing. On compact width, stack list and detail; on wide screen use navigation sidebar, day rail and content workspace, optional detail inspector when space. Do not make desktop a stretched phone or force tiny desktop columns onto mobile. Keyboard focus must follow logical order; drag/reorder via accessible move action. Use standard back/escape behavior and preserve context. [R13,R14]

### 6.2 Low-fidelity mobile wireframes (synthetic content)

These are deliberately non-pixel-final layout contracts. All sample names/times are illustrative fictional fixtures, not live venue claims. The actual first city is not selected.

```text
TODAY — active trip                     profile
City weekend              Day 2 of 3 · local time
Available offline · last confirmed 18:42
────────────────────────────────────────────
  01       [ 02 ]       03        All days
NEXT COMMITMENT
20:00  Fixed evening event
       View details                       ›
TODAY'S PLAN
09:00  Morning walk                       ›
       Flexible · Riverside area
11:30  Museum visit                       ›
       Hours need recheck
       Lunch idea · Unscheduled           ›
20:00  Fixed evening event                ›
       Venue address available
────────────────────────────────────────────
     Today         Explore         Trips
```

Next commitment and timeline must use the same data; a duplicate preview is a link, not a second activity. If no dated items, say "No scheduled commitment"; do not fabricate one. If no prepared data offline, show unavailable state with honest recovery rather than an empty plan.

```text
EXPLORE                                search
A better starting point for your next trip
[ City / duration filters ]
┌──────────────────────────────────────────┐
│ Eligible cover or text-only placeholder │
│ City weekend · 3 days                   │
│ Walks, culture and a flexible evening   │
│ Preview guide                         › │
└──────────────────────────────────────────┘
No more matching guides? Clear filters / Trips
────────────────────────────────────────────
     Today         Explore         Trips

GUIDE PREVIEW                           back
City weekend · 3 days
Original guide · version 1 · source details
What you can reuse: days, places, suggestions
Day 01   Arrival and exploration          ›
Day 02   Culture and evening               ›
Day 03   Flexible morning                 ›
[ Use this guide ]
```

```text
TRIP WORKSPACE                          more
City weekend           Confirmed · revision 8
[ Day 1 ] [ Day 2 ] [ Day 3 ] [ Unscheduled ]
Day 2 · 2 Dec  •  1 issue to review
09:00  Morning walk                      ⋮
11:30  Museum visit                      ⋮
20:00  Fixed evening event                ⋮
+ Add activity
────────────────────────────────────────────
Review plan       Prepare offline      Access
```

Use a sheet for compact item edit, full page for long forms and conflict comparison. Show Save/Cancel at clear boundary. On mobile, a simple move selector works without precision dragging. In travel read mode, menus do not accidentally modify the plan. Avoid auto-expanding every item and making the day scroll excessively.

### 6.3 Low-fidelity desktop planning workspace

```text
TripMate          City weekend · Private             Synced r8 | Account
──────────────────────────────────────────────────────────────────────────
Today       | DAYS            | DAY 2 — 2 Dec         | SELECTED ITEM
Explore     | Day 1           | 09:00 Morning walk    | Museum visit
Trips       | Day 2 selected  | 11:30 Museum visit    | Flexible time
            | Day 3           | 20:00 Fixed event     | Place / address
            | Unscheduled     |                       | Source and status
            | + Add day       | + Add activity        | Notes
            |                 | Review 1 issue        | Save / Cancel
──────────────────────────────────────────────────────────────────────────
Trip actions: Review plan | Prepare offline | Access | Close/Delete (menu)
```

Do not keep a blank inspector occupying width when nothing is selected; collapse it. On wide Explore use guide gallery and optional preview. The web trip editor must support keyboard navigation, focus after insert/delete, explicit move controls, and long text wrapping. Mobile Today preview is not mandatory on desktop. A map panel may replace inspector only after rights/resource gate, and must not hide the text itinerary.

## 7. Portable, offline and synchronization UX contract

### 7.1 Choose a supportable first behavior

Firebase is a candidate, not a selected technology stack. Official documentation [R11,R12] says cached data may be incomplete/stale and same-document updates use last-write-wins; transactions require connectivity. The product must not delegate invariant enforcement to cache or hope two concurrent devices never conflict. Propose one logical authoritative store for online trips in sync mode, local persistent prepared snapshot for offline reading, and separate unsent draft (only if later admitted). Do not treat a local cache as a second authority. Local-only fixture mode has its own local authority, never automatically merges into a cloud trip. P1-03 specifies the data contract and P1-04 selects implementation after actual device proof.

| Mode | Owner can do | Viewer can do | Visible state / restriction |
| --- | --- | --- | --- |
| Local fixture development | Create/edit/read disposable fixtures; test identities/operations | Test intended projection | "Local demo — not synced"; emulator/fixture only, not actual cross-device proof |
| Online private sync (if admitted) | Create/edit, prepare, read, grant/revoke, close/delete | Authorized online projection only | Confirmed revision and last successful server check; auth and current rights required |
| Prepared owner offline | Read all eligible prepared itinerary data; switch day; copy safe text | No persistent offline viewer package | "Offline · saved [time]"; no current-state claim; no authoritative writes |
| Offline unprepared | See honest empty/unavailable state; retry when connected | Unavailable | No invented content; no login loop or map dependency |
| Optional offline draft (later) | Record bounded change intent against base revision; no authority commit until explicit reconciliation | None | "Draft on this device · not synced"; excluded from first release unless separately proven |
| Reconnect / conflict | Refresh permitted snapshot, compare pending intent with authoritative revision, retry/discard explicitly | Reauthorize online | No silent overwrite or resurrection of revoked/closed/deleted state |

### 7.2 State labels and recovery

Separate data availability, account permission, write outcome and freshness. Use a small persistent status area in trip header; details via Prepare & sync sheet.

| State | User-facing message (example) | Action / condition |
| --- | --- | --- |
| Confirmed current | "Saved · revision 8" | Only after authoritative acknowledgment; current as of last checked time |
| Local-only fixture | "Saved on this device · not synced" | No cloud identity or peer visibility claim |
| Prepared snapshot | "Available offline · saved 18:42" | Complete validated permitted snapshot on this device; no guarantee of live facts |
| Pending / uncertain | "Saving…" then "Checking whether saved" | Preserve operation identity, reconcile; do not resend as a new operation |
| Rejected / failed | "Not saved" | Keep confirmed revision, show retry/discard as allowed |
| Stale revision | "This trip changed on another device" | Show own intended changes and current version; reapply after review or discard; no automatic overwrite |
| Download interrupted | "Offline copy not updated" | Preserve last valid snapshot and report its age, or unavailable if none |
| Quota/service unavailable | "Sync unavailable — your prepared plan is still here" | No Blaze upgrade or paid fallback; no grant/revoke promise while unavailable |
| Access lost / restricted | "This trip is no longer available" (viewer neutral) | Deny online read, clear controlled cache under policy; no sensitive metadata |
| Sign-out / local device removal | Explain what is removed and what remains in account | Clear account-scoped local copies/session according to approved policy; no cross-account data exposure |

Prepared package must be scoped to owner, trip, revision, timezone, schema/manifest, rights eligibility, completeness and timestamp. Validate all required objects and references before promotion. Do not claim package available on another device until prepared there. On reconnect check current ownership, lifecycle and field policies before refresh; if access is lost, apply current suppression policy. Already downloaded disconnected owner copy cannot be remotely guaranteed erased; show snapshot limitations and define device loss/sign-out/retention policy before real data. Viewer live-only avoids promising revocable cached data; P1-03 must verify client cache strategy and protected projection, not just hide edit buttons. A web browser clearing storage is not data durability. An offline cold start on actual target phone is essential.

### 7.3 Firebase candidate and no-cost gate

The owner's question motivates Auth (non-phone, eligible methods), Firestore Standard free quota and local Emulator Suite. Official quota [R15] lists one free database per project, 1 GiB, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 10 GiB/month outbound; certain backup, TTL, PITR, restore and clone features require billing. Spark docs [R16] distinguish no-cost quota and service shutdown/limits. These are published limits, not entitlement, actual usage, or a cost guarantee. Keep no billing attachment, no Blaze, no Cloud Storage, paid Functions or paid backup; explicitly admit permitted auth/sync endpoints only, use dummy data for initial tests, configure deny-by-default rules and review account before real data. No automatic paid upgrade. External use limited to deliberate user request and admitted sync; local core proof with network denied after setup remains applicable to fixture/prepared read, not to a fresh cloud commit. Cloud is private storage, not public hosting; consent to store personal trip fields is separate from asking if sync is possible. Never send whole itinerary/private notes to map provider. Auth alone is not permission; rules must check owner/viewer and object/child access, and queries cannot assume rules filter results [R17]. P1-03 must prove current grant, operation outcome and revision-checked atomic mutations against actual authority; if impossible on chosen zero-cost topology, revise implementation, not the invariants.

No automatic downloading of huge datasets or photos. Keep place source releases, ingestion artifacts and permitted images local. If image sync is desired later, revisit zero-cost and rights gate; not part of PRD.

## 8. Functional acceptance and quality

Use the inherited 72 scenario parents (AS-01–24, AX-01–12, DAT-01–18, ZT-01–18) as acceptance inventory, not executed tests. D12 identifies separate risk/control mappings. This PRD adds the following user-facing checks; P1-05 must reclassify inherited conditional cases for the new topology and decide exact required child tests. Every row below is NOT_RUN. Sample data is synthetic.

| ID | Scenario / pass condition | Trace |
| --- | --- | --- |
| UAT-01 | Browse empty/no-match catalog, preview without creating; Start blank creates only after confirmation. | FE-08–10; AS-01/02; INV-01; I-06/08 |
| UAT-02 | Exact version copy creates a private trip with independent IDs/order; no creator private data or grants; exit without copy creates nothing. | FE-09/10; AS-03–06; INV-02–05/13; I-04 |
| UAT-03 | Publish newer source; two existing trips retain their own edits; unauthorized source copy blocked. | FE-06/07/10; AS-05/06; DAT-01–03; INV-04/05 |
| UAT-04 | Date shift/shortening/reorder handles fixed event explicitly, undated items valid, cancel preserves prior revision. | FE-12–14; AS-07–09/18; INV-06–08/16; I-08 |
| UAT-05 | Known overlap plus unknown hours shown simultaneously; no claim whole day clear; change invalidates affected review. | FE-15/16/18; AS-10–13/22; INV-09/10; DAT rights |
| UAT-06 | In mobile Today open selected trip/day and item detail; time/order match workspace; no network/map required for prepared data. | FE-24/29; AS-20/21; INV-08/17; I-01/02/03/07 |
| UAT-07 | Prepare complete trip on actual phone, switch laptop off, disable network, kill/restart app; open every required day/detail; accurate snapshot age and missing fact status. | FE-29; AS-20; ZT-01; INV-17/19; I-02/05/10 |
| UAT-08 | Interrupted download or low disk does not replace valid prior snapshot; unprepared/cleared device shows unavailable; remove copy and sign-out prevent next-account exposure. | FE-29/26; AS-16/20; INV-17/19; D11 RB-05/06/09 |
| UAT-09 | If sync admitted, web edit confirmed then phone refresh shows same trip/revision; reverse edit also works; no implied sync in fixture mode. | FE-11/12/26; AS-16/17; INV-14/15/17; C-SYNC |
| UAT-10 | Same base revision edited on two devices, first commit succeeds; second gets conflict or safe rejection; no silent overwrite; uncertain response retry once logically. | FE-03/04/14/26; AS-03/16–18; INV-14–16; I-10 |
| UAT-11 | Place address/text remains when map link unavailable; explicit external launch if admitted; no fabricated travel time or offline navigation. | FE-15/24/25; AS-13/21; DAT-08; INV-17; I-01/07/09 |
| UAT-12 | Grant intended identity, viewer sees only permitted current projection, deny edit/guessed ID, revoke/expire/close blocks future server reads; no viewer offline pack. | FE-19/21/22/23; AS-14/15/19/23; INV-11–13/18/19; RB-03/05 |
| UAT-13 | Mobile at compact width and large text, desktop at 1024+ with keyboard; tab labels, focus order, explicit move, modal back/cancel, no clipped controls. | FE-08–14/24; NFR usability; I-11 |
| UAT-14 | Record cold start, prepared Today opening, read/save latency and memory on actual device/host; failed/slow outcomes counted; no mandatory remote map/images. | FE-24/27/29; D10 NFR-06/07; HW-01–08; I-05 |
| UAT-15 | No billing attached; denied network in local fixture and prepared mode; admitted cloud unavailable/quota simulated; no paid fallback, no false save. | BUD-01–10; ZG-01–06; ZT-01; RB-07 |
| UAT-16 | Confirm delete/close and restore isolated fixture with current suppression; no resurrection of revoked access or removed/rights-restricted data. | FE-23/26; AS-23; AX-10; DAT-12; ZT-13; RB-05/06 |

### 8.1 Owner formative evaluation (not scientific)

Use one realistic 3-day city scenario with a fixed evening event, flexible visits, an unknown opening-hours assertion, a date adjustment, another device and an intended viewer. Start with 1–2 authored guides and about 20–50 eligible place references, fewer if sufficient. Select actual city in P1-03 from owner usefulness and data availability, not market size. Test same brief once with the owner's current Notes/Sheets/Maps workflow and once with TripMate; repeat if useful. Record raw outcomes and friction rather than proving statistical effect. No fabricated participant or time record. A separate synthetic fixture deliberately contains overlap, stale source, access denial, lost response, changed dates and incomplete download.

| Criterion | Proposed acceptance / evidence |
| --- | --- |
| Core utility | Owner completes copy, edit, prepare on phone, offline retrieve and controlled share/revoke on supported mode; checklist and actual evidence capture |
| Practical effort | Compare equivalent correct plan with current tools; D10 K-02 25% improvement aspirational, not mandatory; count setup and transfer burden, failures separately |
| Comprehension | Owner can identify source version, unknown fact, fixed anchor, confirmed vs snapshot state, and who can read; no unsupported certainty |
| Integrity | 100% applicable critical cases pass before private MVP; no unresolved critical data/access/rights defect; not averaged against visual polish |
| Responsiveness | Proposed D10 warm local p95 read/save <1 s on specified host/fixture, >=30 per operation type; add measured prepared mobile cold-start and open-day targets in P1-04; no latency guarantee from spec |
| Resource fit | D10 proposed sustained system RAM <80%, measured disk reserve, actual device storage; adapt corpus and workload before purchase |
| Zero cost | Account/config audit, no new spend, no billing, no paid fallback; zero external requests outside admitted paths; actual proof pending |
| Reproducibility | Private fixture, corpus manifest, import validation, exact versions and setup/restore proof; sanitized evidence only |

D10 DoD and D11 RB gates remain; review rather than convert every UX preference into a release blocker. No real-data release until rights, retention, cache, restore and account security are proven; no public launch authorized. Technical quality does not depend on interviews, MAU, revenue, or market metrics.

## 9. Delivery order and next decisions

Keep the Phase 1 work packages short. Do not start a new exhaustive discovery cycle. Use text wireframes for immediate review; a visual clickable prototype can be made later on explicit request or as a bounded design checkpoint, not a substitute for PRD or a claim of implemented behavior.

| Checkpoint | Minimum experience / artifact | Gate before progressing |
| --- | --- | --- |
| P1-02 design review (this PRD) | Three navigation destinations, 11 screen families, owner journey, portable and sync state contract, scope | Owner reviews Dayline and proposed offline-read-first depth; not G5 |
| P1-03 data/domain | Bounded fixture/corpus, exact version and allowed fields, day/anchor, authority/operation/revision, snapshot completeness, sharing, deletion and recovery policy | Resolve affected D06/D11 gates; actual source terms before real data; no database schema freeze by PRD alone |
| P1-04 engineering options | Existing hardware/phone/OS check; Flutter mobile; compare Flutter Web vs separate web; local test/emulator and Firebase Spark admission; actual phone offline and conflict feasibility | No hardware purchase, billing or public host; iOS native tooling constraint from D09/P1-01; choose supported client/authority and fallback |
| P1-05 build handoff | Reconcile 32 FE and 72 scenario parents plus UAT, choose applicable tests, resource budget and TRIP-001 closure review | Explicit owner approval of portable scope and engineering entry, no fabricated G5 |
| Build A (later) | Disposable fixture guide → copy → ordered edit → current local read/recovery | Access, version, atomic save and rights controls from first affected operation |
| Build B (later) | Mobile Today + complete owner snapshot, cold offline start, safe device removal | Actual phone proof; no laptop/Internet after prep; no live sync claim yet |
| Build C (later) | Web/phone sync or explicitly approved transfer + conflict recovery; controlled online sharing | Authority, budget and permission negative tests; no automatic merge |
| Build D (later) | Small eligible corpus ingestion, fact context, optional external map, polish/owner evaluation | D08 rights, D11 security/recovery, DoD, G5 and private evidence; no public release |

These are checkpoints, not promised dates. Release bundles span relevant slices; an early create/read fixture is not a private MVP. Use existing hardware and small data. P1-03 and P1-04 may work in parallel on non-conflicting questions, but authority and portability must converge before implementation. No eight-service split, distributed ETL, duplicate cloud database, world-scale routing or extra frameworks to showcase a resume.

### 9.1 Decision register

| ID | Proposed decision / remaining question | Owner or downstream action |
| --- | --- | --- |
| UXD-01 | Dayline fieldbook direction; calm, text-first, editorial Explore | Review visual direction, not branding freeze |
| UXD-02 | Today/Explore/Trips with contextual settings/actions | Review route hierarchy and mobile/desktop task focus |
| UXD-03 | Promote FE-29 to complete owner snapshot; defer authoritative offline writes; optionally evaluate draft reapply | Confirm desired offline edit depth; P1-03 conflict contract |
| UXD-04 | Firebase Spark online sync preferred candidate; one authority, local fixture and prepared read independent | P1-04 verify account/no billing/device; owner explicitly approve real-data sync fields |
| UXD-05 | Flutter Web evaluate first; separate web only with justified UX/engineering benefit | P1-04 tooling/input/accessibility proof |
| UXD-06 | Owner-only offline; viewer online, current authorization, no public link | P1-03 rules, privacy/retention/recovery and cache proof |
| UXD-07 | One city, one or two guides, small eligible place corpus | Choose actual corpus and release in P1-03; no illegal/cracked/leaked sources |
| UXD-08 | No map required; optional user-initiated external link before embedded map | Review text fallback, rights and no-cost admission |
| UXD-09 | No scientific recruitment; owner task log and source-based insight record | Accepted research direction OD-02/03; no empirical claims |

**Exit status:** PRD drafted; design recommendation ready for review; no prototype rendering, implementation, device testing, Firebase setup, source acquisition, or new spending performed. Scope changes and UX thresholds are proposed. P1-01 remains preserved. Phase 1 product definition may proceed; engineering entry remains gated by P1-03/04/05 and applicable Foundation/D11 requirements.

## 10. Sources and reproducibility

### 10.1 Public sources consulted for P1-02

All URLs below were retrieved during this design pass (2026-11-30 session date). Some help pages are live and mutable; date is the review date, not necessarily publication date. Official claims are limited to described features, and community posts to the specific anecdote. No screenshots, user identities, raw review corpus, or protected content copied into the application.

| Ref | Source and link | Use / evidence limit |
| --- | --- | --- |
| R01 | [Wanderlog product page](https://wanderlog.com/en) | Documented itinerary, maps, Pro offline; marketing, no hands-on comparison |
| R02 | [TripIt — Using mobile apps without connectivity](https://help.tripit.com/en/support/solutions/articles/103000063436-using-mobile-apps-without-connectivity) | Static offline access while signed in; documented behavior |
| R03 | [Stippl — Getting started](https://stippl.crisp.help/en/article/getting-started-with-stippl-1w9kqmw/) | Stage-dependent home, guides and day planning; documented behavior |
| R04 | [Mindtrip — Create and Edit a Guide](https://resources.mindtrip.ai/creators/creator-academy/how-to-create-and-edit-a-guide) | Structured editable guide formats; creator context, not proof of TripMate demand |
| R05 | [r/wanderlog — Post trip review: daily itinerary](https://www.reddit.com/r/wanderlog/comments/1o0rh3z) | One report of useful planning but lag during travel; anecdote |
| R06 | [r/femaletravelers — simple itinerary app](https://www.reddit.com/r/femaletravelers/comments/1y075bn/whats_your_best_simple_app_for_writing_an/) | One thread on simplicity, Notes/Sheets alternatives; anecdotal, self-selected |
| R07 | [r/femaletravels — tracking places](https://www.reddit.com/r/femaletravels/comments/1ssuqax/how_do_you_keep_track_of_places_when_planning_a/) | Spreadsheet/map switching; anecdotal |
| R08 | [r/travel — organize the final itinerary](https://www.reddit.com/r/travel/comments/1f5x33x) | Digestible final plan and map handoff; anecdotal |
| R09 | [r/solotravel — planning workflow](https://www.reddit.com/r/solotravel/comments/1hh7eq9) | Notes, dates, map pins; anecdotal |
| R10 | [Google Maps Help — offline maps](https://support.google.com/maps/answer/6291838?co=GENIE.Platform%3DAndroid&hl=en) | Offline routing limitations; not a TripMate routing API |
| R11 | [Firestore — Access data offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline) | Cache, stale/incomplete state, last-write-wins, web trust; feasibility caveats |
| R12 | [Firestore — Transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions) | Atomicity, retry, online-only transactions; not a chosen schema |
| R13 | [Apple HIG — Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars?changes=_5) | Navigation/action separation and stable labels |
| R14 | [Flutter — Adaptive and responsive design](https://docs.flutter.dev/ui/adaptive-responsive) | Adapt layout and input, not merely scale |
| R15 | [Firestore — Usage and limits](https://firebase.google.com/docs/firestore/quotas) | Standard free quota and paid-only features; recheck account at admission |
| R16 | [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) | Spark vs Blaze and quota restrictions; no actual plan verified |
| R17 | [Firestore — Security Rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions) | Authorization and query semantics; actual rules not written |
| R18 | [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) | Optional external launch without API key; no offline routing guarantee |

R18 supports FE-25 in §3/§5: a user-initiated place search URL can avoid a paid Maps API; use only eligible destination fields, not private notes, and preserve readable place fallback. The official documentation does not guarantee the destination will resolve correctly offline. No Maps Platform billing project is required for URLs. Verify exact behavior on supported devices before release.

### 10.2 Internal source manifest

Historical files were reopened directly; reviewed sections were selected for decision authority, scope, integrity, design, and gates. This is a focused product-definition read, not another independent full Phase 0 audit. The relative links below assume source files are co-located with the PRD; no repository has been created or modified. Hashes identify the exact supplied file snapshots.

| Source | Reviewed basis | SHA-256 |
| --- | --- | --- |
| [ADD01](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md) | §§1–3; budget and personal-project precedence | `f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8` |
| [D01](TRIP-D01_Product_Charter_v0.1.md) | §§5–6; core mechanism and excluded scope | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| [D02](TRIP-D02_Market_Competitor_Research_v0.1.md) | §§4, 8; documented flow analysis and design implications | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| [D03](TRIP-D03_Target_Users_and_Personas_v0.1.md) | §§2, 10; segmentation and research handoff (not validated) | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| [D04](TRIP-D04_User_Problems_and_JTBD_v0.1.md) | §§3, 11; JTBD and Living Guide guardrails | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| [D05](TRIP-D05_Travel_Journey_Mapping_v0.1.md) | §§4, 8; journey states and EC-01–24 | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| [D06](TRIP-D06_Living_Guide_Product_Model_v0.1.md) | Executive summary, §12; INV-01–20 and domain semantics | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| [D07](TRIP-D07_Feature_Architecture_v0.1.md) | Executive summary, logical feature contracts and boundaries | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |
| [D08](TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md) | Executive summary, rights acceptance DAT; eligible data boundary | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` |
| [D09](TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md) | BUD, ZT and device/tooling direction | `52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284` |
| [D10](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md) | Scope, FR/NFR, K-01–03, DQ and inherited scenario baseline | `72c53dc9340b5c33b6e3b229d9761297244fd93e301335d23f98620ce1023cd6` |
| [D11](TRIP-D11_Risk_Assessment_v0.1.md) | RB-01–11, risk disposition, recovery and privacy | `848fbd16e361315d58404891f51ecdbf7ff873cb6f362f10acff3693ba9f158c` |
| [D12](TRIP-D12_Phase_0_Review_and_Approval_v0.1.md) | §§2–3, 7–9; audit findings, scope and gates | `5f4e9f525224b800c69f5793c6f19e361b628394ba81f72dbf7c744fa8bcaff7` |
| [P1-01](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md) | §§1–7; OD-01–07, B1-PORTABLE-PERSONAL and phase plan | `e2dd866e893a487c0c6e96cd1af39307f74626d8b166e32ba303e7b5f10f0df2` |
| [Foundation](phucs-ecosystem-foundation-v0.1.md) | §§5, 8; core journey and TRIP-001/002 | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |

**QA note:** This is a standalone Markdown PRD. All acceptance rows are specifications (NOT_RUN). No external account, repository, prototype, dataset, code, or device was changed.
