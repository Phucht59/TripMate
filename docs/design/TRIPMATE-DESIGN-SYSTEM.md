# TripMate · Design System Web

## Role và token

[Token nền và tài sản thương hiệu](../../packages/design-tokens/) là đầu vào chung. [Role Web](../../apps/web/src/design-system.css) ánh xạ token vào font, khoảng cách, lớp vật liệu và tương tác. Font Inter Variable giữ tập ký tự tiếng Việt, AfterglowSans dành cho wordmark. Logo lấy trực tiếp từ [Brand](../../apps/web/src/components/tripmate/Brand.tsx).

| Role | Logical px | Weight / line height | Ví dụ |
| --- | --- | --- | --- |
| Display | 26–36 | 720 / 1.17 | Tên cẩm nang, chuyến đi và hồ sơ |
| Page title | 20–24 | 700 / 1.24 | Header route |
| Section title | 16–18 | 680 / 1.3 | Tên khối danh sách |
| Component title | 15–16 | 650 / 1.35 | Card, row và modal |
| Body | 15–16 | 400 / 1.48 | Bài viết, chú thích chính, thông tin chuyến |
| Secondary body | 13 | 400 / 1.45 | Giải thích ưu đãi, vị trí và ghi chú |
| Metadata | 12 | 500 / 1.4 | Timestamp, danh mục và quyền |
| Caption | 12 | 400 / 1.4 | Nguồn ảnh, báo lỗi phụ |
| Button label | 13–14 | 650 / 1.3 | CTA, filter và action |

Khoảng cách dùng 4/8/12/16/20/24/32/40 px. Nhóm văn bản gần nhau dùng 4–8. Nội dung thẻ dùng 12–16. Khoảng cách khối dùng 16–24. Padding main thích ứng dùng 12–40 tùy viewport. Viền 1 px. Bán kính 8–12 px cho control, 12–16 cho thẻ và 18–20 cho overlay. Capsule dành cho filter, selection dock, avatar và navigation mobile.

Nền Obsidian và Porcelain lấy từ token. Sidebar trung tính khác mặt thẻ. Input có lớp sâu hơn thẻ, khung modal/drawer/popover có viền phản sáng. Bề mặt che phủ dùng blur khi hỗ trợ, có nền màu tương đương khi giảm chuyển động hoặc giảm trong suốt. Ảnh có scrim riêng bảo vệ vùng chữ. Accent coral dành cho thao tác chính, trạng thái đã chọn và focus.

## Component

| Nhóm | Anatomy và cách dùng |
| --- | --- |
| Sidebar, rail, bottom nav | Brand → điều hướng chính → công cụ. Lựa chọn hiện hành dùng aria-current. Rail giữ tooltip và tên truy cập được. Mobile nav dùng safe area |
| Header, section, settings row | Tên trái, thao tác có quyền bên phải. Khi chật, thao tác xuống hàng. Settings overview mở nhánh chi tiết qua route |
| Button, icon button, chip, segmented | Một động từ/mục. Dùng button cho thao tác và link cho điều hướng. Phân biệt nút vuông mềm, chip tròn và lựa chọn loại trừ qua aria-pressed |
| Avatar, Travel Image, Collection, Guide | Avatar dùng ảnh hoặc chữ dự phòng. Thẻ ảnh gồm media, scrim, tên và metadata. Không thay đổi crop bằng scale theo toàn màn |
| Social Post, Post Detail, Composer | Cùng hàng tác giả, nội dung, media, địa điểm, Guide, thanh hành động. Chi tiết có viewer riêng và discussion độc lập. Picker xuất hiện theo yêu cầu |
| Notification, chat, attachment | Row thời gian và trạng thái, bubble canh trái/phải. Attachment chỉ có metadata khi API cho phép. Picker đính kèm theo ngữ cảnh |
| Profile, Trip Album | Header liền trang với identity và gu. Nhóm kỷ niệm theo trip ID, tổng số dựa trên trang đã tải. Có đường về album/footprint |
| Timeline, inspector, chi phí | Hàng timeline bấm được, node theo ngày/buổi. Inspector dùng chung draft, trường riêng vẫn tách. Giao dịch căn phải cột tiền |
| Modal, drawer, sheet, popover | Header và footer cố định, body là vùng cuộn. Modal dùng dialog tự giữ focus và thoát Escape. Sheet thu theo bàn phím/viewport. Popover gắn trigger |
| Empty, loading, error, unavailable | Empty cho kết quả hợp lệ rỗng. Loading và lỗi có trạng thái rõ. Tombstone giữ kích thước layout và bỏ dữ liệu nguồn bị thu hồi |

## Tương tác và chuyển động

Hover/pressed dùng 120–140 ms. Sidebar và chuyển bố cục dùng 200–220 ms. Overlay vào bằng opacity và dịch nhẹ, thoát bằng hành vi focus của dialog. Focus dùng viền coral, nút disabled bỏ khả năng thao tác và có độ mờ riêng. Các motion tắt qua `prefers-reduced-motion`. Tất cả cập nhật dữ liệu vẫn đi qua mutation và receipt hiện có.

## Responsive

Từ 1440 px, sidebar mở rộng tăng theo tỷ lệ viewport tới giới hạn 380 px. Planner, Inbox và Thông báo có chế độ rail compact. 1024–1439 dùng khoảng đệm nhỏ hơn và giới hạn mật độ vùng phụ. Tablet 768–1023 dùng navigation gọn, nhiều cột chỉ khi còn đủ chỗ đọc. Mobile dưới 768 hiển thị app bar, bottom nav và một cột cho feed. Inspector chuyển sheet dưới ngưỡng đủ ba cột, giữ chung draft. Inbox giữ route hội thoại khi resize. Saved dock được tách khỏi chat nổi, dành khoảng trống cuộn bên dưới. Khi màn ngắn, body của modal cuộn trong khi footer vẫn bấm được.

## Hiệu chỉnh cho vòng nghiệm thu Beta 2

- `.tm-discovery-content`, `.tm-trip-content`, `.tm-profile-content` và `.tm-today-content` phân bổ vùng làm việc riêng. `tm-explore` chỉ còn ở các bề mặt có giới hạn đọc cũ, như trang tạo chuyến và trình soạn Living Guide.
- `TripWorkspace` chia sẻ header, segmented tab, rail compact và content inset cho Lịch trình, Chi phí, Kỷ niệm và Thành viên. Bề mặt chọn dùng tint coral từ token, giữ bo góc control và font Inter Variable.
- Thanh action của bài viết dùng icon đủ vùng bấm, tên truy cập và tooltip. Lưu bài dùng chung `SaveButton`, có `aria-pressed`. Living Guide đính kèm vẫn lấy ảnh, số địa điểm và khoảng chi phí từ dữ liệu bài.
- Featured Guide ưu tiên ảnh. Trên desktop rộng, scrim chỉ che phần ảnh dưới vùng caption. Hero Today và caption dock có material riêng. Viền phản sáng dành cho lớp chọn, dock và overlay.
- Ô OTP dùng số có độ rộng đều, hỗ trợ paste và trạng thái lỗi. Progress Chi phí và số tiền giao dịch giữ chữ số đều, phần trăm trên cùng một dòng. Conflict Comparison đánh dấu trường đổi theo dữ liệu server và draft.
- Dialog và Inbox dùng chung số đo Visual Viewport. Tham chiếu hành vi từng breakpoint nằm trong [Quy cách responsive](TRIPMATE-RESPONSIVE-SPEC.md).
