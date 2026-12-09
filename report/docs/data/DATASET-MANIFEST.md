# Web V1 · Catalog và hợp đồng dữ liệu

## Nguồn và độ phủ

| Chỉ số | Kết quả đã kiểm định |
| --- | --- |
| Nguồn | Singapore Tourism Board Tourist Attractions, `d_0f2f47515425404e6c9d2a040dd87354`, Singapore Open Data Licence v1.0 |
| Kỳ quan sát | 2018-06-19. Portal cập nhật gói trong 2025. Mọi địa chỉ được đánh dấu lịch sử |
| Dữ liệu đầu vào | 109 GeoJSON feature, 143.746 byte, SHA-256 `b04c5820dcf03640e8a2e00399d4c247df58c0fded4a4f32869554af3e93537d` |
| Địa điểm | 26 đã rà soát, 81 ngoài phạm vi curation, 2 alias bị loại dứt khoát, 0 xung đột identity trong release |
| Danh mục | Culture 15, Food 1, Outdoors 7, Waterfront 3 |
| Địa bàn | 1 destination tại Singapore, `Asia/Singapore`. 26/26 có địa chỉ, tọa độ và nguồn |
| Guide và hồ sơ | 8 guide biên tập nội bộ, 1 bài và 3 tài khoản sandbox hư cấu |
| Media | 0 tài sản nguồn được cấp quyền cho release này |
| Staging | `b11-a57ad432f9e1d1493c8ebe0d`, 16.136 byte, SHA-256 `4fee7dfe56f8f1d0e5e013f323777ad69b1ffa767b52e696568063f7c7b6b50c` |

26 địa điểm thấp hơn mức tham chiếu 200–500. Nguồn là một snapshot lịch sử. Nguồn tiếp theo đã xem xét là Parks của NParks, có thể bổ sung các điểm công viên sau khi phân loại public venue/playground, kiểm tra trùng với STB và duyệt quyền từng trường. Release hiện tại chỉ dùng STB. [Tourist Attractions](https://data.gov.sg/datasets/d_0f2f47515425404e6c9d2a040dd87354/view) · [Điều khoản](https://data.gov.sg/open-data-licence) · [NParks Parks](https://data.gov.sg/collections/1491/datasets/d_0542d48f0991541706b58059381a6eca/view)

## Hợp đồng và tái tạo

Staging giữ schema 1 của B11, `stb-<OBJECTID_1>` làm khóa bền, cùng `sourceRef`, `sourceId`, ngày quan sát, `freshness` và policy nguồn. Điều kiện copy là `durable-v1` cho tên và định danh. Viewer và guide projection dùng quyền đã duyệt cho từng trường. Giờ, giá, ảnh, marketing copy và trường cá nhân bị loại. Tọa độ WGS84 được lưu theo thứ tự latitude, longitude. Thiếu trường optional giữ giá trị absent. [Hợp đồng P1-03](../baseline/TRIP-P1-03_Data_and_Domain_Contracts_v0.1.md) · [Curation B11](../decisions/B11-singapore-catalog.md)

`--web-v1-guides` bổ sung 7 `id:v1` mới. Guide `singapore-river-and-bay:v1` giữ nguyên. DuckDB kiểm tra duplicate, conflict, alias và tọa độ. Pipeline chỉ publish khi tham chiếu đều hợp lệ. Khi rút địa điểm, mỗi guide chứa điểm đó được bỏ khỏi release hiện hành. Guide không phụ thuộc điểm thu hồi vẫn đủ điều kiện. Trip đã copy vẫn đi theo hợp đồng độc lập B05/B09.

Từ PowerShell tại thư mục gốc, dùng projection đã tải trong B16 hoặc chạy `acquire_b11.py` nếu thiếu. Lần tải lại có thể sinh digest khác do thời gian lấy dữ liệu được lưu vào provenance.

```powershell
. .\.local\activate.ps1
& .\data_pipeline\.venv\Scripts\python.exe .\data_pipeline\publish_b11.py --web-v1-guides --output data/staged/web-v1
& .\data_pipeline\.venv\Scripts\python.exe -m unittest discover -s data_pipeline -p test_b11.py
.\scripts\run-local.ps1 -Mode Dev -LowMemory -Catalog SingaporeWebV1
```

Staging sẽ thành `data/staged/web-v1/current.json`. `-Catalog SingaporeWebV1` nạp bản đó vào Emulator và chỉ nhận đúng bản staging, kể cả khi có catalog giả lập. Build B16 tiếp tục lấy `data/staged/b11/current.json`. Hai lượt stage cùng projection cho dữ liệu byte-identical. [Data receipt](../evidence/web-v1-data-20261203T034200602Z/receipt.json)
