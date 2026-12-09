# Afterglow acceptance coverage

Frame and requirement status measure different things. A browser check can prove a route or transaction without meeting the corresponding frame's full interaction and visual criteria. The [frame ledger](FEATURE-TRACEABILITY.csv) records those distinctions.

| Requirement | Status | Current proof or remaining check |
| --- | --- | --- |
| G01 Baseline and inventory | Partial | Original fixture release, source checksums, 30 group mappings and 129 Desktop/long-view targets indexed. Complete per-state app mapping and baseline workload measurements. |
| G02 V5 visual parity | Partial | Key screens and Quick Create captured across five requested widths. Finish the per-frame comparisons and full-page captures. |
| G03 Brand and icons | Partial | T logo SVG, icon library, dark/light roles and browser icon in the release. Finish small-icon and high-contrast usability checks. |
| G04 Popovers | Partial | Quick Create placement, surrounding-pixel comparison, dismissal and keyboard-tested Escape, plus real search suggestions. Finish the remaining chooser and context states. |
| G05 Motion | Partial | Interruption, focus, keyboard routes and reduced motion exercised for Quick Create. Chrome trace available. Verify the revised alpha timing and the remaining motion patterns. |
| G06 Backend E2E | Partial | Real Auth, Firestore and Storage with persisted trips, discussions, reviews, Inbox, profile photos, reactions, media stories, private story drafts and owner-private time-zone/reminder preferences. Continue evidence for the remaining workflows and interruption recovery. |
| G07 Authorization | Partial | Cross-account trip denial, authored writes, participant restrictions, draft and anonymous media denial, two-context sharing revoke, production client session invalidation on Auth UID or membership change, and owner-only account preference reads/writes. Finish live token revocation, offline transitions and broader long-lived session cases. |
| G08 Data model | Partial | Existing owner and catalog contracts plus normalized comments, reviews, threads and versioned private account preferences. Extend the schema map for remaining flows. |
| G09 Data efficiency | Partial | Repeated fixture cold-open timings and local asset byte counts. Large datasets, DB/index usage, egress, cache hit rates and cost assumptions remain unmeasured. |
| G10 User media | Partial | Photo and video upload, private preview, published retrieval, on-demand MP4 playback and expired object removal exercised against the emulator. Video capture and expanded format, browser and failure cases remain open. |
| G11 Consistency | Partial | Stable keys and transaction readback for active workflows. Complete timing, retry, concurrency and conflict cases against the browser and emulator. |
| G12 Recovery | Partial | Firestore migration/rule rollback and an isolated Auth/Firestore/Storage export-import rehearsal now pass with owner-only data checks. Production backup schedule, IAM, retention, recovery time and restore runbook still require verification. |
| G13 Performance | Partial | Release bundle sizes and initial browser timing receipts. Measure actual transfer, route traces, memory and throttled/repeated workloads. |
| G14 Accessibility | Partial | Focus labels, keyboard selection and dismissal, 100–200% Chrome zoom on Quick Create and representative token contrast. Screen reader and broader state checks remain open. |
| G15 Security | Partial | Focused Auth and Firestore authorization regression tests in the emulator include cross-account settings denial, allowlisted time zones and exact document fields. Finish dependency, secret, abuse and retention verification. |
| G16 Final acceptance | In progress | Local preview at [TripMate Afterglow](http://127.0.0.1:7415/). Acceptance requires completion of the open rows. |

The [status and runbook](STATUS.md) describe the working environment, local evidence and outstanding behaviors. The source package's 878 checksum entries were verified against the files on disk.
