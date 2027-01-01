# Nhật ký độ ổn định R01–R90

Đối chiếu [nguồn lịch sử](sources.json) với [90 dòng kết quả](STABILITY.csv). Mười vòng trong chuyến và năm vòng từ Cộng đồng, mỗi vòng sáu bước. Giờ gốc giữ theo tài liệu, thời gian mới trong CSV dùng UTC. Các mẫu duy trì là quan sát bổ sung, không cộng vào số thao tác.

Trong nguồn cũ, 17/88 lượt quét có tâm bị che. R01 và R02 chưa quét. Bộ đo mới loại tâm ngoài vùng cắt và nhận biểu tượng con hợp lệ. Vì quy tắc đếm khác nhau, các số dưới đây không cho biết tỷ lệ cải thiện.

## Lượt nhanh · R56-stability-1

- Đủ bằng chứng cho lượt này. Đã ghi 90/90 bước, bộ chạy báo đạt 90, trượt 0. Mã trượt không có. Mã thiếu chứng cứ không có.
- 01:14:19 2/1/27 → 01:15:55 2/1/27 giờ Việt Nam. Thời lượng thực 95,052 giây. Lượt nhanh không chứng minh độ bền hai giờ.
- Edge 159.0.4402.78, Node v24.19.0, trình giả lập cục bộ, dữ liệu thử, đồng hồ lịch 2027-01-01T14:59:00+07:00. Đầu nhánh 2e3e4040893fb74f5e2396d4329262b4c73e994a. Mã nguồn sản phẩm khi bắt đầu d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939. Mã sản phẩm ổn định tới cuối lượt.
- [Dữ liệu từng bước](../../output/QA27/R56-stability-1/stability.json), [thông số](../../output/QA27/R56-stability-1/environment.json), [nhật ký cả đợt](../../output/QA27/R56-stability-1/run.json). Số yêu cầu ra ngoài bị chặn 160. Kết quả ở đây chỉ xét phần stability.
- Đối chiếu hai phiên ở 20 bước. Tải CSV hợp lệ 10/10 lần, gồm 5 tệp 78.000 ₫ và 5 tệp 80.000 ₫. Đóng hoạt động và trả đúng tiêu điểm 19:00 ở 10/10 lần.
- Đã đối chiếu thứ tự 24 mã và nút khi quay lại ở 10/10 bước, độ lệch tuyệt đối lớn nhất 0,3906 px. Số điểm từ bài được xếp hạng khác mẫu cũ ở R68 (2/2 → 1/1), R86 (1/1 → 2/2). Bộ chạy đối chiếu theo đúng bài đã chọn.
- Ở trạng thái ổn định có 2382 tâm được xét. Có 0/90 bước bị điều khiển khác che. Có 0 tâm bị lớp khác chặn (—).
- Ghi nhận 96 lượt vùng nút bị cắt trong 46 bước. Loại 73 tâm ngoài phần nhìn thấy khỏi phép đo chạm. Còn 23 lượt bị cắt ở mép nhưng tâm vẫn hiện, trong đó 23 lượt trúng đúng nút tại tâm. Cùng một nút có thể xuất hiện nhiều lần. Chạm trúng tâm chưa xác nhận toàn bộ mép nút dễ bấm.
- Trong 75 mẫu khi chuyển, 0 tâm bị điều khiển khác che ở 0 bước (—). Cần kiểm riêng khả năng chạm nhầm. Bộ chạy không dùng số này làm điều kiện đạt của từng bước.

## Lượt duy trì · R61-soak-1

- Đủ bằng chứng cho lượt này. Đã ghi 90/90 bước, bộ chạy báo đạt 90, trượt 0. Mã trượt không có. Mã thiếu chứng cứ không có.
- 03:49:43 2/1/27 → 05:49:43 2/1/27 giờ Việt Nam. Thời lượng thực 7.200,123 giây. Có 720 lần quan sát, khoảng cách lớn nhất 15,158 giây. Đủ hai giờ theo cả mốc UTC và bộ đếm thời lượng.
- Edge 159.0.4402.78, Node v24.19.0, trình giả lập cục bộ, dữ liệu thử, đồng hồ lịch 2027-01-01T14:59:00+07:00. Đầu nhánh 2e3e4040893fb74f5e2396d4329262b4c73e994a. Mã nguồn sản phẩm khi bắt đầu d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939. Mã sản phẩm ổn định tới cuối lượt.
- [Dữ liệu từng bước](../../output/QA27/R61-soak-1/stability.json), [thông số](../../output/QA27/R61-soak-1/environment.json), [nhật ký cả đợt](../../output/QA27/R61-soak-1/run.json). Số yêu cầu ra ngoài bị chặn 237. Kết quả ở đây chỉ xét phần stability.
- Đối chiếu hai phiên ở 20 bước. Tải CSV hợp lệ 10/10 lần, gồm 5 tệp 78.000 ₫ và 5 tệp 80.000 ₫. Đóng hoạt động và trả đúng tiêu điểm 19:00 ở 10/10 lần.
- Đã đối chiếu thứ tự 24 mã và nút khi quay lại ở 10/10 bước, độ lệch tuyệt đối lớn nhất 0,3906 px. Số điểm từ bài được xếp hạng khác mẫu cũ ở R68 (2/2 → 1/1), R86 (1/1 → 2/2). Bộ chạy đối chiếu theo đúng bài đã chọn.
- Ở trạng thái ổn định có 2382 tâm được xét. Có 0/90 bước bị điều khiển khác che. Có 0 tâm bị lớp khác chặn (—).
- Ghi nhận 94 lượt vùng nút bị cắt trong 46 bước. Loại 72 tâm ngoài phần nhìn thấy khỏi phép đo chạm. Còn 22 lượt bị cắt ở mép nhưng tâm vẫn hiện, trong đó 22 lượt trúng đúng nút tại tâm. Cùng một nút có thể xuất hiện nhiều lần. Chạm trúng tâm chưa xác nhận toàn bộ mép nút dễ bấm.
- Trong 75 mẫu khi chuyển, 0 tâm bị điều khiển khác che ở 0 bước (—). Cần kiểm riêng khả năng chạm nhầm. Bộ chạy không dùng số này làm điều kiện đạt của từng bước.

Thời gian thao tác và kiểm tra ban đầu ở 90/90 bước có số đo cộng được 78,039 giây. Phần còn lại gồm quan sát theo nhịp, chuẩn bị từng vòng, chụp ảnh và thu dọn. Mục tiêu hai giờ áp dụng cho cả ma trận với các phiên trình duyệt riêng theo khung, có một phiên đối chiếu xuyên suốt mười vòng đầu. Các lần lấy mẫu định kỳ không phải thao tác của khách hàng.

Có 720/720 mẫu duy trì đủ thông tin về lớp chặn và vùng cắt. Trong đó 0 mẫu có tâm bị lớp khác chặn và 368 mẫu có vùng bị cắt. Một điều khiển có thể xuất hiện trong nhiều mẫu.

## Đối chiếu từng bước

Mỗi ô kết quả mới liên kết tới ảnh chụp. Cặp số là số tâm được xét và số tâm bị điều khiển khác che khi ổn định. Chi tiết vùng cắt, thời gian, vị trí và kết quả trong [CSV](STABILITY.csv).

| Mã | Khung | Tác vụ | Nguồn cũ | R56-stability-1 | R61-soak-1 |
|---|---|---|---|---|---|
| R01 | 390 × 844 | Tải lại 4 mốc | Đạt · —/— | [Đạt](../../output/QA27/R56-stability-1/R01.png) · 27/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R01.png) · 27/0 · 4 mốc · hai phiên |
| R02 | 390 × 844 | Sổ chung trống | Đạt · —/— | [Đạt](../../output/QA27/R56-stability-1/R02.png) · 23/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R02.png) · 23/0 · Sổ chung · 0 dòng |
| R03 | 390 × 844 | Sổ riêng, báo cáo | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R03.png) · 23/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R03.png) · 23/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ |
| R04 | 390 × 844 | 1 thành viên | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R04.png) · 16/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R04.png) · 16/0 · 1 thành viên |
| R05 | 390 × 844 | Album, dấu chân | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R05.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R05.png) · 17/0 · Album và Dấu chân |
| R06 | 390 × 844 | Trở về 4 mốc | Đạt · 27/0 | [Đạt](../../output/QA27/R56-stability-1/R06.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R06.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R07 | 320 × 700 | Tải lại 4 mốc | Đạt · 25/1 | [Đạt](../../output/QA27/R56-stability-1/R07.png) · 25/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R07.png) · 25/0 · 4 mốc · hai phiên |
| R08 | 320 × 700 | Sổ chung trống | Đạt · 21/0 | [Đạt](../../output/QA27/R56-stability-1/R08.png) · 21/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R08.png) · 21/0 · Sổ chung · 0 dòng |
| R09 | 320 × 700 | Sổ riêng, báo cáo | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R09.png) · 22/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R09.png) · 22/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ |
| R10 | 320 × 700 | 1 thành viên | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R10.png) · 16/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R10.png) · 16/0 · 1 thành viên |
| R11 | 320 × 700 | Album, dấu chân | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R11.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R11.png) · 17/0 · Album và Dấu chân |
| R12 | 320 × 700 | Trở về 4 mốc | Đạt · 25/1 | [Đạt](../../output/QA27/R56-stability-1/R12.png) · 12/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R12.png) · 12/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R13 | 768 × 1024 | Tải lại 4 mốc | Đạt · 29/0 | [Đạt](../../output/QA27/R56-stability-1/R13.png) · 28/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R13.png) · 28/0 · 4 mốc · hai phiên |
| R14 | 768 × 1024 | Sổ chung trống | Đạt · 25/0 | [Đạt](../../output/QA27/R56-stability-1/R14.png) · 25/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R14.png) · 25/0 · Sổ chung · 0 dòng |
| R15 | 768 × 1024 | Sổ riêng, báo cáo | Đạt · 25/0 | [Đạt](../../output/QA27/R56-stability-1/R15.png) · 25/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R15.png) · 25/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ |
| R16 | 768 × 1024 | 1 thành viên | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R16.png) · 17/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R16.png) · 17/0 · 1 thành viên |
| R17 | 768 × 1024 | Album, dấu chân | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R17.png) · 18/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R17.png) · 18/0 · Album và Dấu chân |
| R18 | 768 × 1024 | Trở về 4 mốc | Đạt · 29/0 | [Đạt](../../output/QA27/R56-stability-1/R18.png) · 15/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R18.png) · 15/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R19 | 844 × 390 | Tải lại 4 mốc | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R19.png) · 20/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R19.png) · 20/0 · 4 mốc · hai phiên |
| R20 | 844 × 390 | Sổ chung trống | Đạt · 21/0 | [Đạt](../../output/QA27/R56-stability-1/R20.png) · 21/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R20.png) · 21/0 · Sổ chung · 0 dòng |
| R21 | 844 × 390 | Sổ riêng, báo cáo | Đạt · 8/0 | [Đạt](../../output/QA27/R56-stability-1/R21.png) · 15/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R21.png) · 15/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ |
| R22 | 844 × 390 | 1 thành viên | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R22.png) · 17/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R22.png) · 17/0 · 1 thành viên |
| R23 | 844 × 390 | Album, dấu chân | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R23.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R23.png) · 17/0 · Album và Dấu chân |
| R24 | 844 × 390 | Trở về 4 mốc | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R24.png) · 9/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R24.png) · 9/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R25 | 1024 × 768 | Tải lại 4 mốc | Đạt · 46/0 | [Đạt](../../output/QA27/R56-stability-1/R25.png) · 46/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R25.png) · 46/0 · 4 mốc · hai phiên |
| R26 | 1024 × 768 | Sổ chung trống | Đạt · 32/0 | [Đạt](../../output/QA27/R56-stability-1/R26.png) · 31/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R26.png) · 31/0 · Sổ chung · 0 dòng |
| R27 | 1024 × 768 | Sổ riêng, báo cáo | Đạt · 32/0 | [Đạt](../../output/QA27/R56-stability-1/R27.png) · 32/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R27.png) · 32/0 · Sổ riêng · 1 dòng · CSV 78.000 ₫ |
| R28 | 1024 × 768 | 1 thành viên | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R28.png) · 24/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R28.png) · 24/0 · 1 thành viên |
| R29 | 1024 × 768 | Album, dấu chân | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R29.png) · 25/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R29.png) · 25/0 · Album và Dấu chân |
| R30 | 1024 × 768 | Trở về 4 mốc | Đạt · 46/0 | [Đạt](../../output/QA27/R56-stability-1/R30.png) · 43/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R30.png) · 43/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R31 | 1280 × 720 | Tải lại 4 mốc | Đạt · 46/0 | [Đạt](../../output/QA27/R56-stability-1/R31.png) · 46/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R31.png) · 46/0 · 4 mốc · hai phiên |
| R32 | 1280 × 720 | Sổ chung trống | Đạt · 32/0 | [Đạt](../../output/QA27/R56-stability-1/R32.png) · 32/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R32.png) · 32/0 · Sổ chung · 0 dòng |
| R33 | 1280 × 720 | Sổ riêng, báo cáo | Đạt · 33/0 | [Đạt](../../output/QA27/R56-stability-1/R33.png) · 33/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R33.png) · 33/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ |
| R34 | 1280 × 720 | 1 thành viên | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R34.png) · 24/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R34.png) · 24/0 · 1 thành viên |
| R35 | 1280 × 720 | Album, dấu chân | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R35.png) · 25/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R35.png) · 25/0 · Album và Dấu chân |
| R36 | 1280 × 720 | Trở về 4 mốc | Đạt · 30/0 | [Đạt](../../output/QA27/R56-stability-1/R36.png) · 33/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R36.png) · 33/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R37 | 360 × 800 | Tải lại 4 mốc | Đạt · 27/1 | [Đạt](../../output/QA27/R56-stability-1/R37.png) · 26/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R37.png) · 26/0 · 4 mốc · hai phiên |
| R38 | 360 × 800 | Sổ chung trống | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R38.png) · 22/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R38.png) · 22/0 · Sổ chung · 0 dòng |
| R39 | 360 × 800 | Sổ riêng, báo cáo | Đạt · 19/0 | [Đạt](../../output/QA27/R56-stability-1/R39.png) · 23/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R39.png) · 23/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ |
| R40 | 360 × 800 | 1 thành viên | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R40.png) · 16/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R40.png) · 16/0 · 1 thành viên |
| R41 | 360 × 800 | Album, dấu chân | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R41.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R41.png) · 17/0 · Album và Dấu chân |
| R42 | 360 × 800 | Trở về 4 mốc | Đạt · 14/1 | [Đạt](../../output/QA27/R56-stability-1/R42.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R42.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R43 | 412 × 915 | Tải lại 4 mốc | Đạt · 27/0 | [Đạt](../../output/QA27/R56-stability-1/R43.png) · 27/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R43.png) · 27/0 · 4 mốc · hai phiên |
| R44 | 412 × 915 | Sổ chung trống | Đạt · 23/0 | [Đạt](../../output/QA27/R56-stability-1/R44.png) · 23/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R44.png) · 23/0 · Sổ chung · 0 dòng |
| R45 | 412 × 915 | Sổ riêng, báo cáo | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R45.png) · 24/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R45.png) · 24/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ |
| R46 | 412 × 915 | 1 thành viên | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R46.png) · 16/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R46.png) · 16/0 · 1 thành viên |
| R47 | 412 × 915 | Album, dấu chân | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R47.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R47.png) · 17/0 · Album và Dấu chân |
| R48 | 412 × 915 | Trở về 4 mốc | Đạt · 17/1 | [Đạt](../../output/QA27/R56-stability-1/R48.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R48.png) · 14/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R49 | 375 × 667 | Tải lại 4 mốc | Đạt · 25/0 | [Đạt](../../output/QA27/R56-stability-1/R49.png) · 25/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R49.png) · 25/0 · 4 mốc · hai phiên |
| R50 | 375 × 667 | Sổ chung trống | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R50.png) · 23/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R50.png) · 23/0 · Sổ chung · 0 dòng |
| R51 | 375 × 667 | Sổ riêng, báo cáo | Đạt · 15/0 | [Đạt](../../output/QA27/R56-stability-1/R51.png) · 23/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R51.png) · 23/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ |
| R52 | 375 × 667 | 1 thành viên | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R52.png) · 16/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R52.png) · 16/0 · 1 thành viên |
| R53 | 375 × 667 | Album, dấu chân | Đạt · 16/0 | [Đạt](../../output/QA27/R56-stability-1/R53.png) · 17/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R53.png) · 17/0 · Album và Dấu chân |
| R54 | 375 × 667 | Trở về 4 mốc | Đạt · 12/1 | [Đạt](../../output/QA27/R56-stability-1/R54.png) · 11/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R54.png) · 11/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R55 | 1366 × 768 | Tải lại 4 mốc | Đạt · 47/0 | [Đạt](../../output/QA27/R56-stability-1/R55.png) · 48/0 · 4 mốc · hai phiên | [Đạt](../../output/QA27/R61-soak-1/R55.png) · 48/0 · 4 mốc · hai phiên |
| R56 | 1366 × 768 | Sổ chung trống | Đạt · 32/0 | [Đạt](../../output/QA27/R56-stability-1/R56.png) · 32/0 · Sổ chung · 0 dòng | [Đạt](../../output/QA27/R61-soak-1/R56.png) · 32/0 · Sổ chung · 0 dòng |
| R57 | 1366 × 768 | Sổ riêng, báo cáo | Đạt · 33/0 | [Đạt](../../output/QA27/R56-stability-1/R57.png) · 33/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ | [Đạt](../../output/QA27/R61-soak-1/R57.png) · 33/0 · Sổ riêng · 2 dòng · CSV 80.000 ₫ |
| R58 | 1366 × 768 | 1 thành viên | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R58.png) · 24/0 · 1 thành viên | [Đạt](../../output/QA27/R61-soak-1/R58.png) · 24/0 · 1 thành viên |
| R59 | 1366 × 768 | Album, dấu chân | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R59.png) · 25/0 · Album và Dấu chân | [Đạt](../../output/QA27/R61-soak-1/R59.png) · 25/0 · Album và Dấu chân |
| R60 | 1366 × 768 | Trở về 4 mốc | Đạt · 30/0 | [Đạt](../../output/QA27/R56-stability-1/R60.png) · 33/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 | [Đạt](../../output/QA27/R61-soak-1/R60.png) · 33/0 · 4 mốc · hai phiên · tiêu điểm về 19:00 |
| R61 | 320 × 700 | Bảng tin 24 bài | Đạt · 25/1 | [Đạt](../../output/QA27/R56-stability-1/R61.png) · 33/0 · 24 bài · chọn bài 1 | [Đạt](../../output/QA27/R61-soak-1/R61.png) · 33/0 · 24 bài · chọn bài 1 |
| R62 | 320 × 700 | Lên lịch | Đạt · 14/0 | [Đạt](../../output/QA27/R56-stability-1/R62.png) · 12/0 · Chọn điểm dừng · 2/2 | [Đạt](../../output/QA27/R61-soak-1/R62.png) · 12/0 · Chọn điểm dừng · 2/2 |
| R63 | 320 × 700 | Trở lại bài | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R63.png) · 33/0 · Bài 1 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R63.png) · 33/0 · Bài 1 · 24/24 · đúng nút · lệch 0 px |
| R64 | 320 × 700 | Cà phê dưới 50k | Đạt · 35/2 | [Đạt](../../output/QA27/R56-stability-1/R64.png) · 36/0 · 4 quán · dưới 50.000 ₫ mỗi người | [Đạt](../../output/QA27/R61-soak-1/R64.png) · 36/0 · 4 quán · dưới 50.000 ₫ mỗi người |
| R65 | 320 × 700 | Esc sau 08:00 | Đạt · 35/0 | [Đạt](../../output/QA27/R56-stability-1/R65.png) · 36/0 · 08:00 · tiêu điểm về So sánh | [Đạt](../../output/QA27/R61-soak-1/R65.png) · 36/0 · 08:00 · tiêu điểm về So sánh |
| R66 | 320 × 700 | Về Cộng đồng | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R66.png) · 33/0 · Bài 1 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R66.png) · 33/0 · Bài 1 · 24/24 · đúng nút · lệch 0 px |
| R67 | 390 × 844 | Bảng tin 24 bài | Đạt · 33/2 | [Đạt](../../output/QA27/R56-stability-1/R67.png) · 26/0 · 24 bài · chọn bài 3 | [Đạt](../../output/QA27/R61-soak-1/R67.png) · 26/0 · 24 bài · chọn bài 3 |
| R68 | 390 × 844 | Lên lịch | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R68.png) · 16/0 · Chọn điểm dừng · 1/1 | [Đạt](../../output/QA27/R61-soak-1/R68.png) · 16/0 · Chọn điểm dừng · 1/1 |
| R69 | 390 × 844 | Trở lại bài | Đạt · 32/2 | [Đạt](../../output/QA27/R56-stability-1/R69.png) · 26/0 · Bài 3 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R69.png) · 26/0 · Bài 3 · 24/24 · đúng nút · lệch 0 px |
| R70 | 390 × 844 | Cà phê dưới 50k | Đạt · 41/0 | [Đạt](../../output/QA27/R56-stability-1/R70.png) · 40/0 · 4 quán · dưới 50.000 ₫ mỗi người | [Đạt](../../output/QA27/R61-soak-1/R70.png) · 40/0 · 4 quán · dưới 50.000 ₫ mỗi người |
| R71 | 390 × 844 | Esc sau 08:00 | Đạt · 41/0 | [Đạt](../../output/QA27/R56-stability-1/R71.png) · 40/0 · 08:00 · tiêu điểm về So sánh | [Đạt](../../output/QA27/R61-soak-1/R71.png) · 40/0 · 08:00 · tiêu điểm về So sánh |
| R72 | 390 × 844 | Về Cộng đồng | Đạt · 32/2 | [Đạt](../../output/QA27/R56-stability-1/R72.png) · 26/0 · Bài 3 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R72.png) · 26/0 · Bài 3 · 24/24 · đúng nút · lệch 0 px |
| R73 | 844 × 390 | Bảng tin 24 bài | Đạt · 22/0 | [Đạt](../../output/QA27/R56-stability-1/R73.png) · 21/0 · 24 bài · chọn bài 6 | [Đạt](../../output/QA27/R61-soak-1/R73.png) · 21/0 · 24 bài · chọn bài 6 |
| R74 | 844 × 390 | Lên lịch | Đạt · 10/0 | [Đạt](../../output/QA27/R56-stability-1/R74.png) · 10/0 · Chọn điểm dừng · 1/1 | [Đạt](../../output/QA27/R61-soak-1/R74.png) · 10/0 · Chọn điểm dừng · 1/1 |
| R75 | 844 × 390 | Trở lại bài | Đạt · 23/1 | [Đạt](../../output/QA27/R56-stability-1/R75.png) · 20/0 · Bài 6 · 24/24 · đúng nút · lệch -0,3906 px | [Đạt](../../output/QA27/R61-soak-1/R75.png) · 20/0 · Bài 6 · 24/24 · đúng nút · lệch -0,3906 px |
| R76 | 844 × 390 | Cà phê dưới 50k | Đạt · 29/3 | [Đạt](../../output/QA27/R56-stability-1/R76.png) · 24/0 · 4 quán · dưới 50.000 ₫ mỗi người | [Đạt](../../output/QA27/R61-soak-1/R76.png) · 24/0 · 4 quán · dưới 50.000 ₫ mỗi người |
| R77 | 844 × 390 | Esc sau 08:00 | Đạt · 32/0 | [Đạt](../../output/QA27/R56-stability-1/R77.png) · 24/0 · 08:00 · tiêu điểm về So sánh | [Đạt](../../output/QA27/R61-soak-1/R77.png) · 24/0 · 08:00 · tiêu điểm về So sánh |
| R78 | 844 × 390 | Về Cộng đồng | Đạt · 23/1 | [Đạt](../../output/QA27/R56-stability-1/R78.png) · 20/0 · Bài 6 · 24/24 · đúng nút · lệch -0,3906 px | [Đạt](../../output/QA27/R61-soak-1/R78.png) · 20/0 · Bài 6 · 24/24 · đúng nút · lệch -0,3906 px |
| R79 | 768 × 1024 | Bảng tin 24 bài | Đạt · 35/1 | [Đạt](../../output/QA27/R56-stability-1/R79.png) · 47/0 · 24 bài · chọn bài 7 | [Đạt](../../output/QA27/R61-soak-1/R79.png) · 47/0 · 24 bài · chọn bài 7 |
| R80 | 768 × 1024 | Lên lịch | Đạt · 17/0 | [Đạt](../../output/QA27/R56-stability-1/R80.png) · 16/0 · Chọn điểm dừng · 1/1 | [Đạt](../../output/QA27/R61-soak-1/R80.png) · 16/0 · Chọn điểm dừng · 1/1 |
| R81 | 768 × 1024 | Trở lại bài | Đạt · 35/2 | [Đạt](../../output/QA27/R56-stability-1/R81.png) · 47/0 · Bài 7 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R81.png) · 47/0 · Bài 7 · 24/24 · đúng nút · lệch 0 px |
| R82 | 768 × 1024 | Cà phê dưới 50k | Đạt · 44/0 | [Đạt](../../output/QA27/R56-stability-1/R82.png) · 44/0 · 4 quán · dưới 50.000 ₫ mỗi người | [Đạt](../../output/QA27/R61-soak-1/R82.png) · 44/0 · 4 quán · dưới 50.000 ₫ mỗi người |
| R83 | 768 × 1024 | Esc sau 08:00 | Đạt · 44/0 | [Đạt](../../output/QA27/R56-stability-1/R83.png) · 44/0 · 08:00 · tiêu điểm về So sánh | [Đạt](../../output/QA27/R61-soak-1/R83.png) · 44/0 · 08:00 · tiêu điểm về So sánh |
| R84 | 768 × 1024 | Về Cộng đồng | Đạt · 35/2 | [Đạt](../../output/QA27/R56-stability-1/R84.png) · 47/0 · Bài 7 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R84.png) · 47/0 · Bài 7 · 24/24 · đúng nút · lệch 0 px |
| R85 | 1366 × 768 | Bảng tin 24 bài | Đạt · 41/0 | [Đạt](../../output/QA27/R56-stability-1/R85.png) · 48/0 · 24 bài · chọn bài 9 | [Đạt](../../output/QA27/R61-soak-1/R85.png) · 48/0 · 24 bài · chọn bài 9 |
| R86 | 1366 × 768 | Lên lịch | Đạt · 24/0 | [Đạt](../../output/QA27/R56-stability-1/R86.png) · 22/0 · Chọn điểm dừng · 2/2 | [Đạt](../../output/QA27/R61-soak-1/R86.png) · 22/0 · Chọn điểm dừng · 2/2 |
| R87 | 1366 × 768 | Trở lại bài | Đạt · 38/0 | [Đạt](../../output/QA27/R56-stability-1/R87.png) · 48/0 · Bài 9 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R87.png) · 48/0 · Bài 9 · 24/24 · đúng nút · lệch 0 px |
| R88 | 1366 × 768 | Cà phê dưới 50k | Đạt · 46/0 | [Đạt](../../output/QA27/R56-stability-1/R88.png) · 46/0 · 4 quán · dưới 50.000 ₫ mỗi người | [Đạt](../../output/QA27/R61-soak-1/R88.png) · 46/0 · 4 quán · dưới 50.000 ₫ mỗi người |
| R89 | 1366 × 768 | Esc sau 08:00 | Đạt · 46/0 | [Đạt](../../output/QA27/R56-stability-1/R89.png) · 46/0 · 08:00 · tiêu điểm về So sánh | [Đạt](../../output/QA27/R61-soak-1/R89.png) · 46/0 · 08:00 · tiêu điểm về So sánh |
| R90 | 1366 × 768 | Về Cộng đồng | Đạt · 38/0 | [Đạt](../../output/QA27/R56-stability-1/R90.png) · 48/0 · Bài 9 · 24/24 · đúng nút · lệch 0 px | [Đạt](../../output/QA27/R61-soak-1/R90.png) · 48/0 · Bài 9 · 24/24 · đúng nút · lệch 0 px |
