# TripMate Beta 2

Web dùng React và Vite. API Hono cung cấp hợp đồng dùng chung. Thư mục Android và iOS hiện chứa hướng dẫn tích hợp cho ứng dụng dự kiến phát triển.

| Thư mục | Nội dung |
|---|---|
| [apps/web](apps/web/) | React 19, Vite, Tailwind CSS v4 và shadcn/ui |
| [apps/android](apps/android/) và [apps/ios](apps/ios/) | Hướng dẫn tích hợp Kotlin và Swift |
| [services/api](services/api/) | Hono trên Node.js, OTP và worker chỉnh sửa hành trình |
| [packages/design-tokens](packages/design-tokens/) | Token và tài sản thương hiệu gốc |
| [packages/api-contract](packages/api-contract/) | Hợp đồng API dùng chung |
| [firebase](firebase/) | Hosting SPA, Firestore Rules, indexes và cấu hình emulator |
| [data/world](data/world/) | Dữ liệu địa danh được tra cứu tại máy chủ |
| [scripts](scripts/) | Công cụ dựng bản phát hành và thử nghiệm trên trình duyệt |

Chạy các lệnh trong thư mục `src` với Node.js 24 và npm. Dùng PowerShell 7, JDK 21 và Edge cho các kịch bản mô phỏng trên Windows.

```sh
npm ci
npm --prefix firebase ci
npm run typecheck
npm run lint
npm run build
npm --workspace services/api run openapi -- --check
```

Chạy `npm run dev` để mở máy chủ phát triển giao diện. Để thử có đăng nhập bằng dữ liệu mẫu, dùng `./scripts/preview-m5.ps1` trong PowerShell. Mỗi lần chỉ chạy một phiên giả lập trên cùng bộ cổng.

Chạy `./scripts/tm94/regression.ps1` để kiểm tra web, API và quyền truy cập trong Auth và Firestore Emulator. Lệnh `npm test` chạy riêng có thể bỏ qua các kiểm thử cần hai dịch vụ này.

[Hướng dẫn vận hành](../docs/Van-hanh.md) · [Tài liệu sản phẩm](../README.md)
