# TripMate V7 — Product Contract, Permissions & Migration Plan

This contract defines the 13 core domain entities, business rules (`BR-01`..`BR-19`), permission matrix, mutation/error semantics, and clear boundary between **Existing V6 Backend** and **Proposed V7 Backend (Local Prototype Only until Owner Approval)**.

---

## 1. Domain Entities (Existing vs. Proposed)

| # | Entity | Ownership & Audience | Status |
|---|---|---|---|
| 1 | **Post** | Author-owned. Audience: `Public`, `Followers`, `Private`. Supports 1–10 media items, per-photo `Place` tag, tagged people, optional `TripPublication` attachment, likes, comments, saves. | Existing (extended in V7 UI with per-photo tags & multi-draft) |
| 2 | **Story** | Author-owned, 24h ephemeral. Audience: `Public`, `Followers`, `Close Friends`. Text/location sticker, replies routed to Inbox. | **Proposed Backend** (simulated in V7 local prototype; V6 only had `Moments` derived from posts) |
| 3 | **Place** | Canonical catalog entity (`placeId`, coordinates, category, hours, photos, aggregate rating computed from canonical reviews). | Existing (catalog corrections proposed) |
| 4 | **Trip** | Owner-owned (`ownerId`) + `TripMembership` (`Editor`, `Viewer`). Lifecycle: `Draft`, `Upcoming`, `Ongoing` (Travel Mode), `Completed`, `Archived`. Contains days, timed activities, notes, checklist, budget/costs, private docs. | Existing |
| 5 | **TripPublication** | Sanitized immutable snapshot published from a `Trip`. Strips private notes, private costs/receipts, member emails, and private docs (`BR-05`). Supports `Public`, `Followers`, `Link-only`, and `Revoked`. | **Proposed Backend** (local prototype enforces sanitization + versioned snapshot + revoke) |
| 6 | **LivingGuide** | Author-owned editorial guide (`Public` / `Followers` / `Unlisted`) with structured sections, tips, linked places, and copyable itinerary blocks. Supports visitor **Proposed Edits** (`Pending` / `Approved` / `Rejected`). | **Proposed Backend** (local prototype implements reader, partial/full copy, author editor, proposed edits) |
| 7 | **Review** | Author-owned canonical review per `(authorId, placeId)` (`BR-11`: 1 canonical review per user per place, editable; rating 1–5 + text + optional photos). | Existing (canonical uniqueness enforced in V7 prototype) |
| 8 | **Collection** | User-owned (`Private` or `Public` wishlist) grouping saved `Place`, `Post`, `TripPublication`, and `LivingGuide` items. | Existing (extended with multi-select Places → Create Trip) |
| 9 | **Follow** | Directed edge `(followerId → targetId)`. State: `Following`, `Requested` (if target is private account), `Blocked`. | Existing |
| 10 | **Comment** | Author-owned on `Post` / `LivingGuide`. Threaded 1-level replies (`parentCommentId`), author badge, likes, delete/report, optimistic pending + retry on failure. | Existing (extended with retry & 100+ dense pagination) |
| 11 | **Conversation** | `Direct` (1–1), `MessageRequest`, or `TripGroup` (synced with `TripMembership`). Permission-aware attachments (revoked/private attachments render tombstones, never leak content). | Existing (1–1); `TripGroup` & `MessageRequest` are **Proposed Backend** |
| 12 | **Notification** | Recipient-scoped event (`like`, `comment`, `follow`, `follow_request`, `trip_invite`, `trip_update`, `guide_edit`, `moderation`). Mark read / mark all read / deep-link target. | Existing (extended event types proposed) |
| 13 | **TripMembership** | `(tripId, userId, role: Owner | Editor | Viewer, status: Invited | Active | Revoked)`. Revoking immediately removes access to private trip data (`BR-08`). | Existing |

---

## 2. Core Business Rules (`BR-01` – `BR-19`)

- **BR-01 (Identity & Handle):** Handles are lowercase, unique, immutable during active session; display names UTF-8 bounded.
- **BR-02 (Guest Restrictions):** Guests can browse public Today/Explore/Community/Place/Guide/Public Trip Snapshots, but mutating actions (Like, Comment, Save, Follow, Create, Copy Trip, Message) prompt Sign-In without losing return route.
- **BR-03 (Account & Draft Isolation):** Switching accounts or signing out immediately clears in-memory drafts, pending requests, notifications, and private trip caches; stale async responses from an old account are ignored.
- **BR-04 (Private Account Gating):** Private profiles hide Posts/Trips/Guides from non-followers and show `Follow` → `Requested` state until accepted.
- **BR-05 (Sanitized Trip Snapshot):** Publishing a Trip creates a sanitized `TripPublication` snapshot. Private notes, personal budget receipts, invite emails, and private checklist items are NEVER copied into the public snapshot.
- **BR-06 (Independent Copy):** Copying a `TripPublication` or `LivingGuide` creates a brand-new `Trip` owned by the copier. Subsequent edits to either the source or the copy never mutate the other.
- **BR-07 (Partial Copy):** Users can select specific days or places from a Guide/Snapshot and either create a new Trip or append to an existing Trip day.
- **BR-08 (Immediate Revocation):** Revoking a `TripMembership` or `TripPublication` immediately turns deep links and Inbox attachment cards into an honest "Unavailable / Access Revoked" state for non-authorized viewers.
- **BR-09 (Real Computed State):** Progress bars (e.g., trip checklist `checked/total`), review averages, and counts must be computed dynamically from actual records — never hardcoded.
- **BR-10 (Undoable Planner Mutations):** Reordering or moving activities across days in Trip Planner supports keyboard controls and one-click Undo.
- **BR-11 (Canonical Review):** One review per user per Place; submitting again updates the existing review rather than creating duplicates.
- **BR-12 (Unsaved Changes Guard):** Leaving Composer, Edit Profile, or Review Editor with dirty fields prompts Save Draft / Discard / Keep Editing.
- **BR-13 (Honest Fallbacks):** Missing media shows structured placeholder; missing weather/rating/price omits the block or shows neutral unavailable state rather than fabricated values.
- **BR-14 (Optimistic & Retryable Mutations):** Failed comment/message/save actions display explicit error state with Retry and never fake success.
- **BR-15 (Block Enforcement):** Blocking a user hides their posts, comments, stories, and disables messaging in both directions.
- **BR-16 (Permission-Aware Attachments):** Sharing a private Post/Trip in Inbox shows a locked tombstone to recipients without permission.
- **BR-17 (Role-Gated Moderation):** Only `Moderator` role can access Operations/Moderation queue, issue takedowns, review appeals, or approve catalog corrections.
- **BR-18 (Multi-Select Saved → Trip):** Selecting 1+ saved Places in Saved/Collections lets the user create a new Trip pre-populated with those places on Day 1.
- **BR-19 (Local Prototype Honesty):** Synthetic fixtures are clearly labeled; no prototype action claims to have written to production Firebase/cloud.

---

## 3. Permission Matrix

| Capability | Guest | Visitor (Signed-in) | Follower | Trip Viewer | Trip Editor | Owner | Moderator |
|---|---|---|---|---|---|---|---|
| View Public Feed / Place / Guide / Snapshot | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Like / Comment / Save / Follow / Copy Snapshot | Auth Gate | Yes | Yes | Yes | Yes | Yes | Yes |
| View Private Profile Content | No | No | Yes | — | — | Yes | Audit |
| View Private Trip (Notes/Checklist/Costs) | No | No | No | Read-only | Read/Write | Full | Audit |
| Edit Day Planner / Add Activities | No | No | No | No | Yes | Yes | No |
| Invite / Revoke Members & Publish/Revoke Snapshot | No | No | No | No | No | Yes | Takedown |
| Operations / Moderation Queue & Appeals | No | No | No | No | No | No | Yes |

---

## 4. Migration Impact Plan (Post-Approval Only)

> **STOP GATE:** Zero backend/cloud changes are executed in this phase. After Owner UI Approval:
1. Add Firestore collections `stories`, `tripPublications`, `livingGuides`, `guideProposals`, `tripConversations`, and `moderationQueue` with strict Security Rules matching Section 3.
2. Add Cloud Functions / server-side sanitization for `publishTripSnapshot` (`BR-05`) and `copyTripSnapshot` (`BR-06`).
3. Migrate `storyDrafts/current` single slot to multi-draft subcollection `users/{uid}/drafts/{draftId}`.
4. Retain V6 legacy routes via GoRouter redirects so existing bookmarks and deep links continue working.
