# TripMate · QA96

[Đọc kết quả và phạm vi nghiệm thu](nghiem-thu.md) · [Mở sổ 96 mã trên máy](../../output/QA96/index.html)

## Mốc đối chứng

Bắt đầu ngày 31/12/2026 theo giờ Việt Nam tại `C:/project/TripMate`, nhánh `Tripmate_beta2`, HEAD `8935300184f4873cc438fa369865073b31bba193`. Hai đường dẫn chưa được theo dõi từ trước là `src/firebase/circle100.json` và `src/scripts/circle100/`. Không đưa hai đường dẫn này vào bộ thử. Chỉ thay đổi ở máy cục bộ. Không gửi dữ liệu thử ra dịch vụ thật.

[cases.json](cases.json) giữ riêng ghi nhận lịch sử, điều kiện bổ sung, 12 bảng, 9 nhóm ưu tiên và 7 hành trình. Đã đối chiếu tự động 96 mã, mức, nhóm, tiêu đề, thao tác, quan sát, đề xuất cùng 36 lựa chọn và 12 phép thử của hai tài liệu ngày 31/12. Không có khác biệt nội dung trong các trường đối chiếu. Hai mã SHA-256 trong tệp lần lượt thuộc Markdown và HTML. [results.json](results.json) chỉ lưu kết quả mới theo mã. Chưa có kết quả trực tiếp thì trạng thái là NOT RUN. Không dùng số kiểm thử của dự án thay cho số ghi nhận đã xử lý.

## Chạy trên máy

Dùng PowerShell 7, Node 24.19.0, npm 11.17.0, JDK 21.0.13 và Edge. Chạy lệnh từ thư mục `src`. Khi chưa có thư viện dùng `npm ci`, `npm --prefix firebase ci`. Không chạy hai bộ giả lập đồng thời trên cùng cổng.

```powershell
node scripts/qa96/ledger.mjs
pwsh -NoProfile -File scripts/tm94/regression.ps1
```

Lệnh đầu xuất sổ TSV và bảng kiểm đếm ở `output/QA96`. Dùng thêm `--import` để kiểm lại hai tệp đầu vào nguyên bản trong Downloads, hoặc thư mục do `QA96_INPUT` chỉ tới. Lệnh thứ hai tự mở và đóng Auth, Firestore của `demo-tripmate-foundation`. Trước khi sửa chức năng, cả 476 kiểm thử web, 8 kiểm thử dịch vụ Node và 576 kiểm thử API đều qua. Hợp đồng đã đồng bộ. Kết quả đầu ra gốc chỉ giữ ở máy.

Bản thử dùng web 2.0.0-beta.2 và API 1.0.0 của cùng cây mã. Giao diện build bằng Vite ở chế độ device-review, cổng 4173. API Hono chạy trên 8787. Auth và Firestore được chuyển tiếp đến 19829 và 19830 trên loopback. Kho ảnh dùng máy chủ HTTPS tạm của dự án. Mã worker được chuẩn bị qua stage-vercel-workers của cùng phiên bản. Mỗi lần chạy ghi thông tin trình duyệt, cờ và seed vào environment.json. Bản ghi mẫu cũ được tạo trước khi bật điều kiện phiên bản của thành viên, giống lệnh xem thử có sẵn. API dùng trong các phép đo bật kiểm tra phiên bản thành viên. Đồng hồ đo phản hồi dùng thời gian thực, ngày giả lập ghi riêng theo từng phép thử.

## Mở hai phiên để tự thao tác

Chạy một lệnh trong PowerShell 7 tại thư mục `src`. Lệnh tạo cơ sở dữ liệu trống, nạp bộ dữ liệu mẫu và mở hai cửa sổ Edge bằng hồ sơ trình duyệt dùng một lần. Không đăng nhập tài khoản thật.

```powershell
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case preview -Run XemThu
```

- Trưởng chuyến ở cửa sổ rộng, bạn đồng hành ở khung 390 × 844. Trang mở là **Cuối tuần bên hồ**. Đồng hồ trong trình duyệt bắt đầu từ 08:00 ngày 31/12/2026, giờ Việt Nam. Cả hai dùng địa chỉ nội bộ `https://127.0.0.1:4173`. Chứng chỉ thử chỉ có hiệu lực trong các phiên này.
- Mở hoạt động Cà phê Tùng lúc 09:15, mở Địa điểm, đổi sang Thủy Tạ. Kiểm nhãn và cảnh báo, hủy, mở lại rồi lưu. Tải lại cửa sổ hẹp để đối chiếu. Tại Chi phí chọn Chỉ mình tôi, Ghi nhanh. Điền “1,2 triệu khách sạn riêng mình”, thay bằng “-50k cà phê riêng mình” rồi xóa. Nút lưu phải bị khóa. Ghi riêng 55k, mở lại và kiểm cửa sổ bạn đồng hành không nhìn thấy khoản này.
- Đóng cả hai cửa sổ để dừng. Không giữ thay đổi thử qua lần khởi động sau. Cổng cần trống gồm 4173, 8787, 9150, 19829, 19830, 19832 và 19833. Không mở cổng ra mạng. Chỉ dùng dữ liệu trình diễn. Mạng ngoài bị chặn trong các hồ sơ thử. Tìm ghim bên ngoài có mẫu phản hồi cục bộ, bản đồ có thể chuyển về nền tổng quan.
- Bộ dữ liệu gốc ở `scripts/seed-beta2-demo.mjs`. Các tệp trong `scripts/qa96` bổ sung `fixture.mjs` cho lịch và vai trò, `posts.mjs` cho 24 bài, `survey.mjs` cho khách mới, `compare-long.mjs` cho 25 chuyến, `guides.mjs` cho trạng thái phân phối. Không dùng các tệp này để nạp dữ liệu vào dịch vụ thật.

## Kiểm tự động

```powershell
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case survey -Run KhachMoi
pwsh -NoProfile -File scripts/qa96/retest.ps1 -Run Review
node scripts/qa96/measurements.mjs Review-catalog Review-plans Review-travel Review-account Review-feed Review-guides
node scripts/qa96/ledger.mjs
node scripts/qa96/review.mjs
node scripts/qa96/check-review.mjs
```

Lệnh đầu chạy riêng luồng khách mới. Lệnh thứ hai chạy toàn bộ giao diện với sáu cơ sở dữ liệu tạm liên tiếp, bao gồm cả luồng khách mới. Thêm `-Part plans` nếu chỉ muốn xem lại nhóm chuyến và Đã lưu. Dùng tên lần chạy mới để giữ lại kết quả cũ. Lệnh measurements cập nhật bản thống kê trong tài liệu, bắt buộc đủ các bộ kiểm tra. Nếu phải kiểm lại một phần, liệt kê lần chạy mới nhất ở cuối để thay kết quả của đúng phần đó.

`node scripts/qa96/ledger.mjs --check` đối chiếu thêm bản lưu tại máy của các phiên đã đo. Cần thư mục `output/QA96` đi kèm nếu chạy lệnh này hoặc kiểm các đường dẫn ảnh. Chỉ dùng tệp cục bộ. Trang HTML không gọi máy chủ ngoài. Các ảnh và dữ liệu thử được liên kết trong sổ, không chia sẻ log chạy máy chủ, mật khẩu hoặc trình duyệt. Lệnh `node scripts/qa96/package.mjs` dựng bản vá cục bộ từ cây làm việc này tại HEAD gốc và thử phục hồi trong bản sao tạm.

## So chi phí trên máy

Chạy từng lệnh trong thư mục `src`, máy không có phiên xem thử đang mở. Lệnh control dựng mã đối chứng từ Git trong thư mục tạm, dùng thư viện đã cài trên máy. Hai bản dùng cùng công cụ kiểm tra và cùng bộ dữ liệu tổng hợp. Không lưu bản sao cơ sở dữ liệu sau khi lệnh kết thúc.

```powershell
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case control -Run Goc
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case benchmark -Run Moi
node scripts/qa96/cost-report.mjs Goc Moi
$env:QA96_COST_WINDOW='1'
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case control -Run DocGoc
$env:QA96_COST_WINDOW=$null
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case window-cost -Run DocMoi
node scripts/qa96/compare-window.mjs DocGoc DocMoi
```

Thử độc lập nguồn gốc đích đến bằng `pwsh -NoProfile -File scripts/qa96/run.ps1 -Case destinations -Run DoiChieu`. Thử sao lưu và phục hồi bản sao tài liệu ghi chú riêng bằng `pwsh -NoProfile -File scripts/qa96/run.ps1 -Case storyplan -Run PhucHoi`.

## Đọc kết quả

- [Trải nghiệm, rủi ro và cách đo giữ chân](product.md)
- [Chín nhóm P1, 12 bảng lựa chọn và cách quay lui](decisions.md)
- [Các phép thử, số liệu và nguồn đối chiếu](experiments.md)
- [Lượt dùng trước sửa và sau khi ghép](walkthrough.md)
- [Sự cố mới, dữ liệu cũ, phục hồi và những lượt phải làm lại](followup.md)
- [Bảy hành trình](journeys.json) và [38 nhóm kiểm tra](integration.json)
- [Đo đến khi có thể thao tác](performance.md) và [đối chiếu thêm cùng khoảng thời gian](windows.md)
- [Sổ tương tác cục bộ](../../output/QA96/index.html), [96 dòng TSV](../../output/QA96/Q01-Q96.tsv), [7 dòng TSV](../../output/QA96/E1-E7.tsv), [bản vá](../../output/QA96/TripMate-QA96.patch) và [kiểm chứng khôi phục](../../output/QA96/patch.json).
