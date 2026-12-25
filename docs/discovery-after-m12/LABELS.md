# DISC-07 · Đánh giá độc lập

Hiện có **0/900 bài đủ nhãn độc lập**. Còn thiếu 100 cá nhân, 100 cảm xúc kèm cảnh, 150 phong cảnh, 100 đánh giá món hoặc quán, 100 đánh giá nơi, 100 cẩm nang, 100 spam, 100 mơ hồ, 50 cảnh báo hoặc mẹo. Chưa có kết luận về Precision@20, tỷ lệ spam, bìa được chấp nhận, recall hoặc giữ chân. Điểm của máy và phiếu thử giao diện không tính vào số nhãn.

## Mở thử và chấm mù

Từ src, dùng môi trường mô hình cục bộ trong [hướng dẫn](README.md). Chọn tên thư mục mới cho mỗi lần dựng. Để tiếp tục một lượt chấm, mở lại đúng bộ đã tạo.

```powershell
node --experimental-strip-types scripts/disc/review-demo.mjs disc-review-next
Start-Process .local/disc-review-next/set/blind/label.html
```

1. Nhập mã người chấm riêng, chọn set.blind.json cùng thư mục và chọn tất cả tệp trong images. Nếu chấm tiếp, nạp thêm phiếu của chính mình rồi bấm **Bắt đầu**. Lưu từng mục và xuất phiếu trước khi đóng cửa sổ. Không nhập tên thật.
2. Một bài phù hợp khi người lạ có thể hình dung trải nghiệm muốn thử hoặc dùng thông tin để lên kế hoạch. Đánh giá giá trị du lịch, cảm hứng, hữu ích và độ tin cậy từ 0 đến 4, từ không có đến rất rõ. Đánh dấu mọi bìa thể hiện đúng nội dung. Để trống nếu không có bìa phù hợp. Chọn chưa chắc nếu không thể quyết định. Chọn riêng chủ đề, spam và từng nơi có thể hiển thị.
3. Bài khó cần hai người chấm độc lập. Nếu bất đồng về sự phù hợp, phạm vi, spam hoặc tập bìa có thể chọn, dùng phiếu của người thứ ba có lý do phân xử. Trường hợp chưa đủ thông tin để quyết định được giữ lại trong pending. Kiểm tra tính độc lập ngoài công cụ. Hai mã khác nhau chưa chứng minh có hai người.
4. Người chấm chỉ xem thư mục blind. Giữ riêng private, dữ liệu gốc, đáp án máy và báo cáo bên dưới. Dùng trên máy đã cho phép. Kiểm tra quyền, thông tin nhận diện trong ảnh, câu chữ và nghĩa vụ ghi công trước khi dùng bất cứ bộ nào. Không có thao tác mời người chấm tự động.

[Edge 320 px](labels/mobile.png) · [1280 px](labels/wide.png) · [Kiểm tra xuất, nạp, ảnh lỗi và phiếu trùng](labels/report.json). Không quan sát yêu cầu mạng trong ca thử.

## Nhập bộ dữ liệu có quyền

Từ src, giữ dữ liệu cục bộ ngoài Git. [Mẫu JSON trong kiểm thử](../../src/scripts/disc/pack.test.mjs) và [cẩm nang](../../src/scripts/disc/benchmark.test.mjs). Hồ sơ có trainEnd, validationEnd dạng YYYY-MM-DD và samples. Chốt thông tin ở thời điểm đăng. Không đưa tương tác tương lai, danh tính hay dự đoán vào văn bản.

- Mỗi bài có id, author là mã giả, cluster cho nhóm gần trùng, primary thuộc personal/emotion/landscape/food/place/guide/spam/ambiguous/notice, hard kiểu boolean, date, permitted bằng true, licenseRef là mã hồ sơ quyền, body, place và photos theo thứ tự gốc. Cờ permitted chỉ ghi nhận kết quả kiểm tra quyền đã có.
- Có thể có placeIds, review. Album cần lockCover rõ ràng. Giá trị true giữ ảnh đầu. Với cẩm nang, dùng guide gồm title, tips, itinerary với label và placeIds mỗi ngày. Đặt photos rỗng và đưa điểm đến vào lịch thay vì placeIds ở cấp bài. Trình chấm hiển thị cả nhãn ngày và mã nơi.
- Chỉ dùng tệp ảnh tĩnh JPEG, WebP, PNG, tối đa 12 MiB và 16 triệu điểm ảnh mỗi tệp, tên đơn giản, không dùng liên kết. Công cụ đổi tên ngẫu nhiên, giữ nguyên WebP một khối ảnh hợp lệ không có phần metadata, còn lại xoay đúng chiều và chuyển WebP lossless. Ghi dấu tệp để kiểm tra khi đọc lại.
- Tách theo ngày, loại toàn bộ nhóm xuyên mốc nối trực tiếp hoặc gián tiếp qua tác giả, cluster hoặc khung RGB trùng cả kích thước lẫn điểm ảnh. Đổi tên và chuyển định dạng giữ nguyên RGB vẫn phát hiện được. Gán cluster thủ công cho bài sao chép, ảnh cắt, đổi kích thước hoặc nén lại bị thay đổi điểm ảnh. Rà cả các bài bị loại trước khi kết luận. Lệnh prepare cũ chỉ tách theo tên tệp nếu tự gọi, không có bước làm sạch ảnh.

## Chạy và đối chiếu

```powershell
node scripts/disc/pack.mjs .local/corpus.json .local/images .local/my-set
$env:TRIPMATE_PILOT_PLACES='on'
node --experimental-strip-types scripts/disc/benchmark.mjs .local/my-set run1
node --experimental-strip-types scripts/disc/benchmark.mjs .local/my-set run2 --economy
node scripts/disc/labels.mjs score .local/my-set/private/key.json .local/result.json .local/my-set/private/run1/rankings.json .local/vote1.json .local/vote2.json
```

Thêm tệp phân xử cuối lệnh nếu có. Chỉ bật danh mục thí điểm khi bộ mẫu dùng những nơi này. Các mã nơi phải có trong danh mục. Đầu ra dùng thư mục và tên tệp mới, giữ khóa của đúng lượt đóng gói. [Mã đo](../../src/scripts/disc/benchmark.mjs) lưu cấu hình, seed, phiên bản mô hình và dấu bộ mẫu trong run.json.

Chỉ xét tập test, hồ sơ mới, không có tương tác. Sắp theo ngày và mã giả, chia cửa sổ không giao nhau tối đa 48 ứng viên cùng loại, dùng thời điểm cuối cửa sổ. Dùng chung ứng viên trước lọc và tối đa năm ảnh lấy mẫu mỗi bài. M12 chạy hàm chọn bài cũ, không mô phỏng toàn bộ màn hình hay cẩm nang M12. A dùng quy tắc và đặc trưng ảnh cơ bản. B dùng thêm mô hình CPU. Chế độ economy bỏ suy luận. Hai phép bỏ ảnh và bỏ caption chỉ kiểm độ nhạy của phần chấm sau khi lọc quảng cáo. Các tín hiệu hành vi, tác giả và bình luận được kiểm riêng ở [bộ đối chứng](labels/compare-rgb2.json).

Có thể nạp rankings.json riêng gồm mảng danh sách với id, mode, scope, surface (home, search, related, before hoặc community), eligible gồm toàn bộ mã ẩn danh đủ quyền tại thời điểm xét và items tối đa 20 thẻ theo thứ tự gồm id cùng cover là vị trí từ 1 hoặc null. Nếu scope chính là tên bề mặt thì có thể bỏ surface. Cùng scope và id phải dùng cùng bề mặt và tập ứng viên. Đổi bìa đã khóa làm phép đo dừng.

- Precision@20 chia cho 20 vị trí mỗi danh sách. Thẻ thiếu, lặp lại cùng bài, chưa chấm hoặc chỉ phù hợp nơi khác không được tính đúng. Tỷ lệ spam dùng vị trí đã chấm. Gần trùng theo cluster trong từng danh sách. Báo riêng số danh sách ngắn, trống và số còn thiếu phiếu.
- Recall dựa trên bài tốt đã chấm trong toàn bộ ứng viên, kể cả bài bị bỏ. Theo dõi số mẫu, bỏ sót và recall theo lớp. Bìa chỉ xét một lần mỗi album trong danh sách, có lựa chọn được chấp nhận và không bị khóa. Báo riêng locked, noChoice và missingEligible. Khoảng Wilson 95% chỉ để mô tả, chưa hiệu chỉnh việc lặp giữa danh sách.
- comparisons lấy bên phải trừ bên trái trên cặp có đủ phiếu cho mọi ứng viên. Không có cặp thì kết quả là null. complete chỉ cho biết có ít nhất hai danh sách, đủ vị trí, đủ phiếu và có bìa để chấm. Không dùng cờ này để kết luận đạt mục tiêu chất lượng.

## Đối chứng chạy trên máy ngày 25/12/2026

[25 bài sinh](../../src/scripts/disc/review-demo.mjs), 4 ca khó, 29 tệp từ [bộ ảnh kiểm thử](../../src/scripts/disc/fixtures/CREDITS.md) và [danh mục](../../src/apps/web/public/assets/catalog/CREDITS.txt). [Báo cáo](labels/demo-report.json) đánh số bài từ 0 và bìa từ 1. Tất cả cùng tập test. Đã thử xử lý 34 khung qua các bài, đọc 4.874.910 byte, bỏ qua một quảng cáo trước suy luận.

| Chế độ | Số thẻ trong một danh sách tối đa 20 |
|---|---:|
| M12 cho bài đăng | 20 |
| A | 12 |
| B | 18 |
| B bỏ caption | 18 |
| B bỏ ảnh | 9 |

M12 có ba mẫu đối chứng chân dung, chào bán tour và gắn sai nơi. A và B loại cả ba. B chọn được bài Tà Xùa, món Huế và ảnh 3 của album. Bỏ caption vẫn cho 18 thẻ nhưng thay một bài. Chưa có phiếu nào để xác định mức tăng chất lượng. Không dùng bộ minh họa đã biết kết quả này làm bộ nghiệm thu độc lập.

```powershell
node --experimental-strip-types --test scripts/disc/*.test.mjs
node scripts/disc/check-label.mjs
node --experimental-strip-types scripts/disc/measure-normalization.mjs .local/disc-review-next/corpus.json
```
