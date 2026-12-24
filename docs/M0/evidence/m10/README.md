# M10 · Việc nhóm và chi phí

Kiểm trên dữ liệu giả trong Auth và Firestore Emulator. Dùng Edge 159 ở localhost với API dự án. Không có giao dịch ngân hàng. [Kết quả G04](audit.json) · [Báo cáo](category.png) · [Xem trước](preview.png) · [Từ chối khi tải](revoked.png).

## Báo cáo và đối soát

| Kiểm thử | Đã quan sát |
|---|---|
| 100.000 ₫ chia đều | Ba phần 33.333, 33.334 và 33.333. Sau gửi lại không ghi thêm. |
| 600.000 ₫ do A và B ứng 400.000 và 200.000 | Chia theo 3, 2, 1. Số dư 100.000, 0 và −100.000. |
| 1.000.000 ₫ theo 60% và 40% | A ứng toàn bộ và được nhận lại 400.000. Tổng 99,99% bị từ chối 422. Giao diện ghi mức thiếu hoặc vượt. |
| Phòng 1.500.000 ₫ | Giữ cọc 500.000 chưa tính chi. Áp dụng cọc, trả tiếp 1.000.000 và hoàn 200.000 còn 1.300.000. |
| Bốn hạn mức tổng 4 triệu | Chi ròng 3.880.000, còn 120.000, di chuyển vượt 150.000. Tách 10.000 đơn vị nhỏ nhất THB, tương đương 100 THB. B chi riêng 125.000 ₫, A không đọc được. |
| 20 suất | Ba tài khoản tham gia cùng 17 thành viên giả lập. Chia 100.003 thành ba phần 5.001 và 17 phần 5.000. Hạ quyền một người thành Viewer rồi gửi lại lệnh mới bị từ chối, sổ giữ nguyên. |

Ngày ghi sổ theo múi giờ chuyến. Nhóm theo người ứng và phần của tôi dùng các trang đã tải và báo khi thiếu. Tổng hạng mục lấy từ sổ theo phạm vi. CSV chỉ có phạm vi, danh mục, mã tiền và thực chi. Kiểm lại tổng và phiên bản trước khi tải. Ca mất quyền ở bước tải dùng phản hồi 403 giả lập trong trình duyệt. API phân quyền được thử độc lập.

Đã chạy các kịch bản split, deposit, limits, fund, finance, mine, together và rounds bằng scripts/check-m1.ps1. Lần chạy limits đầu vướng trùng tên tệp trên Windows. Đã tách costBreakdown.ts và chạy lại đạt. [Bộ số](../../../../src/scripts/m10-audit.mjs) chạy với TRIPMATE_NEXT=audit qua scripts/preview-m5.ps1 -Smoke.

## Chuyển dự toán cá nhân

[Đặt chỗ](convert.json) · [Xác nhận](confirm.png). Với khoản 600.000 ₫ đã gồm cọc, phải xác nhận trả đủ và chưa ghi. Thử đổi số tiền, đính ghi chú, đổi sang khoản chung và gửi bằng tài khoản khác đều thất bại. Gửi lại cùng yêu cầu trả cùng biên nhận. Lệnh mới trên đặt chỗ đã chuyển bị từ chối 409. Xóa đặt chỗ vẫn giữ khoản đã trả. Chống lặp theo nguồn đặt chỗ và mã thao tác. Chưa phát hiện tự động giao dịch gõ tay độc lập trùng với khoản đặt chỗ.

## Vòng chốt và việc nhóm

[Phản hồi và quyền trong vòng chốt](rounds.json) · [Bàn giao](tasks.json) · [Giao diện 390 px](handover.png).

- “Để nhóm chọn nơi và ngày sau” mở thẳng hộp bình chọn. Nếu chọn mời bạn sau khi tạo, ưu tiên bước chọn người nhận theo yêu cầu. Không tự gửi lời mời. Chủ chuyến có thể lấy tên từ lịch chung và ý tưởng đã có trong chuyến.
- Ngày bận ưu tiên cao nhất. Sáu phiếu có thể đi vẫn cho kết quả 0 người rảnh. Không lấy số tiền cá nhân từ sổ hay khoảng chi riêng. Thông tin vừa sức hoặc quá cao do từng người tự đánh dấu, mặc định bỏ qua. Chỉ người trong vòng đã đóng được thấy xu hướng, khi danh sách ban đầu còn nguyên và mỗi phía có ít nhất ba phiếu. Thử rút quyền một người làm ẩn kết quả. Tính năng này chưa thay chính sách sản phẩm chính thức.
- Người được phân công đề nghị bàn giao cho người nhận thay do chủ chuyến hoặc Editor đặt. Phải nhận mới chuyển. Khi mất quyền, người dự phòng được tiếp quản. Quyền gắn với lần tham gia. Một việc có một việc cần hoàn tất trước. Chặn vòng lặp và giới hạn kiểm tra chuỗi ở 20 liên kết. Không cho mở lại việc trước nếu còn việc sau đã hoàn tất.
- Đã chạy lại rounds, ideas, bộ kiểm thử ngày và mức chi, kịch bản tasks qua API và Edge. Ca đầu chọn nhầm cả dòng mô tả phụ thuộc. Ca sau đợi nút đã có sẵn trước khi yêu cầu chuyển hoàn tất. Đã sửa để chờ phản hồi máy chủ và đọc lại dữ liệu. Kiểm thử thành công với trạng thái lỗi thời 409, Viewer 404, người khác 403.
- Còn cần kiểm tra lấy phương án trực tiếp từ bài và cẩm nang, đường dẫn việc tới đặt chỗ riêng, gộp nhắc theo cài đặt, và chống trùng khi cùng nguồn được nhập lại qua ghi nhanh độc lập.

## G03 · Khoản đặt chỗ và ghi nhanh trùng số tiền

Lượt sau effa1db7. Giữ khóa theo nguồn đặt chỗ và mã thao tác. Thêm bước rà soát nếu đã ghi một khoản đặt chỗ riêng cùng số tiền, cùng loại tiền trong cùng chuyến và cùng tài khoản, kể cả sau khi bỏ đặt chỗ. Nếu nhập tay trước, khi chuyển dự toán cũng kiểm tra sổ riêng. Không suy ra hai khoản cùng giá chắc chắn là một. Hai lần nhập tay độc lập vẫn được phép. Không đọc sổ của thành viên khác. Không tìm gần đúng từ nội dung ghi chú.

- [Đặt chỗ trước](duplicate.json) · [Ghi nhanh ở 320 px](quick-warning.png). Thử 600.000 ₫, bỏ đặt chỗ rồi ghi nhanh cùng tiền. API trả 409 cho cả khoản riêng chờ đồng bộ và ghi nhanh. Chưa xác nhận thì sổ giữ 600.000. Xác nhận một khoản khác thì tổng 1.200.000. Gửi lại cùng mã trả cùng biên nhận. Thử mang cờ xác nhận riêng sang sổ chung bị từ chối 422. Lượt đầu kiểm giao diện chọn nhầm ô amount ẩn thay cho ô hiển thị VND. Đã sửa kịch bản để chọn theo nhãn và chạy lại.
- [Nhập tay trước](manual.json) · [Xác nhận trong đặt chỗ](booking-warning.png). Không đánh dấu chuyển dự toán sau lần từ chối. Chỉ người sở hữu được xác nhận khoản khác. Ca offline độc lập qua mất phản hồi, hết hạn và thu hồi. Chưa thử nút xử lý trùng trong hàng chờ qua giao diện.
- Trong src, chạy TRIPMATE_NEXT=booking và TRIPMATE_STAGE lần lượt là duplicate, manual qua preview-m5.ps1 -Smoke. Khi cần quay lui, trả giao diện và API về cùng mốc, giữ nguyên biên nhận. Trường fromBooking nội bộ chỉ đánh dấu khoản chuyển mới, không có mã vé và không đổi lịch sử. Khi tổng riêng đủ lớn, kiểm tra tối đa một kết quả khớp trong giao dịch. Chỉ mục và chi phí thực chưa đo. Không thể nhận diện khoản cũ chưa được gắn nguồn hoặc giao dịch độc lập không có dấu liên hệ. Khoản gắn hoạt động trong sổ chung cần đối chiếu riêng.

## Kiểm lại trước bàn giao M12

- **M10-G01** · [Vòng chốt](../m12/regression/rounds.json) nhận phương án từ nơi, bài và cẩm nang đã lưu còn quyền. Chỉ nhận tên nơi công khai. [Bàn giao](../m12/journeys/tasks-linked.json) không đổi quyền đọc vé hoặc ảnh cá nhân. Mở chi tiết thời gian riêng theo hoạt động liên kết.
- **M10-G02** · Ở c00eeede đã có kiểm tra số tiền và tư cách tham gia nhưng có thể khôi phục số tiền cũ bằng một lần sửa khác. Từ 62b2cb3b, mỗi lần ghi sổ chung, sửa, xóa, dùng cọc hoặc hoàn chi cập nhật phiên bản theo người ứng, người được chia và loại tiền. Xét cả người cũ và mới khi sửa. Đề nghị cân đối nợ lưu phiên bản của hai bên. Sổ riêng, các thay đổi về ngân sách, đóng và trả quỹ không sửa mốc này. Quyền và số dư vẫn kiểm lại trong giao dịch. Có thể phải đề nghị lại khi cùng người có khoản chi khác bằng cùng loại tiền, kể cả khi tổng không đổi. Chọn cách này để tránh xác nhận trên dữ liệu đã bị chỉnh. Không thay đổi giao dịch hoàn tất.
- [Ca trong chuyến](../m12/regression/finance-version.json) đổi 200.000 → 160.000 → 200.000 rồi xác nhận phiên bản cũ nhận 409. Xóa sau đó để kiểm lại ba sự kiện điều chỉnh. [Ca tự rời](../m12/regression/mine-version.json) thêm và xóa một khoản 60.000 có liên quan người nhận. Số dư người trả vẫn âm 100.000. Xác nhận cũ nhận 409. Hủy, đề nghị lại, hai phiên xác nhận nhận 200 và 409. Sau đó trả 50.000 tiền dư quỹ. USD giữ nguyên. Thử 65 khoản với phân trang 20, 20, 20, 5 và đối soát ngay trang cuối. Người bị chặn, bị gỡ và Viewer không mở được mục riêng.
- **M10-G03** · [Nhắc trong sổ chung](../m12/regression/pending-notice.png) chỉ lấy danh sách đề nghị liên quan người đang xem từ bản tổng quan có quyền. Không thêm truy vấn, không đưa tên người hay số tiền vào địa chỉ, không kèm ghi chú. Chạm để đi đúng khoản, không tự xác nhận. Danh sách cập nhật sau tranh chấp và hủy. Không có thông báo đẩy ra ngoài. [Cảnh báo ghi nhanh](../m12/regression/quick-after.png) hiện trọn ở 350 px. Đổi danh mục hủy lần chấp thuận cũ. [Cọc](../m12/regression/deposit.json) và [chia nâng cao](../m12/regression/split-review.json) kiểm cả giao dịch cùng giá trị thực sự khác.
- Những trường nội bộ chargeRevisions ở financial/current và chargeVersion ở pendingTransfers vắng trên sổ cũ được đọc theo mốc ban đầu. Mỗi lần cập nhật chỉ thay phiên bản có liên quan trong giao dịch có sẵn. Không cần đọc thêm tài liệu ngoài sổ khi kiểm phiên bản. Không chạy chuyển đổi, không xóa dấu vết. Trước khi lùi phiên bản API phải dừng ghi đối soát trong môi trường thử và kiểm tra lại các đề nghị còn chờ để tránh bỏ qua điều kiện mới. Chỉ mục thêm trong [firestore.indexes.json](../../../../src/firebase/firestore.indexes.json) dùng cho khoản cùng giá trị có liên kết hoạt động. Cần xác minh trạng thái và chi phí trên môi trường được phép trước khi phát hành.

### Nhắc việc

[Thử bàn giao](reminders.json) · [Nhắc theo thiết bị](task-before.png) · [Chi tiết giờ đặt sau sửa](booking-task.png). Dùng cùng thông báo theo chuyến và mã việc. Một lời nhắc cho người nhận thay, hai việc cho người phụ trách, Editor ngoài việc và Viewer đều không nhận. Không thêm quyền xem đặt chỗ. Tùy chọn ẩn nhắc trong Thông báo → Lịch trình được lưu theo tài khoản trên thiết bị, không đánh dấu đã đọc. Phiên cũ vẫn có thể mở danh sách việc. Từ 062b622e thông báo còn quyền có thêm taskId tùy chọn để chuyển thẳng tới đúng việc. Máy chủ đọc lại tư cách thành viên trước khi trả liên kết và khi mở chi tiết.

### Mở việc từ thông báo

[Trước](task-before.png) · [sau](task-after.png) · [chi tiết](direct.png) · [kết quả](direct.json). Ca tasks-linked trên Edge 390 px mở lời đề nghị bàn giao tới đúng việc, bỏ bước tìm lại trong danh sách. Dùng trường taskId tùy chọn, kiểm quyền ở đầu nhận. Một đề nghị, hai nhắc hạn, người ngoài và Viewer không nhận. Người đang xem chỉ thấy đặt chỗ của chính mình. Không chuyển mã vé khi nhận thay.
