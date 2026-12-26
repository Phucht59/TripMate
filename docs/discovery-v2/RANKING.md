# Từ nguồn đến 20 gợi ý

## Quyền và truy xuất

[Luồng phục vụ](../../src/services/api/src/disc/feed.ts) kiểm trạng thái phân phối, thời hạn, giới hạn thử, phiên bản và phạm vi. Công khai chưa đủ để xuất hiện trong Khám phá. Bài chỉ dành cho chuyến, tin nhắn, ảnh riêng, nguồn đã rút, người bị chặn hoặc mục bị ẩn không là ứng viên hợp lệ. [Bộ nạp](../../src/services/api/src/disc/worker.ts) làm việc nền, kiểm chủ và nguồn lại trước khi công bố. Có thể xem chi tiết lý do trong màn hình quản trị thử. Chưa bổ sung quyền cho tài khoản thật.

Kho bài và cẩm nang lấy theo hạng và thời điểm, trần mặc định 48, có tối đa một lần bù theo sở thích còn thiếu hoặc nhóm tác giả chiếm ưu thế. Không quét hết kho để tìm một thẻ. Danh mục riêng có 9 địa điểm và 28 ý tưởng. Tìm kiếm chủ động dùng phạm vi của truy vấn, đẩy khớp phụ xuống dưới bài khớp trực tiếp. Thẻ ghi chú mang khóa `place__note` trong lượt phân phối, giữ mã nơi cha cho điều hướng. Không nhân cùng ý tưởng bằng tham số URL, cách cắt ảnh hoặc lựa chọn Tùng/Là Việt.

[Thứ tự](../../src/services/api/src/disc/rank.ts) dùng hồ sơ đã cho phép. Mặc định chất lượng, chủ đề, ngữ cảnh, chuyển đổi, hữu ích, độ mới và thử nguồn mới có hệ số 30/25/15/10/10/5/5, chuẩn hóa lại nếu không có tín hiệu cá nhân. Khi có điểm tổng hợp ảnh, phần chuyển đổi và hữu ích được tính trong điểm đó một lần. Xếp lại theo độ trùng ảnh, văn bản, tác giả, chủ đề và nơi trong 5 thẻ gần nhất, có tính qua biên trang. Bỏ hẳn mã, ảnh và dấu vân tay đã chọn. Chỉ tiêu nguồn và chủ đề là mềm. Phạt lặp tác giả quá 2 và nơi quá 3 trước khi ưu tiên phần chưa phục vụ. Mục đích là tránh dồn về một nơi khi kho gần hết. Không mở lại nguồn thiếu quyền để lấp chỗ.

[Phiên](../../src/services/api/src/disc/delivery.ts) có hạn 5 phút. Chỉ nhớ thứ tự mã, phiên bản và vị trí thực trả. Con trỏ phụ thuộc tài khoản, bộ lọc, phiên bản hồ sơ, cấu hình và bản biên tập. Lần làm mới tham khảo tối đa 4 lượt trước trong cùng phạm vi. Kiểm quyền lại ở mỗi lần trả, có thể bù khi nguồn bị rút. Không gọi mô hình và không ghi Firestore đồng bộ để xếp trang. Mở lại tab, đổi phiên bản hoặc hết hạn có thể gặp lại thẻ. Lịch sử trong bộ nhớ này không phải tín hiệu đã đọc.

## Bảy nhóm bằng chứng

| Nhóm | Xử lý | Giới hạn |
|---|---|---|
| Ảnh | A kiểm khung, độ sáng, độ rõ. B thêm SigLIP 2 INT8 trên CPU. Bìa khóa được tôn trọng, ảnh được mở theo ID | Không nhận dạng người, quan hệ hoặc suy vị trí. Thiếu kết quả mô hình là chưa biết |
| Chú thích | Bộ quy tắc tiếng Việt vi-4, giờ, giá được nhắc, hành động, phủ định, quảng cáo | Không xác nhận một mức giá đang hiệu lực. Câu ngắn vẫn có đường thử bằng ảnh |
| Địa điểm | Đối chiếu mã trong danh mục với vùng và nội dung. Tách xung đột, nhiều chặng và chưa rõ | Chỉ nêu tên vùng không tạo ghim riêng |
| Tác giả | Lịch sử hợp lệ trong tập ứng viên, khởi đầu trung tính, thử bài mới có giới hạn | Mẫu bị giới hạn bởi truy xuất. Không lấy số người theo dõi làm uy tín |
| Bình luận | Phân biệt hỏi đường, chia sẻ hữu ích, xã giao và lặp. Không lấy nhiều ý kiến từ một người để nhân điểm | Đính chính cần kiểm tra, không tự thay dữ kiện |
| Người tương tác | Gộp theo cửa sổ, giảm tác dụng đợt chuyển đổi tập trung và tương tác qua lại. Giữ nguyên số gốc cho kiểm toán | Có thể trùng với nhóm bạn đi cùng. Không coi đây là bằng chứng gian lận |
| Người đọc | Ghi nhận lượt thấy đã qua kiểm, mở, lưu, chuyển vào kế hoạch và hoàn tác khi có cho phép | Tắt ưu tiên trên bản thử mới ngừng gửi phản hồi. Vẫn áp dụng quyết định ẩn rõ ràng |

[Chỉ số phiên](../../src/services/api/src/disc/funnel.ts) đếm một lần khi còn lưu bài, cẩm nang, địa điểm, ý tưởng, lịch hoặc bản sao hữu ích. Chia cho số phiên có lượt thấy đủ điều kiện. `usefulRate` giữ riêng với chuỗi lịch sử `rate`. Tách lần lưu địa điểm, bài, cẩm nang, ý tưởng, xếp lịch và sao chép. Dùng thời gian ghi nhận hành động thực, bỏ mẫu thiếu thời gian. Phiên mới sau 30 phút không hoạt động. Không suy tỷ lệ sản phẩm từ bài chạy tự động, đặc biệt khi tắt ưu tiên. [Thử gộp và hoàn tác](../../src/services/api/test/disc-funnel.test.ts).

## Đối chứng

- [Kho đủ](supply/report.json) có 54 bài mô phỏng viết riêng từ 15 tác giả, 1 cẩm nang qua luồng tạo và 37 mục địa điểm/biên tập. 92 mục đầu vào, trần truy xuất của cộng đồng vẫn là 48. Khác với bài tạo thật, 54 bài dùng phép phân loại thực nhưng ghi trực tiếp nguồn và bản chiếu để khởi tạo tải. Không gắn lượt thích. Các chủ đề, tác giả, ảnh, ID trả về và đã cuộn qua nằm trong báo cáo. Không suy 92 mục đều vào danh sách xếp.
- Hai trang 20+20 có 40 mã khác nhau, không lặp chính xác ảnh. Bốn nhóm có 7/6/9/4 chủ đề, 9/9/9/8 nơi. Nhóm đầu có cả ba loại nguồn. Không có hai thẻ cùng nơi hoặc tác giả đứng cạnh nhau trong nhóm. Chỉ có một cẩm nang, nên không ép xuất hiện lại ở trang hai. Hai lần làm mới có 20 và 15 mục mới trên 20 so với cả tập đã trả và đã thấy. Mỗi thẻ có ít nhất nửa diện tích theo chiều dọc trong màn hình ở hai mốc cách nhau 1.030 ms, không bị che ở tâm. Chưa khẳng định người thật đã đọc. [Lần trước khi tăng phạt](after/first-supply.json) có 16 mục mới ở cuối, song dồn 5 thẻ cùng nơi. Đổi một thẻ mới để giữ giới hạn 3.
- [Kho ít](grid/report.json) có 37 mục. Khi tất cả đã được trả, lượt sau có 0 mục mới so với phiên. Giao diện báo hết gợi ý mới kèm đường thử ẩm thực. Chín nơi gốc không thể tạo 20 ý tưởng khác nhau nếu tắt biên tập. [Ca lệch 40 bài về một quán](../../src/services/api/test/disc-edition.test.ts) kiểm cả ba seed.
- [Mười ca ablation-041](ablation.json) cho 3 bài ở A, 6 ở B, 6 ở B chọn lọc sau giới hạn thử. Có 15 lần tham chiếu tới 10 tệp, chọn lọc dùng 12 lần trên 9 tệp. Đây là số tham chiếu mô phỏng khi gỡ tín hiệu, quá trình đối chiếu đã mã hóa tệp để chạy B. Bỏ ảnh, chú thích, nơi, tác giả, thảo luận, tín hiệu hành động và đa dạng hóa được báo riêng. Hồ sơ tắt và trung tính mở đầu bằng Dinh Độc Lập, ưu tiên ăn uống mở bằng món ở Hội An, thiên nhiên mở bằng buổi sáng Đà Lạt. Có 3 seed. Điểm mô phỏng không thay nhãn chất lượng.
- [Tập chấm mù](blind.json) giữ 25 ca đầu và thêm 6 ca chữ, có ca không dấu, rao bán, phủ định, cảnh báo, câu chuyện và xung đột. Mỗi chế độ có 1 danh sách trên 31 ứng viên. M12 trả 20, A trả 15, B trả 20, B bỏ chú thích trả 18, B bỏ ảnh trả 12, B chọn lọc trả 20. B chọn lọc giữ cùng tập 20 như B trong lần này, thứ tự khác. A có 5 vị trí trống. Cả tập dùng làm thử cuối trong công cụ, không có tập huấn luyện người dùng. Ảnh dùng lại ở đối chứng khác nên không độc lập với quá trình phát triển. Nhãn tác vụ không truyền vào đặc trưng.
- **0 phiếu độc lập.** Precision@20, bỏ sót bài tốt, tỷ lệ quảng cáo lọt, trùng gần do người đánh giá, chấp nhận bìa và hiệu quả thật chưa có mẫu số được chấm. Không kết luận đạt các ngưỡng 90%, 2%, 5% và 85%. Chưa có thử nghiệm người thật.

### Mức phụ thuộc vào từng tín hiệu

Trong [cùng một lượt tính](ablation.json), `reference` chạy phương án xếp cũ với cùng bộ phân loại hiện tại. Đó là đối chứng cách xếp. Giá trị quan sát trên phiên bản Git trước nâng cấp nằm riêng ở hồ sơ cũ. Mỗi phần tử `comparisons` đối chiếu tập hiện với B đầy đủ. Mười bài đầu vào chỉ đủ tối đa mười vị trí. B chỉ chọn sáu nên còn 14 vị trí trống nếu đem so với 20.

- Khi bỏ bộ mã hóa ngữ nghĩa, ba bài biến mất là Bãi Sao, chuyến thuyền và hồ. Chọn lọc giữ cả ba trong bài thử này. Bỏ mọi thông tin ảnh làm danh sách rỗng. Bỏ chú thích làm bài rao tour lọt qua, đồng thời mất bài đi bộ ra chợ. Đây là ca đối chứng quan trọng để giữ kiểm tra văn bản ngay cả khi ảnh mạnh.
- Gỡ lịch sử tác giả hoặc thảo luận không đổi tập sáu bài trong lượt này. Bỏ phản hồi hành động tổng hợp đưa thêm hai bài vào diện thử. Từng thay đổi thứ tự được ghi ở `moved`. Các thay đổi tập chưa phải bỏ lọt hoặc loại nhầm do con người xác nhận.
- `reading` dùng cùng ba seed, tách mối quan tâm ẩm thực gần đây và tín hiệu lưu chủ đề thiên nhiên. Với 041, mở cả hai thì bài chợ đứng đầu. Bỏ tín hiệu gần đây chuyển sang buổi sáng Đà Lạt. Bỏ cả hai chuyển về Dinh Độc Lập. Ở cả ba seed, tắt cá nhân hóa dù truyền đủ hai nhóm tín hiệu vẫn cho kết quả bằng hồ sơ không có chúng. Các hành vi này được mô phỏng để đo độ nhạy.
