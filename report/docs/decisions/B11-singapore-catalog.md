# B11 Singapore catalog

B11 starts from clean B10 `04d1c3da81b380eac21ce90bf4ed7c8ccda2d828`. Its baseline receipt is `docs/evidence/foundation-20261201T055434316Z/receipt.json`. Membership, authored Trip data and Community accounts remain sandbox data. Singapore is a separate edition of the same local catalog model.

## Source review

The Singapore Tourism Board Tourist Attractions dataset `d_0f2f47515425404e6c9d2a040dd87354` identifies June 2018 data and a December 2025 portal package update. The operator retrieves the downloadable GeoJSON through the official poll endpoint. The hash covers the exact download bytes. The acquisition manifest records UTC time, file hash, source edition, licence and the fields projected from memory. The normalized release repeats the provider and licence attribution. [Official dataset and metadata](https://data.gov.sg/datasets/d_0f2f47515425404e6c9d2a040dd87354/view)

Singapore Open Data Licence v1.0 permits attributed reuse and adaptation, subject to its conditions. Personal data and third-party rights outside the agency's authority are excluded. B11 admits venue identity, factual venue names, public visitor addresses, point geometry and observation metadata for explicitly reviewed public venues. Linked imagery, photo credits, marketing copy, external URLs, hours and other unreviewed fields are discarded in memory. The acquisition cache records only identity and row position outside the reviewed subset. No images are admitted. The Singapore edition is text-first and Community fixtures are labeled fictional. [Singapore Open Data Licence v1.0](https://data.gov.sg/open-data-licence)

| Operation | Scope |
| --- | --- |
| Catalog and Today | Eligible venue names, historical addresses and source notice. WGS84 geometry may be stored in the catalog. Practical availability, prices, hours and travel times remain unknown. |
| Personal Trip | The owner explicitly copies an exact guide into a separate plan. Relative day labels and eligible place identity and names can survive source withdrawal under durable policy. User dates and edits belong to the independent plan. |
| Live Viewer and Community attachment | Named eligible venues or an exact catalog attachment with current source policy. Viewer omits Singapore addresses and coordinates. Fixture images are not eligible for this edition. |
| Owner offline and export | Real catalog preparation is blocked by the owner-package admission gate. Export remains outside B11. The synthetic B08 path is still part of the regression suite. |

## Data and publication

A bounded operator download and DuckDB validation use existing dependencies. A single input feature is the input grain. The reviewed catalog admits 26 of 109 source features. The other 83 are recorded with disposition, including two explicit alias exclusions. Stable `stb-<OBJECTID_1>` keys preserve place identity. The curation records label choices independently from normalized search aliases. Conflicting exact IDs, unreadable required values, invalid coordinates, unknown fields and dangling references prevent activation. Missing optional address and geometry remain absent. Original editorial guide text is separate from the historical source and user-planned timing.

Staging writes a single canonical release atomically. Publication binds all versioned Firestore records and the active pointer in a transaction against the expected current release. Earlier guide payloads remain immutable. Rules recheck active release and guide version when reading or copying. The private eligibility record prevents the local operator from accidentally reactivating a record or field that was already withdrawn. Entries can disappear from Explore, direct reads, Viewer and attachment resolution without a mutation to an independent Trip. New owner edits continue to use their own revision and are committed by the existing editor.

To apply a reviewed restriction locally, rerun `publish_b11.py` with the relevant `--withdraw-place` or `--withhold-address` IDs, then run `scripts/seed.ps1 -Catalog Singapore` against the local interactive Emulator. Include all previous restrictions in subsequent Singapore activations. The local release, raw-digest manifest, negative-case console, screenshots and evidence summary are in the ignored `docs/evidence/b11/` and staging directories. Acquisition is the only network operation and is separate from browser runtime.

## Verification scope

| Contract | Evidence and scope |
| --- | --- |
| FE-06/07, PDQ-05/06, DC-05/21, AS-06, AX-03/12 | Byte-identical rerun, immutable guide v1 and explicit v2, failed activation, current-eligibility denial at copy, withdrawn target resolution, verified independent plan preserved. Restore variants remain open. |
| FE-15/18, DC-17, AX-09, DAT-05–07/11/17 | Historical address and provenance in Explore and Today, eligible attribution in Viewer, unavailable target after withdrawal, existing personal schedule retained. Current hours, bookings, external estimates and export deferred. |
| PDQ-01–04, DC-20, DAT-01–04 | Field caps, coordinate and reference checks, reconciled row grain, unknown rights and duplicate/conflict quarantine, missingness and review decisions. |
| PDQ-07, DAT-08–10/13–16/18 | Original guide, fictional accounts and posts, fixture attachment identity, least-privilege projections, negative offline admission. Media, phone and real auth variants remain open. |
| ZT-02/11, DoD-04, EG-04 | Bounded local acquisition and fixture/no-paid-service runtime, deterministic release, valid rights metadata and withdrawal. EG-04 privacy/recovery and complete DoD-04 acceptance remain open. |

H2, EG-05 on iPhone, SP-04B, real cloud admission and B12 privacy, retention and restore remain open. The local B11 catalog and runtime exercise is evidence for the non-personal rights and quality portion of EG-04.
