# Trải nghiệm từ ảnh đến lịch

## Quyết định về lưới

Hai phương án dùng chung kho 9 nơi, 28 ghi chú, cùng thành phần và nguồn xếp. Lượt Edge riêng có khóa phiên riêng. Thứ tự hòa điểm và số byte có thể khác. Đây là thử bố cục, không phải A/B trên người dùng.

| Khung | Lưới | Câu chuyện đầu trang |
|---|---|---|
| 320 | [1 thẻ trọn vẹn](grid/explore-320.png), 928.860 byte | [1 thẻ](story/explore-320.png), 959.611 byte |
| 390 | [2 thẻ trọn vẹn](grid/explore-390.png), 965.870 byte | [1 thẻ](story/explore-390.png), 991.725 byte |
| 1440 | [7 thẻ trọn vẹn](grid/explore-1440.png), 1.851.629 byte | [5 thẻ](story/explore-1440.png), 2.077.068 byte |

Chọn lưới. Điện thoại hẹp có một cột, 390 px có hai cột. Đếm thẻ có cả cạnh trên và dưới trong khung sau khi trừ 70 px trên điện thoại. Trong [lưới](grid/report.json) và [câu chuyện](story/report.json), tổng dịch bố cục dưới 0,002. Hai phương án giữ cùng thao tác mở và lưu, cùng trật tự DOM. Mở bữa sáng đi đúng ghi chú cao lầu, Back giữ focus. Nút làm mới có biểu tượng, nhãn, chặn khi đang tải và báo hết mục mới khi tất cả đã được phục vụ. Thẻ chữ vẫn có đích cụ thể khi [ảnh lỗi](viewport/no-image.png). [Ảnh đến chậm](viewport/slow.png) và [sau tải](viewport/loaded.png).

| Khung | Đường chuẩn chín nơi | DISC-2 cùng chín nơi có gói ý tưởng |
|---|---|---|
| 320 | [Trước](before/explore-320.png) | [Sau](after/explore-320.png) |
| 390 | [Trước](before/explore-390.png) | [Sau](after/explore-390.png) |
| 1440 | [Trước](before/explore-1440.png) | [Sau](after/explore-1440.png) |

[Ma trận 14 tổ hợp](viewport/report.json) gồm 320, 360, 390, 768, 1280, 1440, 1528 × 647 sáng và tối. Không tràn toàn trang. Nút mở giải thích đầu lưới đạt 44 × 44 CSS px, focus quay về sau Enter và Escape. Đã thử chữ 125% ở các khung đến 768 px. Kiểm này không bao phủ mọi mục chạm hay mọi tổ hợp trợ năng. Chưa có kiểm thử bằng người dùng trình đọc màn hình hoặc thiết bị iOS.

## Hai phiên lưu và lên lịch

[Biên bản](journey/report.json) dùng tài khoản thử tắt ưu tiên, không có bài cộng đồng. Tạo chuyến riêng bằng API giả lập, thao tác từ màn Khám phá qua giao diện. Sau tải lại kiểm đúng một hoạt động và ghi chú cá nhân không bị đưa vào nội dung chung. Đây là chuỗi ảnh thực theo thứ tự.

| Thao tác | 390 px, Hạ Long | Desktop 1440 px, Hội An |
|---|---|---|
| Bảng chung | [Bắt đầu](journey/390-home.png) | [Bắt đầu](journey/1440-home.png) |
| Làm mới và tìm đúng thẻ | [Kayak](journey/390-choice.png) | [Cao lầu](journey/1440-choice.png) |
| Mở đoạn tương ứng | [Chèo kayak](journey/390-open.png) · [Ảnh 2/4](journey/390-album.png) · [Trở về](journey/390-back.png) | [Ăn sáng](journey/1440-open.png) |
| Giữ riêng | [Ghi chú](journey/390-keep.png) · [Đã lưu](journey/390-saved.png) | [Ghi chú](journey/1440-keep.png) · [Đã lưu](journey/1440-saved.png) |
| Chọn chuyến và lên lịch | [Chọn](journey/390-plan.png) · [09:00](journey/390-added.png) | [Chọn](journey/1440-plan.png) · [07:30](journey/1440-added.png) |

## Album và điều hướng

[Trước](before/report.json) không tái hiện sai lệch 182 px lịch sử trong sáu lượt cố định ở Edge 390 × 844. Không gán một nguyên nhân chưa đo được cho trường hợp cũ. Lần rà mới phát hiện khi xoay ngang, scrollY vẫn là 701 nhưng tiêu đề thay từ 377,19 lên 540,33 px trên khung chỉ cao 390 px. Phần trên đã đổi chiều cao. Giữ nguyên scrollY khiến đoạn cần đọc rơi ra ngoài vùng nhìn.

Bây giờ thao tác mở ảnh ghi ID và khoảng cách của tiêu đề. Sau khi đóng hộp thoại, đối chiếu lại mục tương ứng sau khi DOM ổn định. Tính vùng đọc theo thanh mục lục và chiều cao khung mới, khôi phục focus không cuộn lần nữa. Không bù cứng 182 px. Khi mất nút gốc ưu tiên mục lục.

- [Sáu nhánh đóng](album-standard/report.json) kiểm nút, Escape, Back, cả đóng ngay và sang 3/4. Tất cả lệch 0 px, focus đúng sau khi chờ ảnh, có cache lạnh/nóng và giảm chuyển động.
- [Mở bằng phím](album/01-ready.png) → [ảnh 2/4](album/02-kayak.png) → [ảnh 3/4](album/03-next.png) → [trở về](album/04-close.png).
- [Thử mở lại, ảnh lỗi và tải chậm](album/report.json) lệch 0 px khi không đổi khung. [Xoay ngang](album/rotate.png) giữ tiêu đề ở 264,33 px. [Tăng chữ](album/larger.png) lệch 0,094 px. Chưa định lượng cảm giác chuyển động hay độ dễ đọc của người thật.
- [Trở về lưới sâu](supply/back.png) từ thẻ 38 trên 40 giữ thứ tự, focus và vị trí với sai lệch 0 px. [Bánh mì](supply/bread.png) cho thấy bài đúng chủ đề đứng trên ghi chú chỉ nhắc phụ.

## Android giả lập

[Pixel API 35, Android 15, Chrome 124](mobile/report.json). Trình kiểm đăng nhập bằng tài khoản mẫu, chạm trường tìm kiếm, nhập qua trình điều khiển Chrome, chạm kết quả và nút ảnh. Tiêu đề mục kayak ở 354,494 CSS px trước và sau, sai lệch 0 px. Focus trở về nút ảnh, không có lỗi JavaScript trong lượt này. Đã xem lại ảnh ở kích thước gốc. Chưa kiểm đủ chuỗi bộ gõ tiếng Việt của điện thoại thật.

[Khám phá](mobile/android.png) → [Tìm kayak](mobile/android-query.png) → [Đoạn cần xem](mobile/android-note.png) → [Phóng ảnh 2/4](mobile/android-album.png) → [Quay lại](mobile/android-return.png).

## Kiểm soát bởi người duyệt

[Hai phương án trên khung rộng](policy/wide.png), [chuyển tab trên 390 px](policy/comparison.png), [320 px chữ lớn và nền tối](policy/large.png). Trang thử giải thích điểm trước và sau xếp lại. Số điểm sau ưu tiên có thể lớn hơn 1, đó là điểm xếp hạng, không phải xác suất. Màn kiểm hiển thị mẫu có quyền xem, tối đa tám mục bị loại. Kiểm cả đóng, đổi phương án và từ chối kết quả đến muộn trong [báo cáo](checks/policy.json).

## Tìm kiếm và bản đồ

[Kiểm trên cùng một phiên](search/report.json). Từ tab Địa điểm, có 9 thẻ. Chọn Thiên nhiên còn 4, chọn Miền Bắc [còn Hạ Long](search/north.png). Bỏ từng điều kiện từ 1 về 4 rồi về 9. Chọn xóa tất cả về tab Tất cả. Bản đồ tô đúng thẻ [Hồ Xuân Hương](search/lake.png), chuyển sang [Đại Nội](search/hue.png), vào chi tiết rồi Back vẫn ở Đại Nội. Đây là thứ tự của kho chín nơi tại thời điểm kiểm.

Đã nhập nhanh liên tiếp ba giá trị trước khi đối chiếu kết quả cuối. Kiểm bữa sáng, bánh căn, bánh cuốn chả mực, Tùng, cao lầu, kayak có và không dấu. Nhấn Back giữ nguyên truy vấn kayak và focus đúng đích. [Tự nhập](search/manual.png) ở 320 px hiển thị giới hạn tọa độ. [Ăn & chơi](search/experiences.png) và [lời mời viết đánh giá](search/reviews.png) vẫn trong vùng đọc, không bị thanh mục lục 51 px che. [Hai](search/posts-empty.png) [tab trống](search/guides-empty.png) có đường trở về gợi ý chung. [Giải thích và ẩn](search/explain.png) kiểm tài khoản khác không bị ảnh hưởng và hoàn tác được. Không có bản ghi phản hồi thụ động của tài khoản tắt ưu tiên.

## Cà phê Đà Lạt

[Chọn Tùng](journey/coffee-tung.png) → [chọn Là Việt](journey/coffee-la-viet.png) → [chọn cả hai](journey/coffee-both.png). Sau khi gửi lại vẫn chỉ có hai ý tưởng cho mục cà phê. [Hoạt động 08:00](journey/calendar-tung.png) và [thêm hoạt động 14:00](journey/calendar-la-viet.png) giữ đúng tên và báo thiếu ghim. Không dùng tọa độ của hồ cho hai quán.

Sau bước giao diện, dùng cùng phiên đăng nhập và API giả lập. [Biên bản](journey/report.json) kiểm cập nhật ở một tab và xóa bằng phiên bản cũ ở tab thứ hai, nhận 409. Gỡ một hoạt động và gửi lại để kiểm chỉ gỡ một lần. Tài khoản Viewer được cấp quyền xem trên kho thử không thể xóa hoạt động còn lại, nhận 403, danh sách ý tưởng riêng của tài khoản này vẫn trống.

## Hai phiên ghi hình sau khi chỉnh chuyển động

- [Kayak ở Hạ Long, 390 × 844, 24,12 giây](film/journey-390.webm). Mở giải thích, làm mới, vào đúng đoạn, chuyển ảnh 2/4 sang 3/4, đóng bằng Escape. Tiêu đề lệch 0 px. Lưu riêng rồi mới chọn chuyến và thêm vào lịch lúc 09:00.
- [Cao lầu ở Hội An, 1440 × 900, 19,76 giây](film/journey-1440.webm). Làm mới, mở đúng đoạn bữa sáng, ghi ý tưởng cá nhân và thêm vào chuyến lúc 07:30. Cả hai phiên đều kiểm lịch trống sau khi lưu riêng và đúng một hoạt động sau khi xác nhận. Ghi chú riêng không xuất hiện trong dữ liệu chuyến.

Đã xem lại hai video ở giao diện sáng, đối chiếu với ảnh chụp giao diện tối ở trên. [Lần đầu](film/before.json), menu và bảng lưu cùng dùng chuyển động 260 ms. [Sau khi điều chỉnh](film/report.json), trên cả hai khung, trình duyệt ghi nhận 180 ms cho menu giải thích, 160 ms cho bảng lưu riêng, 160 ms cho đổi màu nút và 200 ms cho nội dung chi tiết. Bảng chọn chuyến nhiều trường giữ 260 ms. Chế độ giảm chuyển động không áp dụng các giá trị mới.

| Từ lúc bấm đến khung hình kế tiếp sau khi tìm thấy phần tử, ms | Menu | Chi tiết | Mở ảnh | Mở bảng lưu | Xác nhận lưu | Chọn chuyến |
|---|---:|---:|---:|---:|---:|---:|
| 390 | 39 | 103 | 21 | 11 | 76 | 101 |
| 1440 | 31 | 111 | — | 11 | 82 | 70 |

Cột thời gian dùng `paintBound` từ `requestAnimationFrame`, đo phản hồi gần đúng. Thời lượng hiệu ứng lấy riêng từ các chuyển động đang chạy. Mỗi ô chỉ có một lần ghi hình sau chỉnh sửa, chưa đo thời điểm điểm ảnh thực sự hiện lên màn hình hay p95.

Ở khung 390, đã chặn lần tải lớp nền bản đồ đầu tiên. [Khi tải lỗi](film/map-offline.png), lối thử lại vẫn hiện. [Sau khi tải lại](film/map-restored.png), bản đồ vẽ lại và vẫn chọn Bãi Sao. Thử nghiệm mô phỏng lỗi tải riêng lớp nền.
