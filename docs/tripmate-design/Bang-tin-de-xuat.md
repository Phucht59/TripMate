# Cộng đồng · Cách chọn bài và làm mới

## Phân tích

Trước thay đổi này, bộ xếp hạng trên máy chủ chỉ hoạt động với dự án giả lập. Giao diện sắp lại các bài theo thời gian, câu hỏi mới, điểm đến quan tâm và tác giả đứng trước. Giao diện chỉ nhớ bài đã xem khi người đọc chọn “Ưu tiên bài chưa xem”. Vì vậy bấm lại Cộng đồng dễ gặp cùng một nhóm tác giả, dù đã đọc gần hết.

## Quy tắc

1. Máy chủ lấy từng trang có giới hạn, lọc bài riêng tư, bài trong nhóm, tác giả bị chặn, nội dung bị gỡ và bài đã ẩn theo quyền của người đọc. Tác giả không cho phép đề xuất vẫn có thể chia sẻ bài công khai trên hồ sơ và trong Đang theo dõi.
2. Trong “Dành cho bạn”, kiểm tra nguồn ảnh và cẩm nang. Dùng tín hiệu lưu địa điểm và theo dõi tác giả trong các bài hợp lệ, mỗi loại tối đa 20 mã trong một lần đọc. Không quét toàn bộ hồ sơ. Chỉ cho điểm địa điểm đã xác định được. Điểm giảm theo tuổi bài. Câu hỏi gần đây và bài có thông tin chuyến đi được ưu tiên. Không dùng số tim toàn hệ thống để xếp hạng.
3. Trình duyệt xét thêm điểm đến quan tâm và điểm đến gắn với bài công khai mà chính người đọc đã thích trong tập đang xem. Trong sáu bài gần nhất, giảm điểm khi trùng tác giả, địa điểm, thành phố hay cẩm nang. Giữ thứ tự phần đang đọc khi nối trang. Phần đã mở không được khôi phục từ bản sao cũ của nội dung.
4. Trong phiên đã đăng nhập, ghi nhớ tối đa 180 mã bài nếu ít nhất 35% bài hiện trong 1,2 giây, trang đang hiện và không có hộp thoại che. Không gửi nhật ký này về máy chủ. Khi làm mới, hạ điểm bài đã đọc. Người dùng vẫn có thể chọn Mới nhất. Đang theo dõi giữ nguồn và thứ tự riêng.
5. Menu bài có “Vì sao có bài này?” và “Không quan tâm”. Ẩn bài có thể hoàn tác. Không dùng kế hoạch riêng, chi phí, lịch sử GPS, bưu thiếp hoặc tin nhắn để gợi ý.

## Tải mới

Nhấn lại biểu tượng Cộng đồng trên thanh điều hướng để kiểm tra đầu bảng tin, giữ tab và không tạo bước lịch sử mới. Khi còn trang tiếp theo, “Tải thêm” theo con trỏ hiện tại. Khi đã hết, “Tải bài viết mới” kiểm tra lại đầu danh sách. Nếu chưa có gì mới, giữ vị trí. Khi có bài mới, cuộn lên đầu. Bấm liên tiếp trong lúc chờ chỉ yêu cầu một lượt đọc.

## Kiểm tra

- `src/scripts/check-feed-refresh.mjs` kiểm tra thao tác trên Edge và WebKit bằng phản hồi mô phỏng. `src/scripts/check-m3-ranking.mjs` chạy trong môi trường Auth và Firestore giả lập của dự án, kiểm tra ẩn, bỏ ẩn, phân trang, quyền xem và lý do đề xuất.
- `src/apps/web/src/features/feedOrder.test.ts` và `src/services/api/test/feed-ranking.test.ts` kiểm tra sắp xếp, tín hiệu và tính ổn định.
- Dữ liệu gợi ý vẫn phụ thuộc nguồn bài hợp lệ trên mỗi trang. Khi nguồn cạn, ứng dụng thông báo đã xem hết. Việc có thêm người quay lại cần được đo sau phát hành.
