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

## T17 · Ý tưởng và phân công · 22/12/2026 · 600bd93b

Chạy `src/scripts/check-m1.ps1 -Case ideas` với ba tính năng thử nghiệm M2 cùng bật. [Kịch bản](../../../../src/scripts/check-m2-ideas.mjs) · [Kết quả](ideas/result.json). Bốn tài khoản thử, kết hợp thao tác trên bản dựng Edge và gọi API bằng phiên đăng nhập. Kiểm phân quyền ở server, không tuyên bố đã theo dõi trực tiếp màn hình người bị thu hồi.

- Hai người đề xuất Hồ Xuân Hương đồng thời với cùng mã, người đầu từ bài và người sau từ danh mục. Cả hai nhận cùng ID đề xuất, giữ hai lời nhắn. Hai người ủng hộ, ba yêu cầu chỉ có hai phiếu. Hai người thêm vào lịch, một 200 và một 409. Khi gỡ bài nguồn ở emulator, lần đọc lại không còn nhãn nguồn đó. Không trả mã hay nội dung bài. Ba ghi chú nhóm vẫn còn. Hai điểm tự nhập cùng tên không tự gộp. Có thể bỏ qua hoặc đề xuất ghé thêm sau khi đã chọn.
- [Biểu mẫu cũ](ideas-first/discussion.png) đẩy người đóng góp xuống dưới. [Thảo luận hiện tại](ideas/discussion.png) đưa phần đọc lên, thêm một chạm mở ô ghi chú. Chọn người phụ trách ở ý tưởng đã được duyệt, khai hạn tương đối. [Xem trước lúc dời lịch](ideas/preview.png) cho thấy hạn 25/12 đổi thành 27/12 cùng hoạt động dời từ 26 sang 28/12. Không áp dụng khi chỉ mở xem. Ca thử đóng hộp thoại rồi gọi API đổi ngày hai lần cùng mã.
- Một việc chính, một lời nhắc nội bộ, không tạo trùng khi đổi ngày. Hoàn thành xóa lời nhắc, gửi lại xác nhận cũ không đổi kết quả. Thành viên bị thu hồi không đọc được, mời lại không thừa hưởng phân công. Cần gán lại. Chi phí trong ghi chú là ước tính, không ghi vào sổ.

| Rộng | Lần đầu | Đã chỉnh |
|---|---|---|
| 1440 | [Trước](ideas-first/task-1440.png) | [Sau](ideas/task-1440.png) |
| 1280 | [Trước](ideas-first/task-1280.png) | [Sau](ideas/task-1280.png) |
| 768 | [Trước](ideas-first/task-768.png) | [Sau](ideas/task-768.png) |
| 390 | [Trước](ideas-first/task-390.png) | [Sau](ideas/task-390.png) |
| 350 | [Trước](ideas-first/task-350.png) | [Sau](ideas/task-350.png) |

Năm kích thước mô phỏng, giữ tên việc và người phụ trách trong tầm nhìn. Ngày theo ngôn ngữ, nút hoàn thành rõ hơn. Quay lại trở về danh sách. Dữ liệu ít có lời dẫn. Các ảnh sau có thêm lối mở bình chọn do bật đồng thời. Không tràn ngang.

- Nhận xét phân trang theo 10, việc nhóm theo 20. Kiểm lại các nguồn khi mở và mỗi 90 giây lúc đang đọc. Một thay đổi ngoài chuyến có thể chưa hiện ngay. Màn thay đổi ngày chỉ xem trước các việc đã tải, có chỉ dẫn tải tiếp. Cờ `TRIPMATE_TEAM_IDEAS=off` tắt chức năng trên demo, giữ dữ liệu. Bản cũ chưa có thảo luận không được tự tạo tác giả hoặc nguồn. Dùng phiên bản ứng dụng có hỗ trợ trạng thái skipped để đọc lại.
- Chưa đủ F05 và F11. Chưa có màn gộp theo tọa độ, theo dõi nhiều ảnh nguồn, quản lý nhiều đầu việc trên một ý tưởng, mẫu hành lý, đặt chỗ riêng, nhắc đúng giờ hay PDF chọn trường. Không kết nối lịch ngoài.

[173 kiểm thử và đồng bộ token](ideas/tests.txt) đã qua, cùng OpenAPI, lint, typecheck và build.

## Khoản chia nâng cao và hoàn tiền · 22/12/2026 · 9e982d85

Dùng `src/scripts/check-m1.ps1 -Case split` với dữ liệu giả. [Kịch bản](../../../../src/scripts/check-m2-split.mjs) · [Bộ thử số nguyên](../../../../src/services/api/test/allocations.test.ts) · [Kết quả](split/result.json).

- Trong sổ chung, người quản lý mở “Chia nâng cao hoặc nhiều người trả”, nhập khoản, người ứng và cách chia. Xem lại rồi ghi. Chia đều, theo phần, tỷ lệ theo 1/100 điểm phần trăm hoặc số tiền cụ thể. Chỉ ghi khi tổng ứng và tổng chịu bằng nhau. Mỗi khoản lưu loại tiền gốc. Tính phần dư bằng số nguyên lớn, ưu tiên phần lẻ lớn nhất và phân xử hòa theo mã thành viên.
- Bữa sáng 100.000 ₫ gắn với hoạt động. Hai người ứng 60.000 và 40.000 ₫. Ba phần 33.333, 33.334, 33.333 ₫. Đã thử 6 đầu vào sai, 90% thay vì 100%, sai tổng và sai quyền. [Ảnh 1440](split/split-1440.png) · [1280](split/split-1280.png) · [768](split/split-768.png) · [390 tối](split/split-390.png) · [350](split/split-350.png). Không tràn hộp thoại.
- [Trước](split-first/refund.png) chỉ có tổng và câu giải thích. [Sau](split/refund.png) cho thấy ngay trong một màn 350 px ai được hoàn và phần chịu giảm bao nhiêu. Chọn khoản gốc để xem chi tiết, ghi lý do và xem trước. Có thể quay lại sửa số. Khoản hoàn 25.000 ₫ chia cho hai người ứng 15.000 và 10.000 ₫, phần chịu giảm 8.333, 8.334 và 8.333 ₫. Hai phiên đồng thời hoàn 75.000 ₫ còn lại trả 200 và 409. Phát lại cùng mã không tạo lần ba. Tổng và số dư về 0, bản gốc không đổi. [Hai đồng tiền sau loạt thử khác](split/journal.png) gồm 10,01 USD và 200.000 ₫. Không quy đổi. Màn so sánh dùng dữ liệu thử và đồng hồ thực của máy.
- Thử bằng Edge mô phỏng và API cùng phiên. Chỉ áp dụng khoản nâng cao mới khi bật X06 trên demo. Tắt cờ vẫn đọc được trong phiên bản này, không dùng ứng dụng cũ sửa dòng có phân bổ. Hoàn theo tỷ lệ còn lại, không hỗ trợ chỉ định người hoàn khác. Không có chuyển tiền. Chưa mở hoàn cho dòng cũ và không cập nhật ngược sổ cũ. Còn quỹ, đặt cọc, ngưỡng theo hạng mục, quyền với số dư khi đã rời và thử nối lại dài.

[177 kiểm thử và đồng bộ token](split/tests.txt) đã qua, cùng OpenAPI, lint, typecheck và build.

## Quỹ chung · 22/12/2026 · 04510a41

Chạy `src/scripts/check-m1.ps1 -Case fund` trên Edge mô phỏng, tài khoản và tiền thử. [Kịch bản](../../../../src/scripts/check-m2-fund.mjs) · [Kết quả](fund/result.json) · [Đóng quỹ](fund/contribute.png) · [Trả lại](fund/return.png) · [Tiền được giữ riêng](fund/held.png).

- Đề nghị, xác nhận, tranh chấp và hủy theo X06. Chủ chuyến muốn đóng vào quỹ cần một quản lý khác xác nhận. Người quản lý không tự xác nhận khoản của mình. Khi thu hồi quyền, không thể xác nhận (403). Cấp lại vẫn không hợp lệ với đề nghị cũ (409). Cùng lúc xác nhận và hủy chỉ một bên ghi được. Gửi lại cùng mã không ghi thêm. Không chuyển tiền.
- Quy ước thử nghiệm cho VND do nhóm phát triển chọn, chưa phải chính sách được duyệt cho phát hành. Mức đóng chỉ để nhắc. Quỹ gộp theo chuyến. Tiền còn của từng người bằng đã đóng trừ phần đã chi và khoản đã trả lại. Chi theo tỷ lệ số còn, phần chịu chia đều cho người được chọn. Ví dụ hai người đóng 300.000 và 200.000 ₫, ba người ăn sáng 150.000 ₫. Hai người ứng lần lượt 90.000 và 60.000 ₫, mỗi người chịu 50.000 ₫. Hoàn 50.000 ₫ khôi phục phần của hai người. Trả lại 240.000 ₫ không đổi cân đối. Còn 160.000 ₫ và chi ròng 100.000 ₫. Không ghi đè dòng gốc.
- [Quỹ trên điện thoại](fund/balance-390.png) · [Desktop](fund/balance-1440.png). Mở quỹ rồi chọn chi. Ô có thể chạm cả hàng để chọn người. Xem ngay phần trừ và phần chịu. Đóng bằng nút X hoặc Escape. Khi chưa có đóng góp, không đưa nút chi. So sánh cùng dữ liệu trước và sau khi thu gọn khoảng cách, làm rõ phần còn sau chi. 350 px thấy luôn hành động chính, có thể cuộn tới Quay lại. Cả hai màn không tràn ngang.

| Rộng | Bản đầu | Bản chọn |
| --- | --- | --- |
| 1440 | [Trước](fund-first/preview-1440.png) | [Sau](fund/preview-1440.png) |
| 1280 | [Trước](fund-first/preview-1280.png) | [Sau](fund/preview-1280.png) |
| 768 | [Trước](fund-first/preview-768.png) | [Sau](fund/preview-768.png) |
| 390 | [Trước](fund-first/preview-390.png) | [Sau](fund/preview-390.png) |
| 350 | [Trước](fund-first/preview-350.png) | [Sau](fund/preview-350.png) |

- Giới hạn hiện tại gồm 20 người có tiền còn và 100 tài khoản đã từng đóng. Trước khi xác nhận trả vẫn có thể chi, nên kiểm lại số khả dụng ở lúc xác nhận. Tối đa một đề nghị trả đang chờ mỗi người. Khi mất quyền tham gia, giữ riêng số còn và không mở hồ sơ. Chưa có kênh xử lý riêng cho thành viên cũ. Mỗi lần đọc tổng quan cần thêm tối đa 19 bản ghi quyền cho danh sách quản lý. Cờ X06 chỉ bật trong demo. Tắt cờ ẩn quỹ và ngừng ghi mới, giữ dữ liệu và các khoản chia. Không dùng phiên bản cũ để sửa sổ đã có phân bổ.

[179 kiểm thử và đồng bộ token](fund/tests.txt) đã qua, cùng OpenAPI, lint, typecheck, build và `-Case split`. Lần chạy lại `-Case finance` gặp hai phần cùng dùng kiểu hiển thị chi tiết. Đã đổi kịch bản sang chọn theo tên Quyền quản lý quỹ ở `93701051`. Kết quả chạy lại ghi ở phần tiếp theo.

## Ngân sách theo danh mục · 22/12/2026 · d5c0d730

[Kiểm tra bằng Edge](limits/result.json) · [Kịch bản](../../../../src/scripts/check-m2-limits.mjs) · [Biểu mẫu](limits/setup.png) · [Cá nhân](limits/personal.png) · [Vượt ngưỡng](limits/over.png) · [Sổ cũ](limits/legacy.png). Chạy `src/scripts/check-m1.ps1 -Case limits`.

- Chi phí → chọn chung hoặc riêng → mở Hạn mức → đặt số tiền, mã tiền và ngưỡng 1–100%. Nhắc trong sổ, không gửi ra ngoài. Mỗi danh mục một đồng tiền, mặc định nhắc 80%, độc lập với ngân sách cả chuyến. Cập nhật tổng theo danh mục trên cùng tài liệu lúc sửa, xóa, chi từ quỹ và hoàn. Không đọc thêm các trang chi phí. Khi chưa có thống kê cũ, không cảnh báo và không tự sửa dữ liệu cũ. Có thể gỡ riêng hạn mức.
- 80.000 ₫ trên 100.000 ₫ đạt ngưỡng 80%. 10,01 USD hiển thị riêng. Thêm 30.000 ₫ thấy vượt, hoàn 30.000 ₫ trở lại ngưỡng. Hai phiên ghi đồng thời nhận 200 và 409. Cùng mã gửi lại thành công. Hạn mức riêng 130.000 ₫ cùng khoản 125.000 ₫ không hiện với chủ chuyến. Từ chối chỉ định tài khoản khác, sai hạn mức, đổi hạn mức chung thiếu quyền. Tắt X06 ẩn giới hạn, giữ các dòng. Trên demo có thống kê rồi, ghi nhanh vẫn giữ thống kê khớp khi tắt.
- Lần đầu, thanh mặc định màu xanh và cần nhìn qua hai danh mục trống trước khi thấy cảnh báo. Bản chọn đưa mục có hạn mức lên đầu, giữ thứ tự khi số chi thay đổi và hiển thị số cùng cảnh báo bằng chữ. Đóng bảng để quay lại sổ. Các ảnh chụp cùng dữ liệu trên Edge mô phỏng. Không tràn ngang.

| Rộng | Lần đầu | Bản chọn |
| --- | --- | --- |
| 1440 | [Trước](limits-first/after-1440.png) | [Sau](limits/after-1440.png) |
| 1280 | [Trước](limits-first/after-1280.png) | [Sau](limits/after-1280.png) |
| 768 | [Trước](limits-first/after-768.png) | [Sau](limits/after-768.png) |
| 390 | [Trước](limits-first/after-390.png) | [Sau](limits/after-390.png) |
| 350 | [Trước](limits-first/after-350.png) | [Sau](limits/after-350.png) |

[Kiểm lại tài chính](limits/finance.json) · [Kiểm lại quỹ](limits/fund.json). Lần thử thứ hai phát hiện bộ chọn hàng cấp quyền cũ lẫn với hàng hạn mức. Đã thu hẹp vào Cân đối nhóm. Chạy lại trên bản đã sửa qua cả cấp/thu hồi đang mở, thu hồi rồi mời lại, tranh chấp, mất phản hồi chủ đích, hai xác nhận cùng lúc, bốn người về 0 và sổ cũ giữ nguyên. Đã qua OpenAPI, typecheck, lint, build.

[182 kiểm thử và đồng bộ token](limits/tests.txt) đã qua, gồm 3 ca mới cho tổng danh mục, dữ liệu cũ và mốc cảnh báo theo số nguyên.

## Đặt cọc · 22/12/2026 · 45f2c188

[Ca thử trên Edge](deposit/result.json) · [Kịch bản](../../../../src/scripts/check-m2-deposit.mjs) · [Ghi cọc](deposit/hold-390.png) · [Nhận lại một phần](deposit/release.png) · [Sổ sau ca tranh chấp](deposit/history.png). Chạy `src/scripts/check-m1.ps1 -Case deposit`.

- Chia nâng cao → chọn Đặt cọc → xem trước rồi ghi. Chạm dòng cọc gốc, chọn nhận lại hoặc tính phí, nhập nội dung và số tiền. Cho quay lại sửa trước xác nhận. Thử 200.000 ₫ ứng 120.000 và 80.000 ₫. Nhận lại 50.000 ₫ chưa đổi cân đối và tổng chi. Chuyển 150.000 ₫ thành chi phí, mỗi người chịu 50.000 ₫. Ghi hoàn toàn bộ khoản chi này, tổng và cân đối về 0. Khoản gốc nguyên vẹn. Hai phiên tranh chấp nhận lại hoặc dùng một khoản khác chỉ một bên thành công. Không tái sử dụng tiền cọc. Mỗi bản xuất chỉ thấy dòng tự ghi và loại giao dịch. Không thêm tên hoặc mã người chia.
- Bản chọn thêm số cọc còn sau bước xác nhận để thấy tác động ngay, không phải quay về sổ để tính. Cùng nội dung ở năm khung nhìn mô phỏng. 350 px vẫn thấy nút chính. Không tràn ngang.

| Rộng | Lần đầu | Bản chọn |
| --- | --- | --- |
| 1440 | [Trước](deposit-first/apply-1440.png) | [Sau](deposit/apply-1440.png) |
| 1280 | [Trước](deposit-first/apply-1280.png) | [Sau](deposit/apply-1280.png) |
| 768 | [Trước](deposit-first/apply-768.png) | [Sau](deposit/apply-768.png) |
| 390 | [Trước](deposit-first/apply-390.png) | [Sau](deposit/apply-390.png) |
| 350 | [Trước](deposit-first/apply-350.png) | [Sau](deposit/apply-350.png) |

- Bản thử chỉ hỗ trợ đặt cọc chung qua người quản lý, dùng phần chia dự kiến đã ghi lúc đặt cọc, không tích hợp nhà cung cấp. Các khoản trả thêm phải ghi riêng. Tắt cờ X06 dừng thao tác mới, phần đã ghi vẫn được phân loại trên ứng dụng hiện tại. Tránh dùng phiên bản cũ cộng các dòng lịch sử làm tổng. Chưa giải quyết số dư sau rời nhóm hay nối lại dài.

Chạy lại `-Case split` qua trên bản có cọc, đã chạy OpenAPI, lint, typecheck và build. Bổ sung một dòng xem trước số cọc còn sau xử lý và chạy lại `-Case deposit`.

## Bổ sung phạm vi X06 · 22/12/2026 · mốc 7a1e76dc

Quyết định trực tiếp của chủ sản phẩm cho bản web thử nghiệm F06.06

> Cho người đã rời mở mục đối soát riêng chỉ với khoản của mình, dùng quy trình hai bên. Không hiện lịch, thành viên hay sổ chung. Chặn khi bị chặn hoặc chuyển thành Viewer.

Giữ giới hạn môi trường demo, không cấp lại quyền chuyến. Không coi quyết định này là cho phép thay đổi dữ liệu cũ hoặc phát hành. Kiểm tra riêng với người tự rời, bị thu hồi, đổi vai, bị chặn và thao tác đang chờ.

## So sánh đề xuất nhập tay · 22/12/2026 · 74ab84d5

Trong Lịch trình → Ý tưởng và việc nhóm → Đề xuất nơi tự nhập. [Kịch bản](../../../../src/scripts/check-m2-near.mjs) · [Kết quả](near/result.json) · [Thảo luận](near/discussion.png). Đã qua `-Case near` và chạy lại `-Case ideas`. Dữ liệu địa điểm giả lập.

- Chỉ đề nghị khi trùng tên sau chuẩn hóa không dấu hoặc trong 100 m đường chim bay, ngưỡng thử nghiệm. Không dùng GPS. Không bắt nhập tọa độ. Hai ghim 35 m, ba lần đóng góp còn ba ghi chú và một phiếu. Chọn giữ riêng tạo dòng thứ hai cùng tên. Ghim ban đầu theo lịch khi duyệt. Nếu đề xuất đã được chọn, ghi trễ nhận 409. Viewer bị từ chối. Bật tắt cùng cờ Ý tưởng nhóm.
- Trên màn nhỏ khi cuộn xuống, tên vừa nhập đã ra ngoài khung. Thêm tên này trên khối so sánh để thấy cả hai trước khi chọn. Có thể chọn riêng hoặc quay lại sửa. Cùng dữ liệu trên Edge mô phỏng, không tràn ngang. Chỉ so các dòng nhập tay chờ duyệt đã tải, không tự gộp hai thảo luận cũ. Còn liên kết, nhiều ảnh và so chéo nguồn.

| Rộng | Lần đầu | Bản chọn |
| --- | --- | --- |
| 1440 | [Trước](near-first/join-1440.png) | [Sau](near/join-1440.png) |
| 1280 | [Trước](near-first/join-1280.png) | [Sau](near/join-1280.png) |
| 768 | [Trước](near-first/join-768.png) | [Sau](near/join-768.png) |
| 390 | [Trước](near-first/join-390.png) | [Sau](near/join-390.png) |
| 350 | [Trước](near-first/join-350.png) | [Sau](near/join-350.png) |

## Mục đối soát riêng · 22/12/2026 · 8d9c6500

Áp dụng quyết định ghi ở `7bb48691` trên web thử nghiệm. [Kịch bản](../../../../src/scripts/check-m2-mine.mjs) · [Kết quả](mine/result.json) · [Lối vào](mine/entry.png) · [Tranh chấp](mine/disputed.png) · [Mất phản hồi](mine/lost.png) · [Đọc lại sau tải trang](mine/closed.png). Chạy `src/scripts/check-m1.ps1 -Case mine` với Edge mô phỏng và emulator.

- Người tự rời vào Chuyến đi → dòng khóa → Đối soát sau khi rời nhóm. Bên còn trong chuyến mở mục cùng tên ở Cân đối nhóm. Hai bên so mã và số tiền trước khi tự giao dịch. Ứng dụng chỉ ghi nhận. Mã hiển thị là thông tin đối chiếu. Máy chủ dựng lại khoản và kiểm cả hai quyền trong cùng giao dịch, không tin mã do người khác cung cấp. Không cho chỉ định một tài khoản hoặc số tiền tùy ý.
- Mục riêng trả đúng hai dòng của tài khoản thử. Không có tên chuyến, lịch, mã người, tên người khác, chi tiết sổ hoặc khoản USD của hai thành viên khác. Sáu đường đọc (chuyến, tổng quan tiền, sổ, thành viên, lịch sử chung của phiên và khoản riêng cũ trong chuyến) đều từ chối. Màn danh sách phía sau có các chuyến khác tài khoản thử đang tham gia.
- Một khoản phải trả 100.000 ₫ và một khoản quỹ chờ nhận 50.000 ₫. Báo tranh chấp không đổi số dư. Người trả hủy rồi đề nghị lại. Hai phiên xác nhận nhận 200 và 409. Gửi lại mã thành công chỉ ghi một lần. Nợ về 0. Chủ chuyến đề nghị trả quỹ, người đã rời xác nhận. Tổng chi VND và USD không đổi. Mất phản hồi chủ đích rồi thử lại dùng đúng một mã. Tắt mạng, thu hồi bằng chặn và nối lại nhận 404. Không lộ biên nhận cũ khi chuyển thành Viewer. Viewer tự rời và người bị xóa khỏi nhóm không được mở.
- Chọn nhãn Bạn trả / Bạn nhận và làm nổi thao tác đúng bên. Tách mã dài thành hai cụm. Dữ liệu cùng kịch bản, mã thay theo chuyến thử. Không tràn ngang. Nút làm mới và xác nhận gần nhất giúp kiểm tra sau tải lại.

| Rộng | Lần đầu | Bản chọn |
| --- | --- | --- |
| 1440 | [Trước](mine-first/mine-1440.png) | [Sau](mine/mine-1440.png) |
| 1280 | [Trước](mine-first/mine-1280.png) | [Sau](mine/mine-1280.png) |
| 768 | [Trước](mine-first/mine-768.png) | [Sau](mine/mine-768.png) |
| 390 | [Trước](mine-first/mine-390.png) | [Sau](mine/mine-390.png) |
| 350 | [Trước](mine-first/mine-350.png) | [Sau](mine/mine-350.png) |

- Phạm vi bảo thủ. Chỉ ghi dấu tự rời cho Editor hoặc bạn đồng hành lúc X06 bật trên demo. Lần rời cũ không có dấu này không được tự mở lại. Không sửa ngược sổ. Chỉ chủ chuyến đề nghị trả phần quỹ còn của người đã rời, tối đa một tỷ VND mỗi lần. Mục riêng hiển thị xác nhận gần nhất và tối đa 60 dòng xét xử lý, chưa phân trang cho sổ rất lớn. Kiểm lại quyền mỗi lần đọc/ghi, khi trở lại tab, kết nối lại và sau 30 giây khi đang mở. Trước lần đọc tiếp theo, thông tin từng được phép có thể vẫn hiện. Ẩn khi bỏ tab, không lưu sổ ngoại tuyến. Tắt X06 chặn đường mới, giữ sổ và biên nhận. Chỉ dùng ứng dụng có hỗ trợ tính năng để xử lý tiếp khoản đang chờ.

[184 kiểm thử và đồng bộ token](mine/tests.txt) đã qua, cùng OpenAPI, typecheck, lint, build và [hồi quy đối soát bốn người](mine/finance.json). Hai ca mới bổ sung so tên và ranh giới 100 m của Ý tưởng.

## Chuẩn bị riêng và đặt chỗ · 22/12/2026 · 70138810

Từ lịch trình hoặc [Hôm nay](prep/today.png), chạm vào ổ khóa để xem danh sách. [Chưa có mục](prep/empty.png) → [chọn hành lý](prep/pack.png) hoặc [nhập đặt chỗ](prep/booking.png) → [xem ảnh hưởng khi dời lịch](prep/calendar.png) → [chọn nội dung in](prep/select.png).

| Edge mô phỏng | Bản thử đầu | Sau khi sửa |
| --- | --- | --- |
| 1440 sáng | [Trước](prep-first/list-1440.png) | [Sau](prep/list-1440.png) |
| 1280 sáng | [Trước](prep-first/list-1280.png) | [Sau](prep/list-1280.png) |
| 768 sáng | [Trước](prep-first/list-768.png) | [Sau](prep/list-768.png) |
| 390 tối | [Trước](prep-first/list-390.png) | [Sau](prep/list-390.png) |
| 350 sáng | [Trước](prep-first/list-350.png) | [Sau](prep/list-350.png) |

Cùng chín mục, cùng ngày chuyến. Lần sau cố định 07:40 ngày 24/12 giờ Việt Nam để thấy cả cảnh báo hạn hủy. Lần đầu chữ nút chính chìm vào nền do thanh công cụ lịch. Đã sửa, kiểm nền nút tự động và bỏ chữ “Chi tiết” lặp, giữ tên truy cập theo mục. Ở 350 px, ba hành động vừa một hàng, thấy thêm một món. Một lần chạm để đánh dấu, mũi tên mở chi tiết, Quay lại để trở về danh sách. Bảy hạn giống nhau gom thành một dòng mở rộng được. Đây là tự kiểm tra trên bản build.

- [Kết quả](prep/result.json) gồm hai phiên cùng tài khoản, Editor, bạn đồng hành và Viewer. Mất mạng rồi đổi Editor thành Viewer, nối lại gỡ biểu mẫu có mã đặt chỗ. Mỗi lần mở danh sách đọc tối đa 80 mục của người đang đăng nhập. Khi đang mở, đọc lại bản rút gọn sau 30 giây và khi nối mạng. Đổi tab ẩn sẽ đóng phần dữ liệu, có thể mất nội dung đang gõ. Cờ `TRIPMATE_PREPARATION=off` ngừng API và ẩn lối vào khi tải lại, giữ sổ riêng. Chỉ bật khi có Ý tưởng nhóm trên giả lập.
- Tám món đi bộ hai ngày trời mưa do người dùng tự chọn, thêm lại không trùng. Không có nguồn dự báo. Lời nhắc Hôm nay tính theo ngày. Hạn hủy do người dùng nhập, kiểm giờ cụ thể với nơi đặt. Chưa có nhắc đúng giờ hay kết nối lịch ngoài. Việc nhóm dùng phân công từ Ý tưởng.
- [Bản in thử](prep/output/pdf/checklist.pdf) đã chọn thêm nhóm đặt chỗ, bỏ mã, liên hệ và ghi chú. [Đối chiếu chữ](prep/pdf-check.json) xác nhận 51 tiêu đề đánh số xuất hiện đúng một lần và ba chuỗi riêng không xuất hiện. Xem [trang 1](prep/review-1.png), [trang 2](prep/review-2.png), [trang 3](prep/review-3.png). Kiểm QA gọi hàm in giả lập, dùng Chromium tạo PDF từ HTML và CSS của khung xem trước. Chưa thao tác hộp thoại in hệ điều hành hay gửi ra máy in.

[186 kiểm thử và kiểm đồng bộ token](prep/tests.txt) đã qua. OpenAPI, typecheck, lint và build thành công.

## Chuyển chủ trong bình chọn · 22/12/2026 · 19c9c484

- [Trước sửa](handoff/before.json), chuyển chủ lúc đang viết nháp làm chủ mới đọc được phương án chưa công bố. [Sau sửa](handoff/result.json), bản nháp được lưu riêng ở server, không có trong lịch sử chung. Cả khi tắt cờ bình chọn lúc chuyển rồi bật lại, chủ mới không nhận bản nháp cũ.
- Quy tắc thử nghiệm do mình chọn trên demo. Mỗi vòng gắn với một lần giữ quyền chủ chuyến. [Hộp thoại báo trước ở 350 px](handoff/handoff-warning.png). Khi bật cờ, vòng đang mở hoặc đã đóng chưa chốt được lưu riêng và [ghi lý do hủy ở lịch sử](handoff/handoff-history.png). Không ghi phiếu cá nhân vào lịch sử này. Gửi lại lệnh chuyển quyền không nhân đôi sự kiện. Khi tắt cờ, không ghi thêm lịch sử bình chọn và không khôi phục phiếu cũ khi bật lại. Bản nháp đã cất chưa có UI lấy lại.
- Chốt dời hoạt động từ 26 sang 28/12 bị từ chối vì khóa giờ. Mở khóa, thử phiên bản cũ vẫn bị từ chối, chốt theo bản mới thành công. Hai phiên cùng chốt chỉ tạo một kết quả. Vòng mới từ chối phiếu vòng trước. Cờ và API chỉ ở demo. Đã chạy OpenAPI, typecheck, lint, build và hai lượt Edge sau sửa.
- [Chạy lại T17](prep/group-regression.json) trên 70138810 sau bổ sung chuẩn bị. Một phân công, một lời nhắc, hoàn thành không còn nhắc. Gỡ người nhận mất quyền đọc và mời lại không khôi phục quyền đánh dấu cũ.

## Ảnh theo từng đóng góp · 22/12/2026 · 4ad3f80d

Hai đề xuất phố cổ Hội An trong cùng chuyến thử. Mở Ý tưởng và việc nhóm rồi chọn đề xuất. [Lần đầu](photos/before.json) chỉ có hai ghi chú trong thảo luận. Sau sửa, ảnh đi ngay dưới tên người đề xuất, trước ghi chú. Trên điện thoại cần cuộn tới ghi chú thứ hai. Nút Quay lại giữ trong hộp thoại. Dùng hai ảnh có sẵn trong danh mục của repo. Cùng dữ liệu thử ở năm kích thước Edge mô phỏng.

| px | Trước | Sau |
| --- | --- | --- |
| 1440 sáng | [Trước](photos/album-first-1440.png) | [Sau](photos/album-1440.png) |
| 1280 sáng | [Trước](photos/album-first-1280.png) | [Sau](photos/album-1280.png) |
| 768 sáng | [Trước](photos/album-first-768.png) | [Sau](photos/album-768.png) |
| 390 tối | [Trước](photos/album-first-390.png) | [Sau](photos/album-390.png) |
| 350 sáng | [Trước](photos/album-first-350.png) | [Sau](photos/album-350.png) |

- [Kết quả](photos/result.json) gồm 2 ảnh có nội dung khác nhau, 1 đề xuất và 2 ghi chú. Khi đã vào lịch, [gỡ bài của Minh](photos/album-withdrawn.png) chỉ ảnh của Mai còn hiển thị sau khi mở lại. [Gỡ tiếp ảnh](photos/album-removed.png) vẫn giữ cả hai ghi chú tự nhập. Không đưa mã nguồn, mã ảnh hoặc nội dung bài vào phản hồi thảo luận. Viewer, ảnh thuộc mục khác và ảnh nguồn đã gỡ trả 404. Thử cả khi tắt cờ Ý tưởng nhóm.
- Phân trang thảo luận tối đa 10 dòng. Gộp các lượt đọc chung trong một yêu cầu, kiểm tác giả, quyền xem bài và metadata, tải ảnh gần vùng nhìn và kiểm quyền lại sau khi tải. Chi phí tăng theo số nguồn khác nhau. Danh sách và lịch dùng một ảnh đại diện, có thể không còn ảnh đại diện khi nguồn đầu bị gỡ. Thảo luận kiểm lại sau 90 giây khi đang hiện. Cờ tắt ẩn ảnh theo từng đóng góp. Không điền lại ảnh đã mất từ bản cũ. OpenAPI, typecheck, lint, build và Edge đã qua.

## Đề xuất từ liên kết · 22/12/2026 · fe863e3a

Mở Ý tưởng và việc nhóm, chọn Dán liên kết, dán rồi xem địa điểm. Nếu bài có nhiều nơi, chọn một nơi trước khi gửi. [Bài chưa gắn nơi](link/link-empty.png) có hướng dẫn nhập tay. [Bị gỡ lúc gửi](link/link-withdrawn.png) dừng thao tác, không tạo ghim. Điện thoại 350 px ở lần đầu bị cắt sát nút gửi. Đã gom hai lối quay lại trên cùng dòng, đưa tên chuyến cạnh nút gửi. Cùng nội dung, Edge mô phỏng.

| px | Lần đầu | Sau |
| --- | --- | --- |
| 1440 sáng | [Trước](link-first/link-1440.png) | [Sau](link/link-1440.png) |
| 1280 sáng | [Trước](link-first/link-1280.png) | [Sau](link/link-1280.png) |
| 768 sáng | [Trước](link-first/link-768.png) | [Sau](link/link-768.png) |
| 390 tối | [Trước](link-first/link-390.png) | [Sau](link/link-390.png) |
| 350 sáng | [Trước](link-first/link-350.png) | [Sau](link/link-350.png) |

[Kết quả](link/result.json) gồm nguồn riêng và Viewer bị từ chối, thêm tham số uid bị bác, gỡ nguồn giữa xem và ghi bị bác, hai ghi chú còn nguyên. Nhận đường dẫn bài và nơi từ heytripmate.me hoặc cùng máy chủ bản thử. Chỉ gửi loại và ID đã kiểm tra. Không mở liên kết bên ngoài. Thông tin tác giả ở bước xem trước dành cho người đang chọn. Không kèm nội dung gốc khi gửi. Dùng cờ Ý tưởng nhóm hiện có. Đã chạy OpenAPI, typecheck, lint, build và hai lượt Edge.

## Đối soát cá nhân trên sổ dài · 22/12/2026 · 4873107a

Bản 8d9c6500 chỉ xét 60 ứng viên đầu. Hàng chờ bị tranh chấp hoặc không còn đủ quyền có thể che khoản hợp lệ phía sau. Bản mới chia trang 20 khoản được phép xem, ưu tiên đang chờ. [Lần thử đầu](paging/page4-first.png) đặt nút chuyển trang trên cùng. [Cuối trang 3](paging/page3-end.png) và [trang 4](paging/page4.png) dùng thanh điều hướng cố định phía dưới, ở 350 px không cần cuộn ngược qua 20 dòng. Mã thay đổi theo chuyến thử.

- [Edge và API](paging/result.json) kiểm 65 số dư thử thuộc 65 đồng tiền, không quy đổi, chia 20 + 20 + 20 + 5, không trùng. Người trả dùng giao diện gửi từ trang cuối, bên nhận xác nhận, gửi lại cả hai biên nhận vẫn còn đúng 64. Người khác hoặc sổ đổi trả 409. Chặn hoặc chuyển thành Viewer trả 404. Không có dữ liệu chuyến, thành viên hay sổ nhóm trong trang riêng.
- Dùng lại cờ và phạm vi X06. Không sửa sổ đã tồn tại. Máy chủ vẫn tính phân bổ từ tài liệu số dư hiện tại. Kiểm theo từng lô và dùng lại dữ liệu quyền trong một yêu cầu. Có thể cần nhiều lượt đọc nếu nhiều đối tác không còn quyền. Không ghi sổ vào bộ nhớ ngoại tuyến.
- [188 ca và đồng bộ token](paging/tests.txt) qua, gồm kiểm liên kết. Typecheck, lint và build qua cả sau chỉnh thanh chuyển trang. Đã chạy lại ca trình duyệt sau chỉnh.

## Kiểm thử xuyên suốt M2 · 22/12/2026 · 1f12d318

- Edge mô phỏng trên build demo, API và UI phối hợp, cùng chuyến, bốn người, hai phiên chủ chuyến và Viewer. So [trước 1280](together/first-1280.png) với [sau 1280](together/confirm-1280.png), [350](together/confirm-350.png) và các cặp 1440, 768, 390 tối. Trước chỉ thấy lịch và hạn thuê xe. Giữ một lần chốt, thêm hạn cá nhân dạng thu gọn dưới phần chung và tách hạn hủy cố định. Không có mục riêng thì ẩn. Quay lại trước khi ghi. Không tràn ngang.
- [Trước](together/before.json) và [sau](together/result.json). Hai đề xuất thành một hoạt động, bốn phiếu chốt 26–27/12. Hạn nhóm 23→25, riêng 22→24, hủy phòng giữ 21. Phiên khác không có dữ liệu đặt phòng. Thử lại và chốt từ phiên thứ hai chỉ một kết quả. [Hôm nay](together/today.png) lúc 07:40 sau tải lại hiện đúng hồ lúc 08:00. [Đối soát](together/settled.png) tổng 4 triệu đồng thử nghiệm, 3 xác nhận, thử lại 6 lần, số dư bốn người đều 0, Viewer bị từ chối.
- Typecheck, lint, build đạt sau sửa. Bộ 188 kiểm thử gần nhất ở bước phân trang. Đủ bằng chứng đi tiếp luồng chính M3 trên demo. Chưa nghiệm thu toàn bộ, còn kiểm hồi quy, ngoại tuyến dài, tải lớn và khôi phục T20/T25/T26. Không đồng bộ lịch ngoài, gửi nhắc thật hoặc chuyển tiền.
