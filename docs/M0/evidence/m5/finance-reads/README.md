# Quỹ và đối soát riêng sau khi rời nhóm

23/12/2026 · B02, F06, X06 · API fbc690dd. Thử trên demo-tripmate-foundation trong Auth và Firestore Emulator. Không chuyển tiền hoặc truy cập tài khoản thật.

## Đọc đúng phần dữ liệu cần thiết

Khi một thành viên mở tổng quan, máy chủ kiểm quyền chuyến, danh sách người tham gia, chặn hai chiều và quyền quản lý quỹ. Trước đây mỗi đối tác phát sinh một đợt kiểm chặn riêng. Nay các kiểm tra độc lập ở cùng bước đọc chung một lô. Mỗi lần chạy lại giao dịch tạo bộ đọc mới. Không dùng chung kết quả giữa các tài khoản, HTTP request hoặc lần thử lại của Firestore.

Khi người đã tự rời nhóm đề nghị xác nhận, máy chủ đã đọc danh sách khoản chờ của người trả trong giao dịch đó. Dùng lại chính danh sách này cho kiểm tra giới hạn. Với người nhận, chỉ lấy ID để đếm. Khi cần chặn hai yêu cầu hoàn cùng quỹ cho cùng người, lấy thêm hướng giao dịch và người nhận. Không bỏ kiểm tra người nhận. POST không đọc biên nhận gần nhất dùng riêng cho giao diện GET. Vẫn kiểm tra biên nhận chống gửi trùng của từng lệnh và kiểm tra cả hai bên khi phát lại.

## Đo cùng thao tác

[Bước đầu](first.json) tại fe556e6c gộp đọc trong giao dịch, gồm 15 hoặc 17 yêu cầu được tính. [Kết quả tiếp theo](result.json) tại fbc690dd thu hẹp thêm trường đọc và thêm ca chạm giới hạn. Chỉ so sánh trong từng cặp cùng quy mô của cùng tệp. Không cộng hai lần đo.

| Phép đo tại fbc690dd | 3 người, 17 yêu cầu | 20 người, 20 yêu cầu |
|---|---:|---:|
| Lượt đọc theo lô batchGet | 104 → 93 | 187 → 108 |
| Tham chiếu trong batchGet | 183 → 154 | 615 → 583 |
| Lượt truy vấn runQuery | 17 → 16 | 23 → 20 |
| Bản ghi do truy vấn trả về | 12 → 11 | 432 → 314 |
| Trong đó là khoản chờ | 4 → 3 | 356 → 238 |
| Có trả trường số tiền trong các khoản chờ | 4 → 1 | 356 → 158 |
| Byte khi biểu diễn các trường khoản chờ bằng JSON | 3.000 → 899 | 271.184 → 120.756 |
| Lượt ghi đã commit | 22 → 22 | 22 → 22 |

Hai quy mô dùng hai nhóm thử riêng, mỗi nhóm có thêm một sổ đối soát cũ với 1 hoặc 39 khoản đang tranh chấp. Trong mỗi cặp, cùng vai trò và cùng phân bố dữ liệu, tạo mới ID, chạy tắt rồi bật tối ưu. Các bước tạo dữ liệu, kiểm độc lập và tải trang để lấy token nằm ngoài tổng. Đếm ở SDK của máy chủ khi xử lý từng yêu cầu, gồm cả xác thực. Kích thước JSON chỉ gồm trường của tài liệu khoản chờ, không đại diện số byte mạng hay tiền cước. Không cộng chồng các dòng con. Số yêu cầu lô và số tham chiếu là hai đại lượng khác nhau. Không suy số lượt tính phí từ các cột này.

Ở nhóm 20 người, riêng một lần mở tổng quan giảm từ 25 xuống 8 lô, tham chiếu từ 121 xuống 118. Riêng lệnh đề nghị với 39 khoản chờ giảm từ 117 xuống 78 bản ghi, trong đó chỉ 39 còn trường số tiền. Kiểm tra số khoản chờ của người nhận không cần biết số tiền của họ. Khi danh sách người trả hoặc người nhận đạt 40, yêu cầu mới đều bị từ chối và không ghi. Trùng yêu cầu hoàn quỹ bị từ chối ngay cả khi khác người quản lý. Lần gửi lại cùng mã sau thành công ghi 0. Kết quả so sánh kiểm mã HTTP, kích thước phản hồi và số ghi của từng thao tác, cùng các điều kiện riêng về quyền, số dư và vai trò.

## Hành trình kiểm thử trên trình duyệt

- [Đối soát riêng](mine.json) trên Edge 159 với cửa sổ rộng 350, 390, 768, 1280 và 1440 px. Người đã tự rời nhóm duyệt 65 khoản riêng theo 4 trang gồm 20, 20, 20 và 5 khoản. [Trang cuối](page4.png) vẫn cho thao tác. Một khoản được xử lý, còn 64. Không có khoản bên thứ ba, sáu đường dẫn chung bị từ chối. Khi bị chặn hoặc chuyển thành Viewer, API trả 404. Sau khi tải lại, màn hình xóa dữ liệu đã mất quyền. Quyền được kiểm tra ở máy chủ với từng yêu cầu. Một cửa sổ đã hiển thị có thể còn thông tin cũ tới lần kiểm lại. Bảng đang mở đặt lịch đọc lại mỗi 30 giây khi trang hiện và không đang lưu, đồng thời kiểm lại khi kết nối trở lại. Không có cam kết xóa tức thì trên thiết bị.
- [Tranh chấp](disputed.png) giữ nguyên số dư. Người trả hủy được khi chưa xác nhận. Khi người nhận xác nhận từ hai phiên cùng lúc, một yêu cầu thành công và một yêu cầu nhận 409. Ca mất phản hồi gửi hai lần với một mã thao tác. Kiểm cả khoản hoàn 50.000 ₫ và số dư loại tiền khác.
- [Quỹ chung](fund.json) kiểm quyền quản lý tách riêng, thu hồi và cấp lại. Editor và bạn đồng hành chưa được cấp quyền đều nhận 403. Sau khi hoàn 240.000 ₫, quỹ còn 160.000 ₫. Khi người liên quan thành Viewer, hệ thống [giữ riêng khoản còn lại](held.png) và từ chối chi. Xác nhận cùng lúc với hủy chỉ áp dụng một lần, không đổi số dư cá nhân.
- [Phân chia và đối soát nhóm](finance.json) kiểm trường hợp một người tham gia khi hộp thoại đang mở. [Cảnh báo kiểm lại phần chia](review-split.png) giữ 125.000 ₫. Máy chủ từ chối danh sách hết hạn, chỉ ghi sau khi người dùng rà lại. Bốn số dư về 0 sau đối soát. Hai lần gửi do giả lập mất phản hồi dùng một mã thao tác. Lỗi ERR_FAILED trong phép thử mất phản hồi được giữ lại trong bản ghi.

## Hai người cùng đề nghị khi chỉ còn một chỗ

[Chạy lại kèm ca đồng thời](concurrent.json) với kịch bản cadea1a5 trên cùng mã ứng dụng. Tạo 39 khoản đang tranh chấp của người nhận, rồi dùng hai tài khoản đã tự rời nhóm, từng có vai Editor và bạn đồng hành. Gửi cùng lúc hai đề nghị khác nhau cho cùng người nhận. Cả khi tắt và khi bật tối ưu, một đề nghị thành công, một đề nghị bị từ chối (409). Người nhận có đúng 40 khoản chờ. Làm mới rồi gửi thêm vẫn bị từ chối do đầy. Gửi lại đúng lệnh thành công trả 200 và lịch sử người nhận chỉ có một sự kiện.

Sau khi một bên chặn bên kia, gửi lại lệnh cũ trả 404 và yêu cầu xác nhận đã mở sẵn trả 409. Bỏ chặn rồi cấp vai Viewer cũng cho cùng kết quả. Số dư gốc còn nguyên, chưa có bản ghi tất toán. Hai lượt thử giúp kiểm tra điều kiện khi ghi, chưa đủ để suy tải tối đa.

## Chạy lại và quay lui

Từ src với Node 24, JDK 21 và các phụ thuộc đã cài theo [hướng dẫn thử](../README.md), chạy tuần tự trên máy trống cổng. [Kịch bản đo](../../../../../src/scripts/check-m5-finance-reads.mjs) kiểm tra tên dự án, địa chỉ giả lập và dữ liệu trống trước khi tạo mẫu.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-finance-reads.mjs"
./scripts/check-m1.ps1 -Case mine
./scripts/check-m1.ps1 -Case fund
./scripts/check-m1.ps1 -Case finance
```

Bộ đo tự chuyển cờ trong tiến trình thử. Lượt trình duyệt ban đầu dựng lại ở mine và dùng lại cùng bản web cho fund và finance, mỗi lượt khởi động lại giả lập. Tắt riêng tối ưu bằng TRIPMATE_SCOPED_FINANCE_READS=off và khởi động lại máy chủ thử. Chỉ áp dụng tối ưu trong chế độ hai bên trên dự án giả lập. Không đổi định dạng hay chuyển đổi sổ cũ.

## Dùng bàn phím để chọn đúng khoản

Kiểm lại mục Đối soát sau khi rời nhóm trên cửa sổ 350 × 680 px. Mở trang bốn trong bộ 65 khoản. Năm nút cùng tên “Đề nghị xác nhận” khiến người dùng khó phân biệt khi di chuyển bằng phím. Lỗi quan sát được ở bản fbc690dd là tiêu điểm ra khỏi hộp thoại khi đổi trang, xem chi tiết và quay lại.

| Bước | [Trước sửa](before-result.json) | [Sau sửa ở fc2106e6](after-result.json) |
|---|---|---|
| Sang trang bốn | Tiêu điểm ở body | Hướng dẫn đầu trang trong vùng nhìn |
| Chọn khoản cuối bằng Enter | [Không có vị trí bàn phím](before-review-focus.png) | [Số tiền và mã đối chiếu](after-review-focus.png) |
| Quay lại | [Mất vị trí và cuộn lên đầu](before-back-focus.png) | [Trở về đúng nút](after-back-focus.png) |

Ở bản mới, mỗi nút dùng aria-describedby để gắn số tiền và mã của chính dòng đó. Bước xem lại đưa tiêu điểm vào thông tin khoản đang chọn. Nhấn Enter thêm một lần tại đây chưa gửi gì. Tab tới nút gửi, Tab tiếp tới Quay lại rồi Enter. Máy chủ kiểm tra lại quyền và trả danh sách mới. Chỉ khôi phục nút khi còn cùng mã thao tác của khoản và cùng hành động. Không dựa vào số thứ tự cũ. Trong các bước xem và quay lại không có yêu cầu POST. Sau đó vẫn xử lý được khoản trên trang bốn. Mã hiển thị trong ảnh trước và sau khác nhau vì mỗi lần khởi động tạo chuyến thử mới.

Bằng chứng này kiểm cấu trúc, tiêu điểm và vùng nhìn. Cần kiểm riêng cách thiết bị thực đọc số tiền, mã và tên nút bằng công nghệ hỗ trợ.

## Bị chặn giữa lúc xem và quay lại

[Kiểm tra trong bốn trình duyệt](browsers.json) trên Windows với mã ứng dụng fc2106e6, kịch bản 0131868a. Khi còn 64 khoản, tài khoản đã tự rời mở dòng 20, trở về đúng dòng, rồi mở lần nữa. Bên kia chặn trước khi người dùng chọn Quay lại. Cả bốn trường hợp đều nhận 404, không còn dòng tiền hoặc mã trong hộp thoại và tiêu điểm nằm trong cảnh báo. Mở chặn rồi nhấn Enter ở nút thử lại mới thấy danh sách. Không có POST hoặc lỗi trang trong bốn ca này. Các thẻ phía sau hộp thoại là chuyến khác mà tài khoản thử còn quyền xem.

| Cửa sổ 350 × 680, nền tối, giảm chuyển động | Quay lại khi có quyền | Quay lại sau chặn |
|---|---|---|
| Edge | [Dòng 20](edge-restored.png) | [Đã ẩn](edge-denied.png) |
| Chrome | [Dòng 20](chrome-restored.png) | [Đã ẩn](chrome-denied.png) |
| Firefox | [Dòng 20](firefox-restored.png) | [Đã ẩn](firefox-denied.png) |
| WebKit | [Dòng 20](webkit-restored.png) | [Đã ẩn](webkit-denied.png) |

Ở lượt trên, kịch bản đặt tiêu điểm vào nút, rồi dùng Enter. Firefox trả đúng phần tử đang giữ tiêu điểm nhưng hai ảnh không có viền. Ghi nhận riêng với phép thử Tab để tránh đánh đồng hai kết quả.

[Đo lại bằng Shift+Tab rồi Tab](tab.json) ở 616d48b9 trên cùng mã ứng dụng. Tám lần kiểm trên bốn trình duyệt cho thấy phần tử đang chọn khớp :focus-visible, có viền rộng ít nhất 2 CSS px. Trên Firefox, thấy rõ viền [ở đúng khoản](tab-firefox-restored.png) và [khi mất quyền](tab-firefox-denied.png). Chỉ thay cách kiểm, giữ nguyên bản web. Cả bốn lượt vẫn không phát sinh lệnh ghi trong quá trình xem lại.
