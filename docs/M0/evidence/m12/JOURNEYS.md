# Đối chiếu 18 hành trình M6.1–M12

Ngày 24/12/2026 · [Mở bản chạy](TRY.md) · [Bảng tính năng](TRACE.md) · [Các lượt T01–T26](regression/README.md) · [Các lượt E01–E14 và liên mốc](journeys/README.md)

Bảng tổng hợp theo hành vi. Mỗi dòng có thể dùng nhiều ca độc lập trên các bản khác nhau. Thử bằng trình duyệt và API với Auth, Firestore và dữ liệu mẫu trên máy. Các mốc thời gian, số tiền, vị trí, lịch và vai trò là giả lập. Có kiểm API riêng để xác minh dữ liệu sau thao tác, dựng xung đột và thử quyền. Không dùng số dòng trong bảng làm số test.

| Mã | Đã thực hiện | Kết quả quan sát và bằng chứng |
|---|---|---|
| J01 | Bãi Sao · bấm gần Lưu, mở ảnh, chọn ghim, đổi trạng thái lưu, chạm và dùng phím | [Vùng bấm](../m6.1/gestures/report.json) đã tách. Khoảng dưới Lưu không mở bản đồ. [Lỗi gốc](../m6.1/before/report.json). |
| J02 | Hạ Long · sáu chương, xuôi và ngược, mục cuối, đổi khung, gỡ nguồn | [Chỉ báo, tiêu đề và focus](journeys/chapters-review.json) khớp. Khi cẩm nang không còn, chuyển sang Hỏi đáp. [Mở lại liên kết cũ](journeys/deep-withdrawn.png). |
| J03 | Nơi, bài ở ảnh 3, đoạn cao lầu, thảo luận, quay lại | [Vị trí đọc](../m7/reading/report.json) được giữ ở 321 px. [Đúng đoạn ở Hội An](../m6.1/after/cao-1440.png). [Phân biệt các đường mở](journeys/explore.json). |
| J04 | Tìm nhanh, đổi từ, lọc, bỏ lọc và tìm trong vùng | [11 truy vấn chính](../m6.2/checks/compact.json) có kết quả mục tiêu đứng đầu. [Bản đồ](../m7/area/report.json) chỉ đổi vùng khi áp dụng. [Lỗi nguồn](../m7/outage/report.json). Không xác minh nền bản đồ ngoài máy. |
| J05 | Lưu nơi và bài, thêm một hoặc nhiều, trùng, thử lại | [Thêm đơn](../m6.2/checks/origin.json), [hàng loạt](../m6.2/checks/batch.json), [Đã lưu](regression/shelf.json) và [ý tưởng](regression/ideas.json). Cho phép lần ghé lặp chủ ý, từ chối trùng ngoài ý muốn. |
| J06 | Chọn Tùng, giữ riêng, đưa vào chuyến, gắn ghim, chọn cả Tùng và Là Việt | [Một quán](journeys/visits-pin.json) giữ nguồn, tên và tách ghi chú cá nhân. [Hai quán](journeys/visits-pair.json) giữ riêng từng ý định sau hoàn tác. Vị trí do người thử nhập. |
| J07 | Chưa có ngày, năm người bầu, hòa, quá hạn, hai phiên cùng chốt | [Phiếu 2/2/1](regression/rounds.json). Thiếu lý do trả 422, chốt đồng thời trả 200 và 409. Chỉ lưu một kết quả. |
| J08 | Mời, đổi vai trò, thu hồi quyền quản quỹ, liên kết việc với đặt chỗ, rời nhóm | [Chat và chuyến](regression/members.json) có quyền độc lập. [Thu hồi ủy quyền](regression/finance-version.json), [bàn giao](journeys/tasks-linked.json) không chuyển vé riêng. |
| J09 | Trùng 08:00 và 08:15 rồi đổi sang 09:15, thêm từ Đã lưu, thử giới hạn | [45 phút](regression/slot.json). [60 phút](journeys/saved-slot.json) bỏ qua khoảng trống ngắn trước bữa sáng. [Ràng buộc](regression/constraints.json) và [chặng](regression/routecheck.json). |
| J10 | Trễ 45 phút, vé khóa, mưa, đổi phương án, sửa từ phiên khác, hoàn tác | [Độ trễ](../m8/delay/report.json), [dự phòng](../m8/alternative/report.json), [điều chỉnh](../m8/adjust/report.json). Giữ khóa, yêu cầu xem lại lịch cũ. [Hôm nay](regression/together.json) đọc lại dữ liệu. |
| J11 | Trước, trong, sau chuyến, nhiều chuyến, nửa đêm, đổi múi giờ và từ chối GPS | [Thời điểm tải](regression/phases.json), [Tokyo](regression/midnight.json), [chặng qua đêm](../m9/overnight/report.json). Khi từ chối vị trí có thể nhập điểm xuất phát. Không truyền tọa độ. |
| J12 | Ngắt kết nối sau ghi, mở lại, thử lại, hết hạn, chặn và đổi tài khoản | [Lượt đầu](regression/offline.json), [khôi phục lần ghé](journeys/journey-review.json). Một lần ghé sau nối lại. [Lịch sử thử đặt chỗ](regression/README.md). |
| J13 | Góp quỹ, chi chung và riêng, chia, cọc, hoàn, người đến sau, ngoại tệ | [Kiểm toán](../m10/audit.json) thử nhóm tới 20 người. Trên dự toán 4 triệu, chi chung 3.880.000 VND, còn 120.000 VND. 10.000 THB và khoản riêng 125.000 VND được tách. [Quỹ](regression/fund.json) · [cọc](regression/deposit.json) · [chia](regression/split-review.json). |
| J14 | Người trả hủy, người nhận tranh chấp, hai phiên xác nhận, tự rời, bị gỡ, chặn, Viewer | [Hai phiên](regression/finance-version.json) trả 200/409, phát lại biên nhận không ghi lần hai. [Đối soát riêng](regression/mine-version.json) duyệt 65 khoản, chặn và Viewer trả 404. Không mở quyền lịch và sổ chung. |
| J15 | Xem một ảnh, cuộn 105 ảnh cộng đồng, thu hồi khi làm tổng kết | [Một ảnh](journeys/single-after.png), [mật độ cao](matrix/density.json), [quyền](regression/consent.json) và [xuất lại](journeys/journey-review.json). Gỡ ảnh khỏi bản mới khi mất quyền. Không tự chia sẻ. |
| J16 | Kiểm điều kiện phân phối, sao chép một điểm, một ngày, nhiều điểm, gỡ nguồn | [Điều kiện](journeys/explore.json), [sao chép](regression/remix.json) và [rút quyền](regression/access.json). Bản sao hợp lệ vẫn sửa được. Thử lại không nhân đôi. |
| J17 | Năm tác vụ, nguồn sai hoặc cũ, quyền sổ, tắt trợ lý | [Gợi ý](suggest.json), [quyền xem](audit.json), [tắt](journeys/solo-review.json). Chỉ dùng quy tắc và bộ tích hợp mô phỏng có nhãn. Xem trước và xác nhận mới ghi. |
| J18 | Một người đi riêng và nhóm đi từ tìm món tới cẩm nang cho người khác | [Đi một mình](journeys/solo-review.json) giữ riêng 35.000 đồng. [Bốn tài khoản](journeys/journey-review.json) có chốt, sửa lịch, ghi lại sau mất phản hồi, rời nhóm, đối soát, rút ảnh và đóng chuyến. Tài khoản mới ở WebKit giữ hai điểm, sổ trống sau khi gỡ nguồn. |

Các bước kiểm quyền nhạy cảm cần đọc cùng [hồ sơ M10](../m10/README.md) và [M11](../m11/README.md). Không suy từ kết quả phòng thử sang kết quả người dùng thật, mức phí hoặc khả năng phát hành.
