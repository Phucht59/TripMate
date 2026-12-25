# Khám phá sau M12

[Goal DISC](GOAL.md) · [Bàn giao M12](../M0/evidence/m12/HANDOFF.md) · [J01–J18](../M0/evidence/m12/JOURNEYS.md)

## Chặng 1 · 24/12/2026

Tripmate_beta2, 74430604756e89b4649d6538c550642f6476bd61, cây làm việc sạch, không có bộ emulator cạnh tranh ở các cổng thử. M12 đã bàn giao. M7 chưa có dữ liệu xu hướng thật. M12 có quy tắc và bộ xếp hạng thử giả lập cho lịch, chưa kiểm mô hình thật. Tệp mới trong Downloads có SHA-256 205CC204BDC771577ED97C825DA0A8B2CFFA54F2A54C02830D3FEDC3B29B9818. Đường dẫn cuối lời giao trỏ về tệp cũ.

[Chạy lại trên Edge](baseline.json) từ thư mục gốc bằng `pwsh -NoProfile -File src/scripts/preview-m6.ps1 -Case timings`. Đăng nhập thử, Khám phá, bài Hạ Long, thảo luận, địa điểm, album, mục lục và lưu. Tài khoản và kho ảnh dùng riêng trên máy.

| Khung | Cache | Lưới, ms | Byte trang | Khóa SDK | Truy vấn | Kết quả truy vấn | Mở bài, ms |
|---|---|---:|---:|---:|---:|---:|---:|
| 390 | lạnh | 1041 | 1497555 | 39 | 3 | 12 | 100 |
| 390 | ấm | 433 | 41542 | 39 | 3 | 12 | 62 |
| 1440 | lạnh | 552 | 2297808 | 75 | 5 | 16 | 80 |
| 1440 | ấm | 505 | 43231 | 62 | 4 | 14 | 70 |

Một lượt mỗi ô, chưa suy ra phân vị. Không đồng nhất khóa SDK với số đọc tính tiền. Phần chỉ mục, hạn mức còn lại, dữ liệu truyền từ kho thật và giá thực tế chưa biết.

| Thành phần | Giữ | Sửa hoặc bổ sung | Tránh trùng |
|---|---|---|---|
| React Explore, DiscoveryGrid | Bố cục, ảnh co giãn, deep link, Back | Xếp chung có hạn, bìa theo ID, phản hồi và lý do | Bỏ nhịp chèn cứng khi trang mới trả thứ tự |
| Hono community, guides | postVisible, enabledAuthor, readGuide, tier và kiểm chặn | Xếp hàng giao dịch, kiểm lại khi trả kết quả | Tách khỏi feed người theo dõi, không sao chép bài |
| M6.2, M7, M11 | Catalog, từ khóa, nơi, phiên bản cẩm nang, ảnh theo quyền | Đặc trưng tính trước, chỉ lấy nguồn công khai đủ điều kiện | Không suy ra đã đi hoặc vị trí mới |
| beta2Accounts/settings/discovery | Ưu tiên, ít hơn, ẩn chủ đề, tác giả, tắt và phiên bản | Gộp tín hiệu có thời hạn, xóa khi tắt | Một hồ sơ, dùng lại hiddenPosts và chặn |
| media.ts và Supabase | Kiểm WebP, gắn với bài, checksum, Sharp, biến thể feed | Chọn mẫu trước, tính một lần và đối chiếu phiên bản | Không đưa mô hình vào instance web hoặc đọc ảnh trong lúc xếp |
| M12 và vận hành | Tách dịch vụ gợi ý theo tác vụ khỏi quyền nghiệp vụ | Worker CPU cục bộ, cờ, kiểm soát tải, emulator và đo SDK | Không gọi API mô hình, OCR hoặc dịch vụ trả phí |

M12 dùng discoverPosts trên cửa sổ đã tải từ Cộng đồng. Một tag nơi có thể đưa bài thuần cá nhân qua cổng này. Điểm M12 có thưởng độ dài. Chặng 2 kiểm đối chứng trước khi thay đổi. Tắt chức năng phải giữ được đường đọc cũ. Không đẩy Git hoặc phát hành.

### Nguồn đối chiếu

[Firestore](https://firebase.google.com/docs/firestore/pricing) tách tài liệu, lượt quét chỉ mục và ngoại lệ. [Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress) và [biến đổi ảnh](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations) cần nhập theo gói thực tế. [SigLIP 2 base](https://huggingface.co/google/siglip2-base-patch16-224), [bản ONNX](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/tree/dedd1e35000301332db9d8d769b3c0f9d5af72ad) Apache 2.0 và [xử lý đầu vào](https://huggingface.co/docs/transformers/model_doc/siglip2). Đã tải bằng python src/scripts/disc/fetch_model.py vào src/.local, kiểm checksum và mở cả hai graph INT8 bằng ONNX Runtime trên CPU. Không commit trọng số. Chưa tính bước mở model là đánh giá ngữ nghĩa.

## Chặng 2 · Từ M12 đến Khám phá động

Gốc d24cf9ab. Bật TRIPMATE_DISC=on chỉ có tác dụng với dự án demo và hai emulator. Đường đọc mới /v1/discovery và hàng đợi discJobs, kết quả discItems. Các bài công khai mới không thuộc nhóm, album riêng hay bản chia sẻ ấn bản được xếp hàng trong giao dịch đăng. Cẩm nang phải có tier explore và công khai. Khi thu hồi xóa ngay công việc và kết quả. Khi sửa, chỉ nhận đúng revision, generation và lease. Đường đọc đối chiếu lại nguồn thật, quyền tác giả, chặn, tệp gắn với bài, lựa chọn ẩn và phiên bản. Giữ nguyên thứ tự ảnh cộng đồng. Bìa khác ảnh đầu cần tác giả cho phép. Trả lại cờ cũ để đọc theo M12, không phục hồi bài đã thu hồi.

[Hành trình hai phiên](vision.json). Tạo bằng API trong phiên Edge, Auth và Firestore emulator. Xác minh bài có trong Cộng đồng trước phân tích. Phiên Khám phá cũ ổn định, phiên mới có bài sau xử lý. Lưu, ẩn, hoàn tác, đối chiếu với phiên tác giả. Hai lệnh sửa nhanh, hai worker cạnh tranh, một kết quả sẵn sàng cho bản thứ hai. Đổi quyền sang riêng tư gỡ thẻ và kết quả. Tắt cờ, chủ bài vẫn đọc đủ ba ảnh. Lần đầu ca ẩn dùng sai độ dài operationId nên trả 422. Sửa mã thử thành 20 ký tự theo hợp đồng, giữ nguyên schema.

## Chặng 3 · lượt đầu trên CPU

[22 ảnh danh mục](encoder-first.json) từ [nguồn và giấy phép](../../src/apps/web/public/assets/catalog/CREDITS.txt). Đầu vào chỉ là pixel. RGB 224 × 224, chia 127,5 rồi trừ 1. Hai mô tả Việt và Anh cho mỗi lớp, chữ thường, đệm 64 token, chuẩn hóa vector, trung bình theo lớp. Kết quả theo biên cosine, không phải xác suất. Chạy bốn lô. Lô đầu có thời gian tạo ma trận mô tả, nạp và kiểm model 5.548 ms, đỉnh toàn tiến trình 729.485.312 byte. Các lô sau dùng lại ma trận. Nhãn đúng chủ đề biển Bãi Sao, món cao lầu và bánh cuốn. Dinh Độc Lập bị nhầm khách sạn và Hai Café được nhận ra theo kiến trúc. Không thay thế địa danh, tọa độ, giá hay thông tin đã xác minh.

Trong [lượt worker](vision.json) ảnh biển với caption 🌊 có kết quả đề xuất. Một ảnh mất 323 ms suy luận, ba ảnh mất 787 ms, chưa tính khởi động. Sửa chữ giữ nguyên ba ảnh tái dùng ba kết quả, không đọc dữ liệu tệp hay chạy encoder. 10 ca trong disc.test.ts gồm đối chứng với M12 và tín hiệu ảnh cung cấp trực tiếp. Những ca tín hiệu thử chỉ chứng minh quy tắc. Tập trên chưa có nhãn người dùng độc lập.

Từ src, trên máy có Node 24, Python 3.12, Edge, Java 21 và phụ thuộc repo. Lệnh cài dưới đây chỉ dùng cho môi trường mới. Trọng số và môi trường Python nằm trong .local.

```powershell
python -m venv .local/disc-env
& .local/disc-env/Scripts/python.exe -m pip install --only-binary=:all: -r scripts/disc/requirements.txt
python scripts/disc/fetch_model.py
& .local/disc-env/Scripts/python.exe scripts/disc/encode.py --catalog
npm.cmd test --workspace services/api -- disc.test.ts
$env:TRIPMATE_DISC='on'
$env:VITE_TRIPMATE_DISC='on'
$env:TRIPMATE_NEXT='disc'
$env:TRIPMATE_STAGE='vision'
pwsh -NoProfile -File scripts/preview-m5.ps1 -Smoke
```

Còn phải kiểm giao diện, hạn mức và tín hiệu theo hành vi, quản trị, K01–K22, tải, chi phí và hồi quy. Không dùng kết quả từ lượt đầu này để kết luận nghiệm thu.

### Phiên thử giao diện đầu tiên

[Edge 390 × 844](ui-first/report.json) · [Trang đầu](ui-first/home.png) · [Thẻ](ui-first/story.png) · [Lựa chọn](ui-first/options.png) · [Quay lại](ui-first/back.png). Dùng lệnh trên với TRIPMATE_STAGE đặt thành ui. Hai phiên thử có thể ẩn, hoàn tác, mở bài, quay lại và kiểm tra khi bài chuyển riêng tư. Không có tràn ngang. Lưới lệch 22 px giữa hai ảnh chụp trước và sau khi quay lại. Nút làm mới đang chiếm một hàng riêng. Sẽ kiểm tra thêm lúc đổi quyền giữa quá trình phân tích và khi thay đổi kích cỡ.

Phạm vi DISC tiếp tục chạy cục bộ. Yêu cầu phát hành heytripmate.me được xử lý riêng từ bản 74430604 trước DISC.

### K12 · Thu hồi trong khi xử lý

[Chạy lại vision trên emulator](vision-race.json). Lần đầu buộc bộ mã hóa thất bại. Worker giữ kết quả một phần, công việc chờ thử lại. Lần sau, trong khi chờ trả kết quả mã hóa ảnh, tác giả đổi sang riêng tư. Độc giả nhận 404. Kết quả tính muộn bị loại với trạng thái superseded. Kiểm tra cả hàng chờ, bản dẫn xuất và truy vấn mới đều không còn mục này. Tình huống này chưa bao phủ mọi thao tác thu hồi hoặc giao diện đang mở.

### DISC-03 và DISC-04 · Phản hồi có biên nhận

[Kiểm hai tài khoản](feedback.json) · [Kiểm Edge](visible/report.json) · [Trang đầu](visible/home.png) · [Thẻ thử](visible/seen.png). Dùng lần lượt TRIPMATE_STAGE bằng feedback và visible trong lệnh kiểm vision. Chạy `npm.cmd test --workspace services/api -- disc` để kiểm tín hiệu, quy tắc và đa dạng. Chạy `npm.cmd run openapi --workspace services/api` rồi typecheck. Lượt đầu kỳ vọng sai HTTP 400 cho hành động tự khai. API trả đúng quy ước 422. Đã sửa kiểm thử và chạy lại.

- Tab hiện và có tiêu điểm, đủ một nửa vùng thẻ có thể hiển thị trong một giây liên tục mới tính. Edge 390 px cuộn qua 250 ms không tính. Ba lô có 4, 5 và 1 hành động. Kiểm nút lưu, bỏ lưu và mở bài. Khi rời trang có thể mất đo lường. Lệnh lưu vẫn tự hoạt động.
- Mã thẻ ngẫu nhiên gắn người xem, vị trí, phiên bản nguồn và tùy chọn, dùng tối đa 15 phút trong tiến trình. Kiểm lại quyền khi nhận sự kiện. Tác giả, khách, mã lạ hoặc trùng không thêm lượt. Không chấp nhận điểm hoặc chuyển đổi tự khai. Máy chủ chấp nhận lệnh lưu mới từ chính thẻ hoặc sau mở trực tiếp cùng đối tượng trong 24 giờ. Lưu đã có trước không được tính. Tạo chuyến từ bài viết có biên nhận, thử lại giữ nguyên ID. Mở, lưu và thêm một điểm vẫn chỉ có một chuyển đổi. Xóa điểm giữ lượt lưu, bỏ lưu đưa số chuyển đổi về 0.
- Giữ tối đa 128 mục mỗi người trong 7 ngày, không ghi tên chuyến, ID chuyến, truy vấn hay văn bản. Worker compact gộp thay đổi tối đa 12 người và 48 mục mỗi lần, cùng giao dịch với biên nhận. Thử chạy hai lần đồng thời chỉ một lần ghi thay đổi. Xếp hạng dùng nhóm 4 vị trí đầu và phần còn lại với trọng số bằng nhau, làm trơn từng nhóm. Mỗi mục được lưu và lên lịch chỉ đóng góp ở mức lên lịch. Với bài ảnh, thay cả cụm chất lượng, phản hồi và chuyển đổi bằng điểm hợp nhất trong signals.ts. Q vẫn xét điều kiện tham gia.
- Bật cá nhân hóa mới học chủ đề trong settings/discovery. Tối đa 48 tín hiệu, thời gian bán rã 30 phút cho lượt mở và 10 ngày cho lượt lưu. Bỏ sau 6 giờ và 30 ngày tương ứng. Tắt xóa lịch sử đã học. Tắt rồi bật và chỉ xem lại không khôi phục lịch sử cũ. Quá hạn không dùng khi xếp hạng. Đã thử dọn biên nhận bằng đồng hồ tiến hơn 7 ngày trên emulator.
- Giới hạn còn lại gồm kiểm tab nền, thẻ rất cao và trình đọc màn hình, tính hợp lệ khi cấp lại quyền, tác động của thiếu sự kiện, kiểm thêm ý tưởng và sao chép cẩm nang, liên kết qua nhiều nguồn, dọn định kỳ, mức tải, hiệu chỉnh theo vị trí thực tế sau khi đưa mục biên tập lên đầu và nhận diện nhóm phối hợp. Chưa coi lượt mở là đọc có ý nghĩa. Chưa có dữ liệu độc lập để kết luận chất lượng.

### Đồng ý phân phối · K11, K12, K16

[Kiểm hai phiên](consent/report.json) · [Bài viết](consent/post.png) · [Cẩm nang](consent/guide.png). Đặt TRIPMATE_STAGE bằng consent. Trước khi sửa, bản nháp văn bản thiếu hai cờ phân phối khi khôi phục từ localStorage. Đã thêm lưu và đọc cả hai, giữ mặc định khóa ảnh. Kiểm trên Edge 390 px khi mở lại bản nháp. Với cẩm nang, tắt đề xuất không gỡ quyền đọc trực tiếp, người khác không thấy cờ nội bộ, gửi phiên bản không có cờ vẫn giữ lựa chọn. Bật lại có thể vào đề xuất nếu hợp lệ. Sao chép cùng biên nhận hai lần chỉ có một chuyển đổi, xóa chuyến vừa tạo đưa số chuyển đổi về 0. Tắt phân phối lần nữa gỡ cả kết quả xử lý và hàng đợi.

### K17 · Trần tài nguyên cục bộ

[Giới hạn](limits.json) · Đặt TRIPMATE_STAGE bằng limits. Trần tiền ngày và tháng chỉ chấp nhận 0. Không có kết nối trả phí. Mỗi tác vụ giữ chỗ bằng giao dịch trên emulator trước tải và suy luận. Bộ đếm giới hạn dung lượng đầu vào theo phút, số ảnh đưa vào mô hình theo ngày, số tác vụ mỗi phút và số lô chạy đồng thời. Khi không rõ kết quả vẫn tính suất đó tới hết cửa sổ. 70% cảnh báo, 90% bỏ lô nhiều ảnh và tạm dừng xử lý cũ, 100% bỏ suy luận. Trần cục bộ không bảo đảm tổng hóa đơn nhà cung cấp.

Ba yêu cầu tranh hai suất cuối. Hai được phép, một bị từ chối, tổng dự toán dừng ở 10 ảnh và 5.120 byte. Đây là phép thử giữ chỗ, không gọi encoder. Khi đặt dung lượng và số lần suy luận bằng 0, xử lý tiết kiệm tải 0 byte ảnh và trang thử còn 15 địa điểm. Thử tác vụ quá số lần cho phép và hết lease, hoãn việc khi hết số lượt, tắt backfill. Xem thêm thử lỗi encoder thật và giả lập ở chặng trước.

### DISC-05 · K07, K20

[Album](album/report.json) · [Thẻ](album/third.png) · [Mở](album/story.png) · [Quay lại](album/back.png) · [Độ ổn định](stable.json). Với SigLIP2 INT8, cùng ảnh Bãi Sao từng có độ tin cậy 0,6264 khi chạy riêng và tới 0,6634 khi đổi các ảnh cùng lô. Có thể đổi kết quả xét ngưỡng 0,65. Tách tensor từng ảnh và giữ chung phiên ONNX. Đã đối chiếu kết quả giống nhau giữa chạy riêng và ghép lô. Đổi phiên bản bộ mã hóa. Khi hai cảnh đạt điều kiện có điểm cách nhau tối đa 0,08, dùng ngữ cảnh tác giả để phân biệt. Đây là giả thuyết cần chấm độc lập.

Bản disc-2 mở đúng ID ảnh 3 trong 5 ảnh, Back lệch 0 px ở chiều rộng 390. Lỗi tải lại sau khóa bìa do khóa lịch sử không đổi khi làm mới trình duyệt. Đã giới hạn thứ tự vào tài liệu đang mở. Khóa lại về ảnh đầu dùng lại cả 5 kết quả, tải 0 byte so với 734.176 byte lần đầu. Tắt đề xuất thì mất thẻ, vẫn đọc được bài với thứ tự gốc. Hai ảnh đầu dùng cảnh Hội An. Còn thiếu album cùng bố cục có hai ảnh chân dung được phép và kiểm thu hồi trong lúc mở.

[Duyệt](admin/review.png) · [Kiểm thử](admin/report.json). Chỉ tài khoản giả lập được chỉ định có quyền xem xét. Đã thử từ chối người thường, ghim có hạn, kiểm mốc hết hạn, giới hạn, khôi phục ghim còn hạn bằng hoàn tác, đề nghị xét lại, giữ nguồn trực tiếp, cấu hình lỗi, xung đột phiên bản, so sánh sáu hồ sơ giả lập, quay về cấu hình đầu, chặn và thu hồi quyền. Ghim thủ công yêu cầu Q từ 85 và độ tin cậy từ 0,65. Ghi nhật ký lý do và mã băm người thao tác. Chưa cấp quyền quản trị thật. Đặt TRIPMATE_STAGE bằng album hoặc admin. Kiểm độ ổn định từ src bằng `node --experimental-strip-types scripts/disc/stability.mjs`.

### Mở bản thử DISC

Tại thư mục gốc chạy `pwsh -NoProfile -File src/scripts/preview-disc.ps1`. Thêm `-Economy` để chạy A không có mô hình, `-Smoke` để kiểm tra nhanh rồi đóng. Dùng bộ công cụ M5 đã cài, Edge và hai emulator cục bộ. Bật B khi có môi trường Python tương ứng. [Đã thử](preview/report.json) trên Edge với ba phiên giả lập mở riêng [Khám phá](preview/reader.png), Cộng đồng và [duyệt](preview/operator.png). Tạo lại dữ liệu khi khởi chạy. Đóng cả ba cửa sổ để dừng. Thử đăng hoặc sửa bài công khai tại Cộng đồng, đợi xử lý và làm mới Khám phá. Khi rảnh, hai truy vấn theo dõi có giới hạn một kết quả mỗi truy vấn để đánh thức xử lý công việc và phản hồi. Dọn dữ liệu theo giờ. Chỉ bật trên máy thử.

### DISC-06, DISC-07 · K08, K19, K21

[Đo tải và công thức](COST.md) · [Công cụ chấm mù](LABELS.md) · [Phản hồi thảo luận](thread/report.json). Đặt TRIPMATE_STAGE bằng thread để thử. Bình luận mới trước đây không cập nhật tổng hợp sau khi đăng. Gộp một việc cho mỗi bài trong 15 giây, kiểm tối đa 40 bình luận gần nhất và quyền tại lúc cập nhật. Khi tác giả đổi sang riêng tư thì xóa việc đang chờ. Ca thử có hai người bình luận khác chủ bài, một người quan tâm địa điểm. Gửi lặp không tạo thêm việc. Không thay phiên bản bài, ảnh hoặc điểm thủ công. Ngữ cảnh trả lời chỉ dùng khi có liên kết cha trong mẫu được phép, web hiện vẫn dùng thảo luận phẳng. Không suy ra độ đúng của cảnh báo từ một lời góp ý.

### DISC-08 · K22

[Tắt và khôi phục](restore/report.json). TRIPMATE_STAGE=restore. Chạy lại bằng `backfill(db,'post',2,epoch)` trong emulator. epoch là số nguyên tăng sau một giai đoạn tắt. Giữ nguyên số khi tiếp tục một lượt chưa xong. Mỗi lô tối đa 20 nguồn. Không ghi đè công việc cùng phiên bản hoặc lặp việc với kết quả hợp lệ. Không dùng kết quả cũ khi phiên bản nguồn đã thay đổi. Xử lý bài đăng mới hoặc sửa trong lúc tắt và dọn kết quả với nguồn hết quyền còn lưu trong kho.

Đo riêng việc nạp các bài mẫu có trước khi bật. Lượt đầu 7 lô, lần tiếp theo 8 lô có ngắt giữa chừng. Khi tắt, endpoint đề xuất trả 404 và vẫn đọc được bài, dấu lưu. Khi bật lại có hai việc, dùng lại 3 ảnh, không tải thêm byte hay suy luận. So thứ tự ID ảnh và danh sách hoạt động chuyến với bản trước, gửi lại lệnh tạo chuyến không sinh chuyến mới. Lượt quét kiểm chứng không tạo thêm việc. Thử ở API và worker cục bộ. Khi quay lui giao diện dùng lại bản M12 đồng bộ web và API, dừng worker và để hai cờ DISC tắt.

### DISC-04, DISC-08 · K11 và ma trận màn hình

[17 ảnh và kết quả](matrix/report.json) · [320 px tăng chữ](matrix/home-320.png) · [360 px tối](matrix/home-360.png) · [768 px](matrix/home-768.png) · [laptop thấp](matrix/home-1528.png) · [lỗi ảnh](matrix/missing.png). TRIPMATE_STAGE=matrix. Đã thấy tràn ngang 47 px ở 320 khi tăng chữ lên 125%. Đã sửa và chạy lại 320, 360, 390, 768, 1280, 1440, 1528 × 647. Tràn ngang 0 px trên các ảnh thu được. Phím Enter mở lý do và Escape đóng bảng ở cả bảy kích thước. Thử giảm chuyển động, sáng/tối và chặn ảnh danh mục. Đây là Edge desktop, chưa kiểm thiết bị thật hay nghe trình đọc màn hình.

Ưu tiên thứ tự trả về khi chọn nhóm mở đầu, có thao tác giải thích cả trên bìa và bài đọc. Gắn vị trí phản hồi theo nhóm mở đầu 2 hoặc 4 thẻ. Cho ẩn tối đa 80 địa điểm hoặc cẩm nang theo ID trong cài đặt hiện có. Đã thử ẩn nơi từ bìa khi tắt cá nhân hóa, vẫn thấy ở tài khoản khác và hoàn tác. Hộp thoại ẩn bài viết tiếp tục dùng quyền ẩn Cộng đồng có sẵn. Đợt chạy trước sửa bổ sung các mục ẩn gồm 174 test web, 150 API, 8 cấu hình, bộ quyền M5 và 9 Rules đều đạt. Cần chạy lại trên mã cuối.

### DISC-03, DISC-04 · K05, K09, K10, K14

[Liên quan](related/related.png) · [Cảnh báo](related/notice.png) · [Hai phạm vi](related/report.json). TRIPMATE_STAGE=related. Truy xuất khi mở mục, tối đa 6 gợi ý hoặc 3 lưu ý. Thử Đà Lạt và Hạ Long. Cảnh báo thử chỉ xuất hiện sau khi duyệt và ở đúng mục, đúng nơi. Không nhận thông tin thử là thực tế. Đã thấy “đổi” trong mô tả Hội An bị chuẩn hóa thành “đồi”. Xử lý từ đa nghĩa trước khi bỏ dấu. Ưu tiên khớp địa điểm đích, sau đó cùng khu vực và cùng chủ đề. Ca kiểm lại mở đúng bài Hạ Long tại vị trí đầu, không đưa Hội An vào danh sách vì lỗi trên.

[Thử lượt giới hạn](trial/report.json) bằng TRIPMATE_STAGE=trial. Dùng mốc và tổng lượt gộp cho cả mã nguồn và dấu nội dung theo tác giả. Khi sửa hoặc đăng lại cùng ảnh đã lấy mẫu, kế thừa thời điểm sớm hơn và số lượt lớn hơn. Thử trần một lượt, gửi trùng, sửa thêm chữ và đăng lại cùng văn bản. Không mở lại cơ hội thử. Trần là số lượt đã tổng hợp, có thể có lượt đang chờ, không dùng nó để khống chế tiền. Còn phải đo hành vi nhiều cụm đồng thời và ảnh thay đổi nhẹ.

K09 giữ số lần mở trong phễu nhưng trừ phần đã chuyển đổi khi tính đóng góp tương tác. Hoàn tác chuyển đổi khôi phục phần mở. K14 hết hạn từng loại tín hiệu riêng, không làm mất sở thích dài hạn khi tín hiệu ngắn hết hạn trước lịch dọn. K10 giới hạn tín hiệu lịch sử ở các nguồn công khai đủ điều kiện đã nạp, cùng tác giả và cùng loại trong 30 ngày trước, bỏ bài đang chấm, không đọc hồ sơ ngoài. Mẫu có thiên lệch vì chỉ gồm cửa sổ ứng viên. Tài khoản mới trung lập 0,5. Chỉ thu hẹp phần tăng thêm từ chuyển đổi khi có ít nhất 12 chuyển đổi trong một phút và chiếm 60% trở lên. Cửa sổ tối đa 12 phút có sự kiện mới nhất theo nhóm, bỏ sau 24 giờ. Giữ nguyên phễu và quyền. Chưa có căn cứ phân loại nhóm thật hay kết luận gian lận.

### K16 và K18

[Ca Cà phê Tùng](tung/report.json) chạy với TRIPMATE_STAGE=tung. Dữ liệu ban đầu đã có dấu lưu địa điểm cha, nên lưu lại trả số chuyển đổi lưu mới bằng 0. Đã kiểm trạng thái cũ, bỏ dấu có sẵn ở tài khoản demo và thử lại từ đầu. Giữ đúng lựa chọn tung, không lẫn với Là Việt và không gắn mã hồ Xuân Hương thay cho quán. Mở danh sách riêng từ tài khoản khác không thấy ý tưởng. Gửi trùng nhận 409 khi chưa xác nhận. Retry cùng thao tác trả đúng bản ghi. Chuyển từ ý tưởng sang lịch chỉ đổi bước trong phễu. Lưu và lên lịch được tính một lần. Bỏ lưu giữ hoạt động đã hẹn.

Hai ảnh giống hệt không cần tải hai lần. Ảnh gần giống có thể bỏ suy luận khi còn ảnh đại diện từ cùng bài. Trước sửa, lượt chỉnh chú thích có thể tải lại ảnh đã bỏ qua. Sau sửa thử [hai loại trùng, gỡ ảnh đại diện, sai phiên bản và encoder lỗi](../../src/services/api/test/disc-photos.test.ts). Không áp nhãn ảnh này cho tệp khác. Xem [kiểm độ nhạy](SCORING.md) với mười ca và bảy biến thể.

Đã dựng bản sạch từ git archive 7bc1824a, npm ci ngoại tuyến, đối chiếu OpenAPI và build Vite cùng API. [Năm ca M12](legacy-journeys.json) đạt giữa d7c140af và 7bc1824a, có thay đổi cục bộ trong thời gian đo như nhật ký ghi. Không mặc định đây là chứng nhận cho mọi commit sau.

### K12, K20 · Không tiết lộ ID khi phân trang

Khi duyệt, mốc trang trước đây có thể chứa tên tài liệu cuối lô dù nguồn tương ứng không còn khả dụng cho người duyệt. Thay bằng mã ngẫu nhiên trong tiến trình, ràng buộc người duyệt và bộ lọc, hạn 5 phút và tối đa 256 mã. [Kiểm trên trang có nguồn không đọc được](admin/report.json) qua cả hai trang. Tài khoản thường bị từ chối. Đổi bộ lọc với mã cũ bị từ chối.

### K07, K08, K12 · Khi tác giả thu hồi dữ liệu

- Album mở đúng ảnh thứ ba, trở lại đúng chỗ, bìa khóa trở về ảnh đầu, cả năm ảnh được dùng lại. API từ chối xóa riêng ảnh còn gắn với bài đang công khai bằng 409. Tắt phân phối chỉ gỡ khỏi Khám phá. Khi tác giả xóa bài, tài khoản đọc nhận 404 ở đường dẫn ảnh. Lượt đầu phát hiện bộ chạy dùng kho không hỗ trợ DELETE nên 5 tệp còn chờ dọn. Đã bật cơ chế ký dùng khóa tạm thời của kho giả lập cho DISC trong [bộ chạy](../../src/scripts/check-m1.mjs), không sửa quyền hay cấu hình trực tuyến. Lượt kế kiểm cả dấu removedAt của 5 tệp sau khi kho báo xóa.
- Ở tab đang mở, ảnh đã tải có thể còn hiện tới lần kiểm quyền tiếp theo. [useResource](../../src/apps/web/src/lib/api.ts) kiểm lại khi lấy lại tiêu điểm sau blur hoặc sau 90 giây ở tiền cảnh, chờ phản hồi tối đa 10 giây. Bài thử phát sự kiện blur và focus qua trình duyệt. Không có cơ chế thu lại bản sao người đọc đã lưu ngoài hệ thống.
- Trong [luồng bình luận](thread/report.json), người thứ hai trả lời “Hẻm 14” cho câu hỏi “Xin info quán”. Gắn parentId trực tiếp trong emulator vì biểu mẫu hiện hành chỉ có một cấp. Có hai người đóng góp thông tin khi còn câu hỏi, còn một sau khi gỡ câu hỏi. Tổng người tham gia vẫn là hai. Không xử lý ảnh lần nữa.
- Thử lại ba phiên với [chế độ tiết kiệm](preview/economy.json) và [mô hình cục bộ](preview/report.json). Cả hai đều cập nhật được bài chỉnh sửa. Số ảnh qua mô hình lần lượt là 0 và 4.

### K14 · Đổi điểm đến

[Tìm kiếm bằng hai hồ sơ](intent/report.json) dùng thuật ngữ Đi bộ và Thiên nhiên của M12 cho người thích trekking. Tìm Phú Quốc ra Bãi Sao và đổi sang Hạ Long ra Vịnh Hạ Long. Xóa truy vấn quay lại gợi ý. Tài khoản khác tắt cá nhân hóa tìm Phú Quốc vẫn thấy Bãi Sao. Phiên bản và nội dung hai hồ sơ không đổi. Không tạo tín hiệu học từ chữ người dùng gõ. Chưa đo lợi ích dài hạn của quyết định này.

### Chốt kiểm tra cục bộ

Mã ứng dụng e85481c7 đã dựng sạch. [Màn hình thu hồi 320 px](album/revoked.png) xếp dọc, không tràn. [Kiểm tra lại album](album/report.json) đạt, Back lệch 0 px. Lượt cuối chạy preview A, B, thread, vision, intent, album trên kho giả lập hỗ trợ xóa. Lệnh tái hiện trong [README](README.md). Tiếp tục từ [ma trận kiểm chứng](QA.md) và [khoảng trống dữ liệu](LABELS.md). Không tự gán nhãn thay người chấm, không dùng lượt mô phỏng để kết luận hiệu quả thực. M12 trên web và API vẫn cùng mã 74430604 lúc kiểm tra lại. Không phát hành DISC.

### K11, K12 · Xóa tín hiệu và xử lý tài khoản

[Ca quyền riêng tư](privacy/report.json) dùng tài khoản thứ mười trong Auth Emulator. Kiểm thử ban đầu thất bại vì sau khi dọn biên nhận bảy ngày, bỏ lưu không xóa sở thích đã học có hạn ba mươi ngày. Đã tách kiểm trạng thái dấu lưu khỏi hạn biên nhận. Thử lại bằng cách dịch đồng hồ của tác vụ dọn sang ngày thứ tám, kiểm sở thích cũ còn tồn tại trước bỏ lưu và mất sau bỏ lưu.

Trong bản chạy DISC giả lập, lệnh begin của công cụ quyền riêng tư đánh dấu pending cùng giao dịch vô hiệu hóa tài khoản, sau đó chạy [dọn dữ liệu dẫn xuất](../../src/services/api/src/disc/privacy.ts). Cần chạy trước khi xóa chỉ mục exportEntries. Trạng thái pending chặn ghi nhận hoàn tất. Chạy lại begin khi gián đoạn. Mỗi lô kiểm trạng thái xử lý và quyền thành viên. Xóa biên nhận, tín hiệu, bản chiếu, việc, giới hạn và dấu thử theo chủ sở hữu, mỗi truy vấn tối đa 20 tài liệu. Đặt lại việc tính đóng góp vào thảo luận của người khác theo chỉ mục hiện có. Không xóa bài gốc, ảnh hoặc bản ghi dùng chung trong bước này. Việc tính lại thảo luận chờ worker.

Kiểm yêu cầu khi tài khoản còn hoạt động bị từ chối, 23 hạn chế giả lập không còn nguồn được xóa qua hai lô, bản ghi đối chứng giữ nguyên, gọi lại begin hai lần an toàn, quét lại không xếp bài của người đã khóa. Lần tạo biên nhận đầu kiểm thêm một tài liệu thành viên. Mỗi lô backfill kiểm thêm một lần mỗi tác giả khác nhau. Các khóa subject dạng băm dùng để dọn, không phải ẩn danh tuyệt đối. Trước chuyển môi trường cần đối soát phiên bản cũ thiếu subject, chốt chính sách nhật ký duyệt và số liệu đã tổng hợp. Chưa kiểm xóa tài khoản thực, nhà cung cấp hay nhiều tiến trình trên máy chủ.

### K04, K06, K12, K18 · Phân phối khi tìm kiếm

Ca âm trước sửa tái hiện hai lỗi. Cụm “không nên mua tour” ở đầu bài làm mất cờ bán hàng của lời mời đặt tour ngay ở câu sau. “35000đ” thành 35000d sau bỏ dấu nên không nhận được giá. [Kiểm thử câu tiếng Việt](../../src/services/api/test/disc.test.ts) kèm đối chứng “Mình mua tour hết 399k/người”. Chỉ nhận dạng chi tiết tác giả nêu, không cập nhật giá hoặc tự kết luận hành vi xấu.

Sau khi sửa câu chữ, cẩm nang bị hạn chế đã biến mất ở lưới nhưng vẫn hiện ở kết quả tìm kiếm và trang địa điểm. [Hai ca thử](marketing/report.json) kiểm nội dung đang chờ, hạn chế, kháng nghị, tác giả khác bị từ chối và tự xét lại khi sửa. Nay cả ba nơi kiểm cùng nguồn, phiên bản, ẩn, quyền và trạng thái trong giao dịch. Giữ đường vào thảo luận theo địa điểm cho câu hỏi còn quyền. Mã phân trang tạm thời thay ID dòng cuối ở hai đường tìm kiếm DISC, giới hạn 2048 mã, hết hạn 5 phút. [Kiểm ràng buộc người đọc và bộ lọc](../../src/services/api/test/disc-search.test.ts). Đọc lại trạng thái có thêm chi phí. Tận dụng kết quả truy vấn nguồn trong cùng giao dịch. Không chia sẻ ảnh hay kết quả đọc giữa các tài khoản.

[Chuyển quy tắc](restore/report.json) đưa phiên bản ngôn ngữ vào khóa phân tích, tránh trả kết quả cũ khi chưa xử lý lại. Kiểm một bài, xếp một việc, tái dùng ba ảnh, không truyền ảnh hoặc gọi encoder thêm. Ảnh mẫu Hội An cũ có mã không phù hợp kho dùng chữ ký nên phát sinh retry trong lần chạy đầu. Dùng mã đúng định dạng và ghi tệp mẫu vào kho riêng cho DISC, kiểm không còn retry hay thất bại trong lô khởi tạo. Chưa có thử nghiệm nâng cấp kho dữ liệu thực.

### 25/12/2026 · K01–03, K06–07, K13 và chi phí CPU

Mốc 001a0004 tiếp nối 9dd30a17. [Nguồn 8 tệp thử và quyền](../../src/scripts/disc/fixtures/CREDITS.md). Cả 5 ảnh chân dung là ảnh tổng hợp. Địa danh, giá, cảm xúc, câu hỏi và số tim do kịch bản mô phỏng. Không gán các chi tiết này cho tác giả ảnh. Không cộng các tệp vào số nhãn độc lập.

- [Kiểm tra bố cục](composition/report.json) có 5 chân dung Q 36, người giữa biển mây Q 55 và bún bò Q 60. Lúc đầu tìm Huế bỏ sót bài ít chữ dù ảnh và khu vực đúng. Bộ lọc từ khóa cũ chạy thêm sau khi xác nhận đủ điều kiện. Đã loại bước này riêng với các kết quả DISC qua kiểm quyền và kiểm lại [Huế](composition/hue.png) và [Tà Xùa](composition/mountain.png) trên Edge rộng 390 px.
- [Album hỗn hợp](mixed/report.json) dùng hai chân dung, Bãi Sao, quán, đồ uống. Bấm mở ảnh 3, quay lại lệch 0 px. Khóa bìa về đầu không tải hay phân tích lại. Thu hồi cả 5 quyền khi đang xem.
- [Đo CPU](encoder-cost.json) so từng tiến trình mới với giữ mô hình tối đa 15 giây sau yêu cầu cuối. [Kết quả từng ảnh](stable-warm.json), [gỡ từng nhóm tín hiệu](compare-warm.json) và [giới hạn phép đo](COST.md). Không dùng mô hình tính phí.
- Bản chạy -Examples dùng cùng bài cho [A](examples-a/report.json) và [B](examples-b/report.json). Mỗi lần mở tạo lại hai tài khoản có sở thích và một tài khoản duyệt riêng. Kiểm Cộng đồng có bài trước khi tạo bản chiếu. Bản A không gọi mô hình, có bìa số 5. Bản B phân tích 16 ảnh, có bìa số 3. Đóng ba cửa sổ để hủy phiên. [Phễu theo phiên](../../src/scripts/disc/metrics.mjs) là dữ liệu thử, không suy ra tỷ lệ chuyển đổi thực.

### K13 · Ảnh bìa và ảnh danh mục

[Trước](examples-b/repeated.png), lưới đặt cùng một ảnh Bãi Sao trên hai thẻ cạnh nhau. Bài dùng SHA-256, địa điểm dùng URL. [Sau](examples-b/reader.png), thẻ địa điểm giữ tên, đường mở và nút lưu. Ảnh vẫn ở vị trí 3/5 của album. Trên bản B, kiểm tự động thẻ địa điểm không lặp ảnh và liên kết trỏ đến Bãi Sao. [Kết quả](examples-b/report.json).

Bảng tra tạo ngoại tuyến từ 44 tệp công khai. Sau kiểm quyền bài và ảnh, API chỉ thêm đường dẫn công khai catalogPhoto nếu bìa đúng từng byte với tệp danh mục hoặc ảnh nhỏ của nó. Không chuyển checksum hay dữ liệu về người đăng khác xuống client. Không có truy vấn mới cho từng cặp. Cách này chưa bao phủ bản đã cắt, chỉnh màu, mã hóa lại hoặc ảnh khác được người dùng chọn sau khi mở. Các phép phạt mềm giữa bài vẫn dùng đặc trưng đã đo.

### 25/12/2026 · K08 và K10 · 4878f8d8

Trước sửa, POST bình luận trả 422 khi gửi mã câu cha. Đã mở chức năng trả lời trực tiếp và xóa bình luận của chính mình cho bài công khai ngoài nhóm khi bật DISC trên máy giả lập. [Mở lại bản nháp](thread/reply.png), [gửi trả lời](thread/linked.png), [về câu cha](thread/published.png), [kết quả API](thread/report.json). Trên Edge 360 px, thao tác hủy trả lời giữ nguyên nội dung. Tải lại rồi gửi đúng một lần. Không lưu câu trích hoặc tên người khác vào bản nháp. Khi bị chặn, người đọc không nhận mã câu cha và không thể trả lời câu đó. Người khác xóa hộ nhận 404. Rút câu cha khiến số người có đóng góp hữu ích giảm từ hai về một. Ca thêm 40 dòng giả lập kiểm khi câu cha nằm ngoài mẫu. Khi đó chỉ có một người đóng góp hữu ích, về không sau khi rút câu cha. Việc cập nhật thảo luận không tải lại ảnh.

Hai ca K10 ban đầu thất bại do bộ đếm chỉ giữ 12 phút gần nhất và mất tín hiệu sau một ngày. [Đối chứng](../../src/services/api/test/disc-feedback.test.ts) gồm các chuyển đổi phân tán, đợt tập trung, nhóm vị trí, nhiều ngày, hủy và hết hạn. Giữ phần tín hiệu dương với mức giảm theo [quy tắc thử](SCORING.md). Không lập hồ sơ quan hệ. Chưa có chứng cứ để nhận diện nhóm báo cáo phối hợp hoặc kết luận về tương tác của người thật.

### 25/12/2026 · K04, K10 và K13 · 62476e6e

Trước sửa, ba cẩm nang cùng phần mở đầu chỉ còn một trên Khám phá. Cơ chế khử trùng cũ lấy 120 ký tự đầu. [Sau sửa](editions/report.json) hai hành trình được giữ, một bản trùng bị gộp. Thử riêng với một lượt phân phối cho mỗi bài phát hiện bài mới khác nội dung vẫn thừa hưởng lượt đã dùng khi trùng lời dẫn. [Kiểm tra hạn mức](trial/report.json) giữ số lượt khi sửa và đăng lại, cho bài khác cơ hội, kiểm cả dấu cũ trong kho giả lập. Dấu cũ chỉ dùng để đọc đối chiếu.

[Đo trước và sau](COST.md) với 48 và 80 văn bản sinh. Bỏ so sánh lặp trong cùng một lần sắp xếp và thoát sớm khi đủ mã trùng hoặc chắc chắn không đủ. Không truy vấn theo từng cặp. Có thể tắt chế độ mới và dùng lại M12 theo [hướng dẫn chạy](README.md). Tập chấm độc lập vẫn là 0/900. Các ca giả lập này không thay đổi số nhãn.

Lần chạy lại editions ở mốc 62476e6e từng dừng trước khi có đủ ba bản chiếu sau một lô. Lần đó chưa ghi vị trí từng việc. Bổ sung kiểm thử đăng năm bài đệm qua API, kiểm tra trực tiếp hàng chờ, thu kết quả tối đa ba lô kích thước 12, dừng nếu có retry, lỗi hoặc trì hoãn. Lượt mới quan sát 17 việc đến hạn, ba cẩm nang ở vị trí 15–17. Sau lô thứ hai cả ba có điểm hợp lệ và giao diện API trả hai lịch trình. [Nhật ký từng lô](editions/report.json). Thay đổi cách kiểm không đổi giới hạn của worker.

### 25/12/2026 · DISC-07, K02, K07, K18 · từ a2638fd2

Trước sửa, phiếu chỉ chọn tìm kiếm vẫn có thể tăng kết quả trang chính. Album khóa bìa và thẻ lặp làm sai mẫu số. [Bộ đo mới](LABELS.md) tách phạm vi, buộc cùng ứng viên, chỉ tính chênh lệch trên cặp đủ phiếu. Đã kiểm trường hợp ảnh WebP xuất lại PNG lọt qua mốc thời gian. Trước sửa chỉ loại hai trong ba bản trùng. Sau sửa loại cả ba dựa trên RGB và kích thước.

Phát hiện thay đổi kết quả tùy định dạng ảnh dù RGB giống nhau. [Trước](labels/norm-before.json) lệch 29/29, [sau](labels/norm-after.json) lệch 0/29. Đã kiểm [chuyển phiên bản](restore-rgb2/report.json) và [chi phí](COST.md). Tập 25 bài tạo được gói chấm ngoại tuyến và bảng xếp hạng M12, A, B cùng hai đối chứng. Kết quả [hồi quy](QA.md) đủ để thử kỹ thuật. Vẫn cần tập có quyền, người chấm độc lập, kiểm định theo từng lớp và đo ngoài thực địa trước khi kết luận. Không thay đổi bản M12 trên miền chính thức.

### 25/12/2026 · DISC-04, DISC-06 · K12, K17, K19, K21 · từ f215a312

Đã tái hiện ba sự cố bằng hai tiến trình Hono và đồng hồ giả lập. Mở trang hai ở tiến trình khác trả 409. Sau khi chia sẻ phiên, lượt đo đầu khi lạnh vẫn ghi nhận 6 truy vấn trong một đợt 8 yêu cầu. Đến 521 trang trong 15 phút, mốc 4.096 mã loại sớm 633/1.042 mã lấy mẫu. Đã sửa từng phần và đo lại [trước và sau](PARALLEL.md). Phiên thử hiện có thể chạy với `-Parallel`, giữ mặc định một tiến trình. Vẫn giới hạn trong nhóm tiến trình trên cùng máy.

Hai worker nhận cùng một bài, một bên xử lý ba ảnh trong một lần gọi CPU, một bên bỏ qua. [Bằng chứng cuối](parallel-final/report.json) gồm thu hồi bài, đổi người và bộ lọc, thử lại lượt xem, lưu và bỏ lưu. Xác minh một mã cũ sau 256 lần đọc trang. Không thay đổi hợp đồng API hay thêm bộ nhớ đệm ở dịch vụ ngoài. Dữ liệu ngoài thực địa, số mục chỉ mục quét thực tế và nhãn độc lập vẫn chưa có.

[Thử thêm giờ cao điểm](PARALLEL.md) với 5.209 trang sinh trong cửa sổ 15 phút. Cấu hình mặc định loại sớm 8.779/10.408 mã lấy mẫu. Thêm khả năng đặt riêng mức giữ mã trên máy. Cấu hình lớn đã thử giữ đủ các mã và 1.736 con trỏ còn hạn, sử dụng ít hơn 68,5% phần heap tăng thêm so với lưu đối tượng cùng sức chứa. [Đường API dung lượng lớn](parallel-large/report.json) cũng đạt 256 trang. Chạy thêm 11/11 ca cho ba tệp kiểm thử DISC bị ảnh hưởng, build và lint API đạt.

### 25/12/2026 · DISC-02, DISC-06, DISC-08 · K11, K12, K18, K22 · từ 73af9dc7

Phát hiện khi tắt phân phối, tài khoản được khóa nhưng không dọn dữ liệu Khám phá. Dọn định kỳ dừng sau lô đầu và bị cài đặt ngoài phạm vi chiếm chỗ. Ảnh phụ thay đổi hoặc chuyển sang Story vẫn còn ảnh hưởng thẻ. Quét xuôi không thấy nguồn đã xóa và từng xếp lại việc có ảnh không còn hợp lệ. Đã sửa, kiểm tra cả hai hướng trong lúc tắt rồi bật lại. [Các bước và giới hạn](RETENTION.md) · [kết quả hồi quy](QA.md) · [chi phí](COST.md).

Trong [lượt đầu](orphans-rebuild/report.json), dọn cả kết quả ảnh còn hợp lệ khi một ảnh phụ đổi. [Lượt cuối](orphans/report.json) chỉ giữ phần đo hai ảnh được phép, không còn thẻ có thể xem trong thời gian đợi. Tải ít hơn 282.986 byte so với dựng cả album. Đã chạy lại các ca privacy, retention, feedback, restore và orphans. Không đổi web hoặc API M12 trên miền chính thức. Tiếp theo cần tập mẫu được phép có nhãn độc lập, kiểm tra thời hạn nhật ký, chi phí truy vấn thật và đánh giá dài hạn khi được phép. Hiện vẫn 0/900 mẫu chấm độc lập.

### 25/12/2026 · DISC-04, DISC-06 · K05, K11–K15, K19, K21 · từ 91b729e5

[Đối chứng Hội An](COVERAGE.md) tái hiện việc bỏ sót trên cả năm đường khi thêm 64 hoặc 640 bài cùng đích khác. Đã giới hạn truy xuất theo nơi, địa bàn, chủ đề và hạn, chỉ tìm thêm một chủ đề còn thiếu trên trang chính. Đã loại trường hợp trạng thái eligible giữ được một thông báo chưa xác nhận hoặc hết hạn xác nhận. Cờ TRIPMATE_DISC_PARTITIONS=off quay về lấy ứng viên chung. Mức duyệt, điểm chất lượng và trọng số không đổi.

Đã kiểm phiên cũ, tài khoản tắt học, bài nhiều chặng, bấm mở đúng nguồn trên Edge và [hồi quy Hạ Long](coverage-related/report.json). Phát hiện phép gọi trực tiếp ở bài đo scale dùng mã người đọc khác trình tạo tài khoản, đã sửa và đo lại. [Bảng so sánh](COVERAGE.md) tách 220 lượt đối chứng, 1.024 lượt tải tuần tự và 256 lượt đồng thời. Thử chia sẻ thống kê nơi, giảm một truy vấn trống trên máy. Chưa biết số mục chỉ mục quét và chi phí thực. Chưa có nhãn độc lập hoặc đồng lưu được phép để kết luận về chất lượng bên ngoài bộ đối chứng. Không thay đổi dịch vụ thật.

Chạy lại các ca coverage, parallel, related, scale theo [README](README.md). Mốc tiếp theo cần đối chứng thêm với nhiều tác giả độc lập, nhiều bài phù hợp cùng vùng và tình huống dữ liệu phân bố lệch theo thời gian. Không hạ ngưỡng an toàn để lấp trang.

### 25/12/2026 · DISC-03, DISC-04 và DISC-06 · K11, K13, K19, K21 · từ 90cf687b

[Đối chứng Hạ Long](AUTHORS.md) phát hiện ba bài của ba tác giả mất khỏi bốn màn hình khi một người đăng nhiều hơn. Tái hiện cả lúc chặn người đó và lúc 64 bài thử hết hạn. Đã bổ sung truy vấn có giới hạn khi mẫu theo điểm bị một tác giả chiếm phần lớn, giữ ưu tiên chủ đề còn thiếu. Đã thử ẩn, hoàn tác sai và đúng mã, chuyển riêng tư, mở đúng bài trên Edge 390 px và [chạy lại Hội An](authors-coverage/report.json).

[Đồng thuận](authors-consent/report.json) phát hiện thao tác lưu từ trang chi tiết sau khi bật lại cá nhân hóa có thể dùng lượt mở trước đó để học. Đã gắn lượt mở với phiên bản hồ sơ, giữ sự kiện tổng hợp và chỉ cho học khi còn đồng ý đúng phiên bản. Đã chạy lại luồng bật tắt và lưu mới. Chạy lại các ca authors, feedback, parallel, scale và coverage theo [README](README.md). Bật `TRIPMATE_DISC_AUTHORS=off` để tắt riêng truy vấn lấy tác giả khác.

Cần kiểm tiếp trường hợp nhiều người cùng chiếm phần lớn danh sách và nhiều bài từ tác giả đứng đầu theo thứ tự mã. Chưa đo chi phí của chỉ mục trên hạ tầng thật. Chưa có nhãn độc lập. Toàn bộ thay đổi chỉ ở máy phát triển.

### 25/12/2026 · DISC-04 và DISC-06 · K11, K12, K13, K19, K21 · từ ecd46367

[Hồ sơ thử nhiều tác giả](GROUPS.md) tái hiện thiếu bài ở 24 tổ hợp. Đã sửa bước tìm bài ngoài nhóm hai hoặc ba tác giả, tách phạt lặp tác giả khỏi mức tương đồng nội dung và dùng lại kết quả kiểm chặn để bù thẻ trong cùng giao dịch. Mỗi lần đọc vẫn xác minh nguồn. [Đối chứng một người đăng nhiều](groups-single/report.json) vẫn giữ đủ ba bài đối chứng ở bốn màn hình sau khi chặn. Chạy lần lượt groups, authors, parallel theo [README](README.md). Không phát sinh dịch vụ trả phí, không phát hành.

Còn rủi ro về chi phí lọc OR khi mất cache và độ lệch theo thứ tự mã tác giả. Cần đánh giá bộ bài ngoài Hạ Long, phân bố chủ đề nhiều vùng và nhãn độc lập. Tỷ lệ xuất hiện trong dữ liệu sinh chỉ đo khả năng tiếp cận của bộ lấy mẫu.

### 25/12/2026 · DISC-04, DISC-06, DISC-08 · K11, K12, K13, K18, K19, K21, K22 · từ eb0a3e5a

[Đo truy vấn khi mất cache](LOOKUP.md) tái hiện chi phí lọc OR. Chọn cờ listed trên bản chiếu cùng truy vấn loại danh sách tác giả. Phương án lọc thêm điểm làm đổi 7 trong 8 ID của ca giới hạn. Giữ nguyên quy tắc điểm và kiểm quyền. Trên emulator ở Biển đảo, p95 hàm phục vụ trang giảm từ 377,12 xuống 157,13 ms, giữ số lượt đọc. Chỉ chọn các trường dùng để tính ứng viên, giảm 66,07% byte JSON trong mẫu 48 mục theo điểm.

Đã thử nâng cấp kho cũ và ngắt giữa các lô, kiểm hàng đợi, dữ liệu ảnh, thu hồi, nhiều tác giả và hai tiến trình. Dùng [cách nâng cấp](RETENTION.md) trước khi bật mặc định trên kho cũ. Lệnh chạy các ca lookup, groups, parallel, restore, orphans và consent theo [README](README.md). Còn thiếu đo chỉ mục thực tế và nhãn độc lập, không phát hành. Chưa có bằng chứng về chất lượng gợi ý ngoài ca thử.

### 25/12/2026 · DISC-07, DISC-08 · từ c2a6a511

[Đánh giá độ độc lập của bộ thử](ISOLATION.md) bổ sung nhận biết bản thu nhỏ, ảnh cắt, bài dài gần trùng và loại các nhóm xuyên mốc ngày. Đã sửa đếm phiếu, so danh sách và kiểm tra ảnh trên Edge. Khi chạy thử, danh mục thí điểm được đọc trước lúc thiết lập cấu hình. Đã chuyển bước nạp thư viện của demo xuống sau cấu hình. Chạy lại thành công với 15 nơi, 25 bài và mô hình CPU, không đổi thẻ và bìa của năm phương án. Dùng [hướng dẫn chấm](LABELS.md) khi có bộ được phép và người chấm độc lập. Hiện có 0/900 bài đủ nhãn độc lập. Cần kiểm tra thủ công ảnh bị cắt lệch, bài ngắn và các nhóm nghi ngờ.

Đã đọc hai trường release công khai từ web và API chính thức ngày 25/12. Cả hai khớp 74430604. Bản sau M12 giữ ở local, không push, không phát hành, không dùng dịch vụ trả phí.

### 25/12/2026 · DISC-02, DISC-04, DISC-05, DISC-06, DISC-08 · K13, K18 · từ a4189dc0

[Giãn thẻ khi ảnh bị cắt](CROPS.md) dùng lại dữ liệu đang giải mã và so trong bộ nhớ. Ba ca emulator crops, mixed, orphans theo [README](README.md) xác minh thứ tự, tính riêng tư, rút quyền, đổi ảnh và tái sử dụng bộ nhớ đệm. Trên 48 ứng viên sinh theo nhóm, số cặp cùng nguồn kề nhau giảm từ 36 còn 12. Biến thể thay tỉ lệ và ánh sáng còn bỏ sót 64/120 cặp. Không dùng tín hiệu này để loại bài. Tiếp tục cần ảnh hợp lệ khác nguồn, đánh giá theo vùng và nhãn người thật. Chưa phát hành, không mua dịch vụ.

### 25/12/2026 · DISC-04, DISC-06, DISC-08 · K19 · từ 21fb8c96

[Trải nghiệm liên quan](CONNECTIONS.md) dùng ảnh thu nhỏ công khai và khoảng cách giữa hai ghim. Chặn điểm xuất phát bị tắt, chỉ trả tiêu điểm cho thẻ còn quyền sau Quay lại. Chạy hai ca connections và related theo [hướng dẫn](README.md). Giữ kiểm thử tắt bằng -Economy, cơ chế rút phân phối và đối chứng quyền. Chưa có đủ hành vi độc lập đã đồng thuận để bật đồng lưu. Tiếp tục cần kiểm dữ liệu đủ quyền và nhãn độc lập. Web và API chính thức cùng trả mã M12 74430604 khi đối chiếu ngày 25/12. Không phát hành DISC, không push, không gọi dịch vụ tính phí.

### 25/12/2026 · DISC-02, DISC-03, DISC-04, DISC-06, DISC-07, DISC-08 · K10, K11 · từ 09838253

[Sửa tín hiệu từ nguồn ẩn và thử lưu chung](TOGETHER.md). Hai tài khoản thử qua API và Edge, đo lại trên 15 nơi và 6 kịch bản sinh. Kiểm định kỳ giúp khi tuyến ổn định nhưng còn rủi ro khi nhu cầu đổi đột ngột. Phần cặp lưu chung tách khỏi máy chủ. Để tái hiện, chạy hai ca together và feedback, đo bằng measure-together.mjs theo [hướng dẫn](README.md). Còn thiếu nguồn đồng thuận riêng, đánh giá người dùng và nhãn độc lập. Không dùng tài khoản thật, không push, không phát hành.

### 25/12/2026 · DISC-04, DISC-06, DISC-08 · K16, K19 · từ 37d3f6b7

[Lịch nháp từ điểm cùng nơi](SAVED-PLAN.md) có ở Khám phá, Trải nghiệm liên quan và Đã lưu. Chạy ca itinerary theo [hướng dẫn](README.md). Đã kiểm tra khi quay lại, bỏ lưu giữa chừng, hai điểm trùng, lỗi 403, thử lại cùng mã thao tác và so chi phí với chọn thủ công. Đối chiếu qua HTTPS, web và API chính thức cùng trả bản 74430604. Không phát hành DISC hoặc push. Còn thiếu đánh giá độc lập và số đo ngoài giả lập.

### 25/12/2026 · DISC-02, DISC-06, DISC-07, DISC-08 · K12, K18, K22 · từ bdde032b

[Đo 105 vị trí](LONG-ALBUM.md) với nhóm đã có từ gói kiểm trùng, chặn nguồn công khai sai cấu trúc, chạy lại ca oversized và orphans. Xét thêm khung thứ sáu có lợi khi mục tiêu là ảnh đơn duy nhất giữa nhiều lần lặp. Khi có nhiều ảnh đơn không liên quan, cách này có thể tệ hơn. Chỉ dùng năm khung trong bộ so sánh chính. Tiếp tục cần ảnh đủ quyền đa dạng hơn và nhãn độc lập về bìa. Không tăng giới hạn API, không phát hành.

### 25/12/2026 · DISC-03, DISC-05, DISC-06, DISC-07, DISC-08 · K10, K11, K12, K20, K21 · từ 0d39e4cb

[Đối chiếu trong lô, cảnh báo cho người duyệt và hẹn giờ](EXCHANGE.md). Chạy lại exchange với TRIPMATE_DISC_EXCHANGE bằng off và on, thêm wake, admin, privacy, feedback theo [hướng dẫn](README.md). Các bài có lưu qua lại vẫn giữ đủ số chuyển đổi. Phần thưởng vượt mức nền giảm một nửa trong ca thử bốn tài khoản. Chưa xử lý được nhóm tách lô và chưa có mẫu ngoài thực địa để đánh giá nhầm lẫn. Tiếp tục từ [bảng kiểm chứng](QA.md), ưu tiên ca món ăn có ghim xác thực và dữ liệu được phép cho chấm mù. Không push, không phát hành, không phát sinh phí dịch vụ mới.

### 25/12/2026 · DISC-02, DISC-03, DISC-04, DISC-08 · K06, K10 · từ 1af6d571

[Thử hai món có cùng lời giới thiệu](food-pin/report.json) qua ca composition theo [hướng dẫn](README.md). Bài Chợ Hội An mở đúng điểm, bài Huế giữ nguyên địa danh. Còn thiếu quán Huế đã được xác minh và dữ liệu độc lập. Chỉ thay kiểm thử và tài liệu. Đối chiếu lại hai mã phiên bản công khai của heytripmate.me và API đều là 74430604, /explore trả HTTP 200. Không đưa DISC lên máy chủ.

### 25/12/2026 · 16e81568 · Bàn giao DISC-01 đến DISC-08

Chủ dự án bỏ điều kiện 900 lượt chấm độc lập trong vòng này. [Hồ sơ](HANDOFF.md) và [ma trận](QA.md) tách bằng chứng kỹ thuật khỏi kết luận cần dữ liệu người thật. Khắc phục sai thứ tự, nơi bị ẩn và phản hồi cấu hình đến trễ ở bản xem trước. Kiểm lại [K20](finish/policy.json) với hai cấu hình, [K06](finish/market.json) với ghim Chợ Đông Ba tạm thời và [K21](finish/scale.json) với 1.024 lượt đọc, không suy luận lại. Hoàn tất dựng sạch, kiểm quyền và khôi phục. Không đẩy Git hoặc phát hành DISC. Nếu tiếp tục đánh giá ngoài máy, ưu tiên kiểm quyền và vòng đời dữ liệu, đo chất lượng theo nhóm có đồng thuận và xác định chi phí hạ tầng trước khi quyết định phát hành.
