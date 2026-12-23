# Ghi chú riêng khi cả nhóm đổi lịch

23/12/2026 · B02.02–03 · 8bb51a65 · Windows, API Hono trong Node, Auth và Firestore tạm trên máy. [Kết quả từng lệnh](result.json) và [bộ đo](../../../../../src/scripts/check-m5-plan-reads.mjs).

Trước đây, khi đổi giờ hay đảo thứ tự trong lịch chung, máy chủ vẫn lấy cả tài liệu riêng của người đang thao tác. Không có dấu hiệu trả ghi chú này cho thành viên khác. [Ca hồi quy](regression.txt) theo dõi cả get và getAll của giao dịch. Khóa giờ đã tái hiện lần đọc thừa trên mã cũ. Sau sửa, khóa giờ và gỡ điểm bỏ lần đọc này. Chỉ áp dụng ở demo-tripmate-foundation khi cả hai trình giả lập chạy cục bộ. Đặt TRIPMATE_SCOPED_PLAN_READS=off rồi khởi động lại API để quay về cách đọc cũ. Không có thay đổi dữ liệu hay API cần hoàn tác. Bộ đo 44 yêu cầu trước đó giữ cờ này ở off để tách ảnh hưởng.

| Số điểm | Đọc ghi chú | Tham chiếu trực tiếp | Tài liệu riêng trả về | Byte nội dung ghi chú | Lần ghi |
|---|---|---:|---:|---:|---:|
| 10 | Cũ | 125 | 13 | 15.600 | 48 |
| 10 | Theo thao tác | 117 | 5 | 6.000 | 48 |
| 170 | Cũ | 125 | 13 | 13.233.480 | 48 |
| 170 | Theo thao tác | 117 | 5 | 5.089.800 | 48 |

- Mỗi dòng gồm 16 lệnh apply, bốn truy vấn trả bốn tài liệu, tổng phản hồi 1.180 byte. Hai người có cùng lượng ghi chú giả lập, mỗi điểm 40 hoặc 1.996 ký tự tiếng Việt ba byte. Đếm byte UTF-8 của chuỗi trong dữ liệu Firestore trả về cho máy chủ. Không tính tên trường, mã hóa trên đường truyền, chi phí, lượt đọc tính phí, chỉ mục hoặc dữ liệu thử ngoài thời gian gọi apply. Mỗi cấu hình một lượt. Không suy ra độ trễ điển hình.
- Tám thay đổi chung gồm khóa, mở, chọn phương tiện, đảo 10 điểm, hoàn tác, chép ngày, đổi ngày kết thúc và gỡ điểm. So phiên bản tài liệu riêng của cả hai người trước và sau. Năm lệnh còn đọc gồm thử dùng lại mã đã gỡ (409), sửa điểm, nhắc việc, bỏ qua và đánh dấu đã ghé. Đối chiếu nội dung riêng sau ghi và kiểm tra cả lịch lẫn bản chiếu. Phát lại đúng yêu cầu ghi 0. Khi chuyển Editor thành Viewer, cả yêu cầu mới lẫn bản phát lại đều bị từ chối 403.
- [Thử hai phiên Edge](arrange.json) với [lịch xung đột](stale.png) và [màn hẹp](narrow.png). Khi Editor sửa trong lúc chủ chuyến sắp xếp, lần lưu cũ nhận 409 và vẫn giữ giờ 13:30. Kiểm kéo, bàn phím, hủy, hoàn tác, chép bốn điểm vào ngày đang có một điểm và gửi lại cùng biên nhận. Không ghi lặp.

## Chạy lại từ src

Dùng Node 24, JDK 21, Edge và phụ thuộc theo [hướng dẫn](../README.md). Mỗi lệnh tạo trình giả lập mới, không dùng cổng đang có dữ liệu.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-plan-reads.mjs"
./scripts/check-m1.ps1 -Case arrange
```

Đọc .local/m5-plan-reads.json và .local/m1/arrange/result.json. Dữ liệu tạo trong giả lập bị loại bỏ khi dừng. Đo riêng tải đồng thời, chi phí rules và chỉ mục thực tế trước khi quyết định áp dụng bên ngoài.
