# B07 Today and travel retrieval

Implementation starts at B06 commit `a4b56726b7355a45ac22b04a55303356c8d1995e`. The clean B06 canonical receipt is `docs/evidence/foundation-20261201T024455300Z/receipt.json`.

## Confirmed trip context

Today reads the existing owner-scoped trip query and the same metadata and plan used by Trips. Each Firestore query page stays within the existing 20-document limit. Exact end dates come from the selected plan and any other plan whose start date could be active within the seven-day editor limit. Reads use the server, ignore pending client writes, compare the plan and metadata revisions, and recheck the header revision after reading the plan. Today stores no itinerary of its own.

The authenticated shell keeps only the chosen trip ID and per-trip day selections in memory. If multiple trips are active and there is no current selection, Today asks which one to show. A dated selection is anchored to a civil date. An undated selection uses the itinerary day ID. When an edit removes the selected day, Today explains the change and displays an available day. Tab entry, app resume, confirmed trip changes, and explicit refresh reread from the server. A failed read replaces the private display with a retry state. Signing out removes the shell, including selections and any displayed data.

## Time and display

Travel-local date uses the trip's named zone and an injectable clock. The bundled transition table is generated offline from the pinned Node/ICU timezone data used by B06. Regenerate it with `node firebase/travel-zones-b07.mjs` using the pinned toolchain. Its supported UTC range is 2019 through 2101. Clocks outside that range do not produce a guessed current date. Future civil dates follow the bundled rules until a reviewed rule update.

An active trip is within the dates shown in its plan. An elapsed OPEN trip and a CLOSED trip have distinct states. The day list preserves the editor's confirmed ordinal order. Next planned sorts candidates by the confirmed resolved instant, then day and item ordinal. Unknown durations stay unknown. Unscheduled and unresolved items have no invented time and never become the next timed activity. The shared trip calendar shows the selected planning day and separately identifies the current travel day. The editor link passes the selected day to the existing trip route.

## Place text and connectivity

Place details resolve against the current eligible catalog. Facts use the existing validity-date policy. Place name and address can be copied only when the source manifest permits those specific fields and they remain in the published projection. The action rechecks the current source before writing to the clipboard. Unknown copy rights, field withdrawal, and catalog withdrawal suppress the affected text or action while leaving the permitted itinerary activity in place.

The mobile view leads with the selected trip, next planned activity and timeline. Desktop places the timeline alongside the calendar and trip context. The same text retrieval works when maps are absent. Today shows offline preparation as unavailable. B07 supplies local connected reads, with no device snapshot, navigation handoff, location inference, current venue availability, or transport estimates.

## Acceptance trace

| Contract | B07 local evidence | Still open |
| --- | --- | --- |
| FE-24, Q-01, UX-02 | B07-U01–05, W01–04, I01–02. Owner context, selected day, chronology/lifecycle, confirmed revision, network denial and retry. | Prepared owner access and any later live viewer projection. |
| SF-03, connected UAT-06 | B07-W02–03 and I01. Chrome Explore, exact guide, private copy, editor and Today journey. | Prepared-phone variants of UAT-06 and user acceptance review. |
| AS-13, connected UAT-11, DAT-08, ZT-05 | B07-W05, R03 and source-pipeline checks. Eligible place text and current rights without a map, with copy and withdrawal cases. | External navigation integration is conditional on FE-25. |
| AS-21, SF-04 | Safe absence, including account switches and unavailable network, in W04 and I02. | B08 preparation, disconnected owner cold start, airplane mode and laptop-off evidence. |

Canonical command receipts are under `docs/evidence/foundation-*/`. B07 host observations and actual Chrome screenshots are under `docs/evidence/b07/`, which is ignored by Git. Parent acceptance entries remain unchanged. Android API 36 runtime remains open from B06, whose combined checkpoint did not start Android at 73.8% host RAM after Firebase. H2 remains open.
