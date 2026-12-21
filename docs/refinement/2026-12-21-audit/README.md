# TripMate · Báo cáo kiểm tra sản phẩm

**21/12/2026 · f010a36 · 14 phát hiện · 4 P1 · 6 P2 · 4 P3**

[Mở bản có bộ lọc và ảnh](index.html) · [Cách kiểm tra lại](REPRO.md) · [Danh sách xử lý CSV](issues.csv) · [Ma trận 96 lượt](evidence/layouts.csv)

## Phạm vi và quyết định

Đề xuất giữ ở giai đoạn thử nghiệm có kiểm soát. Trước khi mở rộng, sửa cách chia tiền, theo dõi khoản chưa thanh toán, đồng bộ ngày đi và bảo đảm lối vào khi bộ nhớ bị chặn. Hai lỗi đầu có thể làm nhóm chốt sai khoản cần chuyển. Ưu tiên độ tin cậy trước khi làm lại toàn bộ giao diện.

Không ghi nhận sự cố P0 trong các ca đã chạy. P1 ảnh hưởng luồng chính hoặc tính đúng đắn cần xử lý trước bản tiếp theo. P2 làm giảm khả năng sử dụng, phạm vi dữ liệu hoặc hiệu quả vận hành. P3 là vướng mắc cục bộ hay trường hợp biên. Đây là thứ tự đề xuất theo tác động, chưa có số liệu tần suất người dùng thật.

Kiểm tra ngày 21/12/2026 theo giờ Việt Nam trên nhánh main, commit f010a36bffc0400368f1a1e9771532ff6f81de59. Web và API công khai trả cùng mã. Tệp JavaScript đầu vào trên máy trùng từng byte với bản phục vụ. Bằng chứng cũ ngày 19/12 chỉ gợi ý các tình huống cần kiểm lại.

Production chỉ kiểm tra công khai và luồng khách. Tất cả thao tác thay đổi dữ liệu dùng môi trường riêng trên máy hoặc API mô phỏng. Không triển khai, thay đổi quyền thật hay sửa mã ứng dụng trong đợt đánh giá này.

[monitor](evidence/monitor.json) · [content](evidence/content.txt)

## Danh sách ưu tiên

| Mã | Mức | Nhóm | Phát hiện | Căn cứ |
|---|---|---|---|---|
| [TM-01](#tm-01) | P1 | Chi phí | Người còn quyền bị loại khỏi phép chia | API · emulator |
| [TM-02](#tm-02) | P1 | Chi phí | Khoản cần thanh toán biến mất khi một người rời nhóm | API + đối chiếu UI |
| [TM-03](#tm-03) | P1 | Lịch trình | Hôm nay bỏ qua chuyến vẫn còn ba hoạt động | Edge + API · emulator |
| [TM-04](#tm-04) | P1 | Khởi động | Trang đăng nhập trắng khi trình duyệt từ chối lưu trữ | Mô phỏng · gói phát hành |
| [TM-05](#tm-05) | P2 | Dữ liệu | Xuất dữ liệu cá nhân thiếu lời nhắc của bạn đồng hành | API · emulator |
| [TM-06](#tm-06) | P2 | Lịch trình | Cảnh báo trùng ngày phụ thuộc cách tạo và trang dữ liệu | Edge + API · emulator |
| [TM-07](#tm-07) | P2 | Giao diện | Thanh điều hướng chồng chữ ở 320 px khi tăng chữ 200% | Ảnh · Edge |
| [TM-08](#tm-08) | P2 | Khám phá | Danh mục có 6 địa điểm thuộc 5 điểm đến | Đo trên production |
| [TM-09](#tm-09) | P2 | Hiệu năng | Cuộn qua 20 thẻ phát sinh 20 lần tải chi phí | Đếm yêu cầu · emulator |
| [TM-10](#tm-10) | P2 | Dữ liệu | Cần đối chiếu nơi lưu ảnh với thông báo quyền riêng tư | Mã + trang công khai |
| [TM-11](#tm-11) | P3 | Giao diện | Liên kết logo chỉ rộng 20 px trên màn hình nhỏ | DOM · Edge |
| [TM-12](#tm-12) | P3 | Giao diện | Khó phân biệt các nút đánh dấu đã đọc | Mã + ảnh |
| [TM-13](#tm-13) | P3 | Giao diện | Phòng chat di động thiếu tiêu đề cấp một hiển thị | DOM + mã |
| [TM-14](#tm-14) | P3 | Lịch trình | Ngày thứ 366 vượt giới hạn của thanh chọn ngày | API + mã |

## Những luồng đã kiểm tra

Phát hành và khách · 19/19 kiểm tra giám sát đạt, gồm mã phiên bản, hợp đồng, sẵn sàng API, nguồn truy cập, DNS, bộ nhớ đệm và tải trực tiếp bài viết. Edge mở được trang đăng nhập, vào cộng đồng, xem chi tiết địa điểm và chuyển khách về đăng nhập khi vào chuyến riêng. Kiểm tra màn hình công khai ở 320, 390, 768 và 1440 px.

Chất lượng mã · Node 24.19.0. Lint, kiểm tra kiểu, build web và API đều thành công. 141 ca tự động đạt gồm 93 web, 8 Node API và 40 Vitest API. Kiểm tra đồng bộ thiết kế đạt riêng. Số này không bao gồm kiểm thử trình duyệt hoặc phép đo bổ sung.

Phân quyền và cộng tác · Bộ 10 tài khoản giả kiểm tra ghim, lưu, quay lại, đề xuất, bình chọn, duyệt, mời và đổi vai trò. Quyền chỉ xem bị chặn ở chi phí, thành viên và kỷ niệm trong các ca đã chạy. Tách mời chuyến và trò chuyện, rút quyền, ảnh riêng, chia sẻ, bản sao hành trình và yêu cầu xóa còn có kiểm thử ở API.

Chi phí và đồng thời · Đã thử ngân sách 0, đổi tiền tệ, người trả và nhận. Hai yêu cầu tất toán cạnh tranh trả 200 và 409. Kịch bản riêng xen 20 lần ghi riêng 49.000 ₫ với 200 lượt đọc từ hai người. Không lỗi đọc hoặc trộn phiên bản. Tổng riêng của người ghi là 980.000 ₫, chủ không có số đó. Sau thu hồi, ba đường dẫn chuyến, đề xuất và chi phí trả 404 cho người đã mất quyền.

Trên điện thoại mô phỏng · Edge với Pixel 7 và Playwright WebKit với iPhone 13, mỗi lượt có 43 ảnh. Kiểm tra mời đúng chuyến, nguồn liên kết không hợp lệ, tiêu điểm bàn phím, xem trước, xác nhận hoạt động và hoàn tác, sổ riêng, chọn và bỏ ảnh nhật ký, tạo chuyến một ngày và tổng chi khi mới tải một trang. Ghi riêng 33 lần WebKit ngắt kênh lắng nghe Firestore emulator khi điều hướng tải lại, các xác nhận vẫn đạt.

Mạng và vị trí · Thử lỗi 503 khi lưu ghim, thử lại, mất kết nối và trở lại. Với vị trí bình luận, kịch bản giả lập trên Edge kiểm tra gần đây theo GPS và khi từ chối thì chuyển sang nhập địa điểm, mở bản đồ không kèm referrer hoặc opener. Chưa đo độ chính xác GPS thật.

Bố cục · 24 màn × 4 cỡ 320 × 700, 390 × 844, 768 × 1024 và 1440 × 900. Không tràn ngang toàn trang, không có lỗi JavaScript ghi nhận trong lượt này. Bao gồm cộng đồng, bài viết, tạo nội dung, lưu và bộ sưu tập, hướng dẫn, hồ sơ, thông báo, hộp thư, chuyến và cài đặt. Các ô ảnh chưa có nguồn ngoài khung nhìn không được tính là ảnh hỏng chỉ vì chưa tải.

Mô phỏng giao diện · Edge, Firefox và WebKit chạy luồng OTP tiếng Việt và Anh bằng phản hồi giả, tạo chuyến và cài đặt sáng/tối. Riêng cài đặt có 22 độ rộng từ 320 tới 2560 px × 3 trình duyệt × 2 chủ đề. Có kiểm tra chế độ giảm chuyển động. Chưa đo độ mượt trên máy yếu hoặc xác nhận toàn bộ chuyển động bằng mắt.

[monitor](evidence/monitor.json) · [hosted](evidence/hosted.txt) · [test](evidence/test.txt) · [build](evidence/build.txt) · [ten](evidence/ten.txt) · [concurrency](evidence/concurrency.txt) · [phone](evidence/phone.txt) · [webkit](evidence/webkit.txt) · [nearby](evidence/nearby.txt) · [layouts](evidence/layouts.csv) · [otp-language](evidence/otp-language.txt) · [settings](evidence/settings.txt) · [voyage](evidence/voyage.txt)

[Chế độ chỉ xem bị chặn chi phí](images/social-viewer-expenses.webp) · [Lưu ghim khi lỗi mạng](images/social-pin-problem.webp) · [Chọn người nhận ở 320 px](images/phone-recipient-320.webp) · [Hôm nay khi còn lịch hợp lệ](images/phone-today.webp)

## Tốc độ và giới hạn bằng chứng

Chạm vào chế độ khách đến khi có phần tử bài đầu tiên trên Edge mô phỏng Pixel 7 mất 1.290, 882 và 900 ms, trung vị 900 ms. Một lượt WebKit mô phỏng iPhone 13 mất 1.086 ms. Kịch bản kiểm tra hosted riêng mất 1.484 ms tới kết quả đầu hoặc trạng thái trống, khác điểm kết thúc.

Mở thẳng /community trong phiên mới · Pixel 7 mất 1.845 ms tới phần tử bài đầu. Yêu cầu API cộng đồng bắt đầu nhận phản hồi ở 1.059 ms, kết thúc ở 1.067 ms. Desktop Edge lần lượt là 1.249, 644 và 646 ms. Mỗi cấu hình chỉ có một mẫu. Thời gian API tính theo chính yêu cầu đó, không trừ trực tiếp khỏi thời gian kể từ điều hướng.

Trong khoảng quan sát 6 giây mỗi phiên chỉ có một bài trong DOM, không có khối ảnh bài để đo. Tổng transferSize tài nguyên cùng nguồn là 639.390 và 965.010 byte. Gói Firestore sau gzip khoảng 135,41 kB theo build. Không cộng các số này để ước lượng dung lượng trang. Chưa đủ bằng chứng kết luận về tải ảnh, p95, tốc độ người đã đăng nhập hay nguyên nhân khách thấy chậm.

Giới hạn đã đo là số yêu cầu theo thẻ và cách đọc phân trang. Chưa biết trần người dùng đồng thời, hạn mức, chi phí Firestore hoặc tỷ lệ khởi động nguội thực. Cần đo tách API, ảnh và dựng giao diện trên dữ liệu thử có nhiều bài, sau đó kiểm tra số lượt đọc và độ trễ theo vùng ở môi trường được phép. Không đặt cam kết thời gian hoặc mua hạ tầng dựa vào các mẫu này.

[guest](evidence/guest.txt) · [public](evidence/public.txt) · [hosted](evidence/hosted.txt) · [build](evidence/build.txt) · [hub](evidence/hub.txt)

## Thứ tự xử lý và tiêu chí phát hành

1. Viết ca hồi quy từ TM-01 đến TM-04 trước. Chốt quy tắc quyền và số dư với người phụ trách sản phẩm. Đối chiếu dữ liệu lịch sử trong môi trường được phê duyệt trước khi cân nhắc bất kỳ thay đổi nào lên các khoản đã ghi.

2. Ưu tiên bản xuất cá nhân và cảnh báo ngày. Kiểm tra lại trên màn nhỏ với chữ lớn, sau đó đánh giá danh mục và tối ưu số lần tải. Đối chiếu thông báo quyền riêng tư trước khi mở rộng luồng ảnh.

3. Giữ các ca kiểm tra đang đạt. Thêm xác nhận đầu ra cụ thể cho từng lỗi, chạy lại ma trận vai trò và ảnh đối chiếu. Trước khi phát hành, dùng điện thoại thật để kiểm tra bàn phím, trình đọc màn hình, GPS bị từ chối, mạng chập chờn và quy trình vào lại.

Chưa xác minh OAuth thật, email OTP thật, xóa tài khoản thật, tải ảnh riêng lên production, máy chủ định tuyến bên ngoài, quy trình thanh toán ngoài ứng dụng, tải lớn, khôi phục sau sự cố hoặc toàn bộ cặp quyền và trạng thái. Phạm vi không bao gồm kiểm thử xâm nhập, chứng nhận trợ năng hay đánh giá pháp lý.

## Chi tiết theo mức ưu tiên

### TM-01

**P1 · Người còn quyền bị loại khỏi phép chia**  
Chi phí · API · emulator

**Cách tái hiện**

Tạo chuyến, lần lượt mời rồi thu hồi quyền của 19 người khác nhau. Mời B có mã xếp sau các bản ghi này. Mời rồi thu hồi người thứ 20. Cho B ghi khoản chung, sau đó chủ chuyến ghi 200.000 ₫ chia mặc định.

**Kết quả và ảnh hưởng**

Ở mốc 19, nhóm và sổ cùng có 2 người. Ở mốc 20, nhóm vẫn có 2 nhưng sổ còn 1. B nhận HTTP 422 invalid-expense-members. Khoản của chủ được lưu mà không sinh đề xuất chuyển 100.000 ₫. Kết quả phụ thuộc thứ tự bản ghi quyền, kể cả khi chỉ còn hai người.

**Đối chiếu mã**

participants() lấy tối đa 20 bản ghi rồi mới lọc quyền còn hiệu lực. Màn hình thành viên lọc trạng thái trước. Hai nghiệp vụ đang lấy hai tập người khác nhau.

**Đề xuất**

Dùng chung quy tắc chọn người có quyền đóng góp, lọc trạng thái trước khi giới hạn và xử lý quyền hết hạn. Nếu danh sách không đủ tin cậy, dừng ghi và yêu cầu tải lại. Đối soát các khoản cũ riêng, tránh tự đổi lịch sử.

**Điều kiện nghiệm thu**

Thử 19, 20, 21 lượt thu hồi với nhiều thứ tự mã. B ghi được, chia mặc định đúng 100.000 ₫ mỗi người. Người chỉ xem hoặc bị thu hồi vẫn bị loại.

[expenses.ts:69](../../../src/services/api/src/expenses.ts#L69) · [expenses.ts:181](../../../src/services/api/src/expenses.ts#L181) · [invites.ts:106](../../../src/services/api/src/invites.ts#L106) · [invites.ts:191](../../../src/services/api/src/invites.ts#L191)

[probes](evidence/probes.txt)

### TM-02

**P1 · Khoản cần thanh toán biến mất khi một người rời nhóm**  
Chi phí · API + đối chiếu UI

**Cách tái hiện**

Chủ và A chia 200.000 ₫, chưa tất toán. Thu hồi quyền của A, mời B, rồi mời lại A. Đọc tổng và các khoản cần chuyển sau mỗi bước.

**Kết quả và ảnh hưởng**

Tổng vẫn là 200.000 ₫. Đề xuất 100.000 ₫ biến mất khi còn một người, xuất hiện lại khi B vào với một mã ngoài danh sách hiện tại. Khi A trở lại, mã lại khớp. UI dùng tên dự phòng “Thành viên”. Chưa có bằng chứng B bị tính phần tiền của A hoặc tiền bị mất.

**Đối chiếu mã**

API chỉ trả danh sách chuyển khi nhóm hiện tại có hơn một người, nhưng tính từ toàn bộ số dư lịch sử. UI tra tên theo nhóm hiện tại. Trạng thái quyền và nghĩa vụ chi cũ có vòng đời khác nhau.

**Đề xuất**

Tách khoản đang chờ đối soát với người đã rời nhóm. Cảnh báo chủ khi thu hồi, vẫn cho phép thu hồi ngay. Chỉ hiện thông tin tối thiểu cho người được phép, không cấp lại quyền hoặc tự chuyển nợ.

**Điều kiện nghiệm thu**

Kiểm tra rời, hạ quyền, mời mới, mời lại và tất toán đồng thời. Số dư cũ luôn giải thích được cho bên liên quan. B không nhận phần nợ của A. Người bị thu hồi không đọc được chuyến.

[expenses.ts:97](../../../src/services/api/src/expenses.ts#L97) · [expenses.ts:109](../../../src/services/api/src/expenses.ts#L109) · [Expenses.tsx:505](../../../src/apps/web/src/features/Expenses.tsx#L505) · [Expenses.tsx:756](../../../src/apps/web/src/features/Expenses.tsx#L756) · [Connections.tsx:106](../../../src/apps/web/src/features/Connections.tsx#L106)

[probes](evidence/probes.txt)

### TM-03

**P1 · Hôm nay bỏ qua chuyến vẫn còn ba hoạt động**  
Lịch trình · Edge + API · emulator

**Cách tái hiện**

Tại múi giờ Việt Nam, mở chuyến ba ngày đang diễn ra. Trong sửa ngày, chuyển ngày bắt đầu về hôm qua và xoá ngày kết thúc. Áp dụng, xem lịch ngày hiện tại, Chuyến đi và Hôm nay.

**Kết quả và ảnh hưởng**

API trả 200 với ngày đầu 20/12/2026, ngày cuối trống. Lịch 21/12 còn 3 hoạt động. Chuyến đi xếp vào “Đã qua” và dẫn sang Kỷ niệm. Hôm nay chọn “Hội An cuối tuần” chưa chốt ngày. Người đi có thể bỏ lỡ lịch, dữ liệu vẫn còn.

**Đối chiếu mã**

Biểu mẫu và API cho phép thiếu ngày cuối. phase() xử lý trường hợp này như chuyến một ngày, trong khi lịch giữ hoạt động về sau.

**Đề xuất**

Thống nhất ý nghĩa ngày cuối trống ở API và các màn hình. Đề xuất dùng ngày muộn nhất có hoạt động làm mốc tối thiểu, cho xem trước khi đổi. Nếu chọn quy tắc một ngày, yêu cầu xử lý các hoạt động nằm ngoài trước khi lưu.

**Điều kiện nghiệm thu**

Kiểm tra chuyến một ngày, nhiều ngày, để trống ngày cuối, qua nửa đêm theo múi giờ chuyến. Cả ba màn hình phải thống nhất và các hoạt động vẫn truy cập được.

[Planner.tsx:954](../../../src/apps/web/src/features/Planner.tsx#L954) · [trips.ts:314](../../../src/services/api/src/trips.ts#L314) · [journey.ts:26](../../../src/apps/web/src/features/journey.ts#L26) · [Trips.tsx:799](../../../src/apps/web/src/features/Trips.tsx#L799)

[edges](evidence/edges.txt) · [probes](evidence/probes.txt)

[Bỏ ngày kết thúc](images/edges-edit.webp) · [Ngày 21/12 vẫn có ba hoạt động](images/edges-same-day.webp) · [Chuyến bị xếp vào Đã qua](images/edges-list.webp) · [Hôm nay chọn chuyến chưa chốt ngày](images/edges-today.webp)

### TM-04

**P1 · Trang đăng nhập trắng khi trình duyệt từ chối lưu trữ**  
Khởi động · Mô phỏng · gói phát hành

**Cách tái hiện**

Phục vụ cục bộ gói phát hành đã so tệp JS đầu vào. Chặn mạng ngoài. So sánh /auth bình thường với hai trường hợp ném SecurityError khi đọc riêng tripmate.theme hoặc khi truy cập localStorage.

**Kết quả và ảnh hưởng**

Ba lượt đối chứng đều có bốn nút và lối vào khách. Cả sáu lượt bị chặn trên Edge, WebKit và Firefox đều có #root trống, không nút và không cách thử lại. Chưa biết tần suất ngoài thực tế, không thể đồng nhất với mọi phiên duyệt riêng tư.

**Đối chiếu mã**

initialTheme() chạy ngay khi khởi tạo kho trạng thái, đọc trực tiếp localStorage. setTheme() cũng ghi trước khi cập nhật bộ nhớ. Một tuỳ chọn giao diện có thể làm ngắt khởi động.

**Đề xuất**

Bọc đọc và ghi, trả về giao diện hệ thống khi thiếu storage, đổi giao diện trong bộ nhớ. Nếu đăng nhập cần bộ nhớ bền vững, giải thích tại bước đó. Duy trì kiểm tra quyền hiện có.

**Điều kiện nghiệm thu**

Chạy lại chín tổ hợp và thêm trường hợp chỉ ghi bị từ chối. Trang đăng nhập hoặc thông báo khôi phục phải hiện. Kiểm tra lối vào khách, đổi chủ đề và tải lại.

[state/workspace.ts:221](../../../src/apps/web/src/state/workspace.ts#L221) · [lib/language.ts:8](../../../src/apps/web/src/lib/language.ts#L8) · [main.tsx:55](../../../src/apps/web/src/main.tsx#L55)

[isolated](evidence/isolated.txt)

[Đối chứng mở được trang đăng nhập](images/isolated-normal.webp) · [Lỗi đọc giao diện làm trống trang](images/isolated-theme.webp)

### TM-05

**P2 · Xuất dữ liệu cá nhân thiếu lời nhắc của bạn đồng hành**  
Dữ liệu · API · emulator

**Cách tái hiện**

Trên cùng chuyến, chủ và bạn đồng hành tạo hai lời nhắc riêng khác nhau. Đọc dữ liệu riêng rồi tải đủ 13 nhóm xuất của từng tài khoản. Kiểm tra cả con trỏ phân trang.

**Kết quả và ảnh hưởng**

Mỗi người đọc được một lời nhắc. Bản xuất của chủ có nội dung của mình. Bản xuất của bạn đồng hành thiếu lời nhắc đã lưu. Không nhóm nào lỗi hoặc còn trang sau. Hai bản xuất đều không chứa lời nhắc của người kia.

**Đối chiếu mã**

Nhóm trips chỉ truy vấn ownerUid bằng người yêu cầu rồi mới gắn dữ liệu riêng. UI duyệt hết các nhóm trả về, nên không thể bổ sung phần thiếu.

**Đề xuất**

Lập chỉ mục dữ liệu riêng theo người tạo và đưa phần này vào bản xuất theo đúng phạm vi. Xác định chính sách sau khi rời chuyến. Không mở rộng quyền xem toàn bộ chuyến để xử lý khoảng trống này.

**Điều kiện nghiệm thu**

Tạo dữ liệu riêng với chủ, biên tập viên và bạn đồng hành trên nhiều trang. Xuất đúng một lần cho đúng người, không lẫn ghi chú, hồ sơ hoặc quyền của người khác.

[accounts.ts:195](../../../src/services/api/src/accounts.ts#L195) · [trips.ts:466](../../../src/services/api/src/trips.ts#L466) · [Privacy.tsx:89](../../../src/apps/web/src/features/Privacy.tsx#L89) · [social.ts:33](../../../src/packages/api-contract/social.ts#L33)

[probes](evidence/probes.txt)

### TM-06

**P2 · Cảnh báo trùng ngày phụ thuộc cách tạo và trang dữ liệu**  
Lịch trình · Edge + API · emulator

**Cách tái hiện**

Chọn Trong ngày trùng một chuyến hiện có, đổi từ Tự lên lịch sang Từ Đã lưu. Tiếp theo dùng tài khoản 26 chuyến, thử hai ngày đã có chuyến trên trang 1 và 2 khi Tự lên lịch.

**Kết quả và ảnh hưởng**

Cùng ngày 21/12, số cảnh báo giảm từ 1 về 0 sau khi đổi cách tạo. Với 20 + 6 chuyến, 03/05/2027 ở trang đầu có cảnh báo, 04/05/2027 ở trang sau không có. Đây là gợi ý bị bỏ sót, người dùng vẫn được tạo chuyến trùng.

**Đối chiếu mã**

checkDates chỉ bật cho chế độ blank. Mã chủ động giới hạn gợi ý vào trang đầu để tránh tải lịch sử. Giao diện chưa nói rõ phạm vi đó.

**Đề xuất**

Dùng truy vấn giao khoảng ngày có giới hạn theo quyền, dùng chung khi tạo chuyến mới từ mọi nguồn. Phân biệt thêm vào chuyến đã có. Cho tiếp tục khi chủ ý đặt trùng.

**Điều kiện nghiệm thu**

Cùng khoảng ngày có cùng kết quả ở trang 1 và 2, từ Đã lưu, tạo tay và cẩm nang. Kiểm tra ngày giáp ranh, cập nhật huỷ truy vấn cũ và mạng lỗi.

[Trips.tsx:302](../../../src/apps/web/src/features/Trips.tsx#L302) · [Trips.tsx:424](../../../src/apps/web/src/features/Trips.tsx#L424) · [trips.ts:345](../../../src/services/api/src/trips.ts#L345)

[matrix](evidence/matrix.txt) · [hub](evidence/hub.txt)

[Tự lên lịch có cảnh báo](images/matrix-blank-date.webp) · [Từ Đã lưu mất cảnh báo](images/matrix-saved-date.webp)

### TM-07

**P2 · Thanh điều hướng chồng chữ ở 320 px khi tăng chữ 200%**  
Giao diện · Ảnh · Edge

**Cách tái hiện**

Mở Khám phá ở 320 × 700, giao diện tối tiếng Việt. Tăng cỡ chữ gốc lên 200%, chọn ghim trên bản đồ và nhìn cả hai mép màn hình.

**Kết quả và ảnh hưởng**

Chữ Khám phá, Cộng đồng, Chuyến đi và Hồ sơ chạm hoặc đè nhau. Một phần bộ đếm ghim bị che ở vị trí cuộn đã chụp. Kiểm tra cũ vẫn đạt vì chỉ xem thẻ ghim có nằm trên thanh dưới.

**Đối chiếu mã**

Điều hướng chia năm cột cố định. Phép đo bề rộng tài liệu không nhận ra chữ tràn sang cột bên cạnh.

**Đề xuất**

Tạo bố cục chữ lớn với chiều cao tự giãn, nhãn ngắn nhưng tên truy cập đầy đủ và khoảng chừa cho hai thanh. Thêm kiểm tra giao nhau của chữ và ảnh so sánh.

**Điều kiện nghiệm thu**

Ở 320 và 390 px, tiếng Việt và Anh, cỡ chữ 100–200%, không nhãn nào chồng nhau. Từng mục có thể nhận tiêu điểm. Chế độ giảm chuyển động vẫn chọn được ghim.

[components/tripmate/AdaptiveShell.tsx:261](../../../src/apps/web/src/components/tripmate/AdaptiveShell.tsx#L261) · [styles.css:102](../../../src/apps/web/src/styles.css#L102) · [journal.css:2](../../../src/apps/web/src/journal.css#L2) · [check-social-journeys.mjs:161](../../../src/scripts/check-social-journeys.mjs#L161)

[ten](evidence/ten.txt)

[Nhãn chồng lấn ở 200%](images/social-pin-enlarged.webp)

### TM-08

**P2 · Danh mục có 6 địa điểm thuộc 5 điểm đến**  
Khám phá · Đo trên production

**Cách tái hiện**

Đọc /v1/places đến hết và tìm lần lượt ha noi, ho chi minh, phu quoc, hoi an, da lat. Kiểm tra giờ mở cửa, giá vé và dấu thời gian xác minh.

**Kết quả và ảnh hưởng**

Ba truy vấn đầu trả 0, hai truy vấn cuối mỗi truy vấn trả 1. Không mục nào trong 6 mục có hours, admission hay checkedAt. Khả năng khám phá từ danh mục còn hẹp. Kết quả này không bao gồm tìm tọa độ, bài cộng đồng hoặc nhập tay.

**Đối chiếu mã**

API lọc tên và điểm đến trong danh mục biên soạn sẵn. Màn chi tiết có trạng thái chưa xác nhận, nên thiếu thông tin cần được xử lý như vấn đề nội dung.

**Đề xuất**

Chọn điểm đến ưu tiên dựa vào nhu cầu, có người chịu trách nhiệm cập nhật nguồn và ngày xác minh. Khi trống, ưu tiên đường dẫn nhập tay hoặc tìm trên bản đồ có giải thích về dữ liệu gửi đi.

**Điều kiện nghiệm thu**

Thử cả tên có và không dấu. Với vùng đã công bố hỗ trợ, kiểm tra có lựa chọn hữu ích. Với vùng ngoài phạm vi, có cách tiếp tục và không bịa thông tin giá hoặc giờ.

[catalog.ts:20](../../../src/services/api/src/catalog.ts#L20) · [community.ts:421](../../../src/services/api/src/community.ts#L421) · [Explore.tsx:591](../../../src/apps/web/src/features/Explore.tsx#L591)

[content](evidence/content.txt)

[Thông tin chưa xác nhận](images/phone-place.webp)

### TM-09

**P2 · Cuộn qua 20 thẻ phát sinh 20 lần tải chi phí**  
Hiệu năng · Đếm yêu cầu · emulator

**Cách tái hiện**

Với tài khoản chủ 26 chuyến, mở lại Chuyến đi ở 390 × 900. Đếm GET expenses/overview khi dừng ở đầu trang và sau khi cuộn hết 20 thẻ đầu. Mở Hôm nay.

**Kết quả và ảnh hưởng**

Một yêu cầu danh sách, thêm 7 yêu cầu chi phí ban đầu, tăng lên tổng cộng 20 cho 20 mã chuyến sau cuộn. Hôm nay tải 2 trang danh sách và 1 tổng chi phí. Không ghi nhận lỗi HTTP. Đây là tải tăng theo số thẻ, chưa có phép đo chi phí hạ tầng thực.

**Đối chiếu mã**

Mỗi thẻ tới gần màn hình trong phạm vi 200 px tự tải tổng quan, kể cả khi chỉ cần tổng chung. API còn đọc thành viên, hồ sơ và tổng riêng. Hôm nay lấy lần lượt các trang để chọn chuyến.

**Đề xuất**

Ưu tiên số tổng chung tối thiểu trong truy vấn gộp có kiểm tra quyền. Chỉ tải chi tiết ở Chi phí. Cân nhắc truy vấn chuyến đang đi theo ngày. Đo số lần đọc thực tế và độ trễ trước khi đổi cấu trúc dữ liệu.

**Điều kiện nghiệm thu**

So sánh 2, 20 và 100 chuyến. Mục tiêu thử nghiệm là tối đa một lượt tổng hợp bổ sung mỗi trang. Tổng phải đúng sau cập nhật và thu hồi, không trả dữ liệu chi riêng cho thẻ hoặc người chỉ xem.

[Trips.tsx:43](../../../src/apps/web/src/features/Trips.tsx#L43) · [Trips.tsx:773](../../../src/apps/web/src/features/Trips.tsx#L773) · [expenses.ts:97](../../../src/services/api/src/expenses.ts#L97) · [lib/catalog.ts:5](../../../src/apps/web/src/lib/catalog.ts#L5) · [trips.ts:345](../../../src/services/api/src/trips.ts#L345)

[hub](evidence/hub.txt)

### TM-10

**P2 · Cần đối chiếu nơi lưu ảnh với thông báo quyền riêng tư**  
Dữ liệu · Mã + trang công khai

**Cách tái hiện**

So sánh hai bản ngôn ngữ ở /privacy với mã xử lý ảnh của API và cấu hình nhà cung cấp được phê duyệt.

**Kết quả và ảnh hưởng**

Trang nêu Firebase, Vercel, Resend và các dịch vụ bản đồ. Mã có đường xử lý ảnh dùng cấu hình Supabase, tên này chưa xuất hiện trên trang. Chưa xác minh cấu hình đang hoạt động hoặc dữ liệu nào đã đi tới dịch vụ đó.

**Đối chiếu mã**

Mô tả nhà cung cấp và luồng ảnh trong mã cần được đối chiếu với vận hành. Chưa đủ cơ sở kết luận vi phạm hoặc lộ dữ liệu.

**Đề xuất**

Rà soát nơi xử lý ảnh, mục đích, thời gian lưu, xoá và các bản sao cùng người phụ trách. Đồng bộ hai ngôn ngữ theo thực tế đã xác nhận, không đưa khoá hoặc tên tài nguyên nội bộ vào tài liệu.

**Điều kiện nghiệm thu**

Có bảng đối chiếu luồng dữ liệu với dịch vụ thực tế. Mỗi luồng đang bật đều được giải thích nhất quán. Kiểm tra liên kết từ giao diện xuất và xóa dữ liệu.

[media.ts:14](../../../src/services/api/src/media.ts#L14) · [privacy.html:28](../../../src/apps/web/public/privacy.html#L28) · [privacy.html:43](../../../src/apps/web/public/privacy.html#L43)

[content](evidence/content.txt)

### TM-11

**P3 · Liên kết logo chỉ rộng 20 px trên màn hình nhỏ**  
Giao diện · DOM · Edge

**Cách tái hiện**

Mở danh sách chuyến hoặc Khám phá ở 320 px, đo khung liên kết có tên TripMate trên thanh đầu.

**Kết quả và ảnh hưởng**

15 trong 24 màn có liên kết logo khoảng 20 × 26 px ở 320 px. Vùng bấm hẹp có thể bất tiện khi thao tác một tay. Chưa thử tỉ lệ bấm nhầm trên máy thật.

**Đối chiếu mã**

Khi ẩn chữ của thương hiệu ở màn hẹp, vùng liên kết co theo biểu tượng.

**Đề xuất**

Tăng vùng bấm bằng khoảng đệm mà vẫn giữ nguyên kích thước biểu tượng và khoảng cách giữa các nút.

**Điều kiện nghiệm thu**

Thử mục tiêu cảm ứng khoảng 44 × 44 px, không lấn nút bên cạnh và không ép xuống hàng ở 320 px.

[components/tripmate/AdaptiveShell.tsx:243](../../../src/apps/web/src/components/tripmate/AdaptiveShell.tsx#L243) · [styles.css:130](../../../src/apps/web/src/styles.css#L130) · [journal.css:355](../../../src/apps/web/src/journal.css#L355)

[matrix](evidence/matrix.txt)

### TM-12

**P3 · Khó phân biệt các nút đánh dấu đã đọc**  
Giao diện · Mã + ảnh

**Cách tái hiện**

Tạo bốn thông báo chưa đọc. Xem các nút biểu tượng và tên truy cập của chúng khi duyệt riêng theo nút.

**Kết quả và ảnh hưởng**

Bốn nút cùng mang tên “Đánh dấu đã đọc”. Khi chỉ nghe danh sách nút, thiếu thông tin để chọn đúng thông báo. Chưa chạy trình đọc màn hình thật.

**Đối chiếu mã**

Nút đặt aria-label cố định và thiếu tham chiếu đến tiêu đề riêng của hàng.

**Đề xuất**

Gắn tên thao tác với nội dung ngắn đã hiển thị hoặc liên kết tới tiêu đề từng hàng. Khi nút biến mất sau khi bấm, giữ tiêu điểm ở vị trí có thể tiếp tục.

**Điều kiện nghiệm thu**

Kiểm tra tên từng nút tiếng Việt và Anh, điều hướng bàn phím và trình đọc màn hình sau khi đánh dấu đã đọc.

[Notifications.tsx:260](../../../src/apps/web/src/features/Notifications.tsx#L260)

[matrix](evidence/matrix.txt)

[Bốn nút đánh dấu đã đọc](images/phone-notifications.webp)

### TM-13

**P3 · Phòng chat di động thiếu tiêu đề cấp một hiển thị**  
Giao diện · DOM + mã

**Cách tái hiện**

Đi thẳng vào hội thoại nhóm ở ba độ rộng nhỏ rồi so với 1440 px.

**Kết quả và ảnh hưởng**

Ở 320, 390 và 768 px không thấy h1 hiển thị, tên phòng là h2. Liên kết Bài viết nhóm chỉ cao khoảng 16 px ở 320. Đây là rủi ro điều hướng, chưa phải kết luận về tuân thủ trợ năng.

**Đối chiếu mã**

Tiêu đề cấp một nằm trong danh sách hộp thư đã ẩn. Phòng chat dùng tiêu đề cấp hai chung cho cả hai bố cục.

**Đề xuất**

Cho tên hội thoại làm tiêu đề chính khi chỉ có một cột và kiểm tra liên kết nhóm bằng cảm ứng. Tránh lặp tiêu đề khi khung danh sách xuất hiện.

**Điều kiện nghiệm thu**

Duyệt tiêu đề và quay về hộp thư ở bốn độ rộng. Tên cuộc trò chuyện vẫn xác định được sau khi đổi phòng.

[Connections.tsx:820](../../../src/apps/web/src/features/Connections.tsx#L820) · [Connections.tsx:865](../../../src/apps/web/src/features/Connections.tsx#L865)

[matrix](evidence/matrix.txt)

[Phòng chat trên màn hình nhỏ](images/matrix-chat-320.webp)

### TM-14

**P3 · Ngày thứ 366 vượt giới hạn của thanh chọn ngày**  
Lịch trình · API + mã

**Cách tái hiện**

Tạo chuyến từ 01/01/2027 tới 01/01/2028, thêm điểm ngày cuối rồi dời cả chuyến một ngày. Đối chiếu bộ chọn ngày và hợp đồng lịch.

**Kết quả và ảnh hưởng**

API lưu và dời hoạt động thành 02/01/2028. Thanh chọn nhanh và ghép tuyến giới hạn 365 ngày. Theo mã, DayRail đưa chỉ số vượt phạm vi về 0. Chưa thao tác tay ngày 366 trên giao diện, chưa thấy mất dữ liệu.

**Đối chiếu mã**

Ngày tuyệt đối và chỉ số ngày có giới hạn khác nhau. Mẫu tạo chuyến kiểm tra thứ tự ngày nhưng không giới hạn số ngày theo cùng quy tắc.

**Đề xuất**

Chọn giới hạn sản phẩm rõ ràng, dùng chung cho API và UI. Giữ đường đọc và sửa được các chuyến dài đã có.

**Điều kiện nghiệm thu**

Kiểm tra 364, 365, 366 ngày và qua năm nhuận khi tạo, dời, ghép, thêm điểm, mở lại. Nếu từ chối thì báo trước khi ghi.

[journey.ts:15](../../../src/packages/api-contract/journey.ts#L15) · [journey.ts:28](../../../src/packages/api-contract/journey.ts#L28) · [Planner.tsx:525](../../../src/apps/web/src/features/Planner.tsx#L525) · [DayRail.tsx:16](../../../src/apps/web/src/features/DayRail.tsx#L16) · [RouteMerge.tsx:29](../../../src/apps/web/src/features/RouteMerge.tsx#L29)

[probes](evidence/probes.txt)
