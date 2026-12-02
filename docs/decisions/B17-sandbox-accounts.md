# B17 · Tài khoản sandbox

B17 nối tiếp B16 theo roadmap. Owner đã xác nhận B16 trên iPhone trong chat. Bằng chứng B16 theo thiết bị và lần nâng cấp ở origin cũ được ghi theo phạm vi đã quan sát. [Ghi nhận B16](B16-local-trip-workflow.md#walkthrough-trên-iphone) · [Roadmap sản phẩm](B15-product-engineering-roadmap.md)

## Hành trình

1. Mở Chrome bằng `scripts/run-local.ps1 -Mode Dev -LowMemory`. Chọn **Fixture owner**. Auth Emulator xác thực tài khoản synthetic, rồi Firestore Emulator kiểm tra membership trên server trước khi mở phiên.
2. Mở **Account** để xem tên, định danh và tiểu sử từ hồ sơ Community đã có quyền. **Community profile** dùng cùng màn hồ sơ tác giả và chỉ hiển thị bài đã công bố còn đủ quyền. **Privacy & Data** mở báo cáo theo tài khoản hiện tại.
3. Tạo một Trip riêng, lưu một Place và thử áp một chỉnh sửa vào draft. Chọn **Account → Sign out and switch → Cancel** để kiểm tra draft còn. Xác nhận **Sign out** khi muốn đổi tài khoản.
4. Đăng nhập **Fixture member**. Kiểm tra Trips và Saved chỉ thuộc tài khoản này. Đăng nhập lại **Fixture owner** để xác nhận Trip và bookmark đã lưu vẫn còn. Draft chưa lưu của phiên đã đóng bị bỏ. **Fixture outsider** bị từ chối ở cổng membership.

## Ranh giới dữ liệu

- Mỗi phiên online có `ProviderScope` theo runtime và UID. Sign-out tháo shell và dọn ngữ cảnh nhập liệu của trình duyệt. Nếu Firebase Auth Emulator báo UID đã đổi hoặc mất, phiên fixture cũng đóng. Lần đăng nhập luôn kiểm tra lại Auth và membership.
- Nút xác nhận nêu rõ sign-out hủy draft của phiên và xóa prepared downloads theo B08. Lần mở web mới bắt đầu ở màn chọn tài khoản. Hành vi lưu bền của Trip, bookmark và recovery receipt theo tài khoản vẫn dùng repository hiện có.
- Hồ sơ hiện đọc từ dữ liệu synthetic do operator cấp, theo quyền Community hiện hành. B17 giữ việc sửa hồ sơ, đăng ký công khai và dùng danh tính thật ngoài phạm vi. B16 HTTPS trên iPhone tiếp tục dùng workspace local và dữ liệu IndexedDB theo origin. B17 chạy bằng Emulator loopback. B13G admission đóng, D09 `INCOMPLETE` và acceptance chính thức giữ trạng thái cũ.

## Kiểm thử

Chạy `scripts/verify-b17.ps1` sau khi nạp `.local/activate.ps1` và dừng phiên Emulator tương tác. Script dựng bản Flutter Web fixture, seed tài khoản và corpus synthetic vào Emulator tạm thời, kiểm thử trên Chrome rồi ghi `docs/evidence/b17-*/receipt.json`. Kịch bản chạy trên cùng context trình duyệt qua các tài khoản, kiểm tra profile, cancel, Trip, Saved, draft, link Trip cũ, tài khoản ngoài membership và trạng thái sau reload. Chỉ địa chỉ loopback được phép trong trình duyệt kiểm thử.
