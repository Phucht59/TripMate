# TripMate Beta 2 · Vật liệu và tương tác

Mốc so sánh là 6910b50. Mã mới dùng React 19, TypeScript, Vite, Tailwind 4, cấu hình shadcn hiện có và npm. Không đổi logo, lockfile hoặc Firebase Rules.

## Chọn vật liệu

Đã đối chiếu [tài liệu đầy đủ](https://liquidglass.onemorethink.dev/llms-full.txt), [registry](https://liquidglass.onemorethink.dev/r/liquid-glass.json), [changelog](https://liquidglass.onemorethink.dev/changelog) và [mã 7780238](https://github.com/bilalgursen/liquid-glass/tree/7780238/src/components/liquid-glass). Nhật ký ở src/docs/content.ts ghi 3.4.8, 11/12/2026. Cả 38 tệp của registry khớp nguồn upstream sau chuẩn hóa khoảng trắng đầu cuối. Registry yêu cầu @ui-sdk/core và @ui-sdk/react beta.13. MIT, giữ giấy phép bên cạnh mã thư viện.

Giữ bản đã tích hợp và phần chuẩn bị shader bất đồng bộ của TripMate. Không ghi đè toàn bộ thư viện bằng registry mới. Bản đang dùng hỗ trợ các thuộc tính cần thiết ở GlassLayer. Không cần sửa GLSL. Điều chỉnh riêng ở glassMaterial.ts, LiquidGlassSurface.tsx và interaction.css. Các trị số sau là lựa chọn thiết kế của TripMate.

| Vai trò | Nơi dùng | Tint sáng / tối | Blur | Độ sâu / khúc xạ | Zoom / sáng viền |
|---|---|---|---|---|---|
| Kính trong | Thanh chọn trong Đã lưu | .32 / .39 | 5 | .38 / .86 | 1.012 / .36 |
| Kính trên ảnh | Today | .62 / .62 | 8 | .38 / .86 | 1.012 / .42 |
| Lớp phủ ảnh CSS | Chú thích ảnh và nút trên album | Tối | Theo ảnh | Không mô phỏng khúc xạ | Viền CSS |
| Nền đặc | Bài, form, menu, xác nhận, thông báo, drawer, sheet, phân đoạn, chat và timeline | Theo theme | 0 | Không | Không |

Các cấu hình WebGL dùng material clear. Tăng tint ở ảnh để giữ độ đọc. Chế độ tinted của thư viện lấy màu từ host và không phản chiếu môi trường nên không dùng cho dock cần nhìn xuyên. Bezel uốn hình ở mép, frost trộn hình đã làm mờ trên màn hình, tint phủ màu, mirror lấy màu quanh viền. Đây không phải tán xạ thể tích. Không chạy live trong ứng dụng. Chỉ ô chuyển động của /optics.html trên Vite dev dùng live. Không đóng gói trang này vào bản build.

Chỉ hai vị trí dùng WebGL. Điều hướng dưới chỉ dùng CSS blur 14px để tránh vẽ lại Feed khi cuộn. Giới hạn một bề mặt quang học nhìn thấy, một engine dùng chung. CSS trong khi chờ shader, trên thiết bị cảm ứng coarse, Safari, reduced motion, reduced transparency, thiết bị ít tài nguyên hoặc thiếu WebGL2 hay KHR_parallel_shader_compile. Khi canvas đã vẽ, data-glass-host với data-glass-ready gỡ nền CSS. Desktop Community không khởi tạo WebGL. Không dùng blur, shader hay nền xuyên thấu cho xác nhận, thanh phân đoạn, menu, thông báo và trình soạn bài.

## Danh mục và quy tắc tương tác

| Nhóm | Thành phần | Hành vi và trạng thái |
|---|---|---|
| Điều hướng | AdaptiveShell, sidebar, rail, mobile app bar, bottom navigation | NavLink giữ URL và aria-current. Thu gọn giữ nhãn truy cập. Trở về theo trang nguồn. Tạo mở lựa chọn, không phải tab nội dung. |
| Chuyển nội dung | Bộ lọc, chip, nhóm nút, phân đoạn, tab cục bộ | aria-pressed và nhãn rõ. Hành trình chuyển URL bằng link. Radio, checkbox và switch dùng input gốc. |
| Thao tác | Nút chính, phụ, văn bản, biểu tượng, nhóm nút | Nhãn cho icon-only, hover, focus-visible, pressed, disabled khi không đủ điều kiện hoặc đang gửi. Tách màu nguy hiểm khỏi CTA. |
| Menu | ActionMenu, menu ngữ cảnh bài viết, chọn địa điểm, quyền xem, dropdown | Neo theo nút, lật dọc và giới hạn theo viewport. Dùng disclosure với link/nút thật. Mũi tên, Home, End, Tab, Escape. Đóng khi click ngoài hoặc chuyển focus. |
| Tạo | Popover desktop và sheet mobile | Ba đường dẫn riêng cho bài, chuyến đi và cẩm nang. Co giãn từ điểm neo. Escape trả focus. |
| Hộp thoại | Modal, drawer thông báo, sheet chi phí, xác nhận, so sánh xung đột | Native dialog giữ focus. Escape đi từ lớp trong ra ngoài. Không đóng ngoài ý muốn với form có dữ liệu. Drawer và composer hỗ trợ click nền. Hủy được ưu tiên trong alertdialog. |
| Phản hồi | Message, Empty, trạng thái nội tuyến | Loading và success theo ngữ cảnh, lỗi có role alert. Không tạo toast thành công trước phản hồi. Lỗi cần xử lý không tự biến mất. |
| Chọn nhiều | Saved, thanh chọn nổi, chọn điểm | Đếm bằng role status, checkbox, bỏ chọn và chuyển sang tạo chuyến. Giữ vùng cuộn và safe area. |
| Nội dung | PostCard, GuideAttachment, thẻ địa điểm, chuyến, album, trình xem ảnh | Giữ phân cấp tác giả và dữ liệu thật. Xem ảnh giữ tỷ lệ. Hành động tùy quyền, không giả lượt tương tác. |
| Liên lạc | Hội thoại, bong bóng, tệp và địa điểm, thông báo | Giữ nội dung soạn khi đổi kích thước. Xác nhận trước khi xóa thành viên. Phân biệt quyền chat và chuyến đi. |
| Lịch trình | Day, timeline, Inspector | Chọn ngày, đổi giờ và ngày qua input gốc. Xóa trong vùng phụ. Giữ nháp khi hủy hoặc 409, không tự tăng revision. Viewer không có editor. |
| Chi phí | Hàng chi, form số tiền, nhóm loại, chia tiền | Giữ nguyên tiền tệ và quyền riêng tư. Tách sửa và xóa. Hiển thị lỗi thay vì đóng khi thất bại. |
| Biểu mẫu | Text, tìm kiếm, OTP, date/time, post composer, guide editor | Nhãn gắn input. Cho dán OTP, không tự gửi. Đổi loại bài giữ nháp. Lưu nháp trong phiên, không cam kết còn sau tải lại. Chặn gửi lặp. |
| Rủi ro cao | ConfirmRemoval, chuyển chủ, thu hồi, chặn, yêu cầu xóa tài khoản | Nêu hệ quả, hủy và xác nhận riêng. Chờ phản hồi, ngăn đóng lúc ghi. Xóa tài khoản giữ OTP và trạng thái xử lý riêng. |

## Xóa bài

GET trả canDelete theo UID đã xác thực. DELETE /v1/posts/{postId} yêu cầu member và kiểm tra lại UID trong transaction. Khác chủ hoặc không tồn tại đều trả 404. Ghi withdrawn và withdrawnAt một lần. Gửi lại sau mất phản hồi trả cùng kết quả. Hành động thu hồi khỏi giao diện, không xóa vật lý lịch sử lưu trữ. postVisible chặn đọc bài, ảnh, bình luận và ghi bình luận sau thu hồi. Không có Undo. Chỉ sau ok=true mới cập nhật danh sách ID đã thu hồi trong phiên, dùng chung giữa Feed, Explore, Profile và Detail.

## Tái kiểm tra

Dùng demo-tripmate-foundation và fixture emulator cục bộ. Không dùng tài khoản thật. Đặt TRIPMATE_AUDIT_FIXTURE trỏ đến JSON do seed-beta2-demo tạo. Các script trình duyệt kết nối localhost cổng 4173.

- node scripts/check-glass-lab.mjs
- node scripts/check-glass-surfaces.mjs
- node scripts/check-glass-performance.mjs
- node scripts/check-optical-actions.mjs
- node scripts/ui-browser-zoom.mjs
- node scripts/ui-responsive-regression.mjs
- node scripts/ui-visual-acceptance.mjs
- node scripts/ui-visual-audit.mjs --matrix --portrait-fixture .local/optic/matrix
- npm run lint, npm run build, npm test, npm run test:browser:shell, npm run test:browser:planner, npm --prefix firebase run test:rules
