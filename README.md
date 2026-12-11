# TripMate Beta 2

TripMate kết hợp mạng xã hội du lịch, Cẩm nang du lịch sống và công cụ lập chuyến đi. Web dùng React và Vite. Android, iOS và Web dùng chung hợp đồng Hono và bộ design token.

| Thư mục | Nội dung |
|---|---|
| [apps/web](apps/web/) | React 19, Vite, Tailwind CSS v4 và shadcn/ui |
| [apps/android](apps/android/) và [apps/ios](apps/ios/) | Hướng dẫn tích hợp Kotlin và Swift |
| [services/api](services/api/) | Hono trên Node.js, OTP và worker chỉnh sửa hành trình |
| [packages/design-tokens](packages/design-tokens/) | Token và tài sản thương hiệu gốc |
| [packages/api-contract](packages/api-contract/) | Hợp đồng API dùng chung |
| [firebase](firebase/) | Hosting SPA, Firestore Rules, indexes và cấu hình emulator |
| [docs/design-handoff-v2](docs/design-handoff-v2/) | Thiết kế, nghiệp vụ và checklist nghiệm thu Beta 2 |
| [report](report/) | Báo cáo và bằng chứng kiểm thử Beta 1 |

Chạy các lệnh tại thư mục gốc với Node.js 22.12 trở lên.

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

Nhánh `Tripmate_beta1` lưu mã Flutter và lịch sử phát triển của Beta 1. [Hồ sơ bàn giao V7.1](report/README.md).

[Hướng dẫn chạy cục bộ và vận hành Beta 2](docs/beta2-operations.md) · [Bằng chứng kiểm chứng](docs/beta2-verification.md)
