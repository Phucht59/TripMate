# TripMate · Phân tích bố cục và ảnh

## Vấn đề từ ảnh Planner được gửi

Mốc đo dùng ảnh 1440 × 900, với tọa độ tính từ góc trên trái. Các số có dấu ≈ là số đọc từ ảnh.

| Vùng trong ảnh | Vấn đề sử dụng |
| --- | --- |
| **My trips** ở x≈798, y≈110 | Nút quay lại nằm gần giữa trang, trong khi tên chuyến và nội dung đặt ở mép trái. Người đang xem lịch đi phải đổi hướng nhìn chỉ để thoát. |
| Bìa từ x≈260, y≈135, rộng ≈1142 px, cao ≈95 px | Mảng tím dùng toàn bộ chiều ngang dù cụm ảnh, tên và ngày chỉ chiếm phần đầu. Hành động quan trọng nhất của Planner xuất hiện dưới hai hàng điều khiển khác. |
| Hoạt động x≈498 và ảnh x≈1271 | Tên, giờ, ảnh và công cụ của cùng một hoạt động trải qua khoảng 800 px. Khoảng trắng làm ảnh thu nhỏ và nút sửa giống những phần độc lập. |
| **Ideas for this day** bắt đầu gần y≈520 | Ảnh gợi ý 371 × 103 px thu hút hơn dòng lịch trình. Địa điểm này đã nằm trong kế hoạch, nên phần gợi ý còn dễ dẫn tới thao tác trùng. |
| Thông báo ở x≈15, y≈841, rộng ≈1410 px | Một hành động lưu đơn giản tạo thanh đen gần hết màn hình. Trên mobile, thanh này có thể che nội dung gần thanh điều hướng. |

## Planner sau khi chỉnh

Planner dùng dải ngày ngang, để con trỏ đi từ ngày sang lịch rồi đến **Add activity** trong cùng vùng. Tên chuyến và ngày nằm trên nền trắng. Dùng ảnh bìa 70 × 62 px khi có ảnh đúng điểm đến. Giờ, ảnh 48 × 44 px, tên và công cụ nằm trong một hàng chung. Nút kéo xuất hiện khi có ít nhất hai hoạt động và chiều ngang đủ. Menu từng hoạt động vẫn cho đổi thứ tự bằng bàn phím.

Ở desktop, lịch có cột chính và Saved rộng 300 px với khoảng cách 22 px. Danh sách Saved chỉ đưa ra các điểm có thể thêm vào ngày đang chọn. Đóng cột phụ bằng nút ở ngay tiêu đề. Calendar mở trong cùng cột khi cần. Ở chiều rộng hẹp, Calendar và Saved xuống dưới lịch, giữ **Add activity** trong tiêu đề lịch. Thông báo lưu dùng bề rộng tối đa 420 px trên desktop.

| Vùng đo trên bản mới 1440 × 900 | Vị trí và kết quả |
| --- | --- |
| Tiêu đề chuyến | Ảnh ở x=260, y=135 với kích thước 70 × 62 px, tên bắt đầu gần x=343. **My trips** cùng trục trái. |
| Dải ngày | Hàng ngang bắt đầu x=260, y≈231. Ngày đang chọn đọc được bằng chữ, dấu check và màu nền. |
| Lịch chính | Khung từ x=260 đến x=1080, rộng 820 px, bắt đầu y≈283. **Add activity** ở gần x=941, y=317 trong tiêu đề khung. |
| Dòng hoạt động | Giờ gần x=279. Ảnh ở x≈355, rộng 48 px. Tên bắt đầu x≈414, cách mép phải ảnh 11 px. Menu dịch từ khoảng x=1352 về x=1039. |
| Saved | Bắt đầu x=1102 và cùng mép trên với lịch. Gói thông tin trong 300 px, dùng nút đóng cùng tiêu đề. |

[Planner desktop](../evidence/tripmate-web/layout/1440/10-planner.png) · [Planner mobile](../evidence/tripmate-web/layout/390/10-planner.png) · [Thêm hoạt động](../evidence/tripmate-web/layout/1440/11-add.png)

## Cách đọc số đo

- Tọa độ trong bằng chứng browser là CSS px. Ảnh ghi màn hình ở DPR 1 để đối chiếu trực tiếp với kích thước viewport. Vùng bấm có thể lớn hơn phần màu nhìn thấy.
- Sidebar desktop đầy đủ rộng 222 px, thanh trên cao 62 px. Bề rộng tối đa của khung nội dung phổ thông là 1220 px. Thụt lề ngang 38 px ở vùng nội dung rộng, 25 px ở vùng vừa và 16 px ở mobile. Ở 390 px, phần nội dung rộng 358 px.
- Lưới ảnh để khe 15 px, chia ba cột từ vùng rộng 720 px, hai cột từ 460 px, rồi một cột. Ảnh trong thẻ địa điểm phổ thông cao 156 px. Drawer Activity rộng đến 438 px và lấp đầy bề rộng ở mobile.
- Bảng chữ dùng tiêu đề trang 35 px, tiêu đề mục 24 px, thân bài 14 px, metadata 11–13 px. Chữ thường và nút tím trên trắng có tỷ lệ tương phản tính từ token lần lượt là 15,34:1 và 8,51:1. Chữ trắng trên mảng hero tối là 14,25:1.
- Ảnh tải kích thước 330 hoặc 960 px từ Wikimedia Commons. Ảnh thu nhỏ chỉ dùng cho vùng ảnh vật lý tối đa 400 px. Cắt theo khung để giữ bố cục ổn định. Marina Bay, National Gallery và Sultan Mosque ưu tiên mép trên nhằm giữ các chi tiết mái và đường chân trời. Những địa điểm chưa có ảnh dùng bố cục chữ. Trip ở nơi chưa có ảnh phù hợp dùng tiêu đề dạng văn bản.

## Rà soát theo từng màn hình

Mỗi dòng có ảnh desktop 1440 × 900 và mobile 390 × 844. Số đo trong cột giữa thuộc ảnh desktop, trừ khi có ghi mobile. Trên mobile, mép trên của thanh điều hướng nằm ở y=782. Nội dung dài tiếp tục cuộn ở phía trên thanh này.

| Màn hình | Bố cục, ảnh và thao tác | Bằng chứng |
| --- | --- | --- |
| Today | Khi có chuyến, đặt tóm tắt và các điểm dừng trong ngày trước hero. Ở ảnh quay lại, hero bắt đầu y≈434. Ảnh Marina Bay nằm cạnh chữ, rộng ≈685 px và cao 286 px. Mobile xem lịch trước khi đến ảnh. | [Desktop](../evidence/tripmate-web/layout/1440/01-today.png) · [Mobile](../evidence/tripmate-web/layout/390/01-today.png) |
| Explore | Một thanh tìm kiếm ở shell. Ảnh Supertree Grove ở x=260, y≈229, rộng ≈634 px. Lưới địa điểm bắt đầu gần y≈668, ảnh mỗi ô ≈371 × 156 px. Ảnh hero đứng trước lời dẫn khi xếp dọc. | [Desktop](../evidence/tripmate-web/layout/1440/02-explore.png) · [Mobile](../evidence/tripmate-web/layout/390/02-explore.png) |
| Search | Query và bộ lọc trên danh sách. Thumbnail cao 80 px, rộng 125 px desktop và 67 px ở 390 px. Khi chưa có ảnh, icon địa điểm giữ đúng cột, còn tên và nguồn nội dung vẫn đọc được. | [Desktop](../evidence/tripmate-web/layout/1440/03-search.png) · [Mobile](../evidence/tripmate-web/layout/390/03-search.png) |
| Destination | Bố cục ảnh lớn 753 × 323 px và hai ảnh 376 × 155 px, khe 13 px. CTA tạo chuyến xuất hiện trước bộ ảnh. Trên mobile các ảnh xếp dọc, theo thứ tự skyline, phố và vườn. | [Desktop](../evidence/tripmate-web/layout/1440/04-destination.png) · [Mobile](../evidence/tripmate-web/layout/390/04-destination.png) |
| Place có ảnh | Gallery ở x=260, y≈210, ≈671 × 338 px. Địa chỉ và nguồn ở cạnh ảnh. Lấy mép trên để giữ mái vòm National Gallery. Save và Add to trip đứng trước gallery trên cả hai kích thước. | [Desktop](../evidence/tripmate-web/layout/1440/05-place.png) · [Mobile](../evidence/tripmate-web/layout/390/05-place.png) |
| Place chỉ có dữ liệu | Armenian Church bắt đầu với địa chỉ và nguồn STB, rồi đến hành trình gợi ý. Ảnh của guide thuộc guide đó. Bố cục không dành một khung trống cho ảnh địa điểm. | [Desktop](../evidence/tripmate-web/layout/1440/06-place-text.png) · [Mobile](../evidence/tripmate-web/layout/390/06-place-text.png) |
| Guide | Tiêu đề và nút Use this itinerary cùng nửa trái của hero. Ảnh rộng ≈685 px bên phải, lịch các ngày ngay sau. Back link cùng mép trái với nội dung. | [Desktop](../evidence/tripmate-web/layout/1440/07-route.png) · [Mobile](../evidence/tripmate-web/layout/390/07-route.png) |
| My trips | Tạo chuyến ở đầu trang, các tab trạng thái ở dưới. Ảnh của chuyến đang đi khoảng 634 × 220 px cạnh nút mở lịch trình. Trên mobile ảnh và hành động cùng một cụm dọc. | [Desktop](../evidence/tripmate-web/layout/1440/08-trips.png) · [Mobile](../evidence/tripmate-web/layout/390/08-trips.png) |
| Create trip | Desktop chia lựa chọn khởi đầu và form. Mobile thu lựa chọn thành dropdown. Trip name bắt đầu ở y=355 và nút Review trip ở khoảng y=727, cả hai nằm trên thanh điều hướng. Ảnh 105 px dùng để minh họa guide khi đã chọn guide. | [Desktop](../evidence/tripmate-web/layout/1440/09-create.png) · [Mobile](../evidence/tripmate-web/layout/390/09-create.png) |
| Planner | Nhóm ngày ngang và cột lịch 820 px cạnh vùng phụ 300 px. Ảnh 48 × 44 px tiếp giáp tên hoạt động. Footer màn hình không còn chiếm toàn bộ ngang khi lưu. | [Desktop](../evidence/tripmate-web/layout/1440/10-planner.png) · [Mobile](../evidence/tripmate-web/layout/390/10-planner.png) |
| Add activity | Drawer bắt đầu x≈1002, rộng 438 px. Ảnh nhỏ hỗ trợ chọn đúng địa điểm. Khu Schedule cuộn với form và nút Add to itinerary ở footer. Mobile dùng hết 390 px. | [Desktop](../evidence/tripmate-web/layout/1440/11-add.png) · [Mobile](../evidence/tripmate-web/layout/390/11-add.png) |
| Edit activity | Cùng chiều rộng drawer. Ảnh và địa chỉ chỉ làm ngữ cảnh. Ngày, giờ, thời lượng, trạng thái và ghi chú nằm theo trục đọc dọc. Remove ở cùng footer với Cancel và Apply. | [Desktop](../evidence/tripmate-web/layout/1440/12-edit.png) · [Mobile](../evidence/tripmate-web/layout/390/12-edit.png) |
| Trip settings | Khung tối đa 1060 px, notes ở một cột, ngày và tùy chọn ở cột còn lại. Mobile đưa phần notes lên trên. Dùng nền sáng và ưu tiên trường nhập hơn ảnh trang trí. | [Desktop](../evidence/tripmate-web/layout/1440/13-trip-settings.png) · [Mobile](../evidence/tripmate-web/layout/390/13-trip-settings.png) |
| Saved | Bộ lọc và tìm kiếm trên lưới. Thẻ đầu ở x=260, y≈289, ảnh ≈371 × 156 px. Nút thêm vào chuyến nằm ngay dưới thẻ tương ứng. | [Desktop](../evidence/tripmate-web/layout/1440/14-saved.png) · [Mobile](../evidence/tripmate-web/layout/390/14-saved.png) |
| Journal | Ảnh bìa 1004 × 208 px từ x=329, y≈151. New entry đặt trong header. Mục chữ dùng hàng danh sách có trích đoạn; ảnh chỉ xuất hiện cạnh mục đã gắn ảnh. | [Desktop](../evidence/tripmate-web/layout/1440/15-journal.png) · [Mobile](../evidence/tripmate-web/layout/390/15-journal.png) |
| New entry | Cột trái dành cho ảnh tùy chọn, trường tiêu đề và nội dung ở cột phải. Mobile đọc dọc và vẫn tạo được mục chỉ gồm chữ. Khối mời chọn ảnh là điều khiển có chức năng. | [Desktop](../evidence/tripmate-web/layout/1440/16-compose.png) · [Mobile](../evidence/tripmate-web/layout/390/16-compose.png) |
| Journal entry | Mục chỉ có chữ để nội dung tiếp ngay sau tác giả trong một luồng đọc. Trường hợp này không có carousel rỗng. Nội dung gắn địa điểm sẽ mở thông tin địa điểm ở cùng workspace. | [Desktop](../evidence/tripmate-web/layout/1440/17-entry.png) · [Mobile](../evidence/tripmate-web/layout/390/17-entry.png) |
| Edit profile | Ảnh xem trước ở x≈494, y≈210, rộng 674 px, cao 115 px. Trường chọn ảnh và nhập liệu nối tiếp bên dưới. Với nội dung dài, cuộn để đến nút lưu. | [Desktop](../evidence/tripmate-web/layout/1440/18-edit-profile.png) · [Mobile](../evidence/tripmate-web/layout/390/18-edit-profile.png) |
| Preferences | Khung tối đa 780 px. Chia Account, Preferences và Privacy bằng tiêu đề và khoảng trống. Trường cài đặt dùng cùng chiều rộng. Nguồn ảnh nằm trong mục dữ liệu. | [Desktop](../evidence/tripmate-web/layout/1440/19-preferences.png) · [Mobile](../evidence/tripmate-web/layout/390/19-preferences.png) |
| Trip copies | Danh sách chữ ngắn với ngày chuyến. Nút copy 44 × 44 px ở cuối mỗi hàng, khoảng x=1174 trên desktop trong ảnh này. Nội dung sao chép gồm tên, ngày và điểm dừng. | [Desktop](../evidence/tripmate-web/layout/1440/20-copies.png) · [Mobile](../evidence/tripmate-web/layout/390/20-copies.png) |

## Kết quả kiểm thử

- Chuỗi kiểm thử Chrome release đạt 7/7 nhóm. Đã kiểm tra tạo chuyến, chỉnh lịch, copy itinerary và giữ trips, Saved, Journal qua tải lại. Browser ghi nhận 15 URL ảnh Wikimedia trả về HTTP 200, không ghi nhận lỗi trang. [Bản ghi Chrome](../evidence/tripmate-web/receipt.json)
- Đo 40 ảnh ở hai kích thước. Lượt bổ sung ở 390 CSS px, DPR 2 xác minh thẻ ảnh dùng tệp 960 px khi cần. [Số đo điều khiển](../evidence/tripmate-web/layout/geometry.json) · [Ảnh DPR 2](../evidence/tripmate-web/layout/today-390-dpr2.png)
- Flutter đạt 75/75 bài. Chromium chạy ở viewport mô phỏng cho kiểm tra mobile. [Flutter test](../evidence/tripmate-web/flutter-test.log) · [Flutter analyze](../evidence/tripmate-web/flutter-analyze.log)
