# Khám phá · Thu hồi và dọn dữ liệu khi quay lui

Phạm vi thử ngày 25/12/2026 trên Auth và Firestore Emulator, dự án demo-tripmate-foundation. Không dùng các lệnh này với tài khoản hay dữ liệu thật.

## Điều gì bị chặn ngay

[Đường đọc](../../src/services/api/src/disc/feed.ts) kiểm lại trong giao dịch cả khi lấy thứ tự từ bộ đệm. Từng tệp phải thuộc đúng bài, đúng chủ, đúng phạm vi và chưa bị thu hồi. Bìa và **từng ảnh đã chấm** phải khớp mã kiểm tra hiện tại trong kho siêu dữ liệu. Dùng lại các tài liệu ảnh đã đọc. Không tải tệp gốc hay chạy mô hình theo lượt xem. [Worker](../../src/services/api/src/disc/worker.ts) kiểm quan hệ đó cả lúc lấy mẫu và lúc ghi, đồng thời kiểm byte tệp khi tải.

Trên bài Hạ Long ba ảnh, đổi mã kiểm tra ảnh phụ hoặc gắn ảnh phụ sang Story. [Trước sửa](orphans-before/report.json) thẻ còn ở cả ba đường. [Sau sửa](orphans/report.json) phiên cũ, phiên mới và tìm kiếm đều ẩn. Khi khôi phục đúng ảnh và dựng lại bản chiếu, phiên cũ không dùng lại con trỏ cũ. Làm mới và tìm kiếm thấy đúng bài. Trường hợp tệp trong kho đổi mà không cập nhật siêu dữ liệu cần cơ chế kiểm toàn vẹn của kho. Không thể thu hồi nội dung người xem đã tải về.

## Dọn trong thời gian tắt

Mở PowerShell từ thư mục `src` trong lúc emulator thử nghiệm còn chạy. Giữ worker xử lý bài ở trạng thái dừng khi đối soát. Các lệnh dưới đây thay đổi dữ liệu dẫn xuất trên emulator. CLI từ chối khi thiếu địa chỉ loopback của Auth hoặc Firestore, sai dự án hoặc có cấu hình chạy máy chủ.

```powershell
$env:GCLOUD_PROJECT='demo-tripmate-foundation'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19829'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:19830'
$env:TRIPMATE_DISC='off'
node --experimental-strip-types scripts/disc/cleanup.mjs expiry
node --experimental-strip-types scripts/disc/cleanup.mjs items 1
node --experimental-strip-types scripts/disc/cleanup.mjs jobs 1
```

- `expiry` dùng đồng hồ hiện tại. Biên nhận và phiên 7 ngày, tín hiệu mở 6 giờ, tín hiệu lưu 30 ngày. Đặt lại hạn sớm nhất hoặc xóa trường học khi hết hạn hay tắt cá nhân hóa. Chỉ sửa đúng tài liệu cài đặt Khám phá. Dấu lưu gốc, chủ đề chọn tay và phiên bản cài đặt giữ nguyên. Preview định kỳ chạy mỗi giờ khi đang mở.
- Mỗi lần gọi [sweep](../../src/services/api/src/disc/feedback.ts) có tối đa 32 giao dịch, mỗi giao dịch tối đa 20 biên nhận và 20 cài đặt. Nếu cần xét quá 640 cài đặt, dùng `expiry 2` để cho phép tối đa hai lượt cùng tiến trình. Lệnh kết thúc ngay khi `more` sai. Tham số từ 1 đến 32, mặc định 1. Khởi động tiến trình mới sẽ duyệt lại từ đầu. Nếu hơn 20.480 cài đặt khác cùng dùng trường discExpiry và đứng đầu, CLI vẫn có thể chưa tới tài liệu cần dọn. Đo số bản ghi bỏ qua trước khi chọn chỉ mục riêng. Không lưu đường dẫn cài đặt khác vào DISC.
- Khi người đọc mở thẻ trong thời gian đồng ý cá nhân hóa, biên nhận có thêm phiên bản cài đặt tại lần mở đó. Trường `openProfileVersion` có cùng hạn với biên nhận. Lượt mở hợp lệ khi tắt học bỏ trường này. Lưu sau khi đổi phiên bản hoặc thiếu trường không khôi phục tín hiệu cũ. [Kiểm thử tắt và bật lại](AUTHORS.md).
- [Đối soát ngược](../../src/services/api/src/disc/reconcile.ts) đọc từng trang theo khóa, mặc định 10, tối đa 20. Chạy lại lệnh tương ứng cùng số đợt đến khi `done` đúng. Mỗi loại có điểm tiếp tục riêng trong discCheckpoints. Số đợt cũ hoặc đã xong không ghi lại. Bắt đầu đợt mới bằng số lớn hơn sau khi hoàn tất đợt cũ. Giao dịch lưu vị trí cùng thao tác xóa. Khóa hoặc định dạng không nhận diện được tăng `skipped`, cần xem riêng.
- Đối soát từ nguồn chỉ thấy bài còn tồn tại. Vì thế trước khi bật lại, quét từ cả discItems và discJobs. Xóa bản chiếu hoặc tác vụ mất nguồn, nguồn không còn hợp lệ, tài khoản bị khóa hoặc tệp bị tách. Nếu tất cả tệp vẫn được phép nhưng mã kiểm tra thay đổi, bỏ điểm, bìa, khóa xếp hạng và phiên bản cũ. Chỉ giữ kết quả các ảnh còn khớp ID, mã kiểm tra, bài và chủ, đếm trong `trimmed`. Khi không còn ảnh hợp lệ thì xóa cả bản chiếu. Giữ việc hợp lệ cho ảnh mới. Không xóa dấu thử hoặc hạn chế kiểm duyệt chỉ vì gỡ bài. Sau đó bật DISC trên emulator và chạy backfill theo từng loại nguồn với đợt mới. Khi có thay đổi trong lúc đối soát, thực hiện thêm một đợt. Không chạy quét kho trên đường đọc thẻ.
- Với yêu cầu xóa tài khoản, quy trình [operator](../../src/services/api/privacy-operator.ts) hiện có đánh dấu đang xử lý rồi khóa thành viên trước khi [dọn theo chủ](../../src/services/api/src/disc/privacy.ts). Có thể chạy lại begin nếu bị ngắt. Dọn cả dấu thử, biên nhận, tín hiệu học, hạn chế và hàng đợi của chủ đó. Xóa số đếm thảo luận cũ trên bài hợp lệ của người khác rồi xếp việc đếm lại sau khi bật. Trong dự án thử, complete yêu cầu trạng thái đã dọn cùng những điều kiện xóa tài khoản hiện có.

### Tạo lại chỉ mục trên emulator

Sau khi hoàn tất cả hai lượt đối soát, bật xử lý lại trong tiến trình chạy lệnh. Ví dụ với đợt 1 của từng loại nguồn, lặp từng lệnh tới khi nhận `done` đúng. Nếu thấy `paused`, kiểm tra hạn mức backfill, không tự tăng trần. Sau đó chạy worker của bản thử cùng dự án.

```powershell
$env:TRIPMATE_DISC='on'
node --experimental-strip-types scripts/disc/cleanup.mjs post 1
node --experimental-strip-types scripts/disc/cleanup.mjs guide 1
```

[Kiểm thử bật lại](restore-retention/report.json) giữ dấu lưu, lịch và thứ tự ảnh khi gián đoạn. Chỉnh chú thích tái sử dụng ba ảnh, không gọi lại mô hình. CLI từ chối tạo chỉ mục nếu cờ DISC tắt.

## Bằng chứng và giới hạn

[Tồn đọng trước](retention-before/report.json) còn 28 biên nhận đến hạn và 47 hồ sơ có tín hiệu hết hạn. [Sau khi ngắt và chạy tiếp](retention/report.json) cả hai bằng 0. Giữ 24 tín hiệu lưu còn hạn và 21 cài đặt khác, dọn 23 trường hợp tắt cá nhân hóa, sửa một hạn sai, xử lý biên nhận có cả dữ liệu mới và cũ. [Ca tài khoản](privacy-rollback/report.json) khóa khi DISC tắt, chạy lại hai lần, dọn 23 quyết định thử của chủ cũ, giữ quyết định của người khác. [Ca mất nguồn](orphans/report.json) xóa 5 bản chiếu và 6 việc trong đợt đầu. Lệnh ngoài tiến trình kiểm lại đúng điểm tiếp tục, từ chối dự án khác.

Tái hiện theo [hướng dẫn chạy từng ca](README.md) với `retention`, `privacy`, `orphans` rồi `restore`. Xem thêm [chi phí](COST.md). Chưa có chính sách lưu nhật ký dài hạn được thử ngoài máy, đo chỉ mục thật hay bảo đảm lịch chạy khi dịch vụ dừng. Các lượt thử không thay đổi miền chính thức.

## Số thứ tự trong phiên

[Mẫu nhiều tác giả](GROUPS.md) có thể gắn số thứ tự 0, 1 hoặc 2 vào con trỏ nội bộ khi trang dùng truy vấn bổ sung theo tác giả. Số chỉ có ý nghĩa trong danh sách của một phiên, hết hiệu lực cùng thứ tự sau năm phút. Không chuyển sang biên nhận, không ghi thêm vào Firestore. Việc bỏ qua các bài tiếp theo của người bị chặn chỉ có hiệu lực trong giao dịch đang đọc. Mỗi lần tải đều kiểm quyền lại.

### Nâng cấp kho DISC có sẵn trước khi dùng truy vấn mới

Xem [bằng chứng cập nhật](LOOKUP.md). Nếu dùng lại kho emulator từ eb0a3e5a hoặc cũ hơn, đặt `$env:TRIPMATE_DISC_LOOKUP='legacy'` ở tiến trình API và các tiến trình con trước khi khởi động. Dự án giả lập trống dùng mặc định. Không dùng lẫn worker cũ và mới trong lúc cập nhật.

1. Hoàn tất các đợt đối soát đang dở. Chạy lại quy trình bên trên với số đợt tiếp theo riêng cho từng loại, gồm cả post và guide. Nếu dừng giữa đợt, giữ nguyên số đợt để tiếp tục.
2. Trường `listed` trong kết quả cho biết số bản chiếu đã được bổ sung cờ trong lô. Thiếu trường này nghĩa là không có bản chiếu cần bổ sung trong lô. Với nguồn còn khớp, chỉ cập nhật cờ. Nguồn thay đổi vẫn theo hàng đợi hiện có. Hoàn tất hàng đợi, xử lý các việc lỗi hoặc đang dở trước khi đổi truy vấn.
3. Sau khi kiểm tra kết quả, bỏ biến `TRIPMATE_DISC_LOOKUP`, khởi động lại toàn bộ bản thử rồi mở phiên mới. CLI và API có bộ nhớ riêng. Để quay lui đặt lại `legacy` và khởi động lại, không cần xóa cờ hay đổi dữ liệu gốc. Chạy lại đợt mới sau khi dùng worker cũ trước khi quay về mặc định.
4. Nếu không thể hoàn tất chuyển đổi, giữ `legacy` hoặc tắt lấy thêm bằng `TRIPMATE_DISC_AUTHORS=off`. Bài cũ chưa có cờ có thể vắng khỏi mẫu bổ sung khi chuyển sớm. Không cấp quyền truy cập bằng trường `listed`.
