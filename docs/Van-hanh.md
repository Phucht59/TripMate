# Vận hành TripMate

## Trước khi phát hành

1. Chạy [kiểm tra mã nguồn và bộ giả lập](../src/README.md). Tách cấu hình thử và cấu hình thật. Để khóa, phiên đăng nhập, bản xuất cá nhân và cấu hình của từng máy ở ngoài Git.
2. So sánh hợp đồng [OpenAPI](../src/packages/api-contract/openapi.json) với thay đổi trên web và máy chủ. Kiểm tra luật truy cập, chỉ mục đang dùng và tình trạng dữ liệu cần chuyển đổi trước khi bật tính năng mới.
3. Lưu mã bản web, bản API, cấu hình và điểm có thể quay lại. Dùng mã Git đầy đủ cho `TRIPMATE_RELEASE`. Các tệp đầu ra nằm trong `src/.local/launch`. Chọn cùng môi trường khi đóng gói API và web.

| Thành phần | Công cụ và lưu ý |
| --- | --- |
| API Hono trên Vercel | [package-authority.mjs](../src/scripts/package-authority.mjs) đóng gói cả chỉ mục địa danh. Với chế độ Khám phá thông minh, kiểm tra cả mô hình, thông báo bản quyền và tác vụ bảo trì. |
| Web trên Firebase Hosting | [build-online-release.mjs](../src/scripts/build-online-release.mjs) kiểm tra chính sách tải tài nguyên của môi trường đích. Kiểm tra cờ bật tính năng, tên miền API và dự án Firebase trước khi phát hành. |
| Dữ liệu | Firestore lưu nghiệp vụ. Firebase Auth quản lý danh tính. Kho ảnh riêng dùng Supabase. [Nguồn danh mục thế giới](../src/data/world/README.md) tách biệt với dữ liệu người dùng. |

## Kiểm thử trước phát hành

[GitHub Actions](../.github/workflows/regression.yml) kiểm tra mỗi lần đẩy mã lên `Tripmate_beta2` hoặc `main`, khi mở đề nghị hợp nhất vào hai nhánh này và khi chạy thủ công. Chọn lần chạy ứng với mã Git sắp phát hành. Quy trình cài các gói theo tệp khóa, kiểm tra mã, kiểu dữ liệu, OpenAPI, chạy bộ kiểm thử và dựng ứng dụng. Việc đưa bản dựng lên tên miền được thực hiện riêng.

Trên Windows, từ thư mục `src`, chạy `./scripts/tm94/regression.ps1` trong PowerShell 7 với Node 24 và JDK 21. Cả máy cá nhân lẫn GitHub dùng dự án giả lập `demo-tripmate-foundation`. Bước [xác minh](../src/scripts/tm94/verify-emulators.mjs) kiểm tra tên dự án và thực hiện thao tác đọc tại Auth cổng 19829 và Firestore cổng 19830 trên máy cục bộ. Nếu một dịch vụ chưa hoạt động, lệnh dừng để tránh bỏ qua bài kiểm thử. Không cần nạp khóa dịch vụ, mã đăng nhập Firebase hoặc dữ liệu từ tên miền chính.

### Kiểm tra gói API phục vụ ảnh bảng tin

Sau khi đóng gói, chạy [bài thử trên chính tệp phát hành](../src/scripts/check-packaged-feed.mjs) từ `src` với Auth và Firestore giả lập trống. Đặt `TRIPMATE_RUN_KIND=canonical-ephemeral`, dùng JDK 21 và thay `prod` bằng `stg` nếu kiểm tra gói thử nghiệm.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --only auth,firestore --project demo-tripmate-foundation --config firebase/afterglow-social-emulator.json "node scripts/check-packaged-feed.mjs prod"
```

Kiểm tra ảnh đi kèm trùng từng byte với ảnh đọc riêng, quyền sau khi thu hẹp phạm vi bài, thành viên bị khóa và lặp thao tác thích. Giả lập dùng gRPC. Trước khi chuyển tên miền, kiểm tra thêm yêu cầu đọc công khai trên bản chờ phát hành để xác minh kết nối REST với danh tính máy chủ thật. Nếu lỗi, giữ phiên bản đang chạy. Đặt `TRIPMATE_PACK_SDK=off` **khi đóng gói lại** để dùng cách nạp thư viện cũ. Nếu đã chuyển tên miền, có thể đưa bản API đã xác minh trước đó trở lại. Không cần thay đổi dữ liệu.

Khi mở Cộng đồng, nếu quá 160 ms mà bộ nhớ đệm vùng chưa trả lời, API bắt đầu đọc kho gốc. Bản ảnh hợp lệ từ vùng vẫn có thể về trước. API chỉ dùng một nguồn và kiểm tra lại quyền, trạng thái bài và định danh ảnh trước khi gửi. Một lượt đọc kho gốc đã bắt đầu có thể tiếp tục phục vụ yêu cầu khác. Không kéo dài thời hạn lưu ảnh.

Với ảnh đầu thuộc kho biên tập có giấy phép, có thể tải trước bản mã hóa trên trang Cộng đồng. Khi kiểm tra bản API chờ phát hành, lấy phản hồi khách của `GET /v1/community?mode=for-you` với `Accept: application/vnd.tripmate.feed-photo;album=first;cover=seal`. Nếu dòng thứ hai là `sealed N` hoặc `sealed@I N`, lưu nguyên phản hồi trong thư mục cục bộ riêng và đặt `TRIPMATE_COVER_FRAME` trỏ đến tệp này khi dựng bản web cùng phiên bản. Chỉ phần bản mã được đóng gói. Nếu bài hoặc phiên bản thay đổi, API gửi ảnh đang được phép xem theo cách thông thường. Bỏ biến này khi dựng web để ngừng tải trước. Có thể đặt `TRIPMATE_EDITORIAL_COVER=off` trên API để dừng cấp khóa.

Trình duyệt chỉ nhận khóa của đúng ảnh đã qua kiểm tra quyền và trạng thái bài. Ảnh cá nhân, bài trong nhóm và ảnh gốc không được đóng gói. Kiểm tra ảnh hiển thị trùng từng byte với ảnh bảng tin thường, kể cả khi chặn tệp `edition-*.bin`. Nếu ảnh đầu đã đổi, dựng lại bản web bằng phản hồi mới hoặc bỏ tệp cũ để tránh tải dư.

Trong thống kê `ops.window`, `covers.lateHits` là phần của `covers.hits` về sau mốc 160 ms nhưng trước kho gốc. Các cửa sổ cũ thiếu trường này chưa đo được hiện tượng đó. Để trở về cách chờ cũ, đặt `TRIPMATE_FAST_COVER=off` khi phát hành lại API. Cờ này đồng thời khôi phục thời hạn vùng sáu phút và tắt chuẩn bị ảnh khi đăng. Muốn chỉ lùi phần xử lý lượt đọc chậm, dùng lại bản API liền trước.

Khi khách quay lại `/community`, web có thể bắt đầu lấy bảng tin công khai nếu kho phiên Firebase phiên bản 1 còn trống và trình duyệt chỉ lưu lựa chọn ngôn ngữ hoặc giao diện. Web chỉ đếm bản ghi trong giao dịch đọc. Nếu kho có dữ liệu, có kho lạ, bị chặn, đang nâng cấp hoặc chưa rõ trạng thái, ứng dụng chờ Firebase xác nhận phiên. Yêu cầu sớm không mang thông tin đăng nhập. Chỉ phiên khách hiện hành được nhận kết quả.

Từ `src`, chạy `node scripts/check-community-start.mjs` để thử với kho tạm của Edge và WebKit. Khi cần quay lại điều kiện cũ, đặt `TRIPMATE_RETURNING_GUEST=off` lúc dựng lại web. Lượt mở trong hồ sơ mới vẫn được tải sớm. Không cần đổi API hay xóa dữ liệu trình duyệt.

### Bộ nhật ký của ban biên tập

Tài khoản nhân vật có mã dành riêng cho TripMate, tắt đăng nhập và ghi rõ nguồn biên soạn trong hồ sơ. Bài và bình luận dùng cùng quy tắc hiển thị với bài công khai. Các lượt thích và quan hệ theo dõi trong câu chuyện nằm tại `beta2EditorialSeries/{series}/characters`. Không cộng chúng vào lượt tương tác của thành viên, không gửi thông báo và không dùng chúng làm tín hiệu đề xuất. Lịch trình riêng được giữ nguyên quyền truy cập. Chỉ cẩm nang và tuyến đã công bố hiển thị cho khách.

Tệp gốc WebP kèm thông tin tác giả, giấy phép và chỉnh sửa nằm trong `beta2EditorialFiles`. Bảng tin chỉ đọc thông tin mô tả tại `beta2Media`. API kiểm tra quyền xem bài, tác giả biên tập, mã bộ nhật ký, mã bài, kích thước và nội dung tệp trước khi trả ảnh. Ảnh thành viên tiếp tục dùng kho Supabase. Không mở quyền đọc trực tiếp kho gốc cho trình duyệt.

Mỗi đợt nhập ghi biên nhận cùng danh sách đường dẫn tại `beta2EditorialSeries/{series}/imports`. Khi đối soát, kiểm tra mã đợt nhập và thời điểm cập nhật. Giữ lại mọi thay đổi của thành viên phát sinh sau xuất bản. Nếu cần gỡ bài, ẩn bài trước, thu hồi ảnh và kiểm tra lại quyền đọc qua API.

### Địa điểm đính kèm bảng tin

Cộng đồng yêu cầu `GET /v1/places` với `Accept: application/vnd.tripmate.feed-places+json` ở mức ưu tiên thấp. Tối đa 256 điểm được trả trong một lượt theo đúng thứ tự danh mục. Giữ đủ tên để phân biệt điểm trùng tên. Tìm kiếm, bản đồ và thông tin chi tiết vẫn lấy dữ liệu đầy đủ. Hai dạng phản hồi có vùng nhớ riêng trong trình duyệt.

Khi có bộ lọc, con trỏ, danh mục lớn hơn giới hạn hoặc máy chủ cũ, web đọc tiếp theo `nextCursor`. Có thể quay lại phiên bản web hoặc API trước đó độc lập. Kiểm tra bằng `test/feed-places.test.ts` ở API và `src/lib/feedPlaces.test.ts` ở web. Khi đo ảnh đầu tiên, kiểm tra riêng số lần tải danh mục, dung lượng truyền và thời điểm ảnh xuất hiện.

### Chữ ở cột gợi ý Cộng đồng

Tệp Newsreader WOFF2 giữ toàn bộ 564 ký tự, trục kích thước quang học và dải độ đậm 400–800. Các độ đậm 200–399 và trình duyệt thiếu WOFF2 dùng tệp TTF gốc. Giữ cả hai tệp cùng giấy phép OFL.

Nếu đổi tệp gốc, chạy `python scripts/newsreader.py` từ `src` với fontTools 4.69.1 và Brotli 1.2.1. Công cụ kiểm tra các trục biến thiên và đối chiếu bảng ký tự. Không cần Python khi dựng ứng dụng từ các tệp đã lưu.

Kiểm tra bằng `TRIPMATE_TM94=lead-cover` trong đợt `preview-smoke`. Xác nhận đúng hình, chữ trên cột gợi ý và chỉ một tệp phông được tải ở 1440 px.

### Companion và bảng tin

Bản `prod` có `TRIPMATE_DISC_RELEASE=smart` bật Companion trên web và API. Web chỉ bật với đúng cặp dự án và API chính. Máy chủ kiểm tra môi trường Vercel, dự án, kho ảnh và quyền của thành viên. Chế độ kiểm thử cục bộ được mô tả trong [hướng dẫn Companion](../src/scripts/tm94/companion.md). Bộ đếm thao tác thử nghiệm không hoạt động trên web chính. Phần trợ giúp chi phí chỉ hướng dẫn và cho phép sao chép.

1. Dùng cùng mã Git cho hai bản dựng. Kiểm tra mã Rust của bảng tin bằng `node scripts/build-community-order.mjs --check` và chạy [bộ kiểm thử ảnh](../src/scripts/check-packaged-feed.mjs) với gói API mới trên giả lập.
2. Đưa API lên trước. Kiểm tra `/api/health` với đúng phiên bản và `checks.companion` bằng `true`. Khách chưa đăng nhập phải bị từ chối khi đọc tùy chọn ngày trong chuyến. Kiểm tra ảnh đầu bảng tin rồi mới chuyển web. Đối chiếu mã ở `/release.json` với API.
3. Khi cần tắt, đặt `TRIPMATE_COMPANION=off` khi đóng gói cả web lẫn API, dựng lại và kiểm tra hai bản. Có thể tắt riêng API trong cấu hình chạy của Vercel rồi triển khai lại. Để quay lại phiên bản trước, khôi phục hai bản đã lưu. Giữ nguyên tùy chọn cá nhân. Không xóa lịch hoặc dữ liệu nhóm.

### Bảng tin và lịch nháp

- Bảng tin đề xuất cho khách đọc 4 bài gốc trước. Nếu thiếu ảnh gắn địa điểm, máy chủ mở rộng dần đến 8, 16 hoặc 24 bài. Những trang sau dùng 8 bài. Khi người đọc tới gần cuối trang đầu ngắn, trình duyệt tự lấy thêm một trang. Dùng đúng con trỏ máy chủ trả về, kể cả khi bài đã bị gỡ.
- Với thành viên, mỗi trang đề xuất giữ 24 bài gốc để xếp hạng theo sở thích. Máy chủ đọc thêm một hồ sơ của người đang xem cho cả yêu cầu, kể cả khi khôi phục nhiều trang. Số lượt đọc còn phụ thuộc vào tác giả, ảnh và các kiểm tra quyền. Xem [bài thử phân trang](../src/services/api/test/community-read-budget.test.ts).
- Lượt mở kèm hồ sơ dùng lại hồ sơ vừa đọc trong cùng yêu cầu. Với các lượt chặn từ tác giả, API truy vấn theo tối đa 30 đường dẫn đầy đủ mỗi lần và dừng nếu truy vấn lỗi. Đặt `TRIPMATE_INCOMING_BLOCK_BATCH=off` trên API để quay lại kiểm tra từng tài liệu. So sánh cả thứ tự bài và các tác giả bị chặn theo hai chiều khi thay đổi cách đọc.
- Đặt `TRIPMATE_COMPACT_FEED=off` trên API để quay lại kích thước cũ (8, 16 hoặc 24 bài cho khách). `TRIPMATE_COMMUNITY_HEAD=off` tắt mở rộng và ưu tiên sở thích mới, khách luôn nhận tối đa 8 bài mỗi trang.
- API mới nhận thêm `postPlaces.addedPlaceId`. Cần cập nhật API trước web. Máy chủ kiểm tra lại quyền đọc bài gốc khi tạo chuyến. Bài công khai ngoài nhóm có đúng một điểm được ghép thêm một điểm khác cùng khu vực từ danh mục. Thử đảo thứ tự hai điểm, đăng nhập, tạo chuyến và kiểm tra lại lịch. Bài gốc phải giữ nguyên.
- Thống kê hoạt động là tùy chọn cục bộ. Số ngày có thao tác trong 30 ngày gần nhất khác tỷ lệ người quay lại sau 30 ngày. Không dùng tài khoản thử cho số liệu người dùng thực.
- Với gợi ý cuối tuần, khoảng cách là đường thẳng. Phương tiện và số ngày chỉ ảnh hưởng thứ tự trong bán kính đã chọn. Chỉ xem chi phí đã có nguồn hoặc được người dùng nhập là phần đã tính.

## Theo dõi hiệu năng và mức sử dụng

API ghi sự kiện `ops.window` vào nhật ký hiện có khi một tiến trình xử lý đủ 256 yêu cầu hoặc có hoạt động sau 60 giây kể từ lần ghi trước. Chỉ số theo nhóm chức năng không chứa URL, mã tài khoản, mã yêu cầu hay nội dung. Hệ thống không ghi thêm tài liệu Firestore cho thống kê này. Đặt `TRIPMATE_OPS=off` để tắt. Một tiến trình kết thúc sớm có thể mất phần đang đếm, vì vậy cần báo kèm số cửa sổ và số yêu cầu quan sát được.

Chọn cùng phiên bản, khoảng thời gian và loại môi trường khi xuất nhật ký. Giữ tệp JSON từng dòng tại máy riêng trong `src/.local`. Chạy từ `src` để tổng hợp dữ liệu mà không in các dòng gốc.

```powershell
Get-Content -LiteralPath .local/ops.jsonl | node services/api/ops-summary.ts
```

[Công cụ tổng hợp](../src/services/api/ops-summary.ts) nhận trực tiếp mỗi sự kiện hoặc trường `message` chứa chuỗi JSON. Công cụ trả mã lỗi nếu không tìm được cửa sổ hợp lệ hoặc phát hiện cửa sổ sai cấu trúc. So sánh các nhóm có tải tương tự giữa hai lần phát hành.

| Chỉ số | Cách đọc |
| --- | --- |
| `http` | `errors` đếm lỗi 5xx, `rejected` đếm 4xx, `limited` là số 429 trong nhóm 4xx. P50 và P95 là cận theo nhóm thời gian xử lý API. Tốc độ hiển thị toàn trang cần đo bằng trình duyệt. |
| `pages` | Số đợt đọc, số tham chiếu yêu cầu và số lần dùng lại kết quả trong cùng một trình đọc. Theo dõi thay đổi theo mỗi yêu cầu, sau đó đối chiếu bảng sử dụng Firestore vì còn truy vấn khác, lần thử lại và chi phí chỉ mục. |
| `pool` | Tỷ lệ dùng lại nguồn ứng viên Khám phá, số truy vấn lấy ứng viên, số bản ghi trả về và số lượt phải dùng nguồn dự phòng. Hai cấu hình chỉ khác trọng số xếp hạng có thể dùng chung ứng viên. Quyền xem và thứ tự cá nhân vẫn được xét riêng. |
| `jobs` | Theo dõi các đợt xử lý, ảnh nhận dạng, byte tải về, khung ảnh dùng lại, yêu cầu gộp, việc trì hoãn và lỗi đánh thức. Nếu số lỗi tăng, kiểm tra thêm `discovery.batch` và tuổi hàng đợi trước khi chạy bảo trì. |

Các lần đăng liên tiếp trên cùng tiến trình được gộp vào tối đa hai lượt xử lý trong một đợt. Tác vụ còn lại giữ nguyên trong Firestore. Khi lần đánh thức tự động thất bại, tiến trình có thể thử lại sau 30 giây nếu có lượt truy cập mới và chưa có tiến trình khác nhận việc. Mốc hoàn tất quét dữ liệu cũ được nhớ tối đa một giờ trên mỗi tiến trình. Bảo trì theo lịch và thao tác bảo trì có quyền quản trị luôn kiểm tra lại mốc.

## Hạn mức đọc Firestore

Từ thư mục `src`, dùng `npm run quota:check -- --live-firestore` trước khi kiểm tra tên miền chính. Công cụ dùng phiên Firebase CLI có quyền đọc Cloud Monitoring của dự án chính. Kết quả ước tính số tài liệu đã đọc, ghi và xóa kể từ nửa đêm theo giờ Thái Bình Dương. Số liệu có độ trễ và có thể khác số tính phí. Mã thoát 2 cảnh báo khi chỉ số đạt 70% hạn mức miễn phí. Xem [hạn mức và giờ đặt lại](https://firebase.google.com/docs/firestore/pricing).

Khi gần hết hạn mức, ưu tiên kiểm thử trên bộ giả lập. Khi dịch vụ trả mã 8, API tạm ngừng đọc lại danh sách tương ứng trong tối đa 30 giây trên từng tiến trình. Mốc này là khoảng chờ giữa các lần thử. Nếu hạn mức ngày đã cạn, cần đợi kỳ tiếp theo và kiểm tra lại bằng một lượt mở bảng tin. Trong lúc gián đoạn, web có lịch mẫu từ bộ địa điểm đi kèm. Không dùng bản sao dữ liệu cá nhân hay tự phát lại thao tác ghi.

Lệnh trên cũng tách lượt đọc trúng tài liệu (`LOOKUP`), lượt tìm không thấy (`NOT_FOUND`) và kết quả truy vấn (`QUERY`). Tổng đã bao gồm cả lượt tìm không thấy. Không suy ra chi phí từng trang từ số lần gọi API. Một lần mở trang có thể gọi nhiều API, đọc thêm qua bộ lắng nghe và kích hoạt xử lý nền.

Để so sánh trên bộ giả lập, chạy `./scripts/tm94/regression.ps1`. Bộ `list-reader.emulator.test.ts` kiểm tra kết quả với cả hai cách đọc, gồm chặn hai chiều, tài khoản ngừng hoạt động, tài liệu khác chuyến có cùng tên, thay đổi quyền phân phối, phân trang và hàng đợi quản trị.

- Máy chủ gộp tối đa 30 đường dẫn chính xác trong từng lượt xử lý. Chỉ xác nhận cả nhóm khi số tài khoản đang hoạt động khớp đủ. Nếu có ngoại lệ, kiểm tra lại nhóm nhỏ hơn hoặc từng tài liệu. Không coi lỗi truy vấn là được phép truy cập.
- Tìm bài chỉ nhớ mã bài từng công khai trong tối đa hai phút. Mỗi lần dùng lại đều xác minh số lượng và quyền phân phối hiện tại trong cùng giao dịch. Khi tập bài thay đổi, đọc lại trang theo cách cũ. Dữ liệu hồ sơ, quyền, điểm xếp hạng và ảnh không nằm trong gợi ý này.
- Nếu cần quay lại đường đọc trước, đặt `TRIPMATE_LIST_READS=off` cho API rồi phát hành lại. Không cần sửa dữ liệu hay chỉ mục. Giữ kiểm tra quyền sau khi chờ tải ảnh ở cả hai chế độ.
- Bảng tin chỉ dùng tên hiển thị và tên tài khoản từng công khai làm gợi ý tối đa hai phút. Mỗi lần hiển thị đều đối chiếu đúng từng cặp với dữ liệu hiện tại. Kiểm tra ảnh gắn với bài và trạng thái thu hồi cùng một thời điểm. Tắt riêng bước gộp kiểm tra ảnh bằng `TRIPMATE_MEDIA_PROOFS=off` hoặc tắt cả hai bằng `TRIPMATE_LIST_PROOFS=off`.
- Đã lưu và Tin nhắn mở trước một phần danh sách. Cuộn hoặc lọc sẽ gọi trang tiếp theo. Đặt `TRIPMATE_LIST_HEAD=off` để trả ngay trang đủ như cũ. Đặt `TRIPMATE_PREVIEW_BATCH=off` để trình duyệt tải riêng từng ảnh Đã lưu thay vì gộp tối đa sáu ảnh. Các cờ này áp dụng ở API sau khi phát hành lại.
- Khi cuộn, API có thể nhớ địa chỉ mục đã lưu trong 90 giây và mã phòng cuối danh sách trong 120 giây, riêng từng tài khoản. Trước khi dùng lại, API đối chiếu cả số lượng và từng khóa trong cùng giao dịch. Nếu danh sách thay đổi hoặc thiếu chỉ mục, API đọc lại trang. Mỗi mục vẫn được kiểm tra quyền hiện tại.
- Khi tải tin nhắn cũ, API gộp kiểm tra chặn hai chiều trong cùng giao dịch và đối chiếu lại tên người gửi trong nhóm. Nội dung tin và quyết định cấp quyền không được dùng lại giữa hai trang. Cờ `TRIPMATE_SCROLL_READS=off` cũng tắt hai tối ưu này.
- Bảng tin có thể trả kèm trạng thái đã lưu của người xem. Ảnh xem trước được gộp theo nhóm tối đa sáu ảnh và kiểm tra lại sau khi tải. Để tắt riêng tối ưu phía máy chủ khi cuộn, đặt `TRIPMATE_SCROLL_READS=off` và phát hành lại API. Để tách cả nhóm tải ảnh, đặt thêm `TRIPMATE_PREVIEW_BATCH=off`. Khi so sánh, ghi riêng lượt mở, lượt cuộn, số ảnh hiển thị và lượt quay lại cùng danh sách.
- Khi đo, tách lượt mở đầu khỏi thao tác cuộn hết cùng số mục. So cùng tài khoản, thứ tự kết quả và trạng thái máy chủ. Số đếm trong giả lập không thay thế số liệu tính phí của Firestore.

## Trải nghiệm người dùng

Trong thư mục `src`, chạy `./scripts/tm94/check.ps1 -Suite release` để kiểm tra Cộng đồng và Cài đặt với khách và thành viên trên bộ giả lập. TripMate không mời người dùng chấm điểm ứng dụng. Học sở thích trong Cộng đồng vẫn là tùy chọn riêng, mặc định tắt.

Dùng `-Suite opening` để đo 5 lượt mở bảng tin và lịch trình ở mỗi chiều rộng 390 và 1440 px với bộ nhớ đệm trình duyệt bình thường. Báo riêng kết quả giả lập và thời gian mở tên miền chính.

## Kiểm tra và quay lại

Từ `src`, chạy `node scripts/monitor-cloud.mjs prod <SHA_WEB> --deployed-contract --post-shell` với mã commit đầy đủ. Khi chỉ phát hành web, thêm `--api-release=<SHA_API>` để đối chiếu hai mã đã dự kiến. Công cụ từ chối cặp phiên bản nếu mã API, hợp đồng, Firebase hoặc Supabase khác nhau. Chỉ HTML tĩnh của Cộng đồng được lưu tại CDN trong 5 phút. Phản hồi API vẫn yêu cầu `no-store`.

Thử API tương thích với giao diện đang chạy trước khi chuyển tên miền API. Kiểm tra lại từ web thử nghiệm rồi mới phát hành web. Đối chiếu [phiên bản web](https://heytripmate.me/release.json) và [trạng thái API](https://api.heytripmate.me/api/health) với hai bản dự kiến. Mở một phiên mới để thử bảng tin, tìm địa điểm và tải lại liên kết chi tiết. Dùng tài khoản thử riêng để kiểm tra quyền.

Nếu có lỗi, xác định phiên bản bị ảnh hưởng, kiểm tra tương thích dữ liệu rồi khôi phục bản web hoặc API đã xác minh. Thông thường có thể quay lại web trước khi API mới vẫn đọc được yêu cầu cũ. Quay lại mã không phục hồi dữ liệu. Kiểm tra bản sao lưu và diễn tập phục hồi trên môi trường tách biệt trước khi chuyển đổi dữ liệu thật.

## Vận hành dữ liệu

- Theo dõi độ trễ, tỷ lệ lỗi, số lượt đọc Firestore, băng thông ảnh, dung lượng kho, hạn mức gửi thư và các phản hồi giới hạn lưu lượng từ dịch vụ bản đồ. Tách tài khoản thử và nội dung biên tập khi thống kê người dùng.
- Khi xử lý yêu cầu xóa tài khoản, đối chiếu danh tính, bản ghi nghiệp vụ, tệp ảnh, dữ liệu Khám phá và các khoản cần đối soát. Kiểm tra kết quả từng bước trước khi xác nhận hoàn tất. Không ghi mã đăng nhập hoặc nội dung riêng tư vào nhật ký.
- Với ảnh chờ dọn, xác minh chủ sở hữu, tham chiếu còn hoạt động và trạng thái thu hồi. Thử lại qua quy trình của ứng dụng. Tránh xóa thủ công đối tượng còn được sử dụng.
- Giữ hồ sơ kiểm thử trên máy riêng. Các lệnh cũ có thể tạo lại thư mục báo cáo cục bộ. Lệnh `node scripts/tm94/catalogue.mjs` chạy trong `src` sẽ tạo danh sách thao tác từ hợp đồng hiện tại tại `.local/tm94/thao-tac.md`.
