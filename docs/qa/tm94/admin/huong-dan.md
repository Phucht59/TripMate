# Hướng dẫn thử TripMate Admin trên máy cục bộ

Dành cho người kiểm thử và người vận hành bản thử nghiệm. Mọi tài khoản, chuyến, quyền và số tiền trong bài đều là dữ liệu mẫu. Chọn **chạy tự động** để tạo bằng chứng hoặc **mở thử thủ công** để tự thao tác trong những cửa sổ độc lập. Mỗi lượt dùng một bộ dữ liệu mới.

## 1. Chạy một lượt có thể đối chiếu

Dùng PowerShell 7, Node.js 24, Git, Edge Chromium và JDK 21 như [hồ sơ kiểm chứng](../README.md). Bắt đầu tại thư mục `src` của dự án. Khi chuẩn bị máy mới, cài gói theo hai tệp khóa bằng `npm ci` rồi `npm ci --prefix firebase`. Cần có Firestore Emulator trên máy để thử khi ngoại tuyến.

```powershell
$env:TRIPMATE_TM94_FOCUS = $null
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite admin
if ($LASTEXITCODE -ne 0) { throw "Bộ thử Admin chưa đạt" }
$run = Get-Content -Raw -Encoding utf8 .local/tm94/admin/results.json | ConvertFrom-Json
$run | Select-Object suite, date, base, engine
$run.observations | Group-Object id | Select-Object Name, Count
```

- Không chạy hai bộ cùng lúc. Cổng web là 4173, API là 8787, Auth và Firestore là 19829 và 19830, hai cổng điều phối là 19832 và 19833. Giữ nguyên các tệp `results.json` trong [đường chuẩn](../before/results.json), [Hôm nay](../today/results.json) và [độ tin cậy](../reliability/results.json) để nạp bằng chứng sự cố.
- [Lệnh chạy](../../../../src/scripts/tm94/check.ps1) bật `TRIPMATE_ADMIN=on` ở máy chủ và `VITE_TRIPMATE_ADMIN=on` khi dựng web. [Trình kiểm thử](../../../../src/scripts/check-m1.mjs) đặt dự án Firebase của web theo `GCLOUD_PROJECT=demo-tripmate-foundation`. API chỉ mở khi đúng dự án và đang dùng bộ giả lập. Khi đổi giữa web thành viên và web quản trị, trình chạy dựng lại giao diện. Bỏ `-ReuseWeb` nếu mã giao diện đã thay đổi.
- Dùng `https://localhost:4173/admin` trong ngữ cảnh Edge của bài chạy. Khóa truy cập gắn với `localhost` và cổng HTTPS này. Thay tên máy bằng địa chỉ IP sẽ làm xác minh thất bại. Bộ thử chặn kết nối trình duyệt ra ngoài, giả lập nơi lưu ảnh và nhận mã xác nhận xóa tài khoản trong bộ nhớ.
- Mỗi lượt tạo mới Auth và Firestore tạm. Sau khi dừng, kiểm tra mã thoát, mốc chạy và các dòng kết quả. Báo cáo có thể mới ghi một phần khi lỗi. Thư mục ảnh có thể còn ảnh lỗi từ lần trước. Chỉ lưu ảnh đúng lượt đã đối chiếu, không lưu thông tin đăng nhập, mã xác nhận, tệp xuất cá nhân hay liên kết ảnh có chữ ký.
- Để khoanh vùng, đặt `$env:TRIPMATE_TM94_FOCUS = 'ranking'` rồi chạy riêng dòng `pwsh` ở trên. Các lựa chọn hiện có là `places`, `content`, `ranking`, `support`, `privacy`, `operations` và `insights`. Riêng `operations` chạy cả phần khởi tạo hàng đợi và kiểm tra sự cố. Đặt lại biến về `$null` và chạy toàn bộ để kiểm AD-10, BC-17 và BC-18. Mỗi lượt ghi vào cùng thư mục kết quả.

### Mở thử thủ công

Dừng lượt tự động trước. Trong thư mục `src`, chạy riêng lệnh sau.

```powershell
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite admin -Interactive
```

1. Chờ cửa sổ **Phiên thử TripMate Admin**. Chọn **Điều phối vận hành** để xem danh sách, sau đó dùng Alt+Tab về bảng chọn và mở **Duyệt độc lập**. Mỗi nút mở một tài khoản và một phiên trình duyệt riêng. Chọn lại cùng nút đưa cửa sổ cũ ra trước. Bảng chọn nằm ngoài ứng dụng, chỉ xuất hiện trong chế độ thử thủ công.
2. Lần đầu chọn một vai trò nhân viên, trình thử đăng nhập và đăng ký khóa ảo cho đúng tài khoản đó. Mở các vai trò cần dùng trong 15 phút đầu. Muốn kiểm tra xác minh lại, chọn **Khóa phiên** rồi **Dùng khóa truy cập** trong chính cửa sổ ấy. Giữ cửa sổ này mở để bảo toàn khóa. Đóng nhầm hoặc hết thời hạn đăng ký thì kết thúc và chạy lại.
3. Để tạo BC-17, dùng hai nút người báo. Cả hai cùng mở một bài đăng mẫu. Dùng **Tác giả bài mẫu** cho BC-18. Lượt thủ công bắt đầu với 6 vụ, trước khi hai báo cáo tạo thêm BC-17. Các nút được đặt theo vai trò lúc khởi tạo. Phân quyền thay đổi trong lúc thử sẽ được kiểm tra trên máy chủ.
4. Chọn **Kết thúc lượt thử** hoặc đóng cửa sổ bảng chọn. Các cửa sổ thử và bộ giả lập sẽ dừng. Nếu bảng bị đóng bất thường mà tiến trình vẫn còn, dùng Ctrl+C tại cửa sổ chạy lệnh. Kết quả tự động không được cập nhật bởi lượt thủ công.
5. Khi cần thử trên máy không có màn hình, chạy `node --test scripts/tm94/admin-preview.test.mjs`. Bài kiểm tra độc lập này dùng Edge ẩn, mô phỏng đăng nhập và chặn yêu cầu ra mạng. Nó kiểm tra cách tách cửa sổ, mở lại, kết thúc và ngăn chế độ tự động đi vào luồng thủ công. Chạy bộ Admin tự động ở trên để kiểm các API, xác thực và dữ liệu.

Lượt thủ công chỉ nạp dữ liệu khởi đầu. Các bước tự điều chỉnh đồng hồ, gửi lại yêu cầu đồng thời, xác nhận mã thử, lập chỉ mục theo từng ca và đối chiếu dữ liệu trong kho là phần của bộ tự động. Dùng bộ đó để kiểm lại các điều kiện này.

## 2. Tài khoản và đăng nhập

[Khởi tạo nhân viên](../../../../src/scripts/tm94/provision.mjs) chạy sau khi có tài khoản Auth mẫu. Với mỗi định danh chưa được cấp quyền, hệ thống tạo hồ sơ nhân viên phiên bản 1, ghi nhật ký `provision` và cho phép đăng ký khóa trong 15 phút. Giao diện chỉ chỉnh hồ sơ đã cấp. Tài khoản trưởng chuyến thông thường gặp màn hình **Cần quyền nhân viên**.

| Định danh mẫu | Vai trò ban đầu | Việc cần thử |
|---|---|---|
| `beta2-demo-ux4` | Hỗ trợ, miền Bắc | Kiểm tra quyền đăng và tiến độ yêu cầu dữ liệu. Vụ HT-01 ở miền Nam nằm ngoài phạm vi. |
| `beta2-demo-ux5` | Kiểm duyệt | Nhận vụ báo cáo và kháng nghị, kiểm tra chứng cứ, đề xuất. |
| `beta2-demo-ux6` | Biên tập địa điểm | Kiểm tra vị trí, gộp điểm, nhập và sửa cẩm nang. |
| `beta2-demo-ux7` | Phân tích | Kiểm nguồn, so sánh xếp hạng, xem số liệu tổng hợp. |
| `beta2-demo-ux8` | Điều phối vận hành | Giao việc, theo dõi sự cố, thử thu hồi và phục hồi phiên. |
| `beta2-demo-ux9` | Duyệt độc lập | Thẩm định, trả lại hoặc phê duyệt rồi thi hành. |
| `beta2-demo-ux10` | Quản trị quyền | Đề nghị đổi quyền, tra nhật ký. Muốn xét BC-18 cần thêm quyền duyệt qua quy trình bên dưới. |

Các tài khoản từ UX5 đến UX10 có phạm vi cả nước. Tên ngắn UX4–UX10 ở các bước sau tương ứng với các định danh trên.

1. Trình thử tạo ngữ cảnh Edge riêng cho từng người, đăng nhập ở `/trips` bằng tài khoản mẫu của lượt chạy rồi chuyển sang `/admin`. Không cần nhập mật khẩu thật. Khóa WebAuthn trong bài thử là khóa giả lập có xác minh người dùng.
2. Lần đầu chọn **Đăng ký khóa truy cập** trong vòng 3 phút sau đăng nhập và khi còn hạn đăng ký. Mỗi yêu cầu xác minh có hiệu lực 90 giây. Khi đã có khóa, chọn **Dùng khóa truy cập**. Xem [màn hình đăng ký](enroll-390.png).
3. Phiên nhân viên tối đa 30 phút. Sau 3 phút, thao tác nhạy cảm như duyệt, thi hành, gửi thay đổi quyền hoặc tra nhật ký đòi xác minh lại. Chọn **Khóa phiên** khi kết thúc. Mỗi tài khoản chỉ có một phiên quản trị hiệu lực. Máy chủ kiểm tra từng yêu cầu. Giao diện kiểm tra lại khi trở về tab và định kỳ 30 giây.
4. Khi gặp **Cần quyền nhân viên**, kiểm tra đúng tài khoản và phạm vi. Nếu đang thử thu hồi, phiên cũ phải bị từ chối cả sau khi cấp lại quyền. Xác minh bằng khóa để mở phiên mới. Hết cửa sổ đăng ký trong bộ thử thì chạy lại từ đầu.

## 3. Thao tác với một vụ

Vào **Hàng đợi** tại `/admin`, nhập mã vụ hoặc chọn dòng để mở `/admin/cases/<mã>`. Trong từng bước, nhập lý do từ 8 đến 300 ký tự trên một dòng, không đưa đường dẫn, ký tự @ hoặc chuỗi từ 7 chữ số liên tiếp. Dùng mã bằng chứng thử thay cho dữ liệu cá nhân. Sau khi bấm **Xác nhận**, chờ **Đã ghi nhận** và kiểm tra **Lịch sử**.

- Người phụ trách chọn **Phân loại → Giao việc → Bắt đầu xác minh**. Khi nhận việc cho mình, giữ nguyên mã người nhận. Điều phối chỉ giao cho người có vai trò và vùng phù hợp. Nếu hai người cùng nhận một phiên bản, một lệnh thành công, lệnh còn lại nhận 409. Tải lại trước khi quyết định tiếp.
- Vụ cần phê duyệt đi qua **Đề xuất → Gửi duyệt**. Người độc lập kiểm tra căn cứ và phạm vi ảnh hưởng rồi chọn **Trả lại** hoặc **Phê duyệt**. Chính người đã duyệt chọn **Thi hành**. Khi kết quả thực tế đã đúng, chọn **Xác minh kết quả**, nhập mã bằng chứng rồi **Đóng vụ việc**. Các đề xuất quyền, xuất bản và xếp hạng tạo thẳng vụ chờ duyệt.
- Quyền duyệt gắn với định danh. Người tạo, người đề xuất, người được giao và người đã quyết định vụ gốc không được xét lại đề xuất liên quan. Với đổi quyền, chính tài khoản bị thay đổi cũng không được duyệt.
- Khi phiên bản nguồn thay đổi lúc thi hành, kiểm tra trạng thái **Chờ khắc phục**. Tải lại, đối chiếu phiên bản hiện tại và dùng **Trả lại** khi đề xuất đã cũ. Đề xuất đổi quyền bị trả lại cần được người gửi đóng và tạo đề xuất mới nếu vẫn cần. Đừng dùng lại mã thao tác cũ cho nội dung khác. Khi gửi lại đúng thao tác đã ghi, máy chủ trả kết quả cũ.

## 4. Đối chiếu mười phân hệ

| Mục và đường dẫn | Thao tác và kết quả cần kiểm |
|---|---|
| AD-01 · [Hàng đợi](queue-390.png) · `/admin` | Lúc đầu UX8 thấy 7 vụ, UX4 thấy DL-01 và BC-17. Chọn **Quá hạn** để mở VH-03. Lọc thêm ngày hạn theo GMT+7, vùng, ưu tiên hoặc tìm người nhận qua một mã vụ đã giao. Từ chi tiết quay về **Hàng đợi**, bộ lọc vẫn còn. Đối chiếu số đếm với các trang kết quả và giờ đồng bộ. |
| AD-02 · [Hỗ trợ tài khoản](support-review.png) · `/admin?kind=user` | Tại `/settings/privacy#posting-status`, thành viên chọn **Yêu cầu kiểm tra quyền đăng bài**. UX4 tra mã HT vừa tạo, đối chiếu mã TV và tình trạng. Đề xuất **Tạm dừng đăng bài mới**, chọn lý do, 1–24 giờ và mã `QA-SUPPORT`. UX9 duyệt và thi hành. Bài mới bị từ chối, chuyến vẫn mở được. Kiểm tra [thông báo](posting-390.png). Sau khi đóng, tạo vụ mới để **Gỡ hạn chế** hoặc kiểm tra hết hạn. |
| AD-03 · [Báo cáo](BC-17-review.png) · `/admin?kind=report` và `/admin?kind=appeal` | Làm BC-17 và BC-18 theo mục 5. Người bị giới hạn thấy kết quả ở `/settings/privacy#reports`. Kiểm cả bài, ảnh, bảng tin và thông báo. |
| AD-04 · [Địa điểm và bản đồ](place-issues-390.png) · `/admin/places` | UX6 lọc **Thiếu ghim**, **Kiểm tra vị trí**, **Có thể trùng** hoặc **Thiếu ngày hoặc quá hạn**. Làm DD-42, sau đó thử gộp hai bản ghi ga. Xác minh địa chỉ cũ, lịch, mục đã lưu và khả năng quay lui. |
| AD-05 · [Cẩm nang và hình ảnh](editorial-390.png) · `/admin/content` | Mở **Nhập bản nháp**, nhập mỗi dòng một đối tượng JSON theo [lô KP09](../../../../src/scripts/tm94/content.mjs). **Kiểm tra từng dòng** phải chỉ ra mã trùng, sai định dạng và điểm không có trong danh mục. Chỉ xác nhận lô đã sửa. Nhập lặp vẫn có 12 bản nháp. Kiểm nguồn, quyền, giấy phép, mô tả ảnh, ngày hết hạn và nhãn minh họa. Sau xuất bản, thử ảnh hết hạn và gửi đề nghị **Thu hồi** qua người duyệt riêng. |
| AD-06 · [Chất lượng Khám phá](quality-390.png) · `/admin/quality` và `/admin/ranking` | UX7 xem nguyên nhân loại ở KP-09. Trong **Thử nghiệm xếp hạng**, chọn **Thích núi**, 4 thẻ, độ đa dạng 0,3 và 20%. Bấm **So sánh A/B** rồi **Gửi duyệt độc lập**. UX9 duyệt xong phải thi hành thì cấu hình mới chuyển từ v0 sang v1. Tài khoản thuộc mẫu nhận 4 thẻ, khách và tài khoản ngoài mẫu vẫn nhận nhiều hơn. **Xem trước phục hồi** rồi gửi duyệt và thi hành lại để có [v2](ranking-restored.png) với giá trị ban đầu. |
| AD-07 · [Yêu cầu dữ liệu](data-request-390.png) · `/admin?kind=privacy` | Thành viên mẫu vào `/settings/privacy` để xuất dữ liệu hoặc xin xóa tài khoản. UX4 chỉ tra trạng thái, cách xác minh và hạn. Quyền tải của chủ tệp hết hạn sau 15 phút. Tài khoản khác và nhân viên hỗ trợ không lấy được tệp. Mã xác nhận sai không tạo yêu cầu xóa. Thử hủy khi đang chờ, thử lại và đối chiếu chỉ có một lần hủy. Khi đã bắt đầu xử lý, lệnh hủy bị từ chối. Dùng mã DL của vụ để xác minh sau khi đã hủy, hết hạn hoặc hoàn tất. |
| AD-08 · [Vận hành](operations-1440.png) · `/admin/operations` | UX8 xem phiên bản, thời gian phản hồi, số lỗi, hàng đợi và lượt thử lại. Theo dõi VH-03 và VH-04. Các số đo API chỉ gồm cửa sổ tối đa 60 phút của tiến trình hiện tại. Khởi động lại làm mất cửa sổ đo. |
| AD-09 · [Sản phẩm và chi phí](insights-1440.png) · `/admin/insights` | UX7 hoặc UX8 chọn phiên bản v1, bấm **Áp dụng bộ lọc**. Mẫu có 26 sự kiện, 5 trang, 2 thẻ đủ điều kiện, 4 ảnh và 1 phiên hữu ích. Đối chiếu tổng 30 VND theo đơn giá thử. Khi có dịch vụ thiếu đơn giá phải hiện **Chưa có giá**. Thử tách QA và chọn khoảng trống. Xem [cách tính và giới hạn](measurement.md). |
| AD-10 · [Phân quyền nhân viên](access-1440.png) · `/admin/access` và `/admin/audit` | UX10 chỉnh quyền một người khác và gửi duyệt. Kiểm thay đổi, thu hồi, xung đột, phục hồi và nhật ký như mục 6. |

## 5. Năm ca xuyên suốt

### BC-17 · Tạm ẩn ảnh

1. Hai người dùng mẫu báo cáo cùng bài có ảnh. Một người chọn **Tùy chọn bài viết → Báo cáo bài viết**, người kia dán liên kết TripMate tại `/settings/privacy#reports`. Mỗi người giữ biên nhận riêng. Hai báo cáo tạo một vụ BC-17. Gửi lại cùng thao tác trả đúng biên nhận.
2. UX5 nhận việc, xác minh ảnh rồi chọn **Đề xuất → Tạm ẩn**, giữ mã `EV-BC-17` và chọn 1–168 giờ. Chưa có quyết định thì số lượng báo cáo tự nó không làm ẩn bài. UX5 không được tự duyệt.
3. UX9 đối chiếu [ảnh của vụ](BC-17-review.png), duyệt và thi hành. Hai người báo cùng tác giả nhận trạng thái phù hợp, không thấy nhận dạng người báo khác hay ghi chú nội bộ. Bài và ảnh trả 404, bảng tin hồ sơ không còn bài. Xác minh bằng `QA-17`, đóng vụ rồi thử kháng nghị.

### DD-42 · Tách bến vào khỏi điểm tham quan

UX6 mở `/admin/places?issue=incorrect`, chọn **Hồ Xuân Hương · da-lat** và vụ DD-42. Khi thiếu nguồn, giữ trạng thái cần kiểm tra. Đề xuất không có nguồn bị từ chối 422. Trong dữ liệu giả lập, chọn **Bến vào**, nhập tên “Bến thử nghiệm”, tọa độ mẫu trong [bài thử địa điểm](../../../../src/scripts/tm94/atlas.mjs), nguồn `QA-42` và ngày kiểm 2026-12-20. Chọn **Xem ảnh hưởng** và đối chiếu [lịch và lượt lưu](place-preview-390.png). Sau khi UX9 duyệt và thi hành, xem [lối vào](place-entrance-390.png) tại `/places/da-lat`. Ghim tham quan vẫn giữ tọa độ ban đầu.

Mở vụ riêng cùng điểm và chọn **Quay lui** phiên bản vừa áp dụng, bổ sung nguồn, xem ảnh hưởng và duyệt lại. Thử **Gộp địa điểm** từ `vn-ga-da-lat` vào `ga-da-lat`. Tìm kiếm chỉ còn một ga, mã cũ vẫn mở được, lịch và lượt lưu không đổi. Gộp ngược gây chu trình phải bị chặn 409. Quay lui bằng vụ mới và kiểm tra lịch sử phiên bản trước.

### KP-09 · Vì sao có bài mà Khám phá chưa có ứng viên

UX7 mở `/admin/cases/KP-09`, nhận việc rồi chọn **Kiểm tra điều kiện cẩm nang**. [Trước khi sửa](quality-before.png), 12 bài nhập có 9 bài đủ quyền, 4 có tóm tắt, 4 có lịch và 0 bài có đủ ba điểm riêng biệt. UX6 mở `/admin/content/KP09-01`, đặt danh sách ngày đầu thành `da-lat, ga-da-lat, dalat-palace`, chọn **Lưu nháp** rồi **Gửi duyệt**. UX9 xử lý vụ ND mới. Trình thử chạy tác vụ cập nhật chỉ mục, sau đó UX7 tải lại và đối chiếu [đúng một ứng viên](quality-after.png). Dùng mã `KP09-01` để xác minh và đóng KP-09. Cấu hình phân phối vẫn giữ nguyên. Bài thử sau đó kiểm tra hết hạn và thu hồi riêng, nên kết quả cuối lượt có thể không còn bài.

### BC-18 · Xét lại độc lập

Sau BC-17, tác giả mở **Gửi kháng nghị**, nhập mã nguồn thử `SOURCE-18`, nội dung giải trình và chọn **Gửi để xét lại**. UX5 nhận vụ mới, xem nguồn rồi đề xuất **Phục hồi** với mã `EV-BC-18`. UX9 đã duyệt BC-17 nên bị từ chối xét lại. UX10 đã được cấp thêm vai trò duyệt độc lập theo mục 6 sẽ [xét nguồn bổ sung](BC-18-review.png) và thi hành. Đối chiếu bài và ảnh trả 200, bài xuất hiện lại trên hồ sơ, cả ba người nhận trạng thái phục hồi. Sau khi tác vụ lập chỉ mục hoàn tất, kiểm tra trạng thái `ready`. Lịch sử hai vụ vẫn còn, quyền đọc ảnh chứng cứ của vụ đã đóng bị chặn.

### VH-03 · Nút Hành lý bị lặp

UX8 mở **Quá hạn → VH-03**. Bằng chứng từ bài TM-076 ghi nhóm phụ trách là giao diện, thao tác tái hiện là tải lại Hôm nay. Người nhận việc trong bài là UX8. Đối chiếu số nút và số mục trợ năng trên hai vai trò qua ít nhất 10 vòng mỗi vai trò. Sau sửa mỗi lần chỉ còn một nút. Nhập `TM-076` để xác minh rồi [đóng vụ](incident-closed.png). Chọn **Mở lại** khi kiểm tra hồi quy, vụ trở về **Đã giao** và còn lịch sử. Với VH-04, mã đúng là `TM-034`. Dùng nhầm `TM-076` bị từ chối 422. Bằng chứng nạp từ kết quả QA đã lưu, không tự chụp màn hình của người dùng.

## 6. Đổi quyền, phục hồi và tra cứu

1. UX10 vào **Phân quyền nhân viên → Chỉnh sửa** tại UX8. Bỏ **Cho phép truy cập**, giữ vai trò và phạm vi hợp lệ, ghi lý do rồi **Gửi duyệt**. Chọn cả nước hoặc các vùng cụ thể. Quản trị quyền cần phạm vi cả nước. Phiếu PQ hiển thị quyền hiện tại và quyền đề xuất. Không thể tự đổi quyền hoặc gỡ quản trị quyền hợp lệ cuối cùng.
2. UX9 mở phiếu, kiểm tra người chịu tác động và chọn **Phê duyệt → Thi hành**. Phiên UX8 đang mở bị từ chối. Phục hồi bằng đề xuất mới với quyền cũ và phiên bản người dùng hiện hành. Duyệt và thi hành độc lập. Phiên cũ vẫn vô hiệu, UX8 phải dùng lại khóa truy cập.
3. [Bài thử AD-10](../../../../src/scripts/tm94/admin-roles.mjs) tạo hai phiếu cùng dựa trên UX8 phiên bản 3. UX9 duyệt cả hai, thi hành phiếu thêm vai trò quản trị quyền trước. Phiếu còn lại gặp 409, chuyển sang **Chờ khắc phục**. UX9 trả lại, UX10 đóng phiếu cũ. Kiểm tra UX8 vẫn là điều phối kiêm quản trị quyền, không có quyền phân tích.
4. UX8 xác minh lại và đề nghị bổ sung **Duyệt độc lập** cho UX10. UX9 duyệt và thi hành. UX10 xác minh lại, gửi đề nghị gỡ quyền quản trị tạm của UX8, UX9 thi hành sau khi duyệt. UX10 có hai vai trò vẫn bị từ chối tự duyệt yêu cầu của mình cho UX6. UX9 [trả lại](returned.png) và quyền biên tập của UX6 giữ nguyên.
5. Mở [Nhật ký quản trị](audit.png). Tra bằng mã vụ, mã nhân viên, mã thao tác như `approve`, `apply`, `return` và khoảng giờ GMT+7. Mốc **Đến trước** loại trừ đúng thời điểm kết thúc. Xem tối đa 25 bản ghi mỗi trang, đối chiếu kết quả cho phép, từ chối hoặc xung đột. Chi tiết vụ hiển thị 25 thay đổi gần nhất. Giao diện hiện chỉ cho tra cứu, không cung cấp thao tác sửa, xóa hay tải nhật ký hàng loạt.

## 7. Giới hạn kiểm chứng

Bộ thử dùng Edge trên máy, kích thước điện thoại mô phỏng và khóa truy cập ảo. Thử hết hạn dùng dữ liệu giả lập đã điều chỉnh thời gian. Kiểm tra xóa tài khoản dừng ở xác nhận, trạng thái và hủy yêu cầu. Môi trường này chưa xác minh phần cứng xác thực thật, việc xóa hoàn tất trên hệ thống thật, chi phí thực tế hay phương án cấp nhân viên đầu tiên cho môi trường chính thức. Cờ Admin và quyền thử chỉ dành cho dự án demo.
