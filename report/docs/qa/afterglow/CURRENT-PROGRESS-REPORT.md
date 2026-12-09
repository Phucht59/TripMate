# Báo cáo tiến độ hiện tại · TripMate V5 Afterglow

Ngày chốt: 2026-12-06  
Trạng thái: **Đang làm kiểm thử; chưa chấp nhận hoàn tất.**  
Vai trò trong lượt này: tester. Không chỉnh mã UI/backend, không chạy build mới và không deploy. Chỉ ghi nhận kết quả và cập nhật tài liệu QA.

## Tiến độ theo bằng chứng

- Frame ledger có 371 dòng: **125 PARTIAL**, **4 NOT TESTED**, và **242 REFERENCE ONLY** cho mobile. Bốn dòng chưa kiểm tra là nhận dạng địa điểm qua ảnh, đã được chủ dự án hoãn lại. Cả tám ảnh full-page desktop đều đã được chụp ở 1440 px nhưng còn khác biệt thị giác và tiếp tục ở trạng thái PARTIAL.
- Requirement traceability ghi G01–G15 là PARTIAL và G16 Final acceptance là IN PROGRESS. Đây không phải thang phần trăm; trạng thái PARTIAL bao gồm nhiều mức hoàn thiện khác nhau nên chưa thể quy đổi thành một % tổng thể đáng tin cậy.
- Known issues đang liệt kê 14 nhóm P1 và 4 nhóm P2. Chưa đạt điều kiện chấp nhận cuối trong master goal.
- `flutter test --no-pub` gần nhất: **208 tests passed**; `flutter analyze --no-pub`: **không có issue**. Lượt báo cáo này không chạy lại các lệnh đó.
- Auth/Firestore registration-flow Emulator mới nhất PASS với 10 kiểm tra, receipt `.local/afterglow-registration-flow/20261206-210019-700/receipt.json`. Bao gồm xác minh email, đăng ký nguyên tử, khôi phục mật khẩu, quyền riêng tư cài đặt tài khoản và quyền đánh giá.
- Functions/Rules/Storage Emulator PASS trên project demo local, receipt `.local/afterglow-functions-emulator/20261206-134342-501/receipt.json`. Handler dọn dữ liệu theo lịch được gọi trực tiếp; Emulator không chạy Cloud Scheduler trigger.
- Bản production Web đã được build cục bộ trước lượt kiểm thử này tại `app/build/production`. Không có deploy, không có yêu cầu Auth/email thật, và không có kết nối đến `tripmate-518b6`.

## Kết quả kiểm tra thủ công

Chrome mở được preview local `127.0.0.1:7415`. Luồng đã xem: Sandbox sign-in → fixture owner → Today trạng thái chưa có chuyến → form tạo chuyến và lỗi trường bắt buộc → Explore → Singapore → National Gallery Singapore → mục đánh giá và xác thực form. Không lưu chuyến hoặc review. Preview hiện đang dùng tài khoản giả lập; người dùng thật không thể đăng ký từ màn đang chạy. Các vấn đề nghiệp vụ và tác động được ghi trong [User journey report](USER-JOURNEY-REPORT.md).

Edge đã kiểm tra thêm ảnh đính kèm và animation tại cửa sổ khoảng 817 px (zoom 100% và 110%) cùng cửa sổ tối đa hóa khoảng 1536 px. Không tái hiện cắt dòng license; ghi nhận lề phải sát mép ở composer hẹp, tương phản logomark thấp, sidebar gợi ý biến mất ở Community hẹp và lưới place card tạo khoảng trống theo card ảnh cao. Chuyển Explore, ảnh nền tải sau và mở/đóng composer không có giật hoặc nhảy rõ trong quan sát thủ công; chưa đo thời gian hay frame rate. Chi tiết: [Responsive and animation QA](RESPONSIVE-ANIMATION-QA.md).

## Chưa đạt để chốt

- Không có preview production/staging cho đăng ký bằng tài khoản thật; email xác minh/khôi phục, Hosting, origin, Rules/indexes, catalog, Functions và IAM trên Firebase thật chưa xác minh.
- Nhiều màn còn khác thiết kế mục tiêu; giao diện tiếng Anh còn xuất hiện trong hành trình tiếng Việt. Responsive, accessibility, Safari/macOS và screen reader còn thiếu kiểm thử.
- Catalog hiện giới hạn Singapore; địa chỉ/access của ví dụ hiện chưa xác minh; Practical details không có dữ liệu.
- Tùy chọn nhắc chuyến đi chưa gửi thông báo. Offline package không có dữ liệu place/destination cho Singapore release.
- Hiệu năng production, mạng chậm, LCP/INP/CLS, bộ nhớ, chi phí đọc/ghi và tải đồng thời chưa đo.
- Workspace có nhiều thay đổi chưa commit từ các lượt làm trước; không reset hoặc ghi đè các thay đổi này khi bàn giao.

## Đánh giá

Mức hiện tại là **đã có nền tảng chức năng và kiểm thử Emulator đáng kể, nhưng chưa sẵn sàng cho người dùng thật**. Ước lượng cũ 6–12 engineer-weeks cho toàn bộ acceptance scope vẫn chỉ là khoảng lập kế hoạch, không phải ETA đã đo. Ưu tiên để chuyển sang thử nghiệm người dùng: đưa luồng đăng ký thật lên staging, chốt dữ liệu địa điểm đáng tin cậy và phạm vi catalog, làm rõ thông báo/offline, rồi hoàn tất các lỗi P1 cùng coverage UI/performance/accessibility.

## Báo cáo chi tiết

[UI](VISUAL-QA.md) · [Hiệu năng](PERFORMANCE-REPORT.md) · [Backend](PRODUCTION-BACKEND-EMULATOR.md) · [Nghiệp vụ người dùng](USER-JOURNEY-REPORT.md) · [Functional QA](FUNCTIONAL-QA.md) · [Acceptance gaps](KNOWN-ISSUES.md) · [Traceability](REQUIREMENTS-TRACEABILITY.md)
