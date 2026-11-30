# TripMate | Data & Domain Contracts

**ID:** TRIP-P1-03 · **Version:** v0.1 · **Prepared:** 2026-11-30  
**Phase:** 1 — Product Definition · **Status:** Proposed contracts; not implemented, not tested  
**Governing product brief:** [P1-02 v0.2](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md) · **Owner decisions:** [P1-01](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md)

## Executive summary

TripMate should use one shared domain model across Today, Explore, Trips and Community. A place is a reusable reference; a guide is versioned content; a trip is a private editable itinerary; a post is a separate social publication. Saving a post is not adding a place to a trip, sharing a trip with a viewer is not publishing a post, and publishing a post is not exposing the underlying trip. These distinctions are the minimum structural foundation for actionable travel content.

Use an explicit device-scoped, validated offline trip snapshot rather than assuming Firestore's cache contains everything a traveler needs. The first portable release supports reading prepared data with the laptop and network off, not authoritative offline mutations. If cloud sync is admitted, Firestore Standard on Spark is a candidate single online authority, with server-confirmed revision checks, operation identity and default-deny rules. Local fixture mode is a separate authority and does not automatically merge into the cloud. Both mobile and web use the same business contracts. Flutter mobile is established; web framework, storage packages and final implementation remain open.

Keep structured cloud documents small and separate from image binaries. Start with original or eligible bundled images on both surfaces and a text-first fallback. Supabase Storage Free with Firebase third-party identity is a plausible later private image experiment, but it is a second authorization boundary, not a drop-in Firestore extension. Firebase Cloud Storage requires Blaze; do not enable it. No payment details, paid-capable subscription, public hosting, new hardware or mandatory commercial API is authorized. A small repeatable local data import plus synthetic social fixtures is sufficient for the first end-to-end demonstration. No dataset, Firebase account, storage account, ruleset, actual device or cloud feature has been tested in this document.

## 1. Effective decisions and scope

This is a focused implementation-facing specification, not a new discovery program. The product is a private social travel companion. Owner-established directions are recorded in P1-01 OD-01–07 and P1-02 v0.2 §1. Detailed domain, physical shape, caps, test and provider choices in this document are proposals. An approved social direction does not authorize uploading private trip records or setting up external accounts.

| Authority / section | Effective reading for P1-03 |
| --- | --- |
| P1-01 §1–3; ADD01 §1–2 | TripMate first, Flutter mobile + web, portable, private, zero incremental cash; desk insight instead of empirical recruitment; no cracked/leaked dependency. |
| P1-02 v0.1 §5,7–8 | Preserve F-01–08, owner preparation, UAT-01–16, confirmed/pending/uncertain states and online-only authoritative mutation. Three-tab and Dayline design are superseded. |
| P1-02 v0.2 §1,3–6,8–9 | Four destinations; SOC-01–07 Must candidates, SOC-08–10 Should; separate social and private data; SF-01–08, SUAT-01–12. |
| D06 §3–12 | Preserve GuideVersion, Trip and Fact semantics, exact version copy, anchors, isolation, ownership, scoped checks, atomic revision and retry, lifecycle and rights. |
| D07 §2–4,7–8; D10 Appendix A/B | Keep module boundaries logical; FE-29 promoted by portable PRD, FE-30 generic private reuse deferred; FE-31 static export deferred. SOC-06 is a separate narrowly sanitized attachment. |
| D08 §1.3,3,5,9–10; D09 §3,5–7 | Admit rights per field/operation/context; local bounded data; external services disabled unless verified free, lawful and approved. |
| D11 §4–7,9; D12 §3–8 | Retention, recovery, security, device fit and cloud entitlement remain evidence gates. No restore can revive revoked grants/deleted posts. |
| Foundation G5, TRIP-001/002 | G5 still needs guide → independent trip → editable itinerary → access-controlled sharing proof. Social publish is not a substitute. Owner priority change addresses only priority branch. |

**First scope:** one city, 20–50 eligible places, 1–2 guides, three fictional profiles, 8–12 seeded posts, a small number of trips. These are targets from the revised PRD, not acquired records. Blank trip, guide copy, saved places, timeline, Today, explicit prepare, bounded feed, profile, composer, sanitized trip attachment and grant/revoke. Optional reaction/follow/comment contracts are modeled now but not release obligations. No messages, stories, reels, public registration, follower recommendation, real-time collaboration, offline social mutations, full-text search service, booking, expense settlement or AI service. Do not invent public traction. UI layout and visual system remain OPEN.

## 2. Authority and operating model

```mermaid
flowchart LR
    I[Bounded local ingestion] --> C[Eligible versioned catalog]
    C --> A[One authoritative store per mode]
    W[Web] --> A
    M[Flutter Mobile] --> A
    A --> O[Owner prepared snapshot on phone]
    A --> V[Authorized live viewer]
    A --> S[Sanitized social publication]
    S --> W
    S --> M
    B[Local eligible media] --> W
    B --> M
```

| Mode | Canonical truth | Device copies | What may write |
| --- | --- | --- | --- |
| LOCAL_FIXTURE (default development) | One local transaction-capable repository or one demo Emulator authority | Local preview/snapshot, no live cloud identity | Explicit local fixture commands; separate fixture environment ID. |
| PRIVATE_SYNC (candidate, disabled initially) | One Cloud Firestore Standard database and approved catalog release | Memory read cache, bounded durable owner snapshot; no second writable canonical DB | Online validated commands with committed outcome, not SDK optimistic writes. |
| OWNER_PREPARED (disconnected read path) | Last validated owner snapshot of one confirmed revision; NOT a new authority | Device-local protected package | Read/copy eligible text, remove local package; no committed edits, post, grant or revoke. |
| OFFLINE_UNPREPARED | No eligible local package | None | No fabricated data or sync success. |

Mode is explicit in config and user state. Local emulator identity never equals real cloud identity simply because email or display name matches. Every storage key includes environment, principal and entity ID. Never auto-import fixture data or production personal data between modes. A mode migration, if needed, is a separately authorized bounded import of eligible fields with new operation/target IDs and current review. No cloud is required to build the product locally. A private cloud database does not mean public website hosting; internet-dependent cloud changes are not local/offline transactions. The authoritative store is singular per mode even if media objects live elsewhere, because media is not the trip or post authority.

The default practical topology is a modular app/data repository with a local catalog importer. Do not provision separate services for the four tabs. The Firestore candidate in §7 reduces backend effort only if its security/consistency tests prove sufficient. If a required command cannot be enforced, retain local authority for that feature or reject the cloud candidate. Do not weaken a rule to make direct-client code work. P1-04 chooses actual storage libraries and supported devices; no new infrastructure in P1-03.

## 3. Domain model

### 3.1 Conceptual ERD

```mermaid
erDiagram
    PRINCIPAL ||--o| PROFILE : presents
    PRINCIPAL ||--o{ TRIP : owns
    PRINCIPAL ||--o{ POST : authors
    PRINCIPAL ||--o{ BOOKMARK : saves
    PRINCIPAL ||--o{ REACTION : reacts
    PRINCIPAL ||--o{ FOLLOW : initiates
    PRINCIPAL ||--o{ FOLLOW : receives
    PRINCIPAL ||--o{ COMMENT : writes
    PRINCIPAL ||--o{ SHARE_GRANT : receives
    PRINCIPAL ||--o{ OPERATION : submits
    GUIDE ||--o{ GUIDE_VERSION : versions
    GUIDE_VERSION ||--|{ GUIDE_DAY : contains
    GUIDE_DAY ||--o{ GUIDE_ITEM : contains
    PLACE o|--o{ GUIDE_ITEM : references
    GUIDE_VERSION o|--o{ TRIP : eligible_origin
    TRIP ||--|{ TRIP_DAY : contains
    TRIP_DAY ||--o{ ITINERARY_ITEM : contains
    PLACE o|--o{ ITINERARY_ITEM : references
    TRIP ||--o{ SHARE_GRANT : controls
    TRIP ||--o{ PREPARED_SNAPSHOT : has_local_copy
    SOURCE_RECORD ||--o{ FACT : supports
    PLACE o|--o{ FACT : subject
    ITINERARY_ITEM ||--o{ FACT_BINDING : contextualizes
    FACT o|--o{ FACT_BINDING : resolves
    POST ||--o{ POST_VERSION : versions
    POST_VERSION ||--o{ ATTACHMENT : contains
    PLACE o|--o{ ATTACHMENT : place_target
    GUIDE_VERSION o|--o{ ATTACHMENT : guide_target
    ITINERARY_TEMPLATE o|--o{ ATTACHMENT : template_target
    ITINERARY_TEMPLATE o|--o{ TRIP : eligible_origin
    POST ||--o{ REACTION : receives
    POST ||--o{ COMMENT : contains
    POST_VERSION ||--o{ MEDIA_REF : references
    TRIP ||--o{ CHECK_RESULT : evaluated
```

Cardinalities are logical, not document paths. An attachment has exactly one tagged target (`PLACE`, `GUIDE_VERSION`, `ITINERARY_TEMPLATE`); not three simultaneously. A Trip origin is at most one typed origin (blank, guide version, template), optionally removed/redacted for rights. A Bookmark similarly has exactly one typed target (Post, Place, Guide). A GuideItem may have its own fact binding, analogous to the Trip binding; omitted from the drawing for legibility, not removed from D06. An ItineraryTemplate contains its own ordered relative days and items; it is not a pointer into a private Trip. A snapshot is device-local, never a cloud collection. Profiles belong to Principals; an authentication provider UID is not a public social profile. Follow source and target are separate roles of Principal. Viewer access is not a Follow relationship.

### 3.2 Identity, types and universal fields

Use opaque stable IDs (random IDs or deterministic IDs for relationship uniqueness), never name/date/email/coordinate as an authorization token. ID collision must fail, not replace another object's record. ID namespaces and schema version are explicit; source provider IDs include provider namespace and release where applicable. UTC timestamps for commit/audit, IANA named zone and local dates/wall times for travel. Use integer ordinal for bounded order and integer revision for a candidate aggregate; no wall-clock revision. Money if displayed as editorial estimates uses native currency and amount in minor units or explicit decimal, context and source, not a personal expense ledger. Optional absent fields have documented unknown/null semantics; null is never zero or current. All mutable records have `schemaVersion`, ID, applicable owner/author, `createdAt`, `updatedAt`, and independent version/revision where needed. Server-confirmed time for sync writes; local fixture uses its authority clock. Time of observation != time of import != time of publication. No password, service-account key, access token, full private payload or booking number in identifiers/logs.

### 3.3 Logical entity dictionary

These are minimum logical fields; optional fields are marked `?`. A repeated child can be embedded in a bounded aggregate if that preserves the contract. The first release does not require a separate physical collection for every row.

| Entity | Fields beyond common identity/version | Ownership and invariant |
| --- | --- | --- |
| Principal / Membership | authUid or localPrincipalId; environment; enabled; role member/curator/operator; profileId? | Trusted operator provisions membership; client cannot grant itself role or enablement. Separate private auth record; no public signup implied. |
| Profile | profileId; principalRef (not exposed where avoidable); handle/displayName; bio?; avatarMediaId?; visibility SANDBOX; state | Owner edits safe fields only; no email, phone, actual itinerary list, home address or exact location. Handle uniqueness not necessary for first release; identity is ID. |
| Guide | guideId; publisher; currentVersionId?; availability; destinationId; scope | Curator, not traveler; mutable pointer, visibility separate from content version. |
| GuideVersion | guideVersionId; guideId; version; title; summary; locale; zoneHint?; days/items; sourceRefs; rightsPolicyVersion; contentDigest; publishedAt | Immutable published snapshot; no in-place overwrite. Withdrawal status/policy is separate; old exact version copy only if still eligible. |
| GuideDay / GuideItem | day/itemId; ordinal; relative day; title; kind; optional placeId; suggested local time/duration?; optionality; factRefs? | Relative editorial plan, no personal fixed anchor, no real booking. |
| Place | placeId; displayName; destination/area; category; addressText?; lat/lon?; precision?; aliases?; identityStatus; eligible source refs | Durable internal identity. Latitude and longitude paired if present; ranges validated; do not infer user location. Name collision is not identity equivalence. |
| SourceRecord / RightsPolicy | sourceId; provider/dataset; version; retrievedAt; origin/attribution; policyVersion; allowed fields/operations/audience/retention; status | Minimal per-release evidence; separate unknown from denied. Policy is operator controlled; do not persist forbidden source payload. |
| Fact / FactBinding | factId; subject/type; typed value?; units; context; sourceId; observation/validity?; evidence kind; rights; binding references | Traceable assertion, never editable by social author as verified fact; binding is item/context specific. |
| Trip | tripId; owner; title; lifecycle; timingMode; zoneId?; startDate?; revision; originKind/ref?; rights context | Independent private aggregate; open/closed/deletion state. Origin is lineage, not a live link. Owner-only notes and precise future timing excluded from social projection. |
| TripDay | dayId; tripId; ordinal; date?; zone?; label? | At least one day; ordered; unassigned activities may use explicit unscheduled bucket (see below). |
| ItineraryItem | itemId; tripId/dayId or unscheduled marker; ordinal; type; title; placeRef?; permitted location text; timeBasis; start/end/duration?; optionality; anchor?; lineage?; factBindingRefs? | Separate personal instance. Move preserves item identity. Do not represent a suggestion as actual commitment. |
| OwnerPrivateNote | tripId; itemId?; noteText | Owner-only; never in shared plan, social payload or a viewer snapshot. |
| ShareGrant | tripId; recipientPrincipalId; role VIEW; state; expiresAt?; grantedAt; revokedAt?; accessRevision | One effective grant per trip/recipient; no inherited grant or editable viewer. |
| Post | postId; authorProfileId; authorPrincipal; audience SANDBOX; state; revision; currentPostVersionId?; publishedAt? | Separate from Trip; drafts private, published eligible content accessible only to enabled sandbox members. |
| PostVersion | postVersionId; postId; immutable body; attachment refs; media refs; attribution; locale; createdAt | Publish new immutable revision, never expose previous revisions by guessed ID. May use bounded current-version envelope if equivalently immutable history is preserved where needed. |
| Attachment | attachmentId; postVersionId; kind; targetId; targetVersion?; titlePreview?; ordinal | Exact version for reusable content; target eligibility rechecked; no private trip reference in public-facing record. |
| ItineraryTemplate | templateId; immutable version; author; relative days; eligible items; attribution; rights policy/ref; contentDigest | Separate sanitized reusable snapshot, not Guide authoring CMS. No original private trip ID, personal dates, anchors, companion records or private notes in exposed content. |
| Bookmark | ownerPrincipalId; targetKind POST/PLACE/GUIDE; targetId; pinnedVersion?; savedAt | One active relation per owner/kind/target; private; no write to target or itinerary. Guide save may pin previewed version; explicit re-preview on later copy. |
| Reaction (optional) | postId; actorPrincipalId; kind LIKE; createdAt | Unique actor/post edge. Deterministic set/unset, not repeated counter increments. No trip access. |
| Follow (optional) | followerId; followeeProfileId; createdAt | Unique ordered relationship, no self-follow; first version may be private to follower, no follower-list exposure required. |
| Comment (optional) | commentId; postId; author; plainText; state; revision; createdAt | Flat bounded comments; no nested thread; author can remove own, operator can suppress under explicit policy. Parent unavailable denies reads/writes. |
| MediaRef | mediaId; owner/curator; locatorKind BUNDLED/LOCAL/PRIVATE_OBJECT; opaque assetKey; mime; size; width/height; sha256; attribution/rights; state | Metadata only. Never put private URLs, raw image bytes or EXIF location into a post document. Only eligible ready objects may attach; broken image does not block action. |
| OperationRecord | actor; operationId; commandKind; targetRef; requestDigest; expectedRevision; outcome; committedRevision?; safe result ref?; recordedAt | Durable dedupe metadata, no sensitive request body. Existing operation is not a permission grant. |
| CheckResult | tripId; planRevision; checkKind; contextDigest; input/evidence refs; evaluatedAt; validity; result; affected itemIds | Derived review; not canonical schedule or current fact guarantee. |
| PreparedSnapshot | environment/principal/device/trip/revision; manifest; eligible payload; rightsVersion; preparedAt; checksum; state | Owner-device scope. Not uploaded as another authoritative trip. See §8. |
| SuppressionRecord | entity/source ID; reason code; effectiveAt; policyVersion; minimal operation marker | Authority-controlled deletion/restriction record; no resurrection from old backup or retry. Do not expose suppressed private content. |

No dedicated Today entity, Explore feed database, full user graph, analytics warehouse or duplicate trip per platform. Today is a query/projection of owned trips and their valid snapshot; Explore is a bounded catalog plus eligible social content by topic/place; Community is a chronological query over eligible posts; Trips is owner data plus live viewer projection. Maintain one Saved library. Local display-only derivatives can be rebuilt.

### 3.4 Time and order rules inherited from D06

Use consecutive single-zone dated days initially, explicit undated days otherwise. Keep trip timezone distinct from device timezone; Today selects calendar day in trip zone and never infers actual physical position. Date-only itinerary is not a midnight instant. `UNSCHEDULED` is ordered with no known time; `FLEXIBLE_LOCAL` is an editable wall-clock plan; `FIXED_LOCAL` preserves explicit occurrence date/time/zone; `FIXED_INSTANT` preserves absolute instant. Require disambiguation for ambiguous/nonexistent local times, explicit cross-midnight end/date, unknown duration distinct from zero. Use half-open known intervals for overlap. On redating, require owner resolution for anchors (reject by default if unresolved). A guide or template's suggested time is flexible, never a personal fixed commitment. Local event time can be preserved after day mismatch with explicit review only if that behavior is admitted; do not silently shift or orphan it.

Proposed simplification for P1-03: the unscheduled section is a named special bucket scoped to Trip, not a fictitious dated day; it has stable order and is not included in day count. This refines D06's one-parent day hierarchy by treating the bucket as a distinct logical TripDay kind, `UNSCHEDULED_BUCKET`; it has no date, no fixed commitment assignment without explicit resolution, and at most one exists. At least one ordinary day remains. Use contiguous ordinals per ordinary day and per bucket. Each activity has exactly one bucket. Removing a day requires explicit remove/move/cancel; no cross-trip move. Keep the entire reorder and revision atomic.

## 4. Social and actionable-content commands

### 4.1 Distinct actions

| Action | What changes | What must NOT change |
| --- | --- | --- |
| Save / Unsave | Owner Bookmark edge | Post, Guide, other user's record, trip or reaction. |
| Add place | New independently owned ItineraryItem in selected bucket of existing OPEN Trip, expected revision | Bookmark unless separately chosen; original Place; existing duplicate visit silently. |
| Use guide / itinerary | New Trip and new day/item IDs from exact eligible version | Source content, author grants, another Trip, private fields. |
| Like / Unlike (optional) | One Reaction edge for actor/post | Bookmark, Trip or access. |
| Follow / Unfollow (optional) | One Follow edge | Grant, private trips, Saved. |
| Comment (optional) | New flat authored Comment or own edit/delete | Post content, Trip, authority. |
| Publish | New PostVersion + attachments after explicit preview, publish/replace pointer | Private Trip, live viewer grants, original personal notes. |
| Share live Trip | Effective identity-bound ShareGrant to read approved plan | Community feed, public link, Post. |

All writes use an operation identity. Set semantics for Save/Unsave/React/Follow: repeat desired state is a no-op; not a blind toggle on retries. Bookmark remembers target reference only, not a forbidden content copy. Save Guide pins version only when explicitly intended; opening latest is a new preview, never silent copy substitution. Source removed: show generic unavailable/unsave; don't retain removed title/avatar/body solely to decorate Saved. The first feed is time ordered with a stable tie-breaker, no scoring service. Following filter can use bounded local filtering over already authorized feed pages and must not imply comprehensive results; do not add fan-out or graph service for a three-profile demo. Optional reaction/comment counts use bounded authorized query/count if admitted; omit counts if unable to prove exactness or quota. Never trust client increment of a shared counter.

### 4.2 Guide/Post → Trip

1. Open eligible target and preview exact immutable version with permitted fields and provenance. A place-only post can offer Add to Trip rather than inventing a guide. A text-only post with no structured attachment does not offer automated itinerary extraction.
2. User selects Add place to chosen Trip/day/unscheduled, or Use guide/template to start new Trip. Duplicate Place already in Trip is an advisory; a separate visit is deliberate and gets a distinct item ID. Cancel before submit does nothing.
3. Validate membership, author/curator availability, target kind/version, source policy and allowed fields at the authoritative commit boundary. For existing Trip require owner, OPEN and base revision. For new Trip use actor-scoped operation ID and fresh deterministic-for-operation entity IDs; no inherited grants. No silent latest version substitution.
4. Copy title, relative days/order, eligible Place refs/locators, flexible suggestions and attributable eligible fact bindings as applicable; do not copy Post text as personal notes by default, profile details, comments, reactions, follower list, personal dates, reservations, private notes, location trails, precise anchors, original trip IDs or grants. New date/zone from user's explicit input; otherwise undated. If rights permit retained lineage, record kind/source/version/eligible item lineage privately; if not, keep minimal authorized marker or deny copy.
5. Commit whole operation or none. Subsequent source revision never changes the Trip schedule. Current source restriction may prohibit new copy and suppress previously copied fields according to policy; lawful unrelated personal edits persist. A withdrawn source cannot be reopened through an attachment, bookmark or old operation receipt.

### 4.3 Trip → Post and reusable itinerary attachment

A Post is a new social object. Owner chooses completed experience or selected shareable trip items, not automatic publishing on close. A new private draft contains selected source intent and original text; source linkage stays owner-only. Build a **separate redacted projection**: relative day numbers, user-selected eligible public venue refs, original travel tip, flexible editorial order, allowed attribution, optional eligible media. Remove real dates and actual timestamps by default, fixed commitments, lodging/booking information, companion IDs, private notes, raw route/precise current location, account data, original private trip/child IDs, ShareGrant. Review visible title/body/media and audience, including free text or photos that could reveal private details. Do not claim automated redaction catches everything; fixtures only for first multi-user demo. Source trip revision captured privately; if it changes before confirmation ask for new preview or reject stale publish. Explicitly publishing a reviewed projection is a new intent, not a shared database reference.

An itinerary attachment uses a newly allocated immutable ItineraryTemplate tied to the published PostVersion, with its own relative day/item IDs and rights version. Template visibility is governed by current parent post publication and source eligibility, not mere knowledge of template ID. Post edit creates a new version; preview based on old version is rejected/reviewed unless old copy explicitly remains eligible by policy (first slice: only current published version can be newly reused). No old revision read via guessed path. Post withdrawal makes content and dependent templates unavailable for future reads/copies. Existing independent copies retain only lawful durable fields; do not erase unrelated private changes. Published media must independently pass its own access/rights checks. Author edits/removes only own Post; operator suppression is explicit, not a routine staff read of private trips. A local draft cancel leaves no visible Post. For uncertain publish, reconcile existing operation before retry; no duplicate Post/Template.

**Important limit:** client-side filtering alone is not an authorization or copy-rights mechanism. In cloud mode separate owner-only source from sandbox-readable published documents; require allowlisted shapes, audience, actor, current version, current source policy. Firestore Rules cannot verify arbitrary complex transformations or infer privacy of arbitrary free text. Do not enable unrestricted client-derived template publish or catalog copy of restricted content unless bounded validation and operator-approved durable inputs make the guarantees enforceable. If not, keep the sanitizer/authoritative publishing command in local authority or a separately assessed trusted no-cost path. A user can intentionally type sensitive information into a social post; preview and admission policies mitigate, not eliminate, that risk.

### 4.4 Lifecycle contracts

| Aggregate | Allowed first transitions | Consequences |
| --- | --- | --- |
| Trip | OPEN → CLOSED → deletion pending → DELETED; OPEN may delete directly with confirmation | Close denies effective Viewer access and authoritative edit. No reopen/archive feature in first slice. Deletion deny precedes physical cleanup. |
| Guide | draft → published version; publish newer → prior superseded; withdraw/restrict independently | Exact eligible version immutable; policy rechecked on preview/copy/read; no silent merge. |
| Post | DRAFT → PUBLISHED; edit PUBLISHED creates new immutable version; PUBLISHED/DRAFT → REMOVED; operator SUPPRESSED | Draft owner-only; old version and removed parent deny social read; no republish by stale op. |
| Grant | ACTIVE → REVOKED/EXPIRED; direct grant to known enabled identity; explicit regrant new access revision | Active iff recipient authenticated/enabled, trip OPEN, grant role VIEW and authority time before expiry; close/revoke/delete deny immediately for subsequent server reads. No invitations or bearer token. |
| Media | LOCAL/UPLOADING → READY → REMOVED/RESTRICTED; failed upload separate | Only READY eligible content attached; no automatic retry forever; cannot guarantee recall of already retrieved bytes. |
| Bookmark/Reaction/Follow | ABSENT ↔ PRESENT | Deterministic relation identity; absent target deny/neutral unavailable; cleanup bounded. |
| Comment | ACTIVE → REMOVED/SUPPRESSED; own edit advances revision | Parent gate always checked; no read after post removed. |

## 5. Facts, places and reusable content policy

Preserve D06 evidence model. An editorial travel tip ("allow extra time") and personal intended time are not sourced Facts. A Fact represents one assertion with source, value type, observation time, applicability window/context, evidence type, freshness policy, agreement status and allowed use. Retain competing assertions separately; selected binding does not erase disagreements. Unknown opening hours, price or travel duration is not zero and does not prove a plan feasible. Do not treat a data release timestamp as verification of each field. On date change or fact expiry, invalidate scoped check and present known conflicts and insufficient evidence concurrently. Initial checks are local deterministic overlap, anchor/date mismatch, ordering integrity; live route/venue hours queries deferred. Reference readable address even without a map. Coordinates optional; user-entered unknown place remains an explicit local reference, not automatically merged. No reverse geocoding a user's exact location or continuous tracking by default.

| Data | Durable use candidate | Restriction |
| --- | --- | --- |
| Original guide text and synthetic places | Yes in local fixture; own licensed work in approved real catalog | Mark synthetic in demo; don't claim venue facts verified. |
| Foursquare OS Places subset | Eligible fields after exact release/license and access review (D08 §3.5) | Open dataset separate from paid API; hours not assumed; avoid needless contacts. |
| Overture Places / Wikidata | Bounded source-specific release/CC0 structured data subject to exact policy | Do not transfer Places license to transportation or referenced media. |
| OSM | Eligible ODbL subset with source/attribution and derivative obligations reviewed | No mass tile scraping or default public Nominatim autocomplete. |
| Official site fact | Verify independently or retain permitted citation/reference | Public page is not an open license; no wholesale text/photos copy. |
| Commercial provider live results | Disabled by default | No cache, publish, share, offline or training unless precise rights and cost approved. |
| Images | Own/explicitly eligible per asset | Separate source/license/attribution, no arbitrary hotlinking or private EXIF. |

A compact manifest replaces heavyweight paperwork: `source_id`, release/version, URL/ref, retrieval date, exact license/terms reference, field allowlist, allowed display/store/copy/share/offline operations, audience, attribution, retention/restriction action, reviewer decision. Unknown = quarantine. Only permanently reusable and eligible-for-private-sharing fields in first cloud/snapshot candidate, because disconnected read cannot apply live withdrawal. Exclude revocable time-limited provider data from owner package unless explicit policy and enforced expiration are proven. This is a practical simplification, not legal advice or proof of actual dataset rights. D08 field matrix still controls actual admission. If later restriction affects catalog or derivative, update policy first; quarantine/suppress affected data and reissue eligible projections. Never delete personal edits by cascading from catalog ID. No central raw dump in cloud.

## 6. Read models and query contracts

The following query contracts describe behavior, not a final repository/API. Page sizes and caps are proposed design limits for the first private sandbox. Every query has an explicit environment, principal, allowed audience, state, order, bounded result and stable continuation. Denial and missing data are not zero results. A permission error must not reveal whether a guessed private ID exists. No cross-project queries or shared ecosystem identity.

| Query | Source and order | Limit / failure handling |
| --- | --- | --- |
| Q-01 Today | Selected owned Trip or explicit authorized live view, day by trip zone, next planned item by time then ordinal | One Trip; if offline use eligible prepared owner package only. Undated plan shows no fictional today. No active trip: suggest Explore/Trips; no fake countdown. |
| Q-02 Explore destinations/places | Eligible published catalog release, destination/category filter, normalized local search on approved subset | 20 per page; deterministic display name + ID tie-breaker. Missing source means unavailable, not empty global inventory. |
| Q-03 Guide preview | Current eligible guide pointer, exact version content + allowed facts | One bounded version; recheck at create. On supersession show explicit re-preview. |
| Q-04 Trips library | Owner's active/closed trip summaries; separate live shared list via recipient grants | 20 per page; owner and viewer modes distinct; no private fields in shared list. |
| Q-05 Trip detail | Plan revision, appropriate projection, private notes only for owner, fact statuses | One bounded trip; consistent revision; explicit not current on cache. |
| Q-06 Community feed | Sandbox published posts, publication timestamp descending, ID descending | 20 per page, cursor on both sort keys. Refresh only on intent or bounded session; no endless background listener. |
| Q-07 Post detail | Eligible current version + attachments + permitted media metadata | One post; parent and target status checked. Missing attachment renders unavailable; no unauthorized payload. |
| Q-08 Profile | Safe profile fields and author's eligible published posts | 20 posts/page; no email or private trip list; unavailable profile neutral. |
| Q-09 Saved | Owner bookmark relations by kind, savedAt descending + relation ID | 20/page; resolve eligible targets individually/bounded batch. Removed target neutral; allow unsave. |
| Q-10 Optional comments | Authorized active post comments, chronological timestamp + ID | 20/page; removed comments hidden; if feature disabled, omit UI. |
| Q-11 Optional reactions/follows | Own edge read by deterministic ID; bounded authorized count only when enabled | No global graph traversal, no unreliable count. Following filter is limited to fetched pages and labeled accordingly. |

For the small seeded catalog, normalize search strings locally (case, whitespace, accent-aware alias search without losing original labels) and filter only permitted fields. Do not use prefix search as a claim of full-text relevance, and do not fetch a whole unbounded cloud collection to search. The curated catalog is small enough to materialize a versioned eligible subset locally after validation. On web and mobile, sort semantics are identical; pagination uses opaque cursor in query context, not an offset that drifts on edits. A feed is not a stable snapshot across pages under concurrent changes; dedupe by post ID and explicitly refresh first page. No live public discovery or public link.

## 7. Firestore Spark candidate — physical shape, rules and writes

### 7.1 Why this candidate and its limits

Firestore is a document store [E01]; logical ERD entities are not required to be separate documents. For this small private product, prefer bounded aggregates to minimize multi-document joins and partial visibility. Firestore Standard free quota is 1 GiB stored, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day and 10 GiB monthly outbound; one free database per project. TTL deletion, managed backup/restore and PITR are billing-only [E02]. These are published quotas, not an observed entitlement or promise that every operation is free. Document max is 1 MiB; security rule access limits and request size constrain transactions [E03, E04]. Proposed application caps are deliberately much lower and require measurement. Never place image binary/Base64 in Firestore. Firestore is a candidate, not a final technology lock. Use local Emulator Suite demo project with rules before private Spark account admission [E08]. Do not create a real project as part of this spec.

### 7.2 Candidate collections and separation

Path names are illustrative; not deployed. Every protected root denies anonymous access and checks an enabled principal. Child paths independently check parent authorization. Use one default database; no named database creation. Collection documents have explicit schema version. Profile ID and auth UID may map deterministically in private fixture, but never expose email or private auth claims.

| Candidate path / document | Content and authority | Read boundary / mutation |
| --- | --- | --- |
| `members/{uid}` | Enabled, role, environment, safe profile ID | Own minimal membership read if needed; operator-only create/update; no list. |
| `profiles/{profileId}` | Safe display fields, status, immutable owner binding | Enabled members for active profiles; owner safe-field edit; no role flags writable. |
| `catalog/current` | Active release ID, manifest digest and policy version | Enabled members, curator/operator write only. |
| `places/{placeId}` | Eligible durable public reference, release/source refs, status | Enabled members if eligible; curator/operator only. No private user-entered data in shared places. |
| `sources/{sourceId}` / `facts/{factId}` | Allowed attribution and eligible assertions | Only eligible projected fields for members; private operator source manifest kept local. |
| `guides/{guideId}` | Mutable pointer/status + safe catalog summary | Enabled members eligible; curator only. |
| `guides/{guideId}/versions/{versionId}` | Bounded immutable relative days/items + source/rights info | Parent and version eligibility enforced; curator create only; no unreviewed version read. |
| `tripMeta/{tripId}` | Owner, lifecycle, revision, origin/private title if not shareable, access revision | Owner-only; no global read/list. Owner query constrained by uid. |
| `tripPlans/{tripId}` | Bounded plan envelope; explicitly designated viewer-visible fields only, same revision as meta | Owner or active Viewer for OPEN Trip. Viewer cannot mutate. If precise dates permitted for live viewer, explicit access preview. No owner-private notes or private lineage in this doc. |
| `tripPrivate/{tripId}` | Owner-only notes keyed by item ID and private origin, optional fields; revision as needed | Owner only. Never part of `tripPlans`/feed; mutation checks meta and matching aggregate revision. |
| `tripGrants/{tripId}/recipients/{uid}` | Role VIEW, state, expiry, access revision | Owner and intended recipient for current permitted minimal grant; no unrelated listing. |
| `users/{uid}/sharedTripIndex/{tripId}` | Minimal index pointer for live shared list | Recipient read after current grant/lifecycle check; no stale private metadata. If query cannot enforce that, owner-bound safe pointers only, reauthorize point reads, or omit index and use known authorized trip reference in fixture. |
| `posts/{postId}` | Safe published header/pointer, author ID, audience, status, publish timestamp, revision | Enabled sandbox members iff published, author safe published mutation; no private draft fields. Author draft uses separate path. |
| `posts/{postId}/versions/{versionId}` | Immutable body + bounded attachments + permitted media refs | Read only if active parent currently points to version and audience eligible. Deny historical/removed reads by guessed ID. |
| `users/{uid}/postDrafts/{draftId}` | Private composition and selected source intent | Owner only; no public read. |
| `posts/{postId}/templates/{templateId}` | Immutable sanitized relative itinerary bound to exact version | Current eligible parent/version, no original Trip ID; creation tied to publish. |
| `users/{uid}/bookmarks/{relationId}` | Target kind/id, optional pin, savedAt | Owner only. Deterministic ID from typed target; no payload cache of target. |
| `posts/{postId}/reactions/{uid}` | Optional own LIKE edge | Parent read gate, own set/unset; optional aggregate only if proved; do not expose private identity unnecessarily. |
| `users/{uid}/follows/{profileId}` | Optional follow edge | Follower only; no self-follow, target must be eligible. |
| `posts/{postId}/comments/{commentId}` | Optional flat comment record | Parent gate plus active state for readers; own mutation and operator suppression; bounded query. |
| `media/{mediaId}` | Eligible asset metadata only; no secret/signed URL | Per actual media audience. Bundled/fixture asset safe. Private object storage access enforced separately. |
| `users/{uid}/operations/{operationId}` | Safe dedupe/receipt, target kind, expected revision, fingerprint, outcome | Actor read only with current target authorization when exposing result. No overwrite immutable receipt. |
| `suppression/{typedId}` | Minimal authority record of deletion/restriction | Operator-controlled; client-visible only as needed for safe denial; never leak hidden metadata. |

One plan document embeds normal day list and item lists plus special unscheduled bucket. Logical IDs stable across edits; day/item ordinal validated. `tripMeta`, `tripPlans`, `tripPrivate` (when touched) and operation receipt commit together. Shared plan doc itself is the live plan projection, not a stale independently writable copy. Any change to visibility of a field changes projection via authorized command. If a field must be owner-only (e.g. accommodation), it belongs in private extension from inception. Viewer read must check current meta lifecycle and actual grant; grant creation does not authorize another collection, nested fact or media access beyond policy. Owner read may use private note document; Viewer read never can. Close or delete changes authority immediately, regardless of asynchronous grant cleanup. Index pointers alone confer nothing. Separate server read for grant + plan at time of retrieval; in-flight responses and previously copied bytes cannot universally be recalled.

This is a candidate for P1-04 to compare with single document per Trip plus separate projection or normalized children. Bounded aggregate favors atomically replacing a small plan; granular children reduce transferred bytes but add authorization/consistency complexity. Do not choose multi-document normalized layout merely to resemble SQL. If payload cap fails, reduce supported corpus/length first; consider schema redesign only after profiling. Plan and post body are not arbitrary maps trusted from the client. Rules cannot enforce arbitrary nested list element types generically [E06]. Validate all domain fields in the command layer; test what rules can independently enforce. For cloud admission require a real enforcement design for critical arbitrary-client invariants, not simply UI validation. For a fixture-only demo, a trusted local command authority can validate complete aggregates. For private sync, use direct-client transactions only for commands with demonstrable rule enforcement; otherwise choose narrower bounded safe schema, trusted local/explicit operator command path, or HOLD cloud feature. Do not claim no-backend production security by assumption.

### 7.3 Query/index and size candidates

- One active catalog release; index `destinationId/category/status` where needed, prefer local subset search. Guide pointer queries constrain eligible status. Post feed index `audience/status/publishedAt/document ID`; author posts include `authorProfileId`. Owner trip meta index `ownerUid/lifecycle/updatedAt`; bookmark kind/savedAt; comments status/createdAt. Actual query/index syntax and necessity must be tested on selected SDK and cloud, because emulator does not enforce all indexes/limits [E08]. Avoid indexing long body, notes, embedded plan payload, digest and unused large arrays when not queried. Do not rely on Security Rules to filter a broad query [E05].
- Proposed envelope cap: 7 ordinary days initially, up to 12 planned items/day and 20 unscheduled items, title 120 characters, note/body up to 2,000 characters each, 6 structured post attachments, 3 compressed image references/post, comments up to 500 characters. A trip can be shorter or undated. Limit actual serialized plan to 256 KiB, private extension 128 KiB, post version/template 128 KiB. These are application admission targets, not Firestore guarantees. Measure UTF-8/document encoding and index overhead; reject oversize without partial commit. Include a meaningful stress fixture and revise only after hardware/quota proof. Do not count unset fields as valid data. Existing legitimate source items outside supported scope must be explicitly excluded or guide unavailable, never silently truncated into a supposedly complete copy.
- Security rule access-call budget: design a representative command under documented limits (10 per single operation, 20 total for multi-document request plus per-operation limit) [E03/E04]. Count actual `get`/`exists`/`getAfter` calls under tested code including dependent source/grant reads. Avoid relying on caching to fit. Do not create a giant publish transaction with unbounded referenced items; fixture operator pre-validates bounded immutable rights-cleared content, validate current policy at commit. If a required query/transaction cannot be safely expressed, do not open rules or expand quotas; simplify or disable cloud path.

### 7.4 Permission matrix and security-rule obligations

`Member` means an admitted authenticated sandbox principal, not any Firebase sign-in. Curator and operator are explicit roles, not assumed from owning a profile. An operator has separate narrow trusted maintenance access; Firebase Admin SDK bypasses Security Rules [E05], so never embed it or service-account key in clients. Operator scripts run only in local trusted environment with scoped credentials and explicit mode confirmation.

| Object / action | Owner or author | Viewer with current grant | Other enabled member | Curator/operator | Anonymous/disabled |
| --- | --- | --- | --- | --- | --- |
| Profile safe read | Yes | Yes | Yes | Yes | Deny |
| Own profile update | Safe fields | Only own | Only own | Explicit suppression | Deny |
| Eligible catalog read | Yes | Yes | Yes | Yes | Deny in sandbox |
| Publish catalog/version | No unless assigned role | No | No | Curator scoped | Deny |
| Private Trip/meta/notes | Owner only | Deny | Deny | No routine access | Deny |
| Live viewer plan | Owner | OPEN + grant + expiry | Deny | No routine access | Deny |
| Trip edit/delete/grant | Owner | Deny | Deny | No routine access | Deny |
| Own prepared snapshot | Owner device only | Deny | Deny | Deny routine access | Deny |
| Published post safe projection | Author | Member if eligible | Member if eligible | Scope permitted | Deny |
| Draft / private origin link | Author only | Deny | Deny | No routine access | Deny |
| Publish/edit/remove post | Author, current validated intent | Deny unless own | Deny unless own | Explicit suppress only | Deny |
| Template/attachment read/reuse | Current eligible parent/target | Same as member | Same as member | Scoped governance | Deny |
| Bookmark, follow edges | Own only | Own only | Own only | No routine access | Deny |
| Reaction/comment write | Own edge/comment only; parent eligible | Same | Same | Explicit suppress if admitted | Deny |
| Operations and deletion records | Own safe outcome if authorized | Own only | Own only | Narrow recovery policy | Deny |

Security Rules must deny by default, reject extra keys, immutable owner/author/role changes, invalid state transitions, unauthorized nested reads, wrong target IDs, missing expected revision/update links, writes to closed trips, spoofed actor, forged operation receipts and public collection group queries. Rules read entire documents, not partial fields [E06]; private data cannot coexist in a viewer-readable document. Queries must include the constraints necessary to prove authorized results [E05], including limits where appropriate. Use current authority time for grant expiry; do not trust client clock. Rule checks for getAfter/paired atomic revision and receipt must be verified with negative tests, including a direct request bypassing client. Membership is operator-controlled and signup endpoints cannot be equated with access control; do not advertise public registration, default deny all newly unadmitted accounts. Configure Authentication email/password or other verified eligible non-SMS method; allowlist known fixture/test principals, no phone SMS. Account setup remains conditional. Session/token policy: no tokens in app logs/export; sign-out removes app-controlled user caches; disabled account must fail future server reads. Cache behavior handled in §8, not solely by rules. HTTPS for actual cloud endpoints, local origin/host boundaries in emulator, no public ingress.

### 7.5 Mutation envelope and reconciliation

Every supported authoritative command carries `environmentId`, authenticated actor (derived, never trusted payload), `operationId`, `kind`, `targetId` or preallocated creation IDs, `expectedRevision` for edits, canonical payload digest, explicit intent, optional exact source version and current policy expectation. Immutable actor-scoped receipt stores minimal digest, safe result and committed revision. A single retry key reused with different payload is rejected; same key and intent returns previously confirmed safe outcome if currently authorized. If target removed/authority lost, return neutral unavailable, not old private response; never recreate. Preallocate new IDs deterministically for a single operation and persist pending intent locally only as allowed; a deliberate second copy uses new op ID. No automatic retry with changed revision.

| Command | Required checks | Atomic effect / no-op |
| --- | --- | --- |
| CreateTripFromGuide / Template | Actor membership, exact version, rights, allowed fields, operation identity, size | New meta/plan/private extension as needed, fresh IDs, revision 1, receipt; no grants. |
| EditTrip / AddPlace / Move / Redate | Owner, OPEN, expected plan revision, same-trip bucket, permitted inputs, anchor handling | Plan/meta revision + private extension as applicable + receipt; invalidate derived checks by revision. |
| Grant / Revoke | Owner, OPEN for grant, expected access revision, intended enabled recipient | Grant state, access revision, receipt, eligible index if supported; no plan change. |
| Close / Delete | Owner, explicit current revision/access boundary | Deny viewer and mutation at lifecycle gate, suppression/receipt, cleanup state; no cascade assumption. |
| Publish / ReplacePostVersion | Author, source/attachment rights, preview confirmation, expected revision, safe payload | Pointer + immutable new version/template + receipt; no private trip mutation. |
| RemovePost | Author or explicit operator suppression, current revision | Parent unavailable, suppression/receipt, child read denied; cleanup separately. |
| SetBookmark / SetReaction / SetFollow | Actor, target type/eligibility for add, deterministic relation ID | Desired set/unset, idempotent no-op if already correct; allow owner to remove own obsolete edge. |
| Add/Edit/RemoveComment | Active eligible parent, actor ownership, revision if edit | One bounded comment + receipt or no-op; no client counter update. |
| PublishCatalog | Curator, validated manifest, exact release, no unknown rights | Stage invisible release then atomic active pointer after complete validation; old eligible release preserved on failure. |

For Firestore, run online transactions for revision-dependent operations; read receipt, current authority and applicable source/policy before writes. If current receipt matches, return already committed result without replay. If expected revision differs, reject even when SDK automatically retries transaction callback. Firestore transactions retry on concurrent modification and fail offline [E04]; callback must be side-effect-free. Do not put mutable UI state, uploads or random ID generation inside retry callback. Batched writes may queue offline; first release must not use them for authoritative mutations without online confirmed transaction semantics. Use SDK metadata and server source/ack where appropriate; never treat cache `hasPendingWrites` or optimistic listener as confirmed. Client state: `DRAFT` → `SUBMITTED` → `CONFIRMED` or `REJECTED/CONFLICT/UNKNOWN`; unknown means retain op ID and recheck online, not duplicate. Cancel before submit leaves old state; after submit cancellation is not rollback. If network disappears, current confirmed read and pending intent stay distinguishable. Cloud retry horizon proposal: retain minimal operation receipts until target deletion/recovery policy plus a bounded supported retry window (initial candidate 30 days, not approved TTL); use operation issuance epoch/retirement or tombstone gate to reject an expired old key, not silently treat absence as new intent. Explicit manual reconciliation for unknown past horizon; no paid TTL job. Exact retention period and safe cleanup require P1-04/05 decision.

**Concurrency example (synthetic):** Web and phone read R7. Web submits op A, R7 → R8; phone submits op B with R7, transaction reads R8 and returns conflict. Phone shows old intended edit, fetches authorized R8, user may reapply selected intent with new op C against R8. If A's response was lost, replay A against same identity/digest gets R8 receipt (or neutral denial if access lost), not R9. Provider fact update does not advance plan revision or overwrite title. Closure/source withdrawal race is serialized with relevant current authority checks; if arbitrary-client enforcement cannot prove this, cloud copy/publish is not admitted. No distributed sync engine required for this first scope.

## 8. Local storage and offline contract

### 8.1 Storage responsibilities

| Local store | Data | Candidate policy |
| --- | --- | --- |
| Device session store | Auth/session material, current environment/account | Platform-protected mechanism where available; never plaintext app log, no claim of proven encryption before test. |
| Prepared trip store | Bounded owner-only eligible plan snapshot and manifest | Durable app-controlled storage (SQLite/Drift or platform-compatible storage candidate), account/device namespace, atomic replace. |
| Local catalog bundle | Versioned eligible places, guides, facts and attribution | Read-only release in app/private data directory; deterministic import, invalid old release suppressed online. |
| UI read cache | Non-authoritative current query results | In-memory by default for private viewer/social; do not rely on persistent Firestore cache for privacy. |
| Draft/operation recovery | Unsubmitted intent or minimal pending operation metadata | Memory-first; bounded device persistence only when policy approved, never an offline write queue. |
| Local media | Original eligible demo images, app-private draft assets | Separate file/blob store, metadata digest, owner scope; never automatically uploaded. |

Firestore caches actively accessed documents; same-document changes sync last-write-wins, and web persistence may require explicit configuration [E07]. Therefore use memory-only SDK cache where supported and verified, including native settings if applicable; app-controlled prepared snapshot is separate. Do not persist live viewer or social-private data in a general offline cache. If selected SDK/platform cannot enforce required clear/account isolation, disable persistent Firestore cache and protected viewer mode until fixed. Even in memory, on sign-out/switch clear state/listeners and stop reads; never expose stale data to another account. Browser storage can be evicted, cleared or inaccessible in private browsing; actual device/browser proof is required. Flutter native iOS build/tooling and PWA fallback are open P1-04 questions, not promised support. Do not assume a phone can load the web app from a powered-off laptop.

### 8.2 Prepared snapshot contract

A prepared package is a device-local eligible owner-only copy, not a backup, shared file, sync queue or current server claim. It contains `packageSchemaVersion`, environment/principal/device/trip ID, confirmed plan revision, policy/catalog release, prepared timestamp UTC, timezone and timing mode, expected days/items/reference counts, content hashes/digest, required record inventory, allowed attribution, safe readable place names/address where eligible, plan data and approved owner notes only if explicitly selected, and fact/status context. Media is optional; no remote picture, live route or feed required to read. Include every required ordinary day and unscheduled bucket; do not label partial cached result ready. Do not persist access token, arbitrary provider raw result, private companion/booking IDs, or expiring/revocable provider content without explicit offline rights/expiration proof. Use logical schema/digest to detect corruption, not authentication against malicious device owner. Device scope and OS protection are separate security controls.

Prepare flow (online sync or local authoritative fixture):

1. Authenticate owner and fetch current confirmed authority plan/revision, allowed referenced data and rights. Do not prepare for Viewer. Resolve approved essential refs; missing nonessential fact status may be explicitly UNKNOWN, but missing mandatory readable activity data fails preparation.
2. Stage in temporary local package; validate schema version, environment/account, trip revision, counts, ID uniqueness, order, zone, source eligibility, required refs, checksum, size and disk reserve. Recheck current trip revision/access/policy after fetch if reads are not one consistent authority snapshot; retry bounded or abort if changed. A client-only multi-read is not a snapshot guarantee; choose a bounded coherent read or revision check strategy and test.
3. Atomic promote new package only after complete validation; old valid package survives interrupt/low disk. Record device-scoped prepared state. Label `Available offline · saved [time] · revision [r]`; do not claim fresh facts. Clear staged files safely.
4. Cold start while laptop and network off: restore locally authorized owner session according to approved device policy, verify account and package digest/compatibility, show Today/day/detail without remote auth round-trip. If no eligible package or local session, show honest unavailable; do not bypass access or pretend an authenticated cloud check occurred.
5. On reconnect, reauthorize current owner/status and policies before presenting current online state. If revoked/deleted/restricted, suppress affected package and remove as required; no silent restore. Fetch newer revision only on supported refresh/prepare; old package remains marked stale until replaced. If service unavailable, keep permitted owner snapshot, show sync unavailable. No persistent viewer package; screenshots and offline owner data cannot be remotely erased with certainty while disconnected.

| State | Meaning / UI contract |
| --- | --- |
| NOT_PREPARED | No validated local package; offline unavailable. |
| PREPARING | Staged temporary data; prior ready package still usable. |
| READY | Complete validated package for this account/device/trip/revision. |
| STALE | Known newer revision or last-check age; offline read label distinct from current. |
| INVALID / RESTRICTED | Digest/schema/account/policy invalid or prohibited; deny affected data and prompt safe refresh. |
| REMOVED | Local package deliberately deleted; no server trip mutation. |

Cloud account loss, device loss and local storage eviction are distinct. Device-only snapshot not backup. No guarantee of persistent offline after reinstall/browser clear. Require real phone kill/restart/airplane-mode test and sign-out/switch test before claiming portable support. Default offline editing postponed; later separate local draft may store intent with base revision but cannot mutate authoritative data until online explicit reconciliation. Community offline at most an eligible cached preview clearly stale; no post/comment/reaction/follow queue. External navigation may require network; show address/text fallback. No hidden paid service.

## 9. Free image-storage research and decision

Images are important for the social product, but storing them in Firestore is a poor fit: document size limits and repeated reads waste quota, and embedded media cannot be independently served/revoked. Metadata references and binary storage are separate. Official source review as of 2026-11-30: Firebase Cloud Storage requires Blaze to use buckets [E09]. Supabase offers a free plan with 1 GB file storage, 5 GB uncached and 5 GB cached egress, 500 MB database and inactivity pausing [E10/E11]. Cloudinary advertises a no-card free plan with 25 monthly credits [E15], but authenticated delivery and expiring token/cookie access are distinct, and advanced token access is not included by default [E16/E17]. Cloudflare R2 has included usage but a checkout/subscription with metered excess [E18/E19]; excluded by strict no-billing policy unless owner later explicitly changes it. These are published plan/feature descriptions, not verified account entitlements or total cost guarantees.

| Option | Cost / availability | Privacy / technical fit | Decision |
| --- | --- | --- | --- |
| Bundled app assets | No new service; install/build bytes and local disk | Same immutable eligible image key on web/mobile; no cross-device new uploads; asset may be extracted, so only non-sensitive approved content | DEFAULT for seeded social demo. |
| App-private local media | No service; device disk | Owner draft image stays local, can preview on same device; other devices see text/placeholder unless asset separately present | DEFAULT for private draft experiments; no false sync. |
| Supabase Storage Free | 1 GB files, documented egress quotas, max free upload 50 MB [E10/E14]; inactive projects may pause | Private bucket with RLS, Firebase identity integration candidate [E12/E13]; separate authority and consent, cannot natively evaluate current Firestore post ACL | CONDITIONAL experiment for private images only after rules/entitlement proof. |
| Cloudinary Free | 25 shared monthly credits; no card advertised [E15] | Signed delivery may need trusted secret-holding process; ordinary public URL not private, token/cookie advanced plan [E16/E17]; no secrets in client | NOT first choice; defer. |
| Cloudflare R2 | Free allowance within metered subscription [E18/E19] | Private object access/signing possible but subscription/overage violates current admission | HOLD. |
| Firebase Storage | Blaze required [E09] | Integrated rules attractive but not Spark | EXCLUDED. |
| Public image hosts/repo hotlinks | Free claims vary | Public disclosure, link rot, terms and deletion risk; not private storage | EXCLUDED as private media solution. |

**Recommended sequence:** M0 use locally bundled original/eligible demo assets keyed by `assetKey`, same asset manifest/checksum for mobile/web, fallback placeholder. M1 allow app-private image selection and compression for local drafts with explicit no-sync status. M2 only if cross-device real image need justifies complexity, test Supabase private owner-only media using Firebase third-party authentication. M3 sandbox-wide published media only after explicit audience model and coordinated deletion/restriction test. No videos, public CDN or giant image archive. Existing eligible device photos may be used privately only if intended; strip metadata, avoid other people's sensitive images and do not upload without consent. No unauthorized copyrighted images or cracked resources.

### 9.1 Why Supabase is conditional, not a solved integration

Supabase docs support Firebase as third-party auth and require appropriate `role: authenticated` claim setup [E12]. Private buckets use storage object RLS for authenticated download/upload; signed URLs bypass further policy checks until expiry [E13]. Firestore's post access and Supabase RLS cannot automatically read each other's current authorization state. Do NOT treat a Firebase UID in an object path or a signed URL as complete authorization. Candidate first experiment: `ownerUid/randomMediaId/variant` private object path, RLS checks trusted token issuer/project, subject, admitted membership in Supabase policy data and owner path, upload allowed MIME/size, no public bucket or embedded service role; verify Firebase claims, JWT mapping and Flutter/web SDK support in P1-04. Use authenticated fetch for owner-only images; avoid persistent signed URLs. Cross-account access denied. For shared sandbox media either a separate explicitly admitted shared audience ACL in storage with coordinated current policy, or no publication of those bytes; owner-only proof alone is not social media-sharing proof. A second identity/ACL store is operational cost and can drift. A Firestore post removal must hide reference immediately, and independently restrict/delete object access under storage policy. If cannot coordinate safely without a trusted service, keep shared images bundled/non-sensitive and disable remote shared media. No promise of perfect recall for bytes already fetched or previously issued signed URL; use short-lived URLs only if approved, do not persist them, test expiry. Never upload while offline/unknown or after quota pause. Owner-only draft and published shared object are different rights scopes; publishing is explicit, not copying a private URL into a feed. Cross-service upload and Firestore publish are not atomic: stage object, validate owner/rights/digest, commit metadata only after confirmed upload, deny publishing on failure, bounded cleanup of orphans; removal suppresses before cleanup and reports unfinished deletion. Use manual trusted local maintenance for small sandbox if needed, no paid Functions or cron. P1-04 must verify no-card/hard-denial behavior in actual account before admission; otherwise stay M0/M1.

### 9.2 Proposed media envelope and sample budget

For first demo: max 3 photos/post, compressed long edge ~1600 px, thumbnails ~480 px, target full 250 KiB + thumbnail 50 KiB, hard cap 500 KiB per admitted full file (proposal; measure quality). Decode and re-encode allowed JPEG/WebP/PNG using selected platform tools; check real MIME, dimensions, size and digest, strip EXIF/GPS, reject malformed payload and unsupported types. No avatar/cover image mandatory. Use original bytes only in authorized local folder; discard temp safely. Display missing thumbnail fallback, lazy-load visible items only, no auto-download full-size on scrolling. Size targets are not measured quality or a promise of exact compressed size.

Synthetic planning calculation: 12 posts × 3 images = 36 image pairs; 36 × 300 KiB = 10,800 KiB ≈ 10.55 MiB. A small expanded sandbox of 100 pairs ≈ 29.30 MiB. At 20 pages/day × 20 thumbnails/page × 50 KiB × 30 days = 600,000 KiB ≈ 585.94 MiB/month thumbnail transfer before full-image opens, overhead, repeated requests and caching. If 10 full opens/day × 250 KiB × 30 = 75,000 KiB ≈ 73.24 MiB, combined ≈ 659.18 MiB. This is illustrative one-device traffic, not a Supabase bill; cached/uncached categories are separate, and actual media egress, requests and compression must be measured. If multiple devices or more users, scale accordingly. Bundled assets eliminate runtime remote image egress for fixture content. Proposed safety ceiling for optional experiment: 100 MiB stored and 1 GB aggregate monthly delivery as internal budget (not provider enforcement), disable further uploads/refresh when uncertainty or usage threshold reached. No auto-upgrade, no paid fallback. Quota hit must not break Today/Trip, no fake image success.

## 10. Bounded Data Engineering Pipeline

### 10.1 Practical output rather than infrastructure

Build one reproducible local batch workflow that produces a compact eligible catalog for both clients. Python + SQL/DuckDB or another free equivalent is a candidate; selection belongs to P1-04. The pipeline is not a live consumer API, a social recommendation model or a warehouse. The first real catalog uses one eligible release for one city, with 20–50 useful places rather than harvesting the entire country. Synthetic fixtures are separate, versioned and labeled; they can exercise all commands before real-source admission. Current license, access and exact data quality remain to be checked. Do not scrape social accounts or use other people's private trip records as seed posts. Owner's own travel knowledge may inspire original editorial guides, without claiming current factual verification.

```mermaid
flowchart LR
    S[Allowed bounded source or fixture] --> R[Raw release plus manifest]
    R --> N[Normalize and map eligible fields]
    N --> D[Resolve identity and quarantine]
    D --> Q[Quality rights and references]
    Q --> C[Staged catalog release]
    C --> P[Reviewed atomic publication]
    Q --> X[Rejected rows and reason counts]
    P --> A[Shared client catalog or admitted cloud projection]
```

| Stage | Input / output | Required control |
| --- | --- | --- |
| Acquire | Exact source release/subset, retrieved date, checksum, minimal license/terms record | Obtain data only through permitted method, filter geographically before large downloads where supported. No paid API keys. Stop if rights/account uncertain. |
| Stage | Read-only allowed raw files + source manifest; separate fixture directory | No unrestricted copy of forbidden raw provider payload; no secrets or private data in repo. Bound decompression and disk. |
| Normalize | Consistent Place/source/fact candidate schema | Unicode NFC original labels, normalized search alias separate; paired WGS84 coords, units, dates, explicit unknowns, source namespace. Preserve provenance; reject invalid coordinate/range/type. |
| Resolve | Internal place IDs, alias links, ambiguous candidates | Exact namespace/ID match first. Proximity/name similarity only suggests match; manual review for ambiguity, never silently merge distinct venues. Use stable internal mapping release-to-release. |
| Validate | Eligible accepted rows, rejected/quarantined rows with reason codes, quality summary | Field/operation rights, unique IDs, source refs, guide order, fact type/context, missing/duplicate, no private or unsupported fields. |
| Curate | 1–2 original guides and selected eligible place refs | Ordered relative days, no invented actual booking, optional suggestions. Mark synthetic vs editorial vs verified assertion. |
| Publish | Immutable artifact + manifest + checksum + release pointer | Validate complete staging before atomic local promotion; cloud copy of compact approved projection only if admitted. Preserve previous eligible release on failure. |
| Refresh / withdraw | New source release or restriction | Review diff, identity and rights; update policy/availability separately, invalidate affected facts; no cascade edit into existing private Trip. |

Local project file layout candidate: `data/fixtures/`, `data/raw/<source>/<release>/` (ignored from git if large/restricted), `data/staging/`, `data/quarantine/`, `data/releases/<release>/`, `data/manifests/`, `data/reports/`. Use one local operator command or documented sequence; no Airflow, Kafka, Spark, scheduled scraping, cloud warehouse or multi-service orchestration. Catalog output may be JSON/JSONL with a schema, SQLite bundle or compact typed manifest plus records depending on selected client. No duplicate canonical catalog maintained separately by Flutter and web; same release ID and digest consumed by both. For cloud candidate, stage immutable bounded docs invisible until valid; atomic active pointer + explicit status gates on reads. If Firestore query cannot filter by active release safely, use release-scoped paths or bundled local catalog; do not expose incomplete release. Operator uploads only approved structured projections, not raw downloads, secrets or local personal trips. No auto-publish on refresh.

### 10.2 Data quality and rerun evidence

| ID | Proposed check | Evidence |
| --- | --- | --- |
| PDQ-01 | Required IDs, types, ownership and keys unique; no orphan references | Schema report and negative fixtures; D10 DQ-01/02. |
| PDQ-02 | Raw/accepted/quarantine counts reconcile at the declared grain; duplicates accounted for explicitly | Run manifest; no discarded rows hidden, DQ-03. |
| PDQ-03 | Ambiguous identity or conflicting facts retained unresolved or manually adjudicated | Review log, source pair, reason; DQ-04. |
| PDQ-04 | All admitted fields have source/rights/attribution; unlicensed or unknown fields denied | Field allowlist test and policy record; DQ-05, DAT-01/17. |
| PDQ-05 | Catalog release order/refs valid and deterministic across clean rerun with same inputs/config | Canonical normalized hash excluding run timestamp, row counts, version; DQ-06. |
| PDQ-06 | Failed ingest/withdrawal cannot corrupt prior eligible catalog or mutate unrelated personal edits | Negative import/rights race, old/new release diff; DQ-07. |
| PDQ-07 | Social fixture relations, owner IDs, parent refs, synthetic labels and asset manifest valid; no real person/private payload | Fixture seed validation; SOC-01/07. |

Use exact input row grain for reconciliation: `input rows = accepted rows + quarantined rows + deliberately deduplicated rows`, mutually exclusive final dispositions; if one raw row produces several normalized facts, report separate transformed-record count, not a misleading equality across different grains. No benchmark success claimed. Log source version, code/config version, command, counts, failure reasons, elapsed time, peak memory/disk, output digest, reviewer decision; avoid retaining raw restricted data in logs. Separate release content digest from run metadata. Publication requires all mandatory integrity checks pass; unknown eligibility fails or excludes that field explicitly. Initial dataset choices D08/D09 are candidates; do not pick a provider because it is free without verifying release/access/rights. No API call made here. Keep old releases only while rights and disk policy allow; current pointers and suppression checked before restore/use.

## 11. Synthetic fixture and sample records

The following JSON is an illustrative logical fixture, not production schema, real POI data or application code. Names are invented. No actual image attached or downloaded. All times and IDs are illustrative, and example fact is UNKNOWN. The fixture demonstrates one source version, one independent trip, one post attachment and private/public distinction. Platform-specific serialization and real auth UID mapping remain open. A complete runnable seed will be created after engineering entry; this is a specification sample, not test evidence.

```json
{
  "environment": "local-fixture",
  "schemaVersion": 1,
  "profiles": [
    {"id":"profile_a","principalId":"actor_a","displayName":"Mika (demo)","state":"ACTIVE"},
    {"id":"profile_b","principalId":"actor_b","displayName":"Noor (demo)","state":"ACTIVE"},
    {"id":"profile_c","principalId":"actor_c","displayName":"Ren (demo)","state":"ACTIVE"}
  ],
  "sources": [{"id":"src_demo_1","kind":"SYNTHETIC","release":"fixture_1","rights":"TEST_ONLY"}],
  "places": [
    {"id":"place_walk","name":"Example Riverside Walk","destinationId":"demo_city","sourceId":"src_demo_1"},
    {"id":"place_gallery","name":"Example Gallery","destinationId":"demo_city","sourceId":"src_demo_1"}
  ],
  "facts": [{"id":"fact_hours_demo","subjectId":"place_gallery","type":"OPENING_WINDOW","value":null,"evidenceKind":"UNKNOWN","sourceId":"src_demo_1"}],
  "guides": [{"id":"guide_demo","currentVersionId":"gv_1","state":"PUBLISHED"}],
  "guideVersions": [{"id":"gv_1","guideId":"guide_demo","days":[{"id":"gd_1","ordinal":1,"items":[{"id":"gi_1","ordinal":1,"placeId":"place_walk","title":"Riverside walk","timeBasis":"UNSCHEDULED"}]}],"sourceId":"src_demo_1"}],
  "tripMeta": [{"id":"trip_a","ownerId":"actor_a","lifecycle":"OPEN","revision":1,"origin":{"kind":"GUIDE_VERSION","id":"gv_1"}}],
  "tripPlans": [{"id":"trip_a","revision":1,"timingMode":"DATED","zoneId":"Asia/Kuala_Lumpur","days":[{"id":"td_a1","ordinal":1,"date":"2026-12-03","items":[{"id":"ti_a1","ordinal":1,"placeId":"place_walk","title":"Riverside walk","timeBasis":"FLEXIBLE_LOCAL","start":"09:00","end":"10:00"},{"id":"ti_a2","ordinal":2,"placeId":"place_gallery","title":"Evening commitment","timeBasis":"FIXED_LOCAL","anchor":{"date":"2026-12-03","time":"20:00","zoneId":"Asia/Kuala_Lumpur"},"durationMinutes":null,"factRefs":["fact_hours_demo"]}]}],"unscheduled":[]}],
  "tripPrivate": [{"tripId":"trip_a","revision":1,"notes":[{"itemId":"ti_a2","text":"Synthetic private note; must never be projected"}]}],
  "grants": [{"tripId":"trip_a","recipient":"actor_b","role":"VIEW","state":"ACTIVE","expiresAt":"2026-12-04T12:00:00Z"}],
  "posts": [{"id":"post_a","authorProfileId":"profile_a","state":"PUBLISHED","audience":"SANDBOX","revision":1,"currentVersionId":"pv_a1","publishedAt":"2026-11-30T08:00:00Z"}],
  "postVersions": [{"id":"pv_a1","postId":"post_a","body":"A synthetic walk idea for the demo.","attachments":[{"id":"att_a1","kind":"PLACE","targetId":"place_walk"},{"id":"att_a2","kind":"ITINERARY_TEMPLATE","targetId":"tpl_a1"}],"media":[]}],
  "templates": [{"id":"tpl_a1","postVersionId":"pv_a1","days":[{"id":"tpl_d1","ordinal":1,"items":[{"id":"tpl_i1","ordinal":1,"placeId":"place_walk","title":"Riverside walk","timeBasis":"UNSCHEDULED"}]}],"rights":"TEST_ONLY"}],
  "bookmarks": [{"ownerId":"actor_c","targetKind":"POST","targetId":"post_a"}],
  "reactions": [],
  "follows": [],
  "comments": []
}
```

Expected behavior for the synthetic scenario (NOT_RUN): actor B may view the live plan at an authority test clock before expiry, not notes; actor C may see the post and copy eligible template to a new private trip with its own IDs, not read trip_a. On actor A editing R1 → R2, an old prepared R1 owner package remains a labeled R1 copy; a B stale write is denied even if they are a viewer; A's stale second-device write conflicts. Removing post_a denies template reads and later reuse; existing independent C trip remains subject to fixture rights policy. Synthetic source withdrawal test can deliberately mark copied field denied and verify removal of that field without erasing C's own edits. Fixture grant expiry is evaluated against a controlled clock, not today's real time. Do not show synthetic data as actual travel advice.

## 12. Zero-cost capacity and recovery

### 12.1 Firestore usage envelope (illustrative, not measured)

Assume a single private project and at most three admitted sandbox users. A modest one-device session model: 8 feed page loads × 20 headers = 160 reads/day; 12 detail opens × up to 4 docs = 48; 10 trip opens × up to 3 docs = 30; 20 miscellaneous profile/bookmark/catalog lookup reads; 10 plan saves × 4 writes = 40; 20 social commands × 2 writes = 40. Base 258 reads and 80 writes/day/device. Three equally active devices = 774 base reads and 240 writes/day before extra rule/index/transaction/retry reads, missing-query minimums and sync refresh. At an illustrative planning multiplier of 3 on base reads/writes, 2,322 reads and 720 writes/day, still below published quota, but NOT guaranteed or a cap. Deletes separate; test actual operations and counters. More than three devices, wide listeners, high-volume rule reads, repeated query refresh, or oversized plans can change cost. Storage planning sample 50 plan envelopes at cap 256 KiB = 12.5 MiB payload excluding private docs/indexes/receipts; 30 post/template versions at 128 KiB = 3.75 MiB. At 10 full plan opens/day × 256 KiB × 30 days ≈ 75 MiB per device before private docs, metadata and other reads. Use quota dashboard and actual accounting, including bandwidth/indexes/metadata. Never extrapolate as a bill or claim zero actual charges.

Internal proposed soft ceiling: no more than 5,000 reads/day, 2,000 writes/day, 1,000 deletes/day, 100 MiB estimated database and 1 GiB monthly outbound for admitted experiment, with explicit stop/review if usage cannot be measured. These are deliberately below free quota, not enforceable provider billing caps. Spark only, no billing linkage, no paid backups/restore/TTL, no Cloud Storage/Functions, no public hosting. No new account solely to evade quota. No background polling or quota exhaustion simulation in real service; simulate locally. If external service is unavailable or cap exceeded, pause sync and show last eligible prepared plan. No hidden replacement provider. Development/fixture mode must run without external runtime requests after setup. Real cloud requests require explicit owner consent, allowlisted endpoints and current plan verification. Update no-cost evidence before and after optional experiments. D09 BUD-01–10 and D10 ZG-01–06 carry forward; ZG-02 applies to local fixture/prepared read, and separately verified cloud endpoints under ZG-05 for PRIVATE_SYNC. An account plan page is not a hard-denial proof.

### 12.2 Retention, deletion and backup policy candidates

Minimize identity, location, media and private notes; no real personal data until device protection, consent, retention and recovery gates reviewed. No public analytics. Local logs only minimal operation kind/error code, timestamps, anonymized fixture IDs where appropriate; no raw private payload or tokens. Proposed private sandbox cleanup: remove canceled drafts/temp downloads immediately when safe; clear app-controlled session/cache/snapshot on sign-out or local removal; delete owner-removed content from active views immediately at logical state change; physical cleanup in bounded verified operator action. Firestore parent deletion does not delete child collections [E20]. Maintain tombstone/suppression gate before cleanup so old paths do not expose children, stale bookmarks or historical versions. Do not delete sole current source of suppression authority. Exact retention duration for receipts, backups, tombstones, old post versions and actual personal data remains open; 30-day retry window proposal is not an approved legal retention promise. Avoid retaining old private content solely for debugging. Do not claim deleted until cleanup confirmed; state logical unavailable versus physical cleanup pending separately. A remote disconnected device cannot be guaranteed wiped. No persistent Viewer package. Comment removal, author/profile suppression and media deletion must not leave sensitive metadata via lists/counts. Account deletion workflow needs explicit handling across owned trips, grants, posts, comments, reactions/follows/bookmarks, media, device copies and identity; not equivalent to deleting Firebase auth user. Until defined and tested, real-data admission remains blocked.

Local backup candidate: trusted operator exports eligible application-level logical records (not managed paid Firestore backup/export assumptions) with environment/version manifest and consistent authority revision; local fixture backup and owner-approved real backup separate. Do not export private data to public repo/other app. Validate restore into isolated store, compare with current authoritative deletion/restriction/operation epoch record, revoke invalid grants, reject stale writes, suppress removed posts/templates/media and restricted fields, validate counts/refs/checksums, then promote after approval. If current suppression/rights state missing or uncertain, hold restore; do not resurrect from old snapshot. Actual cloud export method must be tested within quota and consistent read/freeze strategy; app-level export is maintenance, not FE-31 user export. Device snapshot alone is not backup. Same-disk copy protects some logic errors, not disk loss. Existing independent backup medium, cadence, RPO/RTO and actual restore time are unknown. Do not ingest sole-copy irreplaceable data before recovery proof. D11 RB-05/06, AX-10, DAT-12, ZT-13 govern. No paid backup service.

## 13. Acceptance contracts and traceability

All scenarios below are NOT_RUN. They supplement rather than renumber the 72 AS/AX/DAT/ZT parent scenarios and 16 UAT + 12 SUAT. P1-05 must classify every inherited scenario under actual selected topology (RUN, CONDITIONAL, SAFE ABSENCE with evidence), not silently drop a control. New tests are data/authority focused and intentionally combine related UX cases. Counts are specifications, not passing tests. A negative test is valuable: prove absence of a prohibited behavior rather than simulate a feature. Test with three distinct identities including outsider/disabled, controlled time, exact versions and malicious direct request cases in local fixture/emulator. Actual cloud smoke only with separately admitted account and synthetic data, no quota stress. Actual target phone required for portable proof.

| ID | Given / action | Expected acceptance | Trace |
| --- | --- | --- | --- |
| DC-01 | Browse four surfaces and same Place/Post | Same typed IDs, different read models, no duplicate record or mutation | SOC-01/03; SUAT-01; INV-01 |
| DC-02 | Save/unsave post/place/guide twice and retry | One private edge; target and trip unchanged; unavailable target neutral | SOC-04; SUAT-02; INV-15 |
| DC-03 | Add existing Place twice; cancel or choose separate visit | Explicit duplicate advisory; intentional fresh item, no orphan; cancel unchanged | SOC-05; SUAT-03; AS-08/18; INV-06/16 |
| DC-04 | Copy exact guide/template from two actors | Private independent IDs, authorized fields, no grants or private origin leak | SOC-03/06; SUAT-04; UAT-02; AS-03/04; INV-02/03/13 |
| DC-05 | Publish newer source or restrict during copy | No silent substitution/overwrite; current rights rechecked at commit | SUAT-04; UAT-03; AS-05/06; AX-03; DAT-03; INV-04/05 |
| DC-06 | Redate fixed event; missing duration; adjacent interval | Preserve anchor or explicit resolution; unknown distinct; half-open overlap | UAT-04/05; AS-07/09–12; AX-07/08; INV-07–10 |
| DC-07 | Trip → Post preview; cancel, retry publish, inspect document | Separate sanitized immutable projection; no private IDs/notes/dates/grants; one post | SOC-02/06; SUAT-05; INV-18; AS-24 |
| DC-08 | Member follows author, guesses trip/child/version/media path | Deny private trip, old version and unauthorized media; neutral errors | SOC-07; SUAT-06; AS-14; AX-06; INV-11/13 |
| DC-09 | Grant viewer, exact expiry, revoke/close, attempt write | Only intended current projection; no write; future reads denied incl child/list | UAT-12; AS-14/15/19/23; AX-04/05; INV-11/12 |
| DC-10 | Edit/remove Post; old saved ref; prior template copy | No author impersonation; old ref denied; lawful independent copy preserved | SOC-07; SUAT-07; AX-10/12; INV-05 |
| DC-11 | Two devices same revision, transaction retry, different day edits | One commit; stale conflict; review/reapply new op; no automatic overwrite | UAT-10; SUAT-09; AS-17; INV-14 |
| DC-12 | Lose response; same op key, changed payload, deleted target, expired horizon | Reconcile once; changed digest denied; no resurrection, safe denial beyond horizon | AS-03/16; AX-01/02; INV-15 |
| DC-13 | Submit after network failure; cancel before/after send | No false saved; definite vs unknown; no false rollback; preserve confirmed state | FE-26; AS-16/18; INV-16/17 |
| DC-14 | Prepare actual phone, laptop off, airplane mode, kill/restart | Every required day/item/reference readable; snapshot timestamp/revision honest | FE-29; UAT-06/07; SUAT-08; AS-20/21 |
| DC-15 | Interrupted prepare, disk full, invalid checksum, no package | Prior valid package survives; unprepared unavailable; no partial ready flag | UAT-08; AS-20; ZT resource controls; INV-17/19 |
| DC-16 | Sign-out/switch, offline Viewer, reconnect after restriction | No next-account disclosure; viewer live-only; owner snapshot suppression when online | AX-11; DAT-10/15; UAT-08/12; INV-19 |
| DC-17 | Synthetic unknown fact, source correction and plan title edit | Unknown/stale status and check invalidation; personal revision not overwritten | AX-08/09; DAT-05–07/11; INV-09/10 |
| DC-18 | Direct malicious request with extra keys/role/revision/receipt | Server/local authority denial; no hidden-field disclosure; invalid broad query denied | SOC-07; INV-11/14; D11 RB-03/05 |
| DC-19 | Optional reactions/follow/comment duplicate or removed parent | Own edge only, bounded authorized read, parent gate, no access grant; if deferred safe absence | SOC-08–10; SUAT-10 |
| DC-20 | Import invalid coords, duplicates, unknown rights, dangling guide item | Quarantine and reconciled counts; no publish of bad release | PDQ-01–06; DAT-01/04/17; D10 DQ |
| DC-21 | Same input/config rerun, then source withdrawal | Deterministic eligible output; prior release safe; restricted fields suppressed | PDQ-05/06; DAT-03/11/12; INV-05 |
| DC-22 | Load seeded post without network or image | Eligible bundled image or fallback; no remote dependency; no invented picture | SOC-02; UAT-11; SUAT-08/12; INV-17 |
| DC-23 | Optional private object upload/read other actor, remove post/object, expiry | RLS denial across identities, no public URL, correct stage/cleanup or safe absence | SOC-07; SUAT-06/07; DAT-09; RB-05 |
| DC-24 | Simulated quota/pause; no billing; network audit | No paid upgrade, bounded retries, snapshot remains; no hidden network in local mode | UAT-15; SUAT-12; BUD-01–10; ZG-01–06; DAT-16 |
| DC-25 | Restore old data after deletion/revocation | Isolated restore and current suppression check; no resurrected trip/post/child/media/grant | UAT-16; AX-10; DAT-12; ZT-13; RB-06 |
| DC-26 | Firestore direct mode: atomic multi-doc command, index/query and rule-call budget | Receipt and revision consistent; no half-state; actual production limits/indexes validated with synthetic smoke or cloud remains disabled | E03–08; INV-14/15; UAT-09/10 |
| DC-27 | Clean local rebuild + measured device/host footprint, caps and payload rejection | Deterministic seed/import, no unsupported size/permission claim; compare D09/D10 thresholds | PDQ-05; UAT-14; RB-02/09; ZG-04 |
| DC-28 | Same approved metadata on web and phone; update from each, no laptop dependency | If sync admitted, same authoritative revision after confirmation; no claim for fixture mode; actual phone prepared read proven separately | UAT-09; SUAT-09; SF-03/04; G5 portable extension |

Run evidence contract: scenario ID, code/build/schema version, fixture manifest digest, environment, actor/clock, preconditions, actual observations and expected result, status PASS/FAIL/BLOCKED/NOT_RUN, reason and artifact reference, no private payload in logs. All applicable critical controls must pass before corresponding real feature/data admission. Optional features not admitted have tested safe absence; no empty test denominator declared 100%. P1-05 retains D10 DoD and D11 release blockers with portability/social delta, including resource, no-cost, privacy, backup and actual user utility. No empirical market validation requirement.

## 14. Minimal build sequence and P1-04 decisions

| Milestone | Deliverable | Gate before next step |
| --- | --- | --- |
| A — Local domain fixture | One local authority, profiles/catalog, shared schema, four read models, synthetic records | DC-01/02/20; no external runtime. No public feed. |
| B — Private planning | Guide/post/place → independent Trip; dates/order, revision and checks | DC-03–06/11–13/17, G5 partial only. |
| C — Mobile prepared read | Device package staging/validation, Today cold start, sign-out | DC-14–16/22/27 on supported device. |
| D — Social publication + live share | Sanitized templates, feed/profile/composer, permission, lifecycle, controlled local grant | DC-07–10/18/25; G5 requires actual guide copy/edit/share evidence. |
| E — Optional private sync | Emulator then approved Spark synthetic smoke, web ↔ phone | DC-11/12/18/24/26/28; no actual private data until consent/recovery. |
| F — Optional media and engagement | Bundled assets first; if need approved private storage experiment, optional reactions/follows/comments | DC-19/23/24; keep text fallback and no-cost controls. |

Implementation order is proposed; no code or account provision. Apply authorization, rights and operation controls from the first relevant command; do not defer them until D/E. P1-04 selects supported client and storage with real machine/device availability, not by framework popularity. P1-05 makes one executable handoff, reconciles SOC/FE priorities, acceptance and D12 unresolved gates; avoid another large research cycle.

| Decision ID | Recommendation / unresolved question | Status / proof needed |
| --- | --- | --- |
| DD-01 | Shared logical model, one authority per mode; bounded aggregate plan plus owner-private extension | Proposed. Compare actual rule feasibility and local transaction support. |
| DD-02 | Firestore Standard Spark + Auth + Emulator, direct-client only where invariant enforcement proven | Candidate; verify no-billing actual entitlement, region/privacy, auth method, rules and indices. If cannot enforce, retain local path or redesign. |
| DD-03 | Offline read only, app-controlled owner package; no persistent Viewer cache | Proposed scope consistent with PRD; actual supported phone/OS/browser tests. |
| DD-04 | Flutter mobile established; Flutter Web vs separate web, compatible local storage choice | Open. Check iOS build environment, PWA limitations and accessibility. |
| DD-05 | Trip/post revision and actor-scoped command receipts; explicit retry epoch/horizon | Proposed. Define retention and cleanup, prevent expired-key resurrection. |
| DD-06 | Sandbox audience, no public signup/data access, sanitized immutable template | Proposed contract; prove current read authorization and bounded copy/publish. |
| DD-07 | Bundled/owner-local media now; Supabase Free private owner-only experiment later | Candidate. Cross-service access proof and no-card account required; not a production media decision. |
| DD-08 | Eligible bounded original/open catalog, one local batch importer | Proposed. Select actual city/source/license release, measure host capacity. |
| DD-09 | Retention/suppression/backup and device session protection | Open real-data blocker; decide cadence, RPO/RTO, independent medium, cleanup. |
| DD-10 | Approve exact feature scope, resource caps and social optionality | Open; P1-05/owner. No visual design lock. |

**Exit record:** P1-03 specification drafted; no implementation, SQL DDL, Firestore ruleset, Firebase/Supabase project, dataset ingest, image upload, performance result, cost invoice, production access or release approval produced. Social features are proposals scoped to the private sandbox; existing owner constraints and G5 remain. All source-derived material stays distinct from proposed schema and synthetic examples. Earlier files unchanged.

## 15. External source register

Reviewed official pages on 2026-11-30 for current service features/quotas. These are public documentation, not actual account entitlements, legal clearance or measured performance. Recheck at account admission; use exact product/version/plan terms. No external asset copied into this file. Sources below provide verification links; earlier data licensing research is inherited from D08, not a fresh all-provider legal audit.

| Ref | Official source | Used for |
| --- | --- | --- |
| E01 | [Firestore data model](https://firebase.google.com/docs/firestore/data-model) | Document/collection structure. |
| E02 | [Understand Firestore billing](https://firebase.google.com/docs/firestore/pricing) | Standard free quota, billed features, usage categories. |
| E03 | [Firestore usage and limits](https://firebase.google.com/docs/firestore/quotas) | Document/request/rule limits. |
| E04 | [Firestore transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions) | Atomicity, retry, offline and getAfter limits. |
| E05 | [Securely query data](https://firebase.google.com/docs/firestore/security/rules-query) | Query authorization and Admin bypass. |
| E06 | [Control access to specific fields](https://firebase.google.com/docs/firestore/security/rules-fields) | Full document reads, allowlist and nested type limits. |
| E07 | [Access data offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline) | Active cache, stale/offline and last-write-wins limitations. |
| E08 | [Connect to Firestore Emulator](https://firebase.google.com/docs/emulator-suite/connect_firestore) | Demo project isolation, limits/index differences. |
| E09 | [Firebase Cloud Storage billing changes](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) | Blaze requirement; excluded on Spark. |
| E10 | [Supabase pricing](https://supabase.com/pricing) | Free storage, egress and database allowance. |
| E11 | [Supabase Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) | Inactivity pause and restore boundary. |
| E12 | [Supabase Firebase third-party auth](https://supabase.com/docs/guides/auth/third-party/firebase-auth) | Firebase integration, authenticated role claim. |
| E13 | [Supabase storage access control](https://supabase.com/docs/guides/storage/security/access-control); [bucket access model](https://supabase.com/docs/guides/storage/buckets/fundamentals) | RLS, private bucket, signed URL limitations. |
| E14 | [Supabase file limits](https://supabase.com/docs/guides/storage/uploads/file-limits) | 50 MB free maximum and bucket restrictions. |
| E15 | [Cloudinary pricing](https://cloudinary.com/pricing) | Free plan, credits, no card advertised. |
| E16 | [Cloudinary media access control](https://cloudinary.com/documentation/control_access_to_media) | Signed delivery and server secret needs. |
| E17 | [Cloudinary access-controlled media section](https://cloudinary.com/documentation/control_access_to_media#access_controlled_media_assets) | Token/cookie premium restriction; verify plan entitlement before use. |
| E18 | [Cloudflare R2 getting started](https://developers.cloudflare.com/r2/get-started/) | Subscription/checkout. |
| E19 | [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/) | Metered storage/operations, free allowance not hard cap. |
| E20 | [Firestore delete data](https://firebase.google.com/docs/firestore/manage-data/delete-data) | Parent deletion does not delete subcollections. |
| E21 | [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans); [Firebase pricing](https://firebase.google.com/pricing/) | Spark versus Blaze and auth/service constraints. |
| E22 | [Firestore Rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions) | Rule-dependent reads and access limits. |
| E23 | [Firestore Rules emulator setup](https://firebase.google.com/docs/rules/emulator-setup) | Local rule testing. |

## Appendix A. Internal source manifest and document-level QA

Direct review in this turn: P1-01 and P1-02 v0.2 (owner overlay, scope, social contracts, flows, offline and acceptance), P1-02 v0.1 §§5,7–8 (compatible portable behavior and acceptance), D06 §§3,6,7,10–12 (entity, authority, timing and mutation), D07 §§2–3, D08 §§1.3,2,3,5 and DAT registry, D09 BUD register, D10 data quality, scope/invariant and acceptance register, D11 privacy/recovery sections, D12 governance/resource/security baseline, ADD01 and Foundation G5/TRIP-001/002. Earlier D01–D05 remain inherited through these reviewed contracts; no claim of rereading every line of all historical research. Internal source links below preserve exact snapshot identity; checksum of a source proves file identity, not accuracy or approval. All predecessors remain unmodified. The review is bounded to domain/data decisions relevant to P1-03, not a new Phase 0 audit.

| Source snapshot | SHA-256 |
| --- | --- |
| [TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md) | `f117a84d803f251baf2bf1397099aa5fb33e38d9d3926cc74f5c38fb4b9195b8` |
| [TRIP-D01_Product_Charter_v0.1.md](TRIP-D01_Product_Charter_v0.1.md) | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| [TRIP-D02_Market_Competitor_Research_v0.1.md](TRIP-D02_Market_Competitor_Research_v0.1.md) | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| [TRIP-D03_Target_Users_and_Personas_v0.1.md](TRIP-D03_Target_Users_and_Personas_v0.1.md) | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| [TRIP-D04_User_Problems_and_JTBD_v0.1.md](TRIP-D04_User_Problems_and_JTBD_v0.1.md) | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| [TRIP-D05_Travel_Journey_Mapping_v0.1.md](TRIP-D05_Travel_Journey_Mapping_v0.1.md) | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| [TRIP-D06_Living_Guide_Product_Model_v0.1.md](TRIP-D06_Living_Guide_Product_Model_v0.1.md) | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| [TRIP-D07_Feature_Architecture_v0.1.md](TRIP-D07_Feature_Architecture_v0.1.md) | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |
| [TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md](TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md) | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` |
| [TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md](TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md) | `52b4cd84031fdb3cdd5626ef0b6b3837deb21c6fb200b3f0ff1a9181f8a01284` |
| [TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md](TRIP-D10_MVP_Scope_and_Success_Criteria_v0.1.md) | `72c53dc9340b5c33b6e3b229d9761297244fd93e301335d23f98620ce1023cd6` |
| [TRIP-D11_Risk_Assessment_v0.1.md](TRIP-D11_Risk_Assessment_v0.1.md) | `848fbd16e361315d58404891f51ecdbf7ff873cb6f362f10acff3693ba9f158c` |
| [TRIP-D12_Phase_0_Review_and_Approval_v0.1.md](TRIP-D12_Phase_0_Review_and_Approval_v0.1.md) | `5f4e9f525224b800c69f5793c6f19e361b628394ba81f72dbf7c744fa8bcaff7` |
| [TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md](TRIP-P1-01_Owner_Decision_and_Portable_Baseline_v0.1.md) | `e2dd866e893a487c0c6e96cd1af39307f74626d8b166e32ba303e7b5f10f0df2` |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.1.md) | `845ad896cc81164835679d1ddc24adb3a72f3200526ff0e66b1d45c79fd18115` |
| [TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md](TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md) | `8eef18bf71315f277ba9c03dd12f32c0ee4bcebe472620ebbab117b3f989a97a` |
| [phucs-ecosystem-foundation-v0.1.md](phucs-ecosystem-foundation-v0.1.md) | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |

Document QA checks structure, exact file references, ID coverage, JSON example parsing and illustrative arithmetic. Mermaid is supplied as source; target rendering has not been verified. No code or acceptance scenario executed.
