# TripMate V7 — Acceptance Receipts, 5-Gate Audit & Owner UI Approval Handoff

- **Branch:** `codex/tripmate-v7-redesign` (branched from `main` at `ce46b20fbf2a39ad78603f1e91135ee21e5f86af`; `main` untouched)
- **Status:** **READY FOR OWNER UI APPROVAL — STOPPED AT UI APPROVAL BOUNDARY**
- **Cloud / Deploy Guard:** Zero `main` merges, zero Firebase Billing/Blaze changes, zero staging/production deploys, zero cloud backend expansion.

---

## 1. How to Run the Local Interactive V7 Prototype

From the repository root (`c:\project\TripMate`):

```powershell
.\scripts\run-v7.ps1
```

Then open **`http://127.0.0.1:4177`** in Chrome or Edge.
- Runs 100% locally with zero Firebase Emulator, zero cloud keys, and offline-bundled CanvasKit (`--no-web-resources-cdn`).
- Use the top-right **Avatar menu** to switch roles (`Owner @phuc`, `Editor @minhduc`, `Viewer @thu.ha`, `Visitor @lananh`, `Moderator`, `Guest`), or open **Cài đặt (`/settings`)** to test Light/Dark mode, VI/EN language, Reduced Motion, Offline Mode, and Mutation Error Retry.

---

## 2. Independent 5-Gate QA Audit (Never Collapsed into One PASS)

| Gate | Status | Evidence & Notes |
|---|---|---|
| **1. Visual Quality** | **PASS (Prototype)** | 16 full-resolution screenshots captured in `docs/v7/screenshots/` across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`). Visual self-audit caught and fixed: (a) local CanvasKit CSP block (`--no-web-resources-cdn`), (b) Hero banner full-width stretching, (c) swapping B04 vector test placeholders for real licensed travel photography. |
| **2. Interaction & State** | **PASS (Local State)** | `flutter analyze` = **0 issues**. `flutter test` = **213 / 213 tests passed** (all 208 baseline V6 tests + 5 new V7 widget & business-rule tests covering vertical flow `Feed → Post → Place → Add to Trip → Planner → Publish Sanitized Snapshot → Visitor Independent Copy`, `BR-05`, `BR-06`, `BR-08`, `BR-09`, `BR-10`, `BR-11`, `BR-14`, `BR-17`). |
| **3. Accessibility (WCAG 2.2 AA)** | **PASS (Prototype)** | Verified Light & Dark AA token contrast (`v7_tokens.dart`), semantic tooltips/labels on icon buttons, keyboard-driven Planner reorder + Undo, Reduced Motion toggle, and zero-overflow responsive reflow from `1920×1080` down to `360×800`. |
| **4. Backend & Cloud Scope** | **DEFERRED (By Design)** | **Not expanded prior to Owner UI Approval.** Existing V6 `main.dart` and all 208 baseline tests remain untouched and green. Proposed V7 backend features (`Story 24h`, server-side `TripPublication` sanitization, `LivingGuide` persistence, `TripGroup` chat, `Operations/Moderation`) run on deterministic local synthetic state only. |
| **5. Usability & Honesty** | **PASS (Awaiting Owner Review)** | Checklist progress computed dynamically (`2/5` → `3/5` on click, not hardcoded `3/5`); honest neutral fallback for unconnected live weather (no fake `28°C`); no fake verified checkmarks, no `V7` badge on brand, no Apple/Instagram logos. **Owner UI Approval still required before any backend migration or release.** |

---

## 3. Screen Family & Overlay Coverage Ledger

| # | Screen Family / Overlay | V7 Route / Component | Implementation File |
|---|---|---|---|
| 1 | Identity & Auth (Sign-in, Register, Verify, Recovery, Onboarding, Guest) | `/auth` + `ensureV7SignedIn` | `v7_settings_auth_ops_screen.dart`, `v7_overlays.dart` |
| 2 | Adaptive Shell (Desktop Top Nav, Tablet Compact Nav, Mobile 5-Tab Bottom Nav) | `V7Shell` | `v7_shell.dart` |
| 3 | Today / Home (Upcoming, Travel Mode, Empty, Real Checklist, Honest Weather) | `/today` | `v7_today_screen.dart` |
| 4 | Community Feed (For You / Following / Cold Start / Story Tray / Carousel) | `/community` | `v7_community_screen.dart` |
| 5 | Post Detail Split View (Per-Photo Place Tag + 100+ Threaded Comments) | `/post/:postId` | `v7_community_screen.dart` |
| 6 | Comments & Replies (1-Level Thread, Author Badge, Failed Retry `BR-14`) | Inside `/post/:postId` | `v7_community_screen.dart` |
| 7 | Profile (Own / Visitor / Public / Private / Requested / Blocked / 404 / Edit) | `/profile/:handle` | `v7_profile_saved_inbox_screen.dart` |
| 8 | Creation / Composer (Multi-Photo, Per-Photo Place Tag, Trip Attach, Multi-Draft) | `/compose` | `v7_community_screen.dart` |
| 9 | Story 24h (Tray, Viewer, Location Tag Tap, Reply to Inbox, Composer) | `showV7StoryViewerModal`, `showV7StoryComposerModal` | `v7_overlays.dart`, `v7_community_screen.dart` |
| 10 | Explore Landing & Full Multi-Entity Search (Local Filter Rail + Map Preview) | `/explore`, `/search` | `v7_explore_screen.dart` |
| 11 | Place Detail (Gallery, Facts, Dynamic Reviews, Related Posts, Add-to-Trip) | `/place/:placeId` | `v7_explore_screen.dart` |
| 12 | Living Guide (Editorial Reader, Partial/Full Copy, Proposed Edits Review) | `/guide/:guideId` | `v7_explore_screen.dart` |
| 13 | Trips List (My / Joined / Lifecycle Filters / Summary Stats) | `/trips` | `v7_trips_screen.dart` |
| 14 | 5-Step Create Trip Wizard | `/trips/new` | `v7_trips_screen.dart` |
| 15 | Trip Detail (Itinerary, Costs, Members, Private Notes/Docs, Revoked Gate) | `/trips/:tripId` | `v7_trips_screen.dart` |
| 16 | 3-Column Desktop Day Planner (14-Day/42-Item Support, Reorder + Undo) | `/trips/:tripId/planner` | `v7_trips_screen.dart` |
| 17 | Sharing, Invites, Sanitized Snapshot & Visitor Independent Copy | `/publication/:pubId` + Modals | `v7_trips_screen.dart`, `v7_overlays.dart` |
| 18 | Reviews (Canonical 1-per-user-per-place Editor `BR-11`) | `showV7ReviewEditorModal` | `v7_overlays.dart` |
| 19 | Saved & Collections (50+ Dense Items, CRUD, Multi-Select → Create Trip `BR-18`) | `/saved` | `v7_profile_saved_inbox_screen.dart` |
| 20 | Inbox Split View (1–1, Message Requests, Trip Group Chat, Attachments, Retry) | `/inbox` | `v7_profile_saved_inbox_screen.dart` |
| 21 | Settings, Operations/Moderation (`BR-17`), & Design System Gallery | `/settings`, `/ops`, `/gallery` | `v7_settings_auth_ops_screen.dart` |

---

## 4. Captured Full-Resolution Visual Evidence (`docs/v7/screenshots/`)

- `01-today-desktop-1440x900.png` (Primary aesthetic target match)
- `02-community-desktop-1440x900.png`
- `03-post-detail-desktop-1440x900.png`
- `04-explore-desktop-1440x900.png`
- `05-place-detail-desktop-1440x900.png`
- `06-trips-list-desktop-1440x900.png`
- `07-day-planner-desktop-1440x900.png`
- `08-publication-snapshot-desktop-1440x900.png`
- `09-living-guide-desktop-1440x900.png`
- `10-saved-collections-desktop-1440x900.png`
- `11-profile-desktop-1440x900.png`
- `12-inbox-desktop-1440x900.png`
- `13-gallery-desktop-1440x900.png`
- `14-today-tablet-768x1024.png`
- `15-today-mobile-390x844.png`
- `16-community-mobile-390x844.png`

---

## 5. Known Limitations (Honest Disclosure)

1. **Local Synthetic State Only:** All mutations persist in memory for the current session; reloading the browser resets synthetic fixtures. Cloud persistence requires post-approval backend migration.
2. **Interactive Map Tile Engine:** Search Map mode displays structured coordinate pins and interactive place chips rather than loading external map tiles (keeps the prototype 100% offline/CSP-clean with zero API keys).
3. **Photography Reuse:** Synthetic Vietnam/Asia place fixtures reuse the repository's existing licensed travel WebP photography (`app/assets/coastal/CREDITS.txt`) to guarantee 100% licensed offline assets with zero external hotlinks.
