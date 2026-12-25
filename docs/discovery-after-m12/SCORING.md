# DISC · Cách chọn và kiểm điểm

Từ src chạy `node --experimental-strip-types scripts/disc/compare.mjs`. [Kết quả theo từng thẻ](compare.json). Mười đối chứng dùng ảnh danh mục có quyền. Câu chữ, phản hồi và lịch sử đóng góp mô phỏng. Dùng chung ảnh đã phân tích với seed ablation-041. Chạy ngoại tuyến, không dùng tương tác thật. Các cột lần lượt đếm bài qua ngưỡng Q cùng điều kiện phân phối và số bài còn lại sau điều kiện giới hạn thử. Giới hạn là 40 lượt, có 60 lượt giả lập mỗi bài khi bật phản hồi.

| Cấu hình | Qua ngưỡng | Còn lại | Kết quả |
|---|---:|---:|---|
| B | 8 | 6 | Bãi Sao đứng đầu cho hồ sơ ưu tiên biển |
| A, bỏ encoder | 4 | 3 | Bỏ sót biển, hồ và thuyền ít chữ |
| Bỏ ảnh hoàn toàn | 3 | 0 | Các bài đủ ngưỡng chỉ ở mức thử, đã hết lượt |
| Bỏ chú thích | 8 | 8 | Một bài bán tour lọt danh sách |
| Bỏ bình luận | 8 | 6 | Điểm thay đổi, thứ tự giữ nguyên |
| Bỏ lịch sử người đăng | 8 | 6 | Điểm thay đổi, thứ tự giữ nguyên |
| Bỏ phản hồi hành vi | 8 | 8 | Chưa tính hết lượt thử, album nhiều nơi lên đầu |

Có ca thất bại thực nghiệm khi bỏ lời bài. Không dùng cấu hình này để phục vụ. Cả A và B đều chặn bài bán tour và không chọn ảnh biển gắn Đà Lạt trong mẫu. Q ảnh Bãi Sao tăng từ 35 lên 88 ở B, không xác nhận người viết có mặt. Không diễn giải 8/10 thành Precision@20. Thử gỡ từng phần không phải thử nghiệm người dùng. Khi bỏ hành vi, số lượt đã dùng cũng thay đổi. Chưa tách được ảnh hưởng riêng của điểm hành vi và điều kiện hết lượt.

## Từ đầu vào tới kết quả

1. [Nguồn](../../src/services/api/src/disc/outbox.ts) xét đồng thuận và phạm vi trước khi xếp việc. Chặn, quyền nguồn, quan hệ tệp với bài, phiên bản, tác giả và tùy chọn ẩn được đọc lại trong giao dịch khi phục vụ. Không nhận điểm từ giao diện.
2. [Nhãn](../../src/services/api/src/disc/evidence.ts) gồm mức, nguồn, độ chắc chắn và phiên bản. Không đủ chứng cứ để kết luận thì giữ null. Dấu địa danh không tự chứng minh chuyến đi. Ngưỡng ban đầu 55 thử, 70 thường, 85 mới xét nổi bật. Cảnh báo phải có thời hạn và xác minh. Thương mại, xung đột mạnh, thời hạn, điều kiện nguồn và hạn chế của người duyệt được xét trước điểm. Không xem điểm thấp là vi phạm.
3. [Ảnh](../../src/services/api/src/disc/photos.ts) chọn tối đa 5 khung rải đều theo cấu hình, gồm đầu và cuối. Chỉ xử lý khi phạm vi hợp lệ. Checksum của tệp được đối chiếu theo bài và chủ sở hữu. Tái sử dụng kết quả theo phiên bản tiền xử lý và mô hình. dHash gần nhau tối đa 4 bit chỉ là lý do tránh phân tích lặp trong album. Ảnh tương tự không nhận nhãn của ảnh khác. Nếu ảnh đại diện biến mất thì ảnh còn lại được xét. Điểm sáng, chi tiết và tỉ lệ khung chỉ đo chất lượng hình, không nói ảnh có liên quan du lịch. Bìa tự chọn xét điểm cảnh × (0,7 + 0,3 × điểm khung), dùng chú thích cho các ảnh sát điểm. Khóa của tác giả đi trước lựa chọn máy.
4. [Bằng chứng](../../src/services/api/src/disc/signals.ts) của bài ảnh lần lượt là ảnh, nội dung thực dụng, nhất quán địa điểm, người đăng, bình luận, mở chưa chuyển đổi, hành động giữ ý định. Ba hàng phần trăm là 45/25/20/10/0/0/0, 30/15/15/5/10/10/15 và 20/10/10/5/15/10/30. Nội suy theo 2n/(n+20) với n lấy trong cửa sổ gộp, chuẩn hóa lại trên các nhóm có dữ liệu. Bằng chứng người đăng dùng tỷ lệ đã làm trơn với 40 mẫu nền, trung lập 0,5, chặn trong 0,25 đến 0,75. Không lấy số theo dõi hoặc ngày đăng ký. Tác động đợt tăng bất thường chỉ làm giảm phần vượt nền. Chưa nhận diện đầy đủ mạng tương tác qua lại.
5. [Phản hồi](../../src/services/api/src/disc/feedback.ts) đếm theo người, mã và phiên bản. Giữ phễu mở, lưu, lập kế hoạch. Hợp nhất mỗi chuyển đổi một lần ở mức cao nhất, trừ mở trùng khi tính tín hiệu tương tác. Chia vị trí đầu 4 và phần còn lại. Nền lưu 5%, lên kế hoạch 1%, k bằng 20. Gộp hai nhóm bằng trọng số bằng nhau, không suy ra quan hệ nhân quả. Không dùng lượt thích làm điều kiện.
6. [Xếp hạng](../../src/services/api/src/disc/rank.ts) thử 30/25/15/10/10/5/5 phần trăm cho Q, dài hạn, hiện tại, chuyển đổi, phản hồi hữu ích, độ mới và mở rộng. Với bài ảnh dùng điểm hợp nhất thay trọn cụm Q, chuyển đổi và phản hồi. Loại phần sở thích không có dữ liệu. Giảm lặp tác giả, cùng cảnh, ảnh tương tự, chủ đề và địa bàn trên cửa sổ 5 mục, kể cả qua trang. Hòa điểm dùng seed theo phiên. Cùng nơi không có nghĩa sao chép. Không khẳng định gần theo địa lý hay thường lưu cùng khi thiếu dữ liệu.
7. [Phục vụ](../../src/services/api/src/disc/feed.ts) giữ tập ứng viên dùng chung ngắn hạn, thứ tự phiên 5 phút và mã hiển thị 15 phút. Mỗi con trỏ gắn với đúng lần tạo thứ tự trong phạm vi người đọc và bộ lọc. [Bộ điều phối cục bộ](PARALLEL.md) chia sẻ mã giữa các tiến trình cùng nhóm trên một máy. Khởi động lại hoặc loại phiên cũ buộc làm mới. Chưa xác nhận trường hợp nhiều máy chủ độc lập. Không dùng mã cũ để thay cho quyền thật.

Các hệ số là giả thuyết. Chưa có dữ liệu người chấm độc lập, tỷ lệ hành động thật hay phép đo D7/D30. Chưa chọn trọng số tối ưu.

## Đếm theo phiên

[Hàm tổng hợp](../../src/services/api/src/disc/funnel.ts) chạy tách khỏi điểm thẻ. Mỗi tài khoản thử có một biên nhận. Trong cùng biên nhận, phiên mới bắt đầu sau 30 phút không có lượt thấy hợp lệ, mốc cuối gộp trong một phút để tránh ghi lại khi tải lại ngay. Vì thế ranh giới có thể lệch dưới một phút. Hai thiết bị hoạt động đồng thời có thể nằm cùng phiên. Không lấy mã phiên do client đặt để đếm. Không tính lượt chỉ tải thẻ, tương tác của tác giả với chính mình hoặc lượt xem khách chưa xác thực.

Mẫu số là số phiên đã có lượt thấy hợp lệ. Tử số đếm phiên có ít nhất một lần lưu địa điểm, giữ ý tưởng, lên lịch hoặc sao chép cẩm nang được máy chủ xác nhận và còn hiệu lực. Một lần lưu bài hoặc lưu cẩm nang riêng chỉ vào saveOther. Giữ từng bước độc lập theo trạng thái hiện có. Nhiều hành động trong một phiên chỉ tăng tử số một lần. Hủy bước cuối làm giảm tử số. Mốc gốc cho hành động là lần mở trực tiếp gần nhất của đối tượng, hoặc lần thấy khi bấm lưu ngay trên thẻ. Thời gian lưu là trung vị từ lượt thấy đầu tiên đến dấu lưu đầu còn hiệu lực, tính cả saveOther. Thời gian gửi theo lô có thể làm ngắn khoảng đo. Mẫu rỗng trả null.

Không ghi riêng tài liệu theo lần xem. Tối đa 64 phiên, 32 mã nơi thuộc danh mục mỗi phiên, 128 mục phản hồi còn hiệu lực mỗi tài khoản, trong 7 ngày. Các trần và hạn của biên nhận có thể làm thiếu dữ liệu, nhất là khi gặp lại cùng một bài gần cuối cửa sổ. Không đưa ID chuyến, mã phiên thô hoặc nội dung riêng vào báo cáo. [Công cụ](../../src/scripts/disc/metrics.mjs) chỉ dùng trên emulator với tối đa 100 tài khoản thử, một lần đọc theo lô khi kết thúc preview. Báo cáo ghi ở src/.local/next/disc/preview/report.json. Không công bố dữ liệu nhóm nhỏ qua API. repeatPeople trong cửa sổ ngắn không đo D7 hoặc D30. trialSessions đếm phiên thấy bài đang thử, chưa xác nhận tuổi tài khoản. openedPlace đo lệnh mở đã gắn với thẻ địa điểm, chưa chứng minh màn hình đích đã tải xong.

## Tìm đúng nội dung ít chữ

Quy tắc vi-3 thêm vùng khi trường địa điểm của tác giả khớp chính xác một địa danh đích duy nhất sau chuẩn hóa và không có ghim danh mục. Vùng hỗ trợ lọc. Không suy ra quán, tọa độ, giá hay bằng chứng đã ghé. Nhãn cảnh có người góp vào chủ đề Thiên nhiên, không xác định danh tính hoặc mối quan hệ. [Đối chứng Huế và Tà Xùa](composition/report.json) dùng ảnh thật. Bài đã qua kiểm tra DISC không cần chứa thêm từ khóa du lịch của M12. Quyền, truy vấn và địa bàn vẫn được kiểm tra.

[Đối chiếu mới](compare-warm.json) dùng cùng trọng số. Mỗi tiến trình [mô hình](../../src/scripts/disc/encoder.mjs) xử lý một lô mỗi lần, nghỉ 15 giây thì đóng. Có thể đặt idleMs bằng 0 để đóng ngay sau mỗi lô. Giữ kết quả theo phiên bản ảnh, không lưu nội dung trong nhật ký tiến trình. [Thời gian và tài nguyên](COST.md).

## Ngữ cảnh thảo luận và tín hiệu theo thời gian

Mốc 4878f8d8. Khi bật DISC cục bộ, bài công khai ngoài nhóm có chức năng trả lời trực tiếp. Máy chủ kiểm tra quyền và trạng thái người viết trong giao dịch ghi. Câu trả lời lưu parentId. Khi đọc, replyTo chỉ được trả nếu cả hai câu cùng xuất hiện trong trang được phép. Không sao chép nội dung câu cha. Liên kết không còn thì câu con đứng riêng. Bản nháp theo phiên lưu mã đích, khi không tìm thấy đích thì chặn gửi cho tới khi tìm lại hoặc hủy trả lời.

[Worker](../../src/services/api/src/disc/worker.ts) xét tối đa 40 bình luận, chỉ đọc thêm tối đa 4 câu cha khác nhau ngoài mẫu khi có từ chỉ địa chỉ cần giải nghĩa. Không đi tiếp lên ông bà. Vẫn kiểm tài khoản và chặn theo chủ bài. Câu cha ngoài mẫu không đóng góp một phiếu nữa. Đọc trong giao dịch chốt kết quả, chỉ lưu số người, số người có đóng góp hữu ích và cờ đính chính. [Thử trên Edge](thread/report.json).

[Điều chỉnh tín hiệu](../../src/services/api/src/disc/signals.ts) giữ tối đa 12 phút có nhiều chuyển đổi nhất ở mỗi nhóm ngày xem và vị trí, trong cửa sổ 7 ngày của bộ đếm. Một hoặc hai phút liền kề trong 24 giờ qua có tổng cộng ít nhất 12 chuyển đổi và chiếm ít nhất 60% tổng số thì giữ 40% phần tăng vượt mức nền 0,42. Khi có ít nhất ba ngày UTC, mỗi ngày có một phút đạt 8 chuyển đổi trở lên và tổng các phút đỉnh chiếm ít nhất 60%, giữ 55% phần tăng. Hai quy tắc không nhân chồng. Đảo ngược chuyển đổi được trừ theo phút ban đầu nếu phút đó còn trong mẫu. Không sửa số liệu phễu, không phạt tài khoản, không gán nhãn quan hệ. Giới hạn 12 phút có thể bỏ sót một cụm mới ở nhóm đã bão hòa. Đây là giả thuyết thử, chưa hiệu chỉnh bằng dữ liệu độc lập.

## Gộp bản trùng và xếp giãn bài gần giống

Phiên bản vi-4 giữ cách nhận biết địa danh của vi-3. Với bài chữ và cẩm nang, dùng toàn bộ văn bản chuẩn hóa, loại nội dung, chủ sở hữu, địa bàn, mã địa điểm, thứ tự hành trình và khoảng giá khi có để nhận diện bản giống nhau. Với ảnh, giữ cách đối chiếu theo danh sách checksum đã lấy mẫu. Mỗi tác giả có giới hạn phân phối thử riêng theo nguồn và theo bản nội dung. Chỉ đọc khóa cũ khi đối chiếu, lấy thời điểm sớm nhất và số lượt cao nhất, không gia hạn khi sửa hoặc đăng lại. Nếu đã tồn tại hạn mức cũ dùng chung 120 ký tự đầu, không đủ thông tin tách lại phần đã sử dụng giữa các bài cũ. Khi nâng cấp cần hoàn tất lô đối soát rồi tăng epoch để tính lại bản chiếu. Không tự xóa dấu giới hạn cũ.

[So chữ gần trùng](../../src/services/api/src/disc/text.ts) áp dụng từ 32 từ đã chuẩn hóa. Dùng nhóm 4 từ liên tiếp, lấy 24 mã 32 bit khác nhau nhỏ nhất. Không đủ nhóm thì bỏ qua. Ước lượng tỷ lệ giao trên hợp bằng 24 phần tử nhỏ nhất của hợp hai mẫu. Ít nhất 17 mã chung thì tăng khoảng cách trên cửa sổ 5 thẻ khi còn lựa chọn. Mỗi cặp chỉ so một lần, thoát sớm khi đủ kết luận. Mã chỉ dùng để xếp giãn, không chặn, phán quyết sao chép hoặc tiết lộ danh tính. Mã không ra khỏi máy chủ. Bài cùng địa điểm hoặc lời dẫn giống nhau vẫn có thể đưa lịch trình khác nhau. [Thực nghiệm và giới hạn](COST.md).

## Khung ảnh rgb224-dhash2

Khung đầu vào được giải mã RGB có giới hạn trước khi thu nhỏ về 224 × 224, dùng cùng nhân tuyến tính cho mọi định dạng. Với hai tệp cùng điểm ảnh và câu “Đẹp quá”, [phép thử cô lập](labels/norm-after.json) cho Q 54 và 56 ở cách thu nhỏ cũ, đi qua hai phía ngưỡng thử 55. Cách mới cho Q 17 ở cả hai. Số này chỉ mô tả tính nhất quán. Không thay đổi ngưỡng. [Chi phí đo được](COST.md).

Khi chuyển phiên bản, worker đưa phiên bản xử lý ảnh vào khóa nguồn cho bài có ảnh. [Kiểm tra khôi phục](restore-rgb2/report.json) giữ bài ngoài Khám phá và tìm kiếm khi kết quả cũ, xử lý lại ba ảnh ở một việc, sau đó khôi phục hiển thị. Quét lần tiếp theo không phát sinh việc mới. Với thay đổi riêng quy tắc văn bản, dùng lại cả ba kết quả ảnh. Áp dụng theo ngân sách và lô nhỏ, có thể tắt DISC để quay về M12 theo [hướng dẫn](README.md).

## Đa dạng ở bước lấy ứng viên

Ngoài phạt lặp ở bước xếp hạng, [mẫu bổ sung](AUTHORS.md) xét trang chỉ mục đầy có tối thiểu 6 mục có tác giả và một người chiếm từ hai phần ba. Có thể lấy thêm tối đa 8 mục cùng phạm vi từ tác giả khác. Đây là ngưỡng thử trên dữ liệu sinh. Tần suất xuất hiện không phải bằng chứng gian lận và không làm giảm điểm Q hay thay đổi trạng thái kiểm duyệt.

### Mẫu gồm hai hoặc ba tác giả

[Đợt sau ecd46367](GROUPS.md) xét thêm trường hợp hai hoặc ba người cùng chiếm từ 80% mẫu và mỗi người có ít nhất ba mục, đồng thời chiếm ít nhất 20%. Giữ trần một truy vấn bổ sung, tối đa tám tài liệu. Không kết luận hành vi bất thường từ tỷ lệ này.

Tính riêng mức phạt tác giả theo lần gần nhất thay vì để độ tương đồng địa điểm hoặc chủ đề che mất. Trong cửa sổ có n thẻ, đánh số từ 1 đến n, mục gần nhất có số lớn nhất. Nếu tác giả xuất hiện gần nhất ở vị trí j, lấy 0,5 × j/n nhân hệ số đa dạng, mặc định 0,18. Cộng vào phần phạt tương đồng lớn nhất còn lại. Không cộng nhiều lần cho cùng tác giả. Khi hệ số đa dạng bằng 0, phần phạt mới cũng bằng 0. Quy tắc hạn chế hai bài cùng tác giả đặt liền nhau vẫn áp dụng.

### Giãn thẻ dùng ảnh cắt

[So khung và đo độ nhầm](CROPS.md) áp dụng cho hai ảnh bìa của bài đăng. Khi dHash lệch 9–22 bit, chỉ tăng khoảng cách trong cửa sổ năm thẻ nếu cả sai số màu và dấu của một khung cắt đều đạt ngưỡng. Dùng cùng mức phạt của ảnh gần trùng, không cộng hai lần. Giữ quyền, điểm Q, cơ hội thử và danh sách bìa hợp lệ. Tắt so khung cắt bằng TRIPMATE_DISC_CROPS=off.

### Quan hệ giữa địa điểm

[Phân biệt ảnh tương tự, khoảng cách và chủ đề](CONNECTIONS.md). Điểm ngữ cảnh chiếm vị trí thứ ba trong công thức, trọng số gốc 0,15 trước khi chuẩn hóa. Chỉ chọn một quan hệ. Không cộng thêm cho việc vừa xem hay cho nhiều tín hiệu trùng nhau. Chủ đề và vùng lọc rõ ràng tiếp tục được ưu tiên. Khi không có liên kết ảnh, giữ đường cùng chủ đề nếu đủ điều kiện.

### Lọc tín hiệu đã ẩn và thử lưu chung

Áp dụng ẩn địa điểm, cẩm nang và chủ đề cho cả lịch sử ngắn hạn và dài hạn trước khi cộng điểm hoặc mở rộng tập ứng viên. Khớp đúng loại và ID qua khóa có sẵn. Hoàn tác không làm mới hạn. [K11 và so sánh theo thứ tự thời gian](TOGETHER.md) tách phần trên khỏi thử nghiệm cặp địa điểm. Điểm ngữ cảnh 0,45 cho cặp chỉ tồn tại trong mô phỏng. Khi tuyến thay đổi đột ngột, kiểm theo cửa sổ vẫn có thể làm giảm tỷ lệ đúng nên chưa bật.

### K10 · Lưu qua lại và đợt dồn ngắn

[Thử trên bốn tài khoản](EXCHANGE.md). Chỉ dùng lô gộp hiện tại để tìm nhóm bốn tác giả trong đó từng cặp đều có dấu lưu mới theo cả hai hướng trong 10 phút. Không xét lưu địa điểm, chuyến hay tương tác của chính tác giả. Không ghi sơ đồ hoặc nhãn vào tài khoản. Mỗi ô ngày và nhóm vị trí lưu tối đa một số ước lượng. Nếu có ít nhất ba lượt như vậy cho một nguồn, nhân phần vượt nền 0,42 với 1 trừ một nửa tỷ lệ lượt này trong các chuyển đổi. Một lượt chuyển sang lịch hoặc bỏ lưu trong cùng ô được trừ bảo thủ khỏi ước lượng, có thể trừ dư. Hệ số cũng chỉ giảm phần tăng từ lịch sử tác giả.

Khi hai phút liền kề trong 24 giờ chiếm từ 12 chuyển đổi và từ 60% tổng số chuyển đổi, dùng hệ số 0,4. Vẫn giữ kiểm đợt dồn lặp trên nhiều ngày. Dùng hệ số nhỏ nhất khi các dấu hiệu trùng nhau, không nhân chồng. Báo cáo chờ xử lý nằm ngoài công thức. Những ngưỡng này dùng để đo trong bản thử, chưa đủ bằng chứng phân biệt một nhóm du khách thực sự thích bài của nhau với nhóm cố tình tăng điểm.
