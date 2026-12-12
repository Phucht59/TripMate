# TripMate Beta 2

[Web](https://heytripmate.me) · [Trạng thái API](https://api.heytripmate.me/api/health)

- **[src](src/README.md)** chứa dự án npm, React, Hono, Firebase, Supabase, hợp đồng và kiểm thử.
- **[report](report/README.md)** chứa tài liệu, thiết kế, bằng chứng và các bản bàn giao.

Chạy lệnh từ PowerShell trong thư mục src. Dùng Node 24, npm và JDK 21 cho emulator.

```powershell
Set-Location src
npm.cmd ci
npm.cmd --prefix firebase ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Xem [kết quả QA nhóm kín](report/qa10/index.html) và [cách kiểm thử, quản lý dữ liệu](report/qa10/operations.md). Không đồng bộ thư mục .local hoặc khóa dịch vụ lên Git.
