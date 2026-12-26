# Quyền, tác dụng phụ và phục hồi trong bản thử

[Danh mục 198 thao tác](thao-tac.md) được tạo từ [OpenAPI 3.1](../../../src/packages/api-contract/openapi.json). Các schema trong [api-contract](../../../src/packages/api-contract) là nguồn kiểm tra cấu trúc. [Sổ truy vết](ledger.json) ghi rõ vai trò, API, tình huống và bằng chứng theo từng chức năng. Mọi tên bộ thử dưới đây dùng với [lệnh chạy ở hồ sơ bàn giao](README.md).

## Từ màn hình đến dữ liệu

| Dòng dữ liệu | Quy tắc đọc, ghi và xử lý sự cố | Bộ thử đối chiếu |
|---|---|---|
| Phiên, hồ sơ, chặn | Firebase Auth cấp danh tính. Hono kiểm trạng thái thành viên, quyền tài nguyên và quan hệ trước khi trả chi tiết. Ẩn bài vẫn cho mở bằng đường dẫn khi còn quyền. Chặn ảnh hưởng hồ sơ, tìm kiếm, hộp thư, bài và thông báo. Không coi đường dẫn hoặc tài liệu trong cache là quyền truy cập. | security, preferences, profile |
| Nhóm, bài, tin 24 giờ | Kiểm tác giả, phạm vi nhóm và thời hạn trước khi trả ảnh, trích dẫn, bài hoặc liên kết được chia sẻ. Tách bản nháp theo tài khoản. Giữ mã thao tác khi thử lại. Sau khi thu hồi thì dữ liệu được phép xem ở đích không phụ thuộc việc người nhận đã đọc thông báo. | groups, publishing, drafts, story, circle |
| Địa điểm, nguồn, ảnh | Giữ ID gốc khi gộp, tra bí danh ở thời điểm đọc. Ghim tham quan và lối vào là hai trường khác nhau, có kiểm nguồn và ngày riêng. Quyền ảnh bìa biên tập hết hạn chặn cả hồ sơ báo cáo cũ. [Dịch vụ ảnh](../../../src/services/api/src/media.ts) ràng buộc chủ và mục đích, kiểm kích thước, giữ khóa tệp độc lập khi thử lại. Lệnh dọn kiểm liên kết và trạng thái thu hồi. Vé tải lên tồn tại 7.200 giây, cần kiểm dọn lại sau khi vé hết hạn nếu có tệp đến trễ. | visitor, pin, photos, admin |
| Khám phá, lưu, thư viện | Lọc quyền và nguồn trước khi xếp, kiểm lại khi trả. Tác vụ lập chỉ mục xuất phát từ thay đổi đã lưu. Tắt học xóa lịch sử học và loại phản hồi đến trễ. Lưu bằng loại và ID trong tài khoản, tách liên kết bộ sưu tập khỏi nguồn. Hủy lưu không xóa nguồn. | supply, skew, throughput, library, collections |
| Lịch, bình chọn, nhóm | Tài liệu chuyến, liên kết thành viên và kế hoạch hiện hành tách nhau. Ngày địa phương và múi giờ chi phối lịch. Chốt trên phiên bản hiện hành. Hết quyền trả trạng thái chung. Lời mời sai người và phiếu phát lại không được thay đổi số người hoặc số phiếu. | journey, restart, members, votes, planner, legs |
| Quỹ, khoản chi | Kiểm quyền quản lý quỹ độc lập vai trò chỉnh lịch. Dùng đơn vị tiền nhỏ nhất và kiểm hai vế theo từng đồng tiền. Tách sổ riêng. Người trả tạo hoặc hủy trước xác nhận, người nhận xác nhận hoặc tranh chấp. Tranh chấp giữ nguyên số dư. Người rời chỉ thấy phần đối soát của mình nếu đủ điều kiện. | balance, quick, migration và kiểm thử API |
| Hôm nay, vé, kỷ niệm, cẩm nang | Giữ việc đã ghé và ghi chú theo người. Dùng các trường cho phép để tạo cẩm nang. Đọc được bài công khai không đồng nghĩa có quyền xem lịch, vé, ảnh riêng, khoản chi hay điều kiện phát vào Khám phá. | now, today, departure, memories, sharing, guides, journey |
| Hộp thư và chuông | Trùng mã tin không tạo tin mới. Kiểm người gửi với cả bản ghi nhóm cũ. Mốc đã đọc có phiên bản. Tắt tiếng theo thiết bị không đánh dấu đã đọc. Khi mở lại phải còn quyền ở đích. | inbox, alerts, security, navigation, circle |
| Vận hành | Tách biên nhận, vụ, đề xuất và nhật ký. Kiểm khóa truy cập, phạm vi và phiên bản nhân viên trên máy chủ. Duyệt và thi hành tách bước. Xung đột chuyển về chờ khắc phục. Đóng vụ phải có bằng chứng khi quy trình yêu cầu. | [Admin theo vai trò](admin/huong-dan.md) |

## Khi gặp lỗi

- Lỗi 401 cần xác thực lại. 403 và 404 yêu cầu đánh giá lại quyền, bỏ nội dung cũ. Không tự tìm bằng tài khoản khác. 410 là biên nhận hoặc liên kết hết hạn. 422 trả tên trường được phép hoặc nhóm đầu vào. Không đưa dữ liệu đã nhập vào thông báo máy chủ.
- Xung đột 409 cần đọc bản hiện tại, so với ý định ban đầu rồi quyết định có gửi thay đổi mới. Giữ nguyên mã khi gửi lại đúng thao tác. Khi mạng rớt sau khi gửi, đối chiếu biên nhận theo người gửi và phiên bản trước khi tạo thao tác khác. [Hai lần khởi động dịch vụ](flows/restart.json) cho cùng một chuyến, một bản ghi, người ngoài nhận 404.
- Khi giới hạn tần suất, chờ theo gợi ý máy chủ. Với 503 chỉ thử lại tự động có giới hạn khi đọc an toàn. Hàng đợi DISC có [điểm vào](../../../src/services/api/src/disc/outbox.ts), [xử lý theo lô](../../../src/services/api/src/disc/hosting.ts) và [hạn mức](../../../src/services/api/src/disc/limits.ts). Kiểm phiên bản nguồn trước khi xử lý lại. Chạy lại bằng bộ `quota` và `throughput` trên dữ liệu mới, kiểm lượt ghi, tác vụ bỏ qua và cờ đồng ý. Không phát lại toàn bộ thông báo khi phục hồi.

## Kiểm nâng cấp và quay lui

1. Từ `src`, chạy riêng `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite migration`. Bộ thử [khởi tạo bản cũ](../../../src/scripts/tm94/migration.mjs) trên đúng dự án giả lập. Không cần tải dữ liệu thật.
2. [Tác vụ bổ sung](../../../src/scripts/tm94/migrate.mjs) chỉ điền `placeIds` vào kế hoạch hiện hành còn thiếu để tính ảnh hưởng khi sửa ghim. Không sửa hoạt động hoặc số phiên bản. Đọc lại trong giao dịch, bỏ qua nơi đã có trường hoặc không thuộc chuyến. Sau mỗi 40 tài liệu, lưu ranh giới trang ở `tm94Migrations/placeIdsV1`. Nếu dừng giữa trang, chạy lại từ ranh giới đã ghi. Nếu tác vụ khác đã dịch mốc, dừng và kiểm lại. Khi hết danh sách xóa mốc, không xóa kế hoạch.
3. [Kết quả](flows/migration.json) cho 86 kế hoạch. Ngắt sau trang đầu, đã ghi 36. Chạy tiếp ghi 45, tổng 81. Bản cập nhật đồng thời được giữ nguyên. Lặp lại ghi 0. Không sửa tài liệu ngoài phạm vi. Sổ chung giữ 120.001 VND, số bản ghi riêng chủ và thành viên là 1 và 0, người ngoài nhận 404.
4. Khi cần quay về trình đọc cũ, dừng tác vụ, tắt cờ quản trị, giữ nguyên các trường bổ sung. Bài thử mô phỏng thiếu trường trên duy nhất một bản sao thử, kiểm lịch và sổ, chạy tiến một lần cập nhật đúng 1 và so khớp dữ liệu. Không áp dụng bước xóa trường này lên bản dùng chung. Với thay đổi nghiệp vụ đã thi hành, dùng quy trình phục hồi có kiểm phiên bản, lý do và người duyệt độc lập. Không thay cả kho bằng ảnh chụp cũ.
5. Để so web cũ, dùng [lệnh đối chứng tách biệt](../../../src/scripts/tm94/compare.ps1). Dựng lại từ mốc `b86dbe94` trong thư mục cục bộ khác. Không di chuyển nhánh đang làm, không thay thế cấu hình dịch vụ. Dừng phiên thử đóng Auth và Firestore tạm, kết quả đã làm sạch được lưu riêng.

## Quyền riêng tư và phạm vi dữ liệu

- [Xuất và theo dõi yêu cầu](../../../src/services/api/src/admin/privacy.ts) kiểm chủ dữ liệu và phiên xác thực. Phiếu tải tồn tại 15 phút. Không lưu tệp xuất vào hồ sơ, không ghi mã tra cứu hoặc mã xác minh vào nhật ký. Bộ thử dùng hộp thư trong bộ nhớ. Đã thử hủy trước xử lý và bị chặn hủy khi đang xử lý.
- Phiên nhân viên giả lập có tuổi tối đa 30 phút và yêu cầu xác thực gần đây cho thao tác nhạy cảm. Không tái dùng phiên sau khi đổi vai trò. Cờ quản trị mặc định đóng ngoài trình giả lập. Không cấp quyền thật trong lần thử.
- Trước phát hành, chủ dự án cần quyết định thời hạn giữ bằng chứng, nhật ký, bản sao lưu và ngoại lệ khóa lưu giữ, cách xóa hoàn tất cùng nhà cung cấp, đầu mối cấp quyền nhân viên đầu tiên và phạm vi số liệu được phép thu. Đề xuất chỉ giữ bằng chứng tối thiểu trong thời gian xử lý và kháng nghị, hết hạn thì xóa phần riêng và giữ số liệu tổng hợp theo chính sách đã duyệt. Đây là đề xuất vận hành, chưa xác nhận tuân thủ hoặc xóa dữ liệu ngoài môi trường thử.

### Nhật ký truy cập trong QA

Bản chạy cục bộ dùng thời hạn thử 30 ngày cho tám hành động đọc nhạy cảm, gồm xem ảnh, chứng cứ và tra cứu hồ sơ. [Chính sách ghi và dọn](../../../src/services/api/src/admin/access.ts) chỉ bật khi dự án demo, máy giả lập và cờ Admin đều phù hợp. [Đường tra cứu](../../../src/services/api/src/admin/permissions.ts) lọc cả bản ghi cũ chưa có mốc hết hạn, từ chối con trỏ hết hạn. Không có thao tác sửa hoặc xóa nhật ký trên API.

[Bài thử AD-10](../../../src/scripts/tm94/admin-roles.mjs) tạo dữ liệu riêng để thử mốc hết hạn và gọi hàm dọn giới hạn 25 bản mỗi lần. Phiên QA thông thường tự bỏ kho thử khi kết thúc. Không dùng mốc này làm chính sách lưu chính thức. Chưa đặt lịch dọn cho hạ tầng thật. Trước khi vận hành cần duyệt thời hạn lưu, đối tượng áp dụng, ngoại lệ, chỉ mục truy vấn và lịch chạy nền.
