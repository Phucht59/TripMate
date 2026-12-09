# Báo cáo chốt TripMate V7.1

Ngày 09/12/2026 · Bản dựng local 4311 · **Chờ Owner UI Approval**

TripMate chuyển sang bố cục điện thoại dưới **1024 px**. Từ **1024 px**, desktop giữ thanh điều hướng ngang và bố cục hai vùng khi mở bài từ Cộng đồng. Bản 4311 sửa hai lỗi phát hiện khi rà luồng thực tế. Phép đo đối chiếu cho thấy thao tác chính vẫn gần mức của bản 4306. Theo quyết định chốt, công việc tối ưu tốc độ dừng ở đây. [Mở TripMate local](http://127.0.0.1:4311/#/community).

## Giao diện và nghiệp vụ

| Vấn đề | Thay đổi | Kết quả xác minh |
|---|---|---|
| Khi bài viết desktop mở, thanh điều hướng phía sau vẫn nhận thao tác. Bấm Explore có thể rời bài đang xem. | Lớp che vô hiệu hóa thao tác chuột và tiêu điểm trên thanh điều hướng. Trình đọc màn hình nhận hộp thoại có tên “Bài viết”. | Mở bằng Enter, đóng bằng Escape và kiểm Enter mở lại đúng bài. Nhấp vùng thanh điều hướng bị che đóng bài về Cộng đồng. Back/Forward giữ đúng bài và nháp bình luận. |
| Khi kéo cửa sổ qua mốc desktop và điện thoại, bài đang mở cần giữ đúng ngữ cảnh. | Cùng permalink dùng khung bài và bình luận hai vùng trên desktop. Chế độ điện thoại dùng bài một cột và bảng Bình luận riêng. | Chrome kéo qua 1023 px và 1024 px khi bài còn mở, rồi kiểm Bình luận và Chia sẻ ở 860 px. Composer giữ nháp khi kéo giữa 390, 800 và 1280 px. |
| Ô Góp ý cho tác giả Cẩm nang bị cắt khi nhận tiêu điểm ở mép dưới. | Khi nhận tiêu điểm, vùng cuộn đưa toàn bộ ô nhập và phần đệm vào khung nhìn. | Tái hiện bằng nhấp vào chính phần ô còn thấy. Trong viewport 1440 × 900, khung ô nhập chuyển từ vùng bị cắt ở đáy sang y=779–890 px. Kiểm gửi góp ý, quyền tác giả, cập nhật phiên bản và sao chép lịch trình độc lập. |

[Ma trận giao diện](evidence/review-visual-matrix-4311/receipt.json) · [Ảnh lỗi ô Góp ý](evidence/post-modal-guide-reveal-before-4306/guide-cut-off.png) · [Ảnh sau sửa](evidence/post-modal-guide-reveal-targeted-4311/guide-editor-visible.png) · [Ảnh Feed khi thu hẹp](evidence/post-modal-guide-reveal-targeted-4311/phone-resize-feed-860.png).

## Hồi quy trên bản 4311

| Phạm vi | Kết quả |
|---|---|
| Flutter | Analyzer sạch. 249/249 ca qua. |
| Chrome Skwasm | 69/69 ca trong một lượt ghi hình, bao gồm các hành trình A–K. |
| Chrome CanvasKit | 15/15 ca trên đường dự phòng JavaScript. |
| Giao diện | 88 ảnh ma trận. Kiểm bảy viewport từ 360 × 800 đến 1920 × 1080, chữ 200%, Light/Dark và giảm chuyển động. |
| Console và tài nguyên | Ba lượt Chrome ghi 0 lỗi trang, 0 lỗi console và 0 yêu cầu ngoài localhost. |

Các hành trình xác nhận bài viết mở đúng địa điểm và có thể thêm vào chuyến đi, Planner cập nhật theo ngày, bản sao Cẩm nang giữ phiên bản nguồn, chia sẻ mở đúng hội thoại và quyền truy cập phản ánh việc thu hồi hoặc xoá nguồn. Các ca tạo nội dung kiểm nháp tách theo tài khoản, quyền đính kèm và ảnh/video từ thiết bị. Video Chrome dung lượng 129,7 MB nằm trong ZIP bằng chứng đầy đủ đã lưu trữ. [Chi tiết hồi quy](evidence/review-integrated-4311/receipt.json) · [Receipt CanvasKit](evidence/review-js-fallback-4311/receipt.json).

## Hiệu năng đã chốt

Đo bằng Chrome 158 có giao diện, Flutter Skwasm đa luồng, viewport 1440 × 900, màn hình vật lý 1920 × 1080 ở 60 Hz, máy Ryzen 5 5500U. Trình tự đo là 4306, 4311, 4311, 4306, với cùng HTTP cache và bốn lượt cold cùng bốn lượt warm cho mỗi bản.

| Thao tác | Median p95 khoảng rAF của 4306 | Median p95 khoảng rAF của 4311 |
|---|---:|---:|
| Đổi Trips/Explore | 16,99 ms | 16,99 ms |
| Mở Feed | 17,00 ms | 17,02 ms |
| Cuộn Feed | 16,98 ms | 16,96 ms |
| Mở bài | 24,97 ms | 25,11 ms |
| Cuộn và nhập bình luận | 16,97 ms | 16,94 ms |
| Đóng bài | 16,92 ms | 17,04 ms |

Hai bản đều có bốn lượt mở bài ở nhóm gần 17 ms và bốn lượt ở nhóm gần 33 ms. Cửa sổ mở bài, nhập bình luận và đóng bài đều ghi 0 long task. Các số trong bảng là khoảng giữa callback rAF. Trace compositor riêng ghi ba sự kiện `DroppedFrame` khi mở bài ở mỗi lượt cold và warm của 4311. Đỉnh `BeginMainFrame` lần lượt là 39,1 ms và 33,3 ms. Ngân sách 16,7 ms khi mở bài vẫn chưa đạt. [Số đo từng lượt](evidence/post-modal-guide-reveal-60hz/summary.txt) · [Trace Chrome](evidence/trace-post-modal-guide-reveal-60hz/summary.txt).

## Bàn giao và giới hạn

- Gói báo cáo hiện hành chứa bốn báo cáo và 305 ảnh UI ở 10 kích thước, dung lượng 77,1 MB. [ZIP hiện hành](../TripMate-V7.1-4311-Bao-cao-va-Anh-UI.zip).
- Hồ sơ xác minh bản 4311 ghi fingerprint của 239 tệp nguồn và SHA-256 WebAssembly `ba65d8926cef618d518dfdb45ad59a26e353cfb472efd55d285d5476e639d0b2`. Bundle giải nén đã qua 4/4 ca kiểm. [Manifest](evidence/build-manifest.json) · [Kiểm bản giải nén](evidence/post-modal-guide-reveal-portable-receipt.json) · [Hướng dẫn chạy](../docs/v7.1/README.md).
- Escape có thể cần nhấn lại nếu phát đúng lúc menu tuỳ chọn bài viết đang chuyển tiêu điểm. Escape sau khi menu nhận tiêu điểm đã được kiểm trên 4311.
- Bàn giao dừng tại Owner UI Approval Boundary. Kết quả 90/100 và quyết định duyệt UI vẫn thuộc chủ dự án. Bản chạy dùng dữ liệu prototype local. Hoạt động bàn giao dừng trước backend, cloud và triển khai.
