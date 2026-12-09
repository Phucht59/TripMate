# B06 Interactive planning workspace

The existing four-tab shell opens one private planning workspace. Mobile uses bottom sheets for activity and schedule inputs. Desktop places the calendar and Saved or place details beside the itinerary when width permits. The calendar highlights the trip's consecutive civil days and the current day selection. Changing the selection in either view updates the other. There is no separate calendar data store.

## Edit authority

Firestore Rules deny direct plan editing and direct EDIT receipt creation. A nested, variable-length itinerary cannot be checked in Rules with general iteration, and Rules cannot resolve transitions in IANA zones. The existing local runner starts one emulator-only command worker. It accepts a bounded, authenticated, owner-scoped Firestore intent. In a single emulator transaction it re-reads membership, ownership, OPEN lifecycle, base revision, plan, and current place rights. The transaction applies accepted operations, increments the revision, writes an immutable receipt, and clears the submitted payload from the intent. Rejected intents retain a reason without modifying the trip. The worker has no network listener and exits outside the explicit demo configuration. [Firestore Rules field validation and list limitations](https://firebase.google.com/docs/firestore/security/rules-fields)

The plan stays in one bounded document. Editing a B05 plan materializes the existing logical IDs and records the original creation intent so prior creation receipts can still reconcile after date changes. Subsequent new IDs are unique in the trip namespace. Removed IDs cannot be reused. The plan and metadata carry the same planning revision for consistent reads even when lifecycle revision changes separately. The worker recognizes only named commands and supported fields. Placed activities preserve an authorized durable place reference, while date-sensitive facts are fetched separately and rechecked for the selected date. Crossing a catalog withdrawal prevents new uses under the old authority without deleting existing permitted planning data.

## Timing and recovery

The sandbox supports one of its four existing named IANA zones. Flexible local activities keep wall time. Fixed local commitments keep their original date, wall time and zone. Fixed instants keep their UTC instant. Ambiguous or nonexistent local fixed times require a different wall time or an explicit UTC instant. A date or zone change requires an explicit choice when an anchor no longer matches. The editor supports retaining the anchor in Unscheduled or clearing that activity's timing. There is a separate Unscheduled bucket for relative planning and unmatched anchors.

The review evaluates confirmed, known intervals. It uses half-open bounds and positive elapsed durations, reports unknowns separately, and treats an explicit zero-duration event as a point marker. Draft changes are visibly separate. Stale or unavailable facts retain their qualification. Travel times and route optimization are outside this slice.

Retry checks the same operation ID and digest. The confirmation record persists within the emulator, while the app keeps the pending operation and draft in the current authenticated session only. Restart recovery remains open. A stale revision requires reviewing the latest trip and selectively reapplying changes to a new draft. Admin recovery, remote sync, grants and prepared offline trips remain later work.

The Web content policy limits connections and images to the app origin and local emulator endpoints. It blocks the bundled Firestore SDK's optional external connectivity image during reconnect.

## Evidence mapping

| Contract | Local evidence | Scope to keep open |
| --- | --- | --- |
| FE-12, SOC-05, DC-03, AS-08, SUAT-03 | B06-U03, R01, I01–02, Chrome editor and place entry points | Separate user study and any live-data policies |
| FE-13, DC-06, AS-07/09, UAT-04 | B06-U01/U04, I02–03, calendar checks | Additional zones and multi-zone trips |
| FE-16, AS-10/11, AX-07, UAT-05 | B06-U02, Chrome timing review | Closure and external estimate branches |
| DC-17, AS-12/13, AX-08/09, AS-22 | Current place read and date-sensitive rendering, B06-I04 withdrawal | Provider correction/disagreement scenarios, external diagnostics, viewer reporting |
| FE-14/26, DC-11–13, AS-16–18, AX-04, UAT-10, SUAT-09 | B06-W01–02, I05–07 and Chrome retry | Restart, cloud and offline quota/recovery cases |

Use the canonical suite and the B06 host receipts to establish actual results. The contract map describes coverage and does not promote inherited acceptance parents.
