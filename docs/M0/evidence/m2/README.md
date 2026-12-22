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

## T16 · Hẹn ngày và bình chọn · 22/12/2026 · c578ae9b

Dùng `src/scripts/check-m1.ps1 -Case rounds` với dữ liệu giả và chín phiên Edge 159 mô phỏng. [Kịch bản](../../../../src/scripts/check-m2-rounds.mjs) · [Kết quả](rounds/result.json) · [Thử khoảng ngày](../../../../src/services/api/test/rounds.test.ts).

[Chưa có vòng](rounds/empty.png) → [soạn nháp](rounds/draft.png) → [trả lời riêng](rounds/mine.png) → [xem trước ngày](rounds/preview.png) → [kết quả tải lại](rounds/final.png). Từ Lịch trình mở một hộp thoại. Người tham gia chọn bỏ phiếu, nhập lựa chọn, khoảng rảnh và gửi. Quay lại giữ nguyên chuyến. Người chưa có thông tin chỉ thấy cách mở vòng và lối vào lịch sử. Không tự điền giả ngày rảnh.

| Rộng | Lần đầu | Đã chỉnh |
|---|---|---|
| 1440 | [Trước](rounds-first/vote-1440.png) | [Sau](rounds/vote-1440.png) |
| 1280 | [Trước](rounds-first/vote-1280.png) | [Sau](rounds/vote-1280.png) |
| 768 | [Trước](rounds-first/vote-768.png) | [Sau](rounds/vote-768.png) |
| 390 | [Trước](rounds-first/vote-390.png) | [Sau](rounds/vote-390.png) |
| 350 | [Trước](rounds-first/vote-350.png) | [Sau](rounds/vote-350.png) |

Cùng nhóm và nội dung, giờ hết hạn tương đối thay đổi theo lần chạy. Lần đầu nút đổi phiếu chìm vào nền do kế thừa định dạng thanh công cụ. Đã tách hộp thoại, đo lại nút 5,28 trên nền sáng và 7,98 trong chế độ tối 390 px. Đổi thanh phiếu sang màu nhấn cam, dùng ngày/tháng/năm trên giao diện tiếng Việt. Năm cấu hình không tràn ngang. Chưa thử với người dùng thật.

- Chủ chuyến chọn chốt điểm đến hoặc thêm hoạt động vào Ý tưởng. Tạo chuyến sơ bộ bằng nhãn “Chưa chốt điểm đến” để tương thích hợp đồng. Có chọn một hoặc nhiều, cho phép thêm phương án, giờ đóng, hủy và tạo vòng mới. Trạng thái hết hạn được tính khi đọc/ghi ở server. Danh sách đủ điều kiện được chụp lúc mở vòng. Thay quyền, rời hoặc tham gia lại sẽ không khôi phục phiếu cũ, người mới chờ vòng sau.
- Sáu người, năm phản hồi. Lan chưa trả lời. Phiếu 2/5, 2/5, 1/5. Khoảng tốt nhất 26–27/12/2026 có 3/6 người. Chủ chuyến phải giải thích khi hòa hoặc chưa đủ người. Kiểm chọn sai, thiếu lý do, phiên bản lịch cũ, đổi phiếu đồng thời, hạn đã qua, rút quyền, mời lại, thông báo nội bộ và chốt lại. Một lần chốt dời hoạt động ngày 1 về 26/12. Vòng hoạt động có hai yêu cầu đồng thời, đúng một ý tưởng ở phiên bản 4. Thử lại cùng mã không ghi thêm. Lịch sử có hai vòng chốt và một vòng hủy.
- Không công bố ngân sách kể cả tổng. API chỉ trả khoảng chi và lịch rảnh/bận đã nhập của chính người đọc, trả số người phù hợp từng khoảng và tên người chưa trả lời. Số tổng hợp nhóm ít người vẫn có thể gợi ý ai rảnh. Không đưa chi tiết vào thông báo. Vòng mới không kế thừa phiếu cũ.
- Tối đa 90 ngày tìm kiếm, chuyến 1–14 ngày, 2–12 phương án, mỗi người tối đa 12 khoảng rảnh và 12 khoảng bận. Đây là giới hạn triển khai thử. Khi mở hộp thoại, một lượt đọc cần danh sách quyền, kiểm chặn với chủ chuyến, tối đa 20 phiếu hiện hành và tên người chưa trả lời. Dùng tín hiệu trên chuyến, chờ 230 ms rồi đọc lại. Cần đo chi phí nhóm đông. Chưa tự ghi lịch ngoài hoặc gửi thật.
- Cờ `TRIPMATE_GROUP_ROUNDS=off` tắt API và cửa vào trên chuyến khi tải lại. Bản lịch đã chốt vẫn đọc được theo cấu trúc cũ. Không tự hoàn tác lịch. Cần kiểm thêm đổi chủ giữa vòng, dời lịch có mốc giờ khóa và mất mạng dài trước nghiệm thu chung.

[173 kiểm thử và đồng bộ token](rounds/tests.txt) đã qua, cùng OpenAPI, lint, typecheck và build.
