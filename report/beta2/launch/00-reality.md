# TripMate Beta 2 · Kiểm kê trước phát hành

12/12/2026, giờ Việt Nam. Đây là lần đọc trước khi thay đổi mã ứng dụng. Không dùng kiểm thử cục bộ làm bằng chứng phát hành.

| Phạm vi | Trạng thái | Kiểm chứng và giới hạn |
|---|---|---|
| Kho mã | VERIFIED | HEAD Tripmate_beta2 67ec951369b4d02ddd6c965d47821e3a668883af có sửa đổi và tệp chưa theo dõi. So sánh qua Git index riêng với caedd070ebcd70792b10333faa735e8175ff37e7 không thấy chênh lệch mã ứng dụng, hợp đồng, Firebase, script. Đã giữ mốc codex/prelaunch-backup tại caedd07, kế tiếp 609fd9c. Không reset index hoặc đổi nhánh của người dùng. |
| UI trước vòng này | PARTIAL | ZIP Final Polish có 1.217 PNG trong đó 1.213 mục manifest, 474 ảnh matrix và 474 ảnh baseline/matrix. Một số ảnh chụp ở 3270515. Có 24 kết quả axe, một số phép thử tương phản chưa kết luận. Nhật ký regression-summary ghi 28 kiểm thử, flows ghi PASS ABCDE, có log bốn engine và build cũ. Chưa nghiệm thu lại 23 màn hình trên release mới hoặc iPhone thật. Lần tối ưu sau đó có số đo riêng ở docs/first-open.md. |
| Mã và Emulator | VERIFIED | React 19 + Vite, Hono, Firebase Admin và các worker thật có trong source. OpenAPI 3.1.0 có 66 đường dẫn, 80 tổ hợp method/path. Phân tách tài khoản, phân quyền và bộ kiểm thử tồn tại, chưa chứng minh runtime cloud mới. |
| Production Web | PARTIAL | HTTPS / và /community của heytripmate.me có Flutter bootstrap, chưa có Beta 2 React. Phiên bản Hosting để đối chiếu trước rollout là sites/tripmate-518b6/versions/9010b45f92f90a71. |
| Production API | MISSING | https://api.heytripmate.me/api/health trả 200, service tripmate-auth-otp. GET /v1/capabilities và /v1/openapi.json đều 404. Không thay ứng dụng cũ trước khi qua staging. |
| Production Firebase | PARTIAL | CLI xác nhận tripmate-518b6 ACTIVE, Web App và vùng nam5. Admin đọc được Auth, Email/Password bật, domain được cho phép, có tài khoản. Chỉ liệt kê tên collection gốc, có 5 và chưa có beta2*. Không tải nội dung người dùng. Có 13 index trên cloud, thiếu bộ beta2Posts. Ruleset đang chạy có mã 5b73bd75-e824-4356-ab12-ed396d9e871b. Chưa xác thực IAM tối thiểu hay luồng OTP. |
| DNS | VERIFIED | A 199.36.158.100, TXT hosting-site=tripmate-518b6, api CNAME Vercel. Có TXT DKIM resend._domainkey, send có MX và SPF. DNS chưa chứng minh thư đến hộp thư. |
| Email | PARTIAL | Vercel Production có tên biến cho Admin, Resend, OTP secret, origin, sender và provider. Health cũ báo đã cấu hình. Cần xác minh gửi, nhận, hết hạn, thử lại trên dịch vụ thật. |
| Media | BLOCKED | Có mã tạo URL ký, WebP và kiểm tra quyền, Vercel chưa có URL/key Supabase. Cần bucket private riêng cho từng môi trường và xác minh đọc lại. |
| Staging | MISSING | Tại thời điểm kiểm kê chưa có dự án Firebase TripMate staging hiển thị trong tài khoản và chưa có biến Vercel Preview. Không trỏ thử nghiệm vào database đang chạy. |
| Dữ liệu | PARTIAL | Catalog source có 4 địa điểm, ảnh có nguồn, chỉ một mục có tọa độ. Nhiều thành phần chỉ đọc trang đầu. Phần ngày Memories dùng múi giờ máy. Có dữ liệu demo trong thư mục public, cần loại khỏi build. |
| Vận hành | BLOCKED | Vercel hiện là Hobby. Cần xác nhận mục đích sử dụng. Chưa có biên nhận staging, smoke production, khôi phục, đo hoạt động thật, hay pilot. |

Đối chiếu bằng Git, zipfile, Firebase CLI, Firebase Admin và API quản trị chỉ đọc, Vercel CLI, Google DNS và HTTPS trực tiếp. Báo cáo không lưu khóa, token, email hay nội dung tài liệu riêng. Các bước tạo staging sau thời điểm này được ghi riêng.
