# TripMate V7 — Baseline Audit, Inventory & Decision Log

- **Audit Date:** 2026-12-08
- **Repository:** `https://github.com/Phucht59/TripMate.git`
- **Baseline `main` HEAD:** `ce46b20fbf2a39ad78603f1e91135ee21e5f86af` (`Add validated 374-state V6 traceability matrix`)
- **Working Branch:** `codex/tripmate-v7-redesign` (branched directly from `ce46b20fbf2a39ad78603f1e91135ee21e5f86af`; `main` untouched; pre-existing uncommitted WIP B19 Auth changes preserved safely in `git stash` as `wip-main-b19-auth-before-v7`).
- **Scope Boundary:** UI/UX Redesign Prototype & Cross-Module Contract up to **Owner UI Approval Boundary**. No `main` merge, no Firebase Billing/Blaze enablement, no staging/production deploy, no cloud backend expansion.

---

## 1. Baseline Runtime & Toolchain Verification

| Check | Result | Notes |
|---|---|---|
| SDK Activation (`. .\.local\activate.ps1`) | PASS | Flutter `3.50.1`, Dart `3.14.0`, Node `v24.19.0` |
| `flutter analyze` (`app/`) | PASS | 0 issues found (4.6s) |
| `flutter test` (`app/`) | PASS | 208 / 208 tests passed |
| Local Browsers | Chrome + Edge available | Used for headless full-resolution visual capture |
| Firebase Emulator / Cloud | NOT touched | Out of scope before Owner UI Approval |

> Note: Passing baseline tests and analyze checks are engineering health checks only — never UI acceptance proof.

---

## 2. Existing Codebase Inventory

### Entry Points & Shells
- `app/lib/main.dart`: Production/emulator entry point (`TRIPMATE_AFTERGLOW=true` for V6 Afterglow, `TRIPMATE_MODE=LOCAL_UI_PREVIEW` for local preview).
- `app/lib/main_coastal.dart`: Pure local fixture web demo (V3 Coastal Club) served by `scripts/run-coastal.ps1` + `scripts/coastal-serve.mjs`.
- `app/lib/app/afterglow.dart`: V6 theme (`#FAF8F6` canvas, `#FFFEFC` surface, `#A33D2B` action, `#FBE4D6` selection), `AfterglowBrand` vector mark, typography (`AfterglowSans`, `Inter`, `Newsreader`).
- `app/lib/app/afterglow_navigation.dart` & `app/lib/app/shell.dart`: GoRouter routes, desktop top nav, mobile bottom dock (`Explore / Trips / Community / Saved / Profile`, with `Today` in header).

### Existing Modules (`app/lib/features/`)
- `discovery/`: Explore, Community feed, Place detail, Search, Moments (derived from posts with media).
- `trips/`: Trips list, Create trip, Trip detail, Day planner, Checklist, Notes, Members.
- `today/`: Today / active trip summary.
- `social/`: Profiles, Follow/Following, Comments, Inbox (1–1 pairs only).
- `sharing/`: Trip sharing, invite links, read-only public views.
- `saved/` & collections: Saved items inside discovery/trips/profile.
- `offline/`, `privacy/`, `settings/`: Local Drift cache, privacy settings, language/theme preferences.

### Bundled Licensed Assets (`app/assets/`)
- Brand: `assets/afterglow/brand/mark.svg`, `approved-mark.png`, `approved-app-icon.png`.
- Icons: `assets/afterglow/icons/*.svg` & `selected/*.svg` (14 icons).
- Fonts (OFL, full Vietnamese diacritics): `AfterglowSans.ttf`, `Inter.ttf`, `Newsreader.ttf`.
- Licensed travel photography (`assets/coastal/CREDITS.txt`): `bay.webp`, `chinatown.webp`, `food.webp`, `gallery-evening.webp`, `gallery.webp`, `gardens.webp`, `grove.webp`, `kampong.webp`, `artscience-thumb.webp`, `botanic-thumb.webp`, `henderson-thumb.webp`, `assets/b04/harbor.png`, `assets/b04/terrace.png`, `assets/trips/singapore-cover.jpg`.

---

## 3. Baseline Gap Analysis (V6 → V7)

| Area | V6 Baseline Status | V7 Target Requirement | Gap / Risk |
|---|---|---|---|
| Desktop Aesthetic & Hierarchy | Functional Afterglow V6 | 70% Apple Travel + 30% Social First matching `00-today-approved-direction.png` | Needs V7 desktop layout system, 70/30 Today grid, refined coral/terracotta accents, 3-col Planner, split-view Post Detail, and full overlay suite. |
| Mobile Bottom Nav Order | `Explore · Trips · Community · Saved · Profile` | `Community · Explore · Trips · Saved · Profile` (Create is action; Today contextual) | Must align mobile nav order to V7 spec without losing `Saved`. |
| Stories (24h) | `Moments` derived from `posts` with media | Dedicated 24h `Story` entity (viewer, composer, close-friends/public audience, expiry) | Prototype in V7 local state; mark as **Proposed Backend** for post-approval migration. |
| Living Guide & Snapshots | Basic trip sharing | First-class `TripPublication` (sanitized snapshot, versioned, independent copy) & `LivingGuide` (author editor + proposed edits) | Prototype full flow locally; mark backend persistence as **Proposed Backend**. |
| Group / Trip Chat | 1–1 pairs only | 1–1 + Requests + Group/Trip Chat with permission-aware attachments | Prototype in V7 local state; mark as **Proposed Backend**. |
| Multiple Drafts | Single `storyDrafts/current` slot | Multiple drafts per entity + account-scoped isolation + unsaved guard | Prototype locally with strict account isolation. |
| Operations / Moderation | Not exposed in V6 UI | Role-gated moderation queue, takedown, appeal, catalog correction | Prototype locally behind `Moderator` role in Role Switcher. |
| Dense & Edge States | Standard sample fixtures | 14-day/40+ item trip, 100 comments, 50 Saved, long VI/EN text, missing media, slow/offline/error/revoked states | Add deterministic stress-test fixtures & runtime toggles in V7 prototype. |

---

## 4. Conflict & Decision Log

| # | Conflict / Ambiguity | Governing Priority | Decision |
|---|---|---|---|
| D1 | Concept images show `3/5` checklist with only 2 items checked, plus weather `28°C` and fake verified checkmarks / `V7` badges / Apple & Instagram logos | Prompt & Contract > Concept Art | Compute checklist progress strictly from actual checked items (`checkedCount / totalCount`). Never display fake verified badges, `V7` pills, or Apple/Instagram logos. Show weather card only when valid data exists; otherwise show honest neutral fallback. |
| D2 | `01-community-post-and-composer.png` shows a large hero banner above the feed and per-post `Follow` buttons | Prompt overrides desktop module board | Do NOT place a large hero covering the first post on Community Feed; show Story tray + feed tabs + first post immediately above the fold. Do NOT show per-post `Follow` button by default in feed (keep Follow in Profile, Post Detail, and Suggestions). |
| D3 | Mobile concept boards show `+` in bottom nav replacing `Saved` | Prompt explicit rule | Mobile bottom nav MUST be `Community · Explore · Trips · Saved · Profile`. `Create (+)` is a top/contextual action, never replacing `Saved`. |
| D4 | Desktop top nav must stay uncluttered while keeping Inbox consistently accessible | Prompt Section 4.1 | Top nav order: `Logo | Today | Explore | Trips | Community | Saved | Search | Create (+) | Notifications | Avatar/Account`. Provide Inbox access via dedicated utility icon next to Notifications (with unread badge) AND inside Account menu & Community rail, without adding a 6th main tab. |
| D5 | Prototype must run locally with zero Firebase Emulator / zero cloud billing while preserving all 208 baseline tests | Prompt Step 5 & Stop Condition | Implement V7 in `app/lib/features/v7/` with dedicated entrypoint `app/lib/main_v7.dart` and `scripts/run-v7.ps1` (plus `TRIPMATE_V7=true` flag). Existing V6 `main.dart` and all 208 tests remain 100% green and unbroken. |
