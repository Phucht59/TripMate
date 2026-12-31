# QA96 · Kiểm tra sau khi ghép các thay đổi

Bản gốc 89353001, dữ liệu thử dựng lại từ seed ở từng đợt. Phần bổ sung ngày 01/01/2027, Edge 159.0.4402.78 với React 19.2, React Router 7.18.7, Vite 8.4.2 và Firebase Admin 13.4. Các tài liệu dưới đây dùng để chọn trường hợp cần thử. Kết luận cho TripMate dựa trên kết quả ứng dụng trong máy giả lập. [Nhật ký trước khi chọn phương án và nguồn tham khảo của các vòng đầu](experiments.md).

- B02, B05, B08. [Tài liệu giao dịch Firestore](https://firebase.google.com/docs/firestore/manage-data/transactions) nêu khả năng chạy lại hàm giao dịch khi có thay đổi đồng thời. Kiểm riêng việc trình duyệt gửi lại sau khi API đã ghi bằng biên nhận, ID và thay đổi trong kho. Không suy ra chống trùng chỉ từ việc dùng giao dịch. Kiểm lại tác vụ lập chỉ mục lần hai, kết quả phải là bỏ qua.
- B09. [Quy ước nhập ngày của trình duyệt](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date) phân biệt giá trị ngày với cách hiển thị địa phương. Tại ranh giới năm, đối chiếu giá trị ngày và lịch sau ghi ở múi giờ khác. Đây không phải phép kiểm mọi lịch của từng hệ điều hành.
- B10. [Kích thước ảnh và thời điểm tải](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img) giải thích vì sao phải kiểm độ ổn định trước và sau lúc ảnh có dữ liệu. Kiểm lại bằng ảnh đến trễ. Trong Final-catalog/grid, bốn khung có 40 đích và 10 ảnh có nguồn mỗi khung. Ở lần chụp mốc đo, dung lượng thân phản hồi ảnh danh mục quan sát được là 143.808 byte tại 320, 264.398 tại 390, 646.434 tại 768 và 1536. Chỉ tính ảnh đi qua trình duyệt đến mốc đó, không dùng làm dung lượng toàn trang. Tệp two-dozen.json xác nhận thêm hai lô đúng 12 phần tử. Tệp older-last.json ghi thứ tự trả ngược trong lúc thay câu tìm.
- B11. [Thời điểm chạy useLayoutEffect](https://react.dev/reference/react/useLayoutEffect) trước lần vẽ kế tiếp phù hợp với việc phục hồi tiêu điểm đồng bộ ngắn, có thể làm chậm vẽ nếu dùng cho tác vụ dài. Chỉ khôi phục nếu đúng chuyến và người dùng chưa chuyển tiêu điểm đi nơi khác. TD3 là 16 lượt kiểm ở độ trễ chủ động. Không quy lần cuộn đơn lẻ trong INT3 cho nguyên nhân chưa chứng minh.
- B12. [Sự kiện storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) phụ thuộc loại kho, cửa sổ và ngữ cảnh. Hai tab phải cùng thấy một phiên bản trước khi sửa để thật sự kiểm xung đột. Kiểm nháp cục bộ qua TAB2 và DR3, không suy ra có đồng bộ đa thiết bị.

## Ngoài 96 mã

| Mã | Phát hiện và xử lý | Kiểm lại |
|---|---|---|
| NEW-001 | 768 px thu danh sách sau khi nhả tay, trước click, làm mở nhầm hồ. Giữ mục tiêu đến khi nhận đúng lệnh. | M0/tap-trace → M2/gestures |
| NEW-002 | Lật ảnh làm nội dung chi tiết vượt vùng nhìn. Hai mặt cùng tham gia tính chiều cao. | INT1/Q06matrix → PH4/photos |
| NEW-003 | Esc lọt từ trình sửa sang hộp mới mở, mất bước xác nhận. Xử lý đúng lớp. | INT2/esc-before → ED3/edits |
| NEW-004 | Khung 320 px phóng chữ 125% tràn 7 px do ô chọn trong suốt 57 px trong nút 44 px. Bỏ phần đệm thừa. | NAV1 → NAV2, 15 tổ hợp |
| NEW-005 | Điểm đầu mẫu nằm ngoài danh sách chặng nên lọt qua kiểm tra thành phố khi gửi dữ liệu cũ. Kiểm đồng nhất tại API. | INT3/mismatch → SX3/search |
| NEW-006 | Kiểm lại quyền khi chuyển chuyến làm mất tiêu điểm. Đã sửa. Từng thấy cuộn 242 px một lần, chưa chứng minh đó là cùng một lỗi. | INT3, TD2 → TD3, không thấy cuộn lại trong 16 lượt |
| NEW-007 | Kệ bài đọc đang mở tự đóng khi trở về. Giữ trạng thái theo lượt lịch sử và câu tìm. | GRID4 → GRID6, 12/12 lần |
| NEW-008 | Thu desktop thành khung điện thoại ẩn bản đồ đang dùng. Giữ lựa chọn hiển thị khi đổi cỡ. | E2B/attempt → E2C/discovery |
| NEW-009 | Vừa đối chiếu chuyến ở trang sau nhưng bước tạo lịch chỉ hỏi trang đầu. Đề nghị máy chủ trả thêm đúng ID nếu còn quyền. Loại bản trùng sau khi tải tiếp. | Final-plans/compare-long, 25 chuyến, so bỏ tham số với hai khung và hạ quyền |
| NEW-010 | Kiểm tra ngôn ngữ phát hiện thiếu bản dịch Khung giờ. Bổ sung từ điển. | verify-regression → verify-full |
| NEW-011 | Khung 390 px đặt nhãn và lựa chọn chuyến quá sát, nút tải thêm chưa rõ nội dung. Chừa 12 px và ghi rõ Tải thêm chuyến đi. | Kiểm lại khoảng cách thực và số lần xuất hiện của ID bằng compare-long |

## Những lần chạy không dùng làm căn cứ đạt

- Final-guides/survey kiểm sai quyền của người đồng hành. Xem [lượt chạy mới](walkthrough.md). Bản sửa phép kiểm vẫn đòi đủ tiêu đề, ID, giờ và phạm vi, kèm lệnh đối chiếu riêng với máy chủ.
- Last-links/storyplan mở rộng kiểm phục hồi dùng mã thao tác 24 ký tự. API trả HTTP 422 theo quy định 20 ký tự ở `packages/api-contract/schemas.ts`. Sửa mã sinh dữ liệu thử và chạy lại Backup1 từ đầu, không nới quy tắc cho dữ liệu đầu vào.
- Time0 dừng ở nhãn mới của ý tưởng VinWonders. Ảnh R0/Q19-390 cho thấy nhãn gốc là “Phú Quốc cho gia đình”. Đối chiếu cùng đường dẫn, mã ý tưởng và khu vực nội dung với nhãn đúng từng bản. Time0B thay toàn bộ lượt dở. Mọi phép đo báo riêng với dữ liệu tổng hợp.
- Trước khi hoàn tất, kiểm lại bảng tệp và loại dòng trống thừa của script. Bộ kiểm thao tác và ảnh áp dụng cho giao diện kiểm thử ở nhánh này.

## Tương thích dữ liệu, bảo vệ ghi riêng

Bộ thử `backup.mjs` chạy trong storyplan, dùng cùng hai điểm, xen kẽ ba yêu cầu kiểu cũ và ba yêu cầu có ghi chú. Mỗi yêu cầu dùng mã thao tác thử riêng rồi phát lại chính mã đó. Cả sáu đều trả đúng ID cũ. Khi không có ghi chú, không tạo thêm tài liệu riêng. Khi có, mỗi lần đóng gói hai ghi chú thành một tài liệu theo chủ thể, dùng khóa là ID lượt ghé. Tạo bản sao độc lập, giữ bản lưu trong bộ nhớ, kiểm phiên bản khi bỏ bản sao tài liệu riêng và tạo lại. Ba bản đều khớp nội dung trước thao tác, đúng chủ và kế hoạch chung không đổi. Không xóa tài liệu gốc. Dữ liệu đo ở `Backup1/storyplan/backup.json`.

| 3 lượt mỗi nhánh, trung vị [nhỏ nhất–lớn nhất] | Kiểu cũ | Có hai ghi chú |
|---|---|---|
| Yêu cầu lập chuyến (ms) | 98 [62–115] | 98 [71–112] |
| Yêu cầu đọc phần riêng (ms) | 31 [25–32] | 32 [19–33] |
| Đơn vị đọc phía máy chủ khi tạo | 9 [9–27] | 9 [9–9] |
| Thao tác ghi trong commit | 5 [5–5] | 6 [6–6] |
| Byte JSON bổ sung của mẫu | 0 | 185 |

Các lượt khởi tạo có thể lẫn đọc nền của trình duyệt. Không coi 185 byte là kích thước lưu trữ tính phí. Đường thêm vào chuyến sẵn có kiểm riêng tại MER2 và Last-links/merge. Trường gửi thêm là tùy chọn, dùng vùng ghi chú riêng đã có. Không có đổi cấu trúc cơ sở dữ liệu, không thêm bộ chỉ mục, không backfill. Hợp đồng cũ có thể từ chối trường mới. Khi tách phiên bản, cần cập nhật bên nhận trước và bỏ gửi trường mới trước khi rút bên nhận. Mã mới đối chiếu mã băm của dữ liệu gửi lại bằng cơ chế biên nhận hiện có.

## Điểm tiếp tục và môi trường

- Mốc R0 lưu kiểm tra gốc và lượt dùng không đọc trước mã chức năng. Thử từng bảng bằng các mã tại experiments.md. TD3, GRID6, SX3, E1C, E2C, E3A, E4A/B, F3, E6B, E7B là các mốc chức năng trước khi ghép.
- Các đợt Final-guides, Final-plans, Final-feed, Final-account, Final-travel, Final-catalog, Last-links và Backup1 dùng cùng HEAD 89353001 cùng các thay đổi cục bộ. Xem [chỉ mục lần chạy cuối theo từng nhóm](integration.json), không cộng hai lượt của cùng nhóm. Links kiểm thêm 48 lần mở chi tiết theo 24 liên kết. See xác nhận hai phiên của bản xem thử ở chế độ tự động.
- 108 khung điều khiển bản đồ, 8.748 vị trí lấy mẫu. 8.652 trúng đích, 96 ngoài hình bo, 0 vị trí bên trong kích hoạt sai và 108/108 điểm tâm đúng. Xem `Final-catalog/map/hit-map.json`. Khung chứa đúng cụm 12 ghim có ảnh trước khi bấm ở `Final-catalog/discovery/before-cluster-390.png`. Sau khi phóng to, số ghim từng cụm có thể khác.
- Web và API dùng phiên bản cục bộ cùng mã nguồn. Thước đo đọc chỉ bám vào luồng máy chủ trong lab.mjs. Tổng số ghi có cả dựng bộ thử, kiểm lại và các lần thử tình huống lỗi. 598 lượt định đi mạng ngoài trong 38 bộ đã bị chặn. Xác nhận không gọi nhà cung cấp thật trong những luồng bị chặn. Không đánh đồng với tỷ lệ lỗi sản phẩm.
