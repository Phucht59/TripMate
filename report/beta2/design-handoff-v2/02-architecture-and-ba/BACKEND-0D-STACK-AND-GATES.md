# Kiến trúc Shared Backend 0Đ (Web React + Android Kotlin + iOS Swift)

## 1. Stack Công nghệ Chung 0Đ (Dự án cá nhân phi thương mại)

| Tầng | Công nghệ chốt | Vai trò dùng chung cho cả 3 nền tảng |
| :--- | :--- | :--- |
| **Authority API (`api.heytripmate.me`)** | **Hono + TypeScript** (Node.js runtime >= 22 trên Vercel Hobby) + **Zod** + **@hono/zod-openapi** | Một API duy nhất cho Web/Android/iOS. Xuất OpenAPI 3.1 tự động, validate chặt chẽ, bọc trực tiếp `auth-otp-vercel` + `editor-b06.mjs` (không dùng Edge runtime vì cần `firebase-admin`). |
| **Auth & Database** | **Firebase Auth + Firestore (Spark 0Đ)** | Cả 3 client dùng Firebase SDK tương ứng (JS / Android / Apple) lấy ID Token gửi `Authorization: Bearer <token>`. Đọc public/own/projection qua Firestore Rules để tiết kiệm băng thông API. |
| **Web Hosting (`heytripmate.me`)** | **Firebase Hosting (Spark 0Đ)** | Phục vụ Static SPA build từ `apps/web/dist` (Vite + React 19), cấu hình SPA rewrite về `index.html`, cache hashed assets. |
| **Email & OTP** | **Resend Free** (`tripmate <auth@heytripmate.me>`) | 3.000 mail/tháng · 100 mail/ngày (đối chiếu giới hạn gói Free trước pilot). |
| **Media Upload 0Đ** | **Signed Upload Adapter qua Hono** (`POST /v1/media/upload-intent`) | Không dùng Cloud Storage for Firebase production trên Spark. Client nén WebP (<= 500KB) & xóa EXIF trước khi tải lên object storage 0Đ tách biệt (adapter hỗ trợ Supabase Storage / Cloudinary / Cloudflare R2). Giới hạn 5 ảnh/bài, 20 ảnh/chuyến. |

## 2. Vá lỗ hổng OTP Cross-System (`lib/service.mjs`)
- Chuyển challenge từ `pending → claimed/processing` trong Firestore transaction (không gọi Firebase Auth API bên trong transaction).
- Áp dụng cập nhật Firebase Auth kèm `correlationId`, kiểm tra trạng thái thực trước/sau và ghi `applied/confirmed receipt` idempotent.

## 3. Quota Guardrails (50% / 70% / 90%) & Hợp đồng Mã Lỗi (`400–503`)
- Phân trang cursor 20 item/trang, hủy listener Firestore khi đổi route/ẩn tab, đặt ngưỡng cảnh báo nội bộ ở **70% quota** (Firestore 35k reads/ngày, 14k writes/ngày · Hosting 7 GB/tháng · Resend 70 mail/ngày).
- Error Envelope thống nhất cho Web, Android và iOS: `{ code, requestId, retryAfterSeconds?, currentRevision? }`:
  - `400/422`: Inline field error, **giữ nguyên 100% nháp**.
  - `401`: Tự refresh Firebase ID token 1 lần; thất bại mới yêu cầu đăng nhập lại và giữ nháp theo `uid`.
  - `403/404`: Tombstone trung tính không lộ dữ liệu riêng tư.
  - `409`: Mở hộp thoại so sánh 2 cột (giữ draft, cho chọn rebase trên `currentRevision`).
  - `410`: Báo OTP/Link mời hết hạn kèm nút yêu cầu mới.
  - `429`: Đếm ngược theo `retryAfterSeconds` từ server.
  - `503/Timeout`: Trạng thái `Chưa rõ kết quả` + nút `Kiểm tra & Thử lại` dùng lại **cùng `operationId`** (`GET /v1/operations/{id}`), tuyệt đối không dùng Toast/Snackbar thay cho `confirmed receipt`.
