# B10 Identity-bound controlled sharing

B10 starts from the clean B09 commit `80a16d069c8c4a551cb91ab4a2e1cc435aaae530`. The B09 canonical receipt is `docs/evidence/foundation-20261201T052029761Z/receipt.json`.

## Owner workflow and local authority

An owner starts from a confirmed private itinerary and opens **Share trip**. The Flutter workspace opens a contextual panel on desktop and a full-width sheet on narrow screens. The owner enters an exact sandbox profile handle. The local authority returns the matching display name only for an eligible identity. The owner chooses no expiry or supplies a future UTC timestamp. The exact `VIEW` projection and recipient appear together before confirmation, with day selectors to review each itinerary day. Canceling the preview leaves grants and the access revision untouched. The owner can inspect active, expired, revoked and unavailable entries, confirm revocation, or explicitly review and regrant a previously expired or revoked recipient. Subsequent eligible owner edits are visible to active Viewers.

The operator-side worker processes owner intents in a Firestore transaction. It checks the authenticated owner recorded by the intent path, enabled membership, OPEN lifecycle for mutations, the exact recipient binding, the current release and plan, the access revision, and the hash of the reviewed projection and expiry. It stores the grant change, access revision, intent result and receipt atomically. Repeated operation IDs return the original outcome, including when the access state has since changed. A changed retry cannot mutate the original operation. The app keeps its last confirmed management state while an operation is uncertain. The retry uses the original operation in the same panel session. Durable owner retry after app restart remains open.

The fixture resolver is a private exact-match table. Profile taps, Community membership, attachments, bookmarks and URL knowledge confer no access. The feature uses only the existing local worker and Firestore Emulator. In-flight transactions conflict with edits to their read dependencies. A close or delete immediately blocks effective grants through the Trip lifecycle gate, even if private grant history remains in storage. The inherited local Delete action uses a terminal tombstone. A seeded `DELETION_PENDING` state exercises denial. Reopen, restore and purge behavior remain outside B10.

## Viewer data and current access

`sharedTripIndex` is a bounded list of opaque, recipient-scoped pointers. Each index entry contains only a schema marker. The app makes a fresh server point read for each pointer. Firestore Rules check enabled membership, the exact recipient `VIEW` grant, active state, strict server-time expiry, an OPEN Trip, matching confirmed Trip revision and current catalog policy. An old pointer cannot disclose a title, dates, itinerary or private identifier. Client collection queries against projections and access to projection children are denied.

`tripShareViews` is a distinct sanitized document. Its itinerary contains an eligible catalog destination, reviewed dates and timezone, relative day numbers, eligible venues, permitted addresses, source attribution and flexible local times. The app excludes private trip lineage, owner-authored titles and notes, item identifiers, durations, fixed commitments, lodging and unrelated account or social metadata. Editorial and survey sources have explicit fixture-only field policy. Policy changes that alter the current release or digest suppress the old view. A subsequent approved owner edit or grant refreshes the projection against the new policy when eligible. Owner plan edits and corresponding projection updates commit together.

The Viewer route has its own read-only itinerary and calendar under Trips. It reads only from the server, rechecks every three seconds on the active route and drops the view after a failed or denied request. A server read has a three-second client timeout. Including the polling interval, the detail can take about six seconds to observe network or authorization loss. The shared list can take about nine seconds when both the index query and its parallel point reads approach the timeout. Leaving the route, backgrounding the app or ending the account session clears application-controlled display state. A response completed under an old route generation is ignored. Reads authorized before revocation can already be in flight. Delivered information and screenshots cannot be recalled. The Viewer route has no offline preparation action and the owner’s B08 prepared-download flow stays separate.

## Contract coverage

| Contract | Local evidence and remaining scope |
| --- | --- |
| FE-19, INV-11–12, ZT-09 | Explicit owner preview and `VIEW` grant to the exact enabled identity. Browser G5 and B10-R01/I01/I02 cover intended, unrelated, anonymous and disabled principals. No bearer link or invite path exists. |
| FE-21, DC-09, AX-05 | B10-I02/I03 and R02 exercise grant revision, replay, revoke, close and the half-open expiry boundary. The exact tick uses a controlled authority expression, then the test restores and exercises actual emulator Rules time. |
| FE-22, UAT-12 | B10-I01/R03/W02 and Chrome G5 exercise live read, calendar navigation, a new confirmed revision, loss of access and online-only behavior. The B08 owner process-restart test is a separate regression. |
| FE-23, AS-23, AX-04 | B10-I03 exercises close against a pending grant and stale edit, pending-delete denial, and the terminal local delete. Final archive, reopen, purge and restore variants stay open. |
| DC-08/18, AS-14, SUAT-06 | B10-R01/R03 cover direct forged writes, private paths, child reads, lists, extra fields and eligible Community template isolation. Browser G5 exercises a known Viewer URL under the wrong account. |
| DC-12, AS-15 | B10-I02/R02/W01 cover access revision, exact recipient, explicit expiry selection, same-operation retry and denial of altered or replayed requests. Restart or restore semantics remain open. |
| AS-19, DC-16, DAT-10 | B10-I01/R03/W02 and Chrome cover revoke, stale pointers, network loss and account changes in the local runtime. Physical-device variants stay open. |
| AS-22 | B10-I01 and browser G5 verify delivery of the confirmed eligible change. The complete replacement-stop and independent fixed-commitment journey has separate inherited scope. |
| INV-13, AX-06, DAT-09 | B10-U01/R01/R03 cover nested private fields, restricted fields, policy withdrawal and separation from Community and prepared packages. |
| DAT-17 | B10-U01 and Viewer rendering retain eligible attribution. Export remains outside B10. |

Receipts, raw console output, the authoritative before/after data, Chrome screenshots and RAM samples are generated under `docs/evidence/` on the local machine. G5 evidence covers the synthetic emulator journey. H2, EG-05 on the owner’s iPhone, SP-04B, cloud admission and B12 recovery remain open.
