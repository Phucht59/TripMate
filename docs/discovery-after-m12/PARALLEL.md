# Khám phá trên hai tiến trình cục bộ

Từ thư mục gốc, mở bản xem thử trên máy đã thiết lập [môi trường DISC](README.md).

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples -Parallel
```

Thêm `-Smoke` để chạy tự động rồi đóng. Thêm `-Economy` để tắt suy luận. Bỏ `-Parallel` để trở về một tiến trình API. Mặc định một tiến trình tiết kiệm bộ nhớ trên máy thử. Không cần cài thêm hạ tầng, cấp khóa hoặc đổi chỉ mục.

[Khám phá](preview-parallel/reader.png) · [Trang duyệt](preview-parallel/operator.png) · [Báo cáo Edge](preview-parallel/report.json). Trình duyệt mở hai trang, mỗi trang ba thẻ, qua hai tiến trình khác nhau. Cả sáu thẻ riêng biệt, phản hồi đều có Cache-Control private, no-store. Đây là phép thử phân trang qua API trong phiên Edge trên máy, chưa đo điều kiện mạng di động.

## Sự cố và cách sửa

Trên mốc f215a312, tiến trình nhận yêu cầu mở trang hai không có mã phân trang của tiến trình đầu. Thử lại với cùng người và cùng bộ lọc nhận 409 refresh-discovery. Trước khi sửa, mã ghi nhận thẻ và hạn mức phản hồi cũng nằm ở từng tiến trình. Khi phiên cũ bị loại rồi tạo lại cùng phạm vi, con trỏ cũ có thể trỏ nhầm danh sách mới.

- [Bộ nhớ phiên](../../src/services/api/src/disc/delivery.ts) gắn con trỏ với một lần tạo thứ tự cụ thể. Cùng một phiên mở đồng thời dùng kết quả công bố đầu tiên. Mặc định giữ tối đa 256 thứ tự, 2.048 con trỏ Khám phá, 2.048 mốc tìm kiếm và 256 mốc duyệt. Hạn năm phút. Tách mã giữa các chức năng. Đổi người đọc, bộ lọc hoặc phiên bản hồ sơ của lưới buộc làm mới.
- [Bộ điều phối](../../src/scripts/disc/share.mjs) dùng kênh nội bộ giữa tiến trình cha và tiến trình con trên máy. [Bản thử](../../src/scripts/disc/dispatch.mjs) luân phiên yêu cầu GET của Khám phá, tìm kiếm bài, cẩm nang và trang duyệt. Lệnh ghi vẫn vào máy chủ xem thử. Nếu tiến trình đọc phụ mất kết nối hoặc quá hạn, yêu cầu GET chuyển về tiến trình chính. Tắt toàn bộ phiên sẽ mất bộ nhớ đệm. Không có cơ chế chia sẻ trạng thái giữa hai máy.
- [Đọc ứng viên](../../src/services/api/src/disc/feed.ts) dùng chung một lần lấy dữ liệu gọn theo cấu hình, mặc định 10 giây. Hạn có thể ngắn hơn khi sắp hết giờ ghim, cảnh báo hoặc thử. Khi xử lý xong nguồn, duyệt hoặc gộp phản hồi, xóa bộ đệm. Mỗi lần trả thẻ đều đọc lại phiên bản, quyền nguồn, ảnh và cài đặt trong giao dịch. Chỉ giữ mã cùng phiên bản trong thứ tự. Lý do cá nhân, URL ảnh, nội dung thẻ và quyết định cấp quyền không được dùng chung. Kết quả lỗi không được giữ làm tập ứng viên cho yêu cầu mới.
- Mã phản hồi chỉ hợp lệ với đúng người, từ giây thứ nhất đến hết 15 phút. Hạn mức 120 sự kiện mỗi phút trên mỗi người dùng chung cho nhóm tiến trình, bộ đếm tối đa 4.096 người. Sau khi tra mã, kiểm lại phiên bản và quyền trước khi ghi. Ghi dấu lưu thật có giao dịch riêng. Mất mã đo lường có thể mất khả năng gán nguồn. Thao tác lưu chính vẫn dùng được.

## Đo trên emulator

Chạy độc lập, đóng preview trước khi đo. Cần mô hình cục bộ để kiểm tra tranh việc phân tích ảnh. Dữ liệu ảnh và tài khoản đều từ môi trường thử.

```powershell
pwsh -NoProfile -Command {
  $env:TRIPMATE_DISC='on'
  $env:VITE_TRIPMATE_DISC='on'
  $env:TRIPMATE_NEXT='disc'
  $env:TRIPMATE_STAGE='parallel'
  & ./src/scripts/preview-m5.ps1 -Smoke
}
```

[Ca đo](../../src/scripts/disc/parallel.mjs) dùng hai tiến trình Hono riêng và một tiến trình điều phối. Lệnh vào app.request có xác thực qua Auth Emulator, dữ liệu thật trên Firestore Emulator. Mỗi tổ hợp tám đợt, mỗi đợt hai tiến trình nhận bốn yêu cầu đồng thời, tổng cộng 64 trang, mỗi trang 20 thẻ. Mỗi trang dùng một phiên mới của cùng tài khoản. Lạnh nghĩa là xóa bộ đệm ứng viên trước đợt. Nóng nghĩa là dùng tiếp bộ đệm. Không xóa cache hệ điều hành, mô hình hay Firestore. Kho tăng từ 64 lên 640 bài sinh có chung tác giả, bên cạnh bộ mẫu nền. Mỗi trang kiểm đủ thẻ, không trùng mã, không lộ bài đã thu hồi.

[Trước khi gom truy vấn](parallel-before/report.json) và [sau khi gom](parallel/report.json) đều đã dùng chung mã phiên. Ở lượt trước, hotBatches tính theo từng tiến trình, tối đa 16. Ở lượt sau, hotWaves tính theo cả đợt, tối đa 8. Sau khi gom, bộ đếm SDK bao gồm cả tiến trình điều phối.

| Bài sinh | Bộ đệm | p50 trước → sau, ms | p95 trước → sau, ms | Khóa SDK/trang sau | Kết quả truy vấn/trang trước → sau | Byte JSON p50 sau |
|---|---|---:|---:|---:|---:|---:|
| 64 | Lạnh | 150,26 → 139,35 | 242,12 → 169,51 | 32,23 | 12 → 6 | 20.422 |
| 64 | Nóng | 120,14 → 119,58 | 154,46 → 137,13 | 32,19 | 0 → 0 | 20.422 |
| 640 | Lạnh | 107,89 → 128,80 | 133,88 → 153,95 | 35 | 12 → 6 | 20.419 |
| 640 | Nóng | 77,78 → 92,48 | 86,16 → 125,81 | 35 | 0 → 0 | 20.419 |

Truy vấn lạnh giảm từ 6 xuống 3 mỗi đợt, tương đương 750 xuống 375 truy vấn mỗi 1.000 trang nếu giữ nguyên mô hình tải này. Với kho 640 bài, 1.000 trang lạnh cần khoảng 35.000 khóa trực tiếp cùng 6.000 kết quả truy vấn theo SDK. Mỗi lần đọc có kiểm quyền riêng. Không cộng các số này thành lượt đọc tính phí. Mọi lượt đọc trang trong phép đo có 0 ghi và 0 lượt suy luận. Các lệnh ghi, gộp và duyệt ngoài cửa sổ đo có chi phí riêng.

Độ trễ đo từ lúc Hono nhận yêu cầu đến khi lấy xong JSON, gồm liên lạc với tiến trình điều phối nhưng chưa tính truyền tới trình duyệt và tải ảnh. Ở kho 640 bài, cả hai p95 đều cao hơn sau thay đổi. Một cặp lượt đo trên máy dùng chung chưa đủ phân biệt chi phí liên lạc với tải máy. Chọn gom khi chạy nhiều tiến trình vì giảm truy vấn lặp và duy trì đúng phiên. Không dùng phép đo này để hứa thời gian phản hồi ngoài thực tế. Báo cáo có CPU cộng dồn và RSS lấy mẫu ở cuối đợt cho từng nhóm tiến trình. Không phải bộ nhớ đỉnh của toàn hệ thống.

## Mất mã phản hồi trước hạn

Từ src, dùng Node có thu gom rác chủ động để đo riêng bộ nhớ phiên, không cần chạy dịch vụ.

```powershell
node --expose-gc --experimental-strip-types scripts/disc/measure-delivery.mjs 4096
node --expose-gc --experimental-strip-types scripts/disc/measure-delivery.mjs 16384
```

Giả định 10.000 người mỗi ngày, 5 trang mỗi người, tải đều cả ngày, mỗi trang đủ 20 thẻ. Trong 15 phút có khoảng 521 trang, 10.420 mã. [Mốc 4.096 mã](parallel/delivery-before.json) loại sớm 633/1.042 mã ở đầu và cuối các trang. [Mốc 16.384 mã](parallel/delivery-after.json) không mất mã nào trong cùng phép thử. Cả hai đều giữ 173/173 con trỏ còn hạn. Bộ nhớ heap tăng từ 11.553.784 lên 19.043.880 byte tính từ đầu từng lượt. Chênh lệch 7.490.096 byte, gồm cả chi phí tạo dữ liệu thử. Sau khi dọn, độ chênh với đầu lượt còn dưới 0,75 MB ở cả hai lần. Không lưu lịch sử người thật để đo.

Đặt mặc định 16.384 mã, tối đa 819 trang đầy đủ cùng lúc trước khi phải loại mã cũ nhất. Có thể đặt TRIPMATE_DISC_DISPLAYS bằng số nguyên từ 20 đến 131.072 trong môi trường giả lập. Giá trị ngoài khoảng dùng mặc định. Mã phản hồi vẫn có thể mất trước hạn nếu tải dồn, nếu tiến trình điều phối khởi động lại hoặc khi vượt giới hạn. Thử thêm bằng [kiểm thử dung lượng](../../src/services/api/test/disc-delivery.test.ts). Chưa mô phỏng đầy đủ 10.000 hồ sơ đồng thời hay tải tăng gấp mười trong cả ngày.

## Phạm vi xác nhận

[Kiểm tra bộ đệm](../../src/services/api/test/disc-pool.test.ts) dùng dữ liệu sinh để xác minh gom khi lạnh, hết giờ ghim, đổi chính sách, tắt cache, lỗi cũ về muộn và nhánh dự phòng. [Kiểm tra phân trang](../../src/services/api/test/disc-search.test.ts) xác nhận ẩn mã bài cuối, đổi phạm vi và hết hạn. Bộ đo hai tiến trình dùng cùng công việc phân tích ba ảnh với bộ mã hóa CPU thật. Một bên nhận việc, một bên bỏ qua, tổng một lần gọi mô hình. Không chạy dịch vụ AI trả phí. Các lượt phản hồi được kiểm sau khi gộp, gồm thử gửi lại, rút quyền, lưu lại và bỏ lưu. Phép đo không đánh giá chất lượng gợi ý với người dùng thật.

### Chạy lại sau khi tăng sức chứa

[Lượt cuối](parallel-final/report.json) qua cả 256 trang. Mã của một bài chưa gửi phản hồi, cấp trên tiến trình thứ nhất trước khi tạo tải, vẫn được chấp nhận đúng một lần ở tiến trình thứ hai sau khi tải xong. Khi kho có 640 bài, p95 lần này là 129,68 ms lúc lạnh và 106,05 ms lúc nóng. Số truy vấn, kết quả và khóa trực tiếp mỗi trang giống lượt sau khi gom ở bảng trên. Không dùng thay đổi thời gian giữa các lượt để kết luận tăng bộ nhớ giúp tăng tốc.

## Nếu số trang tăng gấp mười

Từ src, chạy [mô phỏng](../../src/scripts/disc/measure-delivery.mjs) cho cửa sổ 15 phút với tải đều tương ứng 500.000 trang/ngày.

```powershell
node --expose-gc --experimental-strip-types scripts/disc/measure-delivery.mjs 16384 10
node --expose-gc --experimental-strip-types scripts/disc/measure-delivery.mjs 131072 10
```

Dùng 5.209 trang, 48 mã ứng viên mỗi trang, 20 thẻ trả về, phiên riêng cho từng trang. Kiểm đầu và cuối trang đã đủ một giây, cùng toàn bộ con trỏ chưa hết năm phút. Giả lập thời gian ở tiến trình giữ phiên. Mỗi hàng là một lượt chạy với cùng phân bố. Các mã sinh ngẫu nhiên. Cột bộ nhớ gồm dữ liệu đo và đối tượng liên quan trong heap Node, chưa tính toàn bộ RSS, Firestore, trình duyệt hoặc tiến trình suy luận.

| Cấu hình | Mã bị loại sớm / 10.408 | Con trỏ mất / 1.736 | Tăng heap, byte | Tạo dữ liệu và ghi bộ nhớ, ms |
|---|---:|---:|---:|---:|
| [Mặc định 16.384](parallel/burst.json) | 8.779 | 1.480 | 31.981.992 | 1.197,45 |
| [131.072 trước tối ưu](parallel/burst-large.json) | 0 | 0 | 187.446.568 | 811,80 |
| [131.072 sau tối ưu](parallel/burst-packed.json) | 0 | 0 | 58.975.488 | 895,44 |

Khi cấu hình vượt 16.384 mã, lưu danh sách con trỏ nguồn và dữ liệu mã hiển thị dưới dạng chuỗi JSON trong RAM. Chỉ giải mã mục cần dùng. Trần thứ tự phiên bằng giá trị lớn hơn giữa 256 và số mã chia 64 làm tròn lên, tối đa 2.048. Giảm khoảng 68,5% phần heap tăng thêm ở cấu hình lớn, đổi lại có thêm thời gian chuyển đổi dữ liệu. Không kích hoạt tự động. Chỉ thử cấu hình cao khi tải tăng và máy còn đủ RAM. Trở về mặc định bằng cách bỏ biến TRIPMATE_DISC_DISPLAYS rồi mở lại phiên. Các lần khởi động lại đều làm mất mã cũ. Giới hạn trên không bảo đảm giữ mã trong mọi kiểu dồn tải.

[Thử cấu hình lớn qua API](parallel-large/report.json) bằng cách thêm `$env:TRIPMATE_DISC_DISPLAYS='131072'` vào khối chạy parallel trước khi gọi preview-m5.ps1. Đã xác nhận trường displayCapacity ở tiến trình điều phối. Đạt cả 256 trang, kiểm lại mã cũ, phân trang, thu hồi và lưu. Vẫn có 0 lượt ghi và 0 lượt suy luận khi đọc trang. Đây là cùng phép thử 8 yêu cầu đồng thời ở cả hai mức kho. Số 5.209 trang phía trên chỉ thuộc mô phỏng RAM. Chưa kiểm tải 5.209 trang qua API, nhiều máy chủ hoặc bộ đệm bị mất giữa hai máy.
