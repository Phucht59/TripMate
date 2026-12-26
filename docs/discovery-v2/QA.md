# Kiểm thử bản DISC-2 trên máy

Ngày 26/12/2026, nhánh `Tripmate_beta2`. Đường chuẩn là `d03148f5`. Dựng web tách khỏi phiên đang dùng, với tài khoản mô phỏng, Firebase Auth và Firestore của dự án demo trên máy, ảnh đã có trong dự án. Tất cả mã tài khoản, địa điểm gắn bài, hoạt động, số tiền, thảo luận và biên nhận trong các tình huống nghiệp vụ là của dữ liệu thử. Không dùng tài khoản người dùng thật.

## Đọc bằng chứng

- Đường chuẩn giao diện [bản ghi](before/report.json), [sau thay đổi](after/report.json). Bản lịch sử trên trang chính thức trong tài liệu chủ dự án chỉ dùng để lập danh sách hồi quy. Không lấy một lượt cũ làm mẫu số của so sánh tốc độ. [Đo có lặp](COST.md).
- Các báo cáo ghi `baseCommit` là HEAD lúc tạo, có thể kèm thay đổi chưa commit. Ở lượt đầu, trường `seed` bằng `d2-nine-01` là nhãn chạy. Đây không phải seed của phiên trình duyệt. Mã sau đổi thành `runLabel` và ghi `localChanges`. Phiên giao diện lấy mã ngẫu nhiên như khi sử dụng. Phép kiểm lặp theo mã cố định nằm ở [kho nhiều tác giả](supply/report.json) và [đối chứng gỡ tín hiệu](ablation.json).
- [Bảng đối chiếu](TRACE.md) trỏ tới chứng cứ đúng phạm vi cho từng ca. Bản ghi trích từ các lần qua, loại ảnh chẩn đoán khi thất bại. Những ca phải chạy lại được giải thích bên dưới. Thư mục `checks` chỉ giữ số đo và kết quả. Một số phép kiểm không có ảnh vì chỉ thao tác qua API.
- 105 vị trí trong [kiểm lấy mẫu khung](../../src/scripts/disc/frames.test.mjs) là chỉ số mô phỏng, có trường hợp lặp. Hợp đồng album vẫn giới hạn 5 ảnh. 31 ca nội dung không có phiếu độc lập. Số trang, lượt đọc và lượt kiểm không phải số người.

## Lệnh từ thư mục src

Dùng PowerShell 7, Node 24, Edge và JDK 21. Kiểm tra không còn phiên dùng chung cổng của bản thử trước khi chạy. Trình kiểm gọi bản dựng và trình duyệt trên máy, chỉ dùng lại bản dựng giữa các ca có cùng cấu hình. Mỗi ca khởi tạo lại dữ liệu giả lập.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run openapi --workspace services/api -- --check
npm.cmd run build
node --experimental-strip-types --test scripts/disc/*.test.mjs
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
Push-Location firebase
node node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only firestore --config firebase.json "npm.cmd run test:rules"
Pop-Location
```

[Trình kiểm giao diện](../../src/scripts/verify-disc-v2.ps1) gọi được từng nhóm. Để dùng thiết bị Android giả lập, bật AVD chuyên kiểm thử `TripMate_Pixel_API35` tại cổng 5584, đợi khởi động xong và thêm `-Pixel` vào một nhóm. Lệnh tự nối và gỡ cổng 4173. Không dùng với điện thoại cá nhân.

```powershell
& ./scripts/verify-disc-v2.ps1
& ./scripts/verify-disc-v2.ps1 -Stages d2-m12,album,mixed,measure-b,vision,composition,consent,privacy,restore,limits,market,thread,trial,admin,policy
& ./scripts/verify-disc-v2.ps1 -Legacy -Stages feedback,tung,coverage,related,intent,restore,marketing,orphans,retention,policy,admin,exchange
```

Từ gốc dự án, thêm `-Smoke` vào cuối lệnh xem thử trong [README](README.md) để chạy kiểm tra rồi tự đóng. Số đo nhiều lượt cần sử dụng riêng các ca `d2-bench` và `scale`. Kiểm bản câu chuyện dùng biến `VITE_TRIPMATE_DISC_OPENING=story` và ca `d2-story` khi dựng mới. Không đổi biến giao diện rồi dùng lại bản dựng cùng thư mục.

## Lỗi đã phát hiện trong khi kiểm

- Bài đo tải thiên lệch trước đây chờ hai bài một tác giả trên cùng trang. Khi thêm gợi ý, hai bài có thể rơi vào hai trang khác nhau. Đọc đúng trang đã cấp quyền, kiểm không trùng, kiểm thu hồi rồi thử lại con trỏ.
- Luồng M12 giả lập ngày giờ ở trình duyệt. Máy chủ thử cũng cần dùng đồng hồ tương ứng để kiểm chức năng trễ giờ. Sau khi thêm hoạt động thành công, giao diện chuyển tới chuyến. Muốn thêm quán thứ hai phải trở về Ý tưởng.
- Một số trường danh sách rỗng được bỏ khỏi phản hồi. Kiểm tài khoản thứ hai chấp nhận trường vắng như mảng rỗng, vẫn bắt buộc người thao tác có đúng mã đã ẩn.
- Trước đây lượt thử tính tín hiệu có thể chạy trên tài khoản chưa bật ưu tiên. DISC-2 kiểm riêng tài khoản tắt, tài khoản bật và thao tác hoàn tác. Với kho lớn, kiểm quyền phân phối phải duyệt đến hết con trỏ, vì một bài có thể nằm sau trang đầu.
- Trình kiểm cần bắt đầu với danh sách quản trị trống để thử đúng việc cấp quyền cho tài khoản mẫu. Bản xem thử tương tác có người duyệt đã cấu hình. Khi danh mục dài, màn so sánh từng lấy hết ví dụ loại ra từ danh mục. Đã dành chỗ trong tối đa 8 mẫu cho bài mới, bài xếp cao và mẫu trùng.
- Lần đầu kiểm Rules dùng nhầm cổng của bộ tích hợp. Đã chạy lại đúng cấu hình mặc định của bộ Rules. Không gộp lần sai cổng vào số kết quả.

## Đối chứng ngoài trình duyệt

Từ `src`, chọn một thư mục đánh giá mới trong `.local` để bảo toàn bộ trước. Không đưa thư mục chứa ảnh, khóa chấm, phản hồi thử hoặc môi trường mô hình vào Git.

```powershell
node --experimental-strip-types scripts/disc/compare.mjs
$env:TRIPMATE_DISC_SELECTIVE='on'
node --experimental-strip-types scripts/disc/review-demo.mjs disc2-review-02
Remove-Item Env:TRIPMATE_DISC_SELECTIVE
node scripts/disc/costs.mjs
node scripts/disc/report-v2.mjs
node scripts/disc/tiles-v2.mjs
```

Kết quả đối chiếu [mười ca](ablation.json), [31 mục](blind.json), [ảnh gốc và ô lưới](checks/tiles.json). Kiểm toán hành vi chỉ dùng gói giả lập và phiên được cấp quyền. Phiếu người dùng chưa được thu. Chưa đo trên mạng di động có giới hạn, trình đọc màn hình của người dùng, máy vật lý hoặc hạ tầng tính tiền.

### Các lần chạy lại và phạm vi thay đổi

- Trường chọn miền trước đây dùng bộ chọn chung nên vướng mười trường chủ đề. Giới hạn vào trường Điểm đến. Khi kiểm lịch, có hai chỗ hiển thị tên quán, một chỗ bị ẩn trên điện thoại. Lấy phần tên đang hiển thị và vẫn kiểm tên, giờ, số lượng, lựa chọn trong dữ liệu chuyến.
- [Dọn dữ liệu](checks/retention.json) từng trả tín hiệu tiếp tục khi chỉ còn các mục ngoài phạm vi. Lỗi lấy tổng của cả lượt thay vì trạng thái lô cuối đã được sửa. Chạy lại không ghi thêm.
- Sau lượt kiểm Pixel, máy giả lập chuyên dụng được tắt. Lệnh thu dọn dùng chung trước đó in cảnh báo không còn thiết bị ở các ca web. Đã tách biến quản lý cổng của nhóm kiểm Android, chỉ thu dọn khi thiết bị và cổng còn đó. [Bằng chứng Pixel](mobile/report.json) do Chrome trên Android cung cấp, khác với các lần thu hẹp cửa sổ Edge.
- Dữ liệu tắt ưu tiên, hiển thị thử và dọn tài khoản được kiểm qua nhiều trang để loại khả năng bài bị ẩn ở trang đầu nhưng còn ở trang sau. [Phân phối](checks/consent.json), [giới hạn thử](checks/trial.json), [xóa dữ liệu dẫn xuất](checks/privacy.json). Tác vụ mô hình không hoạt động được kiểm bằng lỗi có chủ đích trong [luồng nhận dạng](../../src/scripts/disc/check.mjs) và [kiểm ảnh](../../src/services/api/test/disc-photos.test.ts).

## Tổng kết lần chạy cuối

| Nhóm | Qua | Hỏng | Bỏ qua |
|---|---:|---:|---:|
| Web, 43 tệp | 178 | 0 | 0 |
| API, Node | 8 | 0 | 0 |
| API, 42 tệp Vitest | 223 | 0 | 0 |
| Quy tắc Firestore | 10 | 0 | 0 |
| Bộ DISC ngoại tuyến | 38 | 0 | 0 |
| **Tổng** | **457** | **0** | **0** |

Typecheck, lint, kiểm định OpenAPI và dựng web/API thành công. Sau sửa tín hiệu kết thúc dọn dữ liệu, đã chạy lại phần kiểm kiểu và dựng API, lint, bộ ngoại tuyến và bộ ứng dụng/API đầy đủ. Số 457 không cộng lại phần chạy chọn lọc, E2E, mỗi ảnh hoặc mỗi lần đọc tạo tải. [Biên bản](verification.json) có mốc hoàn tất cục bộ theo từng lệnh kiểm trình duyệt, dịch vụ và bản xem thử. Chỉ xuất tên ca, thời điểm và trạng thái. Với ca chạy lại, dùng kết quả sau khi sửa. Mục `restore` trong danh sách là lần chạy bằng cấu hình cũ, kết quả mới lưu riêng ở [restore-v2](checks/restore-v2.json).

- [Hai tiến trình](checks/parallel.json) dùng tài khoản trung tính cho đợt tải để đo đúng truy vấn bù tác giả. Tài khoản đã bật ưu tiên được giữ để kiểm phản hồi trước và sau tải. Việc dùng cùng tài khoản cho cả hai ban đầu tạo truy vấn bù chủ đề khác với mục tiêu đo.
- [So sánh quản trị](checks/policy.json) kiểm thứ tự, quyền và tình huống kết quả đến muộn. [Cấu hình cũ](checks/policy-legacy.json) cũng được kiểm trên web dựng riêng.
- [Cấu hình chọn lọc](checks/preview-selected.json) có ba cửa sổ, nhận dạng cục bộ khi nhập, giữ ảnh thứ ba của album và không lặp ảnh danh mục. [Tiết kiệm với hai tiến trình](checks/preview-parallel.json) đọc nối hai trang qua hai tiến trình, sáu mã khác nhau và không gọi nhận dạng.
- Có thể kiểm lại tính nhất quán từ `src` bằng `node --experimental-strip-types scripts/disc/audit-v2.mjs`. Lệnh kiểm tệp liên kết, giải mã từng ảnh chụp, đối chiếu gói biên tập với danh sách, so các báo cáo tải, xếp hạng, Android và hành trình lưu. Lệnh này không tạo dữ liệu hoặc chạy lại trình duyệt.

### Các bản xem thử

Đã kiểm `-Examples`, `-Examples -Economy`, `-Nine`, `-Nine -GridOnly`, `-Legacy -Examples`, `-Examples -Selective`, `-Examples -Economy -Parallel`, `-Supply -Economy` và `-Nine -Draft -StandardRank` với `-Smoke`. Bản [nhiều tác giả](checks/preview-supply.json) có 54 bài tạo tải cùng cẩm nang và nhóm ví dụ ban đầu của bản xem thử. Mẫu ban đầu thiếu trạng thái xử lý cho màn quản trị. Sau khi thêm trạng thái sẵn sàng cho các hàng đã phân loại, cả ba cửa sổ mở được, thay đổi từ tác giả đã vào kho và không chạy mô hình ở cấu hình tiết kiệm. [Bản dùng tệp nháp với xếp cũ](checks/preview-draft.json) có 20 thẻ đầu, 0 bài cộng đồng.

Bản [giao diện cũ với ví dụ và chế độ tiết kiệm](checks/preview-classic.json) chạy với `-ClassicUI -Examples -Economy` cũng mở đủ ba cửa sổ, cập nhật nội dung và không chạy nhận dạng. Tổng cộng 56 lượt có trạng thái thành công trong bảng ghi, gồm cả lượt đo trước, kiểm tương thích và cấu hình xem thử. Một số lượt dùng chung kịch bản và dữ liệu. Số phiếu độc lập vẫn là 0.

### Ghi hình và khôi phục bản đồ

Từ `src`, chạy `& ./scripts/verify-disc-v2.ps1 -Stages d2-film` với bộ ghi video FFmpeg của Playwright đã cài trên máy. [Kịch bản](../../src/scripts/disc/film-v2.mjs) ghi lại hai phiên, kiểm thời lượng chuyển động của menu và bảng lưu, lịch trước và sau xác nhận, ghi chú cá nhân và thử lại khi lớp bản đồ không tải được. [Kết quả đo](film/report.json) và [video kèm nhận xét](UX.md). Đã giải mã và xem lại 12 khung hình phân bố theo thời gian cho mỗi video.

Sau lần chỉnh thời lượng, đã chạy lại hai phiên này, 178 kiểm thử web và dựng web cùng API thành công. Số 457 chỉ tính một lượt cho mỗi kiểm thử. Bảng đo hiệu năng lưới ở [COST](COST.md) được lập trước thay đổi cuối về thời lượng hộp thoại.
