# TripMate | Zero-Cost Development & Resource Strategy

| Field | Value |
| --- | --- |
| Artifact | TRIP-D09 |
| Version | 0.1 |
| Date | 2026-11-30 |
| Phase | 0 — Product Discovery |
| Supersedes | Planned D09 Business Model Exploration (no completed business-model artifact is assumed) |
| Status | User-established budget/project boundary; resource and architecture proposals for review; no implementation or measured capacity |
| Inputs | Ecosystem Foundation v0.1; D01–D08 v0.1; owner instruction on 2026-11-29/30 |
| Companion | [TRIP-ADD01 — Personal Project and Zero-Budget Decision Addendum](TRIP-ADD01_Personal_Project_Zero_Budget_v0.1.md) |
| Successor | D10 MVP Scope & Success Criteria, D11 Risk Assessment, D12 Review & Approval |

## Executive summary

TripMate is now a private personal software project for learning, personal travel utility and demonstrable engineering capability. The owner has explicitly set an incremental cash budget of **VND 0**, with no current intention to commercialize or publicly release the product. The revised goal is not a small commercial startup using introductory cloud credits; it is a reproducible, genuinely useful product that can be developed and operated using already available equipment and lawful no-fee resources. D09 replaces commercial economics with resource economics. It retains Living Guide, independent editable Trips, explicit access control, data provenance, revision safety and honest evidence boundaries from D01–D08.

The strongest candidate is a local, text-first vertical slice using a small rights-cleared guide corpus and a single application/database boundary. Add a local searchable open POI subset, optional licensed map assets and optional external navigation links in stages; do not require metered APIs, a public deployment, a GPU, global map imports, or a separately running geocoder/router for core planning. Maps URLs can open Google Maps without a developer API key [Z01]. That is an external handoff, not embedded live data or proof of route accuracy. Public OSM services have strict usage policies despite the open dataset [Z02–Z03].

A web-first or responsive-web candidate deserves comparison with native mobile development: it can support the existing computer and a phone browser without an app-store fee or iOS signing workflow. Native iOS development requires access to the appropriate Xcode environment; free personal provisioning is constrained and expires periodically [Z12–Z13]. Native Android remains a candidate if compatible hardware is available. PostgreSQL, SQLite, MapLibre, Python tooling, and local containers are options rather than a frozen stack. Docker Desktop is free for personal use under its current terms [Z10]; it is not mandatory. No hardware measurements were obtained, so all resource envelopes below are planning guardrails, not measured requirements.

Hosted free plans are optional experiments, not core dependencies: account limits, data handling, stop behavior, availability and vendor-specific terms must be independently reviewed. GitHub's current documentation meters private-repository Actions compute against a USD allowance, and chargeable excess is possible [Z14–Z15]. Firebase Storage requires Blaze billing [Z19], despite other Spark features being free. Google Cloud billing alerts do not impose a hard spending stop [Z20]. A free allowance on a paid-capable account is not a zero-budget guarantee. Default to disabled; require an explicit, auditable, fail-closed admission decision for each external service.

The recommended near-term deliverable is a local reproducible demo and a private evidence package. D10 must select the exact features and acceptance tests; D11 must review security, rights, data deletion and zero-spend risks; D12 must approve the revised plan and confirm ecosystem delivery priority. No product, test, data ingestion, deployment, purchase, subscription, public release, provider agreement or recruitment has occurred in D09.

## 1. Decision authority, scope and evidence

### 1.1 Hard constraints versus proposals

| ID | Statement | Authority / status |
| --- | --- | --- |
| ZC-01 | Personal project; no present commercialization or public release | USER — explicit current boundary |
| ZC-02 | Zero incremental monetary spend (VND 0) on development and operation | USER — binding; interpretation below |
| ZC-03 | Local-first development and resource strategy | USER — requested direction; implementation choices remain proposed |
| ZC-04 | No paid APIs, paid hosting, paid domain, new hardware purchase or paid developer distribution under this budget | Derived operational rule — necessary to enforce ZC-02, until owner explicitly changes budget |
| ZC-05 | No public service, public source repository, real-user upload, or remote deployment by default | Conservative operating proposal consistent with ZC-01; explicit private-pilot authorization still required |
| ZC-06 | Preserve independent Trip, authorized copy, isolation, permissions, provenance, explicit uncertainty and recovery | INH — D01, D06, D07; details pending D12 |
| ZC-07 | Choose a bounded and independently reproducible local baseline before optional cloud | PROP — recommended, not stack selection |
| ZC-08 | Retain unvalidated hypotheses as unvalidated; no invented product-market fit or primary research | INH — D02–D05 |
| ZC-09 | Retain one-major-track governance and separate project data; no implied OpsLens priority change | INH — Foundation §3, §7–9 |

Budget accounting boundary: count any additional cash obligation arising from TripMate, including VAT, subscription renewal, automatic overage, minimum deposit, paid trial conversion, purchases made through another ecosystem project, paid model inference, storage, traffic, SMS, data license, app distribution or domain registration. Existing internet/device/software entitlements may be used only if they require no additional payment and authorize this use. Electricity and wear, existing subscription costs and developer time are not economically zero; the owner is not authorizing new expenses. No paid tool is made free merely because it is already subscribed to by someone else. Do not consume an employer's credits or infrastructure without explicit permission. If the real requirement becomes zero electricity/internet consumption too, local computing is impossible; this document uses the incremental cash convention requested in the conversation.

Local-first here describes development and default operation: authoritative local data and a recoverable local runtime, not a promise of offline-first multi-device synchronization, CRDTs, phone-local storage, or continuous offline operation. An online-only client/server contract in D06 can still run on loopback or a private LAN without the public Internet. A phone cannot access a laptop-hosted app after the laptop is unavailable. D10 must declare that boundary rather than mislabel it offline travel support.

Evidence labels: USER = explicit instruction; INH = predecessor content; DOC = reviewed public official documentation; PROP = design or operating recommendation; CALC = reproducible illustrative arithmetic; OPEN = unresolved; NOT_RUN = no execution evidence. Vendor pages may be cached or change after review. Account-specific entitlements, taxes, region, contract and terms govern actual use. This is not a legal clearance, procurement authorization or machine benchmark.

### 1.2 What remains from D01–D08

| Source | Directly reviewed section / identity | D09 implications |
| --- | --- | --- |
| Foundation §1,3,5,7–9 | Separate B2C TripMate, G5 independent copy/edit/share, one major implementation track | Keep product identity and gate; personal/private operation rather than public launch; no shared paid resources |
| D01 §1,4–10 | Consumer product vision; PH-01–04; candidate MVP; budget/monetization open | Replace budget and release intent; do not discard core job or privacy |
| D02 §4.4,5.2–5.3,7–10 | Competitor benchmarks B01–08; commercial hypotheses; curated guide and draft comparison goals | Retain alternatives and curation feasibility; suspend monetization/willingness-to-pay work |
| D03 §5–9,12 | 12 proposed interviews, 10–15 range, two rounds, consent and empirical gates | Scale to a small private formative plan only by explicit amendment; no paid recruitment or false segment claim |
| D04 §8–12 | T01–T09, problem/solution/integrity gates, O-01–16 and LG-01–10 | Keep jobs and tests; evaluate effort and recurrence instead of payment; no scoring without evidence |
| D05 §7–12 | Service blueprint, EC-01–24, OP-01–10; no unsupported offline promise | Local topology changes touchpoints, not ownership or recovery rules |
| D06 §5,7–13,15 | Copy policy, fact status, revision, grant, privacy, INV/AS/AX, proposed online-only initial contract | Keep logical authority and separate source/Trip data; actual local storage, backup and sharing must uphold same contracts |
| D07 §3–8,9–10 | FE-01–32, dependency/release bundles, VS-00–05 | Prefer simpler deployment of these responsibilities; preserve conditional vs core distinctions; no architecture-to-feature parity assumption |
| D08 §3–6,7–11 | Source-field-operation rights, DAT-01–18, A/B/C/D paths, pricing/cost and provider gates | Promote lawful no-fee A, evaluate bounded B; hold metered C; consider local D only if justified by resource measurements |

The companion addendum lists the exact affected decisions and successor instructions. Earlier drafts stay immutable and are historical evidence; they are not silently rewritten. Existing primary research and acceptance tests remain unexecuted. No public deployment is required to prove a private product, but neither documentation count nor a personal case demonstrates a validated market.

## 2. Candidate topology and client strategy

### 2.1 Local-first topology (logical, not a deployment contract)

```mermaid
flowchart TB
  U[Local owner / authorized test identity] --> C[Local client: browser or native candidate]
  C --> A[Single local application authority]
  A --> P[Private trip and grant store]
  A --> G[Guide versions and permitted snapshots]
  A --> F[Eligible place and fact catalog]
  R[Source release manifest and rights policy] --> G
  R --> F
  O[Optional bounded data import] --> R
  A --> B[Local recovery / encrypted backup]
  A -. optional .-> M[Local map assets or permitted handoff]
```

All core state can be authoritative on a single machine. The source policy registry constrains the guide, trip projection, local file exports, logs and restores. It is not a license-granting service. A local network listener is an exposure boundary; loopback is not the same as binding to every interface. Default to loopback, deny external ingress and do not expose DB ports. Where a phone is used, a separately approved LAN access path needs authentication, host firewall and secure transport; do not use real trip details over an insecure test connection. No automatic router port forwarding or internet tunnel. Use test identities and role isolation to demonstrate access-controlled sharing even without a remotely available service; do not silently downgrade viewer authorization to a passwordless link. If D10 does not include actual remote viewing, document it as absent, not delivered. G5 still requires the approved sharing contract, which can be exercised locally with separate sessions.

### 2.2 Client alternatives

| Option | Strength | Constraint | Candidate disposition |
| --- | --- | --- | --- |
| Responsive web: React/Vite or Next.js, browser | One client, low-friction desktop and mobile UX testing; same local authority | Browser storage, installability and secure-context requirements; localhost is only on same device; Next server features may add complexity | First comparative prototype candidate; prefer simplest routing/state sufficient for task |
| PWA | Browser delivery and optional installable shell | HTTPS/secure context, service worker cache policies and browser support differ; installable does not mean offline data or native behavior | Conditional after explicit cache/revocation and phone access design |
| Flutter Android | Native client UX and cross-platform code potential | SDK, build time, JDK and emulator overhead; Android device availability unknown | Consider if native behavior is material; prefer existing physical Android over emulator if available |
| Flutter native iOS | Native iPhone experience | Xcode/macOS requirement; free Personal Team limited provisioning and periodic reinstallation [Z12–Z13] | Hold unless owner already has compatible Mac and accepts limits; no purchase, paid signing, paid CI |
| Desktop-only prototype | Lowest moving parts, local data | Less representative of in-trip phone use | Valid fallback and demo; state limitation |

Do not adopt a cross-platform framework simply because another ecosystem product uses it. The actual choice must compare one representative trip-editing task, input ergonomics, rendering smoothness, startup, state recovery, accessibility, local build reproducibility and machine usage. A PWA hosted locally is not an everywhere-accessible travel app. A native app also needs a lawful persistence/authority design; it cannot bypass D06. No store distribution or TestFlight is necessary for D09. The free Apple account permits personal testing using Xcode, with temporary provisioning (7 days per profile) [Z13]. No Mac availability is established. Android Studio's current Windows guidance lists 8 GB RAM for the IDE alone and 16 GB with an emulator, recommending 32 GB; these are vendor environment guidelines, not TripMate performance measurements [Z11].

### 2.3 Application and storage alternatives

| Layer | Lean candidate | Alternative when warranted | Selection test / caution |
| --- | --- | --- | --- |
| Application authority | Python modular monolith (FastAPI candidate) or one TypeScript application | Separate API + client where contract/value warrants | FE boundaries, transaction tests, consistent error behavior, no paid runtime. Avoid two backends serving same rules. |
| Transaction store | SQLite local file for small single-node workload [Z05] | PostgreSQL [Z06], PostGIS [Z07] if spatial/relational skills and concurrency justified | Compare revision races, durability, FK enforcement, backup/restore, query plans and developer overhead. SQLite is not a remote multiwriter service; use safe local storage, not a sync folder. |
| Spatial functions | Small local coordinates + bounded text search; explicit unknown | PostGIS or spatial analytical processing | Only supported distance/coverage semantics; straight-line distance is not a route ETA. Keep canonical authority separate from analysis. |
| Data processing | Python standard libraries, Pandas/Polars, DuckDB, SQL, GeoParquet/Parquet | Scheduled batch/advanced orchestration later | Pinned dependencies, memory bounded, partition/filter before load; no paid warehouse or unnecessary daemon. Overture docs demonstrate bounded download and DuckDB queries [Z08]. |
| Maps | Text plan + user-initiated external handoff | MapLibre GL JS/native plus rights-cleared local vector tiles, e.g. PMTiles [Z04,Z09] | Renderer ≠ map data; style/fonts/sprites/tiles licensed and local; measure rendering and disk. |
| Geocoding | Local searchable curated/open subset | Regional Nominatim self-hosted | No autocomplete against public Nominatim; bounded import and relevance test before service adoption. |
| Routing | Omit internal routing, explicitly unknown; external navigation handoff | Local OSRM/Valhalla regional graph | Need actual job, profile coverage, test graph/resources; no live traffic/transit promise. |
| Identity | Local app authority and distinct synthetic accounts/role tests | Private identity-bound access when authorized | Never hardcode one principal or bypass object access to simplify pilot; no SMS spend. |
| Media/storage | Local filesystem controlled by application; no real images required | Small authorized assets; hosted storage only separately cleared | File rights, path traversal, purge, backup; no copyrighted stock scrape. |
| Testing | Local unit, integration, contract and UI tests; synthetic fixtures | Private CI within hard stop only | Versioned test runner, deterministic inputs and actual outputs; no paid browser farms or model API. |
| Packaging | Native local processes / virtual environments | Docker Compose / WSL 2 when repeatability benefit outweighs cost [Z10,Z22] | Same setup on clean local profile; pin supported versions and license notices; no Kubernetes. |

The named components are evaluation candidates. PostgreSQL's license permits no-fee use and redistribution subject to its notice terms [Z06]; SQLite deliverable code is public domain as documented [Z05]. A library's license never licenses its dependencies or the data it handles. Inspect exact versions, dependencies, plugins, model weights, fonts and images separately. FastAPI documentation provides a local-development and self-hosting option [Z24]; do not use an optional cloud CLI/service by default. Do not interpret permissive licensing as support guarantees. Retain software bill of materials, dependency lockfile and notice register after selection. No implementation repository, package installs, build or architecture decision record has been created by this artifact.

## 3. Zero-fee geospatial and content strategy

### 3.1 Re-rank D08's candidate paths for zero spend

| D08 path | Revised feasibility under VND 0 | Promotion condition | Failure fallback |
| --- | --- | --- | --- |
| A | Recommended first: text-first, independently authored or licensed corpus | Rights by field/operation, exact versions and manual editing, private isolation | Use synthetic fixtures only when real content not cleared |
| B | Candidate after A: durable local open POIs, optional local map | Bounded release, attribution and applicable ODbL/share-alike review, quality and resource checks | Local names/notes without embedded map |
| C | HOLD: metered commercial enrichment; free tiers are not budget permission | Only reconsider under explicit change or separately verified no-fee, no-billing, compliant and hard-denied overage route | Unknown/missing fact; user may manually verify external source |
| D | Conditional: self-host geocoder/routing/tiles, bounded offline processing | Local capacity, real job, safe update procedure, lawful data and route/check quality | Catalog search, external link, no fake internal ETA |

Open data is a durable source candidate, not live verification. D08's 36 field-level rights groups, DD-01–10 and DAT-01–18 remain in force as proposals. The restriction on new spend does not expand any data rights. In particular, private/noncommercial status does not grant permission to scrape a tourism site, bulk cache proprietary tiles, store provider responses, republish reviews or use them for AI training. Reconcile source-version withdrawal and restores even on a local laptop. A backup is also a retained copy. Keep raw eligible releases and outputs separate from private Trips, with retention and restriction controls.

### 3.2 Practical free data candidates

| Source / data | Candidate use | Rights / limits | Admission work |
| --- | --- | --- | --- |
| Original authored guide and user-entered preferences | First guide corpus, curated days and anchors | Confirm author and any imported media/text rights; personal observations dated and scoped | Record evidence, original wording, source link where lawful; separate estimate from fact |
| OpenStreetMap regional PBF | Roads, places, geometry, optional hours tags | ODbL obligations for applicable reuse/derived database; separate public service rules [D08 S12–S17; Z02–Z03,Z23] | Exact regional release checksum, attribution, bounded geometry, record type/id; review mixed database obligations |
| Foursquare OS Places | POI identity/name/category/coordinate candidates | Open release Apache 2.0 as documented in D08; not paid API or premium fields; no default hours coverage [D08 S25–S30] | Inspect exact release, source provenance, closure flags, conflicts, license and no cost to access |
| Overture Places | Local POI subset, structured schema and release metadata | Theme/source-specific licenses; not blanket license for all themes [D08 S40–S41] | Bound by bbox/theme and columns; preserve source metadata; no entire-world download [Z08] |
| Wikidata | IDs, aliases, structured geographic knowledge | CC0 structured data; media separate; endpoint policies still apply [D08 S37–S39] | Limit scope, verify each property context, use file-level Commons rights or omit photos |
| STB Tourist Attractions / other open official datasets | Candidate reference for Singapore | Dataset-specific Singapore Open Data Licence and exceptions; linked images not assumed [D08 S51–S52] | Confirm release, freshness, coverage and attribution; do not treat historic fields as current |
| Vietnam.travel, Tourism Malaysia, venue sources | Manual verification and links where permitted | Website content often restricted; public access ≠ reuse [D08 S47–S50] | Use independently written guidance only with appropriate rights; record verification date and uncertainty; no automated scrape |

Do not require an external website or dataset download at runtime to create/edit a Trip. Use one city as the first feasibility corpus, proposed 20–50 selected places and 1–2 short guides, then expand only after evidence. Choose Kuala Lumpur or Singapore from the D02/D08 candidate geography based on permitted source, user relevance and effort, not a preselected winner. HCMC remains a useful optional benchmark for Vietnamese location handling. No location coverage claim is made. If a full country extract is larger than the project's current disk/time allowance, use a lawful smaller extract or bounded remote column/query download, or skip the provider entirely. Geofabrik lists regional PBFs [Z23]; its crawled page sizes are snapshots, not required downloads or current file-size guarantees. Overture's quickstart shows bounding-box extraction and SQL access without the need for a full global copy [Z08]. Do not use paid egress or a billing-enabled query engine for these operations.

### 3.3 Data preparation and refresh contract

Proposed pipeline: register exact dataset/product/license/version and permitted actions → acquire only selected geography/theme/columns → verify hash and file size → stage eligible raw data in excluded local path → validate schema, coordinate bounds, namespaces, nulls, duplicates, temporal provenance and license flags → normalize without destroying source identity → review uncertain entity matches → publish an immutable eligible catalog release → build small curated guide version → create independent Trip snapshot using D06 copy allowlist. Keep a rejected/quarantined count with safe identifiers; do not retain prohibited raw values in error logs. Preserve versioned ingest manifest, schema snapshot and deterministic transformation parameters. Do not merge conflicting names/coordinates solely on nearest-neighbor distance. No auto-overwrite of existing user itinerary. Withdraw prohibited fields and invalidate relevant checks while preserving lawful personal content. Apply DD-10 and DAT-05–07: missing, stale and disagreeing evidence do not mean feasible.

Cadence proposal: owner triggers ingestion and content review when developing or preparing a trip, not a paid continuous scheduler. For a trip, check critical hours/prices manually against lawful sources when needed; freshness rules are context-specific and must be chosen in D10/D11, not a universal invented TTL. Dataset release age is not observation age. Use source timestamp, fetch timestamp, validity scope, rights policy and applicable time zone where known. If unknown, record UNKNOWN. Keep a small stable synthetic fixture committed to a private repo; keep raw licensed releases and large assets outside Git with a reproducible manifest. Run tests on fixture independently of network.

### 3.4 Maps and navigation without billable APIs

| Level | Scope | Zero-cost route | Exit condition |
| --- | --- | --- | --- |
| MAP-0 | Text itinerary, names, addresses where lawful | No tile/render service | User can create, edit, find and share the supported plan without provider |
| MAP-1 | External navigation | Maps URLs with deliberate user click and minimum appropriate destination [Z01] | No developer API key, no automatic transfer of whole itinerary, credentials or private notes; clear notice of external service |
| MAP-2 | Map display for bounded area | Local vector tiles and local style/glyph/sprite assets with MapLibre; PMTiles candidate | Review source/asset license, attribution, correct place display, bounded disk, offline network audit |
| MAP-3 | Local routes | Regional OSM graph + OSRM or Valhalla candidate | Only adopted mode, graph version and local benchmark; no traffic, transit, ferry or accessibility promise unless separately supported |
| MAP-4 | Live provider search/ETA | Not admitted under current default | Owner must revise budget or demonstrate genuine no-fee hard-stop service and D08 clearance |

Google Maps URLs are not Google Maps Platform APIs; the former open another app or browser and do not require an API key [Z01]. Use independently permitted names or coordinates only. No scraping results back into TripMate, no embedding restricted data and no claim TripMate has its own navigation engine. Opening an external app is a disclosure to that provider; make it optional, minimize data and allow cancellation. The user controls any further route search in that application.

MapLibre GL JS is a rendering library with a BSD-3-Clause license [Z04]. It needs real assets. PMTiles is a read-only single-file tile archive using range requests for retrieval [Z09]; a local HTTP server or compatible packaging must support range requests and correct asset paths; a `.pmtiles` file alone is not an interactive map. Use bounded extents and zoom levels; check attribution, language, missing tiles, WebGL compatibility and offline request behavior. Never generate an offline archive by crawling the OSM Foundation standard tile endpoint: its policy forbids prefetch/bulk/offline use [Z02]. The Nominatim public server limits aggregate use to one request per second, forbids client autocomplete/systematic POI queries, requires identification, attribution and other controls [Z03]. Neither service is an unlimited backend, guaranteed fallback or automated agent endpoint. Default OFF; any deliberate interactive use requires full current policy review, no sensitive data, permitted purpose and rate/caching safeguards. Use self-hosted or licensed local data for bulk operations. A demo OSRM endpoint is not a contractual production service. OSRM's documented profiles include driving, cycling and walking; graph preparation is per profile and estimated durations are not live traffic [Z25–Z26]. Nominatim's current full-planet installation guidance recommends 128 GB RAM and at least 1 TB disk [Z27]; do not extrapolate exact city requirements from that, but avoid a planet import. Measure a bounded extract first.

## 4. Hosted free tiers and entitlement gates

The following is a public-plan snapshot reviewed 2026-11-30, not the user's account status. Plans/quotas may change. Free-plan claims are examples, not approvals. Local runtime is the default; use no new hosted account merely to save a few setup steps. Verify current plan, terms and stop semantics in account before use; never provision a payment-required service. No free trials, credits that expire into charges, paid marketplace add-ons, auto-upgrade, paid API keys, or switching billing plans to meet an entitlement. Any uncertain path stays off.

| ID | Candidate | Published free allowance / condition | Zero-budget disposition |
| --- | --- | --- | --- |
| FT-01 | Git local | No hosted usage required | Default: local version control and local test runs |
| FT-02 | GitHub Free, private repo | Current included Actions compute $12/month equivalent and 500 MB storage; Codespaces 120 core-hours/15 GB-month; LFS 10 GB storage/10 GB bandwidth per month [Z14] | Optional private code-only backup; disable metered products by default. Recheck every applicable billing SKU and product stop. Current docs allow budgets with blocking where supported [Z15]. Do not rely on outdated 2,000-minute claims or email alerts alone. |
| FT-03 | Supabase Free | 2 active projects; 500 MB database; 5 GB egress; 5 GB cached egress; 1 GB file storage; inactivity pausing after about a week; no automatic backups on Free [Z16] | Optional later private/synthetic trial, not canonical runtime. Separate user/rights approval, no paid upgrade; keep independent export/restore and local fallback. Do not issue artificial keep-alive traffic to bypass pausing. |
| FT-04 | Cloudflare Workers Free / Pages | Workers 100,000 requests/day, 10 ms CPU per invocation, 128 MB memory; Pages functions share request quota, static assets treated separately [Z17–Z18] | Not a full Python/Postgres replacement; only an approved remote experiment with access gating. Do not enable Workers Paid, other paid storage/bindings or open an unprotected URL. |
| FT-05 | Vercel Hobby | Personal noncommercial use; free plan has limits and generally pauses affected use on excess; documented 4 CPU-hours, 1M function invocations and other restrictions [Z21] | Fits current purpose in principle, not public release permission. Access controls may differ by plan; if private access cannot be guaranteed for no fee, do not deploy. |
| FT-06 | Firebase Spark | No billing details needed for most Spark features; product-specific restrictions [Z19,Z28] | Avoid Cloud Storage (Blaze required from Feb 2026); no Blaze upgrade, paid functions, SMS or chargeable external services. Optional synthetic experiment only after contract/authorization review. |
| FT-07 | Google Maps Platform | Billing-enabled project, product SKU free usage caps [D08 §8; Z20,Z29] | BLOCK by default; alerts alone not a spend cap. Maps URLs external handoff is separate. |
| FT-08 | Mapbox/HERE/Foursquare paid-capable APIs/MapTiler | Product-specific pricing, retention, coverage and possible paid overages [D08 §3,8] | HOLD: no default provider tokens; free quotas do not override budget/rights; verify exact current offer only if separately proposed. |
| FT-09 | Docker Desktop local | Personal use allowed without subscription fees under current terms [Z10] | Eligible candidate under personal license, not mandatory; skip paid cloud builds/scout features. WSL/native process alternative. |
| FT-10 | Apple free personal testing | Free Xcode testing on own device, time-limited provisioning; paid program for distribution [Z12–Z13] | Conditional on already available compatible Mac; no paid account or store submission. |

For private GitHub use, the project owner must inspect account-wide usage and other repositories sharing allowances; no assumption that the entire allowance is available. Set a zero spending hard stop where the actual billing controls support it, disable paid features and larger runners, short artifact retention, small files and no scheduled jobs by default. A hard-stop setting may not cover all products; if its scope or no-charge guarantee is unknown, keep the product disabled. GitHub's newer included-compute wording supersedes older minute-only summaries; verify actual plan in account. GitHub Free private source repositories are an optional remote backup, not an obligation to publish; do not upload secrets, real travel data, raw interview records, large assets or data whose license prohibits cloud processing. A private repository is not inherently an encrypted backup of private data.

## 5. Cost prevention and resource admission

### 5.1 Fail-closed control model

| ID | Control | Evidence to collect before enabling |
| --- | --- | --- |
| BUD-01 | No purchase, paid subscriptions, billing account attachment or credit-card requirement | Owner review and account/plan screenshot or documentary record with secrets redacted; if unknown, deny |
| BUD-02 | External provider allowlist defaults empty for runtime; no keys shipped by default | Config review and network audit of core path including fonts, glyphs, telemetry, images, retries and package callbacks |
| BUD-03 | Separate development-time package/dataset acquisition from runtime calls | Versioned lock, source manifest and allowed acquisition scope; offline local core test after setup |
| BUD-04 | Verify hard-deny overage for each approved optional product, shared billing scope and renewal | Account terms/settings, simulated quota exhaustion, no reliance on notification latency |
| BUD-05 | No silent fallback to paid service, new account, alternate paid endpoint or automatic plan upgrade | Failure tests and explicit user-visible unavailable/unknown state |
| BUD-06 | Restrict credentials and network destinations; avoid client-embedded secrets | Secret scan, environment separation, test-only keys if approved; review abuse paths |
| BUD-07 | Bound attempts, retry, parallelism, result size, timeout and deduplication for admitted services | Counter-based tests and logs with no restricted payload; D06 outcome reconciliation separate from retries |
| BUD-08 | Monthly review of actual charges for admitted accounts; zero obligation before/after experiment | Billing report or no-billing-account evidence; suspend if uncertain; no false invoice assertion |
| BUD-09 | No new hardware, recurring tunnel, domain, paid app signing, SMS or hosted AI/analytics | Dependency inventory and approval record; do not assume existing subscription rights |
| BUD-10 | Offboarding and incident handling | Disable credential/network path, revoke access, export permitted data, remove restricted cache, review incurred obligation without concealment |

For an approved genuinely no-fee quota, use a conservative internal budget in the same unit as the provider: for example, 70% warning, 80% local stop of the verified free allotment minus other account usage and in-flight work. These percentages are proposed guardrails, not a provider guarantee. Atomic counter reservation must happen before request; failed/retried requests may also consume units, and reset/time zones must match provider definitions. Reserve worst-case billable units (session vs request, route matrix elements, fields/SKU, storage byte-hours, egress); never estimate a universal conversion from calls to dollars. Account usage can arrive late; provider hard-deny remains necessary and a paid-capable API remains disabled under the default rule. For maps and routes, D08's commercial scenarios are retained as risk/sensitivity reference only. Do not treat a hypothetical $0 month as proof of no charge next month.

### 5.2 Budget scenarios (planning, not invoice data)

| Cost component | Local text-first | Local plus bounded open maps | Optional approved private cloud |
| --- | --- | --- | --- |
| New hardware | VND 0 | VND 0 | VND 0 |
| Software purchase | VND 0 | VND 0 | VND 0 |
| Paid API requests | 0 requests | 0 requests | 0 requests |
| Paid hosting / domain / storage | VND 0 | VND 0 | VND 0 only if no-fee admission proven |
| Additional labor cash | VND 0 (owner time unpaid) | VND 0 (owner time unpaid) | VND 0 (owner time unpaid) |
| Incremental service budget | VND 0 | VND 0 | VND 0 conditional; otherwise blocked |
| Resource burden | Low candidate, not measured | Higher data preparation, disk/CPU | Account management, data handling, possible pause and quota |

This is an intended cost configuration, not actual historical spend. No electricity consumption or bill is measured. If any component cannot operate at no incremental cost, narrow scope or stop. Never authorize a small charge just to complete a test. No revenue assumptions offset expenses. Use a budget evidence ledger (empty template below):

| Service / asset | Operation | Fee / unit and evidence date | Max allowed cash | Hard stop evidence | Approval / status |
| --- | --- | --- | --- | --- | --- |
| TBD | TBD | TBD | VND 0 | TBD | NOT_APPROVED |

## 6. Hardware, workload sizing and operational fit

### 6.1 Machine inventory before stack selection

No current CPU, total RAM, free SSD, GPU driver/VRAM, OS build, virtualization status, existing Mac/Android test device or network measurements are verified here. A Windows laptop is a working context assumption; verify it. No new device or storage purchase is allowed. Inventory OS and architecture, logical cores, RAM, available disk on actual project volume, file system, virtualization/WSL compatibility, GPU/WebGL capability if map used, network access, local backups and current workspaces competing for resources. Record idle system use, not merely advertised machine capacity. Record tool versions and OS compatibility. Do not inventory or upload unrelated files or device identifiers. GPU is not a core requirement. The existing thesis/AI hardware is not a guarantee of current availability and Vision remains separate.

### 6.2 Proposed working envelopes (not vendor requirements or measured figures)

| Profile | RAM installed | Incremental project working disk target | Candidate operating shape | Do not assume |
| --- | --- | --- | --- | --- |
| H1 constrained | ~8 GB | Up to 5 GB for project data/builds before review; toolchain space measured separately | Browser + single local process, small catalog, SQLite evaluation; no emulator, no parallel map import | That WSL/IDE/emulator all fit |
| H2 moderate | ~16 GB | Up to 15 GB project data/builds before review | Local app + database; one controlled ingestion job; optional bounded map; existing device instead of emulator where practical | That a full country/planet geocoder fits |
| H3 comfortable | ~32 GB or more | Up to 30 GB project data/builds before review | Compare PostgreSQL/PostGIS, map generation, one routing profile on bounded graph; still stop on measurement | That global imports or always-on heavy services are justified |

These are proposed project-specific ceilings, not requirements to buy hardware. All include temporary and retained project data, logs, database, exports, test fixtures and container/build artifacts; pre-existing IDE/SDK and shared OS caches must be inventoried separately. If free capacity cannot accommodate both normal operation and a safe restore/build margin, reduce scope. Maintain at least max(10 GB, 15% of volume capacity) free as an initial owner-review threshold; a machine already below threshold must not start imports until safe capacity is available. Target total observed system RAM below 80% sustained during a test and no prolonged heavy paging; prefer one ingestion worker and stop optional components before heavy imports. Set explicit WSL memory/CPU caps only after measuring host demand. Microsoft's WSL documentation exposes `.wslconfig` resource limits; default WSL2 memory is 50% of Windows RAM, and swap default is based on host memory [Z22]. Do not assume these defaults are optimum. Do not disable protections or allocate all RAM to containers. Shut down development services when not used.

### 6.3 Illustrative storage and work models

Use decimal MB/GB in this section; actual OS tools may use MiB/GiB. For a selected subset, estimate before import: peak disk = input + staged decompressed material + processed DB/index + temporary workspace + final map/archive + retained previous version + backup + build/log/tool artifacts. Input compression ratio and index amplification are unknown until measured. Do not compute a single arbitrary global multiplier. Admission uses measured peak or worst-case documented bound, available disk minus reserve, and agreed project ceiling.

| Illustrative local corpus | Assumptions | Arithmetic | Scope note |
| --- | --- | --- | --- |
| Small curated baseline | 50 POIs × 2 KB normalized fields; 2 guides × 30 activities × 2 KB; 20 test trips × 30 items × 2 KB | 100 KB + 120 KB + 1,200 KB = 1,420 KB logical payload | Excludes indexes, DB overhead, versions, source raw, backup and media |
| City-scale reference subset | 10,000 POIs × 2 KB | 20 MB logical payload | Measure actual distribution; raw geometry/index may be much larger |
| Optional media | 100 permitted compressed images × 250 KB | 25 MB | Images optional; license review per asset; no default download |
| Illustrative map archive | 200 MB measured example placeholder; one current + one previous + one restore copy | 600 MB retained plus temp/build | Not an estimate of any actual city archive; replace with real file sizes |
| Logging | 2,000 minimized events × 1 KB | 2 MB logical payload | Prefer test logs without private route or personal contents; retention limit to review |

These examples are CALC and not actual file sizes. Do not store sensitive actual travel data simply to exercise a data pipeline. Workload/resource planning is about bounded artifact sizes and time, not MAU forecasts. A small local plan may have fewer than 50 places; scale only if task relevance requires it. Measure ingestion wall time, peak RSS/system commit, peak disk, output sizes and temporary cleanup; distinguish cold start, first import and routine edit. No numeric performance claim without measurements.

### 6.4 Resource benchmark protocol (NOT_RUN)

| Test | Workload | Measurements / proposed threshold |
| --- | --- | --- |
| HW-01 | Host idle then IDE/browser plus application and store | Record RAM, CPU, project disk and startup; no severe paging; remain in reviewed profile |
| HW-02 | Create two trips from one guide; 30-item reorder and concurrent stale revision | Core correctness first; report p50/p95 end-to-end save/read over 30 repeatable actions, warm/cold separately; propose p95 local save/read under 1 s for review, not established SLA |
| HW-03 | Ingest 50 then 1,000 then up to 10,000 eligible fixture rows, real source separately | Peak disk/RAM, rows accepted/quarantined, processing time; stop before reserve violated; no lost records or unknown licenses |
| HW-04 | Optional map bounded viewport zoom/pan and device browser | Frame responsiveness, memory, initial load, missing assets, all outbound requests; no unapproved tile/glyph calls |
| HW-05 | Optional local routing graph build, one region/profile | Input/output/temp sizes, peak RAM, graph build and route latency; do not start if budget unknown; no false ETA |
| HW-06 | Simulated outage/network off after setup | Create, edit, reload, permission, recovery and unknown fact semantics; client/network limitations explicitly labeled |
| HW-07 | Backup and restore to clean separate local path | Time, restore hashes/record counts, deleted/restricted records not resurrected; no overwrite of only working copy |
| HW-08 | Phone access if adopted | Host availability, transport, authentication, wrong identity, disconnect; no claim offline use away from host |

All are proposed tests with synthetic input sizes. Benchmark only after D10 scope and engineering setup approval. Record hardware profile, versions, fixture hash, run ID, date, network mode, resource tools, actual samples, failures and limitations. If H1 cannot comfortably support two local components, choose simpler topology; if H2 cannot support the map or importer, remove optional module; never purchase memory to pass a proposed threshold. Functional integrity cannot be traded away for performance.

## 7. Local operating model and maintenance

### 7.1 Workspaces, identity and safe local use

Define four logical environments, not four paid services. A disposable fixture environment contains deterministic synthetic accounts, guide versions, trips and source policies. A development environment uses the same contracts and a separate data store. A private personal environment may contain real owner data only after the applicable D08/D11 rights, privacy, retention and recovery gates. A clean demonstration environment uses sanitized or synthetic content. Separate credentials, environment config, database paths and manifests. Never reuse OpsLens databases, research participant records, thesis records or commercial account tokens. A local disk is not automatically safe from another account, malware, synchronization or accidental repository upload. Use OS account access controls, device encryption if available, local application authorization, private config and redacted diagnostics. No public host or externally accessible DB by default.

| Operation | Local default | Review / recovery |
| --- | --- | --- |
| Start | Start only selected processes on demand; validate config, migration and rights policy | Missing dependency is an explicit failure; no auto-enable hosted replacement |
| Read/write | Authoritative local store; atomic equivalent, revision check and operation ID per D06 | A stale write is rejected; unknown operation outcome reconciled before retry |
| Guide refresh | Manual approved import and immutable release | Failed import cannot replace last valid catalog; no trip overwrite |
| Check / route | Optional supported checks and local assets | Missing provider is unknown or unavailable, not 0 time or feasible |
| Share | Separate identities/sessions on same authorized local authority; if actual LAN access selected, controlled endpoint | Viewer cannot write; close/revoke respected; no remote-access or offline recall claim |
| Backup | Consistent local snapshot, manifest and permitted retention | Encrypt or protect where available; restrict access; test restore to separate path |
| Cleanup | Remove temporary files, expired eligible caches and withdrawn records according to approved rules | Reconcile tombstones and rights before serving restored data |
| Stop | Graceful termination; preserve confirmed writes; clear volatile secrets | Restart/reload, verify saved revision; unknown outcome remains explicit |

A one-person project can hold multiple roles without assuming independent review has occurred. The owner is accountable for budget and scope; the same person may act as developer, curator and operator. Critical security/data tests still need reproducible evidence. Review with a consenting second person if feasible, but do not invent a reviewer or require paid assistance. Independent review remains an open risk if absent.

### 7.2 Recoverability without paid backup storage

Use the selected database's consistent backup/export mechanism (not an arbitrary copy of an actively written file). Keep a manifest of schema version, data version, date, hash, backup scope, encryption/access requirements and rights/retention exclusions. Store code, migrations and small fixtures in version control; large authorized source files remain separately retrievable or locally versioned. Maintain at least one independent recoverable copy on already available storage if lawful. A second directory on the same SSD protects against some logical mistakes, not disk failure. If no spare device or independently authorized storage exists, report device-loss risk rather than claim disaster recovery. No purchase of external storage is allowed. A private source repository may be used for sanitized source/fixtures only under FT-02; it is not a data backup service.

Proposed cadence for review: backup before migrations, before a real content release and after important changes; weekly during active work if there is sufficient space; no automatic paid scheduling. Rotate backups under approved retention; provisional keep one current and one last known-good snapshot if lawful and capacity allows. These are suggestions, not an approved retention period for sensitive data. D11 must specify actual deletion, restriction, encryption and recovery behavior, including when it is impossible to purge a copy already exported to another party. Test a restore after migration, verify counts/hashes and replay critical contracts against the restored data. Reapply source restrictions and deletion tombstones before serving; never resurrect restricted/deleted objects. Keep versioned code/fixture reconstruction separate from personal data restoration. Do not expose backup paths or operation metadata to viewer roles.

### 7.3 Sustainable workload management

| Activity | Proposed per-cycle effort cap | Evidence / stop rule |
| --- | --- | --- |
| Small guide authoring and field verification | Start with 1–2 guides; record active minutes and corrections per guide; one short content session per iteration | If maintaining facts consumes more time than building the validated core, narrow geography/fields and label missing |
| Open data import and DQ | One release/one bounded geography per evaluation | Stop on source ambiguity, disk/RAM ceiling, unstable schema or duplicate conflicts |
| Feature development | One dependency-complete vertical slice at a time | No parallel module parity or another major ecosystem implementation track without priority review |
| Test and evidence | Run targeted checks on changes; full relevant contract rerun before internal demonstration | Do not accept a failing critical case for speed; failures retained with issue and rerun |
| Maintenance | Review dependency advisories, source terms/expiry, backups and cost settings when resuming active work and before demo | Block affected feature if dependency or rights changes; no forced always-on maintenance |

No calendar promise or fixed hours are derived from this table. Owner time is a real resource: record planned vs actual hours, interruption cost and maintenance burden; decide after measured first slice. Prioritize work that proves product utility or an engineering competency, not a long list of frameworks. Avoid a paid observability stack; use structured local logs and bounded, redacted test reports. Avoid an always-on scraper, Airflow/Kubernetes, Kafka, Redis, paid vector DB, managed feature store, data warehouse or AI API merely to make the portfolio appear more complex. These are later options only if an adopted requirement proves the need and zero-cost feasibility is established.

### 7.4 Private deployment and phone access alternatives

| ID | Distribution mode | Network / data risk | Disposition |
| --- | --- | --- | --- |
| DEP-01 | Loopback local demo | No remote access; normal local process risk | Preferred for early development and recorded demo |
| DEP-02 | Private LAN demo | Host must be running/reachable; other LAN devices may be untrusted | Conditional: authenticated endpoint, firewall, transport/security review and explicit device/session testing; no production secrets in insecure demo |
| DEP-03 | Private browser/PWA with locally available data | Secure context, cache, browser eviction, offline grant revocation and stale data complexity | Conditional later; do not claim it works away from laptop until tested |
| DEP-04 | Android local install | Existing compatible Android and SDK/signing access needed; device and data security | Candidate; no paid store distribution; test clean install and loss of host separately |
| DEP-05 | iOS local install | Needs compatible Mac/Xcode; short-lived free Personal Team signing; app capabilities limited | Hold unless existing resources verified; responsive web alternative |
| DEP-06 | Private hosted free-plan experiment | Internet ingress, platform logging and data transfer; access features may be paid; quota pause | Opt-in separate review only; no public app by default; synthetic data first; no paid tunnel/domain or unverified access |
| DEP-07 | Public hosted service/store release | Commercial/distribution, privacy, operational and new spending implications | OUT under current owner intent; revisit only through new decision |

Private hosted code and private deployment are distinct. A private repo does not make its deployed website private. An obscure URL is not access control. Local user sessions can prove permission behavior, but not public-scale security or continuous service availability. Record a clear supported environment statement for the demo: host OS/versions, required data files, connection type, supported device paths, whether internet is required at setup or runtime, supported source states and unsupported features.

## 8. Progressive delivery recommendation and portfolio strategy

### 8.1 Candidate sequence, not an approved MVP or schedule

| Stage | Candidate result | Gate / D07 trace |
| --- | --- | --- |
| RZ-00 — Review | D10 scope, D11 risk, D12 owner decision and priority review; machine inventory and rights/budget checklist | No implementation authorization implied; Foundation G4 or priority review and TRIP-001/TRIP-002 dependency remain |
| RZ-01 — Local foundation | Reproducible toolchain, deterministic synthetic fixtures and one private application authority | VS-00; FE-01–07,27; resource/budget controls and source permissions; no real personal data before relevant gates |
| RZ-02 — Living Guide core | Discover/preview → independent create → read → manual edit/reorder → safe retry/reload | VS-01/02; FE-08–15,18,24,26; test applicable INV/AS/AX, version isolation and exact rights |
| RZ-03 — Controlled sharing | Owner/viewer local identities, grant/read/revoke/remove | VS-03; FE-19/20–23 as chosen; full effective access bundle and lifecycle; no anonymous public links |
| RZ-04 — Data evidence | Bounded original/eligible open POI corpus and reproducible DQ pipeline | VS-04; FE-05–09,15–18; only selected facts/checks; no paid services; lawful manifest and measured local quality |
| RZ-05 — Optional map/retrieval | Evaluate MAP-1 then MAP-2, supported read/phone behavior; only add MAP-3 if justified | FE-24/25/29 and D08/D11 permissions; no external provider dependency for write/read |
| RZ-06 — Private demonstration | Clean local reproduction, actual test manifest, small consented formative task if approved | D10 rubric, D11 critical controls, G5 owner review; no commercial/public release |
| RZ-07 — Re-evaluate extensions | Expenses, journal, landmark AI, offline sync or remote use only with separate resource/rights/value gate | D07 deferred register; no default implementation or additional spend |

The sequence is intentionally not the only possible order: if data quality is central to a selected vertical slice, a tiny approved real reference corpus can precede RZ-02, after privacy/rights approval; if a viewer is not needed for personal daily use, local multi-identity verification can still cover the approved G5 contract. Do not remove authorization simply because actual pilot group is small. D10 must explicitly identify every selected and unsupported feature. Complete critical controls before introducing real data even if a later stage contains additional tests. Test synthetic provider failures using fixtures, not paid network calls.

### 8.2 Research effort appropriate to a private project

D03's original 12 interviews (6+6, up to 15), segment rubric and 4 cells remain a valid commercial-quality discovery plan, not a requirement to spend money. Proposed amendment: start with one documented owner workflow reconstructed from actual travel planning, and 2–4 voluntary participants if available, in one short formative round. No incentives, paid ads, paid participant panels, data purchases or pressure; obtain informed consent, allow refusal, collect only necessary details, and avoid identifying/precise locations in evidence. Run one matched comparative task against the owner's actual existing method; use accessible free incumbent features or manually documented workflow, disclose if paid features unavailable. Include negative cases and one successful incumbent workflow where possible. Use D03 evidence taxonomy and D04 episode/JTBD codebook; do not count self experience as independent participants or imply population estimates. Smaller scope is a proposed change needing D12 approval, not evidence that D03's empirical gate is met. No fabricated quotes, counts, scores or interviews. If no participants are available, report a private owner case study plus deterministic task/contract tests, leave target personas and differentiation unvalidated, and record an explicit D12 scope decision. No current travel data or prior expense records are imported by this document.

### 8.3 Evidence package for a personal product

| Evidence artifact | What it proves when actually produced | What it does not prove |
| --- | --- | --- |
| README + architecture decision records + locked dependencies | Reproducible setup and justified scope | Scalability or correctness by itself |
| Data source/rights manifest + pipeline outputs and DQ report | Versioned ingestion, normalization, provenance and data quality handling | Universal coverage or legal clearance without documentary rights review |
| Conceptual-to-physical model + migration/transaction tests | Data modeling and consistent independent trips | Absence of all security bugs |
| Actual acceptance runner output + fixture hashes | Executed cases for selected scope, with observed pass/fail | Unexecuted tests, market demand or production security |
| Local performance/resource measurements + zero-charge configuration evidence | Tested operation on known hardware, scope and resource usage | Universal zero TCO or future plan guarantees |
| Private demo video/screenshots using synthetic data | Actual working flow and UX | Real users or public availability |
| Honest retrospective and optional later sanitized case study | Trade-offs, limitations, iteration and competencies | Commercial traction or employer endorsement |

No case study is automatically public. Keep evidence package private now; any later sanitized recruiter-facing artifact needs separate publication approval and data/asset review. No dependency on paid hosting to show the project. Portfolio evidence can be shown privately from local app, sanitized recording or exported document. Do not expose home network, identity tokens, personal trip dates or participant data. Maintain independent OpsLens and TripMate evidence. Use real local logs and test outputs only after execution, not a mock dashboard claiming results.

## 9. Verification, blockers and decision register

### 9.1 Resource acceptance scenarios (all NOT_RUN)

| ID | Scenario | Expected result | Upstream trace |
| --- | --- | --- | --- |
| ZT-01 | Core runtime with all paid provider keys absent, network denied after setup | Selected local guide-create-edit-read flow completes; no unapproved requests or false save | FE-08–14,24,26; AS-01–06,13,16,21; DAT-08 |
| ZT-02 | Missing/invalid source rights on imported field | Publication/copy denies affected field; no forbidden caching | FE-05–10,15; INV-03–05,13; DAT-01–03 |
| ZT-03 | Attempt enabling service requiring billing or unknown hard-stop | Configuration rejects or feature remains disabled; no account creation/purchase | BUD-01/04/05; DAT-16; FD-11 |
| ZT-04 | Approved optional no-fee service reaches cap with concurrent retry | Admission stops before local limit; unavailable state; no fallback to metered service | BUD-04/07; FE-03,17,25,26; DAT-16 |
| ZT-05 | Optional map missing local asset or network request blocked | Text plan remains accessible; missing map explicitly disclosed | FE-24/25; AS-13/21; DAT-08 |
| ZT-06 | User invokes external navigation link | Minimum permitted destination and explicit action; no private notes, result ingestion or API key | FE-24/25; INV-13/19; DAT-14/18 |
| ZT-07 | Source update with two existing Trips and user edits | Existing authorized edits stable; relevant fact/check status re-evaluated | INV-04/09/14; AS-05/12/22; DAT-07/11 |
| ZT-08 | Local device B submits stale revision; lost response then retry | No overwrite/duplicate; reconcile logical outcome | FE-03/04/10/12/26; AS-03/16–18; AX-01/02 |
| ZT-09 | Two local accounts; viewer attempts write; revoke or close | Effective server authorization denies unauthorized reads/writes | FE-01/02/19–23; AS-14/15/19/23; AX-06 |
| ZT-10 | Private data or secrets appear in fixture/repo/diagnostic scan | Reject export/upload, redact before retention | INV-13/19; FE-05/27/31; DAT-14/18 |
| ZT-11 | Controlled import approaches disk/RAM threshold | Stop safely, preserve last valid store, no purchase or remote paid fallback | HW-03/05; FD-03/11; D08 source policy |
| ZT-12 | Clean environment rebuild with pinned versions and permitted fixture | Reproduce selected functionality with manifest and recorded deviations | Foundation §7; FE-27; INV-20 |
| ZT-13 | Restore prior backup after deletion or source restriction | Reconcile tombstones and rights before exposure; restore does not resurrect prohibited content | FE-05/07/21/23; AX-10/12; DAT-12 |
| ZT-14 | Phone cannot reach stopped local host | Clear unsupported/disconnected state; no assertion of offline sync | FE-24/26/29; AS-20/21; DAT-15 |
| ZT-15 | Free hosted service pauses or access protection unavailable | Disable remote experiment; local source/plan remains; no automatic paid upgrade | BUD-05; DEP-06; FT-03/05 |
| ZT-16 | Billing review after optional use; shared account other usage | Verify applicable account charge evidence; if any obligation/uncertainty, suspend and escalate | ZC-02; BUD-04/08/10; DAT-16 |
| ZT-17 | Unapproved public deploy or public repository setting | Release checklist denies; no personal data exposure; explicit owner review required | ZC-01/05; INV-11–13/19 |
| ZT-18 | Small personal evaluation with no participants | Only observed owner/fixture evidence; no validated segment, demand or fabricated comparison | D03 empirical gate; D04 T01/T08/T09; INV-20 |

These supplement, not replace, the D06 AS-01–24/AX-01–12 and D08 DAT-01–18. D10 must select applicable cases and explicit non-support tests; all critical adopted rights/privacy/integrity and budget tests must pass before real data/pilot. An unadopted feature can be absent, but its absence must not weaken other controls. No test has been executed. Account hard-stop verification and source rights approval require documentary evidence beyond fixture tests.

### 9.2 Risks and practical responses

| ID | Risk | Proposed control / disposition |
| --- | --- | --- |
| ZR-01 | Unexpected metered fee or trial conversion | No billing-enabled provider; deny unknown; BUD-01–10; inspect account and actual obligations before use |
| ZR-02 | Free tier pauses, changes terms or loses data | Local canonical baseline and recoverable exports; no dependence; suspend optional service |
| ZR-03 | Local machine lacks capacity | HW measurements, narrower extracts and client/runtime choices; no hardware purchase |
| ZR-04 | Wrong assumption that local = phone offline | DEP capability statement and disconnect tests; no automatic sync scope |
| ZR-05 | Open dataset has restricted subfields, incomplete hours or conflicting identity | D08 field/operation rights, provenance, DQ, explicit unknown; quarantine or exclude |
| ZR-06 | Unmaintainable curation or data engineering | Bounded first city, manual release cadence, measure actual effort; scope reduction |
| ZR-07 | Source withdrawal/deleted trip restored from backup | D06 lifecycle, D08 DAT-12; protected restore and approved retention |
| ZR-08 | LAN/private cloud exposure or leaked credentials | Loopback default, firewall and auth, no public URL, secret scan, redacted logs |
| ZR-09 | Disk failure and no independent storage | Declare residual risk; rebuild synthetic demo from versioned fixture; personal data use only if acceptable recovery reviewed |
| ZR-10 | Scope inflation for portfolio or incumbent parity | D07 vertical slice and D10 gate; no paid or complex infrastructure for appearance |
| ZR-11 | Research evidence weaker after sample reduction | D03 protocol remains source; document reduced scope, negative cases and no market claims |
| ZR-12 | Native iOS unavailable without Mac or paid distribution | Test responsive browser first; hold native iOS; no device purchase |
| ZR-13 | Local/private usage interpreted as license exemption | D08 rights controls still apply; source-specific review; no copied restricted content |
| ZR-14 | Existing subscription/credits shared across projects | Separate project entitlement review; no shifting costs; Foundation governance |

### 9.3 Decisions and exit record

| Decision ID | Disposition | Authority / remaining work |
| --- | --- | --- |
| D09-DEC01 | Replace Business Model Exploration with resource strategy | USER; supersedes planned D09 in earlier handoffs |
| D09-DEC02 | VND 0 incremental spend, private personal project, no present commercialization/public release | USER; effective boundary; change only by owner |
| D09-DEC03 | Local-first baseline, no required external runtime | USER direction + PROP interpretation; topology subject to D10 and engineering review |
| D09-DEC04 | Text-first D08 A, evaluate bounded B, hold metered C, local D conditional | PROP; rights/capacity/utility gates remain |
| D09-DEC05 | Compare responsive web with native options; no client selection | PROP; machine/device inventory and workflow prototype needed |
| D09-DEC06 | Optional free cloud only after no-fee/rights/private access review | PROP strict implementation of budget; account entitlements OPEN |
| D09-DEC07 | Budget admission and fail-closed controls | PROP; implementation and audit NOT_RUN |
| D09-DEC08 | Bounded resources, one-city initial corpus and on-demand operating model | PROP; measure and revise; no corpus or city winner approved |
| D09-DEC09 | Reduce primary research to optional private formative round | PROP; explicitly revise D03 gate at D12; no segment validation implied |
| D09-DEC10 | Private evidence package; optional later sanitized publication only after approval | PROP aligned with USER boundary |
| D09-DEC11 | Preserve domain contracts and ecosystem delivery policy | INH; no stack, MVP or implementation approval |
| D09-DEC12 | B13D separates configuration deployment from live cloud operation | USER, 2026-12-01. Only the approved configuration-only pilot on `tripmate-518b6` can use the impact assessment in [the B13D decision record](../decisions/B13D-d09-configuration-gates.md). |

D09 document exit: source reconciliation, public documentation research, free-tier inventory, resource envelopes, zero-cost controls, operational strategy, test plan and companion addendum delivered. Empirical/implementation exit: NOT MET. No hardware access, provider account inspection, API calls, real dataset inspection, setup, cost transaction, actual invoices, user research or benchmark performed. No data source, license clearance, release, final scope or client/server/database stack approved. The binding budget and project intent are distinct from resource recommendations. D10 selects scope and success criteria under the new constraints; D11 reviews ZR and inherited risk controls; D12 formally reviews amended evidence gates and one-major-track priority before implementation.

The B13D amendment preserves the operating limits of 5,000 document reads/day, 2,000 document writes/day, 1,000 document deletes/day, 100 MiB database storage and 1 GiB monthly outbound, with VND 0 incremental spend. Gate A uses a separate, scoped and time-bound Owner approval plus a fresh isolation and impact check. Record its outcome separately from the D09 measurements. `NO_SAMPLES` stays unknown and API response sizes remain diagnostic. Gate B requires explicit approval and the existing numerical evidence and headroom for all five limits before any pilot data or live operations.

## 10. Source register and reproducibility

External sources below were consulted 2026-11-30 unless explicitly attributed to D08's 2026-11-29 desk research. Links may return updated pages or cached historical snapshots; recheck exact plan, policy and version before enabling any service. References support specific factual statements, not architecture approval. No live account or licensing contract was inspected. Technical candidates without a specific reviewed license entry (e.g. individual packages, Valhalla, PWA plugin, UI framework) are unselected and require version-level verification. D08's source register remains authoritative for its historical findings; do not treat its price model as a current approved budget.

| ID | Official source | Reviewed fact / use |
| --- | --- | --- |
| Z01 | [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) | Keyless external navigation/search; not Maps Platform embedded API |
| Z02 | [OSMF Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) | Public tile restrictions, attribution/cache, no bulk/offline downloads |
| Z03 | [OSMF Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) | Public endpoint limits and restrictions; self-hosted distinct |
| Z04 | [MapLibre GL JS repository](https://github.com/maplibre/maplibre-gl-js) | Renderer and BSD-3-Clause license |
| Z05 | [SQLite copyright](https://www.sqlite.org/copyright.html) | Public-domain deliverable code; caveats about build scripts |
| Z06 | [PostgreSQL license](https://www.postgresql.org/about/licence/) | No-fee license subject to notices |
| Z07 | [PostGIS manual](https://postgis.net/docs/) | Spatial types, index and processing capability; development manual snapshot, not selected release |
| Z08 | [Overture quickstart](https://docs.overturemaps.org/getting-data/) | Bounded download, GeoParquet, DuckDB access |
| Z09 | [Protomaps PMTiles concepts](https://docs.protomaps.com/pmtiles/) | Read-only archive and HTTP range requests |
| Z10 | [Docker Desktop license](https://docs.docker.com/subscription-billing/desktop-license/) | Personal use free; Desktop terms differ from Engine |
| Z11 | [Android Studio install](https://developer.android.com/studio/install.html) | Current Windows IDE/emulator RAM guidance |
| Z12 | [Flutter iOS tooling](https://docs.flutter.dev/platform-integration/ios/setup) | Xcode dependency and iOS device build path |
| Z13 | [Apple developer account overview](https://developer.apple.com/help/account/basics/about-your-developer-account/); [Apple program options](https://developer.apple.com/get-started/) | Free personal signing limits and paid distribution membership |
| Z14 | [GitHub included usage](https://docs.github.com/en/billing/reference/product-usage-included); [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | Current compute allowance, storage and private usage billing |
| Z15 | [GitHub budget controls](https://docs.github.com/en/billing/how-tos/set-up-budgets) | Blocking versus notification, product/account scope |
| Z16 | [Supabase pricing](https://supabase.com/pricing); [Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) | Free quotas, pausing, backup limitations |
| Z17 | [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/) | Free request, CPU and memory limits |
| Z18 | [Cloudflare Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/) | Static versus function usage, shared quota |
| Z19 | [Firebase Storage billing changes](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) | Blaze required from February 2026 |
| Z20 | [Google Maps cost management](https://developers.google.com/maps/billing-and-pricing/manage-costs) | Alerts do not cap spend; quotas and billing units differ |
| Z21 | [Vercel Hobby plan](https://vercel.com/docs/plans/hobby); [Account plans](https://vercel.com/docs/plans) | Personal noncommercial eligibility, included usage and exhaustion |
| Z22 | [Microsoft WSL configuration](https://learn.microsoft.com/en-us/windows/wsl/wsl-config); [Docker WSL backend](https://docs.docker.com/desktop/features/wsl/) | Resource settings and host compatibility |
| Z23 | [Geofabrik Asia extracts](https://download.geofabrik.de/asia.html) | Regional OSM data availability; sizes change |
| Z24 | [FastAPI documentation](https://fastapi.tiangolo.com/) | Local application/API development and optional hosting distinction |
| Z25 | [OSRM project](https://github.com/Project-OSRM/osrm-backend) | Local routing engine, preprocessing, BSD-2-Clause software |
| Z26 | [OSRM profiles](https://github.com/Project-OSRM/osrm-backend/blob/master/docs/profiles.md) | Car/cycle/walking profiles, per-profile preparation |
| Z27 | [Nominatim installation](https://nominatim.org/release-docs/latest/admin/Installation/) | Full-planet hardware guidance; not city benchmark |
| Z28 | [Firebase billing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) | Spark and Blaze distinctions |
| Z29 | [Google Maps Platform getting started](https://developers.google.com/maps/get-started/) | Billing-enabled project required; old credit language not relied on |

For OSM license and guidelines, Foursquare OS, Wikidata, Overture theme licenses, STB and tourism-source limitations, see D08 S12–S17, S25–S28, S37–S43 and S47–S52. Those D08 conclusions are inherited from its reviewed sources; the exact license/product/release still must be verified before any ingestion. No assumption that a data provider's entire catalog is free. This report's additional web research focuses on operational admission, local tools and hosted free-plan constraints rather than reperforming every D08 source audit.

### 10.1 Predecessor manifest

The following hashes identify the supplied snapshots directly inspected for the D09 reconciliation. Original files are unchanged. Hashes identify bytes, not correctness or approval.

| Source file | SHA-256 |
| --- | --- |
| `phucs-ecosystem-foundation-v0.1.md` | `318c2ca168be5dec91c2a6f52dcc2db80aa3a54facaa374dae7ec72dd4811bc8` |
| `TRIP-D01_Product_Charter_v0.1.md` | `a2ce137e4e5b1af671593a2e7bc8071bd1af243297ff3c9567fe4d43fe51b6f4` |
| `TRIP-D02_Market_Competitor_Research_v0.1.md` | `9fd6fc4f5c3ccc9c5fa51c63ff51ddec29cfcaa47f56f1696e1184a2c0011689` |
| `TRIP-D03_Target_Users_and_Personas_v0.1.md` | `c0a3e606ab53ab9f05a7e3a7a408d1fa2748ed5f8036df6ee9aa0beba083a8cd` |
| `TRIP-D04_User_Problems_and_JTBD_v0.1.md` | `f769d1db082f3d3b7ec67ce5060d890e46c8ee9f0e2148c2b6805d0e7909567b` |
| `TRIP-D05_Travel_Journey_Mapping_v0.1.md` | `528c5c14917761ebf51f158203fd3561c8e5ae3bf14459a9eca4c481631f8e23` |
| `TRIP-D06_Living_Guide_Product_Model_v0.1.md` | `a283846a1df39b1f51f6bb5e2eae91fa9051696d854c0698e66052beaffeb256` |
| `TRIP-D07_Feature_Architecture_v0.1.md` | `ce0a1d9924b7c8bee59e4bc4c1e6fdc779c60d4190d8c5db6201be6be8ef8cd8` |
| `TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md` | `4c7072c872cf66608ab9ec5e12f6fc384c53864729b1c6afd19456758d896948` |

**End of D09 v0.1.** Read the companion TRIP-ADD01 before D10; earlier files retain their historical wording.
