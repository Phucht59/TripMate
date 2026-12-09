# TripMate · Travel Workspace

## Tester review

Chrome chạy được sáu hành trình của bản Coastal trước khi đổi thiết kế. Luồng tạo chuyến và bookmark đã thao tác được, nhưng lần tải lại đưa người dùng về bộ dữ liệu ban đầu. Today dành nhiều chỗ cho banner và dùng ngày giờ cố định. Explore có ảnh nổi bật mà tìm kiếm chỉ dựa trên vài bản ghi viết tay. Các vấn đề này làm trải nghiệm dễ xem trong một buổi demo và khó tiếp tục sử dụng qua nhiều chuyến. [Bằng chứng browser trước thay đổi](../evidence/tripmate-web-before/browser-journeys.json) · [Rà soát từng màn và đo bố cục Planner](../qa/TRIPMATE-PIXEL-REVIEW.md)

## Thiết kế

| Bề mặt | Quyết định |
| --- | --- |
| Today | Khi có chuyến hiện tại hoặc sắp tới, đặt tên chuyến và điểm dừng kế tiếp đầu trang. Khi mới bắt đầu, gợi ý một hành động chính là tìm một địa điểm đáng lưu. |
| Explore | Chia khám phá theo Nature, Culture, Food & drink và City walks. Ảnh tạo điểm nhấn ở các địa điểm có nguồn phù hợp. Danh sách đầy đủ chứa cả địa điểm chỉ có dữ liệu văn bản. |
| Trips | Giữ itinerary, nút Add activity, chỉnh thứ tự và thao tác save/discard. Itinerary đã lưu được đọc lại khi tải trang. Trip copies tạo bản văn bản để dùng trong tin nhắn hoặc ghi chú. |
| Journal | Nhật ký riêng đưa ký ức và ghi chú về cùng workspace. Có thể tạo mục chỉ gồm chữ hoặc dùng ảnh minh họa có nguồn từ catalog. |
| Visual | Ink `#25223A`, purple `#5037AA`, surface lavender `#EDE8FC` và accent `#F6EFA8` cho CTA trên nền tối. Giữ typography Inter, nền sáng, icon đơn giản và navigation đáy ở viewport hẹp. |

Workspace mặc định bắt đầu với hồ sơ Traveler và thư viện cá nhân trống. Trips, notes, journal, preferences và Saved lưu ở origin của trình duyệt hiện tại. Nếu lần ghi phát hiện một tab khác đã lưu phiên bản mới, UI báo các chỉnh sửa còn ở tab hiện tại và giữ dữ liệu đã lưu trước đó. Mẫu Coastal dùng tùy chọn `-SampleWorkspace` độc lập để xem các tình huống tài khoản, quyền và download mô phỏng.

## Nguồn dữ liệu

- Catalog đóng gói 26 địa điểm từ Singapore Tourism Board Tourist Attractions theo Singapore Open Data Licence. Trường địa chỉ có nguồn quan sát tháng 6/2018. Các bản ghi và định danh lấy từ release B11 đã qua curation. [Dataset](https://data.gov.sg/datasets/d_0f2f47515425404e6c9d2a040dd87354/view) · [Giấy phép](https://data.gov.sg/open-data-licence) · [Curation](../decisions/B11-singapore-catalog.md)
- Tám itinerary biên tập của TripMate tham chiếu đến các ID địa điểm thật. Thời lượng hoạt động khi thêm vào planner là mặc định lập kế hoạch có thể sửa.
- 12 tệp ảnh, mỗi tệp có URL đầy đủ và thumbnail, tải trực tiếp từ kho ảnh Wikimedia Commons khi web mở. Danh sách nguồn gồm tác giả, trang tệp và giấy phép. Ở Place hoặc Settings, mở **Image sources** để xem. [Danh mục media](../../../src/data/catalog/tripmate-media.json) · [Wikimedia Commons API](https://commons.wikimedia.org/wiki/Commons:API)
- [Catalog chạy trong Flutter](../../../src/app/assets/travel/catalog.json) sinh từ `data/staged/web-v1/current.json`. Khi cập nhật release B11, chạy `python data_pipeline/publish_travel_catalog.py`. Network policy của bản web mở HTTPS tới `thumb.wikimedia.org` để tải ảnh.

## Chạy và kiểm thử

```powershell
.\scripts\run-coastal.ps1
```

Mở [TripMate](http://127.0.0.1:7364/). Lệnh `.\scripts\run-coastal.ps1 -ServeOnly` dùng lại bản đã build. Từ workspace mới, mở **Trips → New trip** rồi thêm National Gallery Singapore để thử Planner trong ảnh rà soát.

```powershell
if (Test-Path .\.local\activate.ps1) { . .\.local\activate.ps1 }
node firebase/tests/browser/travel-workspace.mjs docs/evidence/tripmate-web --layout
```

[Kết quả tester sau thay đổi](../evidence/tripmate-web/receipt.json) · [Today](../evidence/tripmate-web/01-today.png) · [Explore](../evidence/tripmate-web/02-explore.png) · [Planner](../evidence/tripmate-web/04-itinerary.png) · [Nhật ký](../evidence/tripmate-web/06-journal.png)
