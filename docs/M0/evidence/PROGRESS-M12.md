# TripMate từ M6.1 đến M12

[Master Goal](MASTER-M6.1-M12.md) · Nhánh Tripmate_beta2 · Gốc 55691f2f · 24/12/2026

Lịch sử giữ nguyên từ 6be48eae qua a6bc21b4, bản phát hành ea26c6cc và hồ sơ 55691f2f. Thử trên máy, lưu commit cục bộ. Phát hành riêng cho heytripmate.me theo yêu cầu sau đó của chủ sản phẩm, không đẩy lên Git remote. Trạng thái dưới đây là lúc bắt đầu từng phần. Hồ sơ mỗi mốc ghi kết quả chạy mới, tách các lượt và SHA.

## Bản cho chủ sản phẩm xem thử

[Bàn giao kỹ thuật](m12/HANDOFF.md) · [Thử trong 5 phút](m12/TRY.md) · [Đối chiếu 35 mã](m12/TRACE.md) · [J01–J18](m12/JOURNEYS.md) · [Kiểm thử](m12/validation.json)

Mã nguồn d3c95008 trên Tripmate_beta2. Đã kiểm [M6.1](m6.1/README.md), [M6.2](m6.2/README.md), [M7](m7/README.md), [M8](m8/README.md), [M9](m9/README.md), [M10](m10/README.md), [M11](m11/README.md) và [M12](m12/README.md) trên môi trường phát triển. [T01–T26](m12/regression/README.md) và [E01–E14](m12/journeys/README.md) có nhiều lượt chạy. Không chạy đồng thời các bộ emulator. Bảng khảo sát ban đầu bên dưới được giữ để đối chiếu.

Lần mở tiếp theo kiểm tra git status, git log -1 và git diff d3c95008 -- src trước khi dùng lại số đo. Xem giới hạn phần tích hợp thật, xu hướng, nền bản đồ và hiệu năng trong hồ sơ bàn giao. Chủ sản phẩm xem và duyệt thẩm mỹ riêng. [Bản chính thức](m6.2/production.md) chỉ đến 5f4f1082. Không tự động phát hành tiếp.

## Đối chiếu

| Mã | Nơi thử và việc cần kiểm | Xuất phát | Tham chiếu |
|---|---|---|---|
| M6.1-U01 | Bãi Sao · vùng dưới Lưu mở bản đồ dù ghim trong suốt | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U02 | Hạ Long · Đánh giá và Trước khi đi cùng chọn Hỏi đáp | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U03 | Bìa · thuyền bị tối trên laptop thấp | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U04 | Lưới · thiếu lời dẫn khi có nguồn | có một phần | [Edge gốc](m6.1/before/report.json) |
| M6.1-U05 | 320 px · hàng lọc xuống dòng, 768 px bìa cao 451 px | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U06 | Tìm kayak · một kết quả, phân biệt hết nội dung và lỗi | có một phần | [Edge gốc](m6.1/before/report.json) |
| M6.1-U07 | Trang nơi · tên trùng chú thích | có một phần | [Edge gốc](m6.1/before/report.json) |
| M6.1-U08 | Ăn & chơi · bánh cuốn bị cắt dọc | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U09 | Album · khoảng đen và phóng giữa ảnh | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U10 | Hỏi đáp, Đánh giá · form mở sẵn | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.1-U11 | Hội An · hai khung quanh đoạn cao lầu | lỗi tái hiện | [Edge gốc](m6.1/before/report.json) |
| M6.2-F01 | /explore · ghép địa bàn với gợi ý | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M6.2-F02 | Đã lưu · một và nhiều, giao dịch đồng thời | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M6.2-F03 | Chọn chuyến · trạng thái, địa bàn và quyền | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M6.2-F04 | Gợi ý · giữ đối tượng và nguồn qua tạo chuyến | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M7-D01 | Khám phá · sở thích, bản đồ và danh sách | có một phần | [Ca kiểm thử M7](m7/README.md) |
| M7-D02 | /places · ảnh thứ ba, đường dẫn và quay lại | có một phần | [Ca kiểm thử M7](m7/README.md) |
| M7-D03 | Trang nơi · chương theo mật độ và quyền | có một phần | [Ca kiểm thử M7](m7/README.md) |
| M7-D04 | Cộng đồng · mẫu nội dung, nháp và phân phối | có một phần | [Ca kiểm thử M7](m7/README.md) |
| M8-L01 | Lịch · va chạm, giờ, khóa và múi giờ | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M8-L02 | Bản đồ ngày · gánh nặng và chặng thiếu | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M8-L03 | Trễ giờ · dự phòng và hoàn tác | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M8-L04 | Đặt chỗ · nhiều ngày, dự toán và quyền tệp | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M9-H01 | Hôm nay · chọn chuyến và mốc giờ | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M9-H02 | Ngoại tuyến · hạn dùng, hàng chờ và đổi tài khoản | có một phần | [Hồ sơ M5](m5/ban-giao.md) · [M6](m6/TRACE.md) |
| M10-G01 | Vòng chốt, phân công và nhận thay | có một phần | [Vòng chốt và việc nhóm](m10/README.md) |
| M10-G02 | finance/mine · X06 và F06 | có một phần | [Kiểm toán và đặt chỗ](m10/README.md) |
| M10-G03 | Quỹ · tiền gốc, dự toán và báo cáo | có một phần | [Kiểm toán và đặt chỗ](m10/README.md) |
| M10-G04 | Kiểm toán · bộ số và nhóm 3–20 | có một phần | [Kiểm toán và đặt chỗ](m10/README.md) |
| M11-R01 | Nhật ký · dấu chân và xuất hình | có một phần | [Nhật ký và ấn bản](m11/README.md) |
| M11-R02 | Đồng thuận · rút ảnh giữa hai bước | có một phần | [Nhật ký và ấn bản](m11/README.md) |
| M11-R11C | Cẩm nang · sao chép theo ấn bản | có một phần | [Nhật ký và ấn bản](m11/README.md) |
| M12-A01 | Gợi ý theo dữ liệu · điều kiện và nguồn | có một phần | [Bộ thử và kết quả](m12/README.md) |
| M12-A02 | Năm tác vụ với dữ liệu đủ và thiếu | có một phần | [Bộ thử và kết quả](m12/README.md) |
| M12-A03 | Bộ tích hợp · giới hạn, dự phòng và quyền | có một phần | [Bộ thử và kết quả](m12/README.md) |
| M12-J01 | Bãi Sao | đã có và đã xác minh | [Bàn phím, chuột, chạm](m6.1/README.md) |
| M12-J02 | Mục lục | có một phần | [Mục lục](m6.1/README.md) |
| M12-J03 | Bài và ảnh thứ ba | đã có và đã xác minh | [Hai đường vào](m7/README.md) |
| M12-J04 | Tìm kiếm | có một phần | [Tìm kiếm và lọc](m6.2/README.md) |
| M12-J05 | Chống trùng | có một phần | [Ghép lịch và thử lại](m6.2/README.md) |
| M12-J06 | Tùng và Là Việt | có một phần | [Giữ nguồn khi chọn quán](m6.2/README.md) |
| M12-J07 | Vòng năm người | có một phần | [Vòng chốt](m10/README.md) |
| M12-J08 | Quyền và việc | có một phần | [Bàn giao và quyền quỹ](m10/README.md) |
| M12-J09 | Khe giờ | có một phần | [Kiểm ngày](m8/README.md) |
| M12-J10 | Trễ và khóa | đã có và đã xác minh | [Trễ giờ, xung đột, khóa và hoàn tác](m8/README.md) |
| M12-J11 | Ba giai đoạn | có một phần | [Múi giờ và định vị](m9/README.md) |
| M12-J12 | Nối lại | có một phần | [Mở lại, quyền và nối lại](m9/README.md) |
| M12-J13 | Kiểm toán | có một phần | [Kiểm toán](m10/README.md) |
| M12-J14 | Đối soát | có một phần | [Kiểm toán](m10/README.md) |
| M12-J15 | Album và thu hồi | đã có và đã xác minh | [Thu hồi khi xuất hình và thử density M12](m11/README.md) |
| M12-J16 | Sao chép | có một phần | [Sao chép sau tổng kết](m11/README.md) |
| M12-J17 | Trợ lý | có một phần | [A01–A03](m12/README.md) |
| M12-J18 | Chuyến Đà Lạt xuyên hai thiết bị | có một phần | [Bốn tài khoản, Edge và WebKit mô phỏng điện thoại](m12/README.md) |

## Ranh giới dữ liệu

[Quan hệ gốc và lệnh ghi](m5/ban-giao.md#bản-đồ-dữ-liệu-và-các-lệnh-quan-trọng) · [X06](m2/README.md) · [Đồng thuận](m3/README.md) · [Khóa và cache](m4/README.md) · [Hợp đồng](../../../src/packages/api-contract/openapi.json).

- Khu vực liên kết địa điểm qua destination và region. Gợi ý có ID trong phạm vi nơi. Ảnh biên tập có giấy phép, khác ảnh do người dùng cấp quyền. Bài có nhiều điểm, ảnh có ID riêng. Dấu lưu thuộc người đọc. Chỉ nguồn còn quyền mới được hiển thị lại.
- Tài khoản tham gia chuyến theo từng lần cấp quyền. Vòng chốt, đề xuất, nhiệm vụ và đặt chỗ có phạm vi riêng. Lịch gồm ngày, hoạt động và chặng theo phiên bản. Dấu ghé cá nhân độc lập với lịch nhóm.
- Sổ theo đơn vị tiền gốc và người được xem. Khoản riêng, quỹ và đối soát dùng quyền khác nhau. Cẩm nang theo ấn bản, bản sao hợp lệ độc lập với liên kết nguồn. Đồng thuận ảnh có thể bị rút.
