# Nhật ký nghiệm thu DISC

[Chạy trên máy](README.md) · [Yêu cầu](GOAL.md) · [Phân tích](PROGRESS.md)

[Bản bàn giao 16e81568](HANDOFF.md) · Ngày 25/12/2026, chủ dự án bỏ yêu cầu 900 lượt chấm độc lập cho vòng này. Giữ nguyên các giới hạn về dữ liệu bên dưới. Cột trạng thái phản ánh cả mức kiểm chứng còn thiếu ngoài máy. Hồ sơ bàn giao tách riêng kết quả kỹ thuật trên emulator.

**Cách đọc** Đạt cục bộ nghĩa là đúng luồng và giới hạn đã ghi trong dữ liệu thử. Một phần nghĩa là còn thiếu dữ liệu đúng loại, đường đi hoặc điều kiện kiểm. Mọi kết quả chất lượng độc lập vẫn chờ tập chuẩn. Các ca không chạy trên người thật. Cột bằng chứng liên kết mã kiểm hoặc kết quả của từng lượt, không mặc định mọi lượt dùng cùng commit.

| Mã | Trạng thái | Đã đối chiếu và phần còn lại |
|---|---|---|
| DISC-01 | Đạt cục bộ | [Mốc gốc](baseline.json) và [kiến trúc](PROGRESS.md). Đã xác nhận M12. |
| DISC-02 | Một phần | [CPU thật](stable-warm.json), [bố cục](composition-rgb2/report.json), [xử lý](../../src/services/api/src/disc/worker.ts). Chân dung tổng hợp. Còn thiếu ảnh selfie thực địa và đối chứng dài hạn. |
| DISC-03 | Một phần | [Điểm và gỡ từng nguồn](SCORING.md), [phản hồi](feedback.json). Đã đo [phiên](feedback-final/report.json), [ý tưởng và lịch](tung/report.json), [copy và hủy](consent/report.json). Thiếu hiệu chỉnh độc lập, D7/D30 và phối hợp nhiều người. |
| DISC-04 | Một phần | [Màn hình](matrix/report.json), [liên quan](related/report.json), [hai trang](scale/report.json). Tìm kiếm và bản đồ tái sử dụng M12. [Đã kiểm ứng viên theo nơi và chủ đề](COVERAGE.md). [Ảnh tương tự và khoảng cách giữa ghim](CONNECTIONS.md). [Đã thử cặp lưu chung ngoại tuyến](TOGETHER.md). [Xếp thử chuyến đi](SAVED-PLAN.md). Thiếu dữ liệu có đồng thuận riêng và đánh giá độc lập. |
| DISC-05 | Một phần | [Quyền duyệt](admin/report.json), [chống lặp](trial/report.json), [phản hồi theo lô](EXCHANGE.md). Chưa chứng minh nhận diện nhóm phối hợp thật. |
| DISC-06 | Một phần | [Tài nguyên](COST.md), [ngân sách](limits.json). [Hai tiến trình](PARALLEL.md) dùng chung tập ứng viên. Thiếu hóa đơn, chỉ mục và lưu lượng thực tế. |
| DISC-07 | Một phần | [Chấm mù](LABELS.md), [Edge](labels/report.json), [25 bài đối chứng](labels/demo-report.json). 0 phiếu độc lập. Đã bỏ điều kiện 900 mẫu cho lần bàn giao kỹ thuật này. |
| DISC-08 | Một phần | [Đợt hồi quy](legacy-journeys.json), [preview](preview/report.json), [rollback](finish/restore.json) và [hồi quy cuối](finish/tests.json). Còn các giới hạn nêu dưới đây. |

## K01–K22

| Ca | Mức kiểm | Kết quả |
|---|---|---|
| K01 | Một phần | [Edge và mô hình thật](composition/report.json). Năm chân dung tổng hợp, gắn Đà Lạt, giả lập 500 tim và ba bình luận xã giao. Chỉ hiện trong Cộng đồng. Chưa có bộ selfie tự chụp đã đồng thuận. |
| K02 | Đạt cục bộ | [Tà Xùa](composition-rgb2/mountain.png) được nhận là cảnh có người, Q 69, vào nhóm thử Thiên nhiên. Không gán quan hệ cho người trong ảnh. Một ảnh, chưa kiểm album đủ các góc đường lên đồi. |
| K03 | Đạt cục bộ | [Bãi Sao](vision-rgb2/report.json) tác giả ít chữ và [đối chứng B](compare.json), không đánh dấu đã ghé. |
| K04 | Một phần | [Unit](../../src/services/api/test/disc.test.ts) và [so sánh](compare.json) chặn quảng cáo. [Ca bán tour và kháng nghị](marketing/report.json) đạt cho bài có ba ảnh trùng và cẩm nang lặp đoạn. [Cẩm nang trùng lời mở đầu](editions/report.json) và [chỉnh vài chữ](../../src/services/api/test/disc-text.test.ts). Chưa có tập sao chép đã xác minh. |
| K05 | Đạt cục bộ | [Cảnh báo](related/report.json) chỉ ở mục đúng nơi sau khi duyệt, [kiểm hạn](../../src/services/api/test/disc.test.ts). [Hội An khi có 640 bài nền](coverage/notice.png). |
| K06 | Đạt cục bộ | [Món ở Chợ Đông Ba](finish/hue.png) và [kết quả](finish/market.json). Cùng một ảnh và câu chữ, Q 67 khi chỉ có Huế, Q 75 khi tác giả chọn ghim chợ. Hai câu hỏi từ một người chỉ tính một lần. Mở đúng chợ, giữ nguyên giá trong lời tác giả, rút quyền có hiệu lực. Ghim chợ dùng trong emulator, chưa xác minh quầy cụ thể. [Đối chiếu với Hội An](food-pin/report.json). |
| K07 | Đạt cục bộ | [Hai chân dung tổng hợp, biển, quán, đồ uống](mixed-rgb2/report.json). [Mở ảnh thứ ba](mixed-rgb2/story.png), [Back](mixed/back.png) lệch 0 px, khóa lại bìa đầu dùng lại 5 ảnh. [Thu hồi khi đang xem](mixed/revoked.png) làm cả 5 ảnh mất quyền. |
| K08 | Đạt cục bộ | [Trả lời trên Edge](thread/linked.png), [về câu cha](thread/published.png), [chặn, xóa và câu cha ngoài mẫu](thread/report.json). [Đối chứng ý định](../../src/services/api/test/disc.test.ts). Chỉ hiện liên kết trong cùng trang đã kiểm quyền. |
| K09 | Đạt cục bộ | [Hai tập 10000 và 3000, 1/1](../../src/services/api/test/disc.test.ts), [vị trí và hoàn tác](../../src/services/api/test/disc-feedback.test.ts). Chưa có vị trí và xác suất chọn ngoài thực tế. |
| K10 | Một phần | [Đợt tăng tương tác và tác giả](../../src/services/api/test/disc-feedback.test.ts), [đăng lại](trial/report.json). Không dùng báo cáo đơn lẻ để kết tội. Có đối chứng [đợt lưu lặp ba ngày và hoàn tác](../../src/services/api/test/disc-feedback.test.ts). [Bốn tài khoản lưu qua lại, báo cáo dồn và bỏ lưu](EXCHANGE.md). Còn thiếu nhóm thực và nhãn xác minh. Một nhóm tách thành hai lô có thể bị bỏ sót. |
| K11 | Đạt cục bộ | [Tắt, bật và đặt lại](feedback.json), [ẩn trên hai phiên](matrix/report.json), [loại tín hiệu ẩn và hoàn tác](together/report.json), [chặn](admin/report.json), [dọn sau khi tắt cá nhân hóa](retention/report.json). |
| K12 | Một phần | [Worker hoàn thành muộn](vision-race.json), [gỡ giữa trang](scale/report.json), [ảnh nhỏ khi thu hồi](measure-b/report.json). Đã thử [xóa bài và cả 5 ảnh lúc đang đọc](album/report.json). [Dọn khi khóa tài khoản](privacy-rollback/report.json) và [kiểm ảnh phụ, bài đã xóa](orphans/report.json) trên emulator. Cần kiểm lưu giữ và dữ liệu lịch sử trước khi ra ngoài máy. |
| K13 | Đạt cục bộ | [15 bài cafe và 3 nguồn còn lại](../../src/services/api/test/disc-feedback.test.ts), [không lặp giữa trang](scale/report.json) và [tránh lặp ảnh danh mục với bìa album](examples-b/reader.png). |
| K14 | Đạt cục bộ | [Hai tài khoản](intent/report.json) tìm [Phú Quốc](intent/island.png) rồi chuyển sang [Hạ Long](intent/bay.png) ở phiên có sở thích. Từ khóa chỉ có hiệu lực trong tìm kiếm, không dùng để học lâu dài. [Suy giảm tín hiệu mở và lưu](../../src/services/api/test/disc-feedback.test.ts). |
| K15 | Đạt cục bộ trong phạm vi kế thừa | [5 ca M12](legacy-journeys.json) chạy lại, gồm điều hướng, Back và mật độ. Không dùng phân phối thật. |
| K16 | Đạt cục bộ qua UI và API | [Chọn Cà phê Tùng](tung/choice.png), [dấu lưu, ý tưởng, lịch, retry, hoàn tác](tung/report.json) và [copy guide](consent/report.json). Chọn trên web, phần ghi và xác minh qua API thử. Lưu địa điểm cha, giữ đúng mã lựa chọn Tùng và không gán tọa độ giả. [Hội An trên web](saved-plan/report.json) kiểm tra xem trước, bỏ lưu ở tab khác, tạo một chuyến và chặn thêm trùng. |
| K17 | Đạt cục bộ | [Ngưỡng, tranh suất cuối và lease](limits.json), [encoder lỗi](vision-race.json). |
| K18 | Một phần | [Tái sử dụng](album/report.json), [đổi phiên bản và chạy lại](restore-rgb2/report.json), [29 cặp ảnh](labels/norm-after.json), [ảnh giống và thay đại diện](../../src/services/api/test/disc-photos.test.ts), [chọn 5 vị trí trong 105](../../src/services/api/test/disc.test.ts). [Đo 105 vị trí và kiểm nguồn sai cấu trúc](LONG-ALBUM.md). Chưa có album 105 tệp khác nhau được chấm độc lập. Không gửi album dài qua hợp đồng bài thường. |
| K19 | Đạt cục bộ | [Qua hai tiến trình](parallel/report.json), [hai trang](scale/report.json), [bài mới](vision.json), [mở lại](album/report.json), [quay lại sau khi tác giả rút phân phối](connections-related/report.json). |
| K20 | Đạt cục bộ | [Quản trị](finish/admin.json), [so hai cấu hình](finish/policy.json) khớp 20/20 và 8/8 theo thứ tự, bỏ kết quả cũ đến muộn, [kiểm ngưỡng ghim bằng hai ảnh](exchange/admin.json). Chỉ tài khoản thử được chọn, kiểm 403, hết hạn ghim, hoàn tác và quyền nguồn. |
| K21 | Đạt cục bộ cho tải tuần tự và đồng thời | [256 trang trên hai tiến trình](PARALLEL.md) và [1.024 trang](finish/scale.json) với kho 64 và 640 bài sinh. [Ba chế độ](COST.md) gồm C chỉ mô phỏng. |
| K22 | Đạt cục bộ | [Ngắt giữa lô và phục hồi](restore/report.json) cùng nguồn, quyền, lịch, biên nhận và dấu lưu. [Kiểm khi dừng phân phối](RETENTION.md). |

## Điều kiện trước khi cân nhắc bật ngoài máy

Cần số liệu đánh giá độc lập theo lớp và điểm đến, thử đồng thời với nhiều nhóm máy chủ và hồ sơ độc lập, rà dọn sau xóa/thu hồi, kiểm chi phí thật theo gói và vùng được phép, kiểm quyền vận hành, giám sát, diễn tập quay lui trên môi trường được duyệt và quyết định phát hành riêng. Với số liệu hiện có chỉ kết luận được cơ chế hoạt động và lỗi đã quan sát. Không suy ra mức yêu thích, chi phí tiết kiệm thành tiền hoặc xu hướng từ mẫu giả lập.

## Hồi quy trên máy ngày 24/12/2026

- Mốc bbdd1639 chạy typecheck và lint thành công. Với Auth và Firestore Emulator, npm test qua 174 kiểm thử web, 8 kiểm thử Node của API, 157 kiểm thử Vitest API và đối chiếu gói hợp đồng. Sáu kiểm thử Node riêng cho chấm nhãn và chi phí cũng đạt. Dựng từ git archive trong thư mục tách biệt, npm ci ngoại tuyến, sinh lại OpenAPI cùng SHA-256 `213D3A5790A4BA519ED0778180DA849B7E7591ACC3C3A372B24FDB49BEF7DC3B`, build web và API thành công.
- Hồi quy Rules tách riêng trong đợt DISC. [Bộ nền](../../src/firebase/tests/rules.test.mjs) đạt 9 ca và [ma trận M5](../../src/scripts/check-m5-rules.mjs) hoàn tất 32 cặp tình huống và tài nguyên. Các bộ này kiểm quyền kế thừa. Luồng mới dùng API và kiểm quyền ở máy chủ, không cấp quyền ghi Firestore trực tiếp.
- Kiểm trên trình duyệt Edge thật với tài khoản và dữ liệu giả lập. Các cỡ màn hình do trình duyệt mô phỏng. Chưa thử trên điện thoại vật lý. Không dùng lượt mở tự động để đo tỷ lệ giữ chân.
- Mốc ứng dụng e85481c7 đã được dựng sạch lần nữa từ git archive, cùng SHA-256 OpenAPI sau khi sinh lại, build web và API thành công. Thay đổi so với mốc kiểm toàn bộ là bố cục thông báo nguồn hết khả dụng và phần chạy thử. [Thử lại mô hình](vision-final/report.json) nhận cảnh biển cho ảnh Bãi Sao, tái sử dụng ba ảnh không đổi và bỏ kết quả đến trễ sau đổi quyền. [A](preview/economy.json) và [B](preview/report.json) cùng cập nhật được bài qua hàng chờ cục bộ.

## Hồi quy trên máy ngày 25/12/2026

Mã ứng dụng 001a0004 trên Tripmate_beta2. Từ src, chạy `npm.cmd run typecheck`, `npm.cmd run lint`, `node --test scripts/disc/*.test.mjs`, kiểm 44 ảnh tĩnh bằng `node scripts/disc/catalog-covers.mjs`. Thành công, gồm 6 kiểm thử riêng về nhãn và máy tính chi phí. Bộ chuẩn chạy trong dự án giả lập với JDK 21, sau khi đặt đường dẫn của JDK ở đầu PATH.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
```

Đạt 174 kiểm thử web, 8 kiểm thử Node của API, 167 kiểm thử Vitest API và đồng bộ hợp đồng. Với mã đã commit, giải nén `git archive HEAD:src` vào thư mục trống riêng, cài bằng `npm.cmd ci --offline --no-audit --no-fund`, sinh lại bằng `npm.cmd run openapi --workspace services/api` và `npm.cmd run build`. Web và API thành công. SHA-256 hợp đồng trước và sau sinh lại giống nhau, `BF606BC52965D55AB40C43079C01A20539E0C67E925161D028A6D01B75C7DF68`.

Trong đợt này chạy lại riêng từng ca vision, marketing, restore, mixed, composition và preview với dữ liệu mẫu. Các lượt tách nhau, không cộng số kiểm tự động với số màn hình hay số nhãn đạt chất lượng. Bằng chứng các chặng trước giữ nguyên theo thời điểm chạy.

### Bổ sung tại 62476e6e

Kiểm tra lại trên mã có hỗ trợ trả lời, gom tương tác theo thời gian và so trùng lời bài. Dùng cùng lệnh và dự án demo như trên. Web đạt 174 ca trong 42 tệp. API đạt 8 ca Node và 171 ca Vitest trong 31 tệp. Đối chiếu hợp đồng thành công. Typecheck, lint và 6 ca công cụ ngoại tuyến đều qua. Dựng từ git archive trong thư mục trống riêng, npm ci ngoại tuyến, sinh OpenAPI, kiểm SHA-256 `727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6` không đổi, build web và API thành công. Đây là hợp đồng mới có parentId khi gửi và replyTo khi câu cha còn được thấy.

Kiểm riêng [trả lời với 3 tài khoản thử](thread/report.json), [giới hạn lượt thử và di chuyển phiên bản](trial/report.json) và [phân biệt nội dung](editions/report.json). Chạy bằng TRIPMATE_STAGE lần lượt là thread, trial và editions. [Đối chứng 48 và 80 văn bản sinh](editions/after.json) chạy riêng ở Node, không dùng người thật hoặc số tiền ước tính.

### 25/12/2026 · Sau a2638fd2

Cùng lệnh emulator ở trên, web 174/174, API Node 8/8 và Vitest 172/172, đối chiếu hợp đồng thành công. Thêm 14/14 ca bằng `node --experimental-strip-types --test scripts/disc/*.test.mjs`. Tổng 368 ca. Typecheck, lint, sinh lại OpenAPI cùng SHA-256 và build web, API trên thư mục làm việc đều thành công. Lần dựng mới từ thư mục trống gần nhất là mốc 62476e6e.

Đã chạy lại Edge trên Auth và Firestore Emulator cho [composition](composition-rgb2/report.json), [mixed](mixed-rgb2/report.json), [vision](vision-rgb2/report.json), [restore](restore-rgb2/report.json). [Bìa theo kết quả mới](mixed-rgb2/third.png) mở ảnh 3, Back lệch 0 px. [Quy trình chấm](LABELS.md) chỉ dùng tệp cục bộ. Chưa có dữ liệu để xác nhận chất lượng xếp hạng trong sử dụng thực tế.

[Demo hai hồ sơ và quản trị](preview-rgb2/report.json) với B đã chạy qua Edge. [Lưới người đọc](preview-rgb2/reader.png) hiển thị bìa 3/5. Bài có ở Cộng đồng trước phân tích, chân dung giữ phạm vi, ảnh núi và món có cơ hội thử. Khi chụp báo cáo, chưa có phiên đủ điều kiện ghi nhận chuyển đổi. Không suy ra tỷ lệ từ lượt chạy này.

### 25/12/2026 · Sau f215a312 · Phân trang và phản hồi khi chạy đồng thời

[Quy trình và kết quả](PARALLEL.md) · [Hai đầu đọc trên Edge](preview-parallel/report.json) · [Hai tiến trình Hono với cùng Auth và Firestore Emulator](parallel-final/report.json). Các ca đều dùng tài khoản thử. Trước sửa, mở trang hai ở tiến trình khác trả 409. Sau sửa, hai trang có 40 mã riêng biệt, đọc lại đúng thứ tự, từ chối con trỏ của người khác và khi thay bộ lọc. Tìm kiếm kiểm qua hai tiến trình. Kiểm thu hồi bài ở cả hai bên, gộp lượt xem, thêm và hủy lưu. Hai tiến trình nhận cùng một bài, chỉ một bên suy luận trên ba ảnh. Khi tổng hợp tải đọc không tính các thao tác ghi chủ đích này.

Bộ chuẩn Auth và Firestore Emulator đạt 174/174 web, 8/8 Node API và 180/180 Vitest API trong 33 tệp. Đối chiếu hợp đồng thành công. 14 kiểm thử công cụ ngoại tuyến đều qua. Sau khi bổ sung chế độ sức chứa cao, chạy riêng ba tệp về phân trang, phiên và bộ đệm, trong đó có một ca mới về lưu thứ tự khi tải gấp mười. Typecheck, lint, sinh OpenAPI cùng SHA-256 và build web, API đã qua trên thư mục làm việc. Không thay đổi Rules hay phát hành.

### 25/12/2026 · Sau 73af9dc7 · K11, K12, K18, K22

Bộ chuẩn trên Auth và Firestore Emulator qua 174 kiểm thử web trong 42 tệp, 8 kiểm thử Node của API, 184 kiểm thử Vitest API trong 33 tệp và đồng bộ hợp đồng. Ba kiểm thử thêm ở [disc-photos](../../src/services/api/test/disc-photos.test.ts) kiểm phạm vi tệp, đổi ảnh phụ và giới hạn số tham chiếu. Cùng 14 kiểm thử công cụ ngoại tuyến là 380 ca. Typecheck, lint, build trên thư mục làm việc và sinh lại OpenAPI đạt. SHA-256 OpenAPI vẫn là `727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6`. Kiểm riêng lại typecheck, lint DISC và build API sau khi tách phần ảnh được phép dùng lại.

- [Xóa tài khoản trong thời gian tắt](privacy-rollback/report.json) và [dọn theo hạn](retention/report.json) kiểm quyền, lặp yêu cầu, dữ liệu hết hạn và còn hạn. [Quy trình](RETENTION.md) ghi rõ trần lô và giới hạn của lần khởi động lại.
- [Phản hồi](feedback-retention/report.json) gộp đúng một lượt chuyển đổi khi vừa lưu vừa đưa vào chuyến, về 0 sau khi hoàn tác cả hai. Thử tắt học, đặt lại, ẩn chủ đề, thu hồi và dọn biên nhận.
- [Khôi phục](restore-retention/report.json) giữ lịch, dấu lưu và thứ tự ảnh, không có tác vụ trùng. Lượt sửa chữ không tải ảnh và không gọi mô hình thêm.
- [Lỗi trước sửa](orphans-before/report.json) và [đợt dọn đầu](orphans-rebuild/report.json) kiểm từ phiên có bộ đệm đến tìm kiếm. Các số SDK bên trong chỉ tính phần đối soát đã ghi trong [chi phí](COST.md).
- [Đợt kiểm cuối](orphans/report.json) chỉ còn hai kết quả ảnh có quyền. Thẻ biến mất trên hai phiên, tìm kiếm, trạng thái của chính tác giả và bảng quản trị. Kiểm tiếp bằng tiến trình CLI riêng khi tắt, từ chối tạo chỉ mục nếu cờ tắt, bật lại với cùng số đợt không tạo việc lặp. Dựng lại đúng một bài, không hồi sinh việc thiếu ảnh. Kết quả này giới hạn ở fixture có quyền trên Edge và emulator.

### 25/12/2026 · Sau 91b729e5 · Phân vùng theo nơi và sở thích

[Ma trận trước và sau](COVERAGE.md) gồm 5 ngữ cảnh với hai bài đích, ảnh Edge tại Hội An, kiểm hạn và thu hồi, bài nhiều chặng và tắt cá nhân hóa. [Hồi quy Hạ Long](coverage-related/report.json) qua đúng nguồn và phạm vi. Đã đo cả [hai tiến trình](coverage-parallel/report.json) và [đọc tuần tự](coverage-scale/report.json). Không đánh đồng số lượt đo với số người thẩm định độc lập.

Bộ chuẩn trên Auth và Firestore Emulator đạt 174/174 web, 8/8 Node API, 189/189 Vitest API trong 33 tệp và đồng bộ hợp đồng. Trong đó [8/8 kiểm thử bộ đệm](../../src/services/api/test/disc-pool.test.ts) gồm điều kiện xác nhận lưu ý, sở thích, giới hạn phân vùng và thời hạn chung. Thêm 14 kiểm thử công cụ ngoại tuyến, tổng 385. Đã đối chiếu 44 ảnh danh mục và kiểm tra xuất nhập phiếu trên Edge. Typecheck, lint, build thư mục làm việc và sinh OpenAPI giữ nguyên SHA-256. Các chỉ mục ghép trong tài liệu mới chỉ là đề xuất.

### 25/12/2026 · Sau 90cf687b · Nhiều tác giả, hạn phân phối và đồng thuận

[Đối chứng](AUTHORS.md) gồm 176 lượt theo bốn ngữ cảnh, trước và sau khi bổ sung tác giả khác. Đặt thời điểm bắt đầu thử lùi 8 ngày để tái hiện việc 64 bài hết hạn chiếm vị trí. Đã kiểm tra chặn, ẩn và hoàn tác, chuyển riêng tư, phân trang, mở đúng bài trên Edge. [Đối chứng 220 lượt Hội An](authors-coverage/report.json) vẫn qua đủ năm ngữ cảnh. [Ca lưu sau thay đổi thiết lập](authors-consent/report.json) kiểm khi tắt học, đặt lại và mở mới. Có [1.024 lượt tuần tự](authors-scale/report.json) và [256 lượt đồng thời](authors-parallel/report.json) trên emulator.

Bộ chuẩn chạy với Auth và Firestore emulator đạt 174 kiểm thử web, 8 Node API, 191 Vitest API trong 33 tệp và đồng bộ hợp đồng. Trong đó [10 ca bộ đệm](../../src/services/api/test/disc-pool.test.ts) kiểm thêm giới hạn theo nguồn, ngưỡng tác giả, khóa cache độc lập và thử lại sau lỗi. Cộng 14 kiểm thử công cụ ngoại tuyến là 387. Typecheck, lint và build trên thư mục làm việc đạt. Sinh lại OpenAPI giữ nguyên SHA-256 `727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6`. Không thay đổi Rules hoặc triển khai chỉ mục. Các ca mô phỏng không xác nhận chất lượng trên người dùng thật.

### 25/12/2026 · Sau ecd46367 · Nhiều tác giả tại Hạ Long

[Ba lỗi và số đo](GROUPS.md) gồm 528 lượt đối chứng theo cặp, tỷ lệ 3–1 và bộ ba, 24 tổ hợp trên kho 64 và 640 bài. Thử lại trang cũ khi chặn rồi bỏ chặn, thu hồi bài riêng tư và kiểm trên Edge 360 × 800. [Hồi quy một tác giả](groups-single/report.json) gồm 176 lượt, thử mã hoàn tác, mở bài qua Edge và kiểm hạn. [Hai tiến trình trước](groups-parallel-first/report.json) và [sau sửa lượt bù](groups-parallel/report.json) đều dùng chung một truy vấn loại ba tác giả giữa hai phiên và không đọc lại khi đảo thứ tự danh sách mã. Bài tải đồng thời riêng gồm 256 trang trong mỗi lần chạy, không gọi mô hình khi đọc, kiểm con trỏ khác chủ và khác bộ lọc.

Bộ chuẩn với Auth và Firestore emulator qua 174 kiểm thử web, 8 Node API, 194 Vitest API, kiểm tra đồng bộ hợp đồng. Cộng 14 kiểm thử công cụ ngoại tuyến là 390. [Ca K13](../../src/services/api/test/disc-feedback.test.ts) trước sửa có 2 tác giả ở 3 vị trí đầu, sau sửa có 3, vẫn loại người ẩn và không ưu tiên bài yếu. [Kiểm thử bộ đệm](../../src/services/api/test/disc-pool.test.ts) gồm tập tác giả đổi thứ tự, danh sách không hợp lệ, tác giả ít bài và bốn người chia đều. Đã chạy typecheck, lint, build, sinh OpenAPI không đổi. Đã chạy lại phần API và lint sau lần chỉnh quyền cuối. Không suy diễn kết quả về hiệu quả trên người đọc thật.

### 25/12/2026 · Sau eb0a3e5a · Truy vấn bổ sung và dữ liệu cũ

[So sánh trên cùng kho](LOOKUP.md) gồm 252 truy vấn tính giờ, 64 cặp gọi trang khi xóa cache, ca tám vị trí đầy và kiểm lượng dữ liệu gọn. [Hồi quy nhiều tác giả](lookup-groups/report.json) qua 528 lượt, so 24 tổ hợp và bốn kết quả sau chặn với [mốc trước](groups/report.json). [Hai tiến trình](lookup-parallel/report.json) phục vụ 256 trang, không thêm lần gọi mô hình hay ghi trên đường đọc. Khi đảo thứ tự mã tác giả, vẫn dùng chung một truy vấn bổ sung.

[Khôi phục](lookup-restore/report.json) kiểm bài ba ảnh, thời điểm đổi phiên bản xử lý, dấu lưu và lịch. [Thu hồi tệp và đối soát](lookup-orphans/report.json) kiểm mục bị xóa, đổi phạm vi, trả lại quyền, dùng lại ảnh hợp lệ và tiếp tục bằng CLI. [Hai ca mới](../../src/services/api/test/disc-pool.test.ts) kiểm tách cache theo cách lấy danh sách, trạng thái và kiểm duyệt độc lập với cờ.

Bộ chuẩn trên Auth và Firestore Emulator đạt 174 kiểm thử web trong 42 tệp, 8 Node API, 196 Vitest API trong 33 tệp và kiểm tra đồng bộ hợp đồng. Thêm 14 ca công cụ ngoại tuyến là 392. Typecheck, lint, build web và API, sinh lại OpenAPI giữ nguyên SHA-256 `727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6`. Không sửa Rules hay áp dụng chỉ mục lên hạ tầng thật.

### 25/12/2026 · Sau c2a6a511 · DISC-07, DISC-08

[Kiểm tra độc lập bộ thử](ISOLATION.md) phát hiện ảnh nén lại, bài gần trùng, cụm nối qua tác giả, khóa chia tập sai, phiếu chưa đủ điểm, danh sách lặp và điểm phụ thuộc thứ tự phiếu. Kiểm thử trước khi sửa tái hiện ảnh cắt giữa lọt sang giai đoạn khác, album chưa rõ quyền chọn bìa và phiếu cũ có điểm 99 vẫn mở được. Đạt 22/22 kiểm thử công cụ Node sau sửa.

[Edge 159](isolation/report.json) mở bản chấm đóng gói trên đĩa. Đọc đủ 25 bài với 35 lượt hiện ảnh từ 29 tệp, không gửi phiếu. Chặn ảnh khác cùng tên, ảnh lỗi, điểm sai, thiếu phạm vi, phiếu lặp và bảo vệ sửa đổi khi chuyển bài. Kiểm tra bố cục [320 px](isolation/mobile.png) và [1280 px](isolation/wide.png) trên máy tính, không có yêu cầu HTTP. [Chạy lại mô hình CPU](isolation/demo-report.json) cho cùng thứ tự và bìa ở cả năm cách xếp hạng. Mã nguồn web, API và Rules không đổi trong đợt này. Số liệu tích hợp ở mục trước thuộc đợt trước.

### 25/12/2026 · Sau a4189dc0 · DISC-02, DISC-04, DISC-05, DISC-06, DISC-08 · K13, K18

[Thử ảnh cắt](CROPS.md) gồm hai bộ biến thể cục bộ, ba tác giả qua API, rút quyền sau trang đầu, album năm ảnh và đối soát dữ liệu cũ. Trước khi sửa, kiểm thử cho thấy hai bản Tà Xùa vẫn đứng liền nhau. Lượt chạy đầu của ca rút quyền trả 422 do mã thao tác thử sai định dạng. Sửa mã thử theo hợp đồng 20 ký tự, chạy lại trọn ca trên emulator mới thành công. [Bộ 25 bài](isolation/demo-report.json) chạy lại bằng CPU, tệp tổng hợp giống hệt, SHA-256 73B7B2C6577A65B76A339CE33B566290C9C04EDC72B96CD7641692D9C5DEFE86.

Auth và Firestore Emulator chạy npm test đạt 174 kiểm thử web, 8 Node API, 199 Vitest API và kiểm đồng bộ hợp đồng. Thêm 22 ca ngoại tuyến, tổng 403. Typecheck và build API, lint toàn dự án và xuất lại OpenAPI đạt. SHA-256 OpenAPI vẫn là 727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6. Không sửa web, Rules hay chỉ mục đang chạy.

### 25/12/2026 · Sau 21fb8c96 · DISC-04, DISC-06, DISC-08 · K19

[Ca địa điểm](CONNECTIONS.md) tái hiện trước sửa lỗi trường hợp nơi tắt vẫn trả thẻ, Quay lại không yêu cầu dữ liệu mới và nhãn điều khiển tiếng Anh bị thiếu. Chạy lại [7 kích thước](connections/report.json) cùng [ca hai tài khoản](connections-related/report.json) trên giả lập. Tất cả ca trên đều qua. Chạy typecheck, lint, OpenAPI và build. Kiểm hợp đồng sync, 201 Vitest API và 8 Node qua bộ chuẩn, chạy lại web sau sửa nhãn đạt 176, thêm 22 kiểm thử ngoại tuyến. Kiểm lại disc-related và disc-pool sau bổ sung mốc khoảng cách. Hai bảng ảnh được tái lập. Chạy review-demo và đối chiếu độc lập đầu ra CLI trên 25 bài, năm thứ tự giữ nguyên, không có phiếu giả. Chưa đo chất lượng bằng người độc lập.

### 25/12/2026 · Sau 09838253 · DISC-02, DISC-03, DISC-04, DISC-06, DISC-07, DISC-08 · K10, K11

[Ẩn và hoàn tác trên hai tài khoản](together/report.json), [đối chiếu lệnh lưu](together-feedback/report.json) và [6 kịch bản mô phỏng](TOGETHER.md). Đã bắt lỗi tìm thêm bài từ chính nguồn bị ẩn, cặp vượt bộ lọc sau đợt dồn trong giờ và danh mục thí điểm nạp thiếu. Hai lần chạy cuối tái lập cùng chỉ số ở cả hai nhóm hạt giống với 15 nơi. Chạy typecheck API, lint, build, OpenAPI và sync. Đạt 176 web, 8 Node API, 202 Vitest API, 28 kiểm thử ngoại tuyến. Chạy lại review-demo 25 bài và so CLI, năm danh sách khớp, không có phiếu người chấm. Chưa có cơ sở để bật lọc cộng tác ngoài phép thử.

### 25/12/2026 · Sau 37d3f6b7 · DISC-04, DISC-06, DISC-08 · K16, K19

[Ca itinerary](SAVED-PLAN.md) và hồi quy connections trên Edge qua Auth và Firestore Emulator đều đạt. Sửa sau khi tái hiện mất chế độ Chọn nhiều, nhãn che ô chọn và lịch cũ vẫn cho gửi sau khi tab khác bỏ lưu. Đã chạy typecheck, lint, build web và API, sinh lại OpenAPI với SHA-256 727886F668F65CB95DC574C3F52FCBE38F1E3D294DD697AF4D08AB0075B36FC6. Đồng bộ hợp đồng đạt. Qua 178 kiểm thử web, 8 Node API, 202 Vitest API và 28 ca ngoại tuyến. Không đổi API, Rules hoặc chỉ mục.

### 25/12/2026 · Sau bdde032b · DISC-02, DISC-06, DISC-07, DISC-08 · K12, K18, K22

[Ca 105 vị trí](LONG-ALBUM.md) gồm kiểm cấu trúc nguồn trước và sau sửa, [4 kiểm thử chọn mẫu](../../src/scripts/disc/frames.test.mjs), 9.000 tình huống ngẫu nhiên và một lần kiểm bằng mô hình CPU trên 6 tệp. Hai ca oversized và orphans qua Auth và Firestore Emulator. npm test qua 178 web, 8 Node API, 203 Vitest API và đối chiếu hợp đồng. 32 ca ngoại tuyến qua. Typecheck và build API, lint toàn dự án và xuất OpenAPI đạt. Mã kiểm OpenAPI giữ nguyên như mốc trước. Dựng lại review-demo rồi chạy CLI trên cùng gói. Năm danh sách khớp và [báo cáo 25 mẫu](isolation/demo-report.json) giữ SHA-256 73B7B2C6577A65B76A339CE33B566290C9C04EDC72B96CD7641692D9C5DEFE86. Không phát sinh phiếu người chấm.

### 25/12/2026 · Sau 0d39e4cb · DISC-03, DISC-05, DISC-06, DISC-07, DISC-08 · K10, K11, K12, K20, K21

[Kiểm lượt lưu và báo cáo](EXCHANGE.md) với chốt đối chiếu tắt, bật, chạy lại và giữ nguyên vị trí để so từng bài. Ca wake, privacy, admin, feedback và preview có mô hình thật đều đạt trên emulator. Lần đầu chạy admin bắt được giả định sai về khả năng ghim ảnh hồ. Đã kiểm cả hai chiều bằng hai tệp ảnh thật. Kiểm trên Edge 320 px chữ 125% nền tối và 390 px, dùng bàn phím. Qua 178 kiểm thử web, 8 Node API, 209 Vitest API và 37 kiểm thử ngoại tuyến. Typecheck, lint, build và kiểm tra OpenAPI đạt. Hợp đồng thêm một đường dẫn, SHA-256 50B6BCCFFC96190D0CA98329033F04B4E731EBF96710786344733F693BE70AFB. Không sửa Rules, chỉ mục hoặc danh mục. Chưa kiểm định ngưỡng bằng nhãn độc lập.

### 25/12/2026 · Sau 1af6d571 · DISC-02, DISC-03, DISC-04, DISC-08 · K06, K10

Chạy ca [composition](../../src/scripts/disc/composition.mjs) trên Edge 390 px với Auth và Firestore Emulator, dùng mô hình CPU. [Báo cáo](food-pin/report.json) và [bài có ghim](food-pin/market.png) không tràn ngang. Hai tác giả thử, hai ảnh khác nhau, cùng câu “35k mà ngon hết nước chấm”, cùng một người khác hỏi địa chỉ. Hai bài cùng đủ điều kiện thử trong Ẩm thực. Lọc Huế chỉ thấy bún bò trong cặp này, lọc Hội An chỉ thấy cao lầu. Mỗi câu hỏi có ích được tính một lần. Đã mở từ kết quả Chợ Hội An đến bài rồi theo ghim sang chi tiết chợ. Đối chiếu toàn bộ phản hồi thông tin chợ trước và sau thấy giống nhau. Không tự sinh khoảng giá hoặc xác nhận đã ghé.

Tác giả thử chọn Chợ Hội An theo kịch bản. Giá và liên kết với chợ là dữ liệu giả lập. Không dùng làm thông tin quầy bán, giá thực tế hay vị trí chụp. Nguồn [bún bò](../../src/scripts/disc/fixtures/CREDITS.md) và [cao lầu](../../src/apps/web/public/assets/catalog/CREDITS.txt). Bún bò không có ghim quán vì hai địa điểm Huế trong danh mục là di tích. Hai bài khác cả ảnh và ghim nên không suy ra mức tăng điểm do riêng ghim từ 60 và 68 điểm.

### 25/12/2026 · Mã 16e81568 · Bàn giao trên máy

[Hồ sơ và kết luận](HANDOFF.md) · [Kết quả hồi quy](finish/tests.json) · [Quyền](../../src/firebase/tests/rules.test.mjs) · [Kiểm so sánh](../../src/scripts/disc/policy.mjs) · [Kiểm món có ghim](../../src/scripts/disc/market.mjs)

Đạt 444 kiểm thử tự động gồm 178 web, 8 Node API, 211 Vitest API, 37 ngoại tuyến và 10 Rules. 32 tổ hợp tài khoản và tài nguyên M5 được đối chiếu riêng. Ca Rules mới kiểm khách và thành viên đọc, liệt kê, tạo, sửa, xóa trực tiếp dữ liệu DISC ở 13 đường dẫn của máy chủ. Không đổi Rules và chỉ mục. Hai luồng demo, matrix, policy, market, admin, restore, coverage và scale được kiểm riêng. Kiểm công cụ chấm trên Edge, ảnh và liên kết danh mục, bảng tính chi phí, lint, typecheck, OpenAPI và build đều đạt.

Từ src với JDK 21, Node 24 và PowerShell 7, chạy tuần tự. Xem [các lệnh theo ca](README.md) và thay tên ca lần lượt. Hai lệnh demo cuối dùng thư mục gốc.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json --non-interactive "npm.cmd test"
node --experimental-strip-types --test scripts/disc/*.test.mjs
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json --non-interactive "node --experimental-strip-types scripts/check-m5-rules.mjs"
Push-Location firebase
try {
  node node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only firestore --config firebase.json --non-interactive "npm.cmd run test:rules"
} finally { Pop-Location }
Set-Location ..
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Smoke -Examples -Economy
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Smoke -Examples -Parallel
```

Lần dựng sạch đầu gọi git archive sai thư mục nên tệp trống. npm ci tìm ngược về src, cài lại thư viện và làm gián đoạn hai demo. Đã xác minh thư viện theo lockfile và chạy lại thành công cả [A](finish/economy.json) và [B](finish/vision.json). Không thay đổi tệp nguồn do sự cố. Lần dựng sạch đạt dùng `git -C .. archive --format=tar 16e81568:src` với tùy chọn --output từ src. Giải nén vào thư mục mới, kiểm package-lock.json, mã API, gói web và npm prefix trùng đích trước khi cài. Chạy npm ci --offline --no-audit --no-fund, npm run openapi --workspace services/api -- --check, npm run typecheck --workspace services/api, npm run lint, npm run build. OpenAPI SHA-256 `C4C7DA9EBA5BB484DDE0E91DCBBCBD08CF5FFEF18FA562CFFD7AF6CCD6AC9AD6`. npm có cảnh báo gói cũ và script cài đặt của @firebase/util, protobufjs. Không mở rộng quyền chạy script.
