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

## Goal 5.3 — Hành trình, chi phí, kỷ niệm và chia sẻ

- Planner kiểm tra revision trong transaction và ghi receipt cùng commit. API tách `00:00` khỏi trạng thái Chưa xếp giờ.
- Trình duyệt đăng nhập qua Auth Emulator, giữ nháp đang nhập qua bảy chiều rộng, hiển thị bản máy chủ và bản nháp khi nhận 409. Sau khi mô phỏng phản hồi 503 lúc bản ghi đã commit, giao diện xác nhận receipt cùng operation ID và không gửi thêm lần ghi.
- Firestore Emulator kiểm tra ghi chú và thực chi cá nhân không xuất hiện với Owner, check-in tạo album của đúng tài khoản, cân đối theo tiền tệ gốc và ghi nhận tất toán.
- Preview lấy trường cho phép từ lịch trình trên server. Ca kiểm thử xác nhận dữ liệu cá nhân, ghi chú chung và sổ chi phí không đi vào preview. Nguồn tọa độ Hội An là [báo cáo UNESCO](https://whc.unesco.org/document/217504).
- TypeScript, lint, build, Vitest và kiểm tra OpenAPI đạt. Shell vẫn qua bảy chiều rộng với fallback Edge/WebKit.

## Goal 5.4 — Lời mời, tin nhắn, thông báo và Story

- Lời mời ràng buộc tài khoản nhận và có thời hạn 48 giờ. API emulator đối chiếu người nhận đúng, người ngoài, Viewer, cập nhật chủ chuyến và quyền sau khi thu hồi.
- Chat phân tách Chính và Tin nhắn chờ. Gửi lại cùng message ID và operation ID trả cùng receipt. Quyền chat không cấp quyền chuyến. Thẻ đính kèm và thông báo đã thu hồi chỉ còn nội dung trung tính.
- Story mặc định tắt. Khi bật trong test, trả lời đi vào hội thoại riêng đúng tác giả. Truy cập Story quá 24 giờ bị server chặn.
- Xóa tài khoản có mã theo dõi sau OTP. Ca emulator đi qua cả ba trạng thái và xem được trạng thái đã hoàn tất sau khi xóa tài khoản thử nghiệm.

## Goal 6 — Kiểm tra phát hành cục bộ

- Cài lại được từ lockfile. TypeScript, ESLint, Vitest, kiểm tra OTP kế thừa, rules emulator và Redocly kiểm tra OpenAPI 3.1 đều đạt.
- Hosting Emulator phục vụ bundle Web và rewrite đường dẫn Planner trực tiếp về SPA. Bản triển khai production cần chủ dự án duyệt.
- Ảnh bằng chứng [Planner 409 ở 320 px](beta2-qa/planner-conflict-320.png). WebKit mô phỏng iPhone đã kiểm tra CSS fallback và safe area. Kiểm thử thiết bị thật và đợt pilot dùng Resend/Supabase thật vẫn là các bước nghiệm thu phát hành.
- Edge giữ nội dung và địa điểm đang chọn trong Composer qua bảy chiều rộng, giữ bộ lọc khi Back từ Địa điểm và giữ lựa chọn Đã lưu khi đổi giữa desktop và mobile. Bản đối chiếu 409 ở 320 px vẫn thao tác được khi phóng chữ 200%.
- Bốn điều kiện Tầng 2 trong bản này gồm điểm đến kèm tóm tắt, lịch theo ngày, ít nhất ba địa điểm catalog và ghi chú kinh nghiệm công khai.
- Ngưỡng 70% cho quota đạt thử nghiệm biên với dữ liệu mô phỏng. Firebase Hosting và API Vercel hiện tại có DNS hoạt động. [Hướng dẫn vận hành](beta2-operations.md).
