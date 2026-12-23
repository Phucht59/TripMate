# Một hành trình, hai quy mô dữ liệu

23/12/2026 · B02 · Mã API và bộ đo 98e120f0. Tài khoản demo. [Bộ đo](../../../../../src/scripts/check-m5-workload.mjs) và [kiểm tra kết quả](compare.mjs).

Thay đổi từng yếu tố. Cấu hình đầu tiên dùng cách đọc bảng tin cũ, ghi phần cá nhân mỗi lần lưu điểm. Tiếp theo chỉ giới hạn đọc Đang theo dõi. Cuối cùng giữ cách đọc đã giới hạn và bỏ lần ghi cá nhân khi ghi chú của chính người thực hiện không đổi. Lần đầu vẫn tạo tài liệu để giữ tương thích khi xuất tài khoản. Không bỏ bước đọc quyền hoặc kiểm tra phiên bản. Trong giao dịch, kiểm tra lại giá trị sau mỗi lần thử lại.

| Dữ liệu và cấu hình | Tham chiếu | Truy vấn | Tài liệu từ truy vấn | Ghi đã xác nhận |
|---|---:|---:|---:|---:|
| 1 quan hệ, 40 bài · [Cũ](small-before.json) | 218 | 16 | 64 | 100 |
| [Giới hạn đọc](small-after.json) | 218 | 16 | 64 | 100 |
| [Giới hạn đọc và bỏ ghi thừa](small-notes.json) | 218 | 16 | 64 | 91 |
| 1.200 quan hệ, 300 bài · [Cũ](large-before.json) | 218 | 133 | 3.661 | 100 |
| [Giới hạn đọc](large-after.json) | 221 | 16 | 244 | 100 |
| [Giới hạn đọc và bỏ ghi thừa](large-notes.json) | 221 | 16 | 244 | 91 |

Mỗi dòng có 44 yêu cầu tới Hono, 32 giao dịch, 4.591 byte nội dung gửi và 158.819 byte nội dung trả về. Ghi nhận thời gian từng yêu cầu trong tiến trình, gồm đọc hết nội dung trả về. Chỉ một lượt mỗi cấu hình, các tiến trình khác trên máy có thể dùng CPU cùng lúc. Không dùng độ trễ để suy ra tốc độ thực tế. Nhóm lớn thay số quan hệ và số bài, giữ cùng một tác giả ở hai trang đầu. Xem thêm [bài không khớp và phân trang](../following/README.md) cho trường hợp bất lợi.

## Các điểm tốn tài nguyên

1. **Bảng tin**. Mở đầu, tải lại và trang kế tiếp trên tập lớn giảm từ 126 xuống 9 truy vấn. Tăng từ 15 lên 18 tham chiếu trực tiếp. Dùng con trỏ trả về, đối chiếu từng ID ở hai trang, cùng 40 bài. Tìm kiếm, danh mục dùng cho bản đồ và chi tiết địa điểm lấy từ dữ liệu trong ứng dụng. Đánh giá gọi cơ sở dữ liệu riêng. Đây là thử API. Xem thêm [tải lạnh và ấm của trình duyệt](../film/result.json).
2. **Lịch**. Lưu 10 hoạt động từng cái một tốn 50 lần ghi, còn 41 khi bỏ ghi thừa. Đề xuất tự động đổi điểm đầu nhận 422, ghi 0. Sắp xếp thủ công đảo đủ 10 điểm, ghi 4. Phát lại đúng lệnh sau mất phản hồi ghi 0, đọc lại đúng thứ tự. Thử thêm thích, lưu bài, lưu nơi, bình luận, tạo chuyến, mời rồi hủy lời mời, ghi riêng 125.000 ₫, nhắn tin và sao chép lịch. Lặp bình luận, khoản chi và sao chép đều ghi 0. [Mất mạng trong trình duyệt](../../m4/offline/result.json) là phép thử riêng.
3. **Ảnh**. Tệp WebP thử 56.588 byte. Tải lên bộ nhớ giả lập, không tính lượt PUT giả vào 44 yêu cầu API. Đăng bài đọc ảnh từ kho giả một lần. Hai lần xem đều kiểm quyền và dùng lại tệp đã xác nhận, tổng 113.176 byte nội dung ảnh trả về. Sau khi chặn tác giả, cùng URL trả 404 và không đọc thêm tệp. Không gọi kho ngoài. [Đo listener](../directory/usage.json) và [kiểm tra phục hồi](../restore/forward.json) thực hiện riêng.

Các trường refs, found, queries, results lần lượt đếm tham chiếu đọc trực tiếp, số có dữ liệu, lệnh runQuery và tài liệu trả về qua truy vấn. Các cột có thể chồng lấn. Số ghi lấy từ kết quả commit. Không quy đổi sang số lượt tính phí, egress, số mục chỉ mục quét hay tiền. Dọn riêng dữ liệu tạo trực tiếp trong bộ thử, có 42 hoặc 1.501 ghi xóa ngoài bảng, gồm cả quan hệ chặn. Các bản ghi do API tạo mất khi dừng trình giả lập tạm.

## Đối chứng và khôi phục

Lần đo sơ bộ đã lẫn hai phiên bản xử lý ghi chú. Bỏ số liệu đó, chạy lại sáu lượt với cùng mã xử lý. Ở lần kiểm tra 98e120f0, [bài thử tắt tối ưu](timestamp.txt) thất bại khi dùng updateTime để suy ra có ghi lại cùng nội dung. Phép đo commit cho thấy khác biệt. Bài kiểm tra sau đó đếm trực tiếp lệnh set theo đúng đường dẫn, đối chiếu ghi chú, lời nhắc, phiên bản, biên nhận, đọc lại sau xóa và ghi chú tài khoản khác.

Để quay lại cách cũ, đặt TRIPMATE_SKIP_UNCHANGED_NOTES=off hoặc TRIPMATE_BOUNDED_FOLLOWING=off theo từng thay đổi rồi khởi động lại API demo. Không có thay đổi định dạng hay chuyển đổi dữ liệu.

Từ src, dùng Node 24, JDK 21, các gói đã cài theo lock và bộ giả lập cục bộ như [hướng dẫn](../ban-giao.md).

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
foreach($flags in '--before','','--notes','--large --before','--large','--large --notes') {
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-workload.mjs $flags"
  if($LASTEXITCODE){throw 'Workload failed'}
}
Copy-Item ../docs/M0/evidence/m5/workload/compare.mjs .local/m5-workload/compare.mjs
node .local/m5-workload/compare.mjs
```
