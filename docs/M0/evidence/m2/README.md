# M2 · Nhóm và quỹ chuyến đi

## Quyết định X06 · 22/12/2026 · mốc trước sửa fe44a89a

Phạm vi được xác nhận qua hội thoại là bản web thử nghiệm M2.

> Chủ chuyến cấp và thu hồi quyền quản lý quỹ riêng cho Editor hoặc bạn đồng hành. Người trả đề nghị, người nhận xác nhận hoặc tranh chấp. Người trả có thể hủy trước xác nhận. Tranh chấp giữ nguyên số dư, sổ cũ giữ nguyên.

Chỉ dùng dữ liệu giả trên emulator. Quyết định này không cho phép chuyển tiền, đổi sổ cũ hay bật chính sách trên môi trường thật.

## Đối soát hai bên · 22/12/2026 · 6c73e021

Chạy `src/scripts/check-m1.ps1 -Case finance` trên Node 24, JDK 21, Edge 159 mô phỏng. Tên trình chạy giữ từ M1. Dữ liệu chuyến do ca thử tạo, sáu phiên độc lập gồm hai phiên chủ chuyến, một Editor, hai bạn đồng hành và một Viewer. [Kết quả](finance/result.json) và [kịch bản](../../../../src/scripts/check-m2-finance.mjs).

| Rộng | Cờ tắt | Cờ bật |
|---|---|---|
| 1440 | [Cũ](finance/legacy-1440.png) | [Người nhận](finance/receiver-1440.png) |
| 1280 | [Cũ](finance/legacy-1280.png) | [Người nhận](finance/receiver-1280.png) |
| 768 | [Cũ](finance/legacy-768.png) | [Người nhận](finance/receiver-768.png) |
| 390 | [Cũ](finance/legacy-390.png) | [Người nhận](finance/receiver-390.png) |
| 350 | [Cũ](finance/legacy-350.png) | [Người nhận](finance/receiver-350.png) |

Cùng bốn khoản, ngân sách và ba gợi ý. Ở 390 px tối, cả ba nút tất toán trước đây trông giống nhau, kể cả khoản không thuộc người xem. Bản mới đặt đề nghị đang chờ lên đầu, giữ số tiền và hai tên gần thao tác, những dòng còn lại chỉ đọc. Mỗi bên cần hai chạm sau khi tới dòng tiền, gồm một bước xem lại. Đóng hộp thoại trở về sổ. Không tràn ngang ở năm kích thước. [Bên trả khi có tranh chấp](finance/dispute.png) và [lịch sử trên 350 px](finance/history.png). Đây là kiểm thử tự động và tự xem ảnh.

- Bốn số dư ban đầu lần lượt +1.000.000, +200.000, −500.000, −700.000 ₫. D trả A 700.000, C trả A 300.000 và B 200.000. Ba xác nhận đưa cả bốn về 0, giữ tổng chi 4 triệu và một bản ghi tất toán cũ được gieo riêng. Kiểm lịch sử cho hai bên, không trả lịch sử cho người ngoài giao dịch.
- Editor mặc định bị từ chối sửa quỹ. Chủ chuyến cấp và thu hồi riêng cho Editor và bạn đồng hành. Viewer bị từ chối. Gắn quyền với phiên bản tham gia và đời chủ chuyến. Quyền quản lý không thay quyền của hai bên. Sau thu hồi, người từng ghi thay không tự đổi người trả hoặc xóa dòng đó. Kiểm lại khi mời lại và khi số tiền thay đổi.
- 409 khi gọi đường tất toán một phía, dùng phiếu cũ hoặc bấm xác nhận lần hai bằng mã khác. Thử lại cùng mã được 200 và không đổi thêm số dư. Một ERR_FAILED do chủ động cắt phản hồi sau khi ghi, hai lần gửi chỉ có một mã. Lần đầu fixture thiếu expiresAt, tab bên trả không thấy tranh chấp sau 13 giây. Đã dùng expiresAt null đúng như lời mời thật và kiểm lại cả hai chiều.
- Cờ `TRIPMATE_TWO_PARTY_FINANCE` bật ở trình chạy demo chỉ với dự án demo-tripmate-foundation và hai emulator. Đặt off và khởi động lại để dùng hợp đồng cũ, kiểm tắt bằng đọc và ảnh. Không dùng đường cũ để tất toán trong lúc còn đề nghị. Không tự chuyển đổi dữ liệu. Mỗi đề nghị được lưu riêng, xác nhận mới tạo bút toán tương thích. Các điều chỉnh sửa/xóa khoản chung có bản trước và sau. Không cho client đọc trực tiếp các tài liệu quỹ.
- Lịch sử cá nhân 20 dòng/trang. Tối đa 40 đề nghị chưa xử lý mỗi người để giới hạn lần đọc. Đây là lựa chọn kỹ thuật cho bản thử. Chủ chuyến đọc thêm tối đa 19 tài liệu phân quyền. Tín hiệu thay đổi chỉ chứa mã, gọi lại API theo phiên. Phiên D ghi nhận 23 phản hồi tổng quan trong cả chuỗi thử gồm cả API trực tiếp. Cần đo riêng chi phí với nhóm đông.
- Chưa đủ để kết luận F06. Còn quỹ thực thu/chi, nhiều người trả một khoản, nhiều kiểu chia, hoàn một phần, giao diện điều chỉnh, số dư sau rời nhóm và khôi phục ngoại tuyến dài. Hiện người trả còn quyền có thể hủy khi người nhận rời, không tự cho người đã rời xem lại chuyến.

OpenAPI, typecheck, lint và build thành công. [Các bộ kiểm thử và đồng bộ token](finance/tests.txt) dùng cấu hình mặc định. Kiểm thử trình duyệt ở trên bật X06 riêng.
