# TripMate — Gói Design Handoff cho Codex (Beta 2 · React Web + Multi-Platform Native Ready)

Gói bàn giao thiết kế và kiến trúc đầy đủ cho nhánh **`Tripmate_beta2`**, chuyển đổi công nghệ sang mô hình **3 nền tảng dùng chung 1 Backend và 1 hệ thống Design Token**, triển khai **Web (React)** trước tiên.

- **Bản sắc cốt lõi:** Mạng xã hội du lịch & Cẩm nang du lịch sống (*Living Guide*) lấy cộng đồng làm trung tâm; công cụ lập kế hoạch, quản lý chi phí và lưu giữ kỷ niệm là hệ sinh thái liên thông bổ trợ.
- **Lộ trình đa nền tảng (3 Client · 1 Backend · 1 Design Token):**
  - **Web (Triển khai ngay — Ưu tiên 1):** React 19 + TypeScript + Vite (Static SPA triển khai trên Firebase Hosting Spark 0Đ tại `heytripmate.me`) + Tailwind CSS v4 + shadcn/ui + thư viện Liquid Glass (`npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json`).
  - **Android (Pha sau):** Kotlin + Jetpack Compose (dùng chung API OpenAPI & `TripMateTokens.android.kt`).
  - **iOS (Pha sau):** Swift + SwiftUI / UIKit (dùng chung API OpenAPI & `TripMateTokens.ios.swift`).
  - **Shared Backend (Dùng chung cả 3 nền tảng):** Hono + TypeScript (Node.js runtime tại `api.heytripmate.me`) + `@hono/zod-openapi` + Firebase Auth & Firestore (Spark 0Đ) + Resend Free (`auth@heytripmate.me`) + cổng Media Signed Upload 0Đ.

## Cấu trúc thư mục

| Thư mục / Tệp | Nội dung |
| :--- | :--- |
| `01-design-system/DESIGN-SYSTEM.md` | Hệ thống màu Dark/Light, Liquid Glass (shadcn WebGL2 + fallback), Typography, Spacing, Iconography & đồng bộ đa nền tảng |
| `01-design-system/tokens.json` | Single Source of Truth Design Tokens dùng chung cho Web, Android và iOS |
| `01-design-system/tokens.web.css` | CSS Variables & Tailwind CSS v4 `@theme` sẵn sàng import vào React Web |
| `01-design-system/TripMateTokens.android.kt` | Bộ token Kotlin / Jetpack Compose chuẩn hóa cho giai đoạn Android |
| `01-design-system/TripMateTokens.ios.swift` | Bộ token Swift / SwiftUI & UIKit chuẩn hóa cho giai đoạn iOS |
| `02-architecture-and-ba/BA-V2-TO-UI-MATRIX.md` | Bảng đối chiếu trọn vẹn 19 module BA v2 (`M01–M19`) ↔ Route React ↔ Màn hình ↔ Trạng thái ↔ API |
| `02-architecture-and-ba/RBAC-3-LAYER-CONTRACT.md` | Đặc tả phân quyền 3 lớp (`System / Trip 4 vai trò / Field-level Privacy`) thực thi thống nhất ở Server & 3 Client |
| `02-architecture-and-ba/BACKEND-0D-STACK-AND-GATES.md` | Kiến trúc Shared Backend 0Đ, OpenAPI 3.1 Contract cho 3 nền tảng, Quota Guardrails 70% & bảng mã lỗi `400–503` |
| `02-architecture-and-ba/MONOREPO-AND-MULTIPLATFORM-ARCHITECTURE.md` | Cấu trúc Monorepo sạch cho nhánh `Tripmate_beta2` và quy trình chuyển nhánh an toàn từ `Tripmate_beta1` |
| `03-screens-and-interactions/SCREEN-INDEX.md` | Chỉ mục 23 ảnh PNG Full HD, React Route Map và ghi chú Override bắt buộc |
| `03-screens-and-interactions/INTERACTION-AND-ANIMATION-SPEC.md` | 10 thành phần tương tác lõi, cấu hình Liquid Glass (`shadcn`), lọc 2 trục Explore, Safari fallback |
| `03-screens-and-interactions/RESPONSIVE-AND-ACCESSIBILITY.md` | Breakpoints (`320–1920px`), giữ state xuyên breakpoint, Safari safe-area, phóng chữ `200%`, phòng hờ dữ liệu lớn |
| `03-screens-and-interactions/ASSET-INTEGRATION-GUIDE.md` | Quy tắc gắn logo gốc (`mark.svg`), 14 icon chuẩn và font sẵn có cho React (và chuẩn hóa sang Android/iOS) |
| `04-codex-qa-checklist/CODEX-IMPLEMENTATION-CHECKLIST.md` | Checklist Git Transition (`Tripmate_beta1 → Tripmate_beta2`), kiểm thử React/Vitest/Playwright, Hono & RBAC |
| `05-approved-brand-assets/` | Tài sản nhận diện gốc trích nguyên bản từ dự án (`mark.svg`, `approved-mark.png`, `approved-app-icon.png`, 19 icon SVG) |
| `06-ui-screens-png/` | 23 ảnh PNG chuẩn Full HD (`1920×1080` Desktop & `1080×1920` Mobile) chia theo Dark / Popups / Light / Mobile |

## 7 Quy tắc bất di bất dịch dành cho Codex

1. **Chuyển nhánh an toàn trước khi dọn sân:** Push bảo toàn mã nguồn cũ lên nhánh `Tripmate_beta1`, tạo nhánh mới `Tripmate_beta2`, chỉ dọn code frontend Flutter cũ trên `Tripmate_beta2` và **giữ nguyên** backend worker (`auth-otp-vercel`), `firestore.rules`, `firestore.indexes.json`, bộ tài sản gốc và `docs/`.
2. **Giữ đúng thứ tự điều hướng:** Trang vào mặc định là **`Cộng đồng` (#1)**, tiếp theo **`Hôm nay` (#2)**, `Khám phá`, `Chuyến đi`, `Đã lưu`, `Tin nhắn`, `Thông báo`, `Tạo`, `Hồ sơ`, `Xem thêm`. **Không** đặt khối Account Profile trùng lặp ở góc trên bên phải.
3. **Dùng thư viện Liquid Glass có sẵn cho Web:** Cài trực tiếp qua `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json` và bọc qua preset `LiquidGlassSurface` có fallback CSS sạch cho Safari / giảm chuyển động.
4. **Dùng đúng tài sản gốc & đồng bộ Token:** Logo lấy từ `05-approved-brand-assets/brand/mark.svg`, icon lấy từ `05-approved-brand-assets/icons/` (khóa cứng `community.svg` cho `Cộng đồng` trên cả Desktop và Mobile). Mọi màu/spacing/radius đọc từ `packages/design-tokens/tokens.json`.
5. **1 Backend dùng chung cho cả 3 nền tảng:** Mọi API xuất chuẩn OpenAPI 3.1 từ Hono + Zod, dùng Firebase ID Token chuẩn (`Authorization: Bearer <token>`), không phụ thuộc cookie web để Android (Kotlin) và iOS (Swift) gọi trực tiếp ngay sau này.
6. **Bảo toàn 100% nghiệp vụ BA v2 & RBAC 3 lớp:** Hỗ trợ bài Text-only, chia sẻ Trip, gắn Place, Living Guide 2 tầng, Quản lý Chi phí & Cân đối nhóm, `409 Conflict`, `503/Timeout` retry cùng `operationId`. Không giả lập giờ/giá/tọa độ `0/0`/thời tiết/ETA.
7. **Không tự mở rộng phạm vi:** Không thêm Reels, booking, cổng thanh toán, ví tiền, livestream hay gọi video chưa được phê duyệt.
