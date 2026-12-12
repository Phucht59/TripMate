# Vận hành nhóm QA · 12/12/2026

## Những gì thực sự chạy

- Web https://heytripmate.me và API https://api.heytripmate.me cùng phiên bản d5a6df26154674c85b6713e8315fcecfb172b39b. Firebase Hosting phục vụ Web. API Hono nằm ở Vercel auth-otp-vercel, deployment dpl_8KJPyNBzW4bDWQ9bM56rWfjQM2ue. Không sửa DNS, khóa hoặc gói thanh toán.
- Resend vẫn phục vụ OTP tài khoản thật. Đã xác minh cấu hình và DNS trong lần này. Lần thử OTP qua hộp thư thật thuộc lần phát hành trước. Mười hồ sơ production không có đăng nhập và không thể yêu cầu OTP. Thông tin Firebase Auth của chủ nhóm được giữ nguyên. Chủ nhóm cần hoàn tất hồ sơ nếu thấy màn hình chào mừng Beta 2.
- Lượt thử staging trước khi sửa dùng 10 danh tính Firebase riêng, xác minh bằng action link nội bộ. Từng phiên Edge đăng nhập và gửi một tin qua giao diện. Các tác vụ khác dùng API với phiên của từng người. Không dùng tài khoản hay email thật để đóng vai người khác. Đã xóa dữ liệu thử nghiệm staging sau từng lượt, giữ bộ đếm quota.
- Trên production, tác vụ do chủ sở hữu yêu cầu chỉ tạo hồ sơ dữ liệu. Nhóm có 11 thành viên gồm 10 hồ sơ QA và chủ nhóm. Đây là nội dung mô phỏng tĩnh. Không có bot chạy nền. Quyền đọc bài nhóm phụ thuộc danh sách thành viên tại từng lần truy cập. Không thể tự theo dõi để có quyền truy cập. Chỉ thành viên được xem hồ sơ mẫu. Chat không tự cấp quyền chỉnh sửa lịch trình. Người dùng hiện có là chủ chuyến và chủ nhóm, có thể quản lý thành viên.
- Dữ liệu production được xác minh bằng đọc lại cơ sở dữ liệu, kiểm tra các tuyến ẩn danh và kiểm tra endpoint công khai. Kiểm thử đăng nhập với dữ liệu tương đương chạy trong emulator. Không đăng nhập thay chủ tài khoản. Nội dung có nhãn QA, không đưa vào nguồn cấp công khai. Không dùng dữ liệu này để đo tương tác của người thật.

## Lưu trữ và quyền riêng tư

67 tài liệu tạo cùng một lần ghi có điều kiện, mỗi đường dẫn yêu cầu chưa tồn tại. Gồm 30 tài liệu cho 10 hồ sơ (members, beta2Profiles, beta2Accounts), 10 bài, 10 bình luận, 10 tin nhắn và 7 tài liệu cho nhóm, thông báo, lịch trình cùng các tham chiếu của chủ sở hữu. Mỗi bài chỉ lưu ID của nhóm, không nhân bản bài cho 11 người. Tệp đính kèm dùng tham chiếu đến catalog hoặc chuyến đi. Không tải ảnh trùng lên Supabase để minh họa. Mã nhóm và dấu qaBatch cho phép kiểm kê theo bộ dữ liệu. Không dùng tên, tiền tố QA hoặc bộ lọc theo thời gian để xóa hàng loạt.

Ứng dụng loại người bị gỡ khỏi các lần đọc sau, kiểm tra cả API chi tiết, bình luận và ảnh. Lần đọc lịch sử nhóm chỉ phân giải mỗi liên kết một lần trong phạm vi một yêu cầu. Với nhóm 10 người, khi chỉ kiểm tra tư cách nhận thông báo, bỏ được 9 lần đọc trạng thái và tối đa 18 lần đọc chặn hai chiều của thành viên khác. Đây là phép đếm theo mã. Không giữ cache quyền giữa các phiên.

Hai bucket Supabase tripmate-private và tripmate-staging là private, chỉ WebP tối đa 1 MiB. Khi người dùng xóa bài, server kiểm tra tác giả, liên kết bài với media, trạng thái thu hồi và các tham chiếu khác trước khi yêu cầu xóa object. Giữ biên nhận Firestore. Nếu gặp media-cleanup-pending trong log, đối chiếu request ID và tài liệu beta2Media có retiring nhưng thiếu removedAt, sau đó thử lại DELETE bằng quyền tác giả. Kiểm tra lại sau khi URL ký hết hạn. Không xóa trực tiếp bản ghi storage.objects. Tham khảo [Supabase Storage](https://supabase.com/docs/guides/storage/management/delete-objects) và [thời hạn upload](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl).

Chưa cài quét orphan định kỳ hoặc PITR. Theo dõi dashboard Firestore, Supabase, Vercel và Resend, đánh giá khi dùng 70% quota, giới hạn ảnh và dừng mở rộng pilot ở 90%. Trước khi dọn nhóm, đối chiếu đúng batch, tài liệu chủ, liên kết và nội dung mới phát sinh. Chỉ xóa khi chủ nhóm yêu cầu. Bảo toàn nội dung mới và dữ liệu của chủ nhóm. Không xóa tài khoản Auth thật.

## Chạy lại kiểm tra

Dùng PowerShell 7 từ thư mục src. Hướng dẫn SDK và emulator ở [04-operations](../beta2/launch/04-operations.md). Tệp .local chứa cấu hình riêng, không đưa lên Git. Với terminal không đặt biến emulator và Firebase CLI đã đăng nhập đúng dự án, kiểm tra phạm vi nhóm bằng biến môi trường TRIPMATE_CIRCLE_OWNER chứa email chủ nhóm. Không ghi địa chỉ vào Git.

```powershell
$release = 'd5a6df26154674c85b6713e8315fcecfb172b39b'
node scripts/monitor-cloud.mjs prod $release
node scripts/check-hosted-web.mjs prod
node scripts/migrate-beta2.mjs prod --reconcile
node scripts/provision-private-circle.mjs check $release
```

Chế độ check không ghi lên cloud. Chế độ create chỉ dành cho việc cấp nhóm được ủy quyền. Chỉ kiểm tra với chủ nhóm ban đầu. Không chạy create trên một tài khoản khác để sửa lỗi. Định danh dựa trên chủ nhóm. Phiên bản đầu dùng thời gian ghi thông báo để sắp thứ tự ID. Trình kiểm tra mới tái sử dụng mốc đó thay vì sinh ID mới khi đọc lại. Lượt kiểm tra thứ hai đã xác minh lại toàn bộ 67 tài liệu.

Trong một terminal riêng, để chạy kiểm thử UI cục bộ với Auth và Firestore giả lập, dùng JDK 21, đã cài dependencies và Edge.

```powershell
. ./scripts/travel-local.ps1
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
firebase/node_modules/.bin/firebase.cmd emulators:exec --only auth,firestore --config firebase/firebase.json --project demo-tripmate-foundation "node scripts/seed-beta2-demo.mjs > .local/refine/demo.json && node scripts/check-private-circle.mjs"
firebase/node_modules/.bin/firebase.cmd emulators:exec --only auth,firestore --config firebase/firebase.json --project demo-tripmate-foundation "node scripts/seed-beta2-demo.mjs > .local/refine/demo.json && node scripts/check-release-ui.mjs"
```

Không chạy seed trên production. scripts/ten-personas.mjs khóa cứng vào staging và tạo tài khoản Firebase tạm thời. Script này cần xác nhận phạm vi staging trước khi chủ động chạy lại nếu không muốn phát sinh thêm tài khoản thử.

## Khôi phục

Trước lần này, phiên bản Web ad7f12ce888a962b và API dpl_4KNUeduTeV5n9gAi8MCURSy5hCdg cùng SHA 0db2c37. Nếu cần quay lại, kiểm tra điểm khôi phục còn tồn tại, giữ chính sách ẩn hồ sơ mẫu và ngừng hiển thị dữ liệu nhóm trước khi chuyển bản cũ vốn chưa hỗ trợ nhóm kín. Giữ nguyên dữ liệu khi rollback. Xem chi tiết quy trình ở 04-operations. Không thực hiện diễn tập rollback trên dữ liệu thật.
