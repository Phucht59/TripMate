# Lựa chọn cho đợt kiểm tra tháng 1

Đối chứng là 2e3e4040. Nguồn là mục 2 và 4 trong [sổ nguồn](sources.json) ngày 01/01/2027. Chọn trọng số trước các thử nghiệm thay đổi sản phẩm. Thứ tự chấm gồm tính toàn vẹn, hoàn thành việc, khôi phục, tiếp cận, tài nguyên, bảo trì. Dữ liệu dùng 30/15/20/10/10/15 và giao diện dùng 20/30/10/20/10/10. Tính tổng trọng số nhân điểm trên 5. Mỗi thành phần chưa đo nhận khoảng 0–5. Loại nếu sai nghiệp vụ, quyền, thời gian, điểm, tiền, mất dữ liệu, không khôi phục được, vượt chi phí hay cản đường dùng. Chênh lệch dưới 3 điểm hoặc trong nhiễu đo ưu tiên giải pháp đơn giản tương thích.

Khi thử lại giữ nguyên bản dựng đối chứng, dữ liệu mỗi ca, bộ nhớ đệm, kích thước và cách đo. Không suy điểm từ số kiểm thử qua. Các dấu hỏi trong điểm thành phần biểu thị phép đo còn thiếu. [Bằng chứng từng mã](TRACEABILITY.csv) nối lựa chọn trong từng vòng với phiên bản kiểm lại.

### B01 · Tối ưu tuyến và dời lịch

**Trọng số Dữ liệu.** · E33 E38 E39 E40 E41 Q62 Q67 Q69 Q70 Q71 Q72 Q73 Q74 Q75 D36 D40 C10 C11

- **A** · Khóa phần đã đi trong thuật toán hiện tại và kiểm lại khi ghi.
- **B** · Chỉ tối ưu đoạn tương lai khả thi theo khoảng thời gian, giữ các mốc cố định làm biên.
- **C** · So một số tuyến hợp lệ với tuyến gốc, dùng phương án giữ nguyên khi lợi ích không đáng kể hoặc dữ liệu giờ quá yếu.

**Phép thử đã chọn.** Số vi phạm ràng buộc phải bằng 0. Đo phút thực tiết kiệm, số lần đổi giờ, chi phí tính và khả năng giải thích. Khi trễ 45 phút, phân biệt tận dụng giờ trống với dời toàn lịch. Không tự dùng lại thời gian chặng khi tuyến hoặc phương tiện đã đổi. Thử trễ 0, 1, 720 và 999 phút, qua nửa đêm, chưa có giờ mở cửa và ghé lại có chủ ý.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Vi phạm giờ | 2 khung. Lúc 14:59, 19:00 bị chuyển thành 10:30, máy chủ chấp nhận. | Chưa chấm | — | Loại |
| A | Vi phạm giờ | Chỉ giữ mốc quá khứ vẫn chuyển giờ tương lai thành 11:15. | Chưa chấm | — | Loại |
| B + C | Qua mẫu cục bộ | 8 yêu cầu không hợp lệ bị từ chối. Giữ mốc đã bắt đầu, so tuyến cũ và kiểm thời gian trong giao dịch. | Chưa chấm | 4443?3 · 67–77 | Chọn thử tích hợp |
| C riêng | Thiếu kiểm thời điểm | So tổng phút đi không phát hiện mốc 11:15. | Chưa chấm | — | Không dùng riêng |

Đối chiếu ngày 01/01/2027. [Trước](../../output/QA27/R0-e41/E41.json), [phản ví dụ A](../../src/.local/qa27/R0-optimizer.log), [sau](../../output/QA27/R1-e41/E41.json), [đổi giờ và ghi đồng thời](../../output/QA27/R3-link/route-races.json). [Giới hạn tuyến](../../src/apps/web/src/features/optimize.ts) và [xác nhận ở máy chủ](../../src/services/api/src/trips.ts) cùng dùng luật của [hợp đồng](../../src/packages/api-contract/schemas.ts). Đóng băng phần đã bắt đầu có thể giảm số phút tiết kiệm. Mở lại nếu chuyển qua nửa đêm sai hoặc chấp nhận bản cũ. Khi quay lui, khóa lệnh tối ưu, giữ giao dịch và lịch đã lưu, dùng chỉnh thủ công. Chưa đo chi phí ở tải đồng thời.

### B02 · Sổ chi tiêu, báo cáo và Mang theo

**Trọng số Dữ liệu.** · E27 E28 E29 E30 E31 E53 E54 E55 Q76 D39 C14 C16

- **A** · Ghi xong thì vô hiệu hóa có chọn lọc và đọc lại những dữ liệu phụ thuộc, đồng thời kiểm phiên bản khi quay lại tab.
- **B** · Dùng bản dữ liệu có phiên bản, cập nhật nguyên tử các giá trị cùng nguồn và báo thay đổi giữa các tab.
- **C** · Đồng bộ theo phiên bản từ máy chủ với cơ chế bắt kịp nếu bỏ lỡ sự kiện, chỉ dùng kênh thời gian thực khi số đo biện minh được.

**Phép thử đã chọn.** Mọi ứng viên phải bảo đảm xử lý ghi lặp an toàn, tách tài khoản và phạm vi, có đường phục hồi khi mất sự kiện. Đo khoảng lệch giữa các màn, số truy vấn, độ trễ hội tụ, dung lượng hàng đợi, lỗi ghi trùng và nội dung CSV. Chạy E29 và E55 riêng rồi nối tiếp. Không dùng tải lại cả trang hoặc thăm dò dày làm mẹo vượt test.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Sai số tiền | Bản ghi 78.000 và 80.000. Màn chính, báo cáo lần lượt giữ 77.000 và 78.000. | Chưa chấm | — | Loại |
| A | Đọc chéo phiên bản | 14 đơn vị đọc, 1.114 B. 5 lần 35–48 ms. Ghi xen giữa trả tổng 77.000 với dòng 78.000. | Chưa chấm | — | Loại |
| B | Qua đối chứng API | 4 đơn vị, 498 B, 5 lần 22–44 ms. Cùng phiên bản trong giao dịch. | Chưa chấm | 434?43 · 66–76 | Dùng khi thay đổi |
| C + B | Qua E29, E55 | Bằng phiên bản 3 đơn vị, 239 B, 5 lần 16–44 ms. Khác phiên bản trở về B. | Chưa chấm | 444343 · 75 | Chọn kiểm theo sự kiện |

[So sánh giao dịch](../../output/QA27/R1-ledger/ledger-trial.json), [tranh chấp sửa](../../output/QA27/R1-private/E29.json), [ngoại tuyến](../../output/QA27/R1-private/E55.json), [đua cùng mã](../../output/QA27/R4-ledgers/road-races.json). Đọc 01/01/2027. [API](../../src/services/api/src/expenses.ts) kiểm phạm vi trước phiên bản. [Màn sổ](../../src/apps/web/src/features/Expenses.tsx) và [báo cáo](../../src/apps/web/src/features/ExpenseReport.tsx) đọc lại tại bước quyết định. Chọn theo số lượt đọc và kích thước phản hồi, mẫu độ trễ có giao nhau. Có chi phí khi mở xem trước và xuất, không mở thêm kênh đồng bộ liên tục. Bác bỏ khi khác tài khoản hoặc đổi quyền làm lộ sổ. Nếu cần lùi, bỏ tham số phiên bản đã biết trước, giữ đọc nguyên tử. Mẫu từ máy cục bộ, không phải hóa đơn.

### B03 · Bản đồ, danh sách kết quả và đổi địa điểm

**Trọng số UI/UX.** · E10 E11 E34 E35 E36 E88 Q39 Q40 Q41 Q42 Q43 Q44 Q65 Q66 Q68 D34 C08

- **A** · Sửa ràng buộc chiều cao, vùng cuộn và khoảng trống trên dưới trong hộp hiện có.
- **B** · Cho danh sách chiếm ưu tiên khi nhập và thu bản đồ theo chiều cao thực còn lại.
- **C** · Chuyển rõ giữa Danh sách và Bản đồ ở màn thấp, chia sẻ truy vấn, điểm đang chọn và vị trí trước đó.

**Phép thử đã chọn.** So số hàng nhìn trọn, chạm nhầm, số bước, giữ từ khóa và khả năng trở lại. Thử cả lúc chuyển động và lúc đã ổn định. Kiểm ghim Tùng, cụm 12, phóng to, tìm theo vùng, thêm rồi hủy, bản đồ lớn, tên tự sinh và tên sửa tay. Giữ cả hai cách đổi điểm đang đúng.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Che thao tác | 844 × 390 hiện 0/41 px, 320 × 700 hiện 28/65 px hàng đầu. | Chưa chấm | — | Loại |
| A | Qua đo tĩnh | 7/7 cỡ thấy hàng đầu. Vẫn có hai lớp cuộn và Back thoát lịch. | Chưa chấm | 3323?4 · 54–64 | Không chọn riêng |
| B + A | Qua mẫu tương tác | 7/7 cỡ, đủ 14 hàng. 5 luồng chọn, Back, Esc, lưu đúng mã. | Chưa chấm | 4444?3 · 70–80 | Chọn |
| C | Chưa đo | Phải đồng bộ thêm trạng thái chuyển chế độ. | Chưa chấm | — | Dự phòng nếu bàn phím che kết quả |

Dữ liệu Thủy Tạ 09:15 và hai thành phố. [Thử chiều cao](../../output/QA27/R0-e36/E36.json), [đối chiếu sau](../../output/QA27/R1-pin/E36.json), [hành trình](../../output/QA27/R1-pin/pin-flow.json). [Hộp ghim](../../src/apps/web/src/features/PinPicker.tsx) và [bố cục](../../src/apps/web/src/editorial.css), đọc ngày 01/01/2027. Trên khung thấp tạm dành không gian bản đồ cho danh sách khi nhập. Kiểm lại khi bàn phím thay đổi vùng nhìn, dự phòng chuyển chế độ thủ công, giữ tìm theo tên. Dịch vụ tìm kiếm ngoài được thay bằng dữ liệu kiểm soát.

### B04 · Điều hướng, vùng chạm, chữ và chuyển động

**Trọng số UI/UX.** · E04 E37 E78 E90 Q09 Q13 Q21 Q48 Q64 Q96 D12 D13 D31 D32 D33 D35 C01 C02 C19 N03 N04 N12

- **A** · Dành vùng nhìn thật cho thanh điều hướng và hành động cố định, cuộn phần nội dung bên trong đúng lớp.
- **B** · Giữ thanh nổi, giới hạn vùng bấm của nội dung phía sau và đưa cả nhóm hành động vào vùng nhìn khi điều hướng.
- **C** · Thu thanh theo hướng cuộn hoặc bàn phím, dùng vị trí ổn định khi nhập liệu và khi giảm chuyển động.

**Phép thử đã chọn.** So mức che khuất, diện tích còn lại, số lần phải cuộn để bấm và khả năng nhận biết vị trí. Kiểm chuột, chạm, Tab, Shift+Tab, Esc và phóng chữ. Thử cả đầu trang, giữa, cuối, sau ảnh tải muộn. Không chỉ tăng z-index hoặc padding cuối trang. Gộp quy tắc khoảng cách, cỡ chữ, icon, trạng thái chọn và tiêu điểm. Ưu tiên mobile dùng biểu tượng có tên truy cập. So thanh bên desktop hiện tại với điều hướng trên cùng nếu giúp tập trung nội dung, không dời toàn bộ khi chưa kiểm chứng.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Che thao tác | 9/9 khung hẹp chồng điều khiển ở ít nhất một vị trí. | Chưa chấm | — | Loại |
| A | Chưa xác minh khôi phục | 3/3 tránh chồng nhưng đổi phần tử cuộn của trang, khác cơ chế khôi phục theo cửa sổ. | Chưa chấm | — | Cần sửa nhiều luồng khi quay lại |
| B | Mất nút Thêm | 3/3 hết chồng, cả 3 không thể chạm Thêm. | Chưa chấm | — | Loại |
| C | Chưa xác minh | Khi thanh hiện trở lại, tâm nút phía sau chưa được bảo vệ. | Chưa chấm | — | Không dùng riêng |
| D | Qua vòng lịch trình | B và tách nút Thêm. 56 vị trí ở 14 khung. 54 nút bản đồ qua kiểm tra phím. | Chưa chấm | 34?4?3 · 58–78 | Thử trên các màn khác |

[Thử A và B](../../output/QA27/R0-dock/touch.json), [D lần đầu](../../output/QA27/R1-dock/touch.json), [D sau sửa](../../output/QA27/R2-dock/touch.json). Đọc ngày 01/01/2027. [Thanh dưới](../../src/apps/web/src/components/tripmate/useDock.ts), [vị trí nút thêm](../../src/apps/web/src/itinerary.css). Giữ cuộn cửa sổ. Đổi lại cần tính giới hạn vẽ khi cuộn. Bác bỏ nếu làm trắng nội dung lúc cuộn, cản lớp bản đồ, thay đổi vị trí trở lại hay rớt khung. Khi quay lui, trả vị trí nút và bỏ giới hạn vẽ cùng lúc. Chưa chốt trước các phép thử liên trang.

### B05 · Đã lưu, chọn điểm và tạo chuyến

**Trọng số Dữ liệu.** · E12 E13 E14 E15 E16 E17 E63 E64 Q07 Q08 Q27 Q45 Q46 Q47 Q49 Q50 Q51 Q52 Q53 Q54 Q55 Q56 D06 D25 D29 D30 C09 N11

- **A** · Truyền rõ điểm nguồn, chuyến đích và tóm tắt trước khi ghi trong luồng hiện có.
- **B** · Dùng một bản nháp hành trình chung cho bài viết, Đã lưu và Khám phá, kiểm lại khi thay nguồn.
- **C** · Tách bước gom ý tưởng khỏi bước đặt lịch có kiểm tra ngày, địa bàn, người đi và ngân sách.

**Phép thử đã chọn.** Giữ ID điểm khi tìm không dấu hoặc xóa bộ lọc. Thử một và nhiều điểm, điểm đã có, điểm khác thành phố trong ngày, lịch 23:50, thu ngắn lịch và qua năm. Không mất điểm ngoài khoảng. Khi đổi ngày, báo rõ ngày cuối tự đổi. Hiển thị lại phần tách được từ câu nhập và hỏi tại chỗ nếu chưa rõ “mỗi người” hoặc “cả nhóm”. Không biến chuyến dùng để đối chiếu thành đích ghi khi chưa xác nhận.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Chưa nêu tác động | Dời ngày đầu làm đổi ngày cuối, không có thông báo tại ô. | Chưa chấm | — | Loại cho sửa ngày |
| A | Đạt trên mẫu ngày | 15 ca, 3 khung. Chỉ báo khi thật sự tự chỉnh, 0 px tràn ngang. | Chưa chấm | 4434?4 · 68–78 | Chọn cho ngày |
| B | Đã có nháp theo luồng | Chưa đo chi phí hợp nhất. Một nháp toàn cục có nguy cơ nhầm chuyến giữa các tab. | Chưa chấm | — | Giữ tách nguồn |
| C | Đã kiểm từng phần | Đọc lại nguồn và ngày tại bước lập lịch. Chưa tổng kết phép ghi từ Đã lưu. | Chưa chấm | — | Giữ bước duyệt hiện có |

Đối chiếu ngày cuối đã tự tính với ngày người dùng gõ. [Trước](../../output/QA27/R4-entries/departure.json), [sau](../../output/QA27/R5-forms/departure.json). Mã tại [DepartureDates](../../src/apps/web/src/features/DepartureDates.tsx). Lùi riêng thông báo nếu báo nhầm khi gõ tay. Giữ chặn lưu ngày kết thúc trước ngày bắt đầu. Các ca chọn nhiều, đổi nguồn và thử ghi tách riêng.

### B06 · Nhập tiền, đơn vị và giới hạn

**Trọng số Dữ liệu.** · E20 E21 E22 E23 E24 E25 E26 Q36 Q77 Q78 Q79 Q80 Q81 C13

- **A** · Chuẩn hóa đầu vào từng ô bằng một bộ quy tắc dùng chung và ví dụ tại chỗ.
- **B** · Dùng bộ phân tích số theo ngôn ngữ với kết quả thể hiện giá trị, tiền tệ, phạm vi, độ chắc chắn và lý do từ chối.
- **C** · Tách nhập câu tự nhiên khỏi số tiền chuẩn, hiển thị bản xem trước để xác nhận trường hợp mơ hồ.

**Phép thử đã chọn.** Dùng biểu diễn chính xác theo đơn vị tiền tệ và cùng bộ ca đối chiếu client/server. Thử 1tr2, 1.200.000đ, 1,200,000, 55 000, 50,5k, 80k, 12.50 USD, VND lẻ, số âm, biên và hai số trên một câu. Nếu chưa hiểu chắc thì giải thích và chặn ghi. Giữ số sửa tay, xóa giá trị tự suy ra từ câu cũ không còn hợp lệ. Đổi VND sang USD phải yêu cầu xác nhận giá trị mới hoặc nhập lại, không tự giả định tỷ giá.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Sai tiền | Gõ 1tr2 nhận 10.000.002. Đổi USD còn nguyên số VND. | Chưa chấm | — | Loại |
| A | Sai tiền khi vẫn đổi tức thì | R6 đạt với 1tr2 nhưng thử tiếp R11 thấy 1tr20 thành 12.000.000 và 50k2 thành 500.002. | Chưa chấm | — | Loại bản chỉ sửa tiền tố |
| B | Không đủ nếu dùng cho mọi ô | Câu có hai khoản không thể suy ra một số duy nhất. Không có căn cứ tỷ giá. | Chưa chấm | — | Giới hạn ở câu tự nhiên |
| A + B + C | Đạt trên mẫu thử | 28 trường hợp tiền và 9 trường hợp chia, 2 cỡ mỗi nhóm. Bảy phép kiểm bộ phân tích đều đạt. | Chưa chấm | 4434?4 · 68–78 | Chọn |

[Nhập số trước](../../output/QA27/R4-entries/denominations.json), [sau](../../output/QA27/R12-group/denominations.json). [Gõ từng phím lần 1](../../output/QA27/R5-forms/split.json), [lần 2](../../output/QA27/R11-group/split.json), [sau sửa](../../output/QA27/R12-group/split.json). Giữ chữ viết tắt đang nhập đến khi rời ô. Xóa số tiền của đơn vị cũ, không quy đổi tự động. Mã tại [MoneyInput](../../src/apps/web/src/features/MoneyInput.tsx), [quy tắc](../../src/apps/web/src/features/assistant/companionInput.ts), [chia chi phí](../../src/apps/web/src/features/SplitExpense.tsx). Nếu có chuỗi bị hiểu nhầm, chặn cách viết đó và cho nhập từng chữ số, giữ xác minh số nguyên ở máy chủ. Không hoàn nguyên sang bản gõ lệch tiền.

### B07 · Tìm theo ý định, giá và nguồn cẩm nang

**Trọng số Dữ liệu.** · E05 E06 E07 E08 E09 E60 E61 E80 E81 E82 E84 E85 Q22 Q23 Q24 Q25 Q28 Q29 Q30 Q31 Q32 Q33 Q34 Q35 Q37 Q38 Q91 D19 D27 D28 C05 C06 C07

- **A** · Chuẩn hóa dấu, đơn vị và từ đồng nghĩa theo ngữ cảnh, giữ loại đối tượng và điều kiện lọc đã chọn.
- **B** · Tách ý định thành địa điểm, loại trải nghiệm, trần giá, đơn vị tính, thời gian, ngôn ngữ, sau đó truy vấn theo loại.
- **C** · Kết hợp khớp tên chính xác, tìm gần đúng có kiểm soát và kết quả thay thế có giải thích. Tách quyền được tìm thấy khỏi điều kiện được đề xuất.

**Phép thử đã chọn.** Chạy “Bún bò Huế”, “bún bò Huế dưới 50k”, “coffee in da lat under 50k”, “ca phe da la”, câu không dấu, tên riêng và tiêu đề cẩm nang công khai. Tách dưới 100k với tối đa 100k. Chỉ xếp quán đúng giá vào kết quả chắc chắn, phân riêng chưa có giá. Giá theo phần ở quán, phí vào cửa ở điểm có vé, ngân sách cả chuyến ở lịch. Kiểm tên Hạ Long theo quyền xem và chính sách phân phối. Khi hết kết quả, có tiến độ thật hoặc lối ra. Đo độ đúng nhóm, top kết quả, tỷ lệ rỗng sai, độ trễ và chi phí mỗi truy vấn.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Rỗng sai hoặc sai đơn vị | Thiếu nhóm quán tiếng Anh và món Huế có mức giá, từng hiện phí vào cửa cho món ăn. | Chưa chấm | — | Loại |
| A | Chưa đủ | Đổi từ khóa không giải quyết nhãn giá theo đối tượng. | Chưa chấm | — | Chỉ dùng làm bước đầu |
| B | Qua nhánh phân loại | Món ăn theo phần, không dùng phí tham quan thay giá còn thiếu. Chưa xử lý ca thiếu một chữ. | Chưa chấm | — | Kết hợp C |
| C + A + B | Qua đối chứng hữu hạn | Ba khung, bốn quán, ba nơi bán món. 8 trang rỗng, dừng cho phép chọn sau trang 3 và 6. 13 trạng thái phân phối. | Chưa chấm | 443443 · 73 | Chọn |

Trong lần chấm đầu, tài nguyên chưa đo nên khoảng điểm là 65–75. [Đối chiếu 144 lượt tìm](../../output/QA27/R58-mixed-1/query-cost.json) ngày 02/01/2027 bổ sung bằng chứng cho mức 4 về tài nguyên trên mẫu này. Với 24 cặp cùng trả đủ kết quả, số đọc trung bình giảm 30 → 25. Trong 18 cặp đo được cả hai thời gian, trung vị tới liên kết đúng giữ ở 193 ms, p95 từ 214 xuống 199 ms. Những câu từng rỗng nay trả đủ kết quả, có thêm hai lượt đọc cho dấu lưu ở những câu đó. [Số liệu theo từng câu](COST.md#chi-phí-của-sáu-truy-vấn-tìm-địa-điểm) tách hai trường hợp. Chưa đo với dữ liệu ngoài sáu câu và giá niêm yết ngoài đời.

[Ca rỗng](../../output/QA27/R7-discover/venue.json), [sau](../../output/QA27/R12-group/venue.json), [phân trang](../../output/QA27/R8-discover/progress.json), [phân phối](../../output/QA27/R6-units/distribution.json). [Bộ tách ý định](../../src/packages/api-contract/search.ts) giữ nguyên tên riêng, chỉ khớp phần thiếu cuối trong câu loại địa điểm đã nhận diện. [Ngân sách quán](../../src/apps/web/src/features/venueBudget.ts) tách giá chưa biết. Đổi ý nếu xuất hiện trúng sai tên riêng. Có thể tắt riêng nhánh gợi ý gần đúng và giữ tìm chính xác. Không nới quyền xuất hiện trong tìm kiếm hay đề xuất.

### B08 · Khám phá và chi tiết địa điểm

**Trọng số UI/UX.** · E56 E57 E58 E59 E62 E83 Q14 Q15 Q16 Q17 Q18 Q19 Q20 Q26 D02 D05 D07 D21 D22 D23 D24 D26 N07 N08 N09

- **A** · Giữ ảnh chủ đạo và lưới hiện có, rút gọn mô tả, đưa trạng thái phụ vào chi tiết.
- **B** · Xen ảnh địa điểm đã xác minh với các gợi ý ngắn, giảm cụm toàn chữ và lặp tác giả, loại hình, khu vực.
- **C** · Tổ chức theo nhu cầu như một buổi trống, trời mưa hay đi nhóm, cho lưu nhanh và gợi ý gần nơi đã lưu.

**Phép thử đã chọn.** So ảnh đúng nơi, tỷ lệ nhận ra điểm, khả năng tìm lại, độ đa dạng, dung lượng ảnh và số hành động đến lịch. Đối chiếu 2/8 mục có ảnh với biến thể 4–5/8 khi có nguồn phù hợp. Không dùng ảnh sai nơi để đạt chỉ tiêu. Kiểm VinWonders khác Bãi Sao qua ảnh, tiêu đề, lưu, ẩn, check-in và dữ liệu ghi. Giữ thứ tự 12→24→36, về thẻ 27 sau tải thêm, phân biệt làm mới thứ tự với ý mới. Kiểm tên “một buổi”, giờ mở cửa và khoảng trống dài. Ưu tiên lọc hợp lệ và chấm điểm nhẹ, cache đúng phạm vi. Đề xuất nặng hơn phải thắng về chất lượng và chi phí.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Sai nguồn | 4 khung lấy bìa và hành động check-in từ điểm cha khi xem ý tưởng khác. | Chưa chấm | — | Loại ở chi tiết |
| A | Thiếu căn cứ ảnh | Dùng lại bìa Bãi Sao cho VinWonders hoặc đổi mỗi tiêu đề đều còn nguy cơ nhầm nơi. | Chưa chấm | — | Loại ở chi tiết |
| B | Giữ ở lưới có ảnh xác minh | Các trang nối tiếp giữ tiền tố. Không dùng thêm ảnh chưa đối chiếu. | Chưa chấm | — | Đo riêng tỷ lệ ảnh |
| C + B | Qua kiểm tra định danh | 4 khung không còn check-in nhầm. Đích lưu riêng. 3 khung về thẻ 27 theo hai cách, 20 → 40 → 60. | Chưa chấm | 4434?4 · 70–80 | Chọn cho trang ý tưởng |

[Trước](../../output/QA27/R9-ideas/ideas.json), [sau](../../output/QA27/R10-ideas/ideas.json), [hai đích](../../output/QA27/R10-ideas/two-targets.json), [quay lại](../../output/QA27/R16-shelf/position.json). [Chi tiết](../../src/apps/web/src/features/PlaceDetail.tsx) dùng tên ý tưởng khi không có ảnh đúng nơi. [Mẫu chuyến](../../src/apps/web/src/features/TripSamples.tsx) nêu rõ khoảng nghỉ giữa hai điểm, ví dụ 10:30–15:00. Nếu định danh thiếu, chỉ giữ ý tưởng và đích lưu đã xác minh. Tạm ẩn hành động có nguy cơ ghi nhầm.

### B09 · Bảng tin, thảo luận và mạch quay lại

**Trọng số UI/UX.** · E01 E02 E03 E75 E76 E77 E79 E87 E91 Q01 Q02 Q03 Q04 Q05 Q06 Q10 Q11 Q12 Q90 D01 D03 D04 D10 D11 D14 D18 D20 D38 C03 C04 N01 N02

- **A** · Rút ngắn hàng thông tin tác giả, gom nhãn tuyển tập và ưu tiên tuyến gắn với bài.
- **B** · Dùng mẫu theo loại nội dung gồm ảnh, nhật ký, câu hỏi, cẩm nang. Hiện một hành động chính theo từng loại.
- **C** · Đưa tóm tắt tuyến kèm số điểm ngay dưới câu chuyện, mở chi tiết theo nhu cầu, bảo toàn neo đọc theo ID.

**Phép thử đã chọn.** So khả năng nhận ra địa điểm và bước tiếp theo, vị trí cuộn, tiêu điểm, độ dịch khi tải muộn và số bước trở về. Phục hồi đúng bài, không chỉ đúng số pixel. Kiểm bài 1, 3, 6, 7, 9 và 24 liên kết. Xử lý riêng ảnh thiếu, thông tin giấy phép dài và bưu thiếp lật. Tuyệt đối không giả mạo tác giả, thời gian hay lượt tương tác để tạo cảm giác đông người.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Mất tiêu điểm | 4/4 rời liên kết cẩm nang rơi về BODY. Thảo luận 5/5 chưa vào ô nhập. | Chưa chấm | — | Loại |
| A | Đạt phần nhãn | 24 nguồn, 48 lần cùng phút còn 6. Dẫn nguồn 320 px giảm 268 → 139 px. | Chưa chấm | 44?4?4 · 64–84 | Giữ cho byline, thiếu neo đọc nếu đứng riêng |
| B | Chưa xác minh | Mẫu theo loại đã có, thay khuôn đồng loạt không sửa được R66 và R90. | Chưa chấm | — | Không chọn viết lại |
| C + A | Qua trong mẫu | 90/90, 24 ID cùng thứ tự qua 5 vòng. Sai lệch tối đa 0,39 px. 5/5 vào ô bình luận, 4/4 về thẻ cẩm nang. | Chưa chấm | 5454?4 · 78–88 | Chọn |

Giả thuyết là mất đích khi tiêu điểm đã chuyển. [Gốc](../../output/QA27/R16-shelf/stability.json) và [sau](../../output/QA27/R18-stableB/stability.json) ghi từng bước. ReadingPosition và useReadingReturn phân biệt đích trên kệ với bài, ghi neo trước khi thanh điều hướng chiếm tiêu điểm. Community và postOpen chỉ đưa khách vào ô nhập khi chọn thảo luận. [Nội dung đến trễ](../../output/QA27/R20-cards/slow-places.json) giữ khoảng cho thẻ chưa có tên và chưa cho bấm. Nếu thay vị trí hoặc có link mù khi mạng chậm, mở lại riêng phần này.

**Trận nhãn và nguồn.** Đổi giờ trong dữ liệu bị loại vì tạo sai lịch sử. Ẩn cả nguồn cũng bị loại. A gộp mốc cùng phút ở tiêu đề nhóm, luôn giữ dấu tuyển chọn và hai thời gian trong chi tiết. Không thay thứ tự, thời gian gốc hay số đếm. [Đầu](../../output/QA27/R22-collection/edition24.json) và [sau](../../output/QA27/R24-distribution/edition24.json). Bài lẻ và hai thời điểm cách ngày được kiểm riêng. So [dẫn nguồn](../../output/QA27/R13-community/credit.json) với [đích liên kết giữ nguyên](../../output/QA27/R14-anchors/credit.json). Có thể quay lui hiển thị trong PostCard và community-journal.css riêng, giữ phần phục hồi. Không quay về cách cũ nếu rơi tiêu điểm.

### B10 · Đăng bài, cẩm nang, khoảnh khắc và nháp

**Trọng số UI/UX.** · E65 E66 E67 E68 E69 Q85 Q86 Q87 Q88 Q89 D08 D09 D15 D16 D17 C17 N05 N06

- **A** · Giữ menu bốn lựa chọn, ưu tiên ô viết và đối tượng xem, gom cấu hình nâng cao.
- **B** · Trình soạn ngắn có thể mở rộng khi thêm điểm, lịch hoặc khoảng chi.
- **C** · Dùng các bố cục theo loại nội dung với cùng cơ chế lưu nháp, phục hồi và xác nhận công bố.

**Phép thử đã chọn.** So thao tác tới ký tự đầu, xác định đúng người xem, tỷ lệ phục hồi nháp và khả năng tìm tùy chọn nâng cao. Giữ bảng nhỏ cạnh nút Tạo, không làm mờ toàn màn cho lựa chọn nhỏ. Thử emoji, tải lại, đóng tab, hết hạn, đổi tài khoản, rời lúc chưa lưu. Cẩm nang có 19:00 → 08:00 → 08:00 cùng ngày phải được phát hiện. Phân biệt qua đêm có chủ ý. Cho lưu nháp chưa hoàn chỉnh, không công bố lịch vô lý mà thiếu xử lý rõ. Đo cả bước xuất bản trong môi trường thử.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Có thể công bố giờ lùi | 3/3 chuỗi không hợp lệ vẫn được lưu. 4 nháp cũ bị kẹt khi thử lại. | Chưa chấm | — | Loại |
| A | Đạt phần lối vào | Bốn lựa chọn, hai chiều Tab và Esc. 18/18 chuỗi chuyển động sau sửa. | Chưa chấm | 44?4?4 · 64–84 | Giữ menu nhỏ |
| B | Chưa xác minh | Rút gọn tiếp có thể làm khó tìm đường nhập chi phí. Chưa có số đo người dùng. | Chưa chấm | — | Chưa thay khung soạn |
| C + A | Qua trong mẫu | 3/3 lịch sai bị từ chối, nháp vẫn mở được. 4/4 chuỗi mất phản hồi qua, 4/4 ý định cũ phục hồi. | Chưa chấm | 5454?4 · 78–88 | Chọn, tách lưu nháp và công bố |

[Gốc](../../output/QA27/R9-ideas/guide-order.json), [xử lý giờ](../../output/QA27/R20-cards/guide-order.json), [qua đêm và tương thích](../../output/QA27/R20-cards/legacy.json). Tự sắp im lặng bị loại do có thể thay thứ tự có chủ ý. Hỏi người viết trước khi xếp lại hoặc xác nhận các điểm song song, bắt buộc kiểm lại phía API. Cẩm nang qua đêm chia theo ngày. Sửa riêng GuideEditor, social.ts và guides.ts. [Nháp](../../output/QA27/R11-group/drafts.json) khác thời hạn 24 và 168 giờ, không trộn kho. [Soạn và quyền riêng](../../output/QA27/R21-writer/writer.json). Không xem thao tác tự động là thước đo sự dễ học.

**Trận tương thích.** Xóa trạng thái đang gửi có thể tạo bản thứ hai. Gửi lại câu lệnh cũ có thể vướng kiểm tra giờ mới. Chọn tra cứu biên nhận đúng người và nội dung, 2 bản đã có không ghi lại, 2 bản chưa có ghi 1 lần sau khi sửa. Khi mất mạng giữ trạng thái, không suy đoán đã công bố. Máy chủ cũ thiếu đường tra cứu nên nếu lùi giao diện vẫn duy trì API mới và chỉ tạm hoãn công bố cũ. Đối chiếu lại bằng legacy và publication nếu đổi chuẩn biên nhận.

### B11 · Hôm nay, ghim và vòng đời chuyến

**Trọng số Dữ liệu.** · E49 E50 E51 E52 E89 Q57 Q58 Q59 Q60 Q61 Q63 D37 C12 N10

- **A** · Ưu tiên trạng thái đóng đã xác nhận trước trạng thái suy ra từ ngày ở mọi màn.
- **B** · Thống nhất quy tắc trạng thái, đếm và đổi trạng thái giữa danh sách, chi tiết và Hôm nay.
- **C** · Kết hợp trạng thái thống nhất với khu vực “Việc tiếp theo” riêng, tách khỏi chuyến đã ghim và kỷ niệm.

**Phép thử đã chọn.** Thử trước, trong, sau chuyến, chưa chốt, đã đóng, mở lại, ghim cũ, giao ngày và hai chuyến cùng lúc. Không tự bỏ ghim. Kiểm chọn đúng ngày và giữ qua tải lại. Dự báo giả định phải ghi rõ, 19:00 trừ 35 phút là 18:25, báo trễ và bỏ qua cá nhân không sửa cả nhóm. Không tự thay đổi kế hoạch thay khách.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Đóng vẫn ghi đang đi | Hai kích thước tái hiện khi ngày đi là hôm nay. | Chưa chấm | — | Loại |
| A | Thiếu toàn tuyến | Đổi tên ở danh sách không sửa lựa chọn gợi ý hay chi tiết. | Chưa chấm | — | Loại |
| B | Đạt | Hai lượt đóng, tải lại, mở lại. Kiểm cả quy tắc ngày chưa chốt, chuyến đóng, ghim cũ và đổi múi giờ. | Chưa chấm | 44?4?4 · 56–86 | Chọn |
| C | Đạt phần đã có | 4 khung giữ ghim, lối tới lịch tới nằm trước ảnh khi ghim cũ. Bỏ qua riêng không thay đổi lịch chung. | Chưa chấm | 4444?3 · 69–79 | Giữ nhắc sắp đi có sẵn, dùng chung B |

[Trạng thái trước](../../output/QA27/R11-group/lifecycle.json), [sau](../../output/QA27/R12-group/lifecycle.json), [ghim và giao ngày](../../output/QA27/R28-native/today.json), [đang đi](../../output/QA27/R25-account/live.json). Ưu tiên trạng thái đóng trong journey, Trips, TripMemories và nextTripForToday. Tách việc gợi ý chuyến tới khỏi hành động đổi ghim. 19:00 trừ 35 ra 18:25. Nếu quay về ghim sau tải lại sai ngày hoặc lịch chung đổi khi bỏ qua, giữ danh sách và tắt gợi ý tự động ở bản thử. Không thay dữ liệu ghim để chữa nhãn.

### B12 · Nhóm, bình chọn, hành lý và việc chung

**Trọng số Dữ liệu.** · E18 E19 E42 E43 E44 E45 E46 E47 E48 Q82 Q83 C15

- **A** · Sửa mặc định và thông báo ngay tại trường, giữ dữ liệu khi đổi loại.
- **B** · Tạo quy tắc kiểm tra theo trạng thái và vai trò, kiểm lại ở thao tác ghi.
- **C** · Cho phép lưu nháp an toàn, tính trước tác động và chỉ mở gửi khi dữ liệu đủ hợp lệ.

**Phép thử đã chọn.** Giữ mã vé khi chuyển mục hoặc cảnh báo trước khi bỏ. Kiểm nhắc −1, 0, 365, 366. Không cho một người vừa chính vừa thay nếu quy tắc sản phẩm cấm. Một ngày phải mặc định một ngày, hạn bình chọn trước lúc cần quyết định hoặc nêu rõ không còn hạn khả thi. Kiểm quyền chủ, thành viên, người bị thu hồi, người ngoài, hành lý, việc riêng và ngày giao nhau. Không làm lộ mã đặt chỗ riêng trong dữ liệu dùng chung.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Sai hạn | Lịch một ngày mặc định hai. Mở bình chọn sau ngày đi vẫn trả 200. Mất mã vé khi đổi loại. | Chưa chấm | — | Loại |
| A | Chỉ đủ ở biểu mẫu | Sau khi giữ nháp, đổi qua hai loại vẫn còn mã. Không có mã trong yêu cầu gửi hành lý. 0 và 365 hợp lệ. | Chưa chấm | 44?4?4 · 56–86 | Dùng ở khu vực chuẩn bị |
| B | Qua mẫu | Từ chối mở thiếu hạn 409, hạn đúng đầu ngày 422, thành viên không được mở 403. Hai vai trò trùng cũng bị chặn. | Chưa chấm | 54?4?4 · 62–92 | Bắt buộc cho mọi lần ghi |
| C + B | Qua mẫu | Nháp 1 ngày được giữ riêng khi chưa có hạn. Lệnh hợp lệ gửi lại giữ nguyên vòng. Kiểm lại quyền và đồng hồ khi mở. | Chưa chấm | 5454?3 · 79–89 | Chọn cho bình chọn |

[Trước](../../output/QA27/R11-group/round.json) và [sau](../../output/QA27/R12-group/round.json). TripRounds lấy ngày đầu có thể chọn theo vùng giờ chuyến. Hợp đồng cho phép thiếu hạn khi ở nháp. Máy chủ kiểm trong giao dịch. Tách đóng khỏi mở để vòng đang tồn tại không bị mắc kẹt. Nếu máy khách cũ đọc sai hạn trống, giữ dịch vụ kiểm hạn và ngừng mở vòng mới đến khi nâng ứng dụng.

**Việc cá nhân và việc chung.** [Kiểm riêng](../../output/QA27/R28-native/preparation.json) loại phương án cất tất cả vào kho trình duyệt vì mã đặt chỗ có thể lưu quá phiên. Preparation giữ trong bộ nhớ đúng loại, không chia sẻ mã. Chặn cả số thập phân, số âm, trống và 366. Từ Hôm nay, 1 việc còn hạn giảm còn 0 sau đánh dấu. [Phân công](../../output/QA27/R12-group/team.json) và [quyền](../../output/QA27/R12-group/roles.json) giữ lối bỏ người thay mà không đổi người chính. Khi phải lùi biểu mẫu, cảnh báo trước khi đổi loại và giữ kiểm tra khi lưu.

### B13 · Hồ sơ, trợ giúp, riêng tư và bản địa hóa

**Trọng số UI/UX.** · E70 E71 E72 E73 E74 E86 Q84 Q92 Q93 Q94 Q95 C18 C20

- **A** · Làm rõ nhãn Bài riêng, quyền tài khoản, đường về, ngôn ngữ và tình trạng hỗ trợ.
- **B** · Hợp nhất thành phần dùng chung theo ngữ cảnh, chuyển ngôn ngữ đồng nhất và phục hồi tiêu điểm.
- **C** · Kết nối luồng hỗ trợ và báo cáo hiện có với trạng thái có thể kiểm tra. Nếu chưa có nơi nhận thật, cung cấp mô tả đã loại thông tin riêng và hành động sao chép rõ ràng.

**Phép thử đã chọn.** Đối chiếu hiển thị xem như khách với phiên sạch và tài khoản đúng vai trò. Kiểm trang riêng, ảnh, liên kết, thông báo, tin nhắn, tiêu đề tab, trợ giúp và báo cáo đúng đối tượng. Không ghi “đã gửi” khi chưa có xác nhận nơi nhận. Không tạo một kênh liên hệ giả. Thử hai ngôn ngữ, hai tab và tải lại.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Thiếu đồng bộ | Tiêu đề và ngôn ngữ hai tab có thể khác nhau. Mẫu báo lỗi chưa xác định được màn hình. | Chưa chấm | — | Loại |
| A | Đủ ở nhãn | Tách bài riêng và quyền tài khoản. Hai bước đi từ hồ sơ tới quyền tài khoản. | Chưa chấm | 44?4?4 · 64–84 | Giữ |
| B | Qua mẫu | Đổi cả hai chiều qua hai tab, tải lại tiêu đề vẫn đúng. Chủ thấy 3 ảnh, khách và chế độ xem thử mỗi bên thấy 1. | Chưa chấm | 5444?4 · 76–86 | Chọn cùng A |
| C | Qua phạm vi tự trợ giúp | Sao chép nội dung đã chỉnh. Không mang truy vấn đường dẫn. Biểu mẫu báo cáo nhận đúng mã cẩm nang. | Chưa chấm | 44?4?4 · 64–84 | Giữ sao chép, chưa mở gửi trợ giúp |

[Cài đặt](../../output/QA27/R12-group/settings.json), [hồ sơ](../../output/QA27/R12-group/profile.json), [đóng lớp](../../output/QA27/R18-stableB/inbox-modal.json), [khiếu nại theo đối tượng](../../output/QA27/R24-distribution/guide-back.json). Nạp ngôn ngữ theo phiên bản, không ghi ngược khi nhận sự kiện từ tab khác. Nếu gặp vòng lặp, gỡ phần nghe sự kiện trong language, giữ lựa chọn riêng sau tải lại. Companion dùng tên màn hình trong danh mục, bỏ tham số, có bản xem trước để sửa và sao chép. Vô hiệu gửi ra ngoài vì chưa có nơi nhận được xác nhận. Không suy ra hỗ trợ viên đã nhận. Nếu lộ chi tiết, thu mẫu về ba câu hỏi trống và giữ lối mở tài liệu.

### B14 · Kiểm chứng liên tầng và chi phí vận hành

**Trọng số Dữ liệu.** · E32 Q80 D38 C14 C19

- **A** · Giữ kiến trúc hiện tại, thêm kiểm tra hợp đồng và đo luồng chậm nhất.
- **B** · Tách phần đọc tốn chi phí hoặc nguồn trạng thái chỉ khi truy vết chứng minh đang lặp dữ liệu.
- **C** · So xử lý theo lô, cache có phiên bản hoặc tính trước theo nhu cầu với bản đọc trực tiếp và khả năng quay lui.

**Phép thử đã chọn.** Áp dụng chéo cho B01–B13. Đo truy vấn lặp, hàng đọc, payload, ảnh, độ trễ p50/p95, số lần ghi, chi phí dự tính cho mỗi hành trình thành công, lỗi phục hồi, quyền và tiêu điểm sau chuyển lớp. Giữ giải pháp nhỏ nếu hiệu quả tương đương. Không bổ sung hạ tầng chỉ để có thêm công nghệ. E32 yêu cầu vào xem trước CSV có tiêu điểm hợp lý, không rơi về BODY.

| Phương án | Điều kiện bắt buộc | Mẫu và chỉ số | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|---|
| 0 | Không đạt phục hồi | Hai ca xem CSV mất tiêu điểm. 30 dấu riêng lẻ cần 60 lượt đọc quy đổi mỗi mẫu. | Chưa chấm | — | Loại |
| A | Cần cho đối chứng | Đo trực tiếp kết quả mỗi ID, phát hiện đọc phiên lặp. Sửa tiêu điểm vào tiêu đề xem trước. | Chưa chấm | 5454?4 · 82–92 | Giữ kiểm hợp đồng và đối chứng |
| B | Loại lưu kết quả dài hạn | Cần vô hiệu hóa khi đổi tài khoản, sửa ở tab khác hoặc thu hồi quyền. Không có bằng chứng cần thêm lưu trữ. | Chưa chấm | — | Không chọn cache bền |
| C + A | Qua mẫu | 30 ID, 6 lượt mỗi mật độ. 0, 3, 30 đã lưu cần 2, 4, 31 lượt đọc quy đổi. Bảo toàn kết quả và người xem. | Chưa chấm | 545454 · 92 | Chọn gộp cùng phiên |

[Trước](../../output/QA27/R14-anchors/markers.json), [sau](../../output/QA27/R15-batch/markers.json), [kiểm lại](../../output/QA27/R30-join/markers.json). Mục tiêu là bỏ chi phí cố định theo nút. Bốn yêu cầu còn một, số đo gồm cả màn hình điện thoại 50/45/45 → 44/39/39, desktop 47/45/45 → 41/39/39. Hàng đợi ngắn trong bookmarkQueue giới hạn theo phiên, kiểm tra ID, dùng đường cũ nếu API chưa hỗ trợ. Quay lui phía gọi trước, giữ API, không cần sửa dữ liệu. Đối chiếu [giới hạn truy vấn](https://firebase.google.com/docs/firestore/query-data/queries#limits_on_or_queries) và [cách tính chi phí](https://firebase.google.com/docs/firestore/pricing). Phép đếm tại lớp ứng dụng chưa bao gồm phí chỉ mục, listener và truyền dữ liệu thật.

**Chi phí riêng và tải.** [Kiểm tra sổ](../../output/QA27/R1-ledger/ledger-trial.json) dùng bản chụp nhất quán. Chỉ trả trạng thái không đổi khi khớp người, phạm vi và phiên bản. [Lỗi mạng](../../output/QA27/R34-boundaries/ledger-edges.json) và [xem trước](../../output/QA27/R33-p1/E55.json) kiểm trạng thái sau ghi, tiền và tiêu điểm. [Tải nhẹ](../../output/QA27/R30-join/pressure.json) gồm 120 thao tác, 480 lượt đọc và 40 lượt ghi quy đổi trên trình giả lập. Ba đợt đồng thời 1, 3, 1 có p95 ghi lần lượt 96, 93, 96 ms. Không suy rộng thành sức chứa công khai. Nếu không xác minh được phiên bản sổ, giữ dữ liệu đang nhập, yêu cầu đọc lại và khóa xuất.

## Kiểm lại các lựa chọn sau tích hợp

**B07 · Xác định nơi phù hợp túi tiền.** Trên [ba khổ sau khi tích hợp](../../output/QA27/R56-query-1/venue.json), câu hỏi bằng tiếng Anh và tiếng Việt cùng cho bốn quán cà phê. Với trần dưới 50.000 đồng, hai quán tùy món và hai quán vượt mức chi. [Ba quán bún bò](../../output/QA27/R56-query-1/venue-390-4.png) đều ghi chưa rõ giá, đơn vị mỗi phần. Không có quán nào được xác nhận ở trong mức chi. [Thử đúng biên](../../output/QA27/R56-query-1/boundary.json) chuyển hai quán có giá thấp nhất 100.000 đồng từ vượt mức sang tùy món khi đổi “dưới” thành “tối đa”. Việc tìm được quán không chứng minh giá hiện tại ngoài đời.

**B14 · Đo lại trên bản đã sửa phòng chat.** [48 lần mở](../../output/QA27/R56-browse-1/steady.json) giữ cùng tập đích và thứ tự trong 24 cặp. Lợi ích của đường gộp rõ nhất khi có nhiều nút cần đọc cùng lúc. Với Đã lưu trên máy tính, trung bình tăng 1,17 lượt do đường đọc ảnh. Trên khổ 390 px, trung bình giảm 1,17 lượt ở cùng đường đọc. [Chi tiết theo yêu cầu](COST.md) tách mốc đầu và mốc ổn định. Không suy mức tiết kiệm của 30 nút thành mức tiết kiệm của cả trang.

Đọc tài liệu công khai ngày 01/01/2027. Đối chiếu kho cục bộ tại 2e3e4040 và mã nội dung từng lượt trong [nhật ký](RUNS.md). Node 24.19.0, React 19.3.1, Playwright Core 1.65.1, Admin SDK 13.10.0, thư viện Firestore phía máy chủ 7.11.6. Các tài liệu nền mô tả hành vi chung, kết quả trong kho mới là căn cứ cho bản này.

| Bảng và rủi ro | Căn cứ ngoài và kiểm chứng độc lập | Điều kiện thay đổi lựa chọn |
|---|---|---|
| B01, B11, B12 · đồng hồ | [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat) và [múi giờ](../../src/packages/api-contract/schemas.ts), [kiểm cạnh tranh](../../output/QA27/R34-boundaries/time-edges.json) | Nếu dữ liệu múi giờ thiếu, không suy đoán từ giờ máy. Với lịch ngày chưa rõ, không tự áp dụng. Cờ xử lý lỗi đường đi không đổi quy tắc giữ điểm cuối và điểm ưu tiên. |
| B02, B06 · đọc sau ghi | [Giao dịch Firestore](https://firebase.google.com/docs/firestore/manage-data/transactions), [xử lý phiên bản](../../src/services/api/src/expenses.ts) và [đối chứng gửi lặp](../../output/QA27/R34-boundaries/road-races.json) | Dữ liệu khác phiên bản phải đọc lại. Tăng lượt đọc hợp lý để tránh ghép hai sổ. Nếu giao dịch chậm hoặc bị từ chối, không cho xuất số chưa xác minh. |
| B03 · chọn điểm | [Lưới CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/grid-auto-rows), [vòng tiêu điểm của hộp thoại](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [đo vùng bị cắt](../../output/QA27/R33-p1/E36.json) | Có tiêu điểm vẫn chưa đủ khi phần tử ở ngoài khung. Khi bên dưới thay đổi chiều cao, chỉ đưa nút đang được chọn vào vùng nhìn của hộp bên dưới. |
| B04 · thanh nổi | [Diện tích đích bấm, WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) và [phép đo thật](../../output/QA27/R37-browse/toolbar.json) | Chọn 44 px như mục tiêu của giao diện ở các nút chính. Kiểm riêng phần bị cắt và cản trở. Không xem kích thước hộp là chứng nhận tính tiếp cận. |
| B14 · đọc trạng thái lưu | [Truy vấn Firestore](https://firebase.google.com/docs/firestore/query-data/queries) và [lần đo các mật độ](../../output/QA27/R30-join/markers.json) | Nếu thay đổi hạn mức hoặc chi phí, kiểm lại theo số thẻ thực. Vẫn bắt buộc cùng người đọc, không trả nội dung qua API đánh dấu. |

### Các quyết định phát sinh

- **Điều hướng.** Nâng thứ tự lớp không loại được nút vô hình có thể bấm. Bỏ thanh khi cuộn làm mất lối ra. Giữ phương án D với mép thực của hai thanh. Xem [đo cuộn ngược](../../output/QA27/R28-native/dock-motion.json) và [chuyển sang Khám phá](../../output/QA27/R37-browse/toolbar.json). 3/3 trở về đúng y, đúng bài và nhận Shift+Tab. Chỉ đặt lại khi mở mới chưa có vị trí và không có đích trong trang. Không đặt lại khi Back. Mức tạm 5444?4, 76–86 theo cột UI. Khi lùi chỉ hoàn nguyên xử lý lượt mở mới nếu làm mất neo, giữ giới hạn bấm.
- **Ẩn lớp tạo.** 4/18 chuỗi cũ nhấn được một trong bốn mục khi chưa nhìn thấy, [mẫu cũ](../../output/QA27/R17-interactions/motion-edge-390-no-preference-1x-menu-open.json). Chỉ giảm thời gian mờ vẫn có thể hở một khung. Chọn thay đổi trong [CSS](../../src/apps/web/src/create-menu.css) cùng vô hiệu hóa khi đóng. [R35](../../output/QA27/R35-touch/motion-menu-gate.json) không ghi nhận chuỗi vi phạm. Mức tạm 4444?4, 72–82. Nếu tái diễn, bỏ chuyển động riêng của menu.
- **Ảnh biên tập.** Giữ khoảng chờ có ích cho bố cục nhưng không gắn được bộ quan sát vào liên kết chưa có. Buộc tải toàn bộ danh mục làm tăng dữ liệu không cần thiết. Bắt đầu quan sát khi đã có nguồn hợp lệ, rút thời điểm tải thành một thay đổi cục bộ trong PostCard. [R37](../../output/QA27/R37-browse/edition24.json) kiểm ảnh trên 3 khung, [phản hồi muộn](../../output/QA27/R37-browse/slow-places.json) có độ lệch 0 px. Mức tạm 4444?4, 72–82. Nếu ảnh lỗi, bỏ nhãn ảnh và cho phép đi tới địa điểm khi đã biết tên.
- **Trở lại hộp sửa lịch.** [R36](../../output/QA27/R36-plans/proof-access.json) loại phương án chỉ giữ tiêu điểm khi đổi cỡ chữ. Cuộn toàn trang có thể làm lệch danh sách gốc. Chọn giới hạn cuộn trong phần thân hộp, kiểm đúng phần tử còn hiện và còn giữ tiêu điểm. [R38](../../output/QA27/R38-query/proof-access.json) có 4/4 nút được khôi phục vào vùng bấm. Mức tạm 4444?4, 72–82. Nếu có ảnh hưởng tới màn khác, giới hạn riêng ở trình chọn ghim.
- **Hạn trả lời.** Với thay đổi múi giờ bỏ qua 00:00, phương án lùi về ngày hôm trước hoặc đẩy tới ngày sau đều sai. Tìm phút có thật đầu tiên của cùng ngày trong nhánh thiếu nửa đêm. Giữ lần xuất hiện đầu khi đồng hồ lặp. Nếu ngày không tồn tại thì không mở vòng. [Bộ đối chứng](../../src/services/api/test/rounds.test.ts) gồm Santiago, Kathmandu, Havana và Apia. Bản trước trượt hai trường hợp đầu trong [nhật ký](../../src/.local/qa27/target-regression.log). Nếu cơ sở giờ không nhất quán, chặn mở thay vì suy diễn hạn. Giữ nguyên quy tắc giao dịch khi đổi giao diện.
- **Quay lui.** [Diễn tập chéo hai API](../../output/QA27/R39-people/rollback.json) loại phương án thay toàn bộ bằng API 2e3e4040 sau khi đã có nháp không hạn và điểm song song. Phải giữ đường đọc, đường xác minh biên nhận và quy tắc quyền mới. Không chỉnh dữ liệu của tác giả để phù hợp với bộ đọc cũ.

### X012 và X013

Kiểm quyền khi mở, xem trước và tải. [R38](../../output/QA27/R38-query/report-access.json) và [R39](../../output/QA27/R39-people/report-access.json) giữ phản hồi chậm để phân biệt lỗi. Khi máy chủ đã trả 404 mà giao diện vẫn giữ nội dung sổ, chỉ đóng báo cáo là không đủ. Chờ kênh cập nhật tức thời cũng không bảo vệ được lúc mất kênh. Chọn loại bỏ dữ liệu đã đọc, kiểm lại quyền của đúng phiên, đồng thời hủy xác nhận cũ khi đóng hoặc tải xong. Cả sáu lần thu hồi đều ẩn sổ và hai lần mở lại chờ kiểm tra trên [R43](../../output/QA27/R43-circle/report-access.json). Với [phản hồi 200 bị giữ](../../output/QA27/R44-boundaries/ledger-edges.json), kiểm lại phiên trước khi tạo tệp. Không thể thu hồi tệp đã tải khi còn quyền. Nếu có sai lệch, dừng xuất tệp và giữ đường xác minh quyền mới.

### X014 và X017

- Nhóm bình chọn giữ quy tắc hạn theo ngày chuyến ở B12. Với biên đầu ngày bị bỏ, phép thử chấp nhận phút có thật đầu tiên của ngày, không đẩy mốc sang hôm sau.
- Trong B01, điểm ưu tiên và điểm cuối là cam kết với chủ chuyến. Khi cờ dự phòng đường đi tắt, chỉ chặn lúc ghi sẽ để lộ phương án không áp dụng được. [Đối chứng trực tiếp](../../src/scripts/qa27/route-guard.test.ts) dùng hàm ở 2e3e4040 và hàm đích với cùng ma trận. Hai phản ví dụ đổi B và D loại nhánh phụ thuộc cờ. Giữ ràng buộc khi tắt dự phòng, đồng thời kiểm lại tình huống không khóa vẫn có thể tiết kiệm. Khi lùi, bảo toàn giới hạn này ở cả giao diện và máy chủ.

### X015

Bản đọc sổ có tham số phiên bản có thể bỏ qua dòng giữ cọc nếu chỉ dựa vào tổng đã chi. Ghi cọc và hoàn cọc đều không thay đổi tổng. Việc luôn tải lại toàn bộ làm mất lợi ích của đối chiếu phiên bản khi nội dung không thay đổi. Dùng cùng giao dịch ghi để thông báo thay đổi dòng. [Kiểm tra](../../output/QA27/R44-speed/report-pages.json) có một dòng khi giữ cọc, hai dòng khi hoàn và cùng số đã chi sau hai lệnh. Khi gửi lại lệnh đã ghi không đổi phiên bản. Chỉ cho phép máy chủ đã có quy tắc trên ghi vào sổ đang sử dụng đối chiếu phiên bản.

### X016

Phát hiện khi rà luồng tải thêm trong [báo cáo](../../src/apps/web/src/features/ExpenseReport.tsx). Phiên bản trang kế khác phiên bản trang đầu. Bộ tải dừng ghép nhưng báo cáo chưa có cách tải lại ngay trong hộp. Không có bản ghi tương tác trước sửa để kết luận bao nhiêu lần người dùng gặp tình huống này. Ghép các dòng theo ID không sửa được chênh tổng, tự lặp có thể không dừng khi nhiều người ghi. Bản sửa trình bày trạng thái và để người dùng tải lại từ đầu. Bằng chứng [390](../../output/QA27/R44-speed/stale-cursor-390.png), [1536](../../output/QA27/R44-speed/stale-cursor-1536.png) và [đọc độc lập](../../output/QA27/R44-speed/report-pages.json). Trang thứ hai trả 200 nhưng phiên bản thay đổi. Số dòng chi tiết hiển thị trong báo cáo lúc báo lỗi là 0. Sau tải lại đủ 22 khoản, 22.231 đồng. Nếu phải lùi, duy trì kiểm tra phiên bản và khóa xuất ở trạng thái chưa khớp.

Các lựa chọn bị loại trên đều có phản ví dụ về nghiệp vụ hoặc thiếu đường hồi phục. Không tính điểm dự đoán thay kết quả kiểm tra. Giới hạn còn lại là độ trễ thực và chi phí theo tải nhiều người.

### X018 và X019

B09 và B12, trọng số giao diện. [Trước](../../output/QA27/R49-room/team-loop.json), lệnh đọc phòng đã xác nhận người dùng còn trong nhóm chat, mất quyền xem chuyến. [Ảnh](../../output/QA27/R49-room/team-loop-fresh-reply-390.png) vẫn có tên cũ và nút Cùng chọn. Các thẻ lịch bị ẩn đúng, API từ chối truy vấn lịch mới. [Lỗi thứ hai](../../output/QA27/R52-race/team-race.json) xuất hiện khi giữ phản hồi đọc phòng cho đến khi trình duyệt hiện câu trả lời của người dùng. Thao tác gửi hủy nhầm lần đọc đó.

| Phương án | Kết quả và chi phí | Dự kiến | Sau thử | Quyết định |
|---|---|---|---|---|
| 0 · Cập nhật riêng số chưa đọc | Máy chủ đã ẩn chuyến nhưng tiêu đề vẫn giữ tên, một nút sai quyền | Chưa chấm | Loại | Sai phạm vi hiển thị |
| A · Đọc cả hộp thư khi gửi và nhận từng tin | Nhiều lần đọc danh mục dù quyền không thay đổi. Cũng không xác minh được nếu chỉ đọc sau khi gửi | Chưa chấm | Chưa đo | Không chọn vì phát sinh lượt đọc thường xuyên |
| B · Cập nhật khi lần đọc phòng báo mất chuyến | [Qua khi chờ đọc xong rồi gửi](../../output/QA27/R51-team/team-loop.json), trượt ở thứ tự ngược lại | Chưa chấm | Loại | Bỏ sót kết quả đang chờ |
| C · B và giữ yêu cầu qua lần gửi của chính người đọc | Hai thứ tự, mỗi thứ tự hai khổ. Không còn tên cũ, không có nút của chuyến, còn quyền chat. Mới đo số thao tác, chưa tách chi phí từng lần gỡ quyền | Chưa chấm | 4443?4 · 68–78 | Chọn |

Căn cứ ngày 02/01/2027 gồm [xử lý phòng](../../src/apps/web/src/features/Connections.tsx), [tín hiệu tin đến](../../src/apps/web/src/lib/chatSignal.ts), [thứ tự bình thường](../../output/QA27/R53-team/team-loop.json) và [giữ phản hồi](../../output/QA27/R53-race/team-race.json). Khi lần kiểm độc lập trả phòng không còn liên kết chuyến, đọc lại danh sách và tiêu đề trực tiếp nếu đang dùng. Yêu cầu có thể bị thay thế khi có tin đến mới, đổi phòng hoặc mất quyền. Phải kiểm lại khi có kết nối, không thể thu hồi phần đã tải hợp lệ từ trước. Giữ kiểm soát quyền của máy chủ khi quay lui. Nếu phiên bản cũ có thể hiện lại tên chuyến, không cho nhóm bị ảnh hưởng quay về giao diện đó.
