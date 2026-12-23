# Lưu lịch sát giới hạn dung lượng

23/12/2026 · M5 · 70187a22 · Chỉ bật trong bản demo cục bộ.

Theo [hạn mức Firestore](https://firebase.google.com/docs/firestore/quotas), một tài liệu tối đa 1.048.576 byte và một giá trị trường tối đa 1.048.487 byte. Ước lượng trên dữ liệu đã chuẩn hóa dựa theo [cách tính dung lượng của Firestore](https://firebase.google.com/docs/firestore/storage-size). [Hàm kiểm tra](../../../../../src/services/api/src/trip-size.ts) cộng độ dài UTF-8, tên tài liệu, tên trường và phần tăng thêm cho kiểu dữ liệu tương ứng. Chỉ xét dữ liệu lịch và phần riêng dùng chuỗi, số, giá trị logic, null, mảng và đối tượng. Không dùng để tính phí hoặc khẳng định kích thước truyền qua mạng.

## Nhiều ghi chú dài

[Bộ thử](../../../../../src/scripts/check-m5-document-size.mjs) tạo 250 yêu cầu với mỗi ghi chú 2.000 ký tự, từng yêu cầu qua schema. Chữ “a” cho 500.000 byte nội dung ghi chú, chữ “ộ” lặp lại cho 1.500.000 byte. Đây là hai đầu vào nhân tạo để kiểm biên. Không phải mọi ghi chú tiếng Việt đều chiếm ba byte mỗi ký tự.

- [Tắt kiểm tra](before.json) vẫn tạo hai lệnh ghi thử cho kế hoạch và bản rút gọn. jsonBytes chỉ ghi độ dài JSON để so sánh, giao dịch giả chỉ ghi nhận lệnh. Không gửi tới Firestore.
- [Bật kiểm tra](after.json) giữ được cả 250 điểm ở mẫu nhỏ. Mẫu vượt dung lượng được phân loại riêng cho lịch và ghi chú cá nhân. Không tạo lệnh ghi kế hoạch hay bản rút gọn. Với API, lỗi 422 trong giao dịch hủy cả các thay đổi đã xếp hàng. Không cắt chữ hoặc tự xóa nội dung.

Đặt TRIPMATE_DOCUMENT_LIMITS=off và khởi động lại máy chủ demo để quay về cách cũ. Cờ không thay đổi dữ liệu. Không khuyến nghị tắt kiểm tra để ghi quá giới hạn. Phần này không chuyển đổi tài liệu cũ hay chia kho dữ liệu. Chưa đo trên dự án thật.

## Đọc lại sau khi sửa

Tạo hai chuyến mới bằng API của bản thử. Dùng bộ giả lập chuẩn bị sẵn 174 hoạt động có ghi chú cá nhân và 171 hoạt động có ghi chú chung ở ngày thứ hai, sau đó thao tác bằng Edge ở ngày đầu. [Kết quả](result.json) và [bộ thử](../../../../../src/scripts/check-m5-size.mjs). Ghi chú thêm vào dài 2.000 ký tự, các ghi chú có sẵn lần lượt dài 1.996 và 1.999 ký tự. Số hoạt động này chỉ phục vụ thử dung lượng.

| Tình huống | Điều nhìn thấy khi lưu | Kiểm tra sau khi rút gọn |
|---|---|---|
| [Phần riêng ở 390 px](private.png) | Báo đầy phần riêng, bản nháp còn nguyên | Tải lại có 175 hoạt động. Ghi chú chỉ ở tài liệu của người nhập |
| [Lịch chung ở 1440 px](plan.png) | Báo đầy lịch chung, bản nháp còn nguyên | Tải lại có 172 hoạt động. Ghi chú lưu ở lịch chung |

Khi lỗi, kiểm mốc cập nhật của chuyến, phần riêng, lịch và bản rút gọn. Khi thành công kiểm phiên bản tăng đúng một lần, số điểm, tên và vị trí lưu chữ. Cả hai ca đều không đưa ghi chú vào bản rút gọn. Tên của lỗi và vùng cần sửa được hiển thị trong khung nhìn.

Ở bản f390fa81, [lần kiểm đầu](hover-first.json) tại 390 px cho thấy quy tắc chân hộp thoại giữ màu thường dù con trỏ ở trên nút. Tại 810d41fa đã [đo lại cả hai ca](hover-result.json) sau sửa. Tương phản chữ trên nút khi rê chuột đạt 6,176 trên 1 ở giao diện sáng, 8,564 trên 1 ở giao diện tối. Xem cùng nội dung tại 1440 px [sáng](hover-plan.png) và [tối](hover-plan-dark.png), tại 390 px [sáng](hover-private.png) và [tối](hover-private-dark.png). Dùng con trỏ chuột ở cả hai kích thước mô phỏng.

## Kiểm tra hành trình chính

[Ca flow](flow.json) trên Edge với ngày thử 26–27/12. Tìm [Đà Lạt](flow-lake-search.png), lưu và bỏ lưu từng loại, mở hồ qua bài viết. [Dời bữa sáng](../journey/breakfast-options.png) từ 08:15 sang 09:15 khi giả định mất 15 phút di chuyển. Ảnh cảnh báo trùng khớp tệp đã lưu. [Hôm nay](flow-today-390.png) giữ điểm 08:00 sau khi hoàn tác đã ghé. [Chi phí riêng](flow-private.png) có 125.000 ₫. Tài khoản ngoài chuyến bị từ chối mở lịch. Quyền đọc sổ riêng trong cùng chuyến được thử ở [ca tài chính riêng](../finance/result.json).

Chạy trong src với môi trường theo [bàn giao](../ban-giao.md), từng lệnh một.

```powershell
node --experimental-strip-types scripts/check-m5-document-size.mjs --before
node --experimental-strip-types scripts/check-m5-document-size.mjs
./scripts/check-m1.ps1 -Case size
./scripts/check-m1.ps1 -Case flow
```
