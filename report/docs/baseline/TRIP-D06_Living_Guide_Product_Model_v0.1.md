# TripMate | Living Guide Product Model

| Field | Value |
|---|---|
| Artifact | TRIP-D06 |
| Version | 0.1 |
| Date | 2026-11-29 |
| Phase | 0 - Product Discovery |
| Status | Proposed conceptual business contract; not approved, implemented or verified |
| Workstream | TRIP / Phuc's Ecosystem |
| Inputs | D01-D05 v0.1, read directly; Foundation v0.1 |
| Successor | D07 - Feature Architecture; D08 - Data Sources, Licensing & API Feasibility |
| Language | English |

## Executive summary

Living Guide should be modeled as versioned, rights-governed reusable content, not as a public view of a user's itinerary. A traveler explicitly instantiates an authorized guide version into an independently owned private trip. Subsequent trip changes, guide publication, sharing, source-fact refresh and access revocation have different semantics. They must not be implemented as mutations of a single shared object. This is an integrity contract, not evidence of a competitive moat: D02 documents competing reuse workflows, and D03-D05 still require primary research.

The recommended minimal contract uses immutable published guide versions, owned trip day/item aggregates, explicit fixed/flexible scheduling, contextual fact assertions with provenance, and identity-bound view grants. Writes are atomic and revision-checked; a stable logical operation identity allows safe reconciliation after uncertain network outcomes. Practical checks report known conflicts, insufficient evidence and no known conflict within an explicit scope, never blanket real-world feasibility. The candidate release does not need AI, payment, autonomous optimization, live multi-editor merging, background location tracking, or persistent offline trip caches.

D06 defines conceptual entities, transitions, field-level copy rules, invariants, permissions, operation outcomes and acceptance scenarios for all 24 D05 edge cases. Specific lifecycle vocabulary, conflict rules and operation design are proposals for review, not already approved upstream requirements. Provider terms, retention periods, map coverage, refresh rules, exact deployment design, and evidence of user value remain unresolved gates. No research participant record, live itinerary, production service or test result has been fabricated.

## 1. Source reconciliation and authority

### 1.1 Inputs and interpretation

| Source | Relevant sections consulted | What is carried forward | What remains unsettled |
|---|---|---|---|
| D01 | Sections 3-11 | PH-01-04, guide/trip separation, explicit copy, independent edit, privacy, least privilege, uncertainty, deferred modules | Roles, precise versions, client/platform, offline scope, validation thresholds |
| D02 | Sections 6-10, especially 7.3 and 8 | Living Guide v0.2, explicit copy/version, contextual facts, user control, B01-B08, competitive parity risk | No differentiation established; provider/curation rights, costs, comparator results |
| D03 | Sections 1-2, 4, 7, 9-10 | SEG-A-D planner cells, SEG-E companion and SEG-F curator, H01-H12, evidence taxonomy, recruitment and privacy boundaries | Actual behavior, segment selection, user research and approval; research retention is not product retention |
| D04 | Sections 3-6, 8, 10-12 | CJ-01, EJ-01, FJ jobs, PP-01-16, O-01-16, T01-09, LG-01-10, SC-01-05 and integrity rules | Materiality scores, comparative advantage, final scope, confirmed persona needs |
| D05 | Sections 4-8, 9-10, 12-13 | TB-01-12, DP-01-14, EC-01-24, OP-01-10, JS-01-06, dimensions and explicit D06 decisions | Exact state semantics, rights, cache behavior, revision and invite design |
| Foundation | Sections 3, 5, 7 | Separate product, independent trip copy, phased gates, engineering conventions first | No stack, repository, shared infrastructure or major implementation approved here |

Source identifiers are local to their original artifact. Ranges in this document are inclusive shorthand, not new identifiers. Do not confuse D04 O-11 (integrity outcome), D05 OP-09 (ownership opportunity), or D06 INV-11 (business invariant). No upstream file is modified.

### 1.2 Normative language and decision hierarchy

- **INH**: inherited working constraint explicitly stated in D01-D05/Foundation. The source documents remain drafts; inherited does not mean independently user-approved or implemented.
- **PROP**: new D06 candidate contract. MUST within a PROP clause means required *if this model is adopted*, not that the business has approved it.
- **GATE**: unresolved dependency whose affected capability cannot be released without a decision and evidence.
- **LATER**: no commitment for the initial vertical slice; must not be presented as available.
- **HYP**: unvalidated user/market hypothesis. Domain integrity is not a demand result.
- **SYN**: controlled synthetic fixture or acceptance specification, never interview or production data.

Order of precedence for the proposed model: authorization and lawful processing; ownership/copy isolation and correctness; explicit traveler decisions; supported functionality; convenience and inferred recommendations. A feature can be reduced or deferred, but its applicable integrity requirements cannot be waived to improve a score. D12 must record approval, amendment or rejection rather than treating this draft as a frozen contract.

### 1.3 Scope and exclusions

Core candidates: bounded curated catalog; authorized version preview; explicit private trip creation; ordered day/item editing; current persisted plan retrieval; minimal owner/viewer sharing with revoke; source context and honest uncertainty. Simple deterministic checks only where adequate inputs are available. No forced creation from browsing, no claim that a blank-trip feature is necessary (it remains a valid comparator).

Conditional: place/map provider, external navigation links, fact refresh, optional dates/pace setup, expanded conflict coverage, private reuse, exports, retention/archival UI. D08/D10 determine depth. Candidate default for the first slice is online-only authenticated trip reads and writes, with explicit failure/unsaved state; no persistent offline trip cache, real-time collaboration, editor grant, or background sync. If this fails the user job, revisit T06/D08 rather than promise offline functionality.

Excluded from initial scope: public trip publishing, open creator marketplace, co-ownership/transfer, public bearer links, payments, bookings, expenses, journal, precise GPS collection, autonomous replanning, AI dependency. SEG-F is a curator responsibility, not a public publishing feature. SEG-E is an optional viewer, not assumed to be a co-planner. No user research data is loaded into product accounts.

## 2. Ubiquitous language, actors and boundaries

| Term | Definition / boundary |
|---|---|
| Guide | Stable catalog identity, ownership, visibility and eligibility pointer. Not a private trip. |
| GuideVersion | Identifiable snapshot of reviewed reusable content and source context. Published content does not change in place. |
| Trip | Private owned plan, independent from GuideVersion, with current itinerary revision and lifecycle. |
| TripDay | Ordered planning bucket belonging to one Trip; optional local date and timezone. Not evidence of a completed visit. |
| ItineraryItem | Independently editable planned activity, stop, transit placeholder or note belonging to exactly one TripDay. Not a reservation or an actual tracking event. |
| Place | Internal identity/reference to a real-world or user-entered place; not an unconditional assertion about present facts. |
| Fact | A contextual assertion about a place, schedule or practical quantity, with source, applicability, evidence and freshness. Not editorial advice. |
| ShareGrant | Explicit identity-bound authorization for a recipient to view a Trip, within lifecycle and time constraints. Not an ownership transfer. |
| Anchor | Traveler-designated fixed commitment; explicit temporal basis and constraints. A guide recommendation is not automatically a personal commitment. |
| Revision | Opaque current-version token for a mutable aggregate, not wall-clock time and not a guide content version. |
| Operation | One logical intended mutation, with a durable outcome identity where retry is supported. |
| Check | Scoped evaluation of specific constraints using a defined revision, inputs, facts and evaluation time; not a safety certification. |

| Actor | Logical responsibility |
|---|---|
| Anonymous/catalog visitor | May browse authorized public catalog content only, without creating a trip as a side effect. |
| Authenticated traveler | May explicitly create and own their own trip; planner in SEG-A-D is a research role, not an authorization role. |
| Trip owner | One principal responsible for plan changes, closure and grants in the candidate model. |
| Intended viewer | Authenticated principal holding an effective VIEW grant for that trip; may also own unrelated trips. SEG-E does not automatically confer access. |
| Curator / publisher | Authorized content-management principal or organization role. Manages guides within assigned scope, has no implicit access to private trips derived from them. |
| Rights/security operator | Narrow explicitly assigned policy actions with audit; no routine access to arbitrary trip content. Staff status is not authorization. |
| External provider | Supplies allowed place/fact information or navigation link; no trip authority; receives only necessary permitted data. |

Conceptual bounded responsibilities: catalog/content governance; personal planning; access; evidence/checks; operation reliability and privacy. These are ownership and consistency boundaries, not a microservice or schema recommendation. Separate TripMate from OpsLens and research workstreams.

## 3. Domain model and conceptual ERD

### 3.1 Relationships

The diagram is conceptual Mermaid source for documentation; physical keys, storage type and API shape remain open. Nullable source link is intentional for a possible blank/private-copy path, or a rights-required removal of identifying metadata. No blank creation feature is approved by modeling optional provenance.

```mermaid
erDiagram
    PRINCIPAL ||--o{ GUIDE : governs
    GUIDE ||--o{ GUIDE_VERSION : versions
    GUIDE_VERSION ||--o{ GUIDE_DAY : includes
    GUIDE_DAY ||--o{ GUIDE_ITEM : includes
    GUIDE_VERSION o|--o{ TRIP : source_when_retained
    PRINCIPAL ||--o{ TRIP : owns
    TRIP ||--|{ TRIP_DAY : contains
    TRIP_DAY ||--o{ ITINERARY_ITEM : contains
    PLACE o|--o{ GUIDE_ITEM : references
    PLACE o|--o{ ITINERARY_ITEM : references
    SOURCE_RECORD ||--o{ FACT : supports
    PLACE o|--o{ FACT : subject_when_place
    GUIDE_ITEM ||--o{ GUIDE_FACT_BINDING : contextualizes
    ITINERARY_ITEM ||--o{ TRIP_FACT_BINDING : contextualizes
    FACT ||--o{ GUIDE_FACT_BINDING : references
    FACT ||--o{ TRIP_FACT_BINDING : references
    TRIP ||--o{ SHARE_GRANT : authorizes
    PRINCIPAL ||--o{ SHARE_GRANT : recipient
    TRIP ||--o{ CHECK_RESULT : evaluated_for
    TRIP o|--o{ OPERATION_RECORD : targets_when_known
```

ERD clarification: a Trip has zero or one retained source GuideVersion; a version may be the source of zero or many Trips. Source lineage is not an operational parent-child ownership relationship. A guide may have no published version yet. A version must contain at least one GuideDay before publication in this proposed curated format. A Trip has at least one planning day while accessible, even if empty; deletion may remove that aggregate. Fact subject may instead be an itinerary/context pair for routing or an explicitly typed practical assertion, not necessarily a Place. An item can have zero or one primary Place; transfers can use separate endpoints if later supported, not free-text pretend routes. Multiple sources can support/disagree about the same fact subject; store separate assertions or explicit supporting-source bindings, not a lossy last-writer-wins value. PRINCIPAL denotes a logical subject, not a decision about identity provider.

### 3.2 Aggregate roots and consistency boundaries

| Aggregate | Identity and ownership | Transactional business boundary |
|---|---|---|
| Guide | guide_id; publisher principal | Availability/current pointer and publishing policy; no trip edit dependency |
| GuideVersion | version_id scoped to guide; immutable content | Authorized snapshot, reviewed day/item content and bindings; publication atomically exposes only reviewed version |
| Trip | trip_id; owner_id | One aggregate with days/items and timing choices; edits, reorder, day deletion, redate, lifecycle and owned contextual bindings commit coherently |
| ShareGrant | grant_id; trip_id; recipient principal | Effective access decided against current trip lifecycle and grant status; changes coordinated with relevant trip access boundary |
| Place / Fact | place_id / fact_id | Shared reference and assertion content under rights policy; never shared mutable traveler-specific itinerary fields |
| OperationRecord | actor + logical operation identity | Deduplication, fingerprint and terminal outcome committed atomically with mutation, or equivalent verifiable guarantee |
| CheckResult | check identity and exact input context | Derived result can expire or become superseded; never directly mutates committed plan |

A database transaction is not mandated, but the visible effect must be equivalent to atomicity and isolation. A shared Place identity may be corrected or deduplicated under governance without relocating a trip stop silently. Treat guide and personal data as different ownership domains even if physically co-located later.

### 3.3 Logical entity dictionary (not physical DDL)

Fields below are conceptual minimums or candidates. IDs are opaque, not authorization. Required/optional refers to the proposed model. Avoid embedding bearer tokens, raw provider responses, private addresses or secrets in identifiers.

| Entity | Logical fields | Rules / constraints |
|---|---|---|
| Guide | guide_id; publisher_id; catalog_visibility; availability; current_version_id?; created_at | Pointer identifies same-guide published eligible version or absent; public catalog does not make associated trips public. Restriction/withdrawal affects future access. |
| GuideVersion | version_id; guide_id; version_label; review/publication metadata; immutable title, summary, scope, locale, length/pace labels and day/item snapshot; rights_review_ref; content_digest? | Unique immutable identity after publication. No mutable pointer substitution on copy. Draft content mutable only before publication and never copyable as reviewed public content. Digest optional, not a rights certificate. |
| GuideDay | version_id; guide_day_id; ordinal; editorial label; destination/zone suggestion? | Positive contiguous order; no personal trip dates assumed. |
| GuideItem | guide_day_id; guide_item_id; ordinal; kind; editorial title/note; reusable place ref?; suggested timing/duration?; optionality; authorized fact bindings | Editorial suggestion, not real booking/anchor; field classified before release. |
| Trip | trip_id; owner_id; source_version_ref? or permitted lineage tombstone; title; lifecycle; closure_reason?; timing_mode; trip_revision; created_at; updated_at | Private by default; one owner; independent content; no inherited grants; user-indicated lifecycle independent of dates. No mutable parent guide relationship. |
| TripDay | trip_id; trip_day_id; ordinal; local_date?; zone_id?; label? | Exactly one parent; contiguous order; local date/zone explicitly represented when known; date is not inferred from viewer device. |
| ItineraryItem | trip_day_id; item_id; ordinal; kind; title; traveler_note?; place_ref?; time_basis; local start/end or duration?; optionality; anchor?; copied_item_lineage? | Exactly one parent day; optional fields have explicit knowledge state; flexible edits independent; anchors require explicit intent. Keep editorial, user notes and factual bindings distinguishable. |
| Place | place_id; display_name; human-readable location/area?; authorized coordinate pair?; provider namespace and external ID?; identity_status; rights reference | Human-readable reference or missing-state fallback; coordinates optional, paired and valid if present; provider-specific identifiers scoped by namespace. No continuous user location required. |
| SourceRecord | source_id; origin type; permitted reference/attribution; provider/editor reference; observed/retrieved time?; rights policy reference; evidence availability | Distinguish retrieval from publication and applicable date. Retain only rights-cleared material; source metadata may itself be restricted. |
| Fact | fact_id; assertion type; subject/context; typed value?; unit/currency?; applicability; source_id; observed_at?; verification evidence?; estimate method?; rights/visibility | Immutable assertion or equivalent traceable revision. Unknown has no fabricated value. Subject and applicability explicit. |
| GuideFactBinding / TripFactBinding | owner item/context; assertion_id or explicit unknown; purpose; selected/competing assertions; effective status; binding revision/context | A binding is scoped to version or trip item; provider correction cannot change a private edit or immutable published content. Derived effective status can change with context/time. |
| ShareGrant | grant_id; trip_id; recipient_principal_id; role VIEW; state; created_at; activated_at?; expires_at?; revoked_at?; access_revision or equivalent | One effective grant per recipient/trip in candidate contract; owner implicit, not a grant; role never inferred from link possession. |
| OperationRecord | actor_scope; operation_id; intent kind; target ref?; request fingerprint; expected revision?; outcome; committed revision?; safe result ref?; expiry policy | Minimal dedupe data; no raw itinerary payload, identity tokens or sensitive logs; replay still authorized. |
| CheckResult | check_id/type; trip revision; input/context fingerprint; evidence refs; evaluated_at; validity; outcome; affected item IDs; diagnostic | Scope-limited result, not editable by traveler; supersede when dependent inputs change. |

### 3.4 Identity, cardinality and order

PROP: use stable item/day identity distinct from ordinal. Orders are 1..N in the conceptual view; implementation may use rank tokens but must render one deterministic order with no duplicates or gaps in the exposed sequence. A move preserves item identity and user fields, changes parent/order only as explicitly requested. A copy allocates new trip/day/item identities; copied lineage is provenance, not a primary key. A removal of a day containing items needs explicit affected-item disclosure and a supported remove/move decision. No orphan items, cross-trip reparenting, or partial reorder. An empty day is permitted; an accessible trip always has at least one day bucket under the proposal. Changing a last day may keep an empty day or reject deletion until replacement, rather than secretly deleting the trip.

## 4. Lifecycle state machines

States in this section are PROP. Transitions are actor-authorized, explicit and auditable. An elapsed timestamp does not itself prove travel happened. Do not conflate state, temporal phase, access, freshness or write outcome.

### 4.1 Guide and version

| Object | States | Allowed transition / guard |
|---|---|---|
| Guide availability | UNLISTED, AVAILABLE, RESTRICTED, WITHDRAWN | UNLISTED -> AVAILABLE after authorized publication and catalog review. AVAILABLE -> RESTRICTED/WITHDRAWN by authorized curator/rights operator; remove from relevant discovery. RESTRICTED -> AVAILABLE only after documented clearance and pointer eligibility check. WITHDRAWN terminal for this catalog identity in the initial model; future republish requires explicit new review, not implicit restoration. |
| Version content | DRAFT, PUBLISHED, SUPERSEDED, WITHDRAWN | DRAFT -> PUBLISHED by authorized review/rights approval; freeze content. A later publication supersedes previous current version atomically, without altering its content. PUBLISHED/SUPERSEDED -> WITHDRAWN for rights or safety policy; block new preview/copy. DRAFT may be abandoned/deleted without exposure. No mutable PUBLISHED -> DRAFT. |
| Version access | derived per request | Eligibility requires guide availability/visibility and version eligibility, rights and principal. A superseded version may be used only if an explicit policy permits that particular version; default no new copy from superseded preview until user confirms an available version. |

A version can be immutable while its availability changes. Availability metadata and correction annotations are separate from frozen content. Guide withdrawal is not cascade deletion of every Trip. A copy must pass authorization and rights eligibility at its commit boundary, not just during preview. If publication races with copy, accept the exact eligible version or reject with a fresh preview; never silently switch. Curator may issue a correction/new version but cannot inspect individual derivative plans by default.

### 4.2 Trip lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN: explicit create
    OPEN --> CLOSED: owner closes or cancels
    CLOSED --> OPEN: explicit reopen if supported
    CLOSED --> ARCHIVED: owner retains read-only
    ARCHIVED --> CLOSED: restore if supported
    OPEN --> DELETION_PENDING: explicit delete
    CLOSED --> DELETION_PENDING: explicit delete
    ARCHIVED --> DELETION_PENDING: explicit delete
    DELETION_PENDING --> DELETED: approved purge complete
```

| State | Owner | Viewer | Rules |
|---|---|---|---|
| OPEN | read, edit, grant/revoke, close/delete | authorized read only | Undated/draft and dated plans both OPEN; no implied trip in progress. |
| CLOSED | read, revoke, archive/delete; explicit reopen if supported | no access under candidate default | Closure reason FINISHED, CANCELED or OTHER is user-declared. Close atomically disables all effective grants; show effect before confirmation. No new grants while closed. |
| ARCHIVED | read, delete, restore to CLOSED if supported | no access | Optional UI; no edits. Archive is retention, not deletion. |
| DELETION_PENDING | minimal authenticated deletion status only | denied | No normal reads/writes, new grants or restore in initial proposal. Cleanup subject to approved obligations. |
| DELETED | no plan content; minimal safe status only where authorized and retained | denied | Tombstone only as permitted and necessary. No guarantee of immediate backup erasure or universal external-copy recall. |

OPEN -> CLOSED revokes all pending and active grants rather than merely hiding them; deletion likewise disables both. Reopen never resurrects grants; owner must explicitly regrant if sharing supported. Archive/restore and reopen are candidate later UX, not required core features. If close/reopen is not shipped, the implementation still needs a documented removal/access policy and must not silently publish. No automatic closure at end date, and no state transition from reading a guide. Deletion vs retention policy requires D08/D11 before production handling; do not promise a hard-delete SLA here.

### 4.3 Grant lifecycle and effective access

| State | Meaning | Allowed transition |
|---|---|---|
| PENDING | Explicit invitation for identified intended recipient; no read access yet | Accept by matching authenticated recipient and valid invitation -> ACTIVE; owner revoke or trip closure/deletion -> REVOKED; expiry -> EXPIRED |
| ACTIVE | Recipient accepted (or directly granted to existing authenticated identity under approved direct-grant UX) | Owner revoke or trip closure/deletion -> REVOKED; expiry -> EXPIRED |
| REVOKED | Terminal disabled grant | Never reactivated; new deliberate grant with new ID if appropriate |
| EXPIRED | Terminal disabled grant | New deliberate grant/invite only |

Effective access is a predicate, not reliance on a delayed cleanup job. At the authoritative request boundary: trip OPEN, authenticated recipient matches grant, state ACTIVE, expiry absent or now strictly before expires_at, no overriding restriction. At exact expiry access is denied even if the persisted state still says ACTIVE until reconciliation. Pending invitation does not authorize retrieval. Owner access is separate from a grant and subject to lifecycle/account restrictions. Grant expiry policy, invitation lifetime and delivery mechanism require approval. If expiry is optional for an accepted grant, display no expiry clearly; default indefinite access is a product decision, not an unspoken assumption. Invitation credentials must be single-use, scoped, non-public and never sufficient without correct identity. If an identity cannot be reliably bound, do not ship share-by-link as a shortcut.

### 4.4 Timing and operations are separate dimensions

| Dimension | Candidate state vocabulary |
|---|---|
| Trip timing | UNDATED or DATED (section 6); optional user-indicated travel phase, no automatic phase based on clock |
| Item temporal basis | UNSCHEDULED, FLEXIBLE_LOCAL, FIXED_LOCAL or FIXED_INSTANT; explicit source of anchor intent |
| Review | Per check: CONFLICT, NO_KNOWN_CONFLICT, INSUFFICIENT_EVIDENCE, NOT_APPLICABLE; validity CURRENT/SUPERSEDED |
| Client operation outcome | LOCAL_UNSUBMITTED, SUBMITTED_PENDING, COMMITTED, REJECTED, CONFLICT, OUTCOME_UNKNOWN, CANCELED_BEFORE_SUBMIT; not persisted Trip status |
| Fact | Evidence kind, applicable-context status and freshness (section 8); not one overloaded verified boolean |

Do not expose `SAVED` from transport success alone, or `READY` from lack of warnings. A trip can be OPEN, UNDATED, shared with an authorized viewer and contain stale facts simultaneously.

## 5. Guide-to-Trip instantiation and version isolation

### 5.1 Creation contract

INH: explicit authorized creation, independent copy, private default, no silent source overwrite. PROP: input is authenticated actor, exact previewed version ID, operation identity, optional approved setup choices (title/dates/pace), and copy-policy version. Do not require exhaustive setup. Preview may be read without creating an account beyond legitimate access requirements. Creation never occurs from a guide view or telemetry event.

Preconditions: actor may create; version belongs to guide, is eligible and readable for reuse at commit; field-level rights policy exists; snapshot validated; user supplied required intent. A version readable on screen is not necessarily licensed for copying. If rights are unresolved, do not instantiate that content. If preview no longer eligible, show changed/unavailable and require deliberate confirmation of a newly previewed eligible version.

Postconditions on one atomic success: new Trip with owner actor and OPEN state; one or more new TripDays, new items and deterministic order; source lineage and copy-policy reference only to extent authorized; independently stored editable content; no inherited grants; fact bindings keep evidence/status only if permitted; current revision and durable logical operation result. Failure leaves no partially usable trip or orphan components. A repeated deliberate copy with a new operation ID is allowed. Same operation replay is deduplicated. Creation success must be based on committed state.

### 5.2 Copy field policy (deny by default)

| Source field group | Copy behavior | Conditions |
|---|---|---|
| Guide title, locale, day labels, editorial activity title/note | COPY authorized reusable content | Independent values, user-editable; attribution retained where required. |
| GuideDay/GuideItem identity | REMAP plus lineage reference if lawful | New identifiers; never reuse source primary identity as personal object. |
| Order and optionality | COPY as initial suggestion | Can be changed in trip. Optional is not completed/canceled. |
| Pace, durations, cost ranges, sample times | COPY only permitted suggestions / estimates with context | Do not silently treat them as confirmed or exact for new dates. No expense ledger. |
| Guide schedule dates / fixed event recommendations | TRANSFORM to reusable relative suggestions where rights and semantics permit; otherwise omit/recheck | A guide's event does not become a traveler-confirmed reservation or fixed anchor; require explicit traveler confirmation for actual commitment. |
| Place reference | REFERENCE allowed identity; independent user-visible editable title/context | No license bypass through copying raw provider payload or coordinates. Preserve human-readable permitted fallback. |
| Fact assertion/provenance | BIND permitted assertion/version and context, or mark UNKNOWN/UNAVAILABLE | Copy allowed material only; re-evaluate applicability on target date. Reference must not grant wider access than policy. |
| Publisher ID / attribution | RETAIN minimal authorized provenance | No author contact, account metadata or creator private history. |
| Creator/private itinerary fields | EXCLUDE | Bookings, identities, private locations, spend, personal contact, personal notes and private attachments never transferred. |
| Access, invitations, owner, secrets, audit/analytics | EXCLUDE | Set new owner explicitly; no inherited share, tokens or tracking history. |
| Rights-unclassified fields | DENY | Fail or omit only under explicit policy for optional fields; disclose relevant omission. Required field with unresolved rights blocks copy. |

The curated version itself should already be sanitized and reviewed. Copy allowlist is defense in depth, not permission to expose private creator data during preview. Do not copy provider data that license forbids storing; allowed reference-only use may still be possible after D08. A new field defaults to excluded until classification, review and acceptance tests.

### 5.3 Updates, withdrawal and independence

- Source publication: version V2 never modifies Trip A/B derived from V1. A source-change indicator can be computed separately using authorized metadata, not written as a personal change; no automatic merge, diff UI or bulk import promise.
- Traveler edit: changes only selected Trip and dependent checks; never changes guide, another trip or provider assertion. A user-entered place correction is a private override, not a global Place edit.
- Fact refresh: new permitted assertion can be linked as separate evidence and prompt recheck; cannot replace a user anchor, editable note or source version silently. Explicitly mark result stale or superseded if dependencies change.
- Source withdrawal: block new unauthorized preview/copy immediately at effective policy boundary. Existing trip retains lawful personal content and lawful derivative values only under D08. If use is prohibited, remove/restrict affected fields and display unavailable state; preserve unrelated personal edits. If removal is required, retain only allowed minimal lineage (or no source identifier), never a tombstone that violates rights. Do not promise irreversible full snapshot ownership of third-party content.
- When rights are unknown: restrict affected source material rather than assert rights; preserve independently authored personal content wherever permitted. Approval must define source-specific retention, deletion, attribution and derivative rights before that source is usable. No universal cascade, no blanket grandfathering.

## 6. Itinerary, dates, timezones and anchor semantics

### 6.1 Calendar vs instants

PROP: an itinerary day is a planning bucket. In an undated Trip, ordinal is available while local_date remains absent; flexible suggestions may carry relative order or proposed local clock time without becoming an actual timestamp. DATED means an explicit date assignment for each scheduled day; the first slice may restrict to a consecutive single-zone itinerary, with multi-zone manual assignments conditional on D10. If a dated conversion cannot assign all affected days coherently, keep prior revision and ask for clarification, or allow an explicitly supported undated draft state. Do not invent dates from guide publication or system date. For a dated single-zone trip, day 1..N derive consecutive local calendar dates from explicit start date, not elapsed 24-hour increments. If multi-zone supported, each day has explicit local calendar date and zone and need not be a UTC-contiguous day; reject ambiguous/unsupported crossing rather than normalize silently.

Conceptual representation distinguishes local calendar date, local wall clock time, named timezone, optional explicit offset/disambiguation, and derived UTC instant when resolvable. Persist absolute event instants and original local representation where needed for interpretation and audit. Use a named geographic timezone (e.g. Asia/Kuala_Lumpur), not device timezone or a bare country code; an offset alone cannot represent future timezone rule changes. Audit timestamps are UTC instants. Timezone database/version provenance for resolved calculations is an implementation decision. No provider or dependency selected.

### 6.2 Scheduling choices

| Temporal basis | Meaning | Behavior on date change |
|---|---|---|
| UNSCHEDULED | Order only; no invented time/duration | Preserve order, no derived instant |
| FLEXIBLE_LOCAL | Optional suggested/user-chosen wall time within planning day, not fixed commitment | Move with new day date only if user explicitly changes affected day; preserve intended local clock; invalidate date-sensitive checks |
| FIXED_LOCAL | Explicit personal commitment at specified local date/time/zone; resolve only when unambiguous | Preserve original local date/time/zone; no implicit shift; identify mismatch with new day and require user decision |
| FIXED_INSTANT | Explicit personal commitment at an absolute instant, with display context | Preserve instant; display in relevant zone; no implicit reschedule or deletion |

Fixed time is a user designation, not inferred from a guide item. If a fixed event becomes inconsistent with a new planning bucket, default is a change preview showing affected items; user can cancel, move to a suitable day without changing commitment, explicitly change/remove commitment, or retain original anchor as unresolved mismatch if supported. The proposed minimal safe mutation rejects a redate that would orphan or silently shift an anchor until an explicit resolution or explicit retain-unresolved choice. A retained mismatch is a visible plan inconsistency, never marked clear. Itinerary bucket/date and anchor occurrence are intentionally separate. User choice changes personal planning intent only, not an external booking or event.

### 6.3 Intervals, duration and ambiguity

Known intervals are half-open [start,end); equal boundary instants are not overlap by themselves. End must be later than start for a nonzero scheduled interval; a zero-duration marker is an explicitly typed point event, not missing duration. Missing duration remains unknown. A cross-midnight end needs explicit next local date or validated positive elapsed duration; never infer overnight from reversed times without confirmation. A duration is elapsed time unless labeled a wall-clock estimate. All-day constraints are date-based, not falsely converted to midnight instants. Overlap/transfer checks require sufficiently precise compatible inputs; exact rules in section 9.

For a local time occurring twice during clock changes, require explicit choice of offset/occurrence before computing instant-dependent claims. For a nonexistent local time, reject or request a new time, not silently roll forward. A fixed-instant item can be displayed in other zones without changing its instant. A change to timezone requires explicit intent (preserve local vs preserve instant where applicable). If these inputs are unsupported in the first single-zone slice, communicate the limitation and block that specific conversion/check; never choose a zone silently. Dates and place-zone may conflict; mark unknown and ask only necessary clarification.

### 6.4 Atomic edit effects

| Intent | Affected changes | Must not change silently |
|---|---|---|
| Reorder within day | Ordinals, affected adjacency checks | Existing IDs, times, anchors, other days |
| Move to another day | Parent/ordinal, explicit temporal basis handling, dependent checks | Fixed commitment, unrelated user fields or other trip |
| Remove day/item | Preview dependent items and grants remain separate; remove or move as selected; reindex | Unrelated days/anchors; no orphan item or cascade into another trip |
| Change dates/length | Explicit date mapping and anchor review; re-evaluate date facts and checks | Original fixed commitments; unrelated private notes; guide snapshot |
| Change title/note | Selected user field only | Source version, place facts, timing and other fields |
| Replace place | Selected binding and dependent fact/check status; user-confirmed | Fixed event time, global Place and unrelated activities |

The system need not build an optimization solver to support these semantics. Manual edits are sufficient to test LG-04. A conflict or unknown may persist in a saved draft, but must remain visible where relevant and must not be labeled resolved without evidence.

## 7. Ownership, permissions and sharing

### 7.1 Permission matrix (proposed minimum)

ALLOW means only within the explicitly authorized object and applicable lifecycle. DENY is enforced server-side for reads, lists, searches, previews, attachments, indirect references, exports and mutations, not just hidden controls. The matrix assumes an OPEN trip and eligible public catalog. Lifecycle restrictions in section 4 override every ALLOW. Scope for a curator is assigned content, not all content. Operator exceptions require separate approved policy, purpose, scope and audit.

| Action | Public visitor | Other authenticated user | Trip owner | Effective viewer | Assigned curator |
|---|---|---|---|---|---|
| Browse/preview eligible public guide | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW |
| Create own private trip from eligible version | DENY until authenticated | ALLOW | ALLOW | ALLOW as new owner, not copy of viewed trip | ALLOW as traveler if eligible |
| List/retrieve target private trip | DENY | DENY | ALLOW | ALLOW only granted view | DENY unless separately owner/viewer |
| Edit target trip or its day/item/fact bindings | DENY | DENY | ALLOW | DENY | DENY unless owner |
| View target grants/recipient identifiers | DENY | DENY | ALLOW minimum necessary | DENY except own grant status | DENY unless owner |
| Issue/revoke target grant | DENY | DENY | ALLOW | DENY | DENY unless owner |
| Accept invitation | DENY | Matching recipient only | Not applicable to own trip | Matching recipient only | Matching recipient only |
| Close/archive/delete/reopen target trip | DENY | DENY | ALLOW if supported and lifecycle permits | DENY | DENY unless owner |
| Publish/restrict assigned guide/version | DENY | DENY | DENY as owner of trip | DENY | ALLOW under review/rights policy |
| Edit source guide from copied trip | DENY | DENY | DENY | DENY | DENY through trip edit; separate content operation only |
| Read other recipients' private trips/notes | DENY | DENY | DENY | DENY | DENY |
| Publicly publish target trip or create derivative guide | DENY | DENY | DENY in initial scope | DENY | DENY through private trip |
| Export/private clone of target trip | Not offered | DENY | Conditional owner-only, rights/field filter | DENY in initial product | DENY unless owner and capability approved |

Viewer scope in v0.1 is the shared itinerary representation, not every Trip-associated object. The owner must see what will be visible before granting access. Core visible fields: trip title, day labels/dates, itinerary activity titles/order/timing/optionality and expressly shared notes, permitted place/fact display. Exclude owner contact, private planning notes, grant roster, private attachments, raw source credentials, operation records, audit logs and deletion metadata. If a note visibility distinction is unsupported in initial UI, make notes owner-only rather than silently expose them. A private note cannot be made shared merely by being attached to a visible item. Define distinct editorial/visible/private text or clearly inform owner of exposure before saving and sharing; default private for personal notes.

### 7.2 Authorization invariants and indirect access

Resolve resource ownership from authoritative data, never client-supplied owner/role or request path alone. Check that every referenced day, item, binding and grant belongs to the same authorized Trip. A user with access to trip A must not mutate trip B by passing B's child ID in A's edit command. Collection queries filter before pagination/counting; errors for non-visible trip IDs do not disclose existence, title, dates, member count or source relationships. Shared catalog attribution does not expose private derivative-trip counts or identities. Curators cannot see individual changes made to a derivative trip. A linked place/fact must be independently allowed for the viewer; a Trip grant is not a license grant or permission to retrieve another user's private object.

Sensitive read responses require current server authorization. Do not cache private responses in a public/shared cache or in a way that allows cross-account retrieval. A previously fetched view is a snapshot, not proof of current rights. For a protected read started after effective revocation, deny at authoritative authorization. In-flight requests must follow an explicit serialization policy: proposed check at response release where practical, with the effective authorization boundary documented and testable. Data already delivered to an authorized device before revocation cannot be retroactively erased by the server. No promise to recall screenshots, printed copies or an already transmitted response. For mutations, authorization must still hold at commit; reject if grant/ownership/lifecycle has changed. Viewer never writes in this candidate even with a stale allowed UI.

### 7.3 Invitation, grant and revocation workflow

1. Owner opens share controls; service checks owner and OPEN state; UI previews recipient and scope, including note visibility and expiry if any.
2. Resolve intended recipient to a verified account identity or approved identity-bound invitation mechanism. If not resolvable, hold invitation without granting access. Do not reveal whether unrelated accounts exist unnecessarily.
3. Issue PENDING grant with unique invitation identity and expiry under approved delivery mechanism. A delivery attempt is not proof of receipt or acceptance. A direct ACTIVE grant to a known identity is optional only with explicit owner confirmation and approved UX.
4. Recipient authenticates and accepts using matching identity, current eligible invitation and current trip lifecycle. Wrong identity, replay, revoked/expired or deleted trip denies safely. Acceptance can be idempotent for the same legitimate recipient and operation, not a way to reactivate a revoked grant.
5. Owner lists authorized grant states, can revoke pending/active grant; effective access ceases atomically with authorization policy. Revoke retry is safe. To correct mistaken recipient, revoke then issue a new deliberate grant to intended identity. Resending must not broaden scope or reactivate expired/revoked identity implicitly.

No invitation token format, email delivery service, account lookup mechanism or TTL frozen here. D07/D11 must design phishing/forwarding/rate limits, single-use identity proof, token redaction, audit and safe denial before sharing releases. A simple authenticated direct-account grant may be preferable to invitation delivery for an early closed pilot if D10 approves. Retain semantics for unsupported invite path as conditional EC-15; do not report a feature test passed because it is absent.

## 8. Fact, provenance and source rights model

### 8.1 Distinguish what a statement is from whether it is current

A source assertion is a claim, not an intrinsic truth property of a place. A curated recommendation such as "spend an afternoon here" is editorial content; a user's chosen 15:00 stop is planning intent; an observed opening window or published price is a fact assertion; an approximate duration or transport time is an estimate. These are different records with different interpretation. Never replace a user's commitment using an external fact without an explicit edit. Never mark an itinerary ready merely because a source was retrieved successfully.

| Field group | Proposed semantic requirement |
|---|---|
| Assertion type | OPENING_WINDOW, DURATION, PRICE, TRAVEL_TIME, AVAILABILITY, LOCATION_REFERENCE, or other explicitly defined kind; no unrestricted ambiguous numerical facts |
| Subject/context | Place or route endpoints, mode, local date/zone, applicable party/conditions, currency/unit, as required by assertion type |
| Value | Typed value or explicit absence; ranges/bounds retain units and uncertainty; actual zero only if evidenced |
| Source provenance | Origin, authorized reference, attribution, source publication/observation/retrieval time as available, applicable scope and review record |
| Verification evidence | What was actually checked, when, by whom/process and against which source; verified means checked against stated evidence, not independently proven future truth |
| Estimate evidence | Method or editorial basis if available, assumptions, date and limitations; not promoted to verified by copy or refresh attempt |
| Rights | Rights policy reference, allowed operations and retention; unknown rights deny affected storage/reuse |
| Binding | Which guide item/trip item/check uses assertion; context/revision, chosen assertion and conflicting alternatives if permitted |

### 8.2 Orthogonal status dimensions

| Dimension | Values (PROP) | Meaning |
|---|---|---|
| Evidence kind | VERIFIED_SOURCE, ESTIMATE, UNVERIFIED, NONE | Type/quality of support at observation; NONE has no fact value. VERIFIED_SOURCE needs source, scope and successful explicit verification, not just an API response. |
| Applicability | MATCH, MISMATCH, UNKNOWN | Whether assertion fits item/context/date/mode/party/currency/zone as required. MISMATCH cannot be used as current evidence for target context. |
| Freshness | CURRENT_FOR_POLICY, STALE, UNASSESSED | Assessed against source-specific policy and applicable time. CURRENT_FOR_POLICY is not a guarantee of actual opening or safe travel. No generic TTL. |
| Agreement | CONSISTENT_WITH_REVIEWED_EVIDENCE, CONFLICTING, UNASSESSED | Distinct assertions disagree materially or no comparison was made. Do not select a winner merely by most recent fetch. |
| Availability/rights | AVAILABLE, UNAVAILABLE, RESTRICTED | Whether authorized value/reference can be displayed or used now. Restricted detail is not leaked through an error. |

Effective user-visible labels are derived per binding, not stored permanently as an unquestioned fact. In priority order: restricted/unavailable -> UNAVAILABLE (no restricted payload); conflicting material evidence -> DISAGREEMENT; absent or inapplicable evidence -> UNKNOWN / RECHECK_REQUIRED; stale or unassessed freshness for date-sensitive use -> STALE / RECHECK_REQUIRED; estimate with supported context -> ESTIMATE; verified evidence with matching applicability and policy-current status -> VERIFIED_FOR_STATED_SOURCE_AND_CONTEXT; otherwise UNVERIFIED. Preserve useful secondary qualifiers (e.g. conflicting and stale) where permitted instead of hiding them behind a single word. For a non-date-sensitive editorial statement use EDITORIAL, not verified. For an assertion not required for the current job, NOT_APPLICABLE is a check/context outcome, not proof of a negative fact.

If D08 has not approved a freshness policy, do not label a date-sensitive assertion current. A source's own valid-until time, a review timestamp and an observation time are distinct. Date changes invalidate affected applicability; time passage or source policy changes can invalidate freshness; evidence disagreement can appear without a Trip mutation. Derive or reconcile these changes for every displayed claim and check before using it. Preserve original status at capture for traceability only where authorized. New observations are separate assertions; do not overwrite old evidence in a way that hides what an earlier check actually used.

### 8.3 Applicability examples (synthetic)

| Assertion | Context needed | Inapplicable or uncertain example |
|---|---|---|
| Opening window | place, local date or valid recurrence, zone, exceptions, evidence | Weekly pattern known but holiday override unknown; recheck, not automatically open |
| Travel time | endpoints, mode, direction, departure context, method/estimate scope | Walk estimate cannot be used as confirmed rail transit time; route missing is unknown |
| Price | amount/range, native currency, date, unit, inclusions/party | Old price for a different date or group size remains historical, not current cost |
| Activity duration | elapsed unit, scope, estimate method | No value is not zero minutes; estimate may be displayed with caveat |
| Place identity/coordinates | namespace, rights, known precision/identity | Ambiguous duplicate or unverified coordinate; keep reference text, do not fabricate pin |

A user may enter a manual note or self-reported observation. Record origin as user-entered, not provider verified; do not publish or share beyond authorized scope. Do not copy private booking references into a guide. Currency conversion, expense ledger, live pricing, entry requirements and travel safety advice are not required for the core model. If a critical travel rule is included later, use authoritative relevant source and explicit validity, not inference from editorial examples.

### 8.4 D08 rights and operational requirements

Each source/type must have an explicit rights/coverage matrix: retrieval, display, copy into private trip, storage of raw and normalized values, cache, refresh, derived checks, export, attribution, onward sharing, retention, withdrawal/removal, permitted jurisdictions and cost/quotas. Distinguish provider ID/reference-only from persistent copy. Terms must be reviewed before importing material, not retroactively assumed. Record who approved the policy and its version. Block affected provider capability where unknown. Original curated/test content may be used only when rights-cleared; synthetic fixtures are not actual place guidance. No provider selection, universal data TTL, content scraping, live monitoring, or provider credentials authorized by D06.

## 9. Practical conflict and check model

### 9.1 Scope and evaluation contract

A check is a bounded deterministic interpretation of defined inputs, not a planning optimizer or real-world assurance. Input: authorized current trip snapshot/revision, relevant item IDs and temporal bases, scoped eligible fact references with contextual statuses, rule version, evaluation time. Output: check type, scope, input fingerprint/evidence references, result, limitations, affected IDs, evaluated_at and validity. Check permissions follow the target Trip and fact rights; never return restricted underlying evidence.

| Result | Rule |
|---|---|
| CONFLICT | Known hard contradiction within the specific rule and adequately supported inputs. Identify exact conflict and scope. |
| NO_KNOWN_CONFLICT | Supported inputs were sufficient for this particular rule and no contradiction was found. This is not a safety/feasibility guarantee. |
| INSUFFICIENT_EVIDENCE | Required input is missing, stale, inapplicable, estimate-only for a hard rule, conflicting, unsupported, or restricted. Show what can be checked and what remains unknown. |
| NOT_APPLICABLE | Rule does not apply to this item/context (e.g. transfer check for a note). Do not count as passed applicable case. |

Optional advisory `POTENTIAL_CONFLICT` may annotate an estimate-based concern; it is not CONFLICT or NO_KNOWN_CONFLICT and does not replace the underlying insufficient-evidence classification. Do not invent hard conflicts from guesses. A trip can contain a known conflict and unknown checks simultaneously. Summaries expose counts/affected items by outcome and rule scope, not a single binary ready badge. Acknowledgment records user awareness only, not resolution. The user can leave an unresolved warning in an editable plan; structural/authorization violations cannot be saved merely by acknowledging a warning.

### 9.2 Candidate check registry

| ID | Check | Inputs and decision rule | Unknown/deferred condition |
|---|---|---|---|
| CH-01 | Day/anchor mismatch | Dated bucket + fixed local/instant anchor interpreted in explicit zone; conflict if occurrence is outside intended day assignment | Undated bucket or ambiguous zone; no automatic anchor shift |
| CH-02 | Scheduled overlap | Two applicable precise positive intervals converted to comparable instants; conflict if max(start) is strictly before min(end). Equal boundaries no overlap. | Unscheduled, point event without defined conflict policy, missing duration or unresolved local time; no zero default |
| CH-03 | Opening window | Supported current applicable opening intervals in place zone and intended activity interval; conflict if definite activity requires time outside allowed window, using declared full-visit or start-only rule | Missing exceptions, uncertain date/zone, stale/conflicting hours, estimate interval; cannot infer closed or open |
| CH-04 | Transfer feasibility | Known departure/end and next required start plus sufficiently supported minimum transit bound for specified endpoints/mode/context; conflict if available gap is below defensible minimum | Typical travel-time estimate alone yields advisory only; route, mode, coverage or bounds missing -> unknown; no traffic guarantee |
| CH-05 | Required fact applicability | Required context fields match assertion and policy freshness/rights; mismatch/staleness is explicit recheck issue, not automatically physical conflict | Source not authorized/unknown, policy missing; no current factual claim |
| CH-06 | Item/parent/order integrity | Exact trip membership, unique identities and deterministic ordering, required fields and valid structural values | Not a soft check: invalid mutation is rejected atomically before commit |

CH-01, CH-02 and CH-06 are candidate minimum rules when corresponding timing/structure is offered. CH-03-05 depend on D08 evidence availability; basic editor cannot require a route API. Product must accurately declare which checks are performed. CH-06 is an invariant enforcement rule, not a warning label. CH-04 may be excluded from MVP rather than use a fabricated travel time. Time-dependent hard claims must be supported by appropriate facts, not merely a status label. No automated rebooking, recommendation of a guaranteed alternative, or autonomous modification.

### 9.3 Invalidation and selective re-evaluation

Reorder invalidates adjacency-dependent checks for affected items; date/zone change invalidates date-sensitive bindings and checks, not unrelated notes; place replacement invalidates place/route inputs; new source assertion or policy change invalidates dependent fact-based checks; time passage may supersede evidence even if trip revision is unchanged. Revision mismatch alone may conservatively mark prior results superseded; reuse of an unaffected check requires proving same dependency fingerprint, rules and valid evidence. Do not display a check against revision R as if computed against R+1. If background recheck is not offered, show pending/recheck required or compute on next explicit request. Check failure does not revert the committed plan, but absence of check data cannot be labeled clear. Derived checks may be ephemeral; persistent history only as necessary and permitted. Store or reconstruct sufficient trace for acceptance tests without retaining unnecessary private content.

## 10. Persistence, concurrency and retry contract

### 10.1 Logical write semantics

PROP: one authoritative committed Trip revision (opaque token) per aggregate. Every supported user mutation includes actor, operation identity, target aggregate, expected revision for existing trip edits, explicit intent and validated payload. A request that modifies a day/item, date, state or contextual binding is a Trip mutation; its visible effect commits atomically with updated revision, affected derived-result invalidation and operation outcome (or equivalent guarantee). Do not increment plan revision merely for an external fact becoming stale or a read; separate derived evidence and access versioning. Owner changes to access use a current authoritative access revision/policy boundary, not a stale itinerary snapshot. Closure/deletion coordinates both trip and access effects. Do not leak private data in operation error payloads.

| Operation | Preconditions | Atomic effect / safe outcome |
|---|---|---|
| Create from guide | Authenticated actor; eligible exact version, allowed fields, operation ID | Entire trip, new IDs, private owner, source lineage and operation outcome or no visible trip |
| Edit/reorder/move/remove/redate | Owner, OPEN, matching expected revision, same-trip references and valid explicit intent | Selected changes, deterministic sequence, revision and invalidation; no unrelated edit lost |
| Grant/accept/revoke | Current actor identity, role, grant state and access policy | Grant/effective access state and outcome; no duplicate active scope or privilege elevation |
| Close/delete | Owner, supported state, explicit confirmation and current revision/access boundary | Lifecycle change plus disable grants; deletion status and cleanup coordination, no public exposure |
| Publish/restrict guide | Assigned curator, current governance state, rights approval | Publish immutable version/current pointer or restrict availability; no derivative personal mutation |
| Recheck | Authorized read of current context, allowed evidence | Scoped derived result; no schedule mutation |

Atomicity is an observable business requirement, not commitment to a specific storage engine. Validation failures have no partial committed effect. Distinguish a successful no-op from an actual mutation; a no-op must not masquerade as a new trip or count as meaningful edit. Define whether no-op leaves revision unchanged (recommended) before instrumentation. Every error response states whether commit is definitely absent, committed with safe result, rejected/conflicting, or outcome still uncertain. An acknowledgment from an external system is not a Trip commit.

### 10.2 Concurrency (candidate optimistic control)

- First writer with current expected revision can commit if authorized; the second request based on stale revision is rejected as CONFLICT with current authorized revision/reference. Do not merge entire stale objects or use last-write-wins on protected fields.
- Use one trip-wide revision in the first slice; even edits to different days may conflict. This conservative choice avoids silent overwrites and is simpler than field-level merges. If research shows unacceptable contention, evaluate finer concurrency later without weakening invariants.
- Reload and compare permitted current state with retained local intent; user may discard or reapply explicit selected changes using new revision and new operation ID. Never auto-retry a stale overwrite as if it were safe. Preserve unsaved intent in memory only where supported and within privacy/session boundaries; persistent offline draft/sync deferred.
- Authorization is rechecked at commit. Revoke/close/delete racing with mutation follows a serialized authoritative order: if mutation commits before close, it is a prior valid change; if close wins, mutation denies. A delayed response must not imply trip remains OPEN. No viewer edit even while grant active.
- Publish/copy race follows exact eligible version policy at copy commit. Source policy withdrawal and copy must be coordinated to prevent unauthorized new derivative. For external terms whose effective time is unknown, restrict on documented policy change; do not claim retroactive perfect knowledge.

### 10.3 Idempotent logical operations and reconciliation

Operation identity is scoped to authenticated principal + intent namespace, not a universal public key. A caller chooses a stable high-entropy opaque operation ID for one intended mutation and reuses it for retry only. Record canonical intent fingerprint (target, exact version where relevant, expected revision, operation kind and normalized payload or privacy-preserving equivalent) so same key with changed intent is rejected. Two deliberate copies use distinct operation IDs. Do not derive identity solely from title, date, guide version, timestamp or a user-visible trip ID. Deduplication covers concurrent in-flight duplicates as well as response loss after commit.

| Situation | Proposed behavior |
|---|---|
| New operation, valid current preconditions | Commit once or definitively reject; record outcome within equivalent atomic guarantee |
| Same key, same canonical intent, already committed | Return authorized result reference and committed revision; clearly distinguish historical commit from current revision; no new mutation |
| Same key, different intent | Reject key reuse/mismatch; require new deliberate intent/key |
| Same key still in flight | Return pending/unresolved or safe wait/reconcile behavior; do not initiate second mutation |
| Connection loss before/after commit | Client marks OUTCOME_UNKNOWN until authoritative reconciliation or safe replay; never labels saved/failed without evidence |
| Definitive validation/authorization conflict | Preserve last committed revision; explicit correction/reload; new operation identity for changed intent |
| Key older than supported dedupe/reconciliation window | Do not blindly execute as new. Require safe status resolution or explicit new deliberate operation, with duplicate-risk explanation where applicable |

Replay and status lookups always reauthorize; an old operation record cannot restore a revoked view or deleted trip. For a deleted target return safe permitted status or denial without recreating it. A previously committed create result may no longer be accessible; do not create another trip automatically. Dedupe horizon must exceed supported retry window, with policy for older keys (e.g. reject expired key namespace/credential or retain minimal safe tombstone) before release. No fixed TTL invented. Expiry cannot transform an old ambiguous retry into a new create silently. Fingerprints and result references may themselves be personal data and must be minimized and rights-governed. Define transaction/outbox-equivalent guarantees and fault injection in later engineering foundation; no implementation selected.

### 10.4 Client-visible persistence state and cancellation

LOCAL_UNSUBMITTED is explicitly not saved. SUBMITTED_PENDING means server outcome not yet confirmed. COMMITTED means authoritative commit confirmed with revision. OUTCOME_UNKNOWN is distinct from a known failure. REJECTED/CONFLICT states preserve prior committed data and give actionable recovery. CANCELED_BEFORE_SUBMIT discards proposed local changes without changing committed plan. Once a mutation has been submitted, a UI cancel cannot promise rollback: reconcile outcome first; if committed, only a new explicit authorized inverse edit (where possible) changes it. No undo feature promised. Leaving an editor must not report unsaved intent as current shared plan; warn when supported local unsaved changes will be discarded. If the client cannot safely hold unsaved intent across logout or crash, disclose this limitation, not an offline-sync claim.

## 11. Privacy, retention and graceful degradation

### 11.1 Data separation and minimal collection

| Data class | Example | Proposed control |
|---|---|---|
| Public curated | Approved guide snapshot and attribution | Publish only after content/rights review; no private creator fields |
| Personal plan | Dates, activity choices, locations, notes, anchors | Owner-only by default; viewer sees explicit projection; no public indexing or hidden creator access |
| Access identity | Principal references, grants, invites | Minimize recipient identifiers; scoped access, expiry/revoke and secret redaction |
| Provider evidence | Licensed place/fact references, observation metadata | Retain and onward-share only permitted fields; no raw response by default |
| Operational | Revision, operation identity, minimal safe outcome, access audit | Least privilege, limited retention, no itinerary text, precise locations, tokens or full request payload in logs |
| Research | D03 interviews, recordings, redacted artifacts | Separate research storage/consent; no product ingestion or production identity linkage |

Do not collect precise device location, passport details, booking credentials, financial history, private messages, or contacts by default. User may explicitly enter a place relevant to their plan; treat it as potentially sensitive, especially home/hotel/private addresses. Send to external provider only the minimum needed for an explicitly supported action under approved terms; never send recipient list or private itinerary narrative just to resolve a map pin. Security, encryption, account lifecycle and incident procedures must be specified before pilot, not assumed complete by this document.

### 11.2 Retention, closure and deletion policy gates

Proposed behavior: keep user-owned content while the owner explicitly retains an accessible Trip, subject to lawful obligations and approved account/retention policy. Closing or archiving is not deletion. The user must see lifecycle and sharing consequences before confirming. Delete request blocks ordinary access and all grants at the authoritative boundary; cleanup removes or irreversibly de-identifies plan/day/item/private bindings under approved policy. Shared catalog objects are not deleted simply because one Trip is removed. Do not restore grants or content from backups into an accessible state without reapplying deletion and revocation policy. Minimal deletion status and necessary audit/dedupe records may remain only under documented retention and lawful purpose.

| Policy area | Required D08/D11 decision before real data release |
|---|---|
| Account closure/inactivity | Owner authentication, identity lifecycle, retention and access after account removal; no invisible ownership transfer |
| Deleted trip payload and attachments | Purge procedure, storage locations, backup expiry/restore controls, legal holds, timing disclosure and verifiable evidence |
| Revoked/expired grants and invitations | Necessary minimal audit fields, expiry and purge windows, token destruction, owner-visible history if appropriate |
| Operational/audit records | Scope, access roles, privacy-safe fingerprints, dedupe horizon and safe old-retry behavior |
| Provider content and withdrawn guide material | Field-level rights, derivative use, refresh, attribution, removal and allowable residual lineage |
| External exports/cache | Rights, local/session purge policy and realistic limitations; no promise to erase screenshots or third-party copies |

No product TTL, statutory compliance claim, retention SLA, jurisdiction-specific legal conclusion or backup deletion deadline is frozen. D03 research retention rules apply to research only. If retention or lawful withdrawal cannot be operationalized, block affected provider or production data capability; use synthetic test fixtures for conceptual work.

### 11.3 Network and provider boundaries

Candidate first slice: current authorized server retrieval and online writes only. If connection fails, distinguish unavailable plan from already delivered in-memory snapshot. Any visible previously delivered snapshot is labeled last confirmed with revision/time and not current; do not serve new protected content without authorization. On logout/account switch, clear application-controlled private transient data as defined by security policy. Persistent offline cache, encrypted local storage, offline editing/replay and offline revocation semantics are conditional later decisions, not implied by browser/mobile storage. If D10 approves offline read, D08/D11 must define rights, principal binding, cache lifetime, local protection, reauth, logout/revoke reconciliation, stale label and limitations. Offline access cannot guarantee instantaneous remote revocation of previously delivered content.

A map or routing provider is optional to the basic editor. On provider outage/rate limit or rights restriction, keep authorized text/plan available through the core service; show unavailable map/route/facts and offer manual reference or external handoff only when allowed. No fabricated pin, travel time or cost. External navigation handoff must identify third-party boundary, not claim in-app navigation, live route or successful arrival. Never silently send user GPS or itinerary/member context. A trip change can be saved even if optional checks fail, provided structural and access rules pass and the uncertainty remains explicit.

## 12. Business invariants and control register

These invariants are either inherited working constraints (INH) or newly formalized proposed controls (PROP). Applicable integrity failures are release blockers, not preference scores. Use acceptance IDs in section 13 to prove behavior. A control marked conditional is not a feature commitment; if implemented it must obey its contract.

| ID | Invariant | Basis | D05 trace |
|---|---|---|---|
| INV-01 | Browsing/preview does not create a Trip, grant access or publish private data without explicit intent. | INH/PROP | EC-01,02 |
| INV-02 | An accessible Trip has exactly one independent owner; source guide and other Trips never share mutable itinerary fields. | INH | EC-03-06,15,24 |
| INV-03 | Create uses one exact authorized copy-eligible version and a deny-by-default reusable field policy; new IDs, no inherited grants/private fields. | INH/PROP | EC-03-06 |
| INV-04 | Published content snapshot is stable; availability/rights are separately mutable; no silent latest-version substitution or automatic merge. | INH/PROP | EC-05,06 |
| INV-05 | Source restrictions block prohibited new use; derivative retention follows explicit rights; unrelated lawful personal edits are not silently erased. | INH/GATE | EC-06,13,24 |
| INV-06 | Every accessible day/item belongs to exactly one Trip hierarchy; sequence unique and deterministic; no orphan/cross-trip mutation. | PROP | EC-07,08,17 |
| INV-07 | Fixed commitments change only through explicit owner intent; date/zone/length edits preserve anchors or show unresolved mismatch/reject. | INH/PROP | EC-07,09,22 |
| INV-08 | Undated, unscheduled and ambiguous temporal inputs remain explicit; no invented instant, timezone, date, duration or zero default. | INH/PROP | EC-09-12 |
| INV-09 | Fact assertion, user intent and editorial suggestion are distinguishable; provenance, applicability, freshness, agreement and rights govern claims. | INH/PROP | EC-10-13,22 |
| INV-10 | Known conflict never marked clear; missing/unsupported evidence never proof of conflict or feasibility; checks tied to actual context/revision. | INH/PROP | EC-10-13,22 |
| INV-11 | Private-by-default access; server authorization on every protected read/list/mutation and child reference; viewer cannot write; no implicit public/bearer-link access. | INH/PROP | EC-14,15,19,23,24 |
| INV-12 | Effective grant matches intended authenticated identity, current lifecycle, state and expiry; revoke/close/delete block future authorized reads and writes. | INH/PROP | EC-14,15,19,23 |
| INV-13 | Grant and copy do not confer wider provider/creator/recipient rights than underlying policy or reveal private metadata. | INH/PROP | EC-04,06,14,19,24 |
| INV-14 | Supported mutations are atomic, authorized at commit, and based on expected current revision; stale writes never silently overwrite. | PROP | EC-03,08,16-18,22 |
| INV-15 | One logical operation commits at most once; retries distinguish committed, rejected, pending and unknown; intentional distinct copies permitted. | PROP | EC-03,15-18 |
| INV-16 | Canceled unsubmitted edit leaves confirmed state unchanged; post-submit cancellation does not falsely promise rollback. | PROP | EC-16,18 |
| INV-17 | Provider or network failure does not produce fabricated data, false save or false current state; editor degrades within supported contract. | INH/PROP | EC-13,16,20,21 |
| INV-18 | Sharing/closure/reuse never automatically publishes private trip; later reuse requires explicit sanitized and rights-reviewed operation. | INH/PROP | EC-19,23,24 |
| INV-19 | Protected data and operational records are minimized; cache, deletion, backup and retention effects documented and approved before release. | INH/GATE | EC-06,19,20,23 |
| INV-20 | Integrity tests and research evidence are separate; no untested capability, fabricated interviews, or unsupported live/AI claim presented as verified. | INH | EC-01-24 |

## 13. Acceptance scenarios and test crosswalk

### 13.1 Synthetic fixture and execution rules

All scenarios below are specifications, not executed tests. Use synthetic accounts and data only. Fixture F0: guide G with authorized published V1 and a three-day editorial plan, a draft V2, a deliberately ineligible reference, and a rights-restricted optional field. Trip owners U1/U2, intended viewer U3, unrelated actor U4, assigned curator C1. Test trips A/B from V1, item IDs assigned separately, at least one owner-private note and a deliberately non-copyable creator field in the controlled copy fixture (never visible in a public preview). Use synthetic dated activities, one explicitly traveler-fixed anchor, one unscheduled stop, and one known overlap, a known non-overlap, missing hours and stale/estimate/conflicting assertions. All dates/values invented for testing, not factual travel advice. Use controlled authoritative clock and revision tokens R1/R2; inject failures and compare state before/after. For timezone boundary fixtures, use deterministic timezone-rule data and no real itinerary. Test both allowed and denied operations, including direct service calls, not UI-only behavior. Document supported features and policy versions before execution.

`AS-nn` maps one-to-one to D05 `EC-nn`. Class copied from D05 (C critical, F functional, D conditional). A test may have multiple subcases; every applicable critical subcase must pass. Conditional absent feature is N/A with signed scope rationale, never a pass. The safe absence/denial behavior is still tested where applicable. For each scenario record initial state, actor, exact request, expected and actual state/result, authorization boundary, persisted revision/outcome, evidence artifact, pass/fail/blocked/N/A and defect ID. No real participant data, live credentials or map provider needed to prove the conceptual cases.

| AS / EC / class | Given / when (controlled action) | Expected observable result and negative assertion | Contract / links |
|---|---|---|---|
| AS-01 / EC-01 / F | Catalog has only an ineligible guide for supplied constraints; traveler browses then relaxes a filter or exits. | Explicit no-match; optional browse/revise/exit; no unrelated guide silently selected, no Trip created. | INV-01; PP-01,14,16; B01; T01 |
| AS-02 / EC-02 / F | Visitor previews eligible V1, reads and exits without create. | No Trip, grant, mandatory setup or successful-create event; legitimate public preview remains accessible. | INV-01,20; PP-14; T01,T08; B08 |
| AS-03 / EC-03 / C | U1 sends create K1; inject response loss before commit and after commit in separate runs; replay K1, including simultaneous duplicates; send K2 deliberately. | K1 commits at most one whole Trip with new IDs and private owner; retry returns authorized prior outcome or clear pending/failure; no partial rows or duplicates. K2 may create independent second Trip. Same K1 with changed payload rejects. | INV-02,03,14,15; PP-03,15; O-11; B02; T09 |
| AS-04 / EC-04 / C | V1 test fixture includes allowed title/order/place reference, private creator identity/contact/spend/booking and unclassified field. U1 previews/copies. | Preview and copy expose only authorized reusable content; private/unclassified fields absent; new owner U1; no inherited grant, original primary keys or creator access. Check serialized response and persisted copy. | INV-02,03,13; PP-04,11,15; O-04,11; B02,B06; T09 |
| AS-05 / EC-05 / C | U1 previews V1; C1 publishes V2 before create; separately create A/B from V1 while eligible, edit A, publish V2. | Copy exact V1 only if still eligible; otherwise explicit re-preview/confirmation, never V2 silently. A edit, B and V1 contents unchanged by V2; source lineage retained if allowed. | INV-03,04; PP-04,15; B06; T09 |
| AS-06 / EC-06 / C/D | Restrict/withdraw G/V1 after preview and after existing copies. Test policy A allows retained derivative values, policy B requires removal of selected fields. | Unauthorized new preview/copy denied at commit. Existing A/B preserve lawful user-authored changes; affected data retained or removed/restricted per approved policy, with unavailable status as necessary. No automatic full deletion or unlawful continued display. If policy unknown, block affected use; D08 remains gate. | INV-04,05,13,19; PP-15,16; H12; T09 |
| AS-07 / EC-07 / C/F | A dated trip has fixed event and flexible activity. U1 changes start date or shortens days. Cancel once, then explicitly resolve or retain mismatch under supported behavior. | Preview affected anchors/items; cancel leaves R1 unchanged. Committed edit retains original fixed occurrence unless explicitly changed; dependent dates/status rechecked, no orphan, no false clear. | INV-06,07,08,10; PP-05,06,13; O-05,06; B03; T03 |
| AS-08 / EC-08 / C | U1 reorders items, removes nonempty day and attempts cross-trip child ID injection. | Deterministic sequence and stable moved IDs; confirm remove/move effect, atomic rejection for invalid ID; unrelated days and B unchanged, no orphan. | INV-06,11,14; PP-05,06,15; B03,B06 |
| AS-09 / EC-09 / C | Create undated draft; set dated local schedule, supply ambiguous/nonexistent wall time and cross-zone event; use unsupported multi-zone mode if absent. | No fabricated date/instant; reject/clarify ambiguity, preserve fixed event; represent explicit zone and offset where supported, otherwise report limitation and no incorrect conversion. | INV-07,08; PP-05,07,09; O-01,06,08 |
| AS-10 / EC-10 / C | Synthetic precisely timed items overlap; supported known closure and adjacent non-overlap available. Run applicable checks. | Specific CONFLICT for each known contradiction, separate scoped NO_KNOWN_CONFLICT for supported adjacent pair, affected IDs/evidence/time; user can edit or leave unresolved but not mark resolved by acknowledgment. | INV-09,10; CH-02,03; PP-07; H02,H04; B04 |
| AS-11 / EC-11 / C | Remove hours, duration or travel bound; preserve another known non-overlap. | Missing data yields INSUFFICIENT_EVIDENCE and no value zero/default. Known non-overlap remains scoped; no global ready/closed/safe inference. | INV-08-10; PP-07,08; O-07,08; T04 |
| AS-12 / EC-12 / C | Two sources disagree, one estimate; change target date to outside known applicability; try recheck with new permitted assertion. | Preserve separate source context, stale/disagreement/estimate qualifiers, explicit recheck; no automatic upgrade to verified. Old check superseded; new result only supported scope; no silent user edit. | INV-09,10; PP-04,08,09; B04; T04 |
| AS-13 / EC-13 / C/D | Inject provider timeout, rate limit, no route and rights restriction; attempt normal independent edit. | Authorized editor continues where core service available; unavailable status, permitted text/manual fallback, no prohibited cache, invented map or transit value; unknown checks stay unknown. | INV-05,09,10,17; PP-08,09,12; D08; B04,B07 |
| AS-14 / EC-14 / C | U3 with VIEW attempts write; U4 guesses Trip/child ID; forwarded invite opened by U4; check lists/counts/errors. | Deny all unauthorized reads/mutations including metadata/indirect object leakage; U3 sees only projection; no link-derived access. No state change. | INV-11-13; PP-11,15; O-11; B05; T09 |
| AS-15 / EC-15 / C/F | Invite expires at controlled instant; wrong identity attempts accept; owner revokes mistaken invite then issues new intended grant. | At expiry or wrong principal, deny; no reactivation/elevation; correct recipient can accept eligible new grant once; owner sees scoped state; delivery is not acceptance. If invites deferred, test safe unsupported/identity-bound direct-grant path. | INV-11,12,15; PP-10,11; B05; T05,T09 |
| AS-16 / EC-16 / C | Inject connection loss before send, during mutation and after commit for edit of A. Reconnect and reconcile same operation. | Last confirmed revision preserved; unsubmitted vs pending/unknown visibly distinct; authoritative outcome shown; at most one commit, no false saved or lost unrelated state. | INV-14-17; PP-12,13,15; B07; T06,T09 |
| AS-17 / EC-17 / C | U1 opens A at R1 in two clients, commits change from first, sends second based on R1 (same or different day). | Second receives conflict, not overwrite; R2 remains; reload/reapply explicit intent with new expected revision and operation identity may commit R3. | INV-06,14,15; PP-06,13,15; B03,B06; T09 |
| AS-18 / EC-18 / C/F | Owner cancels pre-submit edit; separately attempts cancel after transmission with lost response. | Pre-submit cancel leaves state unchanged. Post-submit cancellation reconciles; if committed, explicit new authorized inverse action only where supported. No fake undo or invisible mutation. | INV-14-16; PP-06,15; O-06,11 |
| AS-19 / EC-19 / C | U3 accesses A legitimately; U1 revokes grant, then U3 retries old URL, read and mutation, including cached/in-flight variants. | New protected requests after effective revocation denied; no data leak. In-flight boundary documented/tested; delivered snapshots not magically erased, any app-controlled cache follows approved policy. Replay cannot restore access. | INV-11-13,18,19; PP-11,15; O-11; T09 |
| AS-20 / EC-20 / D | Disconnect traveler who needs next item; exercise default online-only slice and optional offline-read variant only if approved. | Online-only: unavailable/current unknown; visible previously delivered snapshot explicitly old. Offline approved: permitted last-confirmed revision/time and limitations, no new unauthorized retrieval or live-navigation guarantee. | INV-17,19; PP-12; B07; T06 |
| AS-21 / EC-21 / F/D | Map handoff invalid or place identity uncertain; traveler needs human-readable reference without GPS. | Show authorized place text or explicit missing state, allowed external choice or alternate plan; no fabricated pin/route or forced precise location. | INV-09,17; PP-09,12; O-09,12; D08 |
| AS-22 / EC-22 / F/C | Owner learns one stop unavailable, changes it and one shared commitment; another fixed anchor unrelated. | Only selected changes commit; affected facts/checks invalidated; unrelated anchor and B preserved; U3 sees current authorized saved projection on retrieval; no autonomous booking or false notification delivery. | INV-07,09,10,14; PP-06,10,13; T03,T05,T06; B03,B05,B07 |
| AS-23 / EC-23 / C | OPEN A with active/pending grant; owner cancels close once, then closes/cancels, optionally archives and deletes. Try old viewer access and stale edit after closure. | Cancel no change; close disables grants atomically; archived state distinct from deletion; deletion pending blocks access; no restore/regrant without explicit supported operation. Confirm effects and approved retention status, not unsupported purge claim. | INV-11,12,18,19; PP-11,15; T09 |
| AS-24 / EC-24 / C/D | Owner tries public guide publication from private trip and optional private reuse path. Fixture contains private third-party details and restricted source field. | Initial scope denies public publishing; no side effect. If later reuse approved, new independently owned object with explicit sanitized allowlist and verified rights, no private third-party details, inherited grants or automatic publication. | INV-02,05,13,18; PP-04,15,16; H12; T07,T09 |

### 13.2 Additional contract-level subcases

These subcases strengthen the EC checks without inventing new D05 incidents. A later engineering suite should implement them with controlled clock, concurrent execution and fault injection. All remain NOT_RUN.

| ID | Focus | Expected assertion | Parent |
|---|---|---|---|
| AX-01 | Idempotency key reuse after target deletion or loss of authority | No resurrection, no duplicate create, no private response; safe status or denial | AS-03,19,23 |
| AX-02 | Old retry beyond supported dedupe horizon | No silent fresh mutation; defined reconciliation or new explicit intent | AS-03,16 |
| AX-03 | Source restriction races with create | Copy commits only under serialized eligible version policy; no unauthorized new derivative | AS-05,06 |
| AX-04 | Owner close races with stale edit | Before-close valid commit or after-close denial; no reopened state or orphan grants | AS-17,23 |
| AX-05 | Viewer grant expires at boundary while list/detail requested | Exact clock predicate, no stale positive access via metadata | AS-14,15,19 |
| AX-06 | Private note included in projected item response | Default owner-only unless explicitly shared; no accidental private fields in nested objects | AS-04,14 |
| AX-07 | Adjacent half-open intervals and actual zero point marker | No overlap for equal endpoints; missing duration not zero; point-event check only defined policy | AS-10,11 |
| AX-08 | Date-sensitive fact expires without Trip revision change | Previous check superseded on next relevant read/check; no current verified claim | AS-12 |
| AX-09 | Provider assertion correction while owner edits title | Evidence refresh cannot overwrite title/anchor or falsely advance Trip edit revision | AS-12,17,22 |
| AX-10 | Restore from backup after deletion | Reapply approved tombstone/revocation policy before serving; no reappearance of deleted content | AS-23 |
| AX-11 | Account switch or logout on same client | No cross-account cached trip, private note or token access through app-controlled state | AS-19,20 |
| AX-12 | Catalog listing after source restriction | Removed/unavailable content, no leaked metadata beyond allowed public policy | AS-06,14 |

### 13.3 Acceptance result template (empty)

| Test ID | Fixture/version | Supported scope | Preconditions | Expected | Actual | Evidence ref | Result | Defect / rationale |
|---|---|---|---|---|---|---|---|---|
| AS/AX | TBD | TBD | TBD | See contract | Not run | None | NOT_RUN | None |

Critical integrity release rule inherited from D02/D04 O-11/T09: every applicable critical case and subcase must pass before pilot; a denominator of zero or unsupported capability cannot be called 100%. Report raw passes, failures, blocked, not run and N/A separately, with scope rationale. User task success, matched planning effort and information comprehension are D10 outcomes; this test suite cannot establish product-market fit or a comparative win.

## 14. Traceability to research and next phases

### 14.1 Opportunity-to-contract mapping

| D05 opportunity | D04 mechanisms/outcomes/tests | D06 contract coverage | Boundary |
|---|---|---|---|
| OP-01 Relevant discovery | LG-01,10; O-01,02,16; T01,T07 | Guide eligibility, no-match, no forced create; AS-01,02 | Relevance unvalidated; D03/D04 evidence and content supply |
| OP-02 Preview/reuse | LG-02,03,08; O-03,04,11; T02,T09 | Exact version, allowlist, independent copy, retry; AS-03-06 | No automatic merge; rights gate |
| OP-03 Personal adaptation | LG-04,08; O-05,06,13; T03,T09 | Day/item identity/order, anchor/date semantics, revision; AS-07-09,17,18 | Manual first, no solver |
| OP-04 Evidence-aware planning | LG-02,05,08; O-07-09,15; T04,T07 | Fact/status/check model; AS-10-13 | Source coverage/rights D08; no blanket feasibility |
| OP-05 Controlled sharing | LG-06; O-10,11,15; T05,T09 | Principal-bound grants, viewer projection, revoke; AS-14,15,19 | No live editor/public links |
| OP-06 Retrieval/handoff | LG-07; O-09,12; T06 | Current authorized read, explicit unavailable/stale fallback; AS-13,16,20,21 | Offline/map conditional |
| OP-07 Change recovery | LG-04-08; O-06,10,11,13; T03-06,T09 | Selective mutation, conflict and retry, affected fact invalidation; AS-07,12,16-18,22 | No autonomous monitoring/rebooking |
| OP-08 Low-friction adoption | LG-09; O-14,15; T08 | Preview-only, optional setup, manual control; AS-01,02,07 | Benchmark B08; don't count non-use as failure |
| OP-09 Ownership/lifecycle | LG-03,06,08; O-06,11; T09 | Independent owner, lifecycle/grant closure, retention; AS-03-06,19,23,24 | D08/D11 policies; archive UI conditional |
| OP-10 Guide supply | LG-10; O-16; T07,H12 | Curator rights, immutable publication, restricted source policy; AS-04-06,24 | Separate supply research and cost; no creator marketplace |

D03 H01-H12 remain hypotheses. The model enables tests of H01/H02/H04/H09 (assembly, adaptation, trust, guide value), H03/H06 (coordination and viewer need), H08/H10 (local practical context and retrieval), H12 (supply), and comparison H05/H07/H11 (experience and incumbent fit). No segment receives a permission privilege because of its persona; access is per principal and object. Use D03/D04 evidence and prioritization rubrics, not a new D06 score. D05 JS-01 maps AS-01-09; JS-02 AS-10-13; JS-03 AS-03-06,14-15,17,19; JS-04 AS-13,16,20-21; JS-05 AS-07,10-12,16-18,22; JS-06 AS-19,23-24. These crosswalks permit traceable future fixtures, not observed traveler behavior.

### 14.2 Downstream work packages and explicit blockers

| Destination | Required D06 handoff | Decision/evidence needed |
|---|---|---|
| D07 Feature Architecture | Aggregates, role boundaries, LG/OP mapping, state/operation contracts and AS suite | Split into bounded vertical slice and dependency graph; specify support for each conditional feature, avoid new service per entity |
| D08 Data Sources, Licensing & API Feasibility | Source/fact fields, rights matrix, exact version eligibility, contextual freshness, withdrawal and provider fallback | Verify provider terms, lawful copy/retention/attribution, cost and coverage; select permitted data depth, source-specific refresh; hold unsupported claims |
| D09 Business Model | Curator review and maintenance responsibilities, data rights, optional sharing/operational burden | Cost and willingness evidence; no price or creator economics inferred from model |
| D10 MVP Scope & Success Criteria | Candidate minimal contract, AS/AX cases, O-04/06/07/08/11/12/13 linkages | Lock supported features, comparator, user outcomes, critical suite and scope-specific N/A cases; approve or revise thresholds |
| D11 Risk Assessment | Authorization threat boundaries, races, cache/deletion/retry, provenance and source restrictions | Assign accountable owners, privacy/legal review, access tests, failure injection, security controls and residual risk |
| D12 Phase 0 Review | Proposed decisions, unresolved gates, primary research gaps and exact source revisions | Approve/amend/reject baseline; document actual evidence separately; no implementation claim |
| Later product/engineering definition | Adopted conceptual model | Physical schema, API/error contracts, permission enforcement, transaction strategy, provider/client choices, migration, tests and deployment plan; no premature stack freeze |

## 15. Decision register, risks and exit record

### 15.1 Proposed decisions

| ID | Proposed choice | Rationale / review gate |
|---|---|---|
| D06-DEC01 | Immutable published GuideVersion; separate mutable availability | Prevent silent content mutation and support copy provenance; D08 rights |
| D06-DEC02 | Independent Trip aggregate with allowlisted content copy | Preserve owner control and copy isolation; D10 test |
| D06-DEC03 | One owner, identity-bound VIEW only; explicit revoke; no co-editor/public links | Bounded reliable sharing; validate H03/H06 and security |
| D06-DEC04 | OPEN/CLOSED/ARCHIVED/DELETION_PENDING/DELETED lifecycle distinct from timing; close disables grants | Avoid conflating retention and access; archive/reopen UI conditional; D10/D11 approve |
| D06-DEC05 | Undated/detailed timing separated; named zone, explicit fixed anchors; single-zone initial slice candidate | Avoid unintended time shifts; cross-zone support conditional |
| D06-DEC06 | Orthogonal fact dimensions and contextual display status | Honest uncertainty and source rights; D08 must define per-source policy |
| D06-DEC07 | Scoped deterministic check results; no global ready/feasible claim | Data gaps cannot count as success; defer provider-heavy checks |
| D06-DEC08 | Trip-wide expected revision and logical operation dedupe | Conservative concurrency and response-loss handling; D07/engineering feasibility |
| D06-DEC09 | Online-only core candidate, no persistent offline trip cache/sync by default | Reduce privacy/complexity risk; H10/T06 and D08/D10 may alter |
| D06-DEC10 | Explicit retention/withdrawal policy required, no invented deadlines | Privacy and rights gate; D08/D11 accountable review |
| D06-DEC11 | Curated original/rights-cleared supply; no public trip publishing | Preserve privacy, avoid unvalidated marketplace; D08/D09 |
| D06-DEC12 | Keep stack, API implementation, storage engine and MVP release scope open | Phase discipline; D07-D12 and later engineering foundation |

All decisions are PROPOSED unless the underlying invariant is explicitly inherited. No claim of user approval, legal review or engineering proof. D06-DEC04/05/08/09 introduce conservative defaults not fixed by D01-D05. If research shows they impede the core job, revise through documented review rather than silently changing behavior.

### 15.2 Open risks and release blockers

| Risk | Impact | Required response |
|---|---|---|
| Rights policy absent or derivative restriction unclear | Unlawful content copy/retention; inability to preserve promised fields | Block affected source; D08 field-level policy and AS-06 evidence |
| Access model/identity proof incomplete | Unauthorized disclosure or forwarding | Block sharing/pilot; D11 threat review and AS-14/15/19/23 |
| Ambiguous time/anchor semantics unsupported | Missed commitments or misleading conflict results | Restrict scope explicitly, test AS-07/09; no automatic conversion |
| Poor evidence/freshness coverage | False confidence | Limit check coverage, unknown state, D08 provenance and AS-10-13 |
| Operation dedupe/revision policy incomplete | Duplicate trips, lost edits, false saved result | Block affected writes until AS-03/16-18 and AX-01/02 pass |
| Retention/deletion/cache policy missing | Privacy harm, unauthorized restore or residual data | No production personal data release until D08/D11 review |
| Conservative share/offline behavior insufficient | User rejects workflow | Validate H03/H10/T05/T06; compare alternative, adjust scope only with evidence |
| Competitive parity or content cost | No switch-worthy product | D03/D04/B01-B08 and D09/D10 evidence; reconsider wedge if needed |

### 15.3 Exit record

Delivered: conceptual domain and relationship model; lifecycle and permissions; copy/version and rights contract; date/time and anchor semantics; provenance/status and check rules; persistence/concurrency/retry; privacy/retention/fallback; 20 business invariants; 24 one-to-one EC acceptance specifications and 12 additional subcases; downstream traceability and decision register.

Not delivered: user interviews, validated persona or market gap, actual provider/licensing audit, approved retention/security policy, physical database/API, code, migration, deployment, executable tests, measured pass rates, final MVP or technology stack. All acceptance cases are NOT_RUN. D06 artifact drafting complete subject to review; formal Phase 0 approval and implementation remain pending. The one-major-implementation-track governance in Foundation is not changed. D07 may use this document as provisional input, not a frozen engineering spec.

## 16. Source register and reproducibility

Internal source files opened directly from the current working project. D06 is a design synthesis, not new external market research. Section citations above identify the basis of inherited requirements. No external vendor facts or new primary observations were introduced. Hashes below record exact input versions, not a claim that their content is validated.

| Source artifact | SHA-256 |
|---|---|
| D01 `TRIP-D01_Product_Charter_v0.1.md` | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| D02 `TRIP-D02_Market_Competitor_Research_v0.1.md` | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| D03 `TRIP-D03_Target_Users_and_Personas_v0.1.md` | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| D04 `TRIP-D04_User_Problems_and_JTBD_v0.1.md` | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| D05 `TRIP-D05_Travel_Journey_Mapping_v0.1.md` | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| Foundation `phucs-ecosystem-foundation-v0.1.md` | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |

Recommended path: `docs/00-discovery/TRIP-D06_Living_Guide_Product_Model_v0.1.md`. Record later amendments as versioned decisions and rerun crosswalk/acceptance checks against adopted contracts.
