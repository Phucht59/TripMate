# Đang theo dõi, lịch trình và tạo nhanh

[Xem nhanh ba màn hình](overview.html) hoặc [mở trang đối chiếu](index.html) để xem hai trạng thái Đang theo dõi và bảy màn hình thao tác. Chọn **Trước và sau** để so sánh cùng kích thước. Với bốn màn hình chính còn có **Nền tối** và **Máy tính**.

Các ảnh và số đo dùng Edge, tài khoản giả lập và dữ liệu mẫu ở cùng kích thước cửa sổ. Mốc trước là `f1a0416e`. Không thu thập thêm hành vi từ tài khoản thật. Những nhận định bên dưới dựa trên đường đi của thao tác trong ứng dụng, số lần bấm cần thiết và nội dung nhìn thấy khi chưa cuộn. Chưa có số liệu về tỷ lệ sử dụng hoặc mức độ hài lòng trên tên miền.

## Đang theo dõi

- Khi chuyển qua lại giữa ba nguồn bài viết, người đọc cần biết mình đang ở đâu. Thanh chọn giữ vị trí nhãn, dùng chữ đậm và một gạch cam ngắn. Nút vẫn có khoảng bấm quanh chữ.
- Khi [chưa có bài](index.html#following), đặt tác giả, nút theo dõi và đoạn trích cạnh nhau để người đọc có thể mở bài trước khi quyết định. Khi có gợi ý, chỉ giữ một đường dẫn phụ đến bảng tin. Nhóm và Khám phá vẫn nằm trên thanh điều hướng.
- Khi [đã có bài](index.html#subscribed), bỏ lời mời viết “Chuyện hôm nay” giữa các bài trong tab này. Lời mời vẫn xuất hiện ở Dành cho bạn. Nếu vào từ liên kết một câu hỏi, khối câu hỏi xuất hiện trước các gợi ý. Nếu tự mở khối câu hỏi ngay trên trang thì nút mở giữ nguyên vị trí.
- Đã thử theo dõi, tải lại, chuyển tab qua lại và bỏ theo dõi. Khi tăng chiều cao cột bên phải lên 4.900 px, hai cột cùng bắt đầu ở 154 px. Xem [các lần đo](community.json).

Trên khung 390 × 844, tác giả đầu tiên trong gợi ý bắt đầu ở 300 px thay vì 363 px. Khi đã theo dõi, bài đầu tiên bắt đầu ở 256 px thay vì 284 px. Cả hai phép đo dùng cùng dữ liệu mẫu và cỡ chữ mặc định.

## Lịch trình

| Khi sử dụng | Thay đổi | Cách kiểm tra |
|---|---|---|
| Mở chuyến đang đi | Ưu tiên điểm đến từ liên kết, ngày trong đường dẫn, ngày đã chọn rồi mới tới hôm nay theo múi giờ chuyến. Nếu không có ngày phù hợp thì về ngày đầu. | Mở chuyến 14 ngày, chọn ngày cuối bằng phím End và Enter rồi mở liên kết đến hoạt động ngày thứ hai. [Xem ngày cuối](after/long-trip.png). |
| Xem ngay hoạt động tiếp theo | Đưa mốc giờ, ảnh và lưu ý lên cao. Đặt tổng chi phí cuối lịch. Ở màn hình rộng, bản đồ nằm bên cạnh. | [Xem lịch](index.html#plan) và [bản trên máy tính](after/plan-1440-light.png). |
| Muốn đổi thứ tự | Mở từ nút Xếp lại trong một lần bấm, trước đây cần mở menu rồi chọn Đổi thứ tự. Chỉ lưu sau khi áp dụng. | Kiểm tra giờ trên máy chủ giả lập khi mở, hủy và xác nhận. [Xem phần xem trước](after/reorder.png). |
| Lên lịch ngày chưa có hoạt động | Có thể nhập, ghim trên bản đồ hoặc chọn nơi đã lưu. Giữ riêng ghi chú cá nhân khi chuyển giữa các ngày. | [Ngày trống](index.html#empty) · [Thêm nơi đã lưu](index.html#new) · [Sửa hoạt động](index.html#edit). |
| Thiếu ghim, bị trễ hoặc cần đổi tuyến | Nhấn thẳng vào điểm cần ghim. Xem trước các thay đổi, kiểm tra giờ cố định và chặng chưa tính được trước khi lưu. | [Thiếu ghim](index.html#pins) · [Báo trễ](after/delay.png) · [Tối ưu](after/optimize.png). |
| Phối hợp nhóm | Các thao tác bình chọn, gợi ý và chuẩn bị nằm trong Công cụ. Người chỉ xem có bố cục riêng. | [Mở Công cụ](index.html#tools) · [Chỉ xem](after/reader.png). Kiểm tra không có nút sửa, ghi chú riêng hoặc sổ chi chung ở chế độ chỉ xem. |

### Vị trí hoạt động đầu tiên

Khoảng cách từ mép trên cửa sổ đến phần đầu thẻ, tính bằng px. Số nhỏ hơn nghĩa là có thể xem nhiều nội dung hơn trước khi cuộn. Đây là số đo bố cục của chuyến mẫu.

| Khung nhìn | Trước | Sau | Đưa lên |
|---|---:|---:|---:|
| 320 × 700 | 612 | 465 | 147 |
| 390 × 844 | 591 | 444 | 147 |
| 768 × 1024 | 575 | 459 | 116 |
| 1024 × 768 | 730 | 531 | 199 |
| 1440 × 900 | 653 | 488 | 165 |
| 1528 × 643 | 642 | 489 | 153 |

Tệp [trước](before/results.json) và [sau](after/results.json) ghi số đo từng bước. Trường `visible` đếm các thẻ có ít nhất 44 px đầu tiên nằm phía trên thanh điều hướng dưới hoặc mép dưới cửa sổ. Một thẻ có thể chỉ hiện một phần. Xem [320 px](after/plan-320-light.png), [1024 px](after/plan-1024-dark.png) và [1528 px](after/plan-1528-dark.png).

## Dấu + trên thanh điều hướng

[Menu tạo nhanh](index.html#plus) có bốn lựa chọn với hình riêng. Khi ít chỗ, phần mô tả rút gọn để ưu tiên tên tác vụ. Thử bấm chuột, chạm, phím Enter, phím Escape và đóng khi bấm ra ngoài. Kiểm tra vị trí trả tiêu điểm và tùy chọn giảm chuyển động. Xem [menu 320 px](after/plus-320-light.png).

## Phạm vi kiểm tra

- Tăng cỡ chữ gốc lên 125% ở 320 × 700. Xem [Đang theo dõi](after/large-subscribed.png), [dấu +](after/large-plus.png), [Lịch trình](after/large-planner.png) và [trình sửa](after/large-editor.png). Tên dài có thể được rút gọn khi chưa chọn ô nhập.
- [Kết quả nhiều trình duyệt](matrix.json) bao gồm Edge, WebKit và Firefox ở 10 khổ từ 320 đến 1920 px trên Khám phá, Lịch trình, Hôm nay và Đang theo dõi. Bài thử mở dấu + trên tab Đang theo dõi. WebKit chạy trên máy tính không thay cho trải nghiệm cầm iPhone thật.
- [Tổng hợp kiểm thử](checks.json) ghi các lượt thử trong quá trình hoàn thiện. Các kiểm tra chuyên biệt dùng bản cùng giai đoạn với thay đổi tương ứng. Bộ đo giao diện và kiểm tra nhiều trình duyệt chạy lại trên bản cuối.
- Để chạy lại, mở PowerShell trong `src` của dự án đã có trình giả lập Firebase và các trình duyệt kiểm thử. Dựng lại bản thử trước mỗi lần sửa mã giao diện.

```powershell
pwsh -File scripts/tm94/check.ps1 -Suite itinerary
pwsh -File scripts/tm94/check.ps1 -Suite matrix -ReuseWeb
```
