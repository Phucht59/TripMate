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

## Goal 5.1 — Nền tảng dùng chung

### Web và design token

- Cùng một nguồn JSON sinh CSS, Kotlin và Swift. Kiểm tra tệp sinh chạy qua `npm test --workspace @tripmate/design-tokens`.
- Edge xác nhận breakpoint ở 1440, 1280, 1024, 1023, 768, 390 và 320 px. Phóng chữ 200% tại 320 px không gây tràn ngang ở màn Cài đặt.
- Tỷ lệ tương phản của năm cặp màu chữ trong Web đạt tối thiểu 4,70:1 ở chế độ Sáng và 5,31:1 ở chế độ Tối. Màu chữ của nút được điều chỉnh trên nền coral để đạt ngưỡng AA.
- WebKit mô phỏng iPhone 13 xác nhận `viewport-fit=cover`, thanh dưới nằm trong viewport và chạy CSS blur 14 px. Thiết bị iPhone vật lý và tốc độ 60 fps còn cần kiểm thử.

### Hono, OTP và phân quyền

- `npm run typecheck`, `npm run lint` và bộ kiểm thử Web/Hono đạt. Redocly CLI xác nhận tài liệu OpenAPI 3.1 sinh từ API hợp lệ.
- Auth Emulator xác nhận cập nhật trạng thái xác minh email và một receipt duy nhất sau khi gửi lại cùng mã. Mã OTP chỉ được giữ trong mailer kiểm thử.
- Hono và Firestore Rules Emulator xác nhận quyền Owner, Editor, Companion và Viewer. Người chưa xác minh bị chặn. Viewer đọc projection, không đọc plan. Chủ chuyến không đọc ghi chú cá nhân của thành viên khác. Chặn hai chiều hoặc thu hồi trả lỗi chung, không kèm tên hay nội dung chuyến đi.
- Bộ rules kế thừa tiếp tục đạt chín ca. Luồng ghi Planner, retry 503 sau cập nhật và hộp thoại giữ nháp thuộc Slice V2.

## Goal 5.2 — Cộng đồng và Living Guide

- Web đã có luồng đăng nhập, OTP, onboarding, Cộng đồng, Khám phá hai trục, chi tiết Địa điểm, Living Guide, Hồ sơ, Đã lưu và cài đặt riêng tư.
- Auth và Firestore Emulator kiểm thử giữ handle duy nhất, bài chỉ chữ, gắn địa điểm trong bình luận, bài chia sẻ Guide, sao chép Guide V1 trước khi tác giả xuất bản V2 và bỏ lưu địa điểm mà không xóa hoạt động đã sao chép.
- Cổng ảnh kiểm thử bằng adapter HTTP mô phỏng. Ca kiểm thử xác nhận giới hạn slot, WebP dưới 1 MB và quyền đọc ảnh theo bài viết. Bucket Supabase thật và gửi thư Resend thật còn chờ đợt nghiệm thu triển khai.
- TypeScript, lint, Vitest, build Web, Redocly và kiểm tra shell Edge/WebKit đều đạt. Để giới hạn dữ liệu trên gói miễn phí, danh sách API trả tối đa 20 mục mỗi trang.
