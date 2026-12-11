# Checklist Triển khai & Nghiệm thu cho Codex (`Tripmate_beta2`)

## Goal 0 — Git Transition & Dọn sân Monorepo (Bắt buộc hoàn tất trước)
- [ ] Đã kiểm tra và push bảo toàn mã nguồn Flutter hiện tại lên nhánh `Tripmate_beta1` trên remote (không mất lịch sử, không lọt secret).
- [ ] Đã tạo và chuyển sang nhánh mới `Tripmate_beta2`.
- [ ] Đã dọn mã nguồn Flutter cũ và cache build trên `Tripmate_beta2` nhưng **bảo toàn đầy đủ** `auth-otp-vercel`, `firestore.rules`, `firestore.indexes.json`, bộ tài sản `afterglow` + `v71` và thư mục `docs/`.
- [ ] Đã khởi tạo cấu trúc monorepo sạch (`apps/web`, `services/api`, `packages/design-tokens`, `packages/api-contract`, `firebase/`, placeholder README cho `apps/android` và `apps/ios`).

## Goal 1–3 — Shared Backend 0Đ, OpenAPI & Design Tokens
- [ ] `packages/design-tokens/tokens.json` đồng bộ ra `tokens.web.css`, `TripMateTokens.android.kt` và `TripMateTokens.ios.swift`.
- [ ] `services/api` (Hono + TS trên Node.js runtime) bọc trọn `/v5/auth/*`, đã vá lỗi OTP cross-system transaction, xuất `packages/api-contract/openapi.json` dùng chung cho Web/Android/iOS.
- [ ] `apps/web` (React 19 + Vite + Tailwind v4) cài thành công `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json` và có wrapper `LiquidGlassSurface` kèm fallback CSS cho Safari / `prefers-reduced-motion`.

## Goal 4–5 — Kiểm chứng Giao diện, Nghiệp vụ BA v2 & RBAC 3 Lớp
- [ ] Màn mặc định là `Cộng đồng` (#1), tiếp theo `Hôm nay` (#2); Sidebar đóng/mở mượt; không có khối Profile góc trên bên phải; logo `mark.svg` gốc và `community.svg` đồng nhất Desktop & Mobile.
- [ ] Đăng được 3 loại bài viết (Status không ảnh gắn chip `Place`, Ảnh WebP, Chia sẻ Trip cá nhân); bấm chip `Place` mở `/places/:placeId` kèm nút quay lại giữ scroll.
- [ ] `Khám phá` lọc 2 trục (`Mọi điểm đến ▾` tách khỏi chip gu cố định), Living Guide 2 tầng (`Personal` & `Explore` 4/4 tiêu chí), Fork tạo Trip độc lập.
- [ ] `Planner 2 tầng` + `Tab Chi phí & Cân đối nhóm` + `Ghi chi tiêu nhanh 3s` (Solo tự ẩn chia tiền) + `Hôm nay` 4 trạng thái + `Kỷ niệm` + `Allowlist Preview`.
- [ ] Test RBAC trên Firebase Emulator với **Actor A (`Owner`) / Actor B (`Editor/Companion/Viewer`) / Outsider (`Unverified/Revoked`)**: `Viewer` bị server từ chối `403` khi gọi API ghi; trường `Chỉ mình tôi` ẩn với cả `Owner`; `409 Conflict` giữ draft; `503/Timeout` retry cùng `operationId` không nhân đôi; `Revoke` tạo Tombstone không lộ cache.
- [ ] Kiểm thử responsive liên tục (`1440 → 1280 → 1024 → 1023 → 768 → 390 → 320px`), phóng chữ `200%` tại `320px`, Dark & Light mode WCAG >= 4.5:1, Safari safe-area và 60fps mượt khi mở `Post Detail`.
