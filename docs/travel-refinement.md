# TripMate Beta 2 · Từ bài viết đến hành trình

## Phạm vi và nguồn

Trên Windows, HEAD của Tripmate_beta2 là 67ec951, tổ tiên của e6d3ce8. Tệp web, API, hợp đồng và scripts trong thư mục làm việc đã được đối chiếu bằng chỉ mục đọc từ e6d3ce8. Nhánh cục bộ codex/travel-refinement bắt đầu tại e6d3ce8. 6910b50 là mốc cũ hơn trong hồ sơ. Bản ZIP nguồn được phục hồi từ thư mục review bằng đúng thứ tự và cách lưu ban đầu. SHA-256 a4da93867d1c6824b9985deaec591125912fc053ec41747a0bb282c1e81ef827 trùng bản gốc, 412 tệp, 362 PNG. Hình Target thiếu thông tin DPR và viewport. Mọi đối chiếu dùng ảnh nguyên gốc. Ngày, mã bản ghi và thời gian tương đối có thể thay đổi theo lần tạo dữ liệu.

Nguồn nghiệp vụ là báo cáo 01 BA v2, đặc biệt BR-01 đến BR-12, UC-02 đến UC-06 và phân quyền ba lớp. Dùng báo cáo 02 để kiểm tra ranh giới React, Hono, OpenAPI và Firebase. Báo cáo 03 trong Downloads chỉ có một trang với tiêu đề và một dòng bị ngắt. Phần thông số được đối chiếu thêm với bộ Target, mã token và tài liệu quang học trong ZIP. Báo cáo 04 phân biệt thử nghiệm cục bộ và pilot. Tham chiếu thêm TripMate UI UX Audit Apple Design DNA, Liquid Glass Và iOS 27 và deep-research-report.md. Màu và logo giữ theo packages/design-tokens/assets/brand/mark.svg và Brand.tsx.

[Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) định hướng tách nút nổi khỏi lớp đọc. [Các chế độ Feed của Instagram](https://about.fb.com/news/2022/03/two-new-ways-to-control-your-instagram-feed/) và [ghi nguồn khi chia sẻ](https://about.fb.com/news/2025/08/new-instagram-features-help-you-connect/) là tham khảo về tác giả, điều hướng theo dõi, nội dung từ bạn bè và ngữ cảnh địa điểm. Giữ danh tính cạnh bài, mở ảnh đến cuộc trò chuyện, giữ hai chế độ đọc. Không mô phỏng thuật toán, thêm chỉ số tương tác hoặc tự tạo Like, Repost, Edit, Undo. Stories giữ trình xem theo nghiệp vụ hiện tại.

## Hệ thống và danh mục component

| Nhóm | Cách sử dụng và kiểm tra |
|---|---|
| AdaptiveShell, Brand | Điều hướng bằng liên kết, có trạng thái trang hiện hành. Tạo khi đăng nhập dùng button có aria-expanded. Khách đi tới trang yêu cầu đăng nhập. Khi có đủ chỗ, menu mở phía trên nút trong thanh bên. Khi thu gọn, mở sang phải, giới hạn theo màn hình. Điện thoại dùng sheet. |
| ActionMenu, tùy chọn bài, bộ lọc, Đã lưu | Neo theo trigger, lật theo khoảng trống. Mũi tên, Home, End, Escape, Tab. Trả focus khi đóng. Không dùng kính. |
| PostCard, PostByline, PostActions | Danh tính, địa điểm, thời gian và quyền xem trước nội dung. Trạng thái ưu tiên đọc. Ảnh mở trình xem. Guide có nhãn, lịch và nút tạo bản sao. Thảo luận có chữ. Bookmark nằm ở mép đối diện. Chỉ bài công khai mới có chia sẻ, nếu trình duyệt từ chối sao chép thì hiện URL chọn được. |
| Post Detail, PrivatePhoto | Ảnh dùng contain trong trình xem, có trạng thái tải và mất quyền. Bình luận cuộn riêng, tác giả có nhãn, theo dõi dựa trên dữ liệu hồ sơ. |
| Composer, PlacePicker | Phân đoạn đổi chế độ, có tác giả, quyền riêng tư, địa điểm và đính kèm. Dùng chung draft. Vô hiệu hóa khi đang gửi, khóa chống nhấn lặp trong useMutation. Hiển thị lỗi và giữ nội dung. |
| Modal, ConfirmRemoval | Dialog gốc và focus trả về. Hủy là mặc định. Xác nhận đỏ, chờ receipt. Xóa hoạt động từng bị lề của details đẩy lên góc. Tách khỏi details và form, mở sau inspector, giữ trạng thái lịch khi thay đổi breakpoint. Desktop căn giữa, mobile neo đáy. |
| Drawer, sheet, thông báo lỗi | Drawer cho thông báo, sheet cho nhập nhanh. Giữ tiêu đề và nút, cuộn thân, tính viewport khi mở bàn phím. Trạng thái role=status hoặc alert nằm gần thao tác. Không tạo thông báo thành công khi chưa có receipt. |
| Lịch, chi phí, tin nhắn | Dùng chữ số cùng độ rộng cho thời gian và số tiền. Chỉ đánh dấu hoạt động đang sửa. Phân cách khoản chi bằng đường mảnh, giữ quyền riêng tư và tiền tệ. Tin nhắn trích dẫn có vạch màu. |
| Today, Saved, lối tắt tin nhắn | Bảng ảnh cho việc tiếp theo, thanh chọn chỉ cho lô địa điểm, tin nhắn là nút nền đặc. Không dùng WebGL trên Feed. |
| Album, hồ sơ, quyền riêng tư | Một album dùng khổ rộng, nhiều album dùng lưới. Phân biệt ảnh địa điểm và ảnh người dùng. Nội dung riêng tư có nhãn. Chỉ Owner xuất bản qua bản xem trước của máy chủ. |

## Token và quang học

Màu chữ và nền kế thừa Obsidian / Porcelain. Panel đặc #1c1d21 / #fff, chữ cảnh báo #ff9992 / #ab2424. Tỷ lệ chữ thực tế của shell ghi trong tests/shell2.txt. Inter Variable, cỡ đọc 1–1,1875 rem, chú thích 0,8125–0,975 rem, tiêu đề nội dung 1,2–1,75 rem, tiêu đề ảnh 1,65–3,125 rem. Nhịp bài 1–2 rem. Đường phân tách pha 13% màu chữ, không dùng làm chỉ báo duy nhất. Ưu tiên trạng thái focus có viền và nhãn nhìn thấy được. Chuyển động thanh chọn 160 ms, bỏ khi giảm chuyển động. Giữ chuyển cảnh ngắn, không nảy.

[OneMoreThink](https://liquidglass.onemorethink.dev/) và [nguồn 7780238](https://github.com/bilalgursen/liquid-glass/tree/7780238/src/components/liquid-glass) theo bản kiểm kê 3.4.8. MIT, @ui-sdk/core và react 0.1.0-beta.13. Không cập nhật registry, dependency hay shader. Giữ 25 tệp khác upstream và 13 tệp khớp theo hồ sơ. Xem source-audit.json và LICENSE.

| Thông số | e6d3ce8 | Hiện tại | Mục đích |
|---|---|---|---|
| Tint thanh chọn sáng / tối | 0,32 / 0,39 | 0,29 / 0,35 | Giữ nét nền dưới thanh chọn |
| Tint và blur Today | 0,62 và 8 | 0,49 và 6 | Cho thấy sắc ảnh phía sau |
| Frost mix và cạnh | 0,84 / 0,38 | 0,65 / 0,34 | Giảm lớp mờ chồng lên tint |
| Rim ảnh | 0,42 | 0,37 | Giảm viền sáng, thanh chọn giữ 0,36 |

Giữ bezel 0,38, khúc xạ 0,86, zoom 1,012, mirror 0,78, reflection 0,72, Fresnel 0,7, caustic 0,42, bão hòa 1,12 và cursorLight. Sọc để xem biến dạng mép, ảnh Hội An để xem màu, gradient để xem độ xuyên, nền tối và sáng để xem viền. So sánh CSS, mặc định và tinh chỉnh theo thứ tự cột. Hai mẫu chuyển động và hash canvas kiểm tra thay đổi. Đây là mô phỏng trên ảnh nền. Không có ray tracing hay tán xạ thể tích. Bản thử CSS đầu cho chữ nhỏ trên ảnh chỉ đạt 3,46 trên nền trắng. Đã tăng độ che tối tối thiểu và chạy lại kiểm tra 4,5. Giảm trong suốt dùng nền đặc. Safari, thiết bị chạm, giảm chuyển động, thiếu WebGL2, thiếu tài nguyên hoặc thiếu hỗ trợ chuẩn bị shader dùng fallback. Thanh dưới dùng CSS 14 px. Không suy ra CSS có khúc xạ như shader.

## Đánh giá hành trình

Đây là đánh giá heuristic kết hợp Playwright và Firebase Emulator. Không phỏng vấn người dùng. Đếm các lần kích hoạt chính trên một nhánh sau đăng nhập, bỏ qua nhập chữ, thao tác dọn fixture và thay đổi kích thước.

| Hành trình | Bước và phản hồi | Rủi ro và phục hồi |
|---|---|---|
| A · Tìm cảm hứng, lưu và lập lịch | 10 lần từ Feed qua chip địa điểm, lưu, Đã lưu, menu, chuyển bộ, mở bộ, chọn nhiều, đánh dấu, thêm vào chuyến, tạo. Mở Planner với địa điểm. | Lưu chỉ tạo tham chiếu. Chuyển bộ còn sâu trong menu. Kiểm tra nhãn Bỏ lưu và số mục đã chọn, có thể quay lại chọn. |
| B · Tạo lịch từ Guide | 3 lần từ Khám phá qua xem, dùng làm chuyến đi và tạo. Mở Planner mới. | Ngày bắt đầu tùy chọn. Khi sao chép lỗi vẫn ở hộp thoại để sửa và thử lại. |
| C · Người đi theo nhóm | 3 lần từ Planner qua Hôm nay, Đã ghé và thêm ảnh. Xác nhận máy chủ rồi mở Kỷ niệm. | Phụ thuộc múi giờ, chuyến đang diễn ra và quyền. Chỉ xem không được ghi. |
| D · Người ghi kỷ niệm và tác giả Guide | 4 lần qua chuyển thành Guide, mở chi tiết, chọn công khai, xác nhận. Mặc định thành viên. Kiểm tra phần ẩn trước khi phát hành. | Chỉ Owner. Nếu xung đột phải tải lại bản xem trước. Không đưa ghi chú riêng vào bản công khai. |
| E · Người chia sẻ trải nghiệm | 4 lần từ thảo luận, theo dõi, gửi bình luận, lưu. Kiểm tra trạng thái theo dõi, nội dung xuất hiện và Bỏ lưu. | Không có Like trong hợp đồng. Lỗi gửi giữ nội dung, bài thu hồi không truy cập được. |

Mỗi hành trình có điểm kiểm tra desktop và mobile, không đại diện cho mọi tổ hợp thiết bị. Chỉ dùng tài khoản và dữ liệu thử nghiệm. Không phát hành ra dịch vụ thật.

## Chạy trên Windows

Dùng PowerShell từ thư mục gốc, Node 22.12 trở lên theo package.json, JDK 21 và Edge. Cài bằng npm ci và npm --prefix firebase ci nếu chưa có dependencies. Thư mục source trong ZIP đi kèm bản Git patch từ e6d3ce8. Không áp patch lên thư mục đang có thay đổi. Dùng mã ứng dụng và backend trong source hoặc checkout commit trong bản sao riêng.

1. Nạp . .local/activate.ps1 nếu có SDK cục bộ. Chạy firebase/node_modules/.bin/firebase.cmd emulators:start --config firebase/firebase.json --only auth,firestore --project demo-tripmate-foundation
2. Trong mỗi terminal tiếp theo chạy . ./scripts/travel-local.ps1. Tạo dữ liệu bằng node --experimental-strip-types scripts/seed-beta2-demo.mjs > .local/refine/demo.json với PowerShell 7. Không chia sẻ tệp này.
3. Chạy node --experimental-strip-types scripts/serve-beta2-demo-api.mjs và ở cửa sổ khác chạy npm.cmd --workspace apps/web run dev -- --host 127.0.0.1 --port 4173 --strictPort
4. Mở http://127.0.0.1:4173 và /optics.html. Dùng các lệnh trong tests/commands.txt. Chạy journeys cuối cùng vì có ghi dữ liệu emulator. Dừng các tiến trình trước khi chạy nhóm emulators:exec.
5. Để xem báo cáo tĩnh, giải nén toàn bộ ZIP rồi mở index.html. Không cần máy chủ.

NOT VERIFIED ON PHYSICAL IPHONE. Chưa đo vùng khuyết, bàn phím thật, nhiệt và quán tính cuộn trên thiết bị. Không triển khai, push remote hoặc kích hoạt dịch vụ trả phí.

## Kiểm tra cuối

Lượt đầu phát hiện ảnh Khám phá 320 px bị cắt nút dưới tiêu đề hai dòng. Bỏ khung 16:9 cố định ở giao diện hẹp, để nội dung quyết định chiều cao. Thêm kiểm tra biên trên, dưới và hai bên cho từng tiêu đề, nhãn và nút trong vùng ảnh. Đã chụp lại 23 biến thể Khám phá, gồm 10 chiều rộng ở hai theme và ba cấu hình chuẩn. Mục Ảnh trước/sau trong index dùng ảnh đã sửa. 451 ảnh còn lại từ lượt chụp đầy đủ trước thay đổi chỉ áp dụng cho Khám phá. Các log exp0–exp3 ghi nhận lượt thay thế này.
