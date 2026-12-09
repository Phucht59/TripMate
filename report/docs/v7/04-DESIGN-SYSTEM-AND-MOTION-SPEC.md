# TripMate V7 — Design System, Tokens & Motion Spec

**Aesthetic Formula:** 70% Apple Travel (warm neutral surfaces, generous whitespace, editorial typography, photography-first cards, restrained elevation, purposeful motion) + 30% Social First (Instagram interaction ergonomics for Story rings, 4:5/16:10 photo carousels, like/comment/share/save action rows, threaded comments, and quick-share sheets).

---

## 1. Color Tokens (Light & Dark — WCAG 2.2 AA Verified)

| Token | Light Mode | Dark Mode | Role & Contrast |
|---|---|---|---|
| `canvas` | `#FAF8F6` | `#121214` | Primary page background (warm stone / neutral obsidian) |
| `surface` | `#FFFFFF` | `#1B1B1F` | Cards, nav bar, modals, popovers |
| `surfaceSubtle` | `#F4F0EC` | `#25252B` | Search pills, input fills, secondary chips |
| `border` | `#EAE4DD` | `#2E2E36` | Hairline 1px borders |
| `accent` | `#C4452B` | `#E06348` | Primary CTA, active coral accents (contrast >= 4.9:1 with white/dark text) |
| `accentSoft` | `#FBEAE5` | `#3A211C` | Active nav pill fill (`Today` pill in target), selected states |
| `accentInk` | `#A3341E` | `#FF967E` | Active nav text/icon on `accentSoft` (>= 5.2:1) |
| `inkPrimary` | `#181615` | `#F5F3F0` | Primary headings & body (>= 14:1) |
| `inkSecondary` | `#635B54` | `#A9A29B` | Metadata, subtitles, timestamps (>= 5.5:1) |
| `inkMuted` | `#877F78` | `#7E7872` | Placeholders, disabled captions |
| `success` | `#1F7A4D` | `#4CC38A` | Saved, published, completed |
| `warning` | `#B25E09` | `#F0A04B` | Offline, pending, draft warnings |
| `danger` | `#B82E2E` | `#F06464` | Delete, revoke, block, validation errors |

---

## 2. Typography Scale (OFL Fonts: `AfterglowSans` / `Inter` / `Newsreader`)

Full Vietnamese diacritics supported across all weights. All text respects system/user text scaling up to **200%**.

| Role | Size / Line-Height | Weight | Usage |
|---|---|---|---|
| `displayTitle` | `34px / 1.18` | 700 (Bold) | Hero titles, Living Guide cover titles |
| `pageTitle` | `26px / 1.24` | 700 (Bold) | Top-level screen headers |
| `sectionTitle` | `20px / 1.30` | 700 (Bold) | Section headings (`Gợi ý cho bạn`, `Cộng đồng đang chia sẻ`) |
| `cardTitle` | `16px / 1.35` | 600 (SemiBold) | Place/Trip/Guide card titles, author names |
| `body` | `15px / 1.50` | 400 (Regular) | Captions, comments, descriptions |
| `meta` | `13px / 1.40` | 500 (Medium) | Timestamps, ratings, chips, nav items |
| `micro` | `11.5px / 1.30` | 600 (SemiBold) | Badges, counts, status pills |

---

## 3. Spacing, Radii & Elevation

- **Spacing Scale:** `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40` px.
- **Border Radii:** `8px` (inputs/chips), `12px` (buttons/list rows), `16px` (standard cards), `20px` (hero banners/modals), `999px` (pills/avatars/story rings).
- **Elevation:** Restrained Apple-style hairline borders (`1px solid border`) + soft ambient shadow (`0 6px 24px rgba(24,22,21,0.05)` in light mode; border-only elevation in dark mode).

---

## 4. Responsive Breakpoints

| Class | Width | Test Viewports | Layout Pattern |
|---|---|---|---|
| Desktop Wide | `>= 1440px` | `1920×1080`, `1440×900` | Max-width `1360px` container, 70/30 Today grid, 4-col destination grids, 3-col Planner |
| Desktop Standard | `1024px – 1439px` | `1280×800`, `1024×768` | Full top nav, 68/32 Today grid, 3-col destination grids, 3-col or 2+1 Planner |
| Tablet | `680px – 1023px` | `768×1024` | Compact top nav, 2-col grids, bottom/side modal sheets |
| Mobile | `< 680px` | `390×844`, `360×800` | Compact top bar + 5-tab bottom nav (`Community · Explore · Trips · Saved · Profile`), 1-col feed, 2-col compact cards |

---

## 5. Motion & Reduced-Motion Specification

- **Curves:** Standard Apple-like deceleration `Curves.easeOutCubic`; micro-interactions `Curves.easeOut`.
- **Durations:**
  - Micro-feedback (hover, button press, like bounce): `150ms`
  - Overlay/popover/sheet reveal: `220ms`
  - Route / tab content cross-fade: `200ms`
- **Reduced Motion (`MediaQuery.disableAnimations` OR V7 Settings toggle):** All transition durations collapse to `Duration.zero`, disabling bounces and slides while keeping instant clarity.

---

## 6. Accessibility (WCAG 2.2 AA)

- Keyboard focusable controls with visible `2px` terracotta focus ring (`FocusTraversalGroup`).
- Minimum touch/click target `40×40px` on desktop, `44×44px` on mobile/tablet.
- Semantic labels on all icon buttons (`Search`, `Create`, `Inbox`, `Notifications`, `Like`, `Comment`, `Share`, `Save`, `More`).
- Escape closes popovers/modals and restores focus; modals trap focus cleanly.
- Reflows cleanly at 200% text scale and `360×800` without horizontal overflow.
