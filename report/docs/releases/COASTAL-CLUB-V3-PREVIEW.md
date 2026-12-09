# Mở TripMate Coastal Club trên Windows

Mở PowerShell trong thư mục gốc của repository, rồi chạy:

```powershell
.\scripts\run-coastal.ps1 -SampleWorkspace -Port 7382
```

Mở preview trong Chrome hoặc Edge. Giữ cửa sổ PowerShell mở khi thử. Dùng Ctrl+C để dừng. Sau lần build đầu, có thể chạy `.\scripts\run-coastal.ps1 -SampleWorkspace -Port 7382 -ServeOnly` để mở nhanh bản đã build. Máy mới cần Flutter, Dart dependencies của ứng dụng và Node. [TripMate Coastal Club](http://127.0.0.1:7382/) · [Planner Singapore](http://127.0.0.1:7382/#/trip/city-break) · [Hướng dẫn phát triển](../development.md)

Bản preview mở ở Today của Theo Nguyen. Trong menu tài khoản, chọn **Switch account** và xác nhận **Sign out** để mở bảng chọn. **Jun Lee** mở Today dành cho người mới. **Mira Vale** có quyền xem Singapore City Break trong bộ dữ liệu ban đầu. Mọi chỉnh sửa được giữ trong phiên đang mở. Tải lại tab sẽ nạp lại dữ liệu mẫu. Có thể thử tài khoản nhập tay với `owner@tripmate.test` và `coastal-demo`.

Giải nén [ZIP bản Flutter web cho Windows](../evidence/coastal-web-implementation/TripMate-Coastal-Web-Windows.zip), chạy `Start-Coastal.cmd` rồi mở [preview đóng gói](http://127.0.0.1:7362/). Máy cần Node.js trên PATH.

Để xem bộ màu và font trong bản mới, mở Tạo chuyến, vào Cộng đồng rồi chuyển giữa Khám phá và Đang theo dõi. Trong Tài khoản và tùy chọn, đổi giao diện và bật giảm chuyển động để thử lại bộ chọn lịch, bảng bình luận và điều hướng. [Tạo chuyến](http://127.0.0.1:7382/#/create-trip) · [Cộng đồng](http://127.0.0.1:7382/#/community) · [Tài khoản và tùy chọn](http://127.0.0.1:7382/#/preferences)

Trong Cộng đồng, mở một bài nhiều ảnh và kéo ảnh sang hai phía. Ở trình đăng bài, thêm hai ảnh mẫu, đổi thứ tự qua menu của ảnh, gắn địa điểm rồi xem trước hoặc lưu nháp. Hộp thư lưu bản nháp theo cuộc trò chuyện trong phiên demo. Trong Ngoại tuyến, thử chuẩn bị một chuyến, hủy khi đang chạy và mở bản sao đã chuẩn bị ở chế độ chỉ đọc. [Đăng bài](http://127.0.0.1:7382/#/post/new) · [Hộp thư](http://127.0.0.1:7382/#/inbox) · [Đã lưu](http://127.0.0.1:7382/#/saved) · [Ngoại tuyến](http://127.0.0.1:7382/#/downloads)

Trên desktop, rê chuột rồi bấm nhanh Hôm nay, Khám phá và Cộng đồng để xem chỉ báo chuyển mục. Dùng phím Tab để kiểm tra viền focus khi thanh thu gọn. Bật **Giảm chuyển động** trong Tài khoản để so sánh phản hồi khi nhấn, chuyển hội thoại và kéo ảnh. [Tùy chọn chuyển động](http://127.0.0.1:7382/#/preferences)

## Thử nhanh

1. **Explore → Singapore → Gardens by the Bay → Save place → Saved → Add saved place to trip.** Chọn chuyến có sẵn, chỉnh lịch rồi bấm **Save changes**.
2. **Trips → New trip → Review trip → Create demo trip.** Thử thêm Custom, sửa hoặc chuyển ngày trong menu Activity rồi quay về Today.
3. **Explore → Start with a three-day guide → Use this itinerary.** Tạo bản sao rồi đổi thứ tự trong planner.
4. **Community → A morning under the Supertrees → Find this place.** Thử xác nhận điểm đến và thử **Not this place** để tìm thủ công.
5. **Community → New post → Select photos.** Thêm caption, tag địa điểm, chọn đối tượng, xem preview và đăng demo. Bài hiện trong Travel journal.
6. **Travel journal → Edit profile → Preferences.** Bật giảm chuyển động và thử Downloads. Lần đầu chuẩn bị **A culture weekend** minh họa gián đoạn, **Retry** chạy lại từ đầu. Trong Planner, mở **Share trip**, nhập `daniel`, xem trước quyền rồi xác nhận. Đổi sang tài khoản Daniel để thử mở lịch trình đã chia sẻ.
7. Trong **Community**, bấm biểu tượng bình luận để mở ảnh và thảo luận. Dùng **Send to a traveler** gửi bài hoặc mở **Inbox** và lọc theo tên/@username. Tin nhắn dùng dữ liệu của phiên mẫu.
8. Khi tạo bài cộng đồng, gắn chuyến có địa điểm và mở **Choose shared stops**. Chọn điểm muốn chia sẻ, kiểm tra danh sách ở bước xem trước rồi đăng bản demo.
9. Mở **Account & preferences** để đổi sáng/tối, bật giảm chuyển động hoặc chọn **Tiếng Việt**. Trong **Định dạng giờ**, chọn **12 giờ** để xem SA và CH ở Hôm nay và khi sửa giờ hoạt động. **Định dạng ngày** có tùy chọn **Theo ngôn ngữ** và **Năm-tháng-ngày**. Có thể thử từ **Chuyến đi → Tạo chuyến mới → Kiểm tra chuyến đi → Tạo chuyến mẫu** rồi thêm hoạt động. Một số nội dung của danh mục và bài viết mẫu có văn bản tiếng Anh.
10. Mở bảng sửa hoạt động, đổi tên rồi bấm nút đóng hoặc Escape để thử hộp xác nhận. Sau khi áp dụng vào bản nháp, chọn **Lưu thay đổi** trước khi mở ghi chú, cài đặt hoặc chia sẻ chuyến đi.
11. Trong **Cộng đồng**, lưu bản nháp rồi sửa tiếp và chọn một mục khác trên thanh điều hướng để thử xác nhận. Trong **Hộp thư**, nhập tin cho hai người rồi đổi qua lại để kiểm tra bản nháp riêng. Tin nhắn và bài đăng dùng dữ liệu trong phiên mẫu.
12. Trong **Ngoại tuyến và tải xuống**, mở **Singapore City Break** để xem bản sao đã chuẩn bị. Bật **Mô phỏng ngoại tuyến** rồi mở một chuyến chưa chuẩn bị để thử trạng thái chặn. Chọn **Kết nối lại trong bản mẫu** để quay về lịch trình có thể sửa.
13. Trong **Khám phá**, nhập `Kámp`, dùng phím mũi tên để chọn Sultan Mosque rồi bấm Enter. Tìm `Singapore`, chọn **Địa điểm**, cuộn rồi mở một kết quả. Dùng Back để tiếp tục tại hàng đang xem. Có thể thử lỗi tạm thời và nút **Thử tìm lại** bằng đường dẫn mô phỏng. [Mở trạng thái lỗi tìm kiếm](http://127.0.0.1:7382/#/search?q=Gallery&category=Places&demo=unavailable)
14. Trong **Tìm địa điểm này**, có thể đổi giữa Gardens by the Bay và Marina Bay để so ảnh. Với ảnh món ăn, chọn **Tự tìm địa điểm**, nhập `Maxwell` để chọn Maxwell Food Centre, rồi xác nhận, lưu địa điểm hoặc thêm vào lịch trình. [Ảnh có gợi ý](http://127.0.0.1:7382/#/post/supertrees/find?photo=1) · [Ảnh cần tìm thủ công](http://127.0.0.1:7382/#/post/pagoda/find?photo=1)

## Kiểm thử lại

```powershell
if (Test-Path .\.local\activate.ps1) { . .\.local\activate.ps1 }
Push-Location app
flutter analyze --no-pub
flutter test --no-pub
Pop-Location

# Chạy với preview đang mở. Nếu thiếu trình ghi hình, cài FFmpeg của Playwright.
node firebase/tests/browser/node_modules/playwright-core/cli.js install ffmpeg
$env:TRIPMATE_COASTAL_URL = 'http://127.0.0.1:7382'
node firebase/tests/browser/coastal-preview.mjs docs/evidence/coastal-web-implementation all
```

`CHROME_EXECUTABLE` trỏ đến Chrome trên Windows. Thư mục kiểm thử browser dùng `npm ci` khi chưa cài dependencies. Có thể dùng `reviewed-access` để kiểm tra cấp và thu hồi quyền, hoặc `reviewed-publication` để kiểm tra lịch trình đính kèm bài cộng đồng. [Design system và mock contracts](../design/COASTAL-CLUB-V3.md) · [Ma trận nghiệm thu](../qa/COASTAL-CLUB-V3-ACCEPTANCE.md)

Để chạy kiểm thử trong các tiến trình riêng, dùng lần lượt `functional`, `motion-states`, `motion-video` và `motion-navigation` thay cho `all`. `functional` chạy ma trận ảnh và các hành trình nghiệp vụ. Ba lượt còn lại ghi hình và kiểm tra chuyển động.

Chế độ `motion-states` kiểm tra giữ ảnh đang xem khi ảnh kế tiếp tải chậm, mở ngày trong cẩm nang, nhận diện mô phỏng, hiện lỗi nhập liệu và thêm, bỏ hoạt động. Chế độ `motion-video` đo khoảng giữa callback của Chrome khi cuộn bảng tin và đổi ảnh. [Video chuyển trạng thái](../evidence/coastal-web-implementation/color-type-motion/motion-states.webm) · [Kết quả đo trên Chrome](../evidence/coastal-web-implementation/color-type-motion/browser-motion-video.json)

Chế độ `motion-navigation` kiểm tra hai font đóng gói, chạy chuỗi điều hướng trên desktop, khôi phục tab Khám phá khi bấm Back và đổi liên tiếp các tab Cộng đồng. [Video đổi trang và tab](../evidence/coastal-web-implementation/photo-layout-final/motion-navigation.webm) · [Kết quả đo trên Chrome](../evidence/coastal-web-implementation/photo-layout-final/browser-motion-navigation.json)

Chế độ `motion-probe` đo 300 ms sau từng thao tác, lặp năm lượt ở mỗi chế độ chuyển động. Chế độ `navigation-memory` lấy mẫu JS heap và số nút DOM sau các lượt quay lại năm trang chính. [Số liệu chuyển động và bộ nhớ](../evidence/coastal-web-implementation/README.md)

Lệnh `node firebase/tests/browser/coastal-cold.mjs docs/evidence/coastal-web-implementation` đo lần đầu mở Khám phá và Cộng đồng ở 1440 × 900. Script dùng `TRIPMATE_COASTAL_URL`. Đặt thêm `TRIPMATE_COASTAL_COMPARE_URL` tới bản ứng viên đang chạy ở một cổng local khác để đo xen kẽ hai bản. Kết quả lưu các khoảng callback, long task và thời điểm tải ảnh. [Phép đo xen kẽ](../evidence/coastal-web-implementation/first-open-layout/browser-motion-cold.json)

Chế độ `accessibility` kiểm tra tên và focus của hộp bình luận tại 320, 720 và 1440 px. Ở 390 px, kịch bản dùng bàn phím mở menu hoạt động, đổi thứ tự và lưu. Bài `test/coastal_accessibility_test.dart` chạy riêng kiểm tra bố cục với chữ 200%, gồm cả bảng thêm, sửa hoạt động và hộp bình luận. [Bằng chứng bàn phím và bố cục](../qa/COASTAL-CLUB-V3-ACCEPTANCE.md)

Chế độ `modal-semantics` đối chiếu tên của Khoảnh khắc, Tự tìm địa điểm và Thêm hoạt động trong cây accessibility. Kịch bản kiểm tra khôi phục focus bằng Escape và thông báo khi duyệt ảnh. [Trình xem Khoảnh khắc trên Chrome](../evidence/coastal-web-implementation/modal-accessibility/a11y-moments-ax.yml) · [Kết quả Edge](../evidence/coastal-web-implementation/modal-accessibility/browser-edge.json)

Chế độ `compose-photos` đổi thứ tự ảnh bằng bàn phím, mở lại bản nháp, kiểm tra từng ảnh trong bản xem trước và bài đã đăng. Trên mobile, kịch bản kiểm tra giới hạn năm ảnh và giữ nguyên ảnh bìa khi hủy hộp chọn. [Kết quả](../evidence/coastal-web-implementation/compose-photo-order/browser-compose-photos.json)

Chế độ `search-navigation` kiểm tra gợi ý qua bàn phím, khôi phục bộ lọc và vị trí cuộn bằng Back, tải lại URL và thử lại sau lỗi mô phỏng. [Kết quả Chrome](../evidence/coastal-web-implementation/browser-search-navigation.json)

Chế độ `recognition` kiểm tra các gợi ý và ảnh đối chiếu trên desktop, rồi đi từ ảnh món ăn qua tìm thủ công, xác nhận, lưu địa điểm và lưu lịch trình trên mobile. [Kết quả Chrome](../evidence/coastal-web-implementation/browser-recognition.json)

Chế độ `locale-preferences` kiểm tra tiếng Việt từ Hôm nay đến chi tiết địa điểm và cẩm nang, định dạng ngày, giờ 12/24 và thao tác nhập hoặc xóa giờ khi sửa hoạt động. [Kết quả Chrome](../evidence/coastal-web-implementation/browser-locale-preferences.json)
