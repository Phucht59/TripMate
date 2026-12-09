# TripMate Coastal Club V3

## Phạm vi thiết kế

Preview chạy từ [main_coastal.dart](../../../src/app/lib/main_coastal.dart) trong ứng dụng Flutter hiện tại. ZIP Coastal Club V3 cung cấp 24 bản tham chiếu trực quan. Ưu tiên bố cục ảnh và nội dung theo V3, đồng thời biến các nút trong HTML minh họa thành hành động có trạng thái trong Flutter. Nội dung mẫu dùng một chuyến Singapore với mốc 09:20, ngày 03/12/2026 theo giờ địa phương. Hoạt động tiếp theo ở bộ mẫu ban đầu là National Gallery Singapore lúc 10:00.

| Nhóm | Quyết định bố cục |
| --- | --- |
| Today và Explore | Bìa hai cột có chiều cao giới hạn, ảnh địa điểm ngay sau nội dung chính, cuộn để đọc thêm. Today xác định hoạt động tiếp theo từ lịch đã lưu. |
| Trips | Dòng thời gian ưu tiên giờ, thứ tự và trạng thái. Các phần Calendar và Saved có thể đóng. Drawer thêm và sửa giữ ngữ cảnh ở desktop và phủ chiều rộng trên mobile. |
| Community | Moments nằm trên feed, ảnh mở đầu câu chuyện. Địa điểm liên quan nối sang Explore hoặc Trip Planner. |
| Workspace | Form, dữ liệu cá nhân, quyền truy cập và dung lượng mô phỏng dùng bố cục gọn. Hồ sơ chỉ hiển thị nội dung cá nhân mà người xem có quyền đọc. |

## Design system và component inventory

| Token | Giá trị và cách dùng |
| --- | --- |
| Ink | `#1E2C2A` cho chữ chính |
| Petrol | `#1D5658` cho nút, thương hiệu và thao tác điều hướng |
| Sage | `#E5EEEA` cho vùng lựa chọn, lịch trình và ngữ cảnh |
| Sand | `#F7F4EE` cho nền biên tập và trạng thái |
| Terracotta | `#B84B2E` nhấn giờ của điểm dừng tiếp theo |
| Canvas và White | `#FBFAF7` cho nền trang, `#FFFFFF` cho nội dung và biểu mẫu |
| Quiet và Outline | `#52635F` cho chú thích, `#D7E0DB` cho đường phân cách, `#74857F` cho viền trường nhập và nút phụ. Viền điều khiển tối dùng `#92AAA1`. |
| Semantic | Focus `#1D5658`, lỗi `#A2312B`, thành công `#28634E`, cảnh báo `#92500C`. Chế độ tối dùng nền trang `#131E1A`, bề mặt `#17231F`, lựa chọn `#2C4943`, chữ `#EDF4EF`, nút chính `#A7D9D1`, điểm nhấn `#FFBBA5` và cảnh báo `#FFD2A0`. Menu, hộp thoại và bộ chọn ngày giờ dùng màu bề mặt. Tooltip và snackbar dùng cặp nền/chữ đảo màu của giao diện hiện tại. |
| Newsreader | Tiêu đề biên tập và bìa ảnh, với Inter dự phòng cho ký tự thiếu. Tiêu đề biên tập dùng 49 px trên desktop và 39 px khi vùng nội dung hẹp. Trục optical size của font variable đặt ở 48 cho vai trò này. |
| Inter | Tiêu đề trang chức năng dùng 34 px trên desktop và 29 px ở vùng hẹp. Tiêu đề phần 24 px, tiêu đề thẻ 15–18 px, nội dung 14–15 px, nút 13 px và metadata 12–13 px. Trục optical size chuyển lên 18–30 cho tiêu đề. Giờ dùng chữ số cùng độ rộng để lịch trình dễ quét. Hai font được đóng gói và tải từ bản preview. |
| Điều hướng và trạng thái tắt | Điều hướng desktop và mobile dùng màu chữ phụ cho mục chưa chọn, Petrol cho mục đang chọn và Sage cho chỉ báo chọn. Thanh desktop cao 68 px. Bốn mục chính dùng chung một chỉ báo trượt, trong khi Đã lưu, Hộp thư và Tài khoản giữ biểu tượng riêng để truy cập nhanh. Nút bị tắt dùng màu chữ chính ở 38% độ đục theo giao diện hiện tại. Trường nhập bị tắt dùng viền phân cách nhẹ. |
| Responsive | Flutter dùng thanh ngang có nhãn từ 1280 px, dạng icon từ 860 px và điều hướng dưới khi màn hẹp. Điều hướng chuyển sang dạng icon khi phóng chữ lớn. Nội dung rộng tối đa 1220 px. Lưới ảnh 1–3 cột theo chiều rộng vùng nội dung. |

Các cặp màu chữ và nền chính được kiểm tra ở cả hai chế độ. Ink trên Canvas đạt 13,89:1. Chữ trắng trên Petrol đạt 8,32:1. Terracotta trên trắng đạt 5,14:1. Chữ sáng trên bề mặt tối đạt 14,49:1. Nhãn điều hướng đang chọn đạt 7,03:1 ở giao diện sáng và 6,30:1 ở giao diện tối. Widget test kiểm tra ngưỡng 4,5:1 cho các vai trò chữ và nút chung.

| Component | Cách dùng trong preview |
| --- | --- |
| Shell, search, profile menu | Navigation hiện vị trí, thanh tìm kiếm toàn cục, gợi ý và Ctrl+K. Menu hồ sơ mở Journal, Preferences, Downloads hoặc Switch. |
| Header và hành động | `PageHeading`, `Section`, nút chính/phụ/icon chung theme. Focus, hover, pressed và disabled dùng trạng thái Material. |
| Discovery và Trip cards | `EditorialFeature` và `Tile` cho destination, place, guide, trip và story. Khi ảnh thiếu dùng icon placeholder trong cùng khung. |
| Photo, social và bookmark | `CoastPhoto`, `PhotoCarousel`, `FeedPost`, Moments dialog, `CoastAvatar`, `PostActions` và `Bookmark`. |
| Timeline và biểu mẫu | Day selector, lịch, danh sách kéo thả, menu đổi vị trí bằng bàn phím, drawer Activity, trường ngày/giờ, text field, textarea, dropdown, chips và tabs. |
| Overlay và feedback | Hộp thoại xác nhận, menu popup, side panel, snackbar, skeleton, empty/error/offline và permission denied. |

Các tab nhận phím mũi tên trái/phải, Home và End để di chuyển focus. Enter hoặc Space mở tab đang focus. Bảng thêm/sửa hoạt động và xem trước quyền có tên trong cây accessibility, đặt focus vào nút đóng khi mở và giữ Tab trong bảng. Khi bàn phím ảo chiếm phần dưới màn hình, phần cuộn của bảng thu lại để hàng nút vẫn ở trên bàn phím.

Trình xem Khoảnh khắc và hộp Tự tìm địa điểm có tên riêng trong cây accessibility. Khi mở trình xem, focus đặt vào nút đóng. Khi chuyển ảnh, vùng thông báo trực tiếp gửi số thứ tự và tên khoảnh khắc. Escape đóng hộp và trả focus về nút mở.

Trình đăng bài dùng một bề mặt rộng tối đa 688 px. Thứ tự đọc đi từ tác giả và người xem đến tiêu đề, nội dung, ảnh và thông tin đính kèm. Dải ảnh nhỏ chuyển ảnh đang chỉnh, còn ảnh đầu tiên trong dải là ảnh bìa. Menu theo tên ảnh cho phép đưa ảnh lên trước, xuống sau hoặc bỏ ảnh. Bộ chọn có giới hạn năm ảnh. Hàng dưới giữ nút chọn ảnh, lưu nháp và xem trước trong tầm với ở kích thước hẹp. Bản xem trước và bài đã đăng cùng dùng thứ tự ảnh đã xác nhận.

Bảng tin dùng khoảng trắng và một đường phân cách giữa các bài. Hộp bình luận desktop dùng chung bề mặt với ảnh, còn mobile dùng ngăn trượt. Ô nhập nằm trên cùng nền với luồng bình luận, dưới một đường phân cách. Viền dưới chỉ xuất hiện khi focus và nút gửi dùng chữ hoặc biểu tượng theo chiều rộng.

Hộp thư dùng một đường dọc để chia danh sách người và hội thoại trên desktop. Màn hẹp mở hội thoại riêng. Hàng người đang chọn có nền Sage, bong bóng tin nhắn phân biệt người gửi bằng canh lề và màu, bài đính kèm hiển thị thành một hàng có ảnh nhỏ. Ô tìm trong Hộp thư và ô soạn tin cùng dùng kiểu gạch dưới khi focus. Các ô tìm độc lập ở Khám phá và Đã lưu giữ hình viên thuốc để người dùng nhận ra ngay nơi nhập truy vấn. TripMate lấy cách đặt thao tác cạnh nội dung từ Threads và cách chia danh sách và hội thoại từ Messages. [Threads web](https://about.fb.com/news/2025/04/new-features-threads-web-experience/) · [Ảnh tham chiếu Threads](https://about.fb.com/wp-content/uploads/2025/04/Threads-Web-Updates_Header.jpg) · [Apple Messages](https://support.apple.com/guide/messages/welcome/mac)

| Vùng | Kích thước và cách đặt ảnh |
| --- | --- |
| Thanh desktop | Cao 68 px. Vùng bấm mục chính cao 44 px, dải đang chọn cao 36 px, biểu tượng 19 px. Nhãn thu về biểu tượng dưới 1280 px hoặc khi phóng chữ. |
| Tab nội dung | Dưới 480 px, lề ngang của nhãn giảm từ 16 px xuống 8 px, với vùng bấm cao 48 px. Thanh vẫn cuộn ngang khi nội dung dài hoặc khi người dùng phóng to chữ. |
| Bảng tin | Chiều cao ảnh tối đa 400 px. Ảnh được cắt trong khung cố định khi đọc feed. |
| Bình luận | Desktop dùng vùng xem tối đa 1080 × 690 px với ảnh và thảo luận theo tỷ lệ 3:2. Ảnh hiển thị nguyên khung. Hàng nhập có lề 12 px. Dưới 700 px, bình luận mở dạng ngăn dưới để nội dung và ô nhập có đủ chiều ngang. |
| Hộp thư | Vùng nội dung rộng tối đa 1120 px. Danh sách rộng 302 px từ breakpoint 740 px. Ảnh đính kèm rộng 44 px trong hàng tin, giúp phân biệt liên kết bài với nội dung chữ. |

Tùy chọn giờ 12 hoặc 24 tiếng áp dụng cho giờ hiển thị và bộ chọn giờ. Tiếng Việt dùng SA và CH trong chế độ 12 giờ. Trong bảng hoạt động, chọn giờ và xóa giờ là hai điều khiển riêng. Bộ chọn giờ dùng màu bề mặt, màu chọn và chỉ báo của Coastal Club ở cả hai giao diện. Ngày hiển thị theo ngôn ngữ hoặc dạng năm-tháng-ngày tùy cài đặt.

## Motion

| Hành động | Thiết lập |
| --- | --- |
| Hover và nhấn | Nút có nền hover và viền focus. Nội dung nút thu 2,5% và dịch xuống 1 px trong 80 ms khi nhấn, rồi trở về trong 130 ms. Vùng bấm giữ nguyên. |
| Chọn mục và điều hướng | Chỉ báo desktop trượt và đổi chiều rộng trong 200 ms. Khi bấm mục khác giữa chừng, chỉ báo tiếp tục từ vị trí hiện tại. Tab nội dung dùng gạch dưới 170 ms. Chỉ nội dung của tab mới hiện dần trong Chuyến đi, Cộng đồng, Đã lưu, Hồ sơ, tìm kiếm và chọn nguồn hoạt động. Thanh điều hướng đứng yên và vùng cuộn giữ nguyên khi đổi trạng thái. |
| Menu và tìm kiếm | Menu chọn trong biểu mẫu dùng cùng thời lượng 170 ms với menu tài khoản. Mục hiện tại có dấu kiểm. Gợi ý tìm kiếm xuất hiện trong 170 ms và dịch xuống 4 px. |
| Ảnh | 180 ms cho Moments, ảnh vừa tải và phóng nhẹ khi rê chuột. Carousel kéo ngang theo con trỏ hoặc ngón tay, hiện ảnh liền kề và trượt đến ảnh mới hoặc trở về vị trí cũ trong tối đa 240 ms. Với phím hoặc nút mũi tên, ảnh hiện tại giữ vị trí đến khi ảnh đích sẵn sàng. |
| Hộp thư | Đổi cuộc trò chuyện trong 190 ms với dịch ngang 8 px trên desktop hoặc 20 px khi ở màn hẹp. Hội thoại tự điều khiển chuyển động này để thời lượng không cộng thêm chuyển cảnh của router. Tin vừa gửi xuất hiện trong 170 ms và dịch dọc 4 px. Ô nhập gắn với người nhận để chuyển hội thoại luôn mở đúng bản nháp. |
| Trang và phản hồi | Chuyển mục chính dùng 180 ms ở shell. Mở chi tiết, biểu mẫu hoặc đăng nhập dùng 220 ms ở router và đóng trong 140 ms. Mỗi lần chuyển chỉ chạy một hiệu ứng dịch dọc 4 px. Lớp phủ màu nền chuyển từ 8% về 0%, phần nền luôn đục. Thông báo vào 200 ms và đóng 140 ms. Hộp thoại Material, bộ chọn ngày và bộ chọn giờ dùng 220 ms mỗi chiều. |
| Panel và lịch trình | Add/Edit Activity dùng 250 ms. Hộp bình luận mobile trượt lên trong 250 ms và đóng trong 140 ms. Chuyển ngày dùng 170 ms, với danh sách cũ thoát ngay khỏi vùng thao tác và cây accessibility. Thêm hoặc bỏ hoạt động đổi chiều cao timeline theo mép trên và giữ các hàng còn lại. Khi kéo, hàng đang kéo có nền Sage trong chế độ sáng và nền chọn tương ứng trong chế độ tối. |
| Dữ liệu đang tải | Skeleton nhấp tối đa hai nhịp trong 840 ms. Kiểm tra ảnh mô phỏng chuyển mờ trong 180 ms khi có hoặc thiếu kết quả. Tải ngoại tuyến dùng thanh tiến trình theo dữ liệu demo. |
| Biểu mẫu và nội dung mở rộng | Flutter hiển thị lỗi sát trường bằng chữ với hiệu ứng Material. Phần ngày trong cẩm nang mở/đóng trong 170 ms với easing Coastal. |
| Giảm chuyển động | Tùy chọn trong Tài khoản hoặc cài đặt thiết bị tắt các chuyển động tùy chỉnh, giữ focus, vị trí cuộn và trạng thái đã chọn. |

Các hiệu ứng tùy chỉnh dùng `cubic-bezier(.2,.75,.25,1)` với biên độ nhỏ. Chuyển động theo thao tác như kéo ảnh có thể dừng hoặc đảo chiều. Tùy chọn giảm chuyển động giữ các thao tác và bỏ hiệu ứng chuyển cảnh. Thanh công cụ giữ đường phân cách mảnh và dành màu thương hiệu cho phần đang chọn. [Apple Motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [Apple Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) · [Apple Split views](https://developer.apple.com/design/human-interface-guidelines/split-views) · [Số liệu và môi trường kiểm thử](../evidence/coastal-web-implementation/README.md)

Hôm nay, Khám phá, Chuyến đi, Cộng đồng và Đã lưu được tạo khi người dùng mở lần đầu. Khi quay lại trong cùng phiên, trang giữ vị trí cuộn và các lựa chọn đang xem như bộ lọc Cộng đồng và ảnh trong bài. Các trang đang ẩn dừng ticker và nằm ngoài thứ tự focus. Việc mở chuyến đi, chi tiết và biểu mẫu vẫn đi qua router và các hộp xác nhận bản nháp.

Các mục chính dùng chung lớp chuyển cảnh của phần nội dung. Ảnh có thao tác rê chuột phóng 3,5% trong khung cố định. Tùy chọn giảm chuyển động hiển thị ảnh ngay khi sẵn sàng. Khi đổi ảnh trong carousel, ảnh trước vẫn giữ chỗ cho đến khi ảnh mới tải xong.

Ở lần mở đầu, Khám phá dựng tìm kiếm, bộ lọc và bìa trước. Lưới địa điểm, cẩm nang và câu chuyện tiếp tục theo từng hàng khi đến gần vùng nhìn thấy. Cộng đồng dựng thanh tab và bài đầu tiên trước, rồi hiện các bài tiếp theo và cột gợi ý ở những khung kế tiếp. Dải Moments dựng ảnh khi cuộn đến. Trên desktop, nút **View moments** mở trình xem để có thể duyệt toàn bộ ảnh bằng bàn phím. Trên mobile, nút **Moments** nằm ngay dưới các tab của bảng tin.

Khi chiều ngang hẹp hoặc chữ lớn, Hôm nay xếp giờ và điểm dừng thành hai hàng. Cộng đồng có thể đưa nút mở bài xuống dưới tên tác giả, còn ô bình luận dùng nút gửi có nhãn truy cập. Trong bảng hoạt động thấp, tên chuyến và nút cuối bảng nằm trong vùng cuộn của biểu mẫu để các trường nhập vẫn có chỗ hiển thị. Hộp bình luận dùng tên theo ngôn ngữ của ứng dụng trên cả bố cục desktop và ngăn dưới mobile.

## Frontend mock contracts

| Dữ liệu | Giao diện và quy tắc |
| --- | --- |
| Catalog | `Place`, `Guide`, `Story` với ID ổn định, nội dung theo loại và ảnh cục bộ. Repository cung cấp gợi ý và kết quả theo từ khóa, loại nội dung và nhóm sở thích. URL giữ truy vấn đã xác nhận và bộ lọc. Địa chỉ minh họa phục vụ lập lịch, duration là gợi ý, giờ và giá vé không được giả lập. |
| Chuyến đi | `CoastalTrip` có owner, khoảng ngày, timezone, ngày đã lên lịch và danh sách chưa xếp lịch. `Activity` có ID, giờ địa phương, thời lượng, trạng thái và ghi chú. Thay đổi trong planner nằm trong draft đến khi Save. |
| Tạo chuyến | Nút quay lại ở bước xem trước mở lại biểu mẫu và giữ dữ liệu đã nhập. Rời luồng qua điều hướng trong ứng dụng cần xác nhận khi có thay đổi. Chuyến mẫu được tạo sau khi người dùng xác nhận ở bước cuối. |
| Cài đặt chuyến | Lưu ghi chú và lưu chi tiết chuyến là hai thao tác riêng. Khi rời màn có chỉnh sửa chưa lưu, xác nhận cho phép quay lại chỉnh tiếp hoặc bỏ bản nháp. Đổi khoảng ngày cần xác nhận trước khi các hoạt động từ ngày bị bỏ được chuyển sang Chưa xếp lịch. Chuyến đã lưu trữ hiển thị dữ liệu đã lưu ở chế độ chỉ đọc và vẫn cho sao chép ghi chú. |
| Điểm đến từ bài đăng | Lối tạo chuyến từ một địa điểm điền sẵn đúng địa điểm đó vào mục Chưa xếp lịch. Các địa điểm đã lưu khác vẫn có thể chọn trong biểu mẫu. Việc tạo chuyến và lưu địa điểm là hai thao tác riêng. |
| Guide | Tạo trip mới và sao chép Activity IDs để sửa độc lập. Có thể bắt đầu từ thư viện Saved và sắp lịch sau. |
| Cá nhân | Bookmark dùng khóa có loại. Hồ sơ, tùy chọn, like, follow, download và draft bài viết theo tài khoản demo. Bài Only me hiển thị cho tác giả. |
| Sửa hồ sơ | Desktop đặt bản xem trước cạnh biểu mẫu. Mobile xếp bản xem trước phía trên. Hai màn xem trước và hồ sơ dùng cùng quy tắc hiển thị tên, tài khoản, tiểu sử và thành phố. Trình chỉnh sửa giữ các thay đổi trong phiên chỉnh sửa cho tới khi bấm Lưu. Khi rời trang có nội dung thay đổi, người dùng chọn giữ bản nháp đang chỉnh hoặc bỏ thay đổi. |
| Hộp thư | Bản nháp giữ nội dung và bài đính kèm theo cặp tài khoản hiện tại và người nhận. Gửi thành công trong phiên mẫu sẽ xóa bản nháp của cuộc trò chuyện đó. Danh sách gần đây sắp theo tin mới nhất. |
| Sharing | Chủ chuyến cấp/revoke quyền xem trong phiên. Bản xem không có ghi chú cá nhân và mục chưa lên lịch. Người ngoài quyền thấy thông báo từ chối. |
| Sign in | Preview nhận cùng hình dạng email/password như SessionGate và dùng ID tài khoản fixture riêng. Bốn tài khoản hư cấu dùng password demo cục bộ. Điểm chạy hiện có tiếp tục xử lý các phiên Emulator và Cloud. |
| Nhận diện | Ảnh mẫu có danh sách gợi ý theo thứ tự trong fixture. Ảnh món ăn đi vào trạng thái chưa có gợi ý dù bài có gắn địa điểm. Người dùng có thể đổi ảnh đối chiếu hoặc chọn địa điểm từ danh mục ngay trong luồng. Xác nhận giữ lựa chọn trong màn hình hiện tại. Lưu địa điểm và lưu thay đổi lịch trình là hai thao tác riêng. |
| Ngoại tuyến | `Download` giữ trạng thái, phần tiến độ và bản sao lịch trình riêng theo tài khoản khi chuẩn bị xong. Bản sao giữ nội dung tại lúc chuẩn bị, chỉ xem và tồn tại trong phiên demo. Today, Chuyến đi và Planner đọc từ các bản sao khi bật mô phỏng. Các lượt đang tải dừng nếu đổi tài khoản. |
| Vòng đời | `CoastalDemoRepository` giữ dữ liệu trong bộ nhớ tab và giữ phạm vi tài khoản khi switch. Tải lại trang tạo phiên demo mới. |

Nguồn ảnh, tác giả và giấy phép theo từng tệp và thumbnail. [Asset manifest đóng gói](../../../src/app/assets/coastal/CREDITS.txt) · [SIL OFL của Inter](../../../src/app/assets/coastal/Inter-OFL.txt)
