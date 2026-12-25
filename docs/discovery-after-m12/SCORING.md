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
7. [Phục vụ](../../src/services/api/src/disc/feed.ts) giữ tập ứng viên dùng chung ngắn hạn, thứ tự phiên 5 phút và mã hiển thị 15 phút. Cursor chỉ hoạt động trong tiến trình quản lý phiên. Đây là giới hạn của bản emulator. Không mở rộng nhiều máy cho đến khi có giải pháp đồng bộ cursor và hủy quyền. Không dùng mã cũ để thay cho quyền thật.

Các hệ số là giả thuyết. Chưa có dữ liệu người chấm độc lập, tỷ lệ hành động thật hay phép đo D7/D30. Chưa chọn trọng số tối ưu.

## Đếm theo phiên

[Hàm tổng hợp](../../src/services/api/src/disc/funnel.ts) chạy tách khỏi điểm thẻ. Mỗi tài khoản thử có một biên nhận. Trong cùng biên nhận, phiên mới bắt đầu sau 30 phút không có lượt thấy hợp lệ, mốc cuối gộp trong một phút để tránh ghi lại khi tải lại ngay. Vì thế ranh giới có thể lệch dưới một phút. Hai thiết bị hoạt động đồng thời có thể nằm cùng phiên. Không lấy mã phiên do client đặt để đếm. Không tính lượt chỉ tải thẻ, tương tác của tác giả với chính mình hoặc lượt xem khách chưa xác thực.

Mẫu số là số phiên đã có lượt thấy hợp lệ. Tử số đếm phiên có ít nhất một lần lưu địa điểm, giữ ý tưởng, lên lịch hoặc sao chép cẩm nang được máy chủ xác nhận và còn hiệu lực. Một lần lưu bài hoặc lưu cẩm nang riêng chỉ vào saveOther. Giữ từng bước độc lập theo trạng thái hiện có. Nhiều hành động trong một phiên chỉ tăng tử số một lần. Hủy bước cuối làm giảm tử số. Mốc gốc cho hành động là lần mở trực tiếp gần nhất của đối tượng, hoặc lần thấy khi bấm lưu ngay trên thẻ. Thời gian lưu là trung vị từ lượt thấy đầu tiên đến dấu lưu đầu còn hiệu lực, tính cả saveOther. Thời gian gửi theo lô có thể làm ngắn khoảng đo. Mẫu rỗng trả null.

Không ghi riêng tài liệu theo lần xem. Tối đa 64 phiên, 32 mã nơi thuộc danh mục mỗi phiên, 128 mục phản hồi còn hiệu lực mỗi tài khoản, trong 7 ngày. Các trần và hạn của biên nhận có thể làm thiếu dữ liệu, nhất là khi gặp lại cùng một bài gần cuối cửa sổ. Không đưa ID chuyến, mã phiên thô hoặc nội dung riêng vào báo cáo. [Công cụ](../../src/scripts/disc/metrics.mjs) chỉ dùng trên emulator với tối đa 100 tài khoản thử, một lần đọc theo lô khi kết thúc preview. Báo cáo ghi ở src/.local/next/disc/preview/report.json. Không công bố dữ liệu nhóm nhỏ qua API. repeatPeople trong cửa sổ ngắn không đo D7 hoặc D30. trialSessions đếm phiên thấy bài đang thử, chưa xác nhận tuổi tài khoản. openedPlace đo lệnh mở đã gắn với thẻ địa điểm, chưa chứng minh màn hình đích đã tải xong.

## Tìm đúng nội dung ít chữ

Quy tắc vi-3 thêm vùng khi trường địa điểm của tác giả khớp chính xác một địa danh đích duy nhất sau chuẩn hóa và không có ghim danh mục. Vùng hỗ trợ lọc. Không suy ra quán, tọa độ, giá hay bằng chứng đã ghé. Nhãn cảnh có người góp vào chủ đề Thiên nhiên, không xác định danh tính hoặc mối quan hệ. [Đối chứng Huế và Tà Xùa](composition/report.json) dùng ảnh thật. Bài đã qua kiểm tra DISC không cần chứa thêm từ khóa du lịch của M12. Quyền, truy vấn và địa bàn vẫn được kiểm tra.

[Đối chiếu mới](compare-warm.json) dùng cùng trọng số. Mỗi tiến trình [mô hình](../../src/scripts/disc/encoder.mjs) xử lý một lô mỗi lần, nghỉ 15 giây thì đóng. Có thể đặt idleMs bằng 0 để đóng ngay sau mỗi lô. Giữ kết quả theo phiên bản ảnh, không lưu nội dung trong nhật ký tiến trình. [Thời gian và tài nguyên](COST.md).
