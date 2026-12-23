# B02 · Đang theo dõi và chi phí đọc

Ngày 23/12/2026 · a819a215 · Thử với dữ liệu giả lập tại máy. [Cách cũ](before.json) dùng cờ tắt. [Cách mới](after.json) giới hạn truy vấn. [Mã ứng dụng](../../../../../src/services/api/src/community.ts) và [bộ đo](../../../../../src/scripts/check-m5-following.mjs).

## Đánh đổi khi danh sách lớn

Cách cũ đọc hết quan hệ theo dõi cho mỗi trang, chia theo nhóm tối đa 30 tác giả rồi trộn kết quả. Khi có 1.200 quan hệ, riêng phần tìm bài cần 40 truy vấn. Bản thử lấy tối đa 61 mã quan hệ. Từ 0 đến 60, vẫn lọc theo tác giả trước và trộn theo ID. Nếu có mã thứ 61, không coi 60 mã đầu là toàn bộ. Tìm ứng viên theo con trỏ ID, kiểm tra quan hệ của các tác giả trên trang bằng một lượt đọc gộp theo người xem. Khi đã lọc theo hồ sơ hoặc địa điểm thì kiểm trực tiếp quan hệ trên trang. Không ghi thêm bảng hay dữ liệu. Chặn hai chiều, quyền theo nhóm, trạng thái tác giả, bài riêng, bài rút lại và bài ẩn vẫn được kiểm tra.

Bộ thử có 100 bài, gồm bài của người không theo dõi, bài riêng, nhóm, đã rút, bài dành cho người theo dõi, bài công khai và một bài bị ẩn khỏi dòng tin cá nhân. Tác giả cần đọc nằm sau 61 mã đầu khi danh sách dài. Không có quan hệ thì không có bài hiển thị. Với 1, 30, 31, 60, 61, 300 và 1.200 quan hệ, cả hai cách đều trả cùng 59 ID theo cùng thứ tự qua tất cả các trang. Kiểm tra số lượng và từng ID trong bộ thử. Tệp kết quả chỉ giữ số đếm. Đã thử bỏ theo dõi, chặn, theo dõi lại và gỡ quan hệ giữa hai lần tải trang.

| Phép đo với 1.200 quan hệ | Trước | Sau |
|---|---:|---:|
| Truy vấn trang đầu | 42 | 3 |
| Tài liệu trả về từ các truy vấn trang đầu | 1.221 | 82 |
| Tham chiếu đọc trực tiếp trang đầu | 6 | 7 |
| Kích thước JSON trang đầu, byte | 4.645 | 4.645 |
| Số lần gọi API đến khi qua hết 100 bài mẫu | 5 | 6 |
| Tổng truy vấn trong các lần gọi đó | 210 | 18 |
| Tổng tài liệu trả qua các truy vấn | 6.094 | 476 |
| Tổng tham chiếu đọc trực tiếp | 30 | 43 |
| Lọc theo địa điểm, tài liệu từ truy vấn đầu | 1.220 | 20 |
| Lọc theo hồ sơ, tài liệu từ truy vấn đầu | 1.220 | 20 |

Cộng các dòng 1200-page-* trong hai tệp. Phép đo dừng khi hết con trỏ hoặc ra ngoài dải ID mẫu. Lượt cuối có thể đọc tới dữ liệu demo kế tiếp. Mỗi lần gọi thông thường đọc tối đa 20 ứng viên mỗi nguồn bài. Khi quay lại, restore=4 cho phép đọc gộp 5 trang từ một nguồn, đã thử đủ 59 bài ở lần đọc đó. Giá trị refs là số tham chiếu đưa vào lệnh đọc trực tiếp, kể cả tài liệu không tồn tại. results là số tài liệu trả qua luồng truy vấn, bao gồm dữ liệu chiếu chỉ lấy ID. queries đếm runQuery. Không cộng các cột này thành số lượt tính phí.

**Trường hợp bất lợi.** Khi chèn 80 bài không thuộc tài khoản được theo dõi vào đầu, cách cũ có kết quả ngay. Cách mới cần 5 lần gọi với số bài hiển thị 0, 0, 0, 0, 11. Tổng 15 truy vấn và 406 tài liệu qua truy vấn, so với 42 và 1.221. Số tham chiếu trực tiếp tăng từ 6 lên 15. Trong ứng dụng, sau bốn trang trống phải chủ động tải tiếp. Với rất ít tác giả có bài hoặc danh sách chỉ vừa vượt 60, tổng chi phí và thời gian có thể tăng. Không dùng kết quả ở 1.200 quan hệ để kết luận cho mọi trường hợp.

Chỉ dùng nhánh tối ưu trong dự án demo với đủ hai bộ giả lập. Đặt `TRIPMATE_BOUNDED_FOLLOWING=off` và khởi động lại API để quay về cách đọc cũ, sau đó mở lại nguồn tin từ đầu. Không thay đổi tài liệu, hợp đồng hay chỉ mục. Trước khi dùng ở môi trường khác cần kiểm tỷ lệ trang trống và lượt đọc tới bài đầu trên phân bố thật đã được phép đo. Nếu bất lợi, cân nhắc chỉ mục bài theo người đọc với chính sách thu hồi và bộ đọc tương thích riêng. Chưa tạo chỉ mục này.

### Kiểm trên web 350 px · 56740df2

Chạy `./scripts/check-m1.ps1 -Case tabs` từ src. Đã chạy lại [24 tổ hợp chuyển nguồn](tabs.json) và thêm ca Chrome 350 px với bộ giả lập. Ở 62 quan hệ, [sau bốn trang trống](sparse.png) có nút Tải thêm. Dùng Enter thấy [bài bên hồ](loaded.png). Gỡ quan hệ với tác giả trực tiếp trên dữ liệu thử rồi tải lại, còn 61 quan hệ, không còn bài đó. Gỡ thêm một quan hệ thử không có bài, còn 60. Lúc này [gợi ý người viết](unfollowed.png) xuất hiện ngay, không còn nút Tải thêm. Trích dẫn trong gợi ý thuộc bài công khai của tài khoản khác. [Kết quả](sparse.json) lần lượt 5, 5 và 1 phản hồi HTTP 200. Lần kiểm đầu chờ sai nút tải tiếp sau khi giảm thẳng từ 61 xuống 60. Ca mới kiểm cả trạng thái còn trang và đã hết, kể cả việc bài đã mất quyền không còn xuất hiện.

## Kiểm kê chỉ mục

[Kiểm tra tĩnh](check-indexes.mjs) đọc tệp cấu hình của emulator, phát hiện cấu hình trùng hoàn toàn theo collection, phạm vi và trường theo thứ tự, kiểm sự có mặt của các trường tại những tệp đã đối chiếu thủ công. [Kết quả](inventory.json) có 18 chỉ mục ghép và 13 cấu hình ghi đè trường. Dấu + và - là chiều tăng và giảm, * là thành viên mảng, /** là phạm vi nhóm collection.

- 5 cấu hình khớp các mẫu API đang rà. Hôm nay dùng throughDay rồi fromDay, thông báo chưa đọc có read và createdAt, ba trường hợp tìm bài tại địa điểm kết hợp placeIds với tác giả hoặc quyền công khai. [Ca Hôm nay](../contention/rules.json) dùng 100 con trỏ thử. API tách truy vấn gần ngày và chuyến kế tiếp.
- 7 cấu hình có truy vấn tương ứng ở ca cũ hoặc công cụ khác trong repo. Bao gồm hộp thư, danh bạ, chuyến, nhật ký khôi phục, dọn media và bài phát hành. Tệp đối chiếu ở cột source. Không chạy các công cụ bên ngoài để kiểm kê.
- 6 cấu hình cần xác minh thêm về nơi sử dụng. Danh bạ sắp theo ID, tripMeta theo updatedAt, ba biến thể posts theo tác giả hoặc loại bài và bookmarks theo savedAt. Chưa đủ căn cứ để xóa hay gộp. Việc một trường xuất hiện trong mã không chứng minh Firestore đã dùng chỉ mục. Không có thay đổi cấu hình trong lượt này.

Bộ giả lập không trả thống kê Query Explain cho ca đã thử. Chưa xác minh số mục chỉ mục quét, chi phí thực thi rules trên hạ tầng thật hoặc hóa đơn. Nếu có môi trường được duyệt, đo lặp cùng yêu cầu và từng phân bố, đối chiếu kết quả, thời gian, số tài liệu và mục chỉ mục được quét với ngân sách. Kiểm tra riêng công cụ và client cũ trước khi thay cấu hình.

## Tái lập

Dùng môi trường thử ở [hồ sơ bàn giao](../ban-giao.md), từ src. Dừng các bộ giả lập khác. Chạy hai lần trên dữ liệu mới. Không đưa tệp môi trường thật vào.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-following.mjs --baseline"
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-following.mjs"
node ../docs/M0/evidence/m5/following/check-indexes.mjs
```
