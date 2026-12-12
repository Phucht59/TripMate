# Biên bản production · 12/12/2026

[Web chính thức](https://heytripmate.me/) · [API health](https://api.heytripmate.me/api/health) · [Phiên bản Web](https://heytripmate.me/release.json)

**Đã mở Beta 2 trên tên miền thật.** Tại thời điểm kiểm tra, Web và API cùng phục vụ 0db2c37b1ef532dc5a76d21735d3dc0fd97a3280. Kiểm tra 20 bước ghi nhận 19 đạt theo phương pháp trong bảng và 1 đạt một phần. Chỉ nên mời nhóm nhỏ khi theo dõi mức sử dụng. Không thay đổi DNS, billing hoặc gói dịch vụ.

## Nhật ký phát hành

| Thành phần | Bằng chứng |
|---|---|
| Staging | tripmate-stg-518b6.web.app và tripmate-stg-api-518b6.vercel.app. Kiểm tra sức khỏe 12/12, kiểm tra 2 danh tính Firebase, OTP qua hộp thư thật và kiểm tra ảnh độc lập. |
| Web | Firebase Hosting tripmate-518b6, phiên bản live ad7f12ce888a962b, FINALIZED. Đọc lại 52 tệp qua HTTPS, so SHA-256 từng byte với thư mục phát hành. |
| API | Vercel trip-mate8/auth-otp-vercel trên Hobby cá nhân. Kiểm tra candidate khi chưa chuyển tên miền, sau đó promote dpl_4KNUeduTeV5n9gAi8MCURSy5hCdg. Trạng thái Ready. |
| Firestore | 13 chỉ mục cũ và 3 chỉ mục beta2Posts đều READY. Ruleset 45b3aac2-0892-4c0c-bb34-5d45ed36a244. Không nhập tài khoản hay fixture từ emulator. Đối chiếu 4 địa điểm trong catalog phiên bản beta2-001 cùng 8 ảnh. |
| Auth | Email/password, chính sách 12–128 ký tự, không ép nâng cấp lúc đăng nhập. Vercel OIDC đổi lấy danh tính Google theo môi trường. Thử hai lần đăng ký và xác minh độc lập trên Edge. |
| Supabase | Edge Function tripmate-media v1. Vercel ký yêu cầu bằng khóa riêng theo bucket. Đọc lại tệp 56.588 byte trùng SHA-256. Sau khi dọn, truy vấn tổng hợp cho thấy cả hai bucket đều private, mỗi bucket 0 object. |
| DNS và TLS | Lượt đầu 21h42 và kiểm tra lại 21h45 giờ Việt Nam. 17/17 kiểm tra đạt ở production gồm A, CNAME, DKIM, SPF, MX, CSP, CORS, health và SHA. Kết nối HTTPS hợp lệ theo kiểm tra mặc định của Node và trình duyệt. |
| Kết thúc | Xóa hai danh tính thử nghiệm và dữ liệu gắn với chúng. Đối chiếu tên các collection gốc có tiền tố beta2 trên cả hai môi trường, chỉ còn beta2ProviderQuotas. Giữ bộ đếm hạn mức và chống lạm dụng. |

## Kiểm tra sau khi phát hành

Lượt chạy scripts/check-live-mail.mjs prod bắt đầu gửi thư lúc 21h45 giờ Việt Nam. Chủ hộp thư nhập mã trong trình duyệt. Hai địa chỉ cộng trong cùng một hộp thư tạo hai UID độc lập. Phần còn lại gọi trực tiếp API thật với ID token của từng UID. Chi tiết theo request ID ở evidence/production.txt. Tất cả giờ ISO có hậu tố Z dùng UTC.

| Bước | Kết quả | Cách quan sát |
|---|---|---|
| 01 HTTPS | Đạt | Trang chủ, chuyển tuyến SPA và CSP |
| 02 Đăng ký | Đạt | Firebase Auth trả đúng danh tính cho cả hai lần |
| 03 Nhận mã | Đạt | Hai thư Resend tới hộp thư kiểm soát, hai mã được sử dụng thành công |
| 04 Xác minh | Đạt | Hai phản hồi 200 có emailVerified, API account trả 200 |
| 05 Đăng nhập | Đạt | Mật khẩu đúng, vào ứng dụng sau đăng nhập |
| 06 Đăng xuất | Đạt | Trở về liên kết đăng nhập trên Edge |
| 07 Hồ sơ | Đạt | Onboarding và đọc lại handle sau khi tạo phiên mới |
| 08 Bài viết | Đạt | Đăng ảnh riêng, đọc lại và thu hồi, xóa media |
| 09 Tạo và lưu Place | Một phần | Lưu và đọc lại Hội An. Catalog được biên tập trong mã. Người dùng tạo điểm dừng riêng trong Planner được, chưa thể tạo bản ghi Place độc lập |
| 10 Living Guide | Đạt | Tạo Guide có một ngày và địa điểm |
| 11 Fork | Đạt | Tạo Trip từ version 1. Thu hồi Guide, vẫn đọc được Trip |
| 12 Planner | Đạt | Đổi giờ, ngày, địa điểm và ghi chú riêng, revision lên 2 |
| 13 Chi phí | Đạt | Lưu 100.000 VND riêng, người đồng hành nhận tổng rỗng |
| 14 Check-in | Đạt | Ghi nhận vào điểm dừng trên chuyến |
| 15 Memories | Đạt | Đọc đúng một kỷ niệm tạo từ check-in |
| 16 Chia sẻ | Đạt | Mời, chấp nhận Companion, preview không có khoảng giá riêng |
| 17 Thu hồi | Đạt | Chủ gỡ quyền, lần đọc kế tiếp trả 404 |
| 18 Timeout | Đạt ở nhánh mất phản hồi | Hủy đọc body sau khi server commit. Khôi phục receipt theo operationId, gửi lại cùng lệnh cho cùng kết quả. Không làm gián đoạn hạ tầng |
| 19 Xung đột | Đạt | Dùng operationId khác với revision cũ nhận 409 |
| 20 Lưu bền | Đạt | Đăng nhập Firebase lại, đọc đúng chi phí cá nhân ban đầu |

## Bảo mật và hồi quy

- Staging trả 401 với truy cập ẩn danh và token của tài khoản bị vô hiệu hóa, 403 khi chưa xác minh. Kiểm tra lại quyền với lời mời, DM và tài nguyên sau thu hồi. Kiểm tra người đã chặn, bài riêng, review chuẩn và export. CORS chặn origin ngoài danh sách. Chưa đo token hết hạn tự nhiên trong phiên dài.
- Trên staging, sai loại hoặc kích thước upload nhận 422. Media đã gắn trả 409 khi xóa. Người khác đọc ảnh hoặc xóa nhận 404. Kiểm tra lại hash và luồng thử lại. Yêu cầu không ký đến Edge Function bị từ chối.
- Lint, TypeScript, đối chiếu OpenAPI và build đạt. 34 kiểm thử gồm 5 Web, 8 OTP và danh tính, 12 API và 9 Rules. Bộ Rules thử thao tác atomic trên spikeTrips ở emulator. Phân quyền nghiệp vụ dùng Hono và được thử riêng trên cloud. Không suy rộng kết quả thành chứng nhận bảo mật.
- Edge, Chrome, Firefox, WebKit kiểm tra Auth ở 320×740 sáng và 1440×900 tối, sau đó mở Explore và đối chiếu API, CSP. WebKit ở đây là engine tự động hóa. Chưa có xác nhận trên iPhone vật lý.
- Hồi quy UI cục bộ trước lượt sửa đồng bộ token cuối cùng gồm 65 ảnh trạng thái, kiểm tra draft, bàn phím, thay đổi kích thước, mức thu phóng 125%, cỡ chữ 200% và các hành trình A–E. Đây là kiểm tra trạng thái, không phải xác nhận pixel từng ảnh. Không thêm hiệu ứng kính.
- Ba lượt đo cục bộ cho trung vị mở thông báo 81,4 ms, nội dung 153,6 ms, ghi nhanh 23 ms, Hôm nay 14,3 ms. Khung dài nhất 24,1 ms. Mốc trước tối ưu trong docs/first-open.md lần lượt 407,4 / 460,4 / 55,2 / 24,7 ms. Không dùng số này làm cam kết mạng production.
- Bản mã nguồn tách riêng cài npm ci, build, typecheck và đối chiếu hợp đồng thành công với Node 24.19.0, npm 11.17.0. Có cảnh báo gói phụ thuộc cũ, gồm ESLint 9 và một số gói OpenTelemetry. Lên lịch nâng cấp sau khi chạy lại bộ kiểm thử.

## Việc còn mở và giới hạn

| Ưu tiên | Rủi ro và xử lý |
|---|---|
| Trước khi mở rộng | M04 chỉ có bốn địa điểm có nguồn. Chưa mở chức năng tạo Place độc lập. Bổ sung quy trình đối chiếu trùng lặp và kiểm duyệt trước khi công khai địa điểm do người dùng tạo. |
| Trước khi tăng số người dùng | Theo dõi quota, dọn upload mồ côi và xử lý xóa tài khoản hiện cần người vận hành. Chưa có lịch cảnh báo bên ngoài, backup tự động hoặc PITR đã xác minh. Đã kiểm tra điểm quay lui, chưa chuyển ngược production hay phục hồi dữ liệu thật. Xem 04-operations. |
| Trước khi xác nhận toàn bộ vòng đời Auth | Đã thử OTP đăng ký. Cần diễn tập đặt lại mật khẩu, yêu cầu xóa qua thư thật và hoàn tất xóa dưới giám sát trên tài khoản thử riêng. Việc dọn tài khoản QA không thay thế quy trình này. |
| Trước khi mở thêm media | Stories tắt có chủ ý. Đã thử bài ảnh, chưa thử ảnh trong Memories trên cloud. Thiếu giao diện điều hành Moderation và lịch sử đầy đủ từng revision. |
| Vận hành | Hai bucket chung dự án Supabase. Xem lại biến Admin cũ sau thời hạn rollback. Chỉ dùng Hobby theo phạm vi cá nhân đã xác nhận. Chưa có dữ liệu pilot người dùng thật để tính retention, DAU hoặc chi phí mỗi người. |

Mã phát hành nằm ở nhánh Git cục bộ codex/launch. Nhánh codex/launch-evidence bổ sung tài liệu, mẫu biến môi trường và hai script kiểm tra sau phát hành. Nội dung ứng dụng đang phục vụ giữ nguyên. ZIP chỉ chứa phần mã Beta 2, không có lịch sử Git, tài khoản hoặc nhật ký thô của nhà cung cấp. Đọc manifest và SHA256SUMS để đối chiếu tệp.
