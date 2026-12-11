# Kiểm chứng TripMate Beta 2

## Goal 0 và 5.0 — Chuyển nhánh và dựng monorepo

- `origin/Tripmate_beta1` xác nhận commit `0288a24e85763d01a3bd71680764732f91e5e6f2`. `Tripmate_beta2` tách trực tiếp từ commit này.
- Firebase Rules và indexes, OTP và worker chỉnh sửa được giữ lại. Các cấu hình Hosting của Beta 2 không khai báo Firebase Functions hoặc Firebase Storage. Tệp dữ liệu môi trường vẫn được Git bỏ qua.
- Bộ bàn giao gồm đủ 23 ảnh tham chiếu, cùng token, tài sản thương hiệu và catalog có ghi công nguồn.
- Lệnh trong `apps/web` chạy thành công và tạo 37 tệp mã nguồn.

  ```sh
  npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json
  ```

- `npm run typecheck`, `npm run lint`, `npm test` và `npm run build` đều đạt. Vitest xác nhận entry point React render được. Sáu ca OTP kế thừa đạt.
- Firebase Auth và Firestore Emulator chạy với dự án cục bộ `demo-tripmate-foundation`. Chín ca rules kế thừa đạt, gồm từ chối người ngoài, từ chối thay đổi quyền, revision cũ và kiểm tra cạnh tranh giữa hai transaction.
