# Chuyển động trong TripMate

Các ứng dụng lấy thời lượng và đường cong từ mục `motion` trong [tokens.json](./tokens.json). Chạy `npm run sync -w @tripmate/design-tokens` từ thư mục `src` sau khi sửa. Lệnh này tạo biến CSS và hằng số Swift, Kotlin.

| Biến CSS | Khi dùng |
| --- | --- |
| `--tm-motion-press` | Phản hồi tức thì khi chạm nút hoặc ảnh |
| `--tm-motion-fast` | Đổi màu, làm mờ, đóng menu |
| `--tm-motion-standard` | Hiện nội dung, đổi ngày, nhận phản hồi sau khi gửi |
| `--tm-motion-sheet` | Trượt dấu chọn, mở bảng, chuyển tiêu đề |
| `--tm-motion-expand` | Chuyển giữa hai bề mặt khác kích thước, như nút tạo và trình soạn |

Dùng `--tm-ease-standard` khi phải dừng chính xác ở mép màn hình. `--tm-ease-settle` cho phép nảy nhẹ ở biểu tượng và dấu chọn. `--tm-ease-exit` dành cho thao tác đóng.

## Khi thêm một màn hình

- Khai báo đường dẫn cần xử lý riêng trong [motion.ts](../../apps/web/src/lib/motion.ts). [useNavigationMotion](../../apps/web/src/components/tripmate/useNavigationMotion.ts) chỉ chạy với nội dung đích. Giữ thanh điều hướng, vị trí cuộn và vùng bấm cố định.
- Dùng `usePanelMotion` cho thay đổi cục bộ như chọn ngày. Truyền khóa của lựa chọn. Không truyền văn bản đang nhập hoặc phiên bản dữ liệu nền.
- Với nhóm nút, dùng `useSelectionMotion` cho phần tử `.tm-selection` hoặc `useSelectionSlide` cho dấu chọn CSS. Chỉ bắt đầu theo dõi khi hàng nút đã hiện.
- Giữ một hiệu ứng cho mỗi thay đổi. Màn ảnh, thông báo và trình soạn có chuyển động riêng. Tránh giữ ảnh chụp của trang trước hoặc làm chậm kiểm tra quyền xem.
- Kiểm tra `canMove()` trong JavaScript. CSS dùng `prefers-reduced-motion:no-preference` cho chuyển động trang trí. Thời lượng phát Khoảnh khắc, đếm ngược và chờ dữ liệu độc lập với thời lượng chuyển cảnh.

## Kiểm tra

Chạy `npm test -w @tripmate/design-tokens`, `npm test -w @tripmate/web` và `./scripts/tm94/check.ps1 -Suite motion`. Bộ thử nghiệm giao diện dùng tài khoản giả lập, đo hiệu ứng thật và kiểm tra thao tác chuyển nhanh, quay lại, nhập liệu và giảm chuyển động. Đặt `TRIPMATE_MOTION_FILM=on` để ghi thêm video cục bộ ở 390 và 1440 px.
