# TripMate · Kiểm thử web ngày 04/12/2026

## Kết luận nghiệm thu

**Chưa đạt yêu cầu UI/UX.** Bản web dành cho người dùng thực hiện được luồng khám phá, lưu địa điểm và lập lịch cá nhân. Mục Journal hiện dẫn vào hồ sơ và nhật ký riêng. Yêu cầu vào Community là thấy ngay bài của người khác, mở bình luận, nhắn tin và quản lý hồ sơ vẫn còn thiếu. Sửa màu và animation sẽ cải thiện cảm nhận nhưng luồng social cần được thiết kế lại từ điểm vào.

Ngày kiểm thử dùng múi giờ Việt Nam. Bản `7364` là Flutter release đang mở cho người dùng. Kiểm thử thao tác dùng cùng thư mục đầu ra trên `7365` và một phiên Chrome ngắn hạn. Bản fixture `7366` được build riêng từ source hiện tại để thử các màn hình chỉ xuất hiện với dữ liệu mẫu. Dữ liệu QA nhập bằng giao diện được lưu trong origin hoặc phiên riêng. Chuyến Singapore của người dùng ở `7364` được giữ nguyên.

## Lỗi ưu tiên

P1 cần xử lý trước nghiệm thu. P2 là lỗi tương tác hoặc thiết kế có thể tái hiện.

| Mức | Vấn đề | Tái hiện và ảnh hưởng | Tiêu chí kiểm lại |
| --- | --- | --- | --- |
| P1 | Mục Journal mở hồ sơ riêng thay vì feed | Từ Today bấm Journal bằng phiên mới. Trang có cover, tên Traveler và trạng thái trống. Tạo bài có ảnh, xem trước rồi lưu. Chi tiết ghi `Private journal entry` và thiếu bình luận, like, chia sẻ, inbox. Hồ sơ cá nhân đã có màn Edit profile. | Một cú nhấp vào Community đưa tới feed có bài mẫu. Mở bài, đọc và gửi bình luận, vào hồ sơ tác giả, mở hội thoại demo và quay về đúng vị trí feed. Hồ sơ của mình có lối vào riêng. |
| P1 | Dark mode làm mất khả năng đọc | Settings → Appearance → Dark. Đo trực tiếp pixel ở tiêu đề và giá trị dropdown cho cặp `#000000` trên `#221C31`, tương phản khoảng **1,28:1**. Tên tài khoản ở chân sidebar cũng hiện chữ đen. | Các chữ và trạng thái điều khiển dùng token semantic cho cả Light và Dark. Rà lại tiêu đề, dropdown đóng và mở, focus, disabled và tên tài khoản. |
| P2 | Sai màu chủ đạo so với Coastal Club V3 | Token giao diện hiện là tím `#5037AA` trên lavender `#EDE8FC` và `#F8F6FC`. Màu `#1D5658`, `#E5EEEA`, `#F7F4EE` trong brief tương ứng cho action, selected và nền. | Đối chiếu lại palette từ trang thiết kế. Trong Planner, để nút chính có trọng lượng thị giác cao hơn menu, liên kết và panel phụ. Trong Community, ảnh là vùng màu chính của bài. |
| P2 | Panel thêm điểm mở lại sau khi người dùng đã đóng | Place Detail → Add to trip → chọn một chuyến. Đóng drawer. URL vẫn còn `?add=stb-1001`. Refresh và drawer tự mở lại. | Deep link mở đúng panel một lần. Đóng panel đưa URL về trạng thái Planner tương ứng. Refresh và Back giữ hành vi phù hợp với thao tác cuối. |
| P2 | Lịch lưu được hai điểm trùng giờ mà không báo | Sửa Asian Civilisations Museum thành `10:00` trong 60 phút, rồi sửa National Gallery Singapore thành `10:00` trong 45 phút cùng ngày. Bấm Save changes, ứng dụng xác nhận lưu bình thường. Today hiển thị cả hai cùng mốc 10:00. | Hiện cảnh báo với khoảng thời gian giao nhau và cho phép lưu nếu người dùng chủ ý. Kiểm tra thêm một hoạt động kéo dài qua nửa đêm. |
| P2 | Thông báo sửa hoạt động ghi thành thêm | Mở hoạt động có sẵn, đổi giờ và bấm Apply to draft. Hiện `Activity added to your draft`. Số hoạt động vẫn giữ nguyên theo thao tác sửa. | Thông báo phân biệt thêm, sửa và chuyển ngày. |
| P2 | Dữ liệu social fixture biến mất khi tải lại | Trên `7366`, Theo đăng bình luận. Chuyển sang Mira trong cùng phiên và thấy bình luận. Refresh cùng bài, bình luận mất và tài khoản trở về Theo. | Nếu dùng fixture để nghiệm thu trải nghiệm hai người, lưu bình luận và tài khoản đang dùng trong local demo giữa các lần reload. Nhãn demo vẫn hiển thị rõ. |
| P2 | Đổi ngôn ngữ chỉ dịch một phần Settings | Chọn `Tiếng Việt · settings headings`. Tiêu đề nhóm đổi tiếng Việt, sidebar, nút và nhãn dropdown vẫn tiếng Anh. | Định nghĩa rõ phạm vi dịch trong UI demo hoặc kiểm thử chuyển ngôn ngữ toàn bộ đường đi chính. |
| P2 | Tạo chuyến từ Saved xong mở vào một ngày trống | Tạo chuyến từ National Gallery Singapore đã lưu. Review ghi `Unscheduled`, nhưng Planner mở vào Day 1 trống. Bấm tab `Unscheduled` mới thấy điểm vừa chọn. | Sau khi tạo, ưu tiên mở `Unscheduled` khi mọi điểm chưa được xếp ngày, hoặc hiển thị số lượng rõ ràng và nút đến vùng đó. |

## Bố cục và hình ảnh

| Khu vực | Quan sát ở desktop 1440 px hoặc ghi riêng kích thước |
| --- | --- |
| Shell | Sidebar rộng 222 px, thanh trên 62 px. Màu tím lặp ở brand, biểu tượng điều hướng, search tint, tab và nhãn liên kết. Các cấp hành động và điều hướng ít khác biệt về trọng lượng thị giác. |
| Today và Explore | Ảnh đích đến có chủ thể thật và đủ lớn để tạo cảm hứng. Ở mobile 390 × 844, hero Explore bắt đầu y≈267 và kết thúc y≈742. Các chủ đề khám phá chỉ xuất hiện sát thanh điều hướng y≈782. Nên kiểm tra lại độ cao hero khi người xem cần duyệt nhanh nhiều lựa chọn. |
| Search và Place Detail | Kết quả có ảnh và bộ lọc. Địa chỉ National Gallery Singapore, nguồn và thông tin ảnh có thể mở được. Kiểu hiển thị thiếu ảnh vẫn đọc được. Giữ phần thông tin tham quan cùng hành động lưu hoặc thêm vào chuyến. |
| Trips và Planner | Trang hiện tại đã gom giờ, ảnh và tên cùng hàng. Ở 1440 px cột lịch rộng khoảng 820 px và cột Saved rộng 300 px. Khi lịch có một dòng và Saved hết lựa chọn, hai cột vẫn chiếm đủ chiều ngang. Ở hàng dư khoảng trống, mắt phải đi xa từ tên hoạt động đến nút `⋯`. Khi chỉ có một hoạt động, tay nắm kéo ẩn đúng vì chưa có vị trí để đổi. |
| Journal ở bản người dùng | Cover cao khoảng 208 px và rộng khoảng 1.004 px. Bên dưới là avatar và tab Entries/About. Khi lưu một bài có ảnh, ảnh trong danh sách chỉ là thumbnail xấp xỉ 66 × 44 px. Cả trật tự nội dung lẫn tỷ lệ ảnh đặt trọng tâm vào chủ hồ sơ, trong khi kỳ vọng màn đầu là bài đăng của cộng đồng. |
| Community fixture và ảnh V3 | Ảnh tham chiếu 1440 px đặt Moments khoảng y=240, tác giả bài đầu ở y≈390, ảnh bài ở x≈282, y≈433, kích thước 660 × 285 px. Hàng like và comment hiện ở y≈738. Fixture bắt đầu ảnh ở x≈260, y≈458 và kéo tới y≈898 với khung 777 × 440 px. Hàng thao tác nằm dưới màn hình đầu ngay cả ở 1440 × 900. Ở mobile 390 × 844, hàng thao tác hiện khoảng y=740, phía trên thanh điều hướng. Khi chỉnh feed desktop, giữ ảnh đầu và công cụ tương tác trong cùng nhịp cuộn. |
| Chi tiết bài và hồ sơ | Bài có ảnh hiển thị ảnh lớn và nội dung bên cạnh. Ở bản người dùng, phần chữ cạnh ảnh còn rất ngắn và trống sau caption. Trong feed demo, dựng cột đó cho thông tin tác giả, địa điểm và bình luận, đồng thời giữ dòng nội dung đọc được ở mobile. |

## Chuyển động và hiệu năng

Đo trên Windows, AMD Ryzen 5 5500U, Chrome 158.0.8127.89 headless, viewport 1440 × 900, Flutter web release. Mỗi dòng có năm lần thao tác giống nhau ở từng chế độ. Ghi lại khoảng thời gian giữa các callback `requestAnimationFrame` trong 500 ms đầu từ lúc nhấn chuột. Mốc 25 ms đánh dấu khoảng ngắt để dễ so sánh giữa các luồng. Chỉ số này mô tả nhịp callback của trình duyệt và chưa đo trực tiếp từng khung hình compositor hoặc Safari/iPhone thật.

| Thao tác | Mặc định, số lần có đoạn trên 25 ms | Khoảng dài nhất, mặc định | Khoảng dài nhất, Reduce motion |
| --- | --- | --- | --- |
| Today → Explore | 5/5 | 83,4 ms | 69,6 ms |
| Explore → Journal | 5/5 | 41,7 ms | 28,0 ms |
| Explore → Guide | 5/5 | 76,3 ms | 34,7 ms |
| Planner Day 1 → Day 2 | 5/5 | 34,9 ms | 27,7 ms |
| Planner → mở Add activity | 5/5 | 104,1 ms | 83,2 ms |

Các giá trị trung vị ở chế độ mặc định nằm trong 6,9–7,0 ms. Trải nghiệm bị ảnh hưởng bởi đoạn ngắt quanh cú bấm. Bật Reduce motion cải thiện một số trường hợp và Add activity vẫn lên đến 83,2 ms. Router hiện dùng fade 200 ms cho các trang, day switch dùng transition khoảng 170 ms và drawer khoảng 250 ms. Kết quả chỉ ra nơi cần trace thêm công dựng widget, layout, paint và decode ảnh. Cần đo riêng trước khi quy nguyên nhân cho một thành phần.

Tiêu chí kiểm lại gồm chuyển tab nhanh liên tiếp, ghi lại vị trí cuộn khi quay lại, nhấn mở/đóng drawer liên tiếp, chuyển ngày khi lịch dài, ảnh carousel, like, bookmark, hover, focus, kéo thả và reduced motion. Ưu tiên phản hồi ngay tại vùng điều hướng và duy trì nội dung ổn định trong lúc nội dung đích dựng xong.

## Độ hợp lý của nghiệp vụ

- **Khám phá → lập lịch.** Lưu địa điểm và đưa sang Planner điền đúng địa điểm. Tạo chuyến từ guide nhập các điểm theo hai ngày. Một chuyến sau khi tạo có thể đổi lịch độc lập.
- **Lịch có bản nháp rõ.** Thời lượng `0` bị chặn với thông báo `Enter 5–1440 minutes.`. Thêm lại cùng địa điểm cùng ngày có cảnh báo, vẫn cho đi tiếp nếu người dùng chủ ý. Điều hướng rời Planner nhắc xác nhận. Kéo bằng chuột và `Move down` đều đổi được thứ tự. Lưu giữ hoạt động mới, thứ tự và thời lượng 45 phút sau refresh. Discard khôi phục bản đã lưu. Calendar đổi sang Day 2 và hiện đúng ba điểm của ngày.
- **Bài riêng và nội dung cộng đồng cần có lựa chọn rõ khi tạo.** Luồng hiện tại yêu cầu title và caption, chỉ chọn ảnh từ bộ ảnh được cấp phép và lưu bài riêng. Với mục tiêu social, người dùng nên nhìn thấy `Đăng bài`, đối tượng xem và kết quả đăng trong feed/hồ sơ. Nhật ký riêng vẫn có thể là một lựa chọn. Trip riêng và Saved cá nhân không xuất hiện trên hồ sơ công khai.
- **Điểm nối từ bài sang du lịch có giá trị.** Trong fixture, bình luận mở được từ bài, tên tác giả dẫn tới hồ sơ, Find this place hiện nhãn mô phỏng, chạy trạng thái tải rồi đưa ứng viên đi so sánh. Sau khi xác nhận địa điểm có Save place và Add to trip. Đây là luồng nên đưa vào Community của bản người dùng.
- **Nhắn tin cần luồng riêng.** Tiêu chí demo nên gồm một danh sách hội thoại, mở hội thoại từ hồ sơ tác giả, gửi tin văn bản local và giữ tin khi trở lại. Bình luận theo bài và hội thoại giữa tài khoản phục vụ hai việc khác nhau.
- **Offline, chia sẻ và tài khoản cần gọi đúng chức năng.** Bản `7364` có Trip copies và thao tác sao chép lịch dạng văn bản. Fixture có tải xuống, chia sẻ và tài khoản giả lập. Kết quả mô phỏng chỉ có ý nghĩa cho UI demo.

## Ma trận 24 màn hình theo brief

| ID | Màn | Bản dành cho người dùng | Bằng chứng và giới hạn |
| --- | --- | --- | --- |
| 01 | Today có chuyến | Có | Tạo, lưu, quay lại thấy chuyến. Fixture còn có điểm kế tiếp theo giờ. |
| 02 | Today người mới | Có | Phiên trống có hero, tìm nơi và tạo chuyến. |
| 03 | Explore | Có | Navigation, ảnh, khu vực quan tâm và tuyến gợi ý. |
| 04 | Search | Có | Đã thử `Ctrl+K`, gợi ý khi nhập, có kết quả, không kết quả, lọc, mở chi tiết và Back giữ bộ lọc Guides. |
| 05 | Destination | Có | Đã mở qua ma trận browser. |
| 06 | Place | Có | Nguồn, địa chỉ, lưu, chọn chuyến, panel điền sẵn. Có cả mẫu không ảnh. |
| 07 | Guide | Có | Guide Singapore hai ngày dùng để tạo chuyến. |
| 08 | My Trips | Có | Tạo mới, mở chuyến và xem danh sách. |
| 09 | Create Trip | Có | Đã thử validation khi bỏ tên và cả ba phương án từ đầu, guide và Saved. Nhánh Saved tạo đúng hoạt động nhưng mở ở ngày trống. |
| 10 | Planner | Có, có lỗi | Đổi ngày, kéo, đổi bằng menu, lưu, hủy và refresh. |
| 11 | Add Activity | Có, có lỗi | Mở từ Planner và từ Place. Xác minh cảnh báo trùng. Drawer từ deep link tự mở lại sau refresh. |
| 12 | Edit Activity | Có, có lỗi | Sửa thời lượng, giờ, ghi chú, chuyển ngày, xác nhận xóa hoạt động QA và kiểm tra validation. Toast sau thao tác sửa ghi nhầm đã thêm. |
| 13 | Trip Notes & Settings | Có | Lưu ghi chú, archive và restore chuyến QA. Đã mở hộp xác nhận xóa rồi chọn Cancel. |
| 14 | Community Feed | Chưa đạt | Menu Journal dẫn vào hồ sơ riêng. Fixture có feed, Moments, Following và công cụ bài đăng. |
| 15 | Post Detail | Một phần | Bản người dùng mở bài riêng. Fixture có bình luận, thích, hồ sơ tác giả, chia sẻ demo. |
| 16 | Create Post | Một phần | Bản người dùng có chọn ảnh catalog, caption, xem trước, lưu nhật ký riêng. |
| 17 | Find This Place | Chỉ fixture | Browser xác minh trạng thái tải, ứng viên và xác nhận mô phỏng. |
| 18 | Saved | Có | Empty state, bộ lọc Places/Guides/Posts, lưu địa điểm và đọc lại. |
| 19 | User Profile | Một phần | Bản người dùng có hồ sơ riêng và Entries/About. Hồ sơ community thử trên fixture. |
| 20 | Edit Profile | Có | Nhập tên, username và bio, lưu thấy phản hồi. Username chứa dấu cách và ký hiệu bị chặn. |
| 21 | Preferences | Có lỗi | Có Dark và Reduce motion. Thử 12 giờ cho thấy `10:00 AM` được áp dụng vào Today. Lỗi tương phản và dịch một phần. |
| 22 | Offline & Downloads | Chỉ fixture | Màn dành cho người dùng là Trip copies. Fixture có tiến trình tải mô phỏng và Retry. |
| 23 | Trip Sharing & Access | Chỉ fixture | Bản người dùng chỉ copy nội dung. Fixture thử copy link, từ chối tên sai, cấp quyền và thu hồi quyền Daniel, rồi xác nhận Jun không được quản lý chuyến. |
| 24 | Sign In / Switch Account | Chỉ fixture | Browser thực hiện xác nhận đăng xuất và chuyển Theo → Mira bằng tài khoản hư cấu. |

Inbox, Chat và luồng `Message` từ hồ sơ tác giả thuộc yêu cầu social mới được làm rõ. Hai bản kiểm thử đều thiếu các màn này.

## Sáu hành trình người dùng

| Hành trình | Kết quả trên bản web đang dùng |
| --- | --- |
| Khám phá → lập lịch | Qua. Chọn địa điểm thật, lưu, thêm từ Saved, lưu lịch và trở về Today. Có lỗi deep link khi bắt đầu thêm từ Place Detail. |
| Tạo chuyến | Qua. Tạo, thêm và sửa hoạt động, kéo thả, lưu và tải lại. Có lỗi về thời gian giao nhau và phản hồi khi sửa. |
| Dùng hướng dẫn | Qua. Guide tạo chuyến riêng và nhập đúng các điểm theo ngày. |
| Từ Community sang lập lịch | Chỉ chạy trên fixture. Bản đang dùng thiếu feed và nhận diện ảnh. |
| Chia sẻ trải nghiệm | Bản đang dùng chỉ lưu nhật ký riêng. Fixture cho đăng bài demo và xem trên hồ sơ. |
| Quản lý cá nhân | Sửa hồ sơ, cài đặt và copy itinerary chạy trên bản đang dùng. Offline, cấp quyền và chuyển tài khoản chỉ chạy trên fixture. |

## Bằng chứng

- [Journal mở lần đầu ở 1440 × 900](../evidence/tripmate-tester-review/journal-first-click.png) · [Planner sau khi dùng Guide](../evidence/tripmate-tester-review/planner-guide-import.png) · [Lỗi tương phản Dark](../evidence/tripmate-tester-review/settings-dark-contrast.png)
- [Bản ghi Chrome của Travel Workspace](../evidence/tripmate-tester-review/receipt.json) · [Hình học của 20 màn ở 1440 và 390 px](../evidence/tripmate-tester-review/layout/geometry.json) · [File đo chuyển động](../evidence/tripmate-tester-review/motion.json)
- [Sáu hành trình trên fixture](../evidence/tripmate-tester-review/sample-retest-journeys/browser-journeys.json) · [Video hành trình](../evidence/tripmate-tester-review/sample-retest-journeys/journeys.webm) · [Trạng thái biên](../evidence/tripmate-tester-review/sample-retest-edges/browser-edges.json) · [Carousel, like, bàn phím và reduced motion](../evidence/tripmate-tester-review/sample-retest-motion/browser-motion.json)
- [Ma trận responsive fixture](../evidence/tripmate-tester-review/sample-retest-visual/browser-visual.json) · [Community fixture desktop](../evidence/tripmate-tester-review/sample-retest-visual/desktop-1440/14-community-feed.png) · [Community fixture mobile](../evidence/tripmate-tester-review/sample-retest-visual/responsive-390/14-community-feed.png)

Chrome Travel Workspace đạt 7/7 nhóm tự động và có ảnh 20 màn ở desktop 1440 × 900 và mobile 390 × 844. Today chạy thêm ở 1280 × 800, 1536 × 864 và 1920 × 1080. Flutter đạt 75/75 bài. Chrome fixture đạt 6/6 hành trình và 3/3 nhóm trạng thái biên. Có 24 ảnh cho mỗi kích thước trong số 1440 × 900, 1280 × 800, 1536 × 864, 1920 × 1080 và 390 × 844. Các kiểm tra DOM responsive không báo cuộn ngang toàn trang. Chất lượng bố cục và nghiệp vụ vẫn được đánh giá qua ảnh và thao tác thực tế. Thiết bị mobile được mô phỏng bằng Chrome desktop. Kiểm tra bàn phím tập trung vào tìm kiếm và điều khiển đã dùng trong các luồng, chưa có một lượt screen reader độc lập.

Để chạy lại fixture, bản sao kịch bản QA mở đúng menu `Trip actions → Sharing & access` và cho phép tải ảnh Wikimedia. Kịch bản cũ ghi lỗi do nhãn `Share trip` đã đổi và bộ lọc mạng chặn cả ảnh catalog. Lượt này chỉ thay bản sao test cục bộ và tài liệu QA.
