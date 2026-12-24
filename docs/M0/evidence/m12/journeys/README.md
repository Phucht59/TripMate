# Hành trình liên mốc

Ngày 24/12/2026 trên máy phát triển. Mỗi lần dùng Auth, Firestore, kho ảnh và tài khoản thử của TripMate. Mã ca trong [chỉ mục](run.json) dùng với [check-m12-journeys.ps1](../../../../../src/scripts/check-m12-journeys.ps1). Có 13 ca trả mã thoát 0, trải từ d66fbbba tới 62b2cb3b. Các ca chạy nối tiếp khi vẫn đang phát triển. Trường ref là mốc bắt đầu của từng ca, localChanges được lấy trước khi mở emulator. Có thay đổi giữa các ca và trong ca density. Kết quả này không phải một lượt trên cùng bản dựng.

## Bảy ca bổ sung

| Mã | Kịch bản | Quan sát |
|---|---|---|
| M12-J02 | [chapters-review](chapters-review.json) | Chờ cẩm nang 650 ms, chọn sáu chương xuôi và ngược, đổi 1528 → 390 → 1440 px. Focus và chỉ báo trùng ID chương. Tiêu đề cách thanh 14 px khi còn chỗ. Ba tác giả xóa cẩm nang. Sau khi nhận tín hiệu kiểm lại từ tab khác, [Hỏi đáp](withdrawn.png) nhận focus, chương bị thu hồi đã biến mất. [Tải lại đường cũ](deep-withdrawn.png) có lối quay về. |
| M7-D04 | [watch-compare](watch-compare.json) | So sánh giá và giờ theo nguồn, không suy ra giá cho nơi thiếu dữ liệu. Không cho chọn hai lần cùng một nơi. Đổi nơi thứ hai và xóa bài. [Màn 320 ban đầu](compare-before.png) bị lệch hàng do tên dài. |
| M12-J06 | [visits-pin](visits-pin.json) | Giữ riêng Cà phê Tùng, thêm vào chuyến và [xác minh ghim thử](pin.png). Giữ nguồn và tên sau tải lại. Không đưa ghi chú cá nhân vào dữ liệu nhóm. Tọa độ nhập để kiểm thử. |
| M6.2-F04 | [visits-pair](visits-pair.json) | Chọn cả hai quán, bỏ rồi hoàn tác. [Bản xem trước](pair-before.png) có ô đánh dấu nằm xa nhãn. [Tải lại lịch](restored.png) giữ hai tên chưa có ghim. Biên nhận chỉ ghi một lần. Từ chối thay nguồn. |
| M12-J08 | [tasks-linked](tasks-linked.json) | Việc nhóm không tạo bản sao đặt chỗ. [Lịch đặt riêng](personal.png) của người dự phòng chỉ xuất hiện ở chính tài khoản đó. Không có mã vé trong giao diện và dữ liệu thời gian. Bàn giao không chuyển vé. Việc phụ thuộc, quyền Viewer, vòng lặp, xung đột và tiếp quản được kiểm riêng. |
| M12-J18 | [solo-review](solo-review.json) | Một người ở [Hỏa Lò](single-before.png), một ảnh danh mục, không bài cộng đồng và tắt gợi ý. [Đã đến](arrived.png) rồi ghi riêng 35.000 đồng, tải lại, hoàn tất, đóng chuyến và lưu [tổng kết riêng](private.png). Một lần ghé, không phát sinh sổ chung, ảnh trong nháp hoặc bản chia sẻ. |
| M12-J18 | [journey-review](journey-review.json) | Bốn tài khoản. 2.124 ms từ điền từ khóa tới lưu ý tưởng riêng gồm cả chụp màn hình. Áp dụng trễ 45 phút, thử mất phản hồi, tự rời và đối soát, đóng bằng API. Rút ảnh rồi xuất bản trong emulator. Người đọc mới trên WebKit 27.2 [giữ hai điểm](independent.png) sau khi gỡ nguồn, sổ mới trống. |

## Kiểm lại E01–E14

[Ma trận gốc M6](../../m6/TRACE.md) định nghĩa tình huống. [Dữ liệu lượt mới](explore.json) chỉ giữ các kết quả kiểm tra và số đo. [32 khung](matrix.json) trên Edge 159, Firefox 159 và WebKit 27.2 không tràn ngang. Chỉ mục chạy ghi các mã chính. Bảng này bổ sung các phép kiểm trùng phạm vi, ví dụ E06 dùng cùng ca mật độ với E05. Tên ca có tiền tố explore- trong chỉ mục.

| Mã | Ca | Đã quan sát trong môi trường thử |
|---|---|---|
| E01 | matrix, after | Giao diện Khám phá, mở nơi và bài ở hai độ rộng. |
| E02 | after, recovery, density | Kayak, cao lầu, Cà phê Tùng, ha long. 0, 1 và nhiều kết quả. [Kiểm câu ghép](../../m6.2/checks/compact.json). |
| E03 | journey, after | Bài và nơi mở riêng, vị trí ảnh và liên kết sâu. |
| E04 | journey, routes | Ghim thứ hai, bài không ghim, từ chối cặp sai. |
| E05 | recovery, density | Thử lại ảnh, phóng, Escape, gỡ nguồn và chặn media. |
| E06 | density, after | Nơi thưa, vừa, dày và chọn chương. Lượt 390 px ở nhóm dày lấy 1 media lúc đầu. |
| E07 | journey, routes | Đã ghé là tự khai. Đổi đối tượng xem không mang theo nhãn. |
| E08 | routes, recovery | Hai Café, ghim đang chọn, Back, khôi phục sau lỗi bản đồ. |
| E09 | routes, journey | Viết và sửa đánh giá, báo cáo, hỏi, trả lời và giữ nháp theo địa điểm. |
| E10 | routes | Kiểm điều kiện phân phối, ghé hai ngày, sao chép và thu hồi. |
| E11 | journey, recovery | Hai dấu lưu độc lập. Thử lại khi lỗi ghi và nối mạng. |
| E12 | routes, flow, ideas | Món không tự ghim. [Lượt hồi quy](../regression/first.json) có flow ở e1ef3d9a và ideas ở 63363cd9. |
| E13 | matrix, recovery | Tối, sáng, chữ lớn, giảm chuyển động, chậm và ngoại tuyến. |
| E14 | density, timings, film | Đọc tới 105 ảnh, vị trí trước và sau Back đều 388,953125 px. [Phim và các lượt đo riêng](../README.md). |

Giới hạn phép đo gồm hiệu năng máy, bộ nhớ đệm, trình duyệt và dữ liệu tổng hợp. Tín hiệu thay đổi quyền được chủ động kích hoạt trong ca thu hồi chương. Kiểm API phía máy chủ và các hành vi sản phẩm bằng UI được ghi riêng trong kịch bản. Không có dữ liệu thật hay tự động phát hành.

## Chạy lại sau khi xem ảnh

[Ba ca kiểm lại](review.json) đều qua. [So sánh 320 px](compare-after.png) dùng hai vị trí chọn, tên đầy đủ hiện ngay bên dưới. [Đo trên 320 và 390](compare-after.json) kiểm hai nhãn giá và giờ trong mỗi cặp lệch dưới 1 px. [Thêm hai quán](pair-after.png) đặt ô đánh dấu ở đầu nhãn, vùng nhấn cao ít nhất 44 px. [Album một ảnh](single-after.png) không nhắc lại tiêu đề, giữ văn bản thay thế cùng tác giả và giấy phép.

**M12-J09** · [Trùng 45 phút](../regression/slot.json) cho 09:00 và 09:15. Mở Hôm nay sau khi sửa để kiểm tra lịch sử. [Khi thêm Ga Đà Lạt từ Đã lưu](clash.png) vào 08:00 ngày 26/12/2026, hệ thống báo trùng 60 phút. Giữa đi bộ 08:00 và bữa sáng 09:15 có 15 phút trống. Cả hai lựa chọn đều bỏ qua khe quá ngắn này. Các giờ đề nghị là 10:15 và 10:30 với giả định di chuyển 0 và 15 phút. Chọn 10:30, ghi và [kiểm lại hoạt động](saved-slot.json) sau tải lại. Đóng băng đồng hồ ở 25/12 trước khi tạo chuyến.

## Lượt bổ sung sau khi thử nhiều tài khoản

[Chỉ mục của 10 ca](extra.json) từ 0effacc8 đến d3c95008. Chín ca trả 0. Một ca phát hiện tên điều khiển không khớp chữ đang hiển thị. Có thay đổi mã giữa lúc bắt đầu và kết thúc một số ca, xem ref và endRef.

- [Đối soát](../regression/finance-version.json) kiểm tình huống số dư đã thay đổi rồi quay về đúng giá trị ban đầu. Lệnh cũ bị từ chối 409. [Sau khi tự rời](../regression/mine-version.json) kiểm 65 khoản và ba trình duyệt. [Quỹ](../regression/fund-latest.json) còn 160.000 sau góp, chi, hoàn và trả lại. [Cọc](../regression/deposit-latest.json) 200.000, trả 50.000, áp dụng 150.000 đúng một lần.
- [Sáu địa điểm](../regression/pilot.json) mỗi nơi năm kích thước. [Câu hỏi](../regression/questions.json) loại nguồn riêng khỏi thao tác hàng loạt. [Dấu chân](../regression/footprints.json) loại mốc không còn được phép và địa danh không xác định. [Cẩm nang](../regression/remix-latest.json) phát lại sau mất phản hồi, giữ bản sửa khi rút nguồn. [Thông báo](../../m10/reminders.json) kiểm tra nội dung trong và ngoài phiên có quyền.
- [Trợ năng trước](../regression/a11y-before.json) ghi 8 kết quả có lỗi cùng quy tắc label-content-name-mismatch trong 48 lượt. Mã d3c95008 dùng chữ thật trên liên kết bìa, bổ sung địa bàn cạnh tên địa điểm trong tên ghim và dùng cùng nhãn nhìn thấy cho số ảnh và thao tác thêm ý tưởng. Không thay đổi quy tắc kiểm tra.

[Ba ca kiểm lại](finish.json) ở b4c2fdc5 đều thành công. [Trợ năng sau chỉnh sửa](../regression/a11y-after.json) có 48 lượt, không còn lỗi do tên truy cập khác nhãn. [Thông báo đến việc tương ứng](../../m10/direct.json) và [kiểm lưới bốn địa điểm](../../m7/area/tablet.json) đã dùng bản mới.
