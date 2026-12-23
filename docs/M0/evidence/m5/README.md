# M5 · Kiểm tra tích hợp và khôi phục

## T25 · 23/12/2026 · 6550476b

[Ba phiên Edge](handoff/result.json) trên bản build device-review cùng Hono, Auth và Firestore Emulator. Chạy từ src với ./scripts/check-m1.ps1 -Case handoff. Một lần chạy từ đầu đến cuối. Không dùng các ảnh chụp làm đầu vào. Chỉ dùng tài khoản thử và ảnh có sẵn trong danh mục. Các lời mời, chia sẻ, xuất bản chỉ diễn ra trong emulator. Kho cục bộ riêng ghi WebP lên đĩa qua HTTPS loopback, cấp vé một lần trong 120 giây. Hono kiểm tra nội dung khi lưu rồi kiểm quyền khi đọc. Không gọi Supabase từ xa. Chưa chứng minh độ sẵn sàng hay chính sách bucket của môi trường phát hành.

1. Linh đọc [bài gắn Hồ Xuân Hương](handoff/feed.png) của Minh. Lập chuyến, Minh chưa tham gia bị từ chối, nhận lời mời, đề xuất đúng ID bài và hồ. Linh chấp nhận. [Hôm nay sau reload](handoff/today.png) mở đúng điểm hẹn 08:00 ngày 26/12.
2. [Sổ nhóm](handoff/balance.png) có một khoản 125.000 ₫. Minh đề nghị trả 62.500 ₫, Linh xác nhận, hết khoản phải trả. Hai người tự đánh dấu ghé. Lần đầu chỉ Minh đánh dấu, danh sách địa điểm cá nhân của Linh chưa có hồ như mong đợi.
3. Minh thêm ảnh và ghi chú riêng, tải lại, sau đó cho phép dùng ảnh trong tổng kết. [Album](handoff/album.png) chuyển 0 → 1 ảnh, không hiện ngày. Người ngoài nhận 404. Linh đóng chuyến, chọn ảnh, lưu [nháp tổng kết](handoff/recap.png) rồi chia sẻ cho nhóm.
4. Linh [xem trước](handoff/preview.png) và xuất bản [cẩm nang](handoff/guide.png) từ chuyến, không có ghi chú riêng, định danh ảnh cá nhân hay chi phí. Mai mở [bản sao dự kiến](handoff/copy.png), xác nhận và tải lại [lịch mới do Mai làm chủ](handoff/independent.png) ngày 27/02/2027, dẫn về phiên bản 1. Mai vẫn không được đọc chuyến gốc. Minh chuyển ảnh về riêng tư, tổng kết nhóm còn 0 ảnh, lịch độc lập không đổi.

Phối hợp giao diện và API qua các phiên đã đăng nhập. Tạo bài, chuyến, mời, đề xuất, chấp nhận, ghi chi, đối soát, đánh dấu ghé, đổi quyền và đóng chuyến đi qua API. Feed, Hôm nay, xem sổ, tải và đọc lại ảnh, album, tổng kết, xuất bản cẩm nang, sao chép và đọc lại lịch dùng giao diện.
