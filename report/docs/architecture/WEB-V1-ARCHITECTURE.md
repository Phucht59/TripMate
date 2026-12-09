# Web V1 · Kiến trúc và workflow

Kiến trúc giữ Flutter và go_router, Riverpod session scope, repository, IndexedDB local và Firestore Emulator. Các cơ chế sau được quan sát trong baseline B17. Phase A đối chiếu thêm source và test khi mở rộng từng workflow. [Hợp đồng P1-03](../baseline/TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md) · [B06](../decisions/B06-planning-workspace.md) · [B09](../decisions/B09-social-publishing.md) · [B10](../decisions/B10-controlled-sharing.md)

```mermaid
flowchart LR
    Shell[Today, Explore, Trips, Community] --> Session{Workspace}
    Session -->|Local only| Local[LanWorkspace]
    Session -->|Sandbox membership| Repo[Account-scoped repositories]
    Local --> Device[(IndexedDB)]
    Local --> Catalog[Bundled reviewed catalog]
    Repo --> Rules[Firestore Rules]
    Rules --> Store[(Firestore Emulator)]
    Rules --> Queue[Owner-scoped intents]
    Queue --> Worker[Local worker validates authorization and revision]
    Worker --> Store
```

## Domain model và dữ liệu

```mermaid
erDiagram
    MEMBER ||--o{ TRIP : owns
    MEMBER ||--o{ SAVED : bookmarks
    MEMBER ||--o{ PUBLICATION : authors
    PUBLICATION ||--|{ PUBLICATION_VERSION : versions
    PUBLICATION_VERSION ||--o| TRIP_SOURCE : projects
    TRIP_SOURCE o|--o{ TRIP : provenance
    TRIP ||--|| TRIP_PLAN : current_revision
    TRIP_PLAN ||--|{ DAY : contains
    DAY ||--o{ ACTIVITY : orders
    PLACE o|--o{ ACTIVITY : references
    TRIP ||--o{ GRANT : authorizes
    GRANT ||--o| VIEW_PROJECTION : reads
```

| Document | Khóa và trường điều khiển | Authority |
| --- | --- | --- |
| `members/{uid}` / `profiles/{profile}` | UID tách khỏi profile hiển thị, enabled/status điều khiển quyền. Chủ hồ sơ fixture được sửa `name` và `bio` | Auth + Rules + operator fixture. [Hồ sơ Web V1](../decisions/B17-sandbox-accounts.md#hồ-sơ-web-v1) |
| `catalog/current`, `catalogReleases/{release}` | release, digest, nguồn, dữ liệu trường đã duyệt | Pipeline B11/B04 |
| `posts/{id}` / `versions/{version}` | public-to-members pointer, author profile, status, immutable version | B09 worker, `socialOwners/{id}` lưu UID riêng |
| `users/{uid}/guideDrafts/current` | Một nháp cá nhân, revision tăng khi save hoặc discard. Nội dung null sau discard hoặc khi công bố đúng nháp đã lưu | Owner đọc bằng Rules trong fixture. B09 worker ghi qua intent và xác minh revision |
| `catalogReleases/{release}/tripSources/{key}` | địa điểm và ngày tương đối, source và digest, version/parent | B05/B09 projection, Rules kiểm tra parent hiện hành |
| `tripMeta/{id}` / `tripPlans/{id}` | owner/state/revision, startDay, timezone, immutable creation lineage, ordered items | Owner + Rules; edit intents qua B06 worker |
| `users/{uid}/bookmarks`, `tripOperations`, `recoveryJournal` | typed bookmark, operation/intent ID và revision | UID scope, receipts nguyên tử theo workflow |
| `tripGrants`, `tripShareBindings`, `tripShareViews` | view ID, recipient, validity, separate sanitized projection | B10 worker, server-time Rules |
| IndexedDB `tripmate-b14` | schema 2 giữ multi-trip, saved, receipts, migration từ schema 1 tại cùng origin | Local-only transaction, không dùng Auth Emulator |

`publicationKind: guide` và `guideDestinationId` nhận diện Living Guide trên feed. Bài B09 cũ vẫn dùng dạng story. Guide mới dùng `members` audience, exact `template` TripSource và day labels đã công bố. Preview là phép đọc kiểm định. Publish kiểm định lại quyền source, parent và revision trước khi commit.

`progress` là trường tùy chọn trên activity. Activity cũ được đọc theo `PLANNED`. Mark complete và Skip ghi `COMPLETED` hoặc `SKIPPED` qua edit intent `set-progress`. Undo bỏ trường để trở lại trạng thái mặc định. Today loại hai trạng thái kết thúc khỏi Next, đọc lại kế hoạch theo receipt. B08 chấp nhận trường trong owner snapshot. VIEW giữ nguyên phép chiếu B10.

## Quyết định và tuần tự chính

```mermaid
sequenceDiagram
    actor Member
    participant UI
    participant Auth as Rules or local authority
    participant DB
    Member->>UI: Preview exact guide version
    UI->>Auth: Resolve current allowed source
    Auth->>DB: Read exact version and source eligibility
    Member->>UI: Confirm private copy
    UI->>Auth: Operation ID and exact reviewed source
    Auth->>DB: Recheck eligibility and atomically save new Trip and receipt
    DB-->>UI: Confirmed independent Trip
```

```mermaid
stateDiagram-v2
    [*] --> Confirmed
    Confirmed --> Draft: Apply in editor
    Draft --> Confirmed: Cancel draft
    Draft --> Submitting: Save at base revision
    Submitting --> Confirmed: Receipt and readback
    Submitting --> Uncertain: Response unavailable
    Uncertain --> Submitting: Check same operation
    Submitting --> Review: Stale or validation failure
    Review --> Draft: Explicit reapply or fix
```

```mermaid
flowchart TD
    A[Open Today] --> B[Read authorized confirmed plan]
    B --> C{Plan available}
    C -->|No| D[Show empty state or access error]
    C -->|Yes| E[Derive travel day with trip timezone]
    E --> F[Show selected day and next timed activity]
    F --> G[Re-read after confirmed change]
```

Prepared owner snapshot and live VIEW remain distinct data flows. Workspace selection or sign-out does not migrate account data across origins. [B08](../decisions/B08-prepared-offline-travel.md) · [B16](../decisions/B16-local-trip-workflow.md) · [B17](../decisions/B17-sandbox-accounts.md)
