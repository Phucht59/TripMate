# Kiểm đường dẫn M0 trên bản web demo

23/12/2026 · URL-01 đến URL-32 trong [TRACE](../../../TRACE.csv). Bộ kiểm chạy trên Edge, máy Windows, web build và máy chủ cục bộ cùng Auth và Firestore Emulator. Chỉ có dữ liệu thử. Dùng cổng của [bản xem thử](../README.md). Từ src với PowerShell 7, không chạy đồng thời ca khác dùng cùng cổng.

```powershell
$env:TRIPMATE_QA_ROUTES='1'
try { ./scripts/preview-m5.ps1 -Smoke }
finally { Remove-Item Env:TRIPMATE_QA_ROUTES }
```

[Bộ chạy](../../../../../src/scripts/preview-m5.mjs) mở phiên chủ và bạn đồng hành, kiểm quyền qua tải lại, sau đó [bộ kiểm đường dẫn](../../../../../src/scripts/check-m5-routes.mjs) dùng phiên chủ và một cửa sổ khách độc lập rộng 390 px. Dữ liệu lưu tại src/.local/m1/preview/result.json. Mỗi dòng nhận diện URL bằng mã trong TRACE. Không lưu định danh chuyến, thông tin tài khoản hay mã mời. Dùng quyền hiện có, không tạo thêm quyền.

- 32 mã, bổ sung hai biến thể có và không có mã bộ sưu tập và hội thoại. Mở lại trang gốc và onboarding với tài khoản đã đăng nhập. Thêm 17 lượt khách thử đường dẫn có bảo vệ, tổng 53.
- Đợi đúng URL đích và phần tử đặc trưng, gồm bản cẩm nang có version, khu chặn ở cài đặt, hai trang HTML, chuyển hướng lịch mặc định và trang không tìm thấy. Thử liên kết mời không hợp lệ phải có thông báo. Xem [mời hợp lệ và kiểm quyền](../members/result.json) riêng.
- Với khách, OTP chuyển về đăng nhập, reset hiện biểu mẫu. Không gửi thư qua thử nghiệm đường dẫn. Xem [kiểm tài khoản](../account/result.json), [kiểm đổi tài khoản và thu hồi](../regression/access.json), [nháp qua tải lại](../photo-order/result.json) và [lịch sử đi sâu](../../m1/deep/result.json). Kiểm đường dẫn không thay thế các bài nghiệp vụ này.
- [Lần đầu](first.json) trên web 3c0299c9 có hai lỗi ở bước Back. URL-01 đã chuyển tới /auth trước URL-02. URL-20 đã chuyển tới lịch trước URL-21. Tải đúng URL hiện tại không tạo thêm một bước lịch sử như giả định của bài kiểm. Những lượt khác truy cập trực tiếp thành công. Ghi lại lỗi ban đầu, không dùng kết quả này để chốt.
- Từ d70fade9, trước mỗi lượt đầu hoặc trùng đích dùng một trang tĩnh khác làm điểm quay về. Đòi có cả Back và Forward cho mọi lượt. Cả hai chiều phải về đúng đường dẫn và có phần tử dự kiến. Không sửa điều hướng ứng dụng để qua bài kiểm.

[Kết quả sau sửa](result.json) trên Edge 159.0.4402.78, web 3c0299c9 và bộ chạy d70fade9. Qua đủ 53/53 lượt truy cập trực tiếp rồi Back và Forward, 29 lượt đã đăng nhập, 7 lượt khách và 17 lượt chặn khách vào trang riêng. Hai phiên chủ và bạn đồng hành vẫn đúng vai sau khi tải lại. Không ghi nhận lỗi trang. Các dòng QA.URL-01 đến QA.URL-32 chỉ xác nhận kiểm tra đường dẫn. Ca nghiệp vụ đi kèm giữ kết quả riêng ở T01–T26.
