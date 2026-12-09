# TripMate V7 — Information Architecture, Routing & Click Map

## 1. Platform Shell Architecture

### Web Desktop (`>= 1024px`, primary targets: `1440×900`, `1920×1080`, `1280×800`, `1024×768`)
- **Persistent Sticky Horizontal Top Navigation Bar** (height `64px`, max content width `1360px` centered):
  1. `TripMate` Logo (brand mark + wordmark) → `/today`
  2. `Today` → `/today`
  3. `Explore` → `/explore`
  4. `Trips` → `/trips`
  5. `Community` → `/community`
  6. `Saved` → `/saved`
  7. `Search` pill input (live autocomplete popover; Enter / "Xem tất cả" → `/search?q=...`)
  8. `Create (+)` terracotta circular button → Create Menu popover (`Tạo chuyến đi mới`, `Viết bài chia sẻ`, `Tạo Story 24h`, `Tạo cẩm nang`)
  9. `Inbox` utility icon (with unread badge) → `/inbox`
  10. `Notifications` bell icon (with unread dot) → Notifications dropdown popover
  11. `Avatar / Account` → Account Menu popover (`Hồ sơ của tôi`, `Tin nhắn`, `Chuyển tài khoản / Vai trò (Demo)`, `Cài đặt`, `Kiểm duyệt (Mod)`, `Thư viện UI`, `Đăng xuất / Đăng nhập`)
- **Strictly Forbidden on Desktop:** No global left sidebar navigation; no mobile bottom bar; no duplicated page headers/search bars. Local sidebars (Search Filters, Planner Day Rail, Inbox Thread List, Settings Nav) are allowed inside their task workspaces.

### Tablet (`680px – 1023px`, target `768×1024`)
- Adaptive top navigation bar with compact tab labels/icons, search trigger, `+`, bell, avatar; 2-column content grids where space allows, collapsible filter/inspector sheets.

### Mobile (`< 680px`, targets `390×844`, `360×800`)
- Compact top header: Logo / Title + contextual actions (`Create +`, `Notifications`, `Inbox`).
- **Fixed Bottom Navigation Bar (exact 5-tab V7 order):**
  1. `Community` (`/community`)
  2. `Explore` (`/explore`)
  3. `Trips` (`/trips`)
  4. `Saved` (`/saved`)
  5. `Profile` (`/profile/me`)
- `Today / Travel Mode` is accessible via contextual shortcut banner in `Trips` / active trip header and direct route `/today`. `Saved` is never dropped for `+`.

---

## 2. Canonical Route Table & Legacy Compatibility

| V7 Route | Screen Family | Legacy V6 Route Compatibility |
|---|---|---|
| `/today` (and `/`) | Today / Home (Pre-trip, Ongoing Travel Mode, Post-trip, Empty) | `/home`, `/` → `/today` |
| `/explore` | Explore Landing + Recommendations | `/discover` → `/explore` |
| `/search?q=&type=` | Full Multi-Entity Search + Local Filter Sidebar + Map View | `/explore/search` → `/search` |
| `/place/:placeId` | Place Detail (Gallery, Facts, Reviews, Posts, Guides, Add-to-Trip) | `/places/:id` → `/place/:placeId` |
| `/guide/:guideId` | Living Guide Reader, Copy Preview, Author Editor, Proposed Edits | `/guides/:id` → `/guide/:guideId` |
| `/trips` | Trips List (My / Joined / Shared / Draft / Completed) | `/journeys` → `/trips` |
| `/trips/new` | 5-Step Create Trip Wizard | `/trips/create` → `/trips/new` |
| `/trips/:tripId` | Trip Detail (Itinerary, Overview, Costs, Members, Notes, Docs) | `/journeys/:id` → `/trips/:tripId` |
| `/trips/:tripId/planner` | 3-Column Desktop Day Planner (Drag/Keyboard Reorder + Undo) | — |
| `/publication/:pubId` | Public Sanitized Trip Snapshot (Visitor View + Independent Copy) | `/share/:token` → `/publication/:pubId` |
| `/community` | Community Feed (For You / Following / Cold Start) + Story Tray | `/feed` → `/community` |
| `/post/:postId` | Post Detail Split View (Media Carousel + Comments + Place/Trip) | `/posts/:id` → `/post/:postId` |
| `/compose` | Full Post / Story Composer Modal or Route | `/create` → `/compose` |
| `/saved` | Saved Items & Collections CRUD + Multi-select → Create Trip | `/bookmarks` → `/saved` |
| `/profile/:handle` | User Profile (Own / Visitor / Private / Requested / Blocked / 404) | `/u/:handle`, `/me` → `/profile/:handle` |
| `/inbox` & `/inbox/:threadId` | Inbox Split View (1–1, Requests, Group/Trip Chat) | `/messages` → `/inbox` |
| `/settings` | Account, Privacy, Language EN/VI, Theme, A11y, Export/Delete | `/preferences` → `/settings` |
| `/auth` | Sign-in, Register, Verify, Recovery, Onboarding, Guest Entry | `/login` → `/auth` |
| `/ops` | Role-Gated Operations & Moderation Queue / Appeals / Catalog | — |
| `/gallery` | V7 Design System Component Gallery & Token Spec | — |

---

## 3. Core Cross-Module Click Map (Mandatory Vertical Journey)

```mermaid
flowchart LR
  Feed["Community Feed (/community)"] -->|Tap Author| Profile["Profile (/profile/:handle)"]
  Feed -->|Tap Post / Media| PostDetail["Post Detail (/post/:id)"]
  PostDetail -->|Tap Per-Photo Place Tag| PlaceDetail["Place Detail (/place/:id)"]
  PlaceDetail -->|Click 'Thêm vào chuyến đi'| AddModal["Add-to-Trip Modal"]
  AddModal -->|Confirm Day| Planner["Trip Planner (/trips/:id/planner)"]
  Planner -->|Click 'Chia sẻ / Xuất bản'| PublishModal["Sanitized Snapshot Preview"]
  PublishModal -->|Publish| PubView["Public Snapshot (/publication/:id)"]
  PubView -->|Visitor clicks 'Dùng lịch trình này'| CopyModal["Copy Preview (Independent Copy)"]
  CopyModal -->|Confirm| NewTrip["New Independent Trip (/trips/:newId/planner)"]
```

Every transition preserves browser history (`GoRouter`), supports Back/Forward, survives reload/deep-link, and validates permissions cleanly.
