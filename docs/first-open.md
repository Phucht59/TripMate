# TripMate Beta 2 · Tốc độ mở lần đầu

Ngày 12/12/2026 · Mốc trước `609fd9c` · Nhánh cục bộ `codex/first-open`

## Kết quả

Mỗi bên chạy 3 phiên Edge mới. Bảng dùng trung vị thời gian từ sự kiện click đến lần requestAnimationFrame đầu tiên thấy hộp thoại mở hoặc thấy dòng dữ liệu trong DOM. Cột cuối dùng khoảng cách lớn nhất giữa hai khung trong toàn bộ 3 phiên của mỗi bên.

| Thao tác | Trước (ms) | Sau (ms) | Giảm | Khoảng cách lớn nhất (ms) |
|---|---:|---:|---:|---:|
| Mở Thông báo từ Cộng đồng | 407,4 | 93,1 | 77% | 90,1 → 20,9 |
| Có dòng thông báo đầu tiên | 460,4 | 149,9 | 67% | Cùng lần mở ở trên |
| Ghi nhanh từ Chi phí | 55,2 | 23,3 | 58% | 62,4 → 20,9 |
| Ghi chi phí từ Hôm nay | 24,7 | 15,8 | 36% | 34,7 → 13,9 |

Sau sửa, thời gian mở Thông báo dao động 80,5–126,7 ms và Ghi nhanh 23,1–23,3 ms. Cả 9 lần mở đều không ghi nhận khoảng cách trên 33,4 ms. Trước đó, 4 phiên độc lập trên bản đã tối ưu trước khi sửa menu WebKit cũng không vượt ngưỡng này. Một bản thử nghiệm sớm hơn từng có đỉnh 110,8 ms khi mở Chi phí. Chưa xác định được nguyên nhân riêng của lần đó.

## Đối chiếu với phép đo chuyển động cũ

Một lượt mỗi bản với Edge và Chrome DevTools Protocol. Kịch bản này đã thao tác thanh bên, cuộn và mở trình soạn thảo trước khi đo. Tách riêng khỏi các phiên mới ở trên.

| Hành động | Khoảng cách lớn nhất (ms) | P95 (ms) | Số khoảng trên 33,4 ms |
|---|---:|---:|---:|
| Mở Thông báo | 83,3 → 20,8 | 7,2 → 7,3 | 1 → 0 |
| Mở Ghi nhanh | 62,4 → 27,8 | 7,2 → 7,1 | 2 → 0 |

Khi mở Thông báo, sự kiện GPU RasterDecoderImpl::DoEndRasterCHROMIUM::Flush dài nhất trước sửa mất 83,9 ms. Sau sửa không có sự kiện cùng tên vượt ngưỡng thu thập 2,5 ms. Khi mở Ghi nhanh, Layout dài nhất giảm từ 30,5 xuống 9,9 ms và EventDispatch từ 57,4 xuống 23,0 ms. Các sự kiện có thể lồng nhau. Không cộng các thời lượng này. Thao tác thanh bên và mở trình soạn thảo vẫn có một khoảng trên 33,4 ms mỗi thao tác trong phép đo đối chiếu.

## Thay đổi

- Tách phần thông báo khỏi mã tin nhắn, bỏ bước chờ tải cả nhóm màn hình khi bấm. Giữ nguyên vị trí bảng tin. Bảng thông báo trượt nhẹ 14 px trong 170 ms nếu người dùng cho phép chuyển động. Nền đặc, đường phân cách mảnh, chấm chưa đọc và nút đánh dấu đã đọc có nhãn trợ năng.
- Tách trạng thái mở biểu mẫu khỏi trang Chi phí và Hôm nay. Đặt con trỏ ngay vào ô số tiền, giữ ô đứng yên. Chỉ khởi tạo tùy chọn nâng cao và truy vấn lại nhóm khi mở rộng lần đầu. Giữ dữ liệu sau khi thu gọn. Khi sửa khoản chi, tạo sẵn các trường hiện có.
- Sửa menu trên WebKit để chuyển tiêu điểm tạm thời về vùng chính không làm mất cú bấm Sửa. Bấm ra ngoài vẫn đóng menu.
- Mã JavaScript chính sau build tăng từ 131,89 lên 133,60 kB gzip do nạp sẵn phần thông báo. Không thêm thư viện hay hiệu ứng kính.

## Điều kiện đo và kiểm tra

Windows, Edge headless, Vite cục bộ, Firebase Emulator và API demo. Mỗi phiên đăng nhập mới, tải từng đường dẫn, chờ mạng rảnh và font sẵn sàng. Thứ tự là /community ở 1440 × 900, /trips/:id/expenses và /today ở 390 × 844, DPR 1, giao diện tối. Hôm nay dùng cùng trình duyệt sau Chi phí. Theo dõi ít nhất 750 ms sau khi nội dung xuất hiện. Đây là thời gian thấy trạng thái trong DOM, chưa bao gồm toàn bộ hoạt ảnh, bàn phím thiết bị hay độ trễ màn hình thật. Chưa đo trên iPhone, Android vật lý hoặc production.

- Chạy `node scripts/check-first-open.mjs <thư-mục> 3` với TRIPMATE_AUDIT_FIXTURE trỏ tới fixture demo nội bộ và TRIPMATE_TEST_WEB_URL trỏ tới Vite trên 127.0.0.1. Dùng cổng 4174 cho mốc trước, 4173 cho bản mới.
- Đối chiếu bằng `node scripts/check-travel-motion.mjs <thư-mục>`. Trong ZIP, baseline và verified chứa hai mẫu 3 phiên, final chứa 4 phiên bổ sung. before và trace chứa dữ liệu đối chiếu theo microgiây.
- `node scripts/check-quick-expense.mjs <thư-mục> <trình-duyệt>` kiểm tra ở giao diện sáng, giảm chuyển động, 320 × 700 và 1440 × 900. Các phản hồi lưu 503 và thành công được mô phỏng cục bộ. Kiểm tra định dạng VND, giữ mã thao tác khi thử lại, chia nhóm, ghi chú, đổi kích thước, sửa và lọc thông báo trên msedge, chrome, firefox, webkit.
- Build, lint, hai kiểm thử web với cấu hình mặc định, kiểm tra chuyển động, thao tác, bố cục và responsive đều đạt. Nếu bật đăng nhập bằng emulator cho kiểm thử kết xuất máy chủ, màn hình ban đầu ở trạng thái chờ xác thực. Kiểm thử web mặc định chạy riêng, trình duyệt dùng phiên đăng nhập demo.
