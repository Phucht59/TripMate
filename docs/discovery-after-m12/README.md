# TripMate · Khám phá sau M12

[Bản chính thức ngày 26/12/2026 có nhận dạng ảnh, học theo lựa chọn và quản trị](SMART.md) · [Bản ngày 25/12/2026](PRODUCTION.md)

## Bản thử trên máy

Mở từ thư mục gốc trên máy phát triển đã cài công cụ M5 và Edge.

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

[Bàn giao ngày 25/12/2026](HANDOFF.md) · [Kết quả K01–K22](QA.md) · [So sánh cấu hình trên màn hình rộng](finish/wide.png)

Thêm `-Parallel` để [mở bản thử hai tiến trình trên máy](PARALLEL.md). Mặc định một tiến trình API.

Chỉ dùng dự án demo-tripmate-foundation và dịch vụ cục bộ. Thêm `-Economy` để chạy A hoặc `-Smoke` để tự kiểm rồi đóng. Khi môi trường mô hình không sẵn sàng, bỏ suy luận, không chuyển sang API thương mại. Ba cửa sổ đăng nhập thử tách biệt, đóng cả ba để dừng. Không dùng tài khoản thật.

[Ảnh bản thử B](examples-b/reader.png) · [Bộ duyệt](examples-b/operator.png) · [Chi tiết A](examples-a/report.json) · [Chi tiết B](examples-b/report.json). Trong A, ảnh món và cảnh ít chữ chưa đủ ngưỡng. Trong B, cả hai có cơ hội thử. Tệp ảnh danh mục trùng bìa album sẽ được ẩn ở thẻ địa điểm cùng lưới, vẫn mở và lưu được địa điểm.

**Trạng thái ngày 25/12/2026** [Khám phá trực tuyến](https://heytripmate.me/explore) đã phát hành tại mốc 26758400 theo yêu cầu riêng sau bàn giao. Xem [phạm vi, kết quả và cách khôi phục](PRODUCTION.md). Lệnh ở trên vẫn dành cho bản thử cục bộ, có mô hình ảnh CPU và công cụ duyệt riêng.

[Goal](GOAL.md) · [Nhật ký](PROGRESS.md) · [Dọn dữ liệu khi quay lui](RETENTION.md) · [Tìm theo nơi và chủ đề](COVERAGE.md) · [So sánh chi phí](COST.md) · [Thang điểm](SCORING.md) · [Chấm độc lập](LABELS.md) · [Kiểm tra trùng mẫu](ISOLATION.md) · [Giãn thẻ có ảnh cắt](CROPS.md) · [Thử 105 vị trí ảnh](LONG-ALBUM.md) · [Lưu qua lại và báo cáo dồn](EXCHANGE.md) · [Ảnh tương tự và khoảng cách](CONNECTIONS.md) · [Thử cặp lưu cùng](TOGETHER.md) · [Lịch nháp từ điểm đã lưu](SAVED-PLAN.md) · [Kiểm chứng](QA.md)

Muốn thử chấm mù, chạy `node --experimental-strip-types scripts/disc/review-demo.mjs disc-review-next` từ src. [Cách mở, chấm và so sánh kết quả](LABELS.md). Bộ 25 bài minh họa dùng ảnh có quyền, chưa có phiếu độc lập.

## Duyệt trong 5 phút

1. Với -Examples, tài khoản đọc chọn Biển đảo, tài khoản viết chọn Ẩm thực. Cả hai là tài khoản giả lập mới. Đổi sở thích ở Khám phá hoặc tắt cá nhân hóa để so sánh. Bỏ -Examples để mở bản ít dữ liệu, giữ mặc định tắt cá nhân hóa.
2. Trong Cộng đồng xem bài gắn Đà Lạt với 5 chân dung tổng hợp và 500 tim giả lập. Tìm Huế, Tà Xùa ở Khám phá. Mở album Bãi Sao có ảnh biển ở vị trí 3. Dùng [ảnh mẫu có ghi công](../../src/scripts/disc/fixtures/CREDITS.md) hoặc [danh mục](../../src/apps/web/public/assets/catalog/CREDITS.txt) để thử tự đăng công khai rồi xem bài trước khi máy phân tích xong. [Kiểm tra bìa và Back](mixed/report.json).
3. Bấm làm mới ở Khám phá. Xem lý do, chạm ảnh vào bài, đọc thảo luận, thử [trả lời trực tiếp](thread/linked.png) trên bài công khai, mở địa điểm, thử lưu nơi, giữ ý tưởng và thêm vào chuyến thử. Kiểm lại đúng đối tượng. Không tự tạo hay sửa lịch khi chưa xác nhận. Xem thêm [ca dấu lưu và chuyến](feedback.json) và [sao chép](consent/report.json).
4. Ẩn mục, hoàn tác, thu hẹp phạm vi bài bên cửa sổ tác giả rồi tải lại. Ở Hạ Long có mục [trải nghiệm liên quan](related/related.png) và [lưu ý đã xác minh](related/notice.png). Lưu ý không có sẵn nếu chưa tạo và duyệt.
5. Trong cửa sổ duyệt, so các hồ sơ thử, chọn lý do khi thay đổi cấu hình và thử khôi phục. Xem trạng thái hàng chờ, bộ đếm, [chi phí](COST.md) và [kiểm trần 0](limits.json). Có thể chạy lại với -Economy. Ngân sách AI trả phí luôn bằng 0.

## Tái hiện kiểm thử

Chạy lần lượt, không chạy hai bộ emulator cùng lúc. Tại src, dùng PowerShell 7, Node 24 và bộ JDK 21 hiện có. Bộ mô hình dùng Python 3.12 trong .local/disc-env. Nếu cần dựng lại trên máy mới với kết nối được phép, tạo venv tại đó, cài [các phiên bản đã ghim](../../src/scripts/disc/requirements.txt), chạy `.local/disc-env/Scripts/python.exe -B scripts/disc/fetch_model.py`. Trình tải chỉ lấy trọng số công khai đã ghim, kiểm tổng kiểm tra, không gửi dữ liệu TripMate. Không đưa .local vào Git.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test --workspace services/api -- disc
node --experimental-strip-types --test scripts/disc/*.test.mjs
node scripts/disc/check-label.mjs
node scripts/disc/catalog-covers.mjs
node scripts/disc/catalog-links.mjs
node --experimental-strip-types scripts/disc/measure-exchange.mjs
node --experimental-strip-types scripts/disc/measure-album.mjs
node --experimental-strip-types scripts/disc/measure-together.mjs
node --experimental-strip-types scripts/disc/measure-text.mjs
node --experimental-strip-types scripts/disc/compare.mjs
node --experimental-strip-types scripts/disc/stability.mjs
node --experimental-strip-types scripts/disc/measure-encoder.mjs
node scripts/disc/costs.mjs > .local/disc-prices.json
```

Khi thay ảnh danh mục, cập nhật catalog-images.json theo quy trình nguồn hiện có. Từ src chạy `node scripts/disc/catalog-covers.mjs --write` và `node scripts/disc/catalog-links.mjs --write` rồi kiểm lại với lệnh không có --write. Công cụ chỉ đọc danh mục công khai.

Ví dụ chạy một ca trong quy trình tách biệt từ thư mục gốc.

```powershell
pwsh -NoProfile -Command {
  $env:TRIPMATE_DISC='on'
  $env:VITE_TRIPMATE_DISC='on'
  $env:TRIPMATE_NEXT='disc'
  $env:TRIPMATE_STAGE='album'
  & ./src/scripts/preview-m5.ps1 -Smoke
}
```

Thay album bằng mixed, crops, composition, editions, ui, intent, privacy, retention, orphans, oversized, marketing, vision, feedback, exchange, wake, visible, thread, trial, tung, consent, limits, admin, policy, market, matrix, related, connections, together, itinerary, coverage, authors, groups, lookup, restore, scale, parallel, measure-a hoặc measure-b. Đọc report.json trong src/.local/next/disc theo tên ca. Không coi ảnh hay báo cáo sót lại ở thư mục tạm là kết quả đạt. Đối chiếu mã thoát, thời điểm chạy và các trường kết quả. Một lần thử dùng tài khoản, kho tệp và cơ sở dữ liệu tách biệt. Không chạy trực tiếp với biến môi trường production.

## Luồng dữ liệu và cách ngắt

| Thành phần | Vai trò và vòng đời |
|---|---|
| beta2Posts, beta2Guides, beta2Media | Nguồn chính. Không đổi thứ tự ảnh. Quyền bài và tệp do API hiện có quyết định. |
| discJobs | Cùng giao dịch với nguồn. Khóa theo loại và ID. Lease 120 giây, phiên bản và generation. Mặc định 3 lần, chờ tăng dần có độ trễ ngẫu nhiên, cách ly khi hết. Bình luận dùng việc riêng theo bài. |
| discItems | Bản chiếu theo nguồn và phiên bản, ảnh được lấy mẫu, Q và tóm tắt. Quyền thu hồi ưu tiên. Chỉ dùng lại dữ liệu đo ảnh theo phiên bản, không trả chữ ký tệp trong thẻ. |
| discFeedback, discPlaces | Biên nhận theo mã băm người dùng, tối đa 128 mục, hết hạn 7 ngày. Gộp theo cửa sổ và nhóm vị trí. Không đưa ID chuyến thật vào báo cáo. |
| beta2Accounts/.../settings/discovery | Cài đặt hiện có. Tín hiệu học tối đa 48, mở 6 giờ và lưu 30 ngày. Tắt hoặc đặt lại để ngừng dùng. Mục ẩn là bộ lọc riêng. |
| discTrials, discRestrictions | Mốc phân phối thử và quyết định hạn chế qua các phiên bản. Không dùng làm quyền đọc nguồn. |
| discControl, discReviews | Chính sách, hạn mức, lịch sử và thao tác được kiểm quyền. Operator chỉ thuộc tài khoản thử được chỉ rõ trong máy giả lập. |
| discCheckpoints | Từng loại nguồn, theo ID tăng dần, số đợt đối soát tăng sau thời gian tắt. Không ghi lại toàn kho mỗi lần đổi trọng số. |

Các API chỉ đọc thẻ và phản hồi đã xác thực theo hợp đồng [OpenAPI](../../src/packages/api-contract/openapi.json). Client không ghi trực tiếp điểm. Giao diện và API kiểm dự án giả lập độc lập. Dọn biên nhận và tín hiệu học theo giờ trong preview. Hết hạn không được hiểu thành đã xóa vật lý ở mọi thiết bị. Đã thử [dọn dữ liệu theo chủ, theo hạn và theo nguồn](RETENTION.md) kể cả khi tắt DISC. Vòng đời nhật ký, dấu thử và lịch dọn trên hạ tầng thật còn cần kiểm riêng. Dữ liệu trong bộ chạy thử bị hủy khi tắt emulator.

[Một tác giả đăng nhiều](AUTHORS.md) · [Hai hoặc ba tác giả và quyền chặn](GROUPS.md) · [So sánh truy vấn và cách cập nhật kho cũ](LOOKUP.md) · [Chỉ mục đề xuất để lấy tác giả khác](lookup/firestore.indexes.json) · Đặt `TRIPMATE_DISC_AUTHORS=off` để tắt riêng truy vấn này. Khởi động lại bản thử và mở phiên mới khi đổi cờ.

**Chỉ mục** [Chỉ mục ghép đề xuất cho các phân vùng](coverage/firestore.indexes.json) chỉ dùng để đánh giá. Xem [phạm vi và công tắc tắt](COVERAGE.md). Dùng rank và createdAt theo từng truy vấn riêng, due cho việc và phản hồi, expires và discExpiry cho dọn. Phân trang backfill theo ID tài liệu. Trước khi đưa ra môi trường được phép cần thử chỉ mục nhóm settings cho discExpiry, miễn lập chỉ mục trường lớn không lọc như photos, cropKey, buckets, textSketch và rows, đo Query Explain và chi phí thực. Không sửa chỉ mục hay Rules trực tuyến trong chặng này.

**Quay lui** Đóng preview và worker, tắt TRIPMATE_DISC, VITE_TRIPMATE_DISC và gỡ tài khoản duyệt thử. Dùng lại cặp API và giao diện M12. Không xóa nguồn, album, dấu lưu hay chuyến. Khi thử bật lại, [đối soát bản chiếu và việc mất nguồn](RETENTION.md), hoàn tất đợt quét đang dở rồi tăng epoch và dùng backfill theo từng lô. Không ghi lại các biên nhận phản hồi cũ. Worker kiểm quyền, phiên bản và lease trước khi ghi. Lỗi mô hình có đường dùng quy tắc, tắt cấu hình riêng bằng TRIPMATE_DISC_POLICY=off. Tắt mô hình trong bản chạy mẫu bằng -Economy. [Kết quả ngắt và khôi phục](restore/report.json).
