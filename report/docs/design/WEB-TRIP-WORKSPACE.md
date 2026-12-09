# Web Trip Workspace

## Yêu cầu và thứ tự triển khai

Ảnh tham chiếu mô tả màn Trip của người lập chuyến. Người dùng nhận diện đúng Trip, chọn ngày, xem giờ và hoạt động, sửa rồi phân biệt rõ nháp với phần đã lưu. Bố cục đích dùng side nav, tìm kiếm thật, bìa theo điểm đến, day rail, timeline có cột giờ, lịch, Saved Places và bài Community đã phát hành. Màn nhỏ chuyển sang thanh ngày cuộn và navigation đáy. [B16 UC-05–12, WF-01–03](../decisions/B16-local-trip-workflow.md) · [Traceability Web V1](../qa/WEB-V1-TRACEABILITY-MATRIX.md)

1. Nối bố cục B16 với bản web đăng nhập fixture. Dùng repository hiện hành cho tìm kiếm, Saved, grant và Community. Chỉ hiển thị cột bài viết khi đủ chiều rộng và membership sẵn sàng.
2. Hiển thị timeline, điều hướng ngày, giờ, activity state và tiến độ xác nhận. So sánh UI và trạng thái ở desktop, tablet và mobile. Kiểm tra lại draft, Save, Cancel, move, reorder, Today, mất mạng và B15 migration qua các verifier hiện có.
3. Đối chiếu các nghiệp vụ còn mở trong B16 và Web V1. Tập trung ngày/giờ cố định, cảnh báo draft khi rời màn, quyền đọc, ghi chú cá nhân theo contract và kết quả khi phiên hoặc nguồn hết điều kiện. Tiếp tục các phần sản phẩm trong ma trận Web V1 và hoàn thiện kiểm thử trực quan theo mỗi màn.
4. Đo release thực tế. Đối chiếu kích thước asset, dữ liệu tải đầu màn, truy vấn và egress với baseline. Xác nhận long title, danh sách nhiều ngày, keyboard focus và layout khi trình duyệt tăng cỡ chữ.

## Điều kiện nghiệm thu theo màn

| Vùng | Điều kiện |
| --- | --- |
| Bìa Trip | Tên, điểm đến, thời gian theo dữ liệu thật. Tiến độ tính từ các activity đã xác nhận, gồm cả ngày và unscheduled. Skipped không tính là hoàn thành. |
| Lịch trình | Ngày không được suy ra khi Trip chưa có ngày. Giờ thiếu hiển thị riêng. Thứ tự đọc và thao tác edit, move, reorder, delete dùng editor đã có. |
| Draft | Apply giữ riêng thay đổi. Save có receipt. Cancel không làm thay đổi plan đã xác nhận. Today đọc confirmed plan. |
| Cột ngữ cảnh | Lịch chọn ngày đang xem. Saved mở đúng thư viện và thêm place đã chọn vào draft. Stories chỉ hiển thị nội dung có quyền đọc, dùng tối đa ba kết quả đầu cùng query Community. |
| Quyền và hạ tầng | VIEW tiếp tục đọc projection B10. Firebase fixture chỉ dùng Emulator loopback. Cùng origin HTTPS và dữ liệu B15 vẫn theo hợp đồng B16. |

## Tài sản

`app/assets/trips/singapore-cover.jpg` là ảnh bìa điểm đến và được đóng gói cùng app. Ảnh không nằm trong dataset STB, do đó không mở rộng quyền ảnh Place, prepared snapshot hay Viewer projection. Nguồn do Mustang Joe chụp ngày 01/11/2024, Wikimedia Commons đã xác minh Flickr CC0. TripMate thu nhỏ và nén lại ảnh. [Ảnh gốc và thông tin cấp phép](https://commons.wikimedia.org/wiki/File:Gardens_by_the_Bay,_Singapore_(54150067279).jpg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Bằng chứng ngày 03/12/2026

- Chromium dùng release `5aa61b8` và catalog Singapore. 16 nhóm kiểm tra đạt, gồm sửa flexible time thành 09:30, đổi Day 1/Day 2, giữ nháp khi Back trong cùng phiên, xác nhận 1/2 hoạt động đã hoàn thành và mở guide từ cột Travel Stories. Trip và Today đều được chụp và kiểm tra overflow ở tám kích thước. Ảnh bìa 159.742 byte, startup mẫu 1,24 giây, 0 lỗi trang chưa được xử lý và 0 yêu cầu HTTP(S) tới origin ngoài. [Receipt](../evidence/web-trip-workspace-20261203T042203504Z/receipt.json) · [Desktop](../evidence/web-trip-workspace-20261203T042203504Z/trip-workspace-1440.png) · [Mobile](../evidence/web-trip-workspace-20261203T042203504Z/trip-workspace-360.png)
- Flutter chạy đủ 65 bài. Chromium HTTPS giữ các kiểm tra lập lịch, lưu offline, mở lại, đổi thứ tự và chuyển ngày. Với fixture B15, bản mới đọc schema 1 và lưu sang schema 2 khi tải trực tiếp qua cùng origin. Lần cập nhật tự động vẫn phục vụ app shell cũ, nên gate cập nhật tự động là FAIL trong lượt này. Safari và Home Screen vẫn chưa được kiểm tra lại. [Flutter](../evidence/b14-20261203T042119079Z/flutter.log) · [Kết quả HTTPS](../evidence/b14-20261203T042119079Z/browser-failure.json)
- Bản review tại [localhost:7357](http://127.0.0.1:7357) dùng release đã kiểm thử. Auth và Firestore lấy lại snapshot của phiên preview trước. Kiểm tra đọc đã đăng nhập bằng fixture và tìm thấy National Gallery Singapore trong catalog phục hồi.

## Notes và vòng đời Activity

Mở **Notes** trên Trip để đọc hoặc sửa ghi chú chuyến và từng hoạt động. Menu **Private note** của hoạt động mở đúng ghi chú theo ID. Mỗi ghi chú dùng cùng giới hạn văn bản của edit intent B06. **Apply to draft** chỉ làm thay đổi nháp. Khi **Save changes** thành công, ghi chú, revision Trip và receipt đi cùng một transaction. **Cancel draft** bỏ thay đổi ghi chú như các chỉnh sửa khác của lịch trình.

- Bản fixture lưu riêng tại `tripPrivate/{tripId}`. Owner đọc qua server khi mở Notes. Viewer, Community, bản sao itinerary và prepared snapshot dùng projection riêng. [Hợp đồng OwnerPrivateNote và tripPrivate](../baseline/TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md)
- B16 HTTPS local lưu ghi chú riêng trong bản ghi Trip của IndexedDB cùng origin. Trip cũ thiếu trường notes được mở với ghi chú rỗng. Khi chuyển hoặc đổi thứ tự hoạt động, ID ghi chú vẫn giữ. Xóa hoạt động hoặc xóa ngày kèm hoạt động dọn ghi chú của mục bị xóa. B12 dọn dữ liệu `tripPrivate` khi xóa Trip sandbox.

65 bài Flutter, 64 bài Emulator và 17 nhóm Chromium cho phiên tài khoản đã đạt. Chromium HTTPS đạt 15 nhóm, gồm Cancel, lưu và mở lại ghi chú khi dừng server, xóa riêng từng ghi chú và cập nhật B15 tự động qua cùng origin. Bài cập nhật đợi các tab của bản cũ đóng và chờ trình duyệt kích hoạt service worker mới trước khi mở lại. Xác nhận lần lưu tiếp theo vẫn giữ dữ liệu và receipt của B15. [Foundation](../evidence/foundation-20261203T043013145Z/receipt.json) · [Tài khoản](../evidence/web-notes-browser-20261203T043406028Z/receipt.json) · [HTTPS](../evidence/web-notes-https-20261203T043501996Z/browser-receipt.json) · [Ảnh offline](../evidence/web-notes-https-20261203T043501996Z/private-notes-offline-390.png)

## Responsive Web V1

`scripts/verify-b17.ps1 -WebV1 -Singapore -Visual` chạy trên Emulator disposable. Ma trận Chromium kiểm tra 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 430×932, 390×844 và 360×800. Mỗi ảnh được lưu theo tên màn hình và chiều rộng. Các panel được mở lại ở từng kích thước để sử dụng đúng bố cục ngăn bên trên desktop hoặc màn đầy trên mobile.

| Nhóm màn hình | Phần đã kiểm tra | Ảnh mẫu |
| --- | --- | --- |
| Onboarding, Today, Trips, Trip detail và Planner | Điều hướng đáy, sidebar, ngày đang chọn, tiến độ, bìa Trip và hành động của một Activity dài | [Onboarding](../evidence/web-v1-visual-20261203T051542141Z/onboarding-360.png) · [Today](../evidence/web-v1-visual-20261203T051542141Z/today-390.png) · [Trips](../evidence/web-v1-visual-20261203T051542141Z/trips-360.png) · [Trip và lịch trình](../evidence/web-v1-visual-20261203T051542141Z/activity-timeline-long-1440.png) |
| Explore, Place, Saved | Tìm kiếm thật, tên địa điểm xuống dòng và nguồn dữ liệu đọc được khi chiều ngang hẹp | [Explore](../evidence/web-v1-visual-20261203T051542141Z/explore-360.png) · [Place](../evidence/web-v1-visual-20261203T051542141Z/place-360.png) · [Saved](../evidence/web-v1-visual-20261203T051542141Z/saved-1440.png) |
| Community và ba màn Living Guide | Chuyển layout, mở đúng phiên bản guide, mở trình chỉnh sửa và nhìn thấy nút review | [Community](../evidence/web-v1-visual-20261203T051542141Z/community-360.png) · [Thư viện](../evidence/web-v1-visual-20261203T051542141Z/guide-library-768.png) · [Chi tiết](../evidence/web-v1-visual-20261203T051542141Z/guide-detail-1440.png) · [Trình sửa](../evidence/web-v1-visual-20261203T051542141Z/guide-editor-360.png) |
| Sharing, Account, Privacy & Data | Nút xác nhận nằm trong panel, thông tin tài khoản và trạng thái quyền đọc được sau khi đổi layout | [Sharing](../evidence/web-v1-visual-20261203T051542141Z/sharing-360.png) · [Account](../evidence/web-v1-visual-20261203T051542141Z/account-360.png) · [Privacy](../evidence/web-v1-visual-20261203T051542141Z/privacy-360.png) |
| Activity editor | Tiêu đề tiếng Việt 117 ký tự vẫn giữ focus và giá trị khi hạ chiều cao xuống 520 px. Apply nằm trong vùng nhìn thấy. Cancel giữ lịch trình chưa đổi. Cuộn timeline nhỏ rồi mở menu sửa của hoạt động đã lưu | [Cửa sổ 360×520](../evidence/web-v1-visual-20261203T051542141Z/activity-editor-short-viewport.png) · [Menu sau khi cuộn](../evidence/web-v1-visual-20261203T051542141Z/activity-timeline-actions-360.png) |

Đối chiếu 128 ảnh ở 16 trạng thái. Tỷ lệ tương phản tính từ màu giao diện là 13,91:1 cho chữ chính trên nền giấy, 6,09:1 cho chữ phụ và 5,98:1 cho chữ trắng trên nút chính. Các phép đo này dùng màu phẳng, còn chữ trên ảnh bìa được kiểm tra qua ảnh mẫu. Lượt kiểm thử rút ngắn cửa sổ mô phỏng diện tích ứng dụng khi bàn phím xuất hiện. [Receipt Chromium](../evidence/web-v1-visual-20261203T051542141Z/receipt.json) · [Widget test bàn phím](../../../src/app/test/b15_editor_layout_test.dart)

## Chỉnh thông tin và nhân bản Trip

Trong **Trip actions → Edit trip details**, chủ Trip đang mở có thể đổi tên và mô tả. Tên dài tối đa 120 đơn vị UTF-16 và mô tả tối đa 240. Để trống mô tả sẽ xóa nội dung đang có. **Apply to draft** hiển thị thay đổi trong nháp. **Save changes** ghi thông tin chuyến và chỉnh sửa lịch trình cùng một revision. Bản ghi cũ thiếu mô tả được đọc như mô tả rỗng. Form ngày và múi giờ tiếp tục xử lý các mốc cố định theo B06.

**Trip actions → Duplicate trip** dùng bản đã lưu của chủ Trip. Bản mới là Trip riêng ở revision 1, có ID ngày và hoạt động mới. Tên bản sao do người dùng chọn. Mô tả, ngày, múi giờ, thứ tự và thời gian của hoạt động được giữ. Tiến độ bắt đầu lại. Ghi chú riêng, quyền VIEW và các bản tải offline có bảo vệ thuộc Trip gốc. Với Trip có nguồn catalog, quyền sao chép được kiểm tra lại theo địa điểm và đúng phiên bản guide hoặc template. Nếu nguồn hết quyền, thao tác báo lỗi và giữ nguyên Trip gốc.

Lệnh giữ ID bản sao, revision nguồn và biên nhận qua lần thử lại. Emulator hiện trạng thái lệnh ở **Privacy & Data** và IndexedDB ghi cả Trip mới lẫn biên nhận trong một transaction. Khi bản sao bị xóa trong sandbox, cleanup dọn biên nhận và lệnh liên quan. Hai luồng áp dụng cho Emulator và workspace HTTPS local.

Kiểm thử Firestore bao gồm chỉnh sửa cạnh tranh, giới hạn trường, quyền chủ sở hữu, nguồn không còn đủ điều kiện và dọn dữ liệu bản sao. Trên Chromium HTTPS, một lần mất xác nhận sau khi ghi đã được phục hồi bằng cùng lệnh, giữ đúng một bản sao và một biên nhận. Lượt đó cũng đối chiếu đọc lại, lưu offline và nâng cấp từ B15 cùng origin. [Emulator](../evidence/web-v1-trip-metadata-rules-20261203T054344239Z/emulator.log) · [HTTPS](../evidence/web-v1-trip-metadata-https-20261203T054053091Z/browser-receipt.json) · [Ảnh bản sao offline](../evidence/web-v1-trip-metadata-https-20261203T054053091Z/offline-trip-copy.png)

Chromium Sandbox xác nhận bản sao lưu chỉnh sửa độc lập qua lần đăng nhập lại, loại ghi chú riêng, không mở được từ tài khoản khác và xuất hiện trong nhật ký Privacy & Data. [Form chỉnh thông tin](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/trip-details-form-390.png) · [Hộp thoại nhân bản](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/trip-duplicate-dialog-390.png) · [Bản sao đã lưu](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/trip-duplicate-saved-390.png)
