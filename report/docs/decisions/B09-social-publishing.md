# B09 Community publishing and reusable itineraries

B09 starts from the verified B08 commit `cba556cd94e10dcd9660d50b1e31b3359d31b25b` and preserves both parents of its integration baseline. The B08 receipt is `docs/evidence/foundation-20261201T040656006Z/receipt.json`. All dependency pins remain in place.

## Publication and author review

Community and the private trip workspace open the composer for an authenticated fixture member. Text, a current place or exact guide link, and an optional bundled image can be combined with a reusable itinerary. The composer displays the server's sanitized member preview before enabling the audience confirmation. Back to draft and Cancel invalidate the reviewed preview through the local authority. Retrying an uncertain result resubmits the original operation identity and input. The app keeps pending UI state in the active composer session.

When choosing from an owned confirmed Trip, the member selects at most twelve bucketed eligible activities. The local authority rechecks the current owner and plan revision and reads venues from the current catalog. Only the reviewed synthetic public venue categories and sources are admitted. The template uses catalog venue names with attribution. It drops unselected days, numbers the remaining days consecutively and follows the author's selection order within each day. It contains no private trip/day/item identifier, private activity title, notes, timing or lifecycle data. Fixed commitments, private lodging and the unscheduled bucket are excluded. The writer reviews free text for sensitive details before publishing. No automatic detector is used.

## Local authority and data shape

Firestore Rules cannot iterate a variable-length plan to validate the redaction, source provenance, and equality to the reviewed projection. B09 extends the existing emulator-only worker with a separate bounded request collection. Client access is limited to creating its own bounded intents and reading its own outcomes. The worker rechecks membership, authenticated principal ownership, exact revisions and current source policy in a Firestore transaction. A preview and its draft linkage are private. A publish transaction creates the immutable PostVersion and optional template, advances the public pointer, stores an owner-only origin and receipt, and consumes the preview. A competing operation cannot consume the same preview twice. Author ownership is checked by UID in a server-only document, independently of the displayed profile.

The template lives in the existing B05 trip source path. Its separate relative itinerary IDs serve the member projection. B05 copies the allowed day/venue projection, generating independent Trip/day/item identities. The copy transaction rechecks that the exact template and its current parent are eligible. Editing creates a new post version. When editing a post with an itinerary, the author explicitly selects replacement activities or confirms removal of the previous attachment. Removal is terminal. The old version and its template remain unreadable through direct paths or new copy requests. A Saved reference resolves to a neutral unavailable state after removal. Existing personal edits are independent.

The catalog manifest explicitly admits Community linking and durable venue reuse for synthetic sources. A release change conservatively suppresses existing posts associated with the previous release. Catalog records retain independent Explore access according to their own rules. Legacy seeded posts retain their B04 withdrawal behavior. Profile and release suppression keep the existing operator boundary.

## Verification scope

| Contract | B09 local evidence |
| --- | --- |
| SOC-02/06/07, DC-07/18, SUAT-05 | Preview and cancel, explicit audience confirmation, private intent, bounded transforms, receipt and concurrent use. |
| DC-04/12, SUAT-04 | Exact template and independent copy with commit recheck, separate operation identity and independent editing. |
| DC-08/10, SUAT-06/07, AX-06/12, DAT-09 | Owner and member separation, guessed-path denial, source/read/copy withdrawal and bookmark invalidation. |
| AS-24, DC-22 | Separate member-only template publication and bundled or text-first rendering. |

The B08 prepared shell has no publishing provider. Local snapshot storage and authorization remain covered by B08 regressions. The B10 grant variants and B12 restore variants stay open. H2 and EG-05 on the owner's iPhone remain open. **SP-04B** is a separate future verification of a zero-cost iPhone PWA installation, eligible storage, disconnected cold restart and account isolation. B09 does not implement that path.
