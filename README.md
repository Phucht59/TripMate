# TripMate Beta 2

[Web](https://heytripmate.me) · [Trạng thái API](https://api.heytripmate.me/api/health)

- **[src](src/README.md)** chứa dự án npm, React, Hono, Firebase, Supabase, hợp đồng và kiểm thử.
- **[Bản chốt giao diện](docs/refinement/2026-12-20-postcard/README.md)** ghi lại thay đổi, ảnh so sánh và phạm vi kiểm thử trên trình duyệt mô phỏng.
- **[report](report/README.md)** chứa tài liệu, thiết kế, bằng chứng và các bản bàn giao.

Chạy lệnh từ PowerShell trong thư mục src. Dùng Node 24, npm và JDK 21 cho emulator.

```powershell
Set-Location src
npm.cmd ci
npm.cmd --prefix firebase ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

Các kiểm thử phân quyền cần Firebase Auth và Firestore Emulator. Chạy từ `src` với JDK 21 để kiểm tra cả nhóm này.

```powershell
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
```

Xem [kết quả QA nhóm kín](report/qa10/index.html) và [cách kiểm thử, quản lý dữ liệu](report/qa10/operations.md). Giữ thư mục `.local`, khóa dịch vụ và dữ liệu cá nhân ngoài Git. Chỉ đưa ảnh thử đã kiểm tra vào báo cáo phát hành.
