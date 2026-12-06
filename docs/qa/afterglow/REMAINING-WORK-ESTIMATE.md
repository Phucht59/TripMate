# TripMate V5 remaining work estimate

Assessment date: 2026-12-06. Status: **IN PROGRESS**. This is an order-of-magnitude planning estimate, not a committed delivery date or a measured completion percentage.

The active objective remains the complete desktop-web master goal, including working persisted behavior in an isolated dev/staging environment, all required desktop states, validation and handoff. It does not require a production deployment. The master goal separately prohibits production deployment, destructive migration and paid services without authorization.

## Evidence at assessment

- `FEATURE-TRACEABILITY.csv` has 371 rows: 125 PARTIAL, 4 NOT TESTED and 242 REFERENCE ONLY. The four untested rows are photo-recognition states deferred by the owner; they are excluded from Codex's remaining target. All eight full-page views now have captures and remain PARTIAL with open visual differences. PARTIAL is not a measure of completion percentage and can include substantial implementation.
- `REQUIREMENTS-TRACEABILITY.md` records 15 requirement groups as partial and final acceptance in progress. `KNOWN-ISSUES.md` lists 14 P1 and four P2 issue groups; these are groups, not individual defect counts.
- Real application code uses Flutter Web and Firebase Auth, Firestore and Storage emulators with local workers. Existing evidence covers portions of trips, reviews, social posts, media, sharing, messaging and offline. It does not prove all workflows or a production-ready backend. Personal-use deployment is not automatically configured by this evidence.
- Significant work remains in desktop visual comparison and correction, localization, cross-feature integration, long-lived and interrupted access, media, offline policies, accessibility, performance, data costs and recovery. Actual Safari/macOS remains unverified. The current Singapore release does not grant offline place/destination fields.
- The workspace has many uncommitted changes; avoid resetting or overwriting them. Evidence and limitations are recorded in the linked reports rather than treated as pass by implication.

## Rough planning range

For one experienced full-time engineer, with the current project setup and all necessary test environments and decisions available promptly, a provisional **6–12 engineer-weeks** of remaining effort is a reasonable order-of-magnitude range for the full acceptance scope. It is not a prediction of elapsed Codex runtime or a guarantee. The range is based on the broad remaining categories and unverified acceptance states, not on a timed task-by-task breakdown or observed production velocity. It may be materially longer if important gaps, external dependencies, data or environment problems surface. Work can overlap, so individual categories should not be added as independent schedules.

Highest uncertainty comes from achieving visual and interaction coverage for all desktop states at required widths, the number of integration failures found, the depth of security/accessibility/performance remediation, and availability of real Safari and screen-reader test environments. More precise scheduling requires a measured inventory of remaining implementation and test cases and a short sample of actual throughput; neither has yet been established.

This estimate assumes no new product scope, no production deployment and no large paid infrastructure, matching the master goal. Any unavailable permissions, data or test environments should be reported separately rather than represented as complete. For a private-use version with a smaller acceptance scope, a separate estimate would require the user to define which requirements can be deferred; it does not reduce the active goal automatically.

See [requirements](REQUIREMENTS-TRACEABILITY.md), [frame ledger](FEATURE-TRACEABILITY.csv), [known issues](KNOWN-ISSUES.md), [functional QA](FUNCTIONAL-QA.md), [visual QA](VISUAL-QA.md), [security](SECURITY-REPORT.md), [accessibility](ACCESSIBILITY-QA.md), [performance](PERFORMANCE-REPORT.md), and [data efficiency](DATA-EFFICIENCY-REPORT.md) for current evidence and gaps.
