# TripMate Beta 2 · Final Visual Audit

Bản Web local dùng React 19, React Router, CSS custom properties và Vite. Mốc trước khi sửa là commit `67ec951369b4d02ddd6c965d47821e3a668883af` cùng các chỉnh sửa đã có trong worktree. `TripMate-Beta2-Complete-Visual-Audit.zip` là nguồn Previous, gồm 23 Target, 248 ảnh implementation và 248 ảnh baseline từ vòng trước. Gói review lấy ảnh Previous từ phần implementation của ZIP đó. `review-commit.txt` trong gói ghi mã snapshot source của vòng này.

## Nguyên nhân và thay đổi

| Vấn đề | Nguồn | Thay đổi được kiểm chứng |
| --- | --- | --- |
| Explore, Expenses và Profile bị bó giữa workspace | `styles.css` dùng `tm-explore` rộng tối đa 1360 px cho nhiều route. | Tách discovery, trip workspace, profile, place, saved và Today. Tại 1920×1080, hero Explore chuyển từ khoảng 1281 CSS px lên khoảng 1465 CSS px. Inset ngang từ rail còn khoảng 39 CSS px. |
| Đổi tab chuyến làm rail và header nhảy kích thước | CSS nhận diện Planner theo `.tm-planner-columns`, còn shell chỉ nhận diện Planner và Expenses. | Cả bốn tab dùng `TripWorkspace` và cờ định tuyến chung. Kiểm tra độc lập đo được cùng rail 126 CSS px và header 126 CSS px ở 1920×1080. |
| Composer, feed và drawer sai tỷ lệ | Composer kế thừa chiều rộng dialog 42 rem, tỷ lệ feed/context nghiêng quá nhiều về feed, drawer dùng giới hạn 380 px. | Composer khoảng 920 CSS px và Notifications khoảng 518 CSS px ở 1920. Community header 156, thanh soạn khoảng 955,5 CSS px. Post Detail giữ chiều rộng khoảng 1422 CSS px tại 1920. |
| Hồ sơ desktop quá dẹt | Avatar bị giới hạn 120 px và album nhỏ theo lưới chung. | Avatar 216 CSS px ở 1920, có khoảng riêng cho identity, tab và footprint. Lưới desktop giữ ba cột và kích thước album lớn dù fixture chỉ có một album. |
| Một số thao tác kéo xuống khỏi màn hình hẹp | Planner hiển thị toàn bộ ý tưởng trước lịch trình, tab chia sẻ dùng nhãn dài, footer chi phí ở trong vùng cuộn. `aspect-ratio` của hero Today truyền kích thước tối thiểu khi resize. | Thu gọn ý tưởng, dùng nhãn tab ngắn, gắn CTA vào footer. Chặn kích thước ngang của hero theo viewport. Kiểm tra 390×420 và hai phía breakpoint. |
| Thiếu phân cấp giải trình hoặc dữ liệu thực | Conflict hiển thị hai thẻ văn bản, Privacy có quyền mặc định chỉ đọc, post contract thiếu tổng lượt tương tác. | Conflict đánh dấu trường đổi và giải thích lựa chọn mốc. Stepper Privacy lấy dữ liệu backend. UI chỉ hiển thị phép tính và trường nghiệp vụ có nguồn. |

Target là raster tĩnh. Các mốc Target trong `geometry-manifest.json` được ước lượng trong hệ tọa độ image-px. Mốc Previous/New là CSS px đo ở runtime. Nhận định về độ gần dùng tỷ lệ chuẩn hóa và ảnh đối chiếu. Màu, tài sản ảnh và các chênh lệch về density được xem riêng với route, theme và fixture của từng ảnh.

## Kết quả kiểm tra và bằng chứng

- **248 ảnh New** trên 11 kích thước viewport, 12 cấu hình viewport/theme. Ma trận kiểm tra overflow, ảnh, liên kết trạng thái và vùng CTA trong các màn đã chụp. Mở `index.html` để xem các ảnh Target / Previous / New và `geometry-manifest.json` để đọc số đo.
- **Kiểm tra Visual Acceptance độc lập** có tỷ lệ feed/context, khoảng lùi hero, bốn tab chuyến, một dòng phần trăm, nháp Composer, 0/1/40 bình luận, ảnh vuông, drawer, Share Preview khi viewport thấp, 24 lần đổi qua hai phía breakpoint, expense sheet và paste OTP. Bộ responsive bổ sung kiểm tra ảnh ngang/dọc, ảnh không khả dụng, Viewer, nháp Inbox, chọn nhiều, theme hệ thống và 200% text scaling.
- **Kiểm thử chức năng** gồm `npm run build`, `npm run lint`, `npm test` trong Emulator riêng, `npm run test:browser:shell`, `npm run test:browser:planner` và các script giao diện. Edge native zoom 125% đổi viewport CSS từ 1254 xuống 1003 px, DPR 1 thành 1,25, giữ nháp bài và inspector. Biên bản lệnh nằm trong `tests/`. Cảnh báo Vite về kích thước chunk Web còn xuất hiện.
- [Ma trận từng màn và sai lệch](TRIPMATE-VISUAL-ACCEPTANCE-MATRIX.md) · [Design system](TRIPMATE-DESIGN-SYSTEM.md) · [Quy cách responsive](TRIPMATE-RESPONSIVE-SPEC.md).

## Giới hạn nghiệm thu

- PNG Target mobile gồm thanh trạng thái và vùng home của iPhone. Web là viewport nội dung. OTP, Viewer và Conflict được chụp ở 1440×900 theo trạng thái chính đã cố định trong bộ Previous.
- Dữ liệu synthetic local khác Target về người dùng, thời điểm và ảnh. Không có tổng reaction, tiểu sử, số tỉnh, giá từng hoạt động, vai trò chat và lịch sử tất toán trong contract hiện tại. Từng sai lệch riêng nằm trong `deviation-register.json`.
- Kiểm tra bàn phím dựa trên Visual Viewport và viewport thấp. Edge có ca zoom trình duyệt 125% trong profile thử độc lập. WebKit chạy qua emulation. Chưa có số đo bàn phím trên iOS và Android thật.
- Ứng dụng đang ở UI Review Gate. Product Owner quyết định chấp nhận độ trung thực của thiết kế.

## Mở bản review

Giải nén ZIP vào một thư mục mới và mở `index.html`. Mỗi ảnh mở được ở kích thước gốc. Gói chỉ cần trình duyệt cục bộ. `audit/changed-files.txt` và `audit/review.patch` mô tả snapshot code dùng để chụp.

Bản live ở `http://127.0.0.1:4173`, dùng Auth và Firestore Emulator. Để phục hồi phiên live, dùng phần Chạy cục bộ trong `docs/beta2-operations.md` của source. Sau khi mở emulator, chạy `node --experimental-strip-types scripts/seed-beta2-demo.mjs` theo hướng dẫn vận hành và dùng adapter ảnh `.invalid` của `scripts/serve-beta2-demo-api.mjs`. Chạy Web ở cổng 4173. Các tài khoản synthetic được ghi vào `.local/beta2-demo/showcase.json`, nằm ngoài gói review. Tác vụ dừng ở môi trường local trước staging hoặc production.
