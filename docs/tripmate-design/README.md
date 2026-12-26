# TripMate · Từ gợi ý đến lịch nhóm

[So sánh 10 màn hình](index.html) · [Điện thoại](journey-390.webm) · [Máy tính](journey-1440.webm) · [Phân tích ban đầu](ANALYSIS.md) · [Đo thuật toán](RANKING.md) · [Bằng chứng kiểm tra](checks.json)

Đợt này tập trung vào bản web trên nhánh `Tripmate_beta2`, bắt đầu ở `9cae8add`. Phân tích tác vụ và ghi lại bản gốc trước khi sửa. Mỗi lần so sánh dùng cùng loại dữ liệu mẫu, cùng chuyến Hạ Long có lịch 08:00 và 11:30. Ảnh điện thoại 390 và máy tính 1440 dùng giao diện sáng. Điện thoại 320 và máy tính bảng 768 dùng giao diện tối. Chọn màn hình, kích thước và “Cả hai” để so sánh. Các ảnh đều mở được ngoại tuyến.

## Điều người dùng sẽ thấy

- [Khám phá](index.html#discover) đưa tìm kiếm, bộ lọc, bản đồ và làm mới về gần nhau. Biểu tượng dấu trang có dấu cộng mở thẳng bảng giữ ý tưởng. Biểu tượng lưu nơi vẫn thao tác với địa điểm. Trang chi tiết ghi lại tên nơi đang đọc, nguồn và hai đích lưu.
- [Đã lưu](index.html#saved) tách ý tưởng riêng khỏi bộ sưu tập. Có thể tìm không dấu trong tên, địa điểm và ghi chú của các ý tưởng đã tải, sửa hoặc xóa phần chữ. Khi còn trang sau, màn hình báo phạm vi tìm và cho tải tiếp. Cột riêng trên màn hình rộng chỉ mở khi cần.
- [Thêm vào chuyến](index.html#schedule) hiện vai trò, ngày và nơi đến, đồng thời chỉ rõ khi thay đổi lịch chung. Trưởng chuyến và biên tập viên có thể chọn giờ. Bạn đồng hành gửi đề xuất, người chỉ xem không sửa lịch. Ghi chú riêng không đi cùng lịch chung.
- [Lịch trình](index.html#plan) gom công cụ nhóm thành một hàng có nhãn gọn trên điện thoại. Giữ chọn ngày, ghim bản đồ, báo trễ, tối ưu tuyến, khóa giờ và cảnh báo thiếu dữ liệu. [Chuyến đi](index.html#trips) ưu tiên chuyến đang diễn ra. [Hôm nay](index.html#today) giải thích khác biệt giữa lưu kỷ niệm và báo đã đến.
- [Chi phí](index.html#cost) đưa nút ghi khoản đầu tiên lên gần tổng và giữ riêng hai phạm vi. Chỉ hiện gợi ý ngân sách khi có căn cứ. [Cộng đồng](index.html#community) chỉnh phân cấp tác giả, nội dung và lời mời viết. Nghiệp vụ quyết toán và đăng bài giữ nguyên.

Bố cục riêng của TripMate tham khảo cách phân cấp thông tin của Apple và điều khiển theo ngữ cảnh của Material. Tái dùng Inter Variable theo SIL OFL 1.1 và Lucide theo ISC đã có trong dự án. Không thêm dịch vụ trả phí, bộ giao diện hay phông từ xa.

## Số đo giao diện

| Khổ màn hình | Khoảng từ đỉnh tới thẻ đầu, px | Số thẻ xem trọn, trước → sau | Nút Gợi ý trong Lịch trình, px |
|---|---:|---:|---:|
| 320 × 700 | 242 → 176 | 1 → 1 | 68 × 66 |
| 390 × 844 | 242 → 176 | 3 → 4 | 86 × 58 |
| 768 × 1024 | 242 → 182 | 6 → 6 | 165 × 44 |
| 1440 × 900 | 266 → 206 | 7 → 8 | 165 × 44 |

Số thẻ xem trọn thay đổi theo ảnh và thứ tự từng phiên. Các nút lưu, giải thích thẻ và bốn nút công cụ lịch được đo đều đạt ít nhất 44 × 44 CSS px. Đã sửa lỗi tràn 6–32 px khi tăng cỡ chữ và lỗi nút Gợi ý bị co còn 35 px. Bài đo kiểm cả chiều rộng trang và hàng bộ lọc.

## Quy tắc giữ dữ liệu đúng

**Giờ gợi ý** lấy từ lịch đã tải đúng quyền và phiên bản, không yêu cầu thêm bản lịch. [Bộ chọn](../../src/apps/web/src/features/availableTimes.ts) thử 08:00, 13:30 và 18:00, rồi dùng cùng cách tính với cảnh báo trùng lịch. Kiểm cả khoảng trống phía sau và hoạt động qua đêm. Giữ 15 phút giữa hai điểm, trừ cùng mã nơi, mặc định ở lại 60 phút. Bỏ giờ đã qua theo múi giờ chuyến, giờ trùng hoặc không tồn tại và giờ đề xuất sau 21:00. Đây là đệm dự kiến. Chưa xác minh giờ mở cửa hay thời gian đi đường thực tế. Người dùng có thể nhập giờ khác hoặc chưa chốt giờ. Bấm gợi ý chỉ điền ô giờ.

**Ghi chú riêng** dùng [API chỉnh sửa](../../src/services/api/src/community.ts) với mã thao tác và phiên bản. Máy chủ tra theo tài khoản đang đăng nhập, chỉ cập nhật phần ghi chú và phiên bản. Khi hai yêu cầu cùng sửa một phiên bản, một yêu cầu thành công và yêu cầu còn lại nhận cảnh báo. Bản nháp giữ nguyên để sao chép trước khi tải lại. [Xem cảnh báo](after/note-conflict.png). Gửi lại đúng thao tác hiện tại được chấp nhận, gửi lại sau khi xóa không tạo lại dữ liệu. Giới hạn 500 ký tự. Sửa ghi chú không gửi phản hồi cho hệ thống gợi ý. Giao dịch kiểm tra bản ghi và biên nhận, rồi lưu thay đổi cùng biên nhận mới.

**Giới hạn đánh giá** gồm kiểm tự động, đọc ảnh và video trên dữ liệu mô phỏng. Chưa có phỏng vấn khách, thiết bị vật lý, kiểm tra trình đọc màn hình bằng tai hoặc chi phí vận hành thực. Khi có điều kiện, nên kiểm đầu tiên xem người dùng có phân biệt được hai kiểu lưu và hiểu đúng việc thêm vào lịch nhóm.

## Cách xem và kiểm tra lại

Mở [trang so sánh](index.html) bằng trình duyệt. Để thao tác trong bản web, dùng PowerShell 7 từ gốc dự án với Node 24, JDK 21, Edge và các gói của dự án đã cài.

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples -Selective
```

Bản này tạo dữ liệu giả lập và dùng tài khoản mẫu. Có thể thay hai tham số cuối bằng `-Nine` để xem kho địa điểm trong một cửa sổ. Đóng các cửa sổ thử để kết thúc. Mỗi lần chạy một phiên vì dùng chung cổng cục bộ. Xem thêm [các chế độ khởi chạy](../discovery-v2/README.md).

Các lệnh đối chiếu dưới đây chạy từ `src` sau khi đã đóng bản xem. Tác vụ thiết kế dùng [cùng kịch bản](../../src/scripts/disc/design-review.mjs) cho cả hai lần chụp. Lượt trước dùng giao diện gốc cùng mã chụp đã thêm, lượt sau dùng giao diện đã sửa và các bước kiểm bổ sung. Đừng dùng tác vụ chụp trước trên bản mới để thay cho ảnh gốc.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run openapi --workspace services/api -- --check
node --experimental-strip-types --test scripts/disc/*.test.mjs
node --experimental-strip-types scripts/disc/rank-profile.mjs
& ./scripts/verify-disc-v2.ps1 -Stages d2-design-after,d2-viewport,d2-route,d2-album,d2-m12,d2-film,d2-supply,d2-search
```

Máy có cấu hình thử Android riêng dùng `& ./scripts/verify-disc-v2.ps1 -Stages @() -Pixel` khi Pixel API 35 đã khởi động trên cổng 5584. [Các lệnh kiểm ứng dụng và quy tắc dữ liệu](../discovery-v2/QA.md) dùng hai cấu hình Firebase giả lập riêng.

## Kết quả kiểm ngày 26/12/2026

Mã sản phẩm và kịch bản tại `b792fe44`. Dùng dữ liệu giả lập riêng cho từng luồng. Không thử trên tài khoản người dùng. Chưa đưa lên máy chủ hoặc đẩy nhánh từ xa.

| Phạm vi | Đạt | Hỏng | Bỏ qua |
|---|---:|---:|---:|
| Web, 44 tệp | 183 | 0 | 0 |
| API, 42 tệp | 225 | 0 | 0 |
| Máy chủ, bộ kiểm Node | 8 | 0 | 0 |
| Quy tắc Firestore | 10 | 0 | 0 |
| Khám phá, bộ kiểm ngoại tuyến | 38 | 0 | 0 |
| Tổng | 464 | 0 | 0 |

Cũng đã qua kiểm kiểu, kiểm mã, hợp đồng OpenAPI, dựng web và API, đồng bộ gói và khởi động thử với `-Examples -Selective -Smoke`. Các hành trình trình duyệt, số ảnh và lần chạy lại không cộng vào 464. Trình giả lập yêu cầu Java 21. Máy có Java 17 mặc định, nên trước hai lệnh Firebase độc lập cần chọn JDK đã đặt trong thư mục dự án cho cửa sổ PowerShell hiện tại.

```powershell
$env:JAVA_HOME = (Get-ChildItem .local/toolchains/jdk21 -Directory -Filter 'jdk-21*' | Select-Object -First 1).FullName
$env:Path = (Join-Path $env:JAVA_HOME 'bin') + [IO.Path]::PathSeparator + $env:Path
```

- Cả 14 tổ hợp sáng và tối với chiều rộng 320–1528 px có độ tràn trang và hàng bộ lọc bằng 0. Đã kiểm chữ 125% ở 320, 360, 390, 768 px, di chuyển bằng phím, mở và đóng, ảnh chậm, ảnh lỗi và tải lại bản đồ. Chọn được 09:15 cho ngày có lịch 08:00 và 11:30. Nhập 08:30 báo trùng 30 phút. Không ghi thêm hoạt động khi chỉ thử giờ.
- [Kiểm ghi chú](../../src/scripts/disc/design-review.mjs) xác nhận 200 và 409 khi có hai yêu cầu sửa đồng thời, 409 khi xóa bằng phiên bản cũ, 404 với tài khoản khác hoặc sau khi xóa, 422 khi ép đổi nguồn hay vượt 500 ký tự. Gõ “do kho” tìm được “đồ khô”. Bấm Escape sau khi mở lưu nhanh trả tiêu điểm về đúng nút.
- Android 15 giả lập trên Pixel API 35, Chrome 124, màn 1080 × 2400, rộng 412 CSS px. Lượt đầu thiếu biểu mẫu đăng nhập. Đã đặt lại phiên cục bộ của riêng địa chỉ thử trong máy ảo và chạy lại. Tìm kayak, mở đúng ảnh 2/4 rồi đóng, tiêu điểm về đúng nút, tiêu đề lệch 0 px. Sáu tình huống album trên máy tính cũng lệch 0 px.
- [Kịch bản nhóm](../../src/scripts/m12-journey.mjs) qua lưu riêng bữa sáng, bình chọn, ngân sách, báo trễ giữ nguyên vé đã khóa, mất phản hồi khi ghi nhận lần ghé, gửi lại sau khi có mạng, đối soát hai bên sau khi rời nhóm, thu hồi quyền và sao chép cẩm nang qua WebKit 27.2. Bản sao hai điểm không mang theo sổ tiền. Đã kiểm thao tác gửi lại, hoàn tác và chặn tài khoản chỉ xem sửa lịch trong [kịch bản thêm vào chuyến](../../src/scripts/disc/route-v2.mjs).
- Video 390 × 844 dài 25,4 giây và 1440 × 900 dài 20,96 giây. Kiểm tra 40 cặp ảnh, 12 kết hợp kích thước và chế độ so sánh, và các liên kết nội bộ của trang bàn giao. Chứng cứ đã lọc nằm trong [checks.json](checks.json).
