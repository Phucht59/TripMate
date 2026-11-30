# TripMate | Data Sources, Licensing & API Feasibility

| Field | Value |
| --- | --- |
| Artifact | TRIP-D08 |
| Version | 0.1 |
| Research date | 2026-11-29 |
| Phase | 0 — Product Discovery |
| Status | Desk research and proposed feasibility specification; source-specific rights approval, commercial terms, API tests and fieldwork pending |
| Inputs | Ecosystem Foundation v0.1; TRIP-D01–D07 v0.1 |
| Decision owner | Proposed product owner, with content/rights, privacy and engineering review before release |
| Downstream | D09 Business Model Exploration; D10 MVP Scope & Success Criteria; D11 Risk Assessment; D12 Phase 0 Review |

## Executive summary

TripMate's core value is an independently editable personal trip instantiated from a reusable guide. A provider's ability to return useful place information is not a license to create a permanent, reusable guide corpus. The first feasibility decision is therefore about **rights-cleared durable content versus restricted live enrichment**, not which map looks best or has the lowest per-call rate.

An original/rights-cleared, bounded guide corpus with separately licensed place references and a text-first planning workflow is the strongest candidate for a low-dependency feasibility study. Foursquare OS Places (Apache 2.0), Overture Places (source-specific permissive licenses), OpenStreetMap (ODbL), Wikidata structured data (CC0), and explicitly licensed public datasets are credible candidates for durable reference data; each requires its own provenance and redistribution analysis. The Singapore Tourism Board Tourist Attractions dataset is a concrete pilot candidate, but its historical records and linked imagery require independent freshness and rights review. Google Places, Mapbox Search Box and commercial HERE/Foursquare responses must not be copied into durable guides merely because their API can display the information. Mapbox permanent geocoding and MapTiler search-result export permissions are narrower than unrestricted redistribution. [S01–S43, S51–S52]

For an illustrative 1,000 active planners/month, a Google pay-as-you-go live-enrichment scenario using the specified web map, search, detail, hours, geocode and basic route calls costs approximately USD 62.66/month in the listed SKU charges. At 10,000 active planners, the same usage assumptions yield USD 2,425.10/month. These are conditional simulations, not observed bills, forecasts or complete operating costs. The number and tier of place-detail requests, especially hours, and route-matrix elements materially change the bill. A rights-cleared text-first variant can incur zero third-party live API calls, but content labor, hosting, data preparation and compliance still cost money. [S04–S08]

**Recommendation for review:** investigate a small lawful reference corpus and independent editorial content first; evaluate optional map rendering and navigation handoff separately; promote live external checks only where source, operations, applicability, license, measured local quality, privacy and budget gates are satisfied. No provider, technology stack, MVP, release date, or commercial plan is approved here. No credentials, vendor agreement, downloaded datasets, actual API response measurements or user research were obtained in this task.

## 1. Evidence, authority and inherited constraints

### 1.1 Source reconciliation

All seven predecessor Markdown files and the Foundation were opened directly in the project workspace; relevant sections, IDs and handoff requirements were inspected. The source manifest at the end identifies exact versions. Earlier competitor findings and proposed persona needs are inherited secondary evidence or hypotheses, not newly verified demand.

| Input | Relevant contribution | Implication for D08 |
| --- | --- | --- |
| Foundation §5, §7 | Independent trip copy, isolated product data, reusable standards | No shared provider data pool across TripMate/OpsLens/Vision by default |
| D01 §5–9 | Guide-to-trip, personal control, trustworthy information, maps subject to feasibility | Guide source rights and personal plan integrity outrank optional enrichment |
| D02 §5.3, §7–9 | Four-guide candidate, market alternatives, structured preview, practical planning and source trust | Compare actual alternatives; quantify content operations; do not equate a map API with product differentiation |
| D03 §4, §6, §9 | H04 uncertainty, H08 local context, H10 retrieval/fallback, H12 sustainable supply; G-E feasibility | Test actual need and accessibility before promoting external checks or offline |
| D04 §6, §10–11 | O-09 local context, O-12 retrieval, O-16 lawful supply; SG-03 feasibility gate | Missing facts and gaps in supply must be measured, not hidden by generated content |
| D05 §7–9, §12 | EC and service blueprint; journey recovery and curator lane | Handle missing, stale and restricted facts and provider failure without losing the plan |
| D06 §5.2–5.3, §8–11, §12–13 | Deny-by-default copy, orthogonal fact statuses, source withdrawal, checks, privacy | Rights at field/operation level, context invalidation, no automatic overwrite, no unsupported feasibility |
| D07 §3–4, §7–10 | FE-05–09,15–18,25,29–31, R-01/03/06/08, FD-02/03/10/11 | Select legal source pathways and safe absence; keep provider independent of core write/read |

### 1.2 Evidence labels and scope

- **DOC:** explicit statement in official provider documentation, license or price list reviewed during this task. Public pages can change; the applicable signed terms, billing country, product, API version, account and order govern actual use.
- **INH:** requirement or proposal carried from a predecessor. D06/D07 drafts remain subject to D12 approval.
- **PROP:** proposed TripMate policy, benchmark, operating design or decision; not an adopted commercial/legal conclusion.
- **CALC:** arithmetic based on stated hypothetical usage and public prices. No measured cost or capacity.
- **OPEN:** unverified right, quota, price, availability, data quality, legal obligation or implementation. Default: do not enable the affected operation until resolved.
- **NOT_RUN:** live API, field coverage, privacy or product acceptance test not executed.

Research date is the date of retrieval/review, not a guarantee that every crawled page was published or revised that day. Some official pages returned older cached representations or conflicting marketing and technical descriptions; use the explicit pricing and service-specific pages for the modeled facts, and recheck the effective version in the account before integration. This is product feasibility research, not legal advice, a negotiated data license or procurement approval. No PDF-based legal interpretation is relied on; official legal register metadata establishes only identity/effective date of the Vietnamese law and decree.

### 1.3 The decision unit: source × field × operation × context

A provider may have several incompatible products. The permission to fetch a result is separate from permission to render it on a particular map, to cache it for a single user, to index or aggregate it, to reuse it for multiple people, to create a derivative, to persist a reference, to embed it in a guide/trip, to share or export it, or to train a model. Do not grant rights by brand name, by public visibility, by changing the field name, by hashing a payload, by paraphrasing a restricted result or by combining it with an open dataset. Terms that differ by billing address or negotiated agreement are release gates.

## 2. Data requirements and feasibility classes

| ID | Data class / examples | D06 binding | Required minimum / absence behavior | D07 dependency |
| --- | --- | --- | --- | --- |
| DR-01 | Original title, editorial activity, optionality, day order | GuideVersion / GuideItem, Trip / ItineraryItem | Durable lawful copy; new identities; attribution where required | FE-05–10,12 |
| DR-02 | Internal Place identity, alternate names, country/city/category | Place / provider reference | Allowed name or manually entered text; unresolved identity is explicit | FE-08/09/15/25 |
| DR-03 | Public venue address, coordinate, entrance precision | Place / LOCATION_REFERENCE | Only eligible precision/context, explicit no pin when ambiguous | FE-15/25 |
| DR-04 | Regular and special opening windows, closure, last admission | Fact / OPENING_WINDOW / AVAILABILITY | Unknown/recheck if missing or inapplicable; no assumed opening | FE-15–18 |
| DR-05 | Travel time, distance, route, mode and temporal context | Fact / TRAVEL_TIME, CheckResult CH-04 | Optional estimate; unknown if unavailable; no straight-line substitution | FE-17/18/25 |
| DR-06 | Estimated activity duration and indicative cost | Fact / DURATION / PRICE or editorial suggestion | Unit, basis, date, native currency, range; not reservation or live quote | FE-09/13/15 |
| DR-07 | Photos, descriptive text, ratings, reviews, media | Guide editorial asset / authorized display | Optional, independent media rights; omit if uncertain | FE-05/06/09 |
| DR-08 | Attribution, source URL, dataset version, timestamps, policy | SourceRecord / Fact | Mandatory where needed; do not retain forbidden payload in evidence | FE-05/07/15/18 |
| DR-09 | Trip dates, plan edits, user anchors, notes, grants | Trip / TripDay / ItineraryItem / ShareGrant | Private, isolated, authorization and retention governed independently | FE-01–05/10–14/19–24 |
| DR-10 | Map tiles/styles/fonts, route visual overlay | Optional FE-25 display, not plan authority | Compatible rendering and attribution; text-first alternative | FE-25,29,31 |
| DR-11 | Product events, costs, validation status | FE-27 instrumentation | Minimal, lawful metadata; no restricted raw provider output or precise private routes in analytics | FE-27 |
| DR-12 | Time zone name and timezone-rule version | TripDay / Fact context | Named zone and explicit ambiguity; no implicit cross-zone conversion | FE-13/16/18 |

Maps, search, geocoding, place discovery, POI facts and routing are distinct capabilities; a source can be excellent at one and unsuitable at another. Time zone rules can be maintained from the IANA tz database [S36] without treating a paid location API as the only source of timezone rules. The mapping from a specific location to a named zone still requires a lawful, checked input or explicit selection. No new source is required for ordinary personal plan ordering or structural CH-06 checks.

## 3. Provider and dataset feasibility profiles

### 3.1 Google Maps Platform (GMP)

**Products and capability.** Places API (New), Geocoding API, Routes API and Maps JS/native SDK provide separate endpoints/SDKs. Places masks determine which SKU is triggered. Basic identity/address/coordinates and rich details are not the same billing level; display name is Pro and regular/current hours are Enterprise in Place Details (New). Reviews and some additional features invoke higher categories. [S04–S06]

**Rights.** For the non-EEA terms reviewed, §3.2.3 restricts extraction, caching and creating content from Google Maps Content. The service-specific terms provide exceptions, including storage of allowed Google IDs and up to 30 consecutive calendar days for latitude/longitude from specified services. Places API content may be used without an accompanying map, but not in conjunction with a non-Google map under the reviewed terms. Places UI Kit has a specific different map-combination exception, not a general persistence or extraction waiver. [S01–S03] Google recommends refreshing stored place IDs older than 12 months; an ID may change or become obsolete. [S07]

**TripMate disposition (PROP).** Store a permitted ID reference only within an approved product use; fetch/display authorized values on demand with required branding and attribution. Preserve separately sourced human-readable title/address if available and permitted. Do not persist the Google response as canonical Place or Fact, preload a guide library, construct a derived POI index, retain a routing payload/check result, re-host photos, share static extracted material, or use Google content for landmark-model training. A user clicking Save or entering a note does not establish independent rights for auto-copied API fields. A limited coordinate cache, if ever needed, must have a per-observation expiration and deletion control; no repeated backup restoration or timestamp reset. D08 does not clear the computation or persistence of an external check based on restricted Google content; review separately or mark unsupported. Public/private and display/export scopes must be resolved separately.

**Local coverage.** Google's country table lists good availability for map/geocoding/driving/walking in Vietnam, Malaysia and Singapore; biking is marked unavailable/low in all three. Malaysia and Singapore have richer 3D coverage than Vietnam in this table. Public transit coverage is expressly not represented by that table. A separate two-wheeled routing list includes all three countries. [S09–S10] These are vendor coverage statements, not a measured hit rate, accessible-route guarantee or evidence of accurate local opening hours.

**Usage and cost.** The public global list supplies SKU-specific caps and tiered charges. Routes Compute Routes bills by call; Compute Route Matrix bills by origin × destination element. Geocoding documentation gives 3,000 queries/minute, while account settings and endpoint restrictions must be verified. [S04,S08,S11] A consumer Maps application feature or a Google Places API quota is not interchangeable with the platform's other offerings. See §8 for a reproducible scenario.

**Fit:** strong candidate for an explicitly authorized live lookup/display or user-initiated navigation handoff; not a default durable content warehouse. No assumed SLA, no approved API or account.

### 3.2 OpenStreetMap (OSM), OSMF services and regional extracts

**Dataset license.** OSM data is licensed under ODbL 1.0. Copying/adapting data is possible subject to attribution and applicable database share-alike obligations; distinguish a derivative database, collective database and produced work. Review the legal text and OSMF guidance for the actual extraction, combination and public use. [S12–S14] A separate logical table is useful for lineage but does not itself establish legal independence of a combined database. ODbL obligations are not a blanket license on the whole application source code or separately authored trip notes. Do not feed Google-derived coordinates, names or road tracing into OSM.

**Service versus dataset.** The public OSM tile service is best effort; it requires compliant attribution, identifying request headers and cache behavior; bulk tile downloads/offline prefetch are forbidden. The public Nominatim endpoint has a 1 request/second maximum across the application, prohibits client-side autocomplete/systematic extraction, requires identification and switching capability, and discourages recurring bulk workloads. The service policy explicitly limits integration by AI/vibe-coding platforms; deliberate informed developer adoption is required. [S15–S16] Do not select either public endpoint as the default automated production fallback or bulk ingestion source. This report does not instruct implementation of that public API. Self-hosted or separately contracted service terms are distinct from public infrastructure rules.

**Candidate data pipeline.** Regional Geofabrik OSM extracts are a practical candidate for versioned country/regional ingestion. The download service describes regularly updated extracts, not a guarantee that each real-world feature is current. [S17] Use small bounded geographic extracts, record source/version/license and distinguish `node/way/relation` identity namespaces; maintain source-specific updates. Parse relevant place attributes such as name, tourism/amenity/shop categories, address and opening-hours tags only if present; OSM tags and real-world completeness vary. Preserve unmatched records; do not assume every OSM object is a POI or every centroid is an entrance. Opening patterns can be complex or absent; no guess on parse failure.

**Fit:** durable source candidate with share-alike review; optional self-host/hosted routing and rendering inputs; no production public-infrastructure dependency. Local benchmark and legal review of database composition remain OPEN.

### 3.3 MapLibre and map delivery

MapLibre GL JS and Native are open-source rendering libraries, not a complete POI data service, hosted basemap, geocoder, routing API or entitlement to use proprietary tiles. [S18] A renderer choice and a tiles/style/glyph/sprite/imagery provider choice are separate decisions. If used later, verify software license notices, each data/style/asset license, attribution placement, mobile/web SDK suitability, client memory/load behavior, tile policy and geographic boundary presentation. Using MapLibre does not permit showing Google Places results on it by default; see the specific provider terms in §3.1. No MapLibre integration is assumed.

A self-hosted basemap candidate would need extract preparation, style and glyph rights, generation, object storage, egress, updates, monitoring and deployment effort. A commercial tile provider may reduce those responsibilities, but its plan and restrictions govern usage. Neither path has been benchmarked.

### 3.4 Mapbox

Mapbox Geocoding v6 provides forward/reverse address geocoding, not POI search. Temporary results cannot be cached; permanent mode allows indefinite storage with the relevant billing arrangement. However, the published pricing description restricts distribution/sublicensing of permanent results. [S19–S21] Resolve the specific meaning of private shared trip display, durable guide copies and export with Mapbox before approving them; storage alone is insufficient. Search Box results are for temporary use; its documented geographic support is United States, Canada and Europe, so exclude it as a supported SEA POI search solution unless a newer explicit product agreement/document and tests establish otherwise. [S22] Address geocoding language coverage includes Vietnamese and Malay at the local-coverage tier, not a guarantee of exact house-number or POI matches. Rendering suggestions must follow Mapbox's map-use conditions. [S19,S23]

Directions API documents driving, driving-traffic, walking and cycling profiles, up to 25 total waypoints for standard profiles and 300 requests/minute. Traffic-aware requests can fall back to ordinary driving where traffic coverage is absent. [S24] No native public transit routing in those profiles; distinguish unsupported mode from no route. Geocoding's default limit is 1,000 requests/minute; Search Box defaults to 10 requests/second. [S19,S22] Verify account adjustments. Pricing for web map loads, Directions and temporary/permanent geocoding is modeled separately in §8; do not count mobile SDK as web map loads. Contract-specific caching, sharing, map overlay, derived route estimate and offline permissions must be approved before those features.

**Fit:** candidate hosted rendering/route service and address geocoding where authorized; hold on permanent reuse and SEA Search Box. No stack lock.

### 3.5 Foursquare: open dataset versus API and commercial data

The Foursquare OS Places release is published under Apache 2.0 and offers a POI schema including ID, name, coordinate, address, category, website, and record refresh/closure metadata. [S25–S27] The access documentation describes a Places Portal/Iceberg delivery path, not the older public bucket as a guaranteed ongoing interface. An account/access token and exact dataset release still need to be obtained. The OS schema does not list opening hours; commercial Premium schema lists them. `date_refreshed` is not a per-field verification time; `date_closed` is a database marking date, not necessarily the actual closure date. Do not interpret data provider confidence or flags as ground truth. Avoid importing unnecessary phone, email or social-contact data, especially where a sole trader's contact is personal.

The commercial PAYG Places API EULA permits particular integrated uses but limits derivative work, requires branded credit and refers to account-specific caching/rate rules. [S28] The updated Places API is described as powered by OS Places; that does not make all its API outputs Apache-licensed. The legacy V3 deprecation was announced for May 15, 2026, and new Pro pricing effective June 1, 2026. [S29–S30] Current published Pro allowance is 500 free monthly calls; Premium is priced separately with no free threshold shown. Some marketing pages still mention older promotional free-call counts; do not use those in cost baseline. Exact current caching/rate limits for the **new Places API** were not established from the retrieved official texts; older V2 and Personalization API limits are not carried over. Treat cache/store/copy/derive/export as blocked without exact applicable usage guideline or written confirmation. Do not assume a PAYG SLA: the published SLA applies to specifically contracted covered services, not PAYG or pilot tiers. [S31]

**Fit:** OS Places is a strong candidate for durable reference ingestion with license notice and provenance; new API is a separate conditional enrichment option. Need match, closure and quality benchmark in pilot cities, and verify per-release license terms before downloading/redistributing.

### 3.6 HERE

HERE offers map rendering, Geocoding & Search, and Routing. The published local search table lists full coverage for Vietnam, Malaysia and Singapore, but English support rather than Malay for Malaysia, and English rather than Mandarin/Malay/Tamil for Singapore. [S32–S33] This is documented feature availability, not search quality evidence. Validate specific transport modes and location contexts separately; public transit is a distinct product/coverage list.

Reviewed Platform Terms §6.4 contain restrictions on combinations with other data, attribution, rescaling a request to multiple users and caching. The general limit on applicable results outside the platform is 30 days, but Location Services exhibit §1.3 also requires explicit permission in returned HTTP cache headers; exceptions and specific subscription terms matter. [S34] Do not model the 30 days as universal permission. Avoid commingling HERE material into an ODbL-licensed derived database or downloadable guide. Direct live display or an approved route response is conditional on the actual license and plan. Base Plan pricing page offers contact/sign-up but did not expose a usable unit-price/allowance schedule in the retrieved content; mark exact pricing and account quotas OPEN, not free or unlimited. [S35] Obtain written confirmation of consumer travel-plan use, server-side calls, retention, offline, attribution, derived results, sharing, API limits, territories, privacy and exit/deletion before making a business decision.

### 3.7 Wikidata and media

Wikidata structured data is CC0, useful for landmark IDs, labels, coordinates, links, cultural context and cross-reference resolution; not a complete travel-business or current hours service. [S37–S38] Use a versioned subset or efficient appropriate access method, not a general-purpose production dependency on a shared public SPARQL endpoint. Respect query service and API usage policies, retry limits and changes; exact production quota not verified. Separate structured statements from referenced articles, photos and external website content. Wikimedia Commons files have individual licensing/attribution conditions; a CC0 Wikidata entity linking to a photo does not clear that photo. [S39] Media absent is acceptable in the first corpus if rights cannot be established. Any future landmark research must independently review training/evaluation rights and avoid private trip images by default.

### 3.8 Overture Maps, MapTiler and routing alternatives

**Overture Maps:** places theme documentation describes source-specific CDLA Permissive 2.0 and Apache 2.0 licensing and a source attribution register; some releases/components also list CC0. [S40–S41] Review the actual release/source mapping, not a blanket license assumption across all themes, especially transportation and other OSM-derived themes. A place ID or GERS ID is a source reference, not a promise of permanent business identity. Overture is a release-based data supply option, not a live hours or routing service. Filter geographically before ingesting where feasible, maintain release lineage, compare with FSQ OS without blindly counting overlapping records as independent corroboration. No extracts downloaded.

**MapTiler Cloud:** offers hosted maps and location services. Its cloud terms permit temporary personal end-user caches, prohibit ordinary server-side map-content cache/proxy/export absent exceptions/custom agreement, and explicitly address exports of search service results and geocoding bulk use. [S42–S43] That latter permission merits investigation for a source-specific address/reference or route use; it does not automatically clear sharing, sublicense, mixed datasets, map screenshot exports or commercial derivative rights. The Free plan is restricted to noncommercial use and commercial R&D; do not treat a real free-to-users commercial release as eligible by default. Flex public pricing/quotas are modeled in §8. Rendering third-party results and all derivative/export operations require review, not a default proxy architecture.

**OSRM/self-hosted routing:** open-source routing engine with configurable car/bike/walk profiles and OSM data imports. [S44] Software licensing does not clear input or output dataset rights. Deployment must maintain network graph/version, route-profile limits, build/refresh cost and attribution. No traffic/public-transit guarantee; do not depend on a public demonstration server. Openrouteservice is another candidate, but public plan and endpoint limits must be verified under its current production terms; the retrieved main plans page redirected to a portal without readable rates, and older/staging documentation is not production authorization. [S45] Do not budget it as unlimited/free commercial production without resolving rights, inputs and privacy. Investigate self-hosted alternatives only if actual routing need justifies operational burden.

**Navigation handoff:** Google Maps URLs documents user-initiated cross-platform handoff [S46]. An allowed place reference, independently sourced name or coordinate can be used only with approved link semantics and minimum disclosure. No API response is needed for the handoff itself; external navigation success/currentness is not controlled by TripMate. Deep link behavior, platform support and privacy disclosure need real testing. No automatic opening or sending precise GPS.

## 4. Official tourism and regional content supply

| Source | Documentary finding | TripMate proposed use | Blocking gap |
| --- | --- | --- | --- |
| Vietnam.travel (VNAT) | Website terms reserve rights and restrict copying/republication/commercial exploitation [S47] | Reference reading and permitted links; seek written permission for content reuse | No blanket reuse of text, images, compilations or map data |
| Tourism Malaysia (malaysia.travel) | Copyright and permissions handled case-by-case [S48] | Link to official page; verify with venue/operator, independently create text | Explicit permission for protected material; stats portal separately restricted [S49] |
| Visit Singapore (STB) | Website content restrictions with narrowly described developer-API route [S50] | Reference/links; investigate exact API/partner asset rights if needed | Do not assume all website or partner media can be copied or redistributed |
| STB Tourist Attractions dataset on data.gov.sg | GeoJSON dataset listed under Singapore Open Data Licence; includes names, coordinates, addresses, hours and media links [S51–S52] | Candidate durable factual dataset after field review; separate media rights | Data from June 2018; catalog update Dec 2, 2025 does not establish current venue hours. Preview contains older record timestamp; actual data not downloaded |
| Venue/operator official websites, ticket pages, transport agency | Primary candidate for specific operating facts, closures, last entry and disruption | Manual evidence review and permitted link, directly authored observation; source-specific rights before extracting | Website terms, availability, public holiday exceptions, permission for redistribution |
| Independent traveler / curator | User-generated itinerary and original editorial description | Explicit contribution agreement, originality check, private/public separation; licensed media only | No rights assumed for copied screenshots, reviews, photos or third-party itinerary |

Singapore Open Data Licence permits broad commercial/noncommercial reuse of covered datasets with attribution and exclusions for personal data, third-party rights and other protected interests; the license distinguishes downstream sublicensing. [S52] Inspect exact dataset and fields before using the terms. A pointer to an external photo is not a license to download or render that photo. A government portal is not inherently open content. No Malaysian or Vietnamese tourism POI dataset with equivalent reusable rights and validated quality was established in this research; locate a specific licensed release or rely on rights-cleared original curation. Do not infer licensing from the absence of a visible copyright mark.

### Candidate guide-supply experiment (PROP)

Carry D02's two-city × two-variant proposal (Kuala Lumpur/Singapore); use HCMC as a separate local comparison/quality test city, not an approved change of target segment. Define exact guide jobs, pace, dates and audience assumptions before selecting places. Initial sources: original day/stop recommendations, explicitly authorized public or licensed place identifiers, independently written notes, primary source links, and explicitly labeled estimates. Each guide has a rights bill of materials (BOM), supported context, unsupported facts, fact review owner, last reviewed timestamp, release/version and withdrawal plan. Four guides are a content hypothesis, not existing guides or promised production output.

Content BOM unit is one field/asset assertion per guide version and source release. Measure authoring and fact-review minutes; number of required vs optional rights-cleared fields; unresolved identity/hours; source changes; cost per usable guide; curator effort and correction backlog. Do not use synthetic content as evidence of demand. If original curation is sufficient and live routing is not needed, preserve the low-dependency alternative for D10. If four guide variants do not fit participants' real needs, change the content experiment rather than creating hundreds of guides.

## 5. Field-level rights matrix and approval policy

### 5.1 Reading the matrix

This is a conservative proposed product control, not legal clearance. `A*` = a documentary basis for the operation subject to stated license, attribution and approval; `L*` = limited to permitted live in-app use and context; `T*` = only a scoped temporary cache where expressly allowed; `R*` = allowed reference only, not raw content; `H` = hold/deny until exact right approved; `X` = excluded under the reviewed default pathway; `—` = not applicable or field absent. **No entry is blanket release approval.** `A*` for share/export still requires owner authorization, audience, third-party and sublicensing review; separate publication from private derivative. On a commercial contract, the actual service terms, not this shorthand, control. Copy means durable GuideVersion/Trip value; refresh means source-specific permitted request or ingest, never automatic overwrite of personal edits. Display refers to live rendering, not scraping or indexing. `Store` includes logs, backups, local clients and derived output if applicable.

| Policy ID | Source/field | Display | Store/cache | Copy into Trip | Refresh/derive | Share/export | Conditions and basis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RP-01 | Original editorial title, text, ordering | A* | A* | A* | A* | A* | Contributor agreement covers reuse; preserve attribution; D06 allowlist |
| RP-02 | User's private dates, anchor, notes, edits | A* | A* | A* | A* | H | Owner-scoped; share only approved projection; notes private default; no public guide |
| RP-03 | Google Places ID | R* | R* | R* | R* | H | Identifier exception only; refresh guidance; no raw place details [S02,S07] |
| RP-04 | Google Places/geocoding coordinate | L* | T* | X | H | H | Applicable 30-day exception; purge; map combination and derivative restrictions [S01–S03] |
| RP-05 | Google name/address/category/business status | L* | X | X | H | H | On-demand policy-compliant display, attribution; no persistent catalog [S01–S03] |
| RP-06 | Google opening hours / phone / rating | L* | X | X | H | H | Enterprise detail fields; no durable Fact by default [S03,S05] |
| RP-07 | Google photos/reviews/editorial summaries | L* | X | X | X | H | Exact photo/author credits and display policy; no republishing or training [S01,S03] |
| RP-08 | Google route/polyline/ETA/check derived from output | L* | H | X | H | H | Service-specific rules; only expressly exempt coordinates/IDs; computed result rights separate [S01,S02] |
| RP-09 | OSM node/way/relation id, name, address, geometry/category | A* | A* | A* | A* | A* | ODbL, attribution and review of DB/produced-work boundaries [S12–S14] |
| RP-10 | OSM opening_hours / closure tags | A* | A* | A* | A* | A* | Same license; actual field availability, parser/context review; not verified merely by import |
| RP-11 | OSMF public raster tiles | L* | T* | X | X | H | HTTP caching policy; no bulk/offline prefetch; best effort [S15] |
| RP-12 | Public Nominatim results | H | H | H | H | H | Policy-constrained public service; no automatic use; developer decision required [S16] |
| RP-13 | Licensed/self-hosted OSM geocoding/routing result | H | H | H | H | H | Confirm engine/service terms, ODbL and derived output separately; no automatic approval by software license |
| RP-14 | MapLibre renderer | — | — | — | — | — | No source rights granted by renderer; each map asset separately classified [S18] |
| RP-15 | Mapbox temporary geocoding coordinates/address | L* | X | X | H | H | Temporary use; approved rendering context [S19,S23] |
| RP-16 | Mapbox permanent geocoding address/coordinates | A* | A* | H | H | H | Permanent mode/payment; storage allowed; distribution/sublicense limitation [S19,S21] |
| RP-17 | Mapbox Search Box POI payload | H | X | X | H | H | SEA support not documented; temporary only [S22] |
| RP-18 | Mapbox tiles, directions, route estimates | L* | H | H | H | H | Review exact service product/plan and display/derivative rights; no generic offline right |
| RP-19 | FSQ OS dataset ID/name/category/coordinate/address | A* | A* | A* | A* | A* | Apache 2.0 release/license notices and third-party rights review [S25–S27] |
| RP-20 | FSQ OS date_refreshed/date_closed/flags | A* | A* | A* | A* | A* | Preserve semantics; not evidence of real-world observation or current opening |
| RP-21 | FSQ OS hours/photos/reviews | — | — | — | — | — | Not granted by OS schema; do not import premium data as OS [S26–S27] |
| RP-22 | FSQ new Places API default/premium fields incl. hours | L* | H | H | H | H | EULA/credit and current caching terms unverified; do not transfer OS license to API [S28–S30] |
| RP-23 | HERE search/geocode/route result | L* | H | H | H | H | Applicable header plus term limits; attribution; no scaling or disallowed derived data [S34] |
| RP-24 | HERE basemap/SDK content | L* | H | X | H | H | Exact plan/offline permissions and map display constraints needed |
| RP-25 | Wikidata structured ID/label/statement | A* | A* | A* | A* | A* | CC0 scope only; provenance retained for quality; source verification separate [S37–S38] |
| RP-26 | Commons photo or other linked media | H | H | H | H | H | Check each file license, creator credit, modifications and downstream use [S39] |
| RP-27 | Overture Places ID/category/name/geometry | A* | A* | A* | A* | A* | Exact release, source license and required notices; not all themes permissive [S40–S41] |
| RP-28 | Overture transportation/other themes | H | H | H | H | H | Inspect theme/source-specific rights and derivative DB composition |
| RP-29 | MapTiler map tile/style | L* | T* | X | H | H | Temporary single-end-user cache; no ordinary server cache/export [S42–S43] |
| RP-30 | MapTiler search/geocode/routing output | A* | H | H | H | H | Export-of-search-results clause; commercial derivative, storage, sublicense context still reviewed [S42] |
| RP-31 | STB open dataset factual attributes | A* | A* | A* | A* | A* | Singapore Open Data Licence; attribution, third-party/person data exclusions; historical hours recheck [S51–S52] |
| RP-32 | STB dataset image path/photo/external content | R* | H | H | H | H | URL metadata only when permitted; not a photo reuse right |
| RP-33 | Official tourism and operator site copy/images | H | H | H | H | H | Link or permission-specific reviewed use; no automatic scraping/translation/redistribution [S47–S50] |
| RP-34 | Independently recorded editorial estimate/observation | A* | A* | A* | A* | A* | Not laundered provider result; source/evidence/context explicit; access limits |
| RP-35 | Provider billing/error metadata, evidence log | H | H | X | H | H | Only minimum approved non-payload metadata; avoid private queries, secrets and prohibited content |
| RP-36 | User location, navigation origin/destination, private home/booking | H | H | X | H | H | Explicit need and privacy authority; never import private details into public guide |

### 5.2 Operation-specific gate

For each source, record product/API endpoint or dataset release, exact field and derivative type, purpose, actor/audience, deployment/billing geography, allow/deny decision for retrieve/display/cache/store/index/derive/copy/refresh/share/export/train/delete, map combination constraint, attribution text/link, minimum or maximum retention, commercial use, data-source and contractual version, approval role/date/evidence, and termination/withdrawal policy. An operation not expressly approved is denied. Permission must apply at **ingest, publish, copy commit, read projection, refresh, share, export and restore**, not only when a curator clicks Publish. Apply source policy before fetching where feasible, and before persisting or exposing any response. A source's license can be broad yet contain an asset-specific exclusion; isolate fields and disallow full-payload copies. Require explicit classification for new fields, not wildcard responses.

A derivative check result can itself encode restricted information (e.g., exact travel time or opening window). Do not assume that a Boolean, hash, normalized value or computed score is unrestricted; the permitted calculation, retention and display must be reviewed. Use no source payload in logs or analytics by default. A lawful human-written note is distinct from a copied/translated restricted description, and user confirmation is not proof of independent authorship.

## 6. Data architecture and provider fallback (logical, not a technology selection)

### 6.1 Source control and identity

Use a logical source-policy registry, independently versioned from the editorial GuideVersion. A source approval binds the exact dataset release or endpoint, field, applicable terms and billing region, operations, map pairing, audiences, attribution, retention and revocation instructions. A policy approval is not a statement of accuracy. Record an independently owned `place_id` and typed aliases (provider namespace, external ID, match confidence, matching evidence, observation time, rights reference). Do not assume that external IDs are permanent or cross-provider equivalent; merge only after reviewed identity evidence, retain permitted aliases, and support split/correction. Names and coordinates are not unique keys. Never use an unapproved provider result to populate a supposedly independent open dataset. Reject data that cannot be separated by provenance or rights.

For each permitted assertion, capture the subject, predicate, value/unit if allowed, source record/version, source rights, retrieval time, actual observation/effective period if known, applicable local date and timezone, scope, evidence kind, freshness policy version, conflict/disagreement, and availability. A timestamp of retrieval is not necessarily the date of real-world verification. For transient enrichments, keep only separately approved metadata and discard payloads at the permitted boundary; do not store the full response or hash as a workaround. For durable content, store attribution and derivative lineage with the permitted projection, and carry them through each authorized copy. The user's manually entered duration, preferences and fixed commitments are personal planning data, distinct from external assertions. Never replace personal values by an enrichment response.

D06 fact dimensions remain separate: evidence kind (`VERIFIED_SOURCE`, `ESTIMATE`, `UNVERIFIED`, `NONE`); applicability (`MATCH`, `MISMATCH`, `UNKNOWN`); freshness (`CURRENT_FOR_POLICY`, `STALE`, `UNASSESSED`); agreement (`CONSISTENT_WITH_REVIEWED_EVIDENCE`, `CONFLICTING`, `UNASSESSED`); availability (`AVAILABLE`, `UNAVAILABLE`, `RESTRICTED`). Use the D06 definitions rather than treating these as interchangeable labels. VERIFIED_SOURCE means checked against an eligible source, not proven future reality. A known closed venue, missing hours, expired provider retention, and contradictory hours are four distinct states. If a source becomes restricted, do not expose a value just because it is current. Unknown is not zero, open, closed, or safe.

### 6.2 Freshness, applicability and changes

| Field class | Candidate editorial review rule (not a provider TTL or verified SLA) | On failure or context change |
|---|---|---|
| Durable place identity/name/category | Review when a closure, alias mismatch or source release signals a change; consider a 90-day review queue for the initial corpus | Show reviewed version if lawfully retained; flag mismatch/uncertainty |
| Location/entrance | Review upon identity correction or evidence of changed entrance; suggested 90-day queue for initial corpus | Distinguish centroid from entrance; suppress unsupported directions |
| Regular opening schedule | Candidate review within 7–30 days depending on activity risk and update cost; actual effective interval required | Recheck relevant local date; unknown if holiday/exception evidence missing |
| Special opening/closure and ticket availability | Review against explicit date-specific source near the trip date, not regular schedule alone | Unverified or unknown; never imply guaranteed entry |
| Admission prices | Review before displaying as current; candidate 30-day review queue for non-fixed prices | Show dated estimate or unknown, currency and eligibility if known |
| Route/time/distance | Evaluate per mode, origin/destination, departure context, provider and requested horizon; no default long-term cache | Recompute only when permitted, otherwise advisory/unavailable; no zero fallback |
| Editorial duration | Version with guide; explicitly estimate, independent of provider facts | Allow owner override; not a provider travel-time assertion |
| User fixed commitment | Owner-controlled; preserve independent local/instant semantics | Re-evaluate surrounding items, never move automatically |

These intervals are research starting points for a small corpus, not facts about source update frequency, not legal caching limits, and not policy approval. A retention expiry may be earlier than a freshness interval and wins. A provider date horizon (e.g., Google's `currentOpeningHours` is a next-seven-day schedule [S06]) is not a universal validity guarantee. Regular hours do not establish holiday exceptions; missing special-date evidence must stay explicit. Timezone data may be maintained separately from place data [S36]; do not derive a timezone from restricted coordinates unless allowed. Changes to context, selected evidence, source status or provider policy invalidate affected checks even when Trip revision is unchanged. Data refresh creates a new eligible assertion/reference, not a silent edit to Trip or the immutable published content snapshot. The read layer may present separately authorized current enrichment, clearly distinct from saved content. No unbounded refresh of all saved trips by default.

### 6.3 Check inputs and fail-closed interpretation

| D06 check | Required permitted inputs | No data / degraded outcome |
|---|---|---|
| CH-01 anchor mismatch | Saved owner anchor, itinerary day and timezone semantics | Unresolved; never automatically move fixed occurrence |
| CH-02 overlap | Comparable valid intervals, known duration/ends | Unknown for unsupported intervals; deterministic local overlap when sufficient |
| CH-03 opening | Eligible hours for the place and applicable local date, exceptions and activity interval | UNKNOWN or dated advisory; no false opening clearance |
| CH-04 transfer | Eligible route estimate for correct mode/endpoints/time, departure/arrival constraints | Unknown when unsupported; an estimate is advisory, not a hard infeasibility proof absent justified bounds |
| CH-05 context | Source/field applicability, freshness, agreement, rights and current context | Invalidate affected results; retain independently valid results |
| CH-06 structure | Authorized Trip, ordered days/items and revision | Reject invalid mutation; no external provider needed |

Never report an entire itinerary feasible merely because local checks return no known conflicts. Record the scope and inputs of each check, not a universal safety score. A check derived from restricted content is itself subject to a reviewed derivative policy; if not authorized for persistence or sharing, retain no prohibited derived evidence. Evaluate source policy changes at read/share/export, and at check generation and reuse. No provider call is needed to establish the independent-copy guarantee or validate object ownership.

### 6.4 Failure and fallback table

| Event | Default safe behavior | Candidate recovery | D07 link |
|---|---|---|---|
| Rights unknown, expired or withdrawn | Disable affected retrieval/display/store/copy operations; restrict prohibited fields including derived data | Review permission; substitute independently eligible content explicitly; preserve lawful unrelated personal edits | FD-02/03 |
| Provider 429, quota/budget exhaustion | Stop or defer dependent requests; no fabricated result and no silent spend escalation | Backoff respecting Retry-After if applicable; budget-approved retry, text-first mode | FD-11 |
| Timeout, invalid payload, schema drift | No valid fresh assertion; reject malformed fields | Reconcile independently authorized source or request later; record safe diagnostic | FD-10/11 |
| Missing POI or duplicate candidate | No false match, no zero coordinates | Ask owner/curator to distinguish place or manually select eligible reference | FE-08/15 |
| Hours conflict, holiday unknown | Show disagreement/unknown; local structure remains editable | Ask owner to verify with operator; retain only eligible evidence | FD-10 |
| No route / unsupported mode | No route, not straight-line time masquerading as navigation | Explicit external navigation handoff or owner estimate, labeled as such | FD-11/14 |
| Tile failure / renderer unavailable | Text-first day/item list remains available if authorized | Retry approved tiles or external handoff, not unlicensed cached tiles | FE-24/25 |
| Authoritative Trip service unavailable | Do not misrepresent local data as committed or authorized-current | Follow D06 operation reconciliation; cached read only if separately cleared | FD-04/05/07 |
| Backup restored after withdrawal or deletion | Reapply restrictions and deletion/revocation before serving | Restricted restoration test; document purge lifecycle | FD-03/12 |

Provider fallback means changing an approved dependency, not mixing provider payloads into another provider's map or index. Use compatible attribution and map-combination rules for the entire visible projection. If no suitable fallback exists, keep the lawful text plan available or explicitly state unavailable. External navigation can be an opt-in link using the minimum permitted public destination parameters; avoid sending full private itineraries or precise current location without a justified user action. Provider credentials, billing alerts and request ceilings are separate controls from UI failure recovery. No silent retry across providers if the source context, terms or expected semantics differ.

## 7. Geographic coverage and validation design

### 7.1 Published geographic capability versus measured quality

| Candidate | Vietnam / Malaysia / Singapore evidence | Unknowns and consequences |
|---|---|---|
| Google Maps Platform | Country coverage table indicates map display, geocoding and driving/walking directions coverage in all three; cycling coverage differs and two-wheeler coverage is separately documented [S09–S10] | Country flag is not entrance accuracy, local-language POI recall, current hours, transit quality or SLA. Test per endpoint and mode. |
| HERE | Search local coverage lists the three markets; country and language support documented separately [S32–S33] | Coverage classification is not the local completeness rate; exact plan entitlement and routing modes remain gated. |
| Mapbox | Geocoding v6 and language support documented; Search Box public coverage is US, Canada and Europe [S19, S22–S23] | No assumed Search Box POI availability in SEA. Evaluate address and map/direction functions independently. |
| OSM / hosted OSM-derived data | Regional extracts exist [S17]; data contributors vary by area | POI names, category, entrance, opening_hours and road connectivity must be inspected by city; no measured coverage yet. |
| Foursquare OS / API | Global data products and documented schema [S25–S30] | No independently measured SEA recall, hours coverage or API entitlement in this work. |
| Overture Places / Wikidata | Global releases and structured statements [S37–S41] | Coverage and completeness vary; exact release, licensing, language and local record quality must be checked. |
| Official and operator sources | National/city tourism sites; Singapore STB open attraction dataset [S47–S52] | Tourist scope narrower than all POIs; historical release may be stale; operator confirmation needed for time-sensitive facts. |

For the proposed first research geography, use Kuala Lumpur and Singapore (D02 candidates), with Ho Chi Minh City as a local comparison/control for collection feasibility. This is not a market expansion commitment. No live calls, route measurements, download-size measurement or field completeness checks were performed in D08. No synthetic scores are assigned.

### 7.2 Pilot benchmark protocol (proposed; NOT_RUN)

- Build a rights-cleared reference set of 30 places per city (90 total), stratified across five groups of six: attractions/landmarks, museums/cultural sites, parks/public spaces, transport hubs, and food/shopping locations. Vary neighborhoods, multilingual names, duplicate names, and cases with unknown, changed or special-date hours. Choose actual independent records only after rights review. Do not use restricted competitor results as the reference corpus; no provider content is used for training/AI evaluation without separate rights.
- For each city, choose 20 origin/destination pairs from the eligible reference set (60 pairs total), with short walks, longer journeys and mode-specific/entrance constraints. Include at least one deliberately unsupported/unknown case per relevant context. Assess only documented supported modes. The unit is provider × pair × mode × departure-context, not number of people. Where transit or live travel times are unavailable, report N/A with reason, not zero or fail on an unclaimed mode.
- Capture test date/time and local timezone, source version, endpoint/SKU, request configuration, language, region, raw-output handling policy, and reference provenance. Collect actual outcomes only if benchmarking is permitted by applicable terms; do not bulk harvest, share or retain restricted results. If a vendor disallows comparison, require written authorization or limit the evaluation to permitted operational observations. No cross-provider payload reuse.
- Reference verification: eligible original operator schedules and other approved evidence, plus independently collected observations when feasible. Resolve ambiguity manually and record confidence. Avoid claiming exact positional error when reference is only a large venue centroid. Validate regular and exceptional hours separately. Two reviewers for ambiguous matches where possible; retain disagreements, not forced consensus.
- Report provider-specific and city-specific denominators, missingness, dated exceptions, allowed cost units and confidence limitations. Record unsupported or permission-denied measurements as separate states.

| Metric | Definition | Proposed interpretation |
|---|---|---|
| Search Top-1 / Top-3 hit | Eligible queries whose intended independently labeled place appears in first 1/3 returned results / eligible tested queries | Compare by city/language/category, not extrapolate market-wide |
| Coordinate error | Median and p90 distance from independent entrance reference among matched records with comparable coordinates; count excluded | Report units (m), centroid/entrance differences and uncertainty |
| Hours availability | Eligible places with usable hours for required context / eligible places; regular and exceptional date separately | Missingness is not closure; report freshness and source status |
| Hours agreement | Correct eligible schedule classification vs independent dated reference / adjudicable cases | Show wrong, ambiguous, unadjudicable separately |
| Route response | Valid supported-mode route responses / eligible supported requests | No route and unsupported mode kept distinct; not a safety guarantee |
| Route duration error | Estimate versus independent observed/comparable travel duration, where lawfully collected and comparable | No accuracy claim for unmatched time/traffic conditions |
| Check false-clearance | Cases with known conflict incorrectly shown as cleared / adjudicable known-conflict cases | Target zero in critical deterministic fixture tests; no population inference |
| Latency/error | Median/p95 over eligible permitted requests; timeout, 429 and unavailable counts / request attempts | Separate cold/warm and client/server; avoid benchmarking forbidden by terms |
| Unit cost | Metered eligible units and invoice-confirmed cost per completed task cohort | Distinguish successful tasks, retries, failed requests and matrix elements |

Candidate operational gate: all critical rights/security tests pass; zero false-clearance in deterministic known-conflict/missing-data fixtures; compare provider quality with pre-agreed thresholds only after independent reference and baseline are prepared. A small sample does not establish statistical representativeness. Set quality and latency tolerances through D10 based on task consequences and user testing, not a universal score chosen here. A provider can be viable for map display but not for hours or durable POI storage.

## 8. Pricing, quotas and cost scenarios

### 8.1 Public list-price snapshot (USD, checked 2026-11-29)

These are illustrative public list rates in the applicable published tiers, not an account quote. Monthly free caps apply per qualifying SKU under the applicable billing arrangement, not universally per user, and tiers depend on aggregate eligible monthly usage. Country-specific terms, subscriptions, discounts, tax, currency, plan eligibility, service limits and later changes can alter actual charges. Check the dashboard and current rate card before any paid trial. Do not use the expired historical Google $200 monthly credit statement in the legacy billing documentation [S11]; use the current SKU-specific caps [S04].

| Product/SKU | Monthly no-charge units assumed | Relevant rate per 1,000 units above cap | Unit / caution |
|---|---:|---:|---|
| Google Dynamic Maps | 10,000 | $7 (through 100k), $5.60 (next tier) | Map loads, not raw tile count |
| Google Autocomplete Requests | 10,000 | $2.83 (through 100k), $2.27 (next tier) | Separately billed requests; session pricing differs |
| Google Geocoding | 10,000 | $5 (through 100k), $4 (next tier) | Requests |
| Google Place Details Pro | 5,000 | $17 (through 100k), $13.60 (next tier) | Field mask selects highest applicable tier |
| Google Place Details Enterprise | 1,000 | $20 (through 100k), $16 (next tier) | Hours fields can trigger Enterprise; do not double-bill one request as both Pro and Enterprise in model |
| Google Routes Essentials | 10,000 | $5 (through 100k), $4 (next tier) | Compute Routes requests; matrix SKU separately billed by element |
| Google Routes Pro / Enterprise | 5,000 / 1,000 | $10 / $15 (through 100k) | Depends on features and actual SKU; not included in model |
| Google Text Search Pro | 5,000 | $32 (through 100k) | Not included in model; IDs-only SKU distinct |
| Mapbox GL JS web maps | 50,000 | $5 (50k–100k) | Web map loads; not native mobile MAU |
| Mapbox temporary geocoding | 100,000 | $0.75 (100k–500k) | Requests; no permanent storage entitlement |
| Mapbox Directions | 100,000 | $2 (100k–500k) | Requests, not Matrix API elements |
| Mapbox permanent geocoding | 0 assumed | $5 (first published tier) | Separate product/account eligibility; distribution not assumed authorized |
| Foursquare Places API Pro | 500 | $15 (through 100k) | Current public pricing tier; actual endpoint classification to confirm |
| Foursquare Places API Premium | 0 assumed | $18.75 (first relevant tier) | Illustrative separately billed calls, not evidence that exact hours endpoint is available |
| MapTiler Cloud Flex | Included 25,000 sessions, 3,000 search sessions, 500,000 API requests | $2.50 per 1,000 map/search sessions; $0.15 per 1,000 API requests | $30/month base; distinguish session-based and request-based usage, do not assume both apply to same load |
| HERE / ORS | Not established | Not established | Current account plan, quotas and prices require confirmation |

Sources [S04–S05, S08, S21, S30, S35, S43, S45]. Google field-mask behavior and Routes feature/matrix rules need SKU review on implementation. Foursquare Premium dataset schema does not establish Premium API availability or endpoint price; confirm separately before any live hours work. MapTiler free plan is for noncommercial/R&D uses under its terms; not an assumed commercial production entitlement. Open data license and self-hosted software do not include free hosting, updates or API access.

### 8.2 Transparent workload and arithmetic

One **active planner-month** is one unique active planning user in a hypothetical month. Assumptions are not forecast demand, interviews or measured app traffic. For Google assume 4 dynamic map loads, 12 separately billed autocomplete requests (no session optimization in this example), 6 Pro Details requests, 3 separate Enterprise Details requests (e.g., an eligible hours request), 2 Geocoding requests and 8 Compute Routes Essentials requests per active planner. No Text Search, photos, matrix, retries, non-planner browsing, or native map SKU included. For FSQ, independently model 6 Pro and 3 Premium calls per planner, not a replacement for the map/routing bill. For Mapbox, independently model 4 web map loads, 2 temporary geocodes and 8 Directions requests; does not provide equivalent POI/hours coverage. For MapTiler Flex, only 4 map sessions per planner; no routing/search or request-based tile usage modeled. All volumes below are monthly, per scenario and not added across rows unless a permitted architecture explicitly uses multiple services.

| Billable usage assumption | 100 active planners | 1,000 active planners | 10,000 active planners |
|---|---:|---:|---:|
| Map loads / sessions | 400 | 4,000 | 40,000 |
| Separate autocomplete requests | 1,200 | 12,000 | 120,000 |
| Pro detail requests | 600 | 6,000 | 60,000 |
| Enterprise / hypothetical premium calls | 300 | 3,000 | 30,000 |
| Geocodes | 200 | 2,000 | 20,000 |
| Routes | 800 | 8,000 | 80,000 |

Progressive tier calculation: for a SKU, charge only units falling within each paid tier multiplied by that tier's rate / 1,000. Round monetary totals at the end. The sample at 10,000 planners uses the next tier only for Google Autocomplete because it reaches 120k requests. No extra tax/FX/commitment/volume contract assumptions.

| Google component (USD/month) | 100 | 1,000 | 10,000 |
|---|---:|---:|---:|
| Dynamic Maps | 0.00 | 0.00 | 210.00 |
| Autocomplete Requests | 0.00 | 5.66 | 300.10 |
| Details Pro | 0.00 | 17.00 | 935.00 |
| Details Enterprise | 0.00 | 40.00 | 580.00 |
| Geocoding | 0.00 | 0.00 | 50.00 |
| Routes Essentials | 0.00 | 0.00 | 350.00 |
| **Total (modeled SKU set)** | **0.00** | **62.66** | **2,425.10** |

Example Autocomplete at 120k: (90,000 × 2.83 + 20,000 × 2.27) / 1,000 = $300.10. Details Enterprise at 30k: (30,000 − 1,000) × 20 / 1,000 = $580.00. A free cap is a price threshold, not an assurance of unlimited requests or permission to persist content.

| Partial workload (USD/month) | 100 | 1,000 | 10,000 | Not included / not comparable |
|---|---:|---:|---:|---|
| Google modeled set | 0.00 | 62.66 | 2,425.10 | Other SKUs, taxes, backend and content labor |
| Mapbox web + temporary geocode + directions | 0.00 | 0.00 | 0.00 | No SEA Search Box POI or hours solution; no durable geocoding |
| Foursquare separately billed Pro + assumed Premium API calls | 7.13 | 138.75 | 1,455.00 | Exact premium endpoint suitability unconfirmed; no maps, route or taxes |
| MapTiler Flex, map sessions only | 30.00 | 30.00 | 67.50 | Search, routing, request-based consumption and other charges |
| Rights-cleared text-only candidate (no live provider calls) | 0.00 | 0.00 | 0.00 | Not total cost; data curation, hosting and verification still needed |
| HERE / ORS / self-hosted | N/A | N/A | N/A | Quote, workload sizing and operating costs not established |

FSQ 100 planners = (600−500) × 15/1,000 + 300 × 18.75/1,000 = 7.125 USD before half-up rounding. At 1,000 = 5,500 × 15/1,000 + 3,000 × 18.75/1,000 = $138.75. MapTiler at 10,000 = $30 + (40,000−25,000) × 2.50/1,000 = $67.50. A separately authorized hypothetical 300 permanent geocodes at $5/1,000 cost $1.50 at that first tier; not included in the Mapbox scenario and not sufficient to secure distribution rights. Verify all price and entitlement conditions against [S04, S21, S30, S43] before use. These rows cannot be ranked as interchangeable total-cost estimates.

### 8.3 Sensitivity and total cost of ownership

| Variable | Example impact or control |
|---|---|
| Extra hours requests | At 1,000 Google active planners, increasing separate Enterprise Details calls from 3 to 12 per planner adds 9,000 paid units × $20/1,000 = $180, assuming unchanged tier. Avoid unnecessary requests, not required checks. |
| Route matrix | 10 origins × 10 destinations = 100 matrix elements, not 10 requests or the 9 adjacent transfers in an ordered 10-stop itinerary. Meter according to actual Matrix SKU and avoid full matrices if no justified need. |
| Autocomplete sessions | Use actual documented session pricing after implementation design; no savings assumed; do not double-count terminating detail requests. |
| Failed calls and retries | Meter invoice-confirmed billable attempts; set bounded retry, backoff and budget caps; do not assume failed calls are free. |
| Organic discovery traffic | Non-planners can generate map/search traffic; model eligible visitors separately once known. |
| Offline/external map handoff | Additional entitlements and billing may apply; no assumption of free downloads or reuse. |

Total ownership cost = live API charges + lawful hosting/storage/egress + ingestion/update and backup resources + content review labor + licensing/security/support and applicable tax. Do not count free API allowances as infrastructure savings. For a small illustrative corpus of 4 guides × 12 stop bindings = 48 bindings, a hypothetical 3-minute review per binding is 2.4 labor-hours per review cycle; unique POI count may be lower, source research and exceptions add work. An assumed 3 hours of initial writing per guide is 12 labor-hours, separate from review. These are planning assumptions only, not actual time studies or labor-cost quotes. For self-hosting, benchmark region extract size, routing graph build RAM/time, query load, update cadence, availability, egress and maintenance before sizing; no arbitrary cloud monthly price.

### 8.4 Quotas, billing and procurement controls

| Dependency | Documented constraint or status | Proposed control |
|---|---|---|
| OSM public Nominatim | Absolute maximum 1 request/s, identification, caching and prohibited autocomplete/bulk patterns; separate public usage policy [S16] | Not an app-wide production autocomplete/geocoding default; use a permitted dedicated service or approved self-hosting |
| OSM public tile servers | Attribution, identification, caching instructions and no bulk/offline prefetch; no guaranteed service [S15] | Not a free production/offline tile CDN; use approved service within policy |
| Google | SKU pricing, quota configuration and method-specific quotas; account/endpoint values must be verified [S04, S08, S11] | Restrict keys by application/API, rate and budget limit, alert and approved hard-stop behavior |
| Mapbox | Product-specific billing units, geographic support, request limits documented by endpoint [S19–S24] | Check exact account caps; enforce per-user and global controls; disable unsupported search paths |
| FSQ / HERE | Current contractual entitlement and exact account quotas not verified [S28–S35] | Obtain current written/console confirmation; no unbounded production fallback |
| MapTiler | Plan allowances and overage meters [S42–S43] | Separate SDK session and request counters; check actual plan and commercial eligibility |
| ORS / self-hosted | Public plan figures not verified; self-hosted capacity not tested [S44–S45] | Avoid reliance on public demo endpoints; size and operate independently or procure approved plan |

Budget alerts alone are not a guaranteed spending cutoff. Configure enforceable quota/rate controls and server-side request admission with an approved cap, reconcile actual billed SKU units, and record when a feature is unavailable due to budget rather than pretending no route exists. Review keys, regional billing terms, usage restrictions, taxes and cancellation before activation. No live credentials were created or provider requests made in this research.

## 9. Privacy, security and content governance

### 9.1 Data minimization and procurement gates

A provider call is a disclosure, not merely computation. The lawful use of public POI data does not authorize sending a user's private travel plans, exact current location, accommodation details, companion identities or account information to that provider. Separate anonymous public content retrieval from authenticated Trip data. Use an allowed public place query or minimum permitted origin/destination parameters only for the selected task. Precise user location is not needed to browse a guide, create a trip or manually order its items. If a location-dependent option is later selected, review purpose, permission, foreground/background collection, data recipients and a non-location fallback. Do not place access tokens, notes, email addresses, full itineraries, or home/booking addresses in query strings, third-party telemetry, analytics or diagnostic logs. Avoid cross-account caches and cache keys that expose a protected trip or private query. A maps SDK can transmit IP/device metadata even without GPS; verify actual telemetry and vendor roles before deployment.

Vietnam's Law on Personal Data Protection No. 91/2025/QH15 and Decree No. 356/2025/ND-CP are identified in official government legal records, with effective dates 2026-01-01 [S53–S54]. This document does not interpret their detailed obligations or decide applicability to individual processing activities. Before real-user collection, review applicable Vietnamese and other relevant jurisdictions with qualified advice, including processing basis and notices, access and deletion rights, vendor contracts, cross-border transfers, required assessments/records, incident handling, and current subordinate instruments. Determine the controller/processor relationships and intended audience, not just the provider's headquarters. No assertion of compliance is made. Evaluate Malaysia and Singapore requirements separately if their markets/users enter the release scope. Terms, laws and privacy notices are distinct evidence classes.

| Data group | Default boundary | Release evidence needed |
|---|---|---|
| Public guides / place facts | Rights-cleared fields only; separate from private plan | Field policy, provenance, publication review and removal test |
| Personal plans, owner notes, grants | Authoritative protected data; least privilege; no provider reuse | Actor/action projection test, revocation, retention/deletion review |
| External query, coordinates, device/IP | Minimum permitted context, no full private plan | Endpoint purpose, data recipient, region, transfer and telemetry review |
| Vendor API credentials | Restrict by product and application; keep non-public secrets out of clients/logs | Key issuance, rotation and quota review; no keys in documents |
| Fact/check cache and offline snapshot | Only authorized fields, audience and retention; re-evaluate source rights | Expiry/withdrawal test, stale status, account separation, offline limits |
| Research and product analytics | Minimal allowed events; do not retain restricted payloads or precise location histories | Approved data dictionary, consent/basis and retention, cohort limitations |
| Backups and operation records | Minimal justified retention; restore restrictions before serving | Retention schedule, access and purge/restore evidence; no unsupported deletion promises |
| Photos/images for Vision | No inherited rights from TripMate content or APIs | Separate training/inference dataset license, consent/privacy and downstream-use review |

### 9.2 Withdrawal, correction and retention

A source-policy change may block new fetching, caching, display, copy or distribution immediately according to the actual terms. Identify affected provenance bindings and derived fields, suppress prohibited read projections and prevent new derivatives. Review existing durable copies according to their explicit grants; neither blanket retention nor indiscriminate deletion is appropriate. Remove or restrict prohibited fields, purge caches and enforce backup restore restrictions as required; preserve unrelated lawful user edits where possible and record the visible impact. If a guide becomes ineligible, distinguish unavailable content from no search result. New copies require a current eligible source version; no silent substitution. Keep only lawful metadata necessary to explain and administer the decision. Source withdrawal is separate from Trip deletion and share-grant revocation. Previously delivered copies cannot always be recalled; offline and export must make these limitations clear and be approved separately. Avoid promising exact purge dates before backup lifecycle, legal retention and provider policy are agreed. No external photos, descriptions or reviews enter public guides without asset-specific permission. When a correction can be shown lawfully, present it explicitly; the user decides whether to edit the plan.

## 10. Candidate feasibility paths and decision framework

| Path | Composition (not a selected stack) | Value / tradeoff | Gates and current status |
|---|---|---|---|
| A — Independent text-first corpus | Original/licensed guide writing, eligible internal place references, manual edits, controlled sharing and optional human-readable external links | Lowest live-provider dependency; content labor and narrower discovery; tests core Guide-to-Trip without pretending to solve all map needs | Rights-cleared corpus, independent provenance, usability and data-integrity tests; **candidate** |
| B — Durable open reference + separately licensed map | A plus one or more reviewed open POI datasets and an approved renderer/tile provider | Reusable catalog and visual context; deduplication, coverage, ODbL boundaries, attribution and update operations | Theme/release review, compatible map display, coverage benchmark, cost and privacy; **candidate** |
| C — Restricted live enrichment | A/B plus a selected commercial provider family for approved search/details/routes/hours | Potentially better contextual data; per-call billing, field restrictions and dependency outages | Exact SKU/account terms, allowed projection/derivatives, benchmark, hard budget and failure path; **conditional** |
| D — Dedicated/self-hosted geospatial services | Licensed regional extracts and an independently operated or procured geocoder/routing/tile service | More control over service limits and data updates; meaningful maintenance, storage and capacity burden | Source license and graph/DB derivative review, operational sizing, security, monitoring and budget; **conditional** |

No path gets a numerical rank from unmeasured quality or user demand. Apply hard gates first (rights for specific operations, privacy, compatible display, no false claims, independent Trip and failure recovery); then compare measured local usefulness, cost per completed task, operational complexity and content sustainability. A cheap provider that prohibits the required durable copy operation is not a viable source for that field; it can still be eligible for a separate permitted live use. Conversely an open dataset with weak coverage cannot be treated as verified practical information. D10 may select a smaller slice, but cannot waive data-integrity and rights gates. No provider choice, subscription, cloud stack, API architecture, or final scope is frozen by D08.

## 11. Contract traceability and acceptance plan

### 11.1 D06–D07 handoff matrix

| D08 concern | D06 invariants / scenarios | D07 features / release bundles | Required evidence |
|---|---|---|---|
| Exact source version, field eligibility and publication | INV-03–05,13; AS-05/06; AX-03/12 | FE-05–10; R-01/02; FD-02/03 | Source registry, allowlisted fixture, publish/copy denial race |
| Source facts vs user intent and uncertainty | INV-08–10; AS-10–12; AX-07/08/09 | FE-15–18; R-03/05/06; FD-09/10 | Scoped evidence projection, date/context tests, no false clearance |
| Provider failure not authoritative state loss | INV-14–17; AS-13/16/20/21 | FE-03/04/12/17/24–26; R-06/07; FD-04/05/11 | Fault injection, text-first behavior and separate save reconciliation |
| Authorized sharing and restricted projection | INV-11–13,18/19; AS-14/19/23/24; AX-06/11 | FE-02/05/19–23/29–31; R-04/08/09; FD-07/12 | Role/rights intersection, no private/provider fields leakage; revocation test |
| Changed evidence does not overwrite plan | INV-04/07/09/10/14; AS-12/17/22; AX-09 | FE-07/12/13/15/18; R-02/03/05; FD-06/10 | Refresh independence, selective check invalidation, preserved anchor |
| Removal, retention and restore | INV-05/12/18/19; AS-06/19/23/24; AX-10/12 | FE-05/07/21/23/28–31; R-08/09; FD-03/12 | Approved retention policy, restored restriction and tombstone tests |
| Map, handoff, offline and export | INV-09/13/17/19; AS-13/20/21/24 | FE-15/24/25/29/31; R-07/08; FD-11/14 | Compatible maps and attribution, field-specific permissions, unsupported path |
| Honest measurement and promotion | INV-20 | FE-27/32; FD-13 | Separate test evidence, measured benchmark, D03/D04 user research |

This matrix selects D08-relevant D06/D07 obligations; it is not a replacement for the full D06 or D07 acceptance matrix. D07 R-01, R-03, R-06 and R-08 remain conditional on relevant D08 clearance; R-02 requires an eligible copy path even when no external enrichment is selected. Keep D06 and D07 documents unchanged until an explicit decision review reconciles any proposed differences.

### 11.2 D08 acceptance scenarios (specifications, all NOT_RUN)

| ID | Fixture / action | Expected result | Trace |
|---|---|---|---|
| DAT-01 | Attempt publish with unknown field license | Deny or exclude field before exposure; no wildcard copy | AS-06; FE-05/06/07 |
| DAT-02 | Copy eligible version with lawful fields and a restricted live field | Only approved durable projection copied; independent Trip and attribution; no inherited grants | AS-05/06; INV-03/13 |
| DAT-03 | Restrict source after preview, before commit | Commit uses current rights; deny prohibited derivative; no auto latest substitution | AX-03/12; FD-02/03 |
| DAT-04 | Same place returned by two providers, one ambiguous alias | No automatic identity merge; reviewed namespace/provenance retained only if allowed | FE-15; DR-02 |
| DAT-05 | Regular hours but unknown holiday exception | Explicit missing applicability evidence; no false open or clear result | AS-11/12; CH-03 |
| DAT-06 | Disagreeing hours from eligible sources, one estimate | Separate evidence context; uncertainty visible, no automatic verified upgrade | AS-12; INV-09 |
| DAT-07 | Fact expires without changing Trip revision | Relevant check becomes stale/invalidated; personal edits untouched | AX-08/09; FE-18 |
| DAT-08 | Missing route, unsupported mode, quota rejection or tile timeout | No fabricated route/time/pin; permitted text plan remains when core available | AS-13/21; FD-11 |
| DAT-09 | Restrict provider cache or redistribution with active viewer grant | Grant cannot enlarge field rights; deny unauthorized projection/export/cache | INV-13; AS-19/24 |
| DAT-10 | Viewer logs out, another account enters on same device | No cross-account cached trip or third-party request with old private context | AX-11; FE-02/29 |
| DAT-11 | Withdraw source while owner edits unrelated title/anchor | Disable prohibited affected fields; preserve lawful edit and stable independent revision | AX-09; AS-06/22 |
| DAT-12 | Restore backup after rights restriction and Trip deletion | Reapply policy/tombstones before serving; no protected or prohibited data resurrected | AX-10/12; FD-12 |
| DAT-13 | Attempt route check with an estimate only | Display bounded advisory or insufficient evidence; no hard assertion unsupported by bounds | CH-04; INV-10 |
| DAT-14 | Source response includes extra photos/reviews beyond allowlist | No unauthorized persistence, derived content, training input or full-payload log | FE-05/15/27; INV-05/19 |
| DAT-15 | Optional offline/export requested without field-level clearance | Explicit unavailable or deny; no prohibited fallback or promise of recall | R-08; AS-20/24 |
| DAT-16 | Budget ceiling hit mid-session | Stop dependent requests under approved cap; no false no-result; core permitted state preserved | FD-11; FE-17/25/26 |
| DAT-17 | Attribution-required record in guide, viewer projection and export | Required attribution remains visible in each approved representation; otherwise deny export | INV-05/13; FE-07/15/31 |
| DAT-18 | Analytics or diagnostics receive private origin or restricted result | Redact or reject before retention; minimal eligible event only | INV-19/20; FE-27 |

Use deterministic, explicitly synthetic fixtures for contractual checks before any live integration, and a separately approved real reference dataset for local quality. Fixture success is not proof of licensing compliance or user demand. Procurement and privacy approvals require documentary evidence in addition to passing software tests. No scenario was executed in this document.

### 11.3 Decisions, blockers and downstream actions

| Decision | Proposed disposition | Closure evidence / handoff |
|---|---|---|
| DD-01 Separate durable and live content | Recommend as invariant-preserving design | D12 review; field registry and D06/D07 reconciliation |
| DD-02 Initial editorial reference corpus | Explore original content + eligible release(s), not scraped tourism pages | Permission records, sample guide, provenance completeness; D10 |
| DD-03 Open POI candidates | Evaluate FSQ OS, Overture, OSM, Wikidata and STB separately; no dataset selected | Exact release manifest, derivative/license review, measured local quality |
| DD-04 Map and routing | Optional, independently approved, no provider locked | Compatible display/attribution, endpoint benchmark, cost and fallback; D10 |
| DD-05 Commercial enrichment | HOLD for field/operation/account terms and scoped use | Written/console clarification for ambiguous retention, derivative and sharing rights |
| DD-06 Pricing / procurement | No budget or vendor agreement approved | D09 cost model and monetization; hard spending policy, quotes, applicable SKU region |
| DD-07 Privacy / retention | Release-blocking review; no final schedule | Data flow and vendor terms, jurisdictional legal review, deletion/restore evidence; D11 |
| DD-08 Geographic benchmark | Proposed 90 POIs and 60 pairs across three cities | Approved independent references, local observations and documented results; D10 |
| DD-09 Optional offline/export and Vision reuse | HOLD unless separately justified and licensed | Explicit rights, cache lifecycle and purpose approval; D10/D11 and Vision research |
| DD-10 Trust semantics | Keep unknown/stale/restricted distinct and scoped | DAT-05–08/13 and applicable D06 contracts; D12 |

D09 should compare sustainable economics of original guide curation, provider usage, hosting and licensing, without assuming subscription demand or a particular paid stack. D10 should select only scope whose user value and data rights can be evidenced; establish measurable quality, cost and user success thresholds and explicit out-of-scope fallback. D11 should carry forward content rights, price volatility, quota, local data gaps, provider lock-in, privacy, security, backup and stale-data risks with owners and evidence gates. D12 must distinguish completed desk research from unresolved field/contract validation; approve, narrow or hold each feature and not treat this report as a provider authorization. No account creation, purchase, downloads, API calls or production code were performed.

## 12. Source register and reproducibility

The official primary references below were reviewed for the documented claims in the report, with the limitations noted inline. Retrieval/review date: 2026-11-29. A linked policy may change and the applicable product agreement may supersede a general public page. Archive the legally permitted version/date and exact clause evidence at approval, and re-check every selected field and operation before procurement or release. An entry in the source register is not permission to reproduce its contents. Links to the ORS plans page and account-specific pricing/terms that could not be verified are identified as OPEN rather than evidence of a price.

| ID | Official reference | Research use |
|---|---|---|
| S01 | [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms) | General restrictions, content and contractual geography |
| S02 | [Google Maps Platform Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms) | Product-specific restrictions and exceptions, retention and map pairing |
| S03 | [Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies?hl=en) | Attribution, cache/storage, map and photo/review display |
| S04 | [Google Maps Platform pricing](https://developers.google.com/maps/billing-and-pricing/pricing) | SKU monthly caps and graduated public rates |
| S05 | [Places API data fields](https://developers.google.com/maps/documentation/places/web-service/data-fields?hl=en) | Field mask and billing tiers |
| S06 | [Places API Place resource](https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places) | Hours, time-sensitive fields and resource semantics |
| S07 | [Place IDs](https://developers.google.com/maps/documentation/places/web-service/place-id) | ID handling, refresh and replacement |
| S08 | [Routes usage and billing](https://developers.google.com/maps/documentation/routes/usage-and-billing) | Compute Routes and Matrix units and SKU triggers |
| S09 | [Google Maps Platform coverage](https://developers.google.com/maps/coverage) | Country and feature coverage, not measured quality |
| S10 | [Routes two-wheeled coverage](https://developers.google.com/maps/documentation/routes/coverage-two-wheeled?hl=en) | Supported geography by mode |
| S11 | [Geocoding usage and billing](https://developers.google.com/maps/documentation/geocoding/usage-and-billing) | Usage, quota and billing; older credit language not used |
| S12 | [OpenStreetMap copyright and license](https://www.openstreetmap.org/copyright) | ODbL, attribution, data versus service |
| S13 | [Open Data Commons ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Database rights, derivative database and produced work |
| S14 | [OSMF community guidelines](https://osmfoundation.org/wiki/Licence/Community_Guidelines); [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) | Interpretation, attribution and combined/derived datasets |
| S15 | [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/) | Public server limits, caching, identification and attribution |
| S16 | [OSMF Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) | Public geocoder restrictions, rate limit and prohibited uses |
| S17 | [Geofabrik download service](https://www.geofabrik.de/data/download.html); [Asia extracts](https://download.geofabrik.de/asia.html) | Regional OSM extract availability |
| S18 | [MapLibre project](https://maplibre.org/) | Renderer/library distinct from map, geocoder and POI data |
| S19 | [Mapbox Geocoding API v6](https://docs.mapbox.com/api/search/geocoding/) | Temporary/permanent mode, feature types and storage boundary |
| S20 | [Mapbox terms of service](https://www.mapbox.com/legal/tos) | Product terms and redistribution constraints |
| S21 | [Mapbox pricing](https://www.mapbox.com/pricing) | Public web map, geocoding and Directions tiers |
| S22 | [Mapbox Search Box API](https://docs.mapbox.com/api/search/search-box/) | POI functionality, documented geography and storage terms |
| S23 | [Mapbox Search JS geocoding reference](https://docs.mapbox.com/mapbox-search-js/api/core/geocoding/) | Geocoding language and feature controls |
| S24 | [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/) | Routing profiles, inputs and request semantics |
| S25 | [Foursquare OS Places](https://docs.foursquare.com/data-products/docs/fsq-places-open-source) | Open dataset product and license |
| S26 | [Foursquare OS data schema](https://docs.foursquare.com/data-products/docs/places-os-data-schema) | Available fields, date and schema limitations |
| S27 | [Access FSQ OS Places](https://docs.foursquare.com/data-products/docs/access-fsq-os-places); [Places Pro and Premium](https://docs.foursquare.com/data-products/docs/places-pro-and-premium) | Release access and distinction from premium data product fields |
| S28 | [Foursquare API license agreement](https://foursquare.com/legal/terms/apilicenseagreement/) | API terms distinct from open release rights; confirm current applicability |
| S29 | [Foursquare API upcoming changes](https://docs.foursquare.com/developer/reference/upcoming-changes); [Places API overview](https://docs.foursquare.com/fsq-developers-places/reference/places-api-overview) | Current versus legacy product migration and capabilities |
| S30 | [Foursquare pricing](https://foursquare.com/pricing/) | Public rates used in conditional modeled API scenario |
| S31 | [Foursquare Places API SLA](https://foursquare.com/legal/terms/places-api/sla/) | Contract/SLA scope not assumed for all plans |
| S32 | [HERE local search coverage](https://docs.here.com/geocoding-and-search/docs/search-local-coverage) | Market-specific search coverage |
| S33 | [HERE coverage information](https://docs.here.com/coverage/docs/here-coverage-information); [geocode local coverage](https://docs.here.com/geocoding-and-search/docs/geocode-local-coverage) | Separate geographic/service/language capabilities |
| S34 | [HERE platform terms](https://legal.here.com/us-en/terms/here-platform-terms) | Caching, permitted use, term and account-specific review |
| S35 | [HERE pricing](https://www.here.com/get-started/pricing) | Procurement reference; current relevant numeric quote not established |
| S36 | [IANA Time Zone Database](https://www.iana.org/time-zones) | Named timezone rules and versions |
| S37 | [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 structured data boundary |
| S38 | [Wikidata data access](https://www.wikidata.org/wiki/Wikidata:Data_access/en) | Dumps, API and public service access considerations |
| S39 | [Wikimedia Commons reuse guidance](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Per-file media license and attribution distinct from CC0 statements |
| S40 | [Overture Maps Places guide](https://docs.overturemaps.org/guides/places/) | Places schema, source and theme scope |
| S41 | [Overture Maps attribution](https://docs.overturemaps.org/attribution/) | Source/theme-specific license and attribution obligations |
| S42 | [MapTiler Cloud terms](https://www.maptiler.com/terms/cloud/); [MapTiler terms index](https://www.maptiler.com/terms/) | Map and search result rights, caches and contractual differences |
| S43 | [MapTiler Cloud pricing](https://www.maptiler.com/cloud/pricing/) | Plan eligibility, included units and overage |
| S44 | [Project OSRM](https://project-osrm.org/) | Routing engine candidate; not production public demo entitlement |
| S45 | [openrouteservice plans](https://openrouteservice.org/plans/) | Procurement pointer, relevant current pricing page not verified; OPEN |
| S46 | [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) | External navigation handoff with minimum allowed parameters |
| S47 | [Vietnam.travel terms and conditions](https://vietnam.travel/term-conditions/) | Tourism-site copyright/use boundary |
| S48 | [Tourism Malaysia terms of use](https://www.malaysia.travel/term-of-use) | Website content rights |
| S49 | [Tourism Malaysia data portal terms](https://data.tourism.gov.my/terms-of-use) | Data portal separate from site; dataset-level entitlement review |
| S50 | [Visit Singapore terms of use](https://www.visitsingapore.com/terms-of-use/) | Website media and content rights distinct from open dataset |
| S51 | [STB Tourist Attractions dataset](https://data.gov.sg/collections/1621/datasets/d_0f2f47515425404e6c9d2a040dd87354/view) | Specific open-data candidate and historical field availability |
| S52 | [Singapore Open Data Licence](https://data.gov.sg/open-data-licence) | Permitted reuse, attribution and exclusions |
| S53 | [Vietnam government register — Law 91/2025/QH15](https://vanban.chinhphu.vn/?docid=214590&pageid=27160) | Identity and effective-date metadata only; privacy review gate |
| S54 | [Vietnam government register — Decree 356/2025/ND-CP](https://vanban.chinhphu.vn/?docid=216387&pageid=27160) | Identity and effective-date metadata only; legal interpretation pending |

### 12.1 Predecessor manifest

The following hashes identify the directly inspected input files, not an independently validated implementation or approval. Source files remain unchanged.

| Input | SHA-256 |
|---|---|
| `phucs-ecosystem-foundation-v0.1.md` | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |
| `TRIP-D01_Product_Charter_v0.1.md` | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| `TRIP-D02_Market_Competitor_Research_v0.1.md` | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| `TRIP-D03_Target_Users_and_Personas_v0.1.md` | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| `TRIP-D04_User_Problems_and_JTBD_v0.1.md` | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| `TRIP-D05_Travel_Journey_Mapping_v0.1.md` | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| `TRIP-D06_Living_Guide_Product_Model_v0.1.md` | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| `TRIP-D07_Feature_Architecture_v0.1.md` | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |

### 12.2 Document status

D08 is a desk-research deliverable and a proposed specification. Official source claims and modeled arithmetic are traceable; current commercial entitlements, specific data releases, asset-level rights, field-level approval, local benchmark results, actual invoices, privacy review and all acceptance executions remain open. No production code or technology/MVP selection. Source-policy registry, proposed freshness review intervals, city sampling and hypothetical traffic are research decisions for review, not adopted policies.
