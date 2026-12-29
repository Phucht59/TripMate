# Khám phá gần một địa điểm

Khi người dùng đã chọn mốc, thứ tự kết quả và ghim trên sơ đồ đi cùng nhau. Khoảng cách do máy chủ tính giữa hai ghim công khai, theo đường thẳng. Không dùng vị trí thiết bị, không tính tuyến và không xác nhận giờ mở cửa.

## Nguồn dữ liệu

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Phần dữ liệu đường, vùng xanh, mặt nước trong [dalat.json](../../src/apps/web/src/features/nearby/dalat.json) được phát hành theo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Tệp chứa đường nét đã giản lược từ dữ liệu ngày 28/12/2026 UTC. [Hồ Xuân Hương](https://www.openstreetmap.org/relation/2390139) giữ cả các vòng trong. Chữ và màu bản đồ được vẽ trong ứng dụng. Không sao chép ảnh bản đồ, không tải hàng loạt ô bản đồ.

Mốc và các quán dùng danh mục hiện hành của TripMate. Nguồn từng ghim được lưu cùng danh mục, gồm [OpenStreetMap](https://www.openstreetmap.org/copyright) và [Wikivoyage Đà Lạt](https://en.wikivoyage.org/wiki/Da_Lat) theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Tên Thủy Tạ gắn với hồ Xuân Hương và Cà phê Tùng gắn với khu Hòa Bình theo nhãn trong danh mục. Các nhãn gần Trần Quốc Toản và Phan Bội Châu dựa vào đường có tên trong bản trích, cách ghim Thanh Thủy khoảng 34 m và 100 Roofs Cafe khoảng 9 m. Đây là mốc nhận biết khu vực. Không dùng thay địa chỉ, lối vào hay chỉ đường. Thay đổi tọa độ thì nhãn cũ tự ẩn.

## Tạo lại dữ liệu

Lưu kết quả truy vấn công khai này từ [Overpass](https://overpass-api.de/) thành một tệp JSON cục bộ. Truy vấn chỉ chứa phạm vi cố định của khu vực trung tâm Đà Lạt. Ứng dụng không gọi Overpass khi chạy.

```text
[out:json][timeout:28][bbox:11.925,108.415,11.957,108.468];(way["highway"~"^(primary|primary_link|secondary|secondary_link|tertiary|unclassified|residential|pedestrian|living_street)$"];way["leisure"~"^(park|garden|golf_course)$"];way["landuse"~"^(forest|grass|recreation_ground|meadow)$"];way["natural"~"^(water|wood)$"];relation["natural"="water"];);out geom;
```

Trong thư mục `src`, chạy `node scripts/nearby-basemap.mjs path/to/export.json`. Lệnh thay tệp hình học. Xem lại phạm vi, các tuyến, nhãn và các vòng mặt hồ trước khi chấp nhận phiên bản mới. Dữ liệu nền chỉ được nạp khi toàn bộ ghim đang hiển thị nằm trong phạm vi hỗ trợ. Không lưu ảnh, đường đi hoặc lịch riêng của người dùng vào tệp. Khi thiếu lớp đường, thiếu tọa độ, thay đổi phạm vi hoặc không đặt được ghim đủ rộng để chạm, người xem vẫn dùng danh sách và nút bản đồ hiện có.
