# Địa điểm thử ở Đà Lạt và Hội An · 23/12/2026

[Danh mục](catalog.csv) và [độ phủ theo nhu cầu](needs.csv). Đây là phần bổ sung trên 9 điểm cũ trong môi trường giả lập. Không nhập 61 điểm kiểm thử phân trang. Ngày rà là ngày đối chiếu nguồn trực tuyến, chưa khảo sát tại chỗ. Ghim dùng để nhận biết địa điểm, không cam kết lối vào, vị trí bán vé hay điều kiện tham quan.

## Ba điểm được bổ sung

| Điểm và mục đích | Chọn vị trí và nội dung | Ảnh và giấy phép |
|---|---|---|
| Ga Đà Lạt · đi lại | Dùng [tọa độ nhà ga](https://en.wikipedia.org/wiki/Da_Lat_station) 11,942 và 108,455. Đối chiếu [vị trí trên Commons](https://commons.wikimedia.org/wiki/Category:Da_Lat_Station). [Đường sắt Việt Nam](https://vr.com.vn/tin-tuc--su-kien/chinh-thuc-cong-nhan-ga-da-lat-tro-thanh-diem-du-lich-cua-thanh-pho-ngan-hoa.html) giới thiệu kiến trúc và tuyến đi Trại Mát. Phải hỏi lịch tàu trước khi lên kế hoạch. | [Tran Anh Khoa (zorrotran)](https://commons.wikimedia.org/wiki/File:Dalat_railway_station_%2844450860715%29.jpg) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Hai bản WebP giữ cùng giấy phép. |
| Chợ Hội An · ăn sáng | [Bản đồ](https://mapcarta.com/35926856) 15,8768 và 108,33136, cách tọa độ máy ảnh khoảng 33 m. [Cổng du lịch Đà Nẵng](https://danangfantasticity.com/food-tour-hoi-an-1-ngay-thuong-thuc-pho-hoi-nhu-nguoi-ban-dia) giới thiệu món ăn sáng và bánh ở chợ. Không gán giá của quầy riêng cho chợ. | [Gary Todd](https://commons.wikimedia.org/wiki/File:Hoi_An_Central_Market_%2815242392187%29.jpg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Ảnh tư liệu, mặt tiền có thể thay đổi. |
| Chùa Cầu · văn hóa | Chọn [tọa độ cầu](https://en.wikipedia.org/wiki/Japanese_Covered_Bridge) 15,87707 và 108,32601, cách vị trí [ảnh chụp bên trong](https://commons.wikimedia.org/wiki/File:2024_H%E1%BB%99i_An_-_Japanese_Covered_Bridge_%28Ch%C3%B9a_C%E1%BA%A7u%29_after_renovation_-_interior_-_img_04.jpg) khoảng 3 m. Đối chiếu [bản đồ](https://mapcarta.com/35926878). Bỏ tọa độ 15,86944 và 108,32417 ở [bài tiếng Việt](https://vi.wikipedia.org/wiki/Ch%C3%B9a_C%E1%BA%A7u) do chênh gần 900 m. Tên khác và hai phố nối nhau theo [di sản Hội An](https://hoianheritage.net/vi/di-san-van-hoa/Cau/Chua-Cau-134.html). | [Chainwit.](https://commons.wikimedia.org/wiki/File:2024_H%E1%BB%99i_An_-_Japanese_Covered_Bridge_%28Ch%C3%B9a_C%E1%BA%A7u%29_after_renovation_-_img_06.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Ảnh sau trùng tu. |

Dùng ảnh 1440 và 480 px theo chiều ngang, giữ tỷ lệ khi chuyển sang WebP. Giao diện cắt theo ô hiển thị. [Ghi công](../../../../../src/apps/web/public/assets/catalog/CREDITS.txt). Ba nơi giữ giờ mở và giá vé chưa xác nhận. Không gán giá vé Phố cổ cho Chùa Cầu, không dùng thời gian tàu làm giờ mở cửa và không tự xác định thời gian di chuyển.

## Kiểm tra khi thêm điểm

1. Tìm tên, tên khác đã chuẩn hóa theo thành phố và vùng. Kiểm khoảng cách trên bản đồ, các địa điểm cùng tên và phạm vi điểm lớn chứa điểm nhỏ. Sửa bản cũ giữ ID. Kiểm tên, tác giả và giấy phép ảnh tại trang tệp.
2. Xác minh vị trí độc lập với nguồn hướng dẫn đi chơi. Chỉ nhập giờ và giá khi có nguồn kèm ngày. Tách giá theo loại, loại bỏ thông tin hết hiệu lực. Giữ hướng dẫn địa phương riêng với dữ liệu tạo lịch. Thêm tỉnh thành trong danh sách dấu chân khi có căn cứ.
3. Từ src đặt `$env:TRIPMATE_PILOT_PLACES='on'` cho phiên báo cáo ngoại tuyến. Chạy `node --experimental-strip-types scripts/catalog-coverage.mjs`, rồi chạy lại thêm `--needs`. Báo cáo kiểm trùng tên hoặc tên khác trong cùng vùng và điểm đến, giới hạn tọa độ và sự hiện diện của cả hai kích thước ảnh. Đặt lại `$env:TRIPMATE_PILOT_PLACES=$null` trước khi chạy web thử.
4. Trên demo có Firestore emulator, mặc định bật các điểm thử. Đặt TRIPMATE_PILOT_PLACES=off và khởi động lại để ẩn trong tìm kiếm và gợi ý cùng thành phố. Mở phiên trình duyệt mới để tránh giữ kết quả công khai cũ tối đa 5 phút. Giữ khả năng tra cứu ID và hiển thị dấu chân, lượt lưu và lịch cũ. Không xóa dữ liệu. Ngoài demo, mặc định chỉ có 9 điểm. Không chuyển dữ liệu thử sang hệ thống thật.

## Từ Khám phá đến lịch · 2aaab9b7

[Ca pilot](result.json) chạy trên Edge mô phỏng, cùng tài khoản và truy vấn, đổi cờ thử nghiệm rồi tải lại. Các ảnh sau đây so sánh một nơi với ba nơi ở Hội An, cùng bản web. Không xem đây là thử nghiệm người dùng.

| Chiều rộng | Tắt điểm mới | Bật điểm mới |
|---|---|---|
| 1440 px | [Phố cổ](hoi-an-cho-before-1440.png) | [Phố cổ, chợ và cầu](hoi-an-cho-pair-1440.png) |
| 1280 px | [Phố cổ](hoi-an-cho-before-1280.png) | [Phố cổ, chợ và cầu](hoi-an-cho-pair-1280.png) |
| 768 px | [Phố cổ](hoi-an-cho-before-768.png) | [Phố cổ, chợ và cầu](hoi-an-cho-pair-768.png) |
| 390 px tối | [Phố cổ](hoi-an-cho-before-390.png) | [Phố cổ, chợ và cầu](hoi-an-cho-pair-390.png) |
| 350 px | [Phố cổ](hoi-an-cho-before-350.png) | [Phố cổ, chợ và cầu](hoi-an-cho-pair-350.png) |

[Ba ảnh trên bản 7c3ee153](three-before.png) chiếm khoảng 60% hàng ở 1440 px, ảnh rộng 256 px. Sau khi giới hạn số cột khi chỉ có ba kết quả, [cùng ba ảnh](hoi-an-cho-pair-1440.png) rộng khoảng 439 px. Vẫn thấy đủ ba tên trong khung 900 px cao. Gõ “an sang hoi an” hoặc [chọn Ẩm thực](breakfast-390.png) đưa người xem thẳng đến chợ. Một kết quả có nút thêm trực tiếp, nhiều kết quả cho chọn nơi trước. Mở [bản đồ](hoi-an-cho-map-390.png), chạm thẻ để đọc thông tin, quay lại đúng ghim mà không phải tìm lại. [Đà Lạt khi tắt](ga-da-lat-before-390.png) và [khi bật](ga-da-lat-pair-390.png) vẫn giữ hồ ở đầu.

Khi đi từ bản đồ thay vì vào bằng URL, [ảnh lỗi](missing-source.png) và [kết quả thất bại](missing-source.json) cho thấy thiếu gợi ý. Trang kết quả đã đưa bản tóm tắt vào bộ nhớ đệm của URL chi tiết. Tách hai URL, giữ thời hạn 5 phút và gộp các yêu cầu trùng cùng URL. Lần đầu mở chi tiết cần thêm một GET nếu trước đó mới có danh sách. [Kiểm thử](../../../../../src/apps/web/src/lib/catalog.test.ts) bao gồm cả trang sau trả muộn và giới hạn bộ nhớ đệm công khai. [Trang đã sửa](hoi-an-cho-info-1440.png) có mô tả. Ca pilot còn kiểm liên kết nguồn và liên kết đến điểm trong thành phố.

| Tìm không dấu hoặc bằng tên khác | Chi tiết | Đã lưu 10:30 ngày 26/12 và tải lại khi ẩn điểm thử |
|---|---|---|
| an sang hoi an | [Chợ Hội An](hoi-an-cho-info-390.png) | [Lịch tại Hội An](hoi-an-cho-plan.png) |
| ga xe lua da lat | [Ga Đà Lạt](ga-da-lat-info-350.png) | [Lịch tại Đà Lạt](ga-da-lat-plan.png) |
| lai vien kieu | [Chùa Cầu](hoi-an-chua-cau-info-390.png) và [bản đồ](hoi-an-chua-cau-map-350.png) | [Lịch ghé cầu](hoi-an-chua-cau-plan.png) |

[Trình kiểm](../../../../../src/scripts/check-m5-pilot.mjs) tạo ba chuyến mẫu qua API, một chuyến cho mỗi nơi. Thử mỗi nơi ở năm kích thước, kiểm tiêu đề ảnh, kích thước tệp, nguồn, trạng thái giờ và giá, Back giữ truy vấn và ghim, không tràn ngang. Kết thúc mỗi lượt năm cỡ mới thêm nơi vào lịch bằng giao diện 350 px. Kiểm hoạt động không lặp, đúng ID và thời gian trên API. Tọa độ lấy từ danh mục theo ID. Sau khi tắt điểm thử, kiểm tiếp lịch sau reload và kết quả tìm theo thành phố. Kiểm khởi động lại module khi đã tắt trong [bài thử máy chủ](../../../../../src/services/api/test/catalog-pilot.test.ts).

[Ca towns](towns.json) kiểm tên chính và tên khác của 12 điểm, gõ không dấu, truy vấn bị thay giữa chừng, tên trùng khác vùng và 61 điểm tổng hợp trong 4 trang 20, 20, 20, 1. Không dùng bộ tổng hợp làm nội dung du lịch. Giai đoạn thêm hai điểm đầu có [ca lọc](filters11.json) và [hành trình Đà Lạt](journey11.json). Khi có đủ ba điểm mới, trước sửa bộ nhớ đệm, đã chạy [lỗi nguồn](faults.json) và [lưu ghim, hoàn tác, Back](pin.json). Mốc so sánh 7c3ee153. Độ lệch cuộn của ca pin là 0 px ở 390 và 1440.

[Kiểm 12 trang chi tiết](facts.json) tại 350 px thấy 19 liên kết tới nguồn trong các gợi ý. Chờ cẩm nang và đánh giá của hồ không đổi bốn tọa độ dọc được đo. [Kiểm lại hành trình](flow.json) với ba cách gõ “da lat”, “Đà Lạt”, “dalat” cho cùng hai điểm [hồ và ga](lake-search.png). Giữ bằng chứng Đà Lạt ngày 26–27/12, giờ trùng 45 phút, [sửa bữa sáng sang 09:15](edited.png) với 15 phút di chuyển, Hôm nay sau tải lại tại [390 px](today-390.png) và [350 px](today-350.png), [khoản riêng 125.000 ₫](private.png) trên dữ liệu mẫu.
