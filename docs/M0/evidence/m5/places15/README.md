# Khám phá · Đà Lạt và Hội An · 23/12/2026

[15 địa điểm](catalog.csv) · [Độ phủ từng thành phố](needs.csv) · [Tìm cả tên khác](towns.json) · [Thử sáu nơi mới](pilot.json)

Danh mục ngoài thí điểm vẫn có 9 điểm. Trong emulator, ba điểm bổ sung đợt đầu là [Ga Đà Lạt, Chợ Hội An, Chùa Cầu](../pilot/README.md). 7df171e4 thêm nơi ở. 0a7fbcfb thêm quán cà phê và khu đồi chè, hai bộ lọc Lưu trú và Săn mây. d547f007 bổ sung giờ tham quan Chùa Cầu và gợi ý chụp ảnh. Báo cáo tính nơi có gợi ý chụp ảnh theo chủ đề có nguồn, kể cả khi loại chính là văn hóa hay đi lại. Giá vé có số tiền mới vào cột giá. Chưa có giá hoặc giờ xác nhận ở nhiều điểm. Mục không có kết quả vẫn cho gỡ riêng bộ lọc.

## Phạm vi và nguồn

- **Dalat Palace Heritage Hotel** · [Trang phòng của khách sạn](https://www.dalatpalacehotel.com/en/roomssuites/) ghi số 2 Trần Phú và lựa chọn hướng nhìn. Dùng [lịch sử khách sạn](https://www.dalatpalacehotel.com/lichsu/) cho tên cũ. Ghim [Wikidata](https://www.wikidata.org/wiki/Q5210229) cách vị trí chụp khoảng 34 m. Không suy giá phòng, chỗ trống hay giờ nhận phòng từ thông tin dịch vụ. [Ảnh năm 2015 của Sandra Cohen-Rose và Colin Rose](https://commons.wikimedia.org/wiki/File:Dalat_Palace_Hotel_%2822412263774%29.jpg) theo [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- **Hai Café** · [Visit Hoi An](https://visithoian.com/hai-cafe/) nêu hai lối vào và phục vụ cà phê ban ngày. [Ghim](https://mapcarta.com/vi/N5674096880) phía 98 Nguyễn Thái Học cách vị trí máy ảnh bên đường Trần Phú khoảng 54 m. Hai cổng dùng chung một ID. [Ảnh năm 2015 của Vuong Tri Binh](https://commons.wikimedia.org/wiki/File:Hai_Caf%C3%A9_Tran_Phu_street_in_Hoi_An.jpg) theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Đồi chè Cầu Đất** · [Vietnam Tourism](https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/) gợi ý săn mây lúc bình minh. [Ghim khu đồi](https://mapcarta.com/vi/N11916396494) trên Quốc lộ 20. Loại [mốc tác phẩm nghệ thuật](https://mapcarta.com/N6546337786) và tọa độ máy ảnh không khớp. Chưa xác minh cổng đón khách, nơi gửi xe, giờ mở cửa hay điều kiện mây. [Ảnh năm 2011 của Khánh Hmoong](https://commons.wikimedia.org/wiki/File:Doi_che_Cau_Dat.jpg) theo [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- **Chụp ảnh và tham quan** · [Cổng du lịch Đà Lạt](https://dalat.vn/vi/detailnews/?id=news_1161&t=dalat) giới thiệu nhà ga ở số 1 Quang Trung. [Cổng du lịch Đà Nẵng](https://danangfantasticity.com/en/cac-cay-cau/chua-cau) nêu hai khung giờ lên Chùa Cầu và gian thờ. Tách khu vực chụp ảnh bên ngoài. Theo [thông báo vé ngày 16/03/2026](https://www.hoianworldheritage.org.vn/vi/news/print/Du-lich-Hoi-An/cap-nhat-ve-tham-quan-khu-pho-co-hoi-an-hanh-trinh-cham-ve-nguyen-ban-giua-long-di-san-3033.hwh), quyền vào di tích liên quan loại vé Phố cổ. Không cộng tiền Chùa Cầu riêng vào dự toán.

Ảnh tư liệu chỉ minh họa địa điểm. Chuyển sang WebP rộng 480 và 1440, bỏ metadata, giữ tỷ lệ và giấy phép từng ảnh trong [CREDITS](../../../../../src/apps/web/public/assets/catalog/CREDITS.txt). Kiểm nguồn trực tuyến ngày 23/12/2026, chưa khảo sát thực địa. Dùng [quy trình nhập và quay lui](../pilot/README.md#kiểm-tra-khi-thêm-điểm). Rà nguồn trước khi xuất bản và khi có phản ánh, ưu tiên kiểm lại giá, giờ và quyền dùng ảnh. Nếu có mâu thuẫn thì ẩn phần chưa chắc, giữ ID đã được lưu, cập nhật ngày kiểm sau khi đối chiếu, sinh lại hai CSV và kiểm bằng lệnh pilot, towns, facts, filters, flow.

## Đối chiếu trong bản dựng

| Cỡ mô phỏng | Cùng truy vấn Hội An khi tắt và bật điểm thử | Lọc từng nhu cầu |
|---|---|---|
| 1440 | [Tắt](hai-cafe-before-1440.png) · [Bật](hai-cafe-pair-1440.png) | [Cà phê](hai-cafe-filter-1440.png) · [Lưu trú](dalat-palace-filter-1440.png) · [Săn mây](cau-dat-filter-1440.png) |
| 1280 | [Tắt](hai-cafe-before-1280.png) · [Bật](hai-cafe-pair-1280.png) | [Cà phê](hai-cafe-filter-1280.png) · [Lưu trú](dalat-palace-filter-1280.png) · [Săn mây](cau-dat-filter-1280.png) |
| 768 | [Tắt](hai-cafe-before-768.png) · [Bật](hai-cafe-pair-768.png) | [Cà phê](hai-cafe-filter-768.png) · [Lưu trú](dalat-palace-filter-768.png) · [Săn mây](cau-dat-filter-768.png) |
| 390 | [Tắt](hai-cafe-before-390.png) · [Bật](hai-cafe-pair-390.png) | [Cà phê](hai-cafe-filter-390.png) · [Lưu trú](dalat-palace-filter-390.png) · [Săn mây](cau-dat-filter-390.png) |
| 350 | [Tắt](hai-cafe-before-350.png) · [Bật](hai-cafe-pair-350.png) | [Cà phê](hai-cafe-filter-350.png) · [Lưu trú](dalat-palace-filter-350.png) · [Săn mây](cau-dat-filter-350.png) |

Ở 390 px, một điểm có nút thêm vào chuyến ngay dưới ảnh. Bốn điểm tạo hai cột cho phép so sánh, tên nằm dưới ảnh. Chọn một gu từ bộ lọc để trở về một kết quả. Mở chi tiết từ ghim rồi Back giữ truy vấn và lựa chọn. Chữ dài như tên khách sạn xuống hai dòng trên màn nhỏ. Dùng “Chưa xác nhận” khi thiếu giá hay giờ.

| Lựa chọn | Ghim và thông tin | Sau khi thêm vào lịch thử |
|---|---|---|
| Hai Café | [Ghim](hai-cafe-map-390.png) · [Hai lối vào](hai-cafe-info-350.png) | [Mở lại](hai-cafe-plan.png) |
| Đồi chè Cầu Đất | [Ghim](cau-dat-map-390.png) · [Thông tin thời tiết](cau-dat-info-390.png) | [Mở lại](cau-dat-plan.png) |
| Dalat Palace Heritage Hotel | [Ghim](dalat-palace-map-390.png) · [Tên dài](dalat-palace-info-350.png) | [Mở lại](dalat-palace-plan.png) |

Bản Edge 0a7fbcfb dùng 30 lượt mở và quay lại, mỗi địa điểm chỉ thêm vào lịch một lần ở 350 px. Ngày 26/12 và 10:30 là dữ liệu do kịch bản chọn, không gợi ý giờ đi. Sau khi tắt khám phá các điểm thử, kiểm lại lịch và chi tiết theo ID. Bản dựng này có [22 liên kết gợi ý](first-facts.json). Ghim tổng quan còn gom quá rộng khi ở gần nhau.

### Kiểm sau cập nhật giờ và điểm chụp ảnh

Tại d547f007, [kiểm 15 nơi ở 350 px](facts.json) đếm được 24 liên kết gợi ý, không tràn ngang. Trong đó có [ảnh tại Ga Đà Lạt](photo-ga-da-lat.png), [gợi ý ở Chùa Cầu](photo-hoi-an-chua-cau.png) và [giờ tham quan](bridge-hours.png). [Tìm kiếm](towns.json) bao gồm bỏ dấu, tên khác, truy vấn đến muộn, tên trùng giữa hai tỉnh và 61 điểm giả lập phân trang riêng. [Bộ lọc](filters.json) có kiểm ngân sách, gỡ từng điều kiện và Back. Khi tìm “da lat”, “Đà Lạt” hoặc “dalat”, [hành trình](flow.json) thấy [bốn nơi](lake-search.png). Sau khi chọn hồ lúc 08:00, [đổi bữa sáng](edited.png) từ 08:15 sang 09:15 với giả định di chuyển 15 phút, kiểm lại [Hôm nay 390 px](today-390.png), [350 px](today-350.png) và [chi phí riêng](private.png). Các lượt này dùng trình giả lập, tài khoản và ngày thử.
