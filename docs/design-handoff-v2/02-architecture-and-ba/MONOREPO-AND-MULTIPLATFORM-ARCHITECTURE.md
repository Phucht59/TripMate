# Kiến trúc Monorepo Đa Nền tảng & Quy trình Chuyển nhánh `Tripmate_beta1 → Tripmate_beta2`

## 1. Quy trình Git An toàn (Bắt buộc chạy đầu tiên trước khi code)

1. **Bảo toàn toàn bộ nền tảng Flutter trên `Tripmate_beta1`:**
   - Kiểm tra trạng thái hiện tại (`git status`, `git branch -a`).
   - Nếu đang có thay đổi hợp lệ của bản Flutter Beta 1 (không chứa file `.env` hay secret thật), commit gọn và `git push origin Tripmate_beta1` để lưu mốc lịch sử nguyên vẹn trên remote.
2. **Tạo nhánh mới `Tripmate_beta2`:**
   - Tạo và chuyển sang nhánh mới `Tripmate_beta2` (tách từ `Tripmate_beta1` hoặc nhánh sạch theo chuẩn Git — tuyệt đối **không** xóa code rồi push ngược lên `Tripmate_beta1`).
3. **Dọn sân trên `Tripmate_beta2` (Clean Local Workspace):**
   - Gỡ bỏ mã nguồn frontend Flutter cũ (`src/app/` Dart/Flutter) và các thư mục build/cache tạm (`build/`, `.dart_tool/`, bundle duyệt cục bộ).
   - **Bắt buộc giữ lại & di chuyển vào cấu trúc mới:**
     - `src/services/auth-otp-vercel/` → kế thừa vào `services/api/` (giữ nguyên logic OTP + `editor-b06.mjs` để bọc trong Hono).
     - `src/firebase/firestore.rules`, `firestore.indexes.json`, `firebase.json` → đặt tại `firebase/`.
     - Bộ nhận diện thương hiệu (`afterglow/brand/`, `afterglow/icons/`, `afterglow/type/`) và kho ảnh catalog Việt Nam (`assets/v71/`) → đưa vào `packages/design-tokens/assets/` và `apps/web/public/assets/`.
     - Toàn bộ báo cáo BA/DA/PRD & `docs/design-handoff-v2/` → giữ nguyên trong `docs/`.

## 2. Cấu trúc Monorepo Chuẩn cho `Tripmate_beta2`

```text
TripMate/
├── apps/
│   ├── web/                       # [ƯU TIÊN 1 — LÀM NGAY] React 19 + Vite + TS + Tailwind v4 + shadcn Liquid Glass
│   ├── android/                   # [PHA SAU] Kotlin + Jetpack Compose (chỉ tạo README & contract pointer)
│   └── ios/                       # [PHA SAU] Swift + SwiftUI/UIKit (chỉ tạo README & contract pointer)
├── services/
│   └── api/                       # [SHARED BACKEND] Hono + TS (Node.js runtime) tại api.heytripmate.me + OpenAPI 3.1
├── packages/
│   ├── design-tokens/             # [SINGLE SOURCE OF TRUTH] tokens.json -> web.css, android.kt, ios.swift + SVG assets
│   └── api-contract/              # Shared Zod schemas, OpenAPI JSON & typed client DTOs cho Web/Android/iOS
├── firebase/
│   ├── firebase.json              # Hosting trỏ tới apps/web/dist (SPA rewrite) + Emulators
│   ├── firestore.rules            # RBAC 3 lớp deny-by-default
│   └── firestore.indexes.json
└── docs/
    └── design-handoff-v2/         # Gói tài liệu + 23 ảnh PNG chuẩn
```

## 3. Cơ chế Chia sẻ 1 Backend cho cả 3 Nền tảng

- **Xác thực thống nhất (Stateless Bearer Auth):** Cả Web (Firebase JS SDK), Android (Firebase Android SDK) và iOS (Firebase Apple SDK) đều lấy Firebase ID Token và gửi qua header `Authorization: Bearer <idToken>` tới `https://api.heytripmate.me`. Tuyệt đối không dùng session cookie chỉ dành riêng cho trình duyệt.
- **Hợp đồng API tự sinh (OpenAPI 3.1):** `services/api` dùng `@hono/zod-openapi` xuất tự động file `packages/api-contract/openapi.json` làm nguồn sinh model cho TypeScript (Web), Kotlin (`kotlinx.serialization` / Retrofit) và Swift (`Codable` / URLSession).
- **Cùng Error Envelope & Idempotency:** Mọi client đều gửi `operationId` + `baseRevision` và xử lý chung 1 cấu trúc lỗi `{ code, requestId, retryAfterSeconds?, currentRevision? }`.
