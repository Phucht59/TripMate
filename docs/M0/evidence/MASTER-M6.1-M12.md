# TripMate · Master Goal M6.1 → M12

**Bản giao cho Codex · 24/12/2026 · Web desktop, tablet và mobile · Giao diện và báo cáo bằng tiếng Việt**

## 0. Lệnh Goal của chủ sản phẩm

Tôi giao bạn tiếp tục TripMate từ mã M6 thực tế trên máy. Hãy tự khảo sát, thiết kế, triển khai từ giao diện xuống API và dữ liệu, chạy thử như người dùng, tìm lỗi, sửa, đo lại và bàn giao một bản web chạy được xuyên suốt M6.1, M6.2, M7, M8, M9, M10, M11 và M12. Tệp này đủ để bắt đầu. Không yêu cầu tôi gửi lại ảnh, ZIP hay các cuộc trò chuyện cũ.

**Mục tiêu cuối cùng** là một người có thể bắt gặp một trải nghiệm đáng đi, thấy bằng chứng đáng tin, giữ đúng điều mình thích, rủ nhóm thống nhất, lập lịch khả thi, điều chỉnh khi đi thật, chia chi phí minh bạch và biến chuyến đi thành kỷ niệm hoặc cẩm nang hữu ích cho người tiếp theo. Một người đi một mình cũng phải làm được trọn hành trình, không buộc tạo nhóm.

Hãy hành động như người chịu trách nhiệm về sản phẩm, thiết kế, kỹ thuật và kiểm thử. Đây là yêu cầu triển khai vào sản phẩm thật trong môi trường phát triển. Kế hoạch, bản vẽ, trang duyệt riêng, dữ liệu giả trong giao diện hoặc bộ kiểm thử xanh không đủ để kết thúc Goal. Sau mỗi mốc đạt, tự tiếp tục mốc kế tiếp. Nếu một phần bị chặn, làm tiếp các phần độc lập, ghi rõ việc chưa xong và quay lại khi có thể.

### Quyền sáng tạo

- Bạn có quyền thiết kế lại bố cục, chuyển động, luồng thao tác, lời văn, cách tổ chức dữ liệu và đề xuất thêm chức năng khi giúp người dùng đạt kết quả tốt hơn. Chủ động bỏ thao tác thừa, hợp nhất màn hình trùng, đưa thông tin tới đúng thời điểm. Không cần xin duyệt từng màu, icon, khoảng cách hay component.
- Với quyết định lớn, so ít nhất hai phương án trên cùng nội dung, kể cả khi dữ liệu thưa. Lưu lý do chọn, tác động đến số thao tác, khả năng hiểu, hiệu năng, riêng tư và chi phí. Triển khai phương án tốt nhất. Số đo, tên chương và trật tự minh họa trong tệp là điểm bắt đầu. Có thể thay đổi chúng nếu chứng minh kết quả tốt hơn.
- Có thể làm thêm cải tiến nhỏ cùng phạm vi. Ý tưởng mới lớn ghi vào danh sách sau M12 khi ảnh hưởng tiến độ hoặc đòi hỏi thay đổi chính sách. Không âm thầm bỏ yêu cầu, hạ tiêu chuẩn hay tuyên bố hoàn thành một chức năng vì đã có nút.
- Giới hạn cứng gồm quyền truy cập, đồng thuận, tính đúng của lịch và tiền, tính trung thực của nguồn, khả năng phục hồi dữ liệu và các ca nghiệm thu. Tự do sáng tạo trong những giới hạn này. Khi có xung đột chính sách thật sự, giữ hành vi an toàn hiện hành, trình bày tác động và hỏi đúng quyết định còn thiếu.
- Phản hồi đầu tiên ngắn gọn bằng tiếng Việt sau khi kiểm tra repo. Nêu nhánh và HEAD, phần đã có, khác biệt quan trọng, luồng đầu tiên sẽ sửa. Tiếp tục thực hiện trong cùng lượt.

### Trình tự thực hiện

| Mốc | Kết quả người dùng phải cảm nhận được | Kiểm chứng bắt buộc |
|---|---|---|
| M6.1 | Ảnh kể đúng câu chuyện, đọc dễ, bấm đúng, không mất phương hướng | U01–U11, kiểu chữ, chuyển động, dữ liệu thưa và dày |
| M6.2 | Tìm theo nhu cầu, thêm đúng đối tượng, hiểu mình đang thay đổi gì | F01–F04, trùng giờ, trùng địa điểm, mất quyền |
| M7 | Từ nội dung cộng đồng đến một trải nghiệm muốn thử | Nơi, bài, ảnh, nhận xét, hỏi đáp, cẩm nang, quyền và tìm lại |
| M8 | Lịch có thể thực hiện, có phương án khi trễ hoặc thay đổi | Mô phỏng lịch, chặng, đặt chỗ, phiên bản và hoàn tác |
| M9 | Biết cần làm gì tiếp theo kể cả khi mạng yếu | Ba giai đoạn, nhiều chuyến, múi giờ, mất mạng và đồng bộ lại |
| M10 | Nhóm chốt được kế hoạch và đối soát đúng tới đơn vị tiền nhỏ nhất | Quyền, phiếu, việc chung, ngân sách, sổ, tranh chấp và rời nhóm |
| M11 | Tạo kỷ niệm riêng tư, chia sẻ có chọn lọc và tái sử dụng hành trình | Dữ liệu thực đi, đồng thuận, thu hồi và sao chép |
| M12 | Trợ lý đưa ra gợi ý hữu ích có căn cứ, cho người dùng kiểm soát | Chế độ không AI, bộ tích hợp mô hình, quyền, đánh giá và dự phòng |

## 1. Xác minh điểm xuất phát và bảo toàn dự án

1. Thư mục được báo là `C:\project\TripMate`, nhánh `Tripmate_beta2`. Đọc hướng dẫn repo, `git status`, diff, HEAD, log và quan hệ giữa các mốc. M5 có mốc `6be48eae`, M6 bàn giao cục bộ được báo `a6bc21b4`, website khi đánh giá báo `ea26c6cc`. README cập nhật 24/12 ghi đã phát hành sau bàn giao. Đây là dấu mốc đối chiếu, không phải lệnh checkout. HEAD có thể mới hơn hoặc chứa nhiều commit chưa push. Không reset, clean, ghi đè công việc người dùng, tự đồng bộ ngược từ remote hoặc thay cả dự án bằng bản cũ.
2. Đọc `docs/M0/evidence/m6/README.md`, `TRACE.md`, `PERFORMANCE.md`, `SOURCES.md`, `production.md` nếu có, phim và bằng chứng liên quan. Đối chiếu `docs/M0/evidence/m5/ban-giao.md`, `docs/M0/TRACE.csv`, tài liệu quyền X06/F06, thử nghiệm M2–M4, các hợp đồng hiện hành. Tìm theo nội dung nếu đã đổi đường dẫn. Không yêu cầu file ngoài repo để bắt đầu.
3. Xác nhận stack thực tế. Theo hồ sơ, web React, API Hono, Firebase Auth, Firestore và kho ảnh Supabase, OpenAPI tại `src/packages/api-contract/openapi.json`. Tái sử dụng kiến trúc, định tuyến và thiết kế hiện có khi phù hợp. Dùng đúng package manager, lockfile, đường dẫn và phiên bản repo. Kiểm tra thư mục trước khi cài hoặc dựng bản đối chiếu. Dùng thư mục độc lập cho ảnh trước/sau để tránh làm hỏng phụ thuộc đang dùng.
4. Đọc script trước khi chạy, xác minh đích API, dữ liệu và emulator. Lệnh xem thử được báo là `pwsh -NoProfile -File .\src\scripts\preview-m6.ps1` từ gốc repo. Xác minh trên máy. Dựng lại cục bộ với nhiều tài khoản thử. Không dùng dữ liệu riêng của tài khoản thật làm fixture. Khi không đủ M6, chỉ rõ phần thiếu, bảo toàn repo, triển khai phần độc lập có thể xác minh.
5. Giữ lịch sử M0–M6. M5 từng báo 150 yêu cầu, 243 test và T01–T26. M6 báo 256 test, 9 kiểm tra Rules, 29 khung, 6 nơi × 5 kích thước, album dày 105 ảnh và E01–E14. Đây là số tham chiếu theo từng đợt. Chạy lại trên bản đang làm, báo thay đổi phạm vi, không gộp số liệu nhiều SHA thành một lần chạy.
6. Lập bảng đối chiếu cho từng mã ở tệp này theo các trạng thái **đã có và đã xác minh**, **có một phần**, **lỗi tái hiện**, **cần xây**, **chưa thử**, **bị chặn**. Tìm cơ chế đang có trước khi viết mới. M2 đã đề cập vòng chốt, việc nhóm, quỹ. M3 có đồng thuận, tổng kết, cẩm nang. M4 có kiểm tra lịch, khóa và ngoại tuyến. M5 đã kiểm một số ca rời nhóm. M6 có hai đường vào từ địa điểm và bài viết. Nâng cấp phần thiếu và cách người dùng tiếp cận, tránh hai hệ thống cùng ghi một nghiệp vụ.
7. Làm trên local, emulator hoặc staging đã được phép. Không tự push, deploy, đổi production, gửi tin thật, mời người thật, công bố bài, chuyển tiền, chạy migration phá hủy, dùng dịch vụ trả phí hay bật theo dõi liên tục. Chỉ lưu commit cục bộ theo quy ước repo, tách thay đổi của mình. Việc từng phát hành M6 không cấp quyền phát hành phiên bản mới. M12 mở phạm vi xây và thử trợ lý trong môi trường cô lập, không tự bật nhà cung cấp bên ngoài, OCR hay các chức năng cũ đang hoãn ngoài phạm vi.

## 2. Chẩn đoán làm cơ sở thiết kế

Đánh giá chủ quan trước đợt này khoảng 6,5/10 về UI và 7,2/10 về nghiệp vụ. Điểm mạnh là lập lịch, tạo chuyến linh hoạt, quyền thành viên, lưu riêng và xử lý xung đột. Điểm yếu là tìm theo nhu cầu, giữ đúng ý định giữa các màn, chất lượng ảnh và lý do để người chưa có chuyến quay lại. Các điểm số không phải KPI cần tối ưu.

Quan sát tại website ngày 24/12 được thực hiện trên Edge, giao diện tối, các khung giả lập và một số chuyến QA. Chưa xác minh đầy đủ màn sáng, cảm ứng thật, tài khoản đông thành viên, đối soát nhiều bên, album dày và bài dài ở bản đang chạy. Một phiên thấy Bài viết và Cẩm nang rỗng không chứng minh cơ sở dữ liệu không có nội dung. Phải kiểm riêng quyền, trạng thái tải, điều kiện phân phối và truy vấn.

**Câu chuyện xuyên suốt để tự thử.** Một người gõ “ăn sáng Đà Lạt”, đọc gợi ý về bánh căn, lưu đúng điều vừa đọc. Người khác đề xuất một quán có ghim. Nhóm chọn ngày, đặt ngân sách, xếp lịch quanh hồ. Xuất phát muộn 45 phút nhưng có vé đã khóa giờ. Mạng mất trong lúc ghi nhận một hoạt động. Nhóm ghi chi, một người rời chuyến, hai người đối soát. Sau chuyến, một ảnh bị rút đồng thuận trước khi chia sẻ. Người mới mở được cẩm nang đã lọc và tạo chuyến riêng. Thử thêm một người đi một mình, chỉ có một ảnh, không có bài cộng đồng và không bật AI.

## 3. M6.1 · Sửa tương tác và hoàn thiện UI/UX

### 3.1. Ngôn ngữ thiết kế xuyên suốt

Giữ sự tiết chế và chuyển động tự nhiên theo tinh thần Apple, cách đọc nội dung có tác giả của Instagram/Threads, khả năng lướt khám phá bằng ảnh như Pinterest và chiều sâu của một blog du lịch. TripMate cần bản sắc riêng. Ảnh thật, khoảng trắng và chữ làm chủ đạo. Tránh thẻ lồng thẻ, nhãn trang trí dày, khối kính mờ toàn màn, gradient tối hàng loạt, hình giả du lịch và icon pha nhiều bộ.

- Giữ nền sáng/tối, màu san hô đang có làm điểm nhấn. Một hành động chính mỗi vùng. Không đổi sang xanh lá mặc định. Kiểm tra tương phản trên ảnh sáng và tối, dùng thêm hình dạng, chữ hoặc nét đặc khi biểu thị trạng thái. Dùng token dùng chung cho màu, chữ, nét icon, khoảng cách, bán kính, bóng, chuyển động và mức chồng lớp. Kiểm tra logo ở cỡ nhỏ, không tự thay nhận diện hàng loạt.
- Desktop giữ điều hướng trên. Mobile giữ thanh dưới chỉ icon, tên truy cập đầy đủ, vùng an toàn trên dưới, bàn phím ảo, xoay ngang, phóng chữ. Giữ menu dấu cộng bung gọn từ nút với bốn đường Viết bài, Bài viết gắn địa điểm, Tạo chuyến đi, Viết cẩm nang. Không che nền toàn màn cho lựa chọn nhỏ. Trình xem ảnh và tác vụ dài có thể dùng không gian riêng.
- Thiết kế trên desktop trước rồi hoàn thiện mobile trong cùng mốc. Kiểm tra tiêu đề dài tiếng Việt, nút quay lại, phần tử đang chọn và focus khi đổi tab. Luôn cho biết hành động tác động cá nhân hay cả nhóm, đã lưu ở đâu, có thể hoàn tác thế nào.

### 3.2. Mười một vấn đề cần khép lại

**U01 · Nút bản đồ vô hình trên ảnh.** Trong Khám phá → Tất cả → tắt bản đồ → Bãi Sao, nút dưới Lưu đo 44×44, opacity 0 nhưng vẫn nhận click và có tabIndex 0. Từng bấm tại (286,564) ở 1528×647 và (150,643) ở 390×844, kết quả mở bản đồ thay vì trang nơi. Tọa độ chỉ để tái hiện. Viết test theo vùng ảnh và trạng thái thật. Nếu ghim ẩn phải không bắt con trỏ, không lấy focus vô hình. Ưu tiên chỉ Lưu trên thẻ hẹp. Với chuột, bàn phím và cảm ứng, bấm ảnh mở nơi, bấm Lưu chỉ lưu, ghim nhìn thấy mới mở đúng bản đồ. Kiểm cả ảnh đang tải, hover, nhấn giữ và chuyển focus.

**U02 · Mục lục sai chương.** Tại Hạ Long, thanh xếp Đánh giá trước Hỏi đáp, nội dung lại đảo thứ tự. Bấm Đánh giá ở 1440×900 và 1528×647 thấy tiêu đề ở y≈156 nhưng Hỏi đáp ở y≈12 vẫn được chọn dưới thanh dính 50 px. 390×844 còn hiện Ăn & chơi khi đọc Đánh giá. Bấm Trước khi đi ở cuối vẫn có thể sai. Dùng cùng nguồn chương đã lọc quyền cho nội dung và mục lục. Đo thanh dính thực tế, chừa 12–16 px. Tôn trọng đích khi đang cuộn, xử lý giới hạn cuối trang, chuyển lại theo cuộn tay. Đồng bộ gạch dưới, tên rút gọn, focus và aria-current. Thử cả hai chiều, Back, deep link, tải chậm, đổi kích thước và chương bị mất quyền.

**U03 · Bìa “Hạ Long từ mặt nước”.** Nguồn 800×533 vào khung 916×270 ở 1528×647 còn khoảng 44% chiều cao ảnh, 766×270 ở 1280×720 còn khoảng 53%. Thuyền và nước bị lớp tối che. Chọn biến thể theo tỉ lệ, điểm lấy nét, lớp tối cục bộ quanh chữ. Thử ảnh rộng 58–60% hàng, cao 300–330 trên laptop thấp hoặc tách chữ. Giữ ảnh gần trọn ở 390. So lại vị trí lưới. “Xem Vịnh Hạ Long” rõ hơn chữ “Khám phá” lặp. Giảm cạnh tranh giữa hai nút trắng Tất cả và Xem bản đồ.

**U04 · Lưới cần lý do để xem tiếp.** Giữ nhịp gợi ý 5 cột rộng khoảng 268, khe 20 ở desktop rộng, 224 và 17 ở 1280, 2 cột khoảng 171 và 10 ở mobile 390. Thêm câu gợi trải nghiệm khi có nguồn, xen nội dung thật của người đi khi đủ dữ liệu, mỗi khối có một chủ thể rõ. Ảnh đường ven hồ không nên hứa hẹn một quán cà phê cụ thể. Giữ thứ tự đọc hợp lý cả bằng Tab.

**U05 · Khung khó.** Sửa “Bài viết” rơi một mình xuống dòng tại 320×700, chữ “An” bị tách khỏi “Hội An” tại 360×740 và “Đà Lạt” bị chia ở tablet. Dùng cân dòng, rút nhãn hoặc cuộn ngang có dấu hiệu rõ. Ở 390×844 bìa từng bắt đầu y=232, lưới y=575. Thử thu 40–48 px hàng lặp mà vẫn tìm được lọc và bản đồ. 768×1024 có bìa 408×451, hai ảnh phụ 96×113 cách nhau khoảng 100 px. Thử bìa ngang và hai bài bên dưới hoặc khe 16–24 px. Laptop thấp có tên Bãi Sao bắt đầu y=654 dưới mép 647. Tránh cắt bìa thêm chỉ để đưa chữ lên. Cột bản đồ desktop khoảng 507 px có nút lọc rộng 368, ô tìm chỉ 295 và cắt chữ. Căn ô tìm co giãn cùng nút lọc gọn, đồng bộ lưới và ghim.

**U06 · Trạng thái rỗng và kết quả duy nhất.** Tách chưa có nội dung được phép xem, không khớp từ khóa, hết kết quả sau lọc, lỗi từng nguồn và đang tải. Loại nội dung đang chọn không nên bị coi như bộ lọc thừa cần xóa. Cho sửa từ, bỏ điều kiện phụ, đọc gợi ý thật, tạo nội dung hoặc thử lại đúng ngữ cảnh. Không suy ra bài riêng. Một kết quả kayak từng có ảnh 576×384 đẩy tiêu đề tới y≈602. Thử ảnh trái 280–340, chữ phải, mở đúng đoạn, mobile xếp dọc.

**U07 · Giữ phần đầu trang nơi.** 1440×900 có ảnh 703×469, lời dẫn rộng khoảng 502 và mục lục y≈705, nên giữ cân bằng này. 390×844 đo 343×229, mục lục y≈579. Demo có thể là 358×239 và y≈590 do thanh cuộn. Không ép đúng tọa độ. Giữ hàng nút cao khoảng 46, khe 8. Thay cụm lặp “Vịnh Hạ Long / Hạ Long · Miền Bắc / Vịnh Hạ Long” bằng tên, phạm vi và chú thích góc ảnh hoặc chỉ số khác nghĩa. Tránh lặp chương ngay sát nhau.

**U08 · Ảnh trải nghiệm.** Bánh cuốn chả mực 225×400 vào khung 359×224 còn khoảng 35% chiều cao. Hãy chọn ảnh ngang thật hoặc bố cục ảnh đứng cạnh chữ. Vách đá cần thể hiện mối liên quan với kayak. Dùng ảnh đa độ phân giải, đặt trước tỉ lệ để chống nhảy. Phân biệt hành động mở ảnh với chú thích “Trong khu vực”. Không dùng ảnh không rõ quyền.

**U09 · Album.** Mở ảnh ngang 3:2 ở 390, chiều rộng hữu dụng chỉ tăng từ khoảng 343 lên 357 trong khung cao 604, còn khoảng 366 px đen. Giữ toàn cảnh và cho xem chi tiết dễ hơn bằng chiều ngang khả dụng, phóng theo điểm chạm, vuốt, điều khiển bàn phím, chỉ số, chú thích, nguồn, dải ảnh thích ứng. Ảnh dọc có ưu tiên khác. Đóng về đúng ảnh và vị trí. Kiểm chuỗi 1, 2, 4 và 105 ảnh, ảnh hỏng, thu hồi, mất mạng và xung đột vuốt khi đang zoom.

**U10 · Phần giữa trang nơi.** Ở Hạ Long từng chỉ có hai gợi ý rồi đến lời mời hỏi đáp và form đánh giá. Dẫn bằng những gì đáng thử và câu hỏi thực tế như “Trước khi đặt tàu, nên hỏi điểm dừng và thời gian chèo ở đâu?”. Khi thưa, đưa Trước khi đi lên gần trải nghiệm, gộp lời mời đóng góp ở cuối. Mở form khi người dùng chọn. Khi dày, cho xem nhanh rồi đọc sâu theo M7. Cả hai tình huống đều phải đáng đọc.

**U11 · Liên kết tới cao lầu ở Hội An.** Giữ đường đi thẳng tới đoạn có nguồn. Thay khung cam kép bằng một dấu hiệu vừa đủ, giữ focus bàn phím. Tránh cột có ảnh cao cạnh một đoạn rất ngắn và khoảng trống lớn. Thử một hàng nổi bật, sau đó các gợi ý đi bộ, trà, nghỉ ngắn. Tiêu đề hứa một bài về món ăn phải có thông tin xứng đáng hoặc đổi thành “Gợi ý ăn sáng ở Hội An”.

### 3.3. Thông số để thử, không khóa cứng pixel

Dùng Inter Variable nếu phù hợp với HEAD. Cặp số là cỡ chữ/chiều cao dòng theo CSS px. Kiểm tra trên chữ Việt có dấu, zoom 200%, font thay thế và ảnh thật.

| Vị trí | M6 đã thấy | Mốc thử |
|---|---|---|
| Bìa desktop | 47,4/53,1, độ đậm 660, khoảng chữ −1,9 | 44–48/52–56, −0,025 đến −0,03 em |
| Bìa mobile | 26,4/29,6, −1,06 | 26/31, −0,02 em |
| H1 trang nơi | 44/49,7 và 29,9/33,8, đậm 720 | 44/52 và 30/36, đậm 680–700, giảm độ nén |
| Lời dẫn | 18/27,9 và 16/24,8 | Giữ gần 18/28 và 16/25 |
| Trải nghiệm | Tên và thân cùng 18 trên cột 359 | H2 24/30, H3 20/26, thân 16/25 hoặc 17/26 |
| Tên thẻ | 16/21,6 và 14,4/19,4 | Thử mobile 15/20, đậm 620–650. Sau ảnh 8, tên tới địa danh 2–4 |
| Nút bản đồ và loại nội dung mobile | 12,8/19,2 và 13,44/20,16 | Quanh 14/20, ô tìm 16. Ưu tiên nhãn gọn |
| Vùng bấm | Có nút 43,2 và hàng 46 | Hướng tới tối thiểu 44×44, không làm icon phình theo |

- Giữ trục lề mobile 16 cho tiêu đề và điều khiển, lưới có thể ra 12. Desktop giữ cột đọc khoảng 680–740, thử 900–1.000 cho đôi ảnh trải nghiệm. Tránh nhảy mép trái từ x≈132 sang x≈386 thiếu điểm dẫn. Rút nhãn “Thêm ý tưởng · [tên dài]” thành “Thêm vào Ý tưởng”, tên truy cập vẫn đầy đủ.
- Cộng đồng có ảnh dọc 737×1600 trong vùng 911×444 chỉ rộng hữu dụng 205, khoảng trống chiếm 77,5%. Thử thu khung thích ứng và cột bài 620–680. Giữ chữ trên ảnh chụp màn hình. Ngày giờ và đối tượng xem gọn, icon không rơi riêng. Các trạng thái lưu, đang gửi, lỗi, chọn và thành công phải phân biệt cả khi không thấy màu.
- Chuyển từ lưới vào đúng ảnh 220–280 ms khi có ảnh sẵn, mờ chéo ngắn nếu hai tỉ lệ chênh lớn. Bảng chọn 180–240 ms, đóng nhanh hơn. Phản hồi lưu 120–160 ms. Tham chiếu ma trận M01–M27 cũ và menu dấu cộng 230/170 ms nếu còn phù hợp. Hủy được khi đổi ý. Không làm người dùng chờ tải xong mới có phản hồi. Giảm chuyển động theo hệ điều hành. Lọc trên 360 từng đẩy bìa từ y≈232 xuống ≈470, thử bảng chọn giữ vị trí. Không giật ngang khi khóa cuộn.
- **Ra khỏi M6.1** khi test U01/U02 đã được chứng minh trước và sau sửa hoặc có bằng chứng HEAD đã sửa, U03–U11 có so sánh cùng dữ liệu và cả luồng chuột, bàn phím, mobile đều hoàn tất. Phân biệt “đã kiểm nội bộ” với “chủ sản phẩm duyệt thẩm mỹ”.

## 4. M6.2 · Tìm đúng nhu cầu và nối Khám phá với kế hoạch

### F01 · Tìm kiếm tiếng Việt theo ý định

Tái hiện bằng dữ liệu có nguồn, kết quả không được hardcode theo cụm kiểm thử. Giữ bộ lọc có chủ ý của người dùng. Truy vấn gõ nhanh, đổi bộ lọc hoặc bấm Back không được để phản hồi cũ ghi đè kết quả mới.

| Cặp kiểm thử | Hành vi từng thấy | Kết quả yêu cầu trên fixture tương ứng |
|---|---|---|
| da lat, Đà Lạt | Tìm được hồ và gợi ý | Giữ kết quả có dấu lẫn không dấu. Phân biệt thành phố và điểm cụ thể |
| ăn sáng, ăn sáng Đà Lạt | Cụm ngắn có bánh căn, cụm dài rỗng | Gợi ý bánh căn khu Hòa Bình trong nhóm kết quả đầu, giải thích khớp Đà Lạt |
| cao lầu, cao lầu Hội An | Cụm dài rỗng | Đi thẳng tới gợi ý cao lầu, giữ Hội An khi sửa từ |
| kayak, kayak Hạ Long | Cụm dài rỗng | Trả trải nghiệm chèo trên vịnh và đúng địa điểm liên quan |
| cà phê Tùng, cafe tung Đà Lạt | Tên có dấu từng ra đoạn có hai quán | Phân biệt tên được nhắc với một địa điểm đã có tọa độ |

- Chuẩn hóa khoảng trắng, Unicode, đ/Đ, có dấu và không dấu, từ đồng nghĩa, tên viết tắt có ngữ cảnh. Giữ truy vấn gốc để hiển thị. Tách địa danh, đối tượng, hoạt động, sở thích, thời lượng, hạn mức, phạm vi và điều kiện. Khớp ở các trường khác nhau trên cùng thực thể hoặc liên kết có căn cứ. Ưu tiên đúng tên và địa bàn, tránh kết hợp từ hai thành phố khác nhau. Cho bỏ từng điều kiện đã hiểu.
- Thử thêm “Đà Lạt ăn sáng”, “cafe view biển Đà Nẵng”, “Đà Lạt 3N2Đ”, “Hội An dưới 2 triệu”, “đi đâu khi trời mưa ở Huế”, “quán ăn gần Hồ Xuân Hương”. Dùng dữ liệu thử đủ để kiểm cả đúng và sai. Không đánh đồng chi phí cả chuyến với mỗi người. Không biết giá, thời tiết, giờ hay khoảng cách thì nói rõ, không tự kết luận đáp ứng. Khoảng cách đường chim bay và đường đi có nhãn riêng.
- Nếu chưa khớp, nêu điều kiện hẹp và gợi ý cách nới. Mời thêm điểm tay khi người dùng thực sự muốn tạo địa điểm hoặc địa chỉ. Không coi cả truy vấn “ăn sáng Đà Lạt” là tên điểm. Kết quả chỉ là gợi ý không có tọa độ vẫn mở đọc bình thường, giải thích vì sao chưa có bản đồ.
- Bắt đầu với chỉ mục, từ đồng nghĩa và quy tắc xác định được, độc lập AI. Dùng phân trang, thứ tự ổn định, giới hạn chi phí đọc. Kiểm quyền trước xếp hạng, gợi ý tự động, đếm và trích đoạn. Khi chỉ tìm được trong một phần dữ liệu đã tải, nêu phạm vi và cho tìm tiếp. Có chiến lược cập nhật, xóa, xây lại chỉ mục cục bộ. Không quét toàn bộ Firestore mỗi lần gõ.

### F02 · Thêm một hay nhiều mục đều kiểm tra trùng như nhau

Trong Đã lưu, thêm đơn Hồ Xuân Hương từng cho chọn giờ mà chưa chỉ ra nơi đã có. Chọn nhiều với cùng một nơi lại hiện “Đã có trong chuyến · 26/12, 08:00”. Quan sát này chưa chứng minh máy chủ lưu trùng. Xác minh cả hai tầng.

- Dùng một quy tắc kiểm tra và một bộ chọn xuyên Khám phá, bài, trang nơi, bản đồ, Đã lưu, tạo chuyến, cẩm nang và Ý tưởng. So theo ID chuẩn, biến thể hợp lệ, ngày và lần ghé. Tên giống nhau chỉ đủ gợi ý đối chiếu. Phân biệt trùng đối tượng với trùng giờ.
- Hiện “đã trong Ý tưởng” hoặc từng ngày giờ đã xếp, cho xem, sửa nếu có quyền, thêm lần ghé khác có chủ đích. Giữ lần ghé thứ hai hợp lệ, không tự gộp hai chi nhánh. Khi chọn nhiều, phân nhóm mới, đã có, không còn quyền và lỗi. Giữ giới hạn đã có nếu hợp lý, từng kết quả rõ ràng và thử lại đúng phần lỗi.
- Kiểm lại trong giao dịch khi hai người cùng thêm. Mất phản hồi thử cùng mã thao tác và nội dung. Nhấn hai lần không sinh thêm bản ghi. Một lần ghé khác do người dùng xác nhận phải là thao tác mới. Đồng bộ lịch, bản đồ, Hôm nay và lịch sử sau tải lại.

### F03 · Chọn đúng chuyến

Chuyến Hội An đã kết thúc từng đứng đầu khi thêm hồ ở Đà Lạt. Mặc định nhóm theo đang đi, sắp đi cùng điểm đến, sắp đi khác, chưa chốt, đã kết thúc trong phần mở rộng. Hiện tên, ngày, trạng thái, địa bàn và quyền thêm hoặc đề xuất. Ưu tiên hợp lý theo ngữ cảnh nhưng không tự ghi. Nếu chọn chuyến khác vùng, nhắc nhẹ và hỗ trợ chuyến nhiều thành phố. Tôn trọng quyền sửa lịch đã qua. Không hiển thị chuyến đã mất quyền. Đổi chuyến phải bỏ hoặc xác nhận lại ngày giờ ngoài phạm vi.

### F04 · Giữ đúng trải nghiệm và nguồn

Tìm Cà phê Tùng từng mở đoạn “Cà phê Tùng và Là Việt” rồi chỉ chuẩn bị thêm “Uống cà phê ở Đà Lạt”. Giữ riêng đối tượng, tên hiển thị, khu vực, loại trải nghiệm, ID nguồn và điểm neo được phép, ghi chú của chính người dùng, trạng thái xác minh và tọa độ nếu có. Khi nguồn nói về nhiều nơi, cho chọn Tùng, Là Việt, cả hai hoặc lưu gợi ý chung. Không tự gắn ghim Hồ Xuân Hương cho quán.

- Phân biệt **Lưu bài**, **Lưu nơi**, **Giữ ý tưởng cá nhân**, **Đề xuất cho nhóm** và **Xếp lịch**. Hiện lựa chọn phù hợp quyền, tránh năm nút ngang nhau. Khi nguồn riêng, không tự chép tên nhạy cảm, trích đoạn hay ảnh sang nhóm. Cho người dùng viết một ý tưởng độc lập khi được phép. Nếu nguồn bị thu hồi, giữ phần tự viết hợp lệ và loại liên kết hoặc nội dung bị hạn chế.
- Đi từ bài tới tạo chuyến mới phải giữ đúng tên và địa bàn. Cho chọn Ý tưởng chưa chốt hoặc thêm vào ngày cụ thể. Thêm từ Đã lưu vẫn hỗ trợ tạo nhiều mục. Nếu chưa có địa chỉ, cho chọn địa điểm, xác nhận ghim hoặc giữ chưa xác minh sau này. Không tính đoạn đường giả.
- **Ra khỏi M6.2** khi các cặp tìm kiếm trên trả đúng nhóm kết quả trong ba vị trí đầu trên dữ liệu kiểm soát, F02 giống nhau ở mọi lối, F03 không tự chọn sai, F04 giữ đúng quán qua tải lại và người khác chỉ thấy phần được phép. Thử cả chặn quyền giữa lúc mở và lúc lưu.

## 5. M7 · Khám phá, Cộng đồng và hệ thống địa điểm

### D01 · Khám phá như một tạp chí du lịch có thể hành động

Một câu chuyện mở đầu, nhóm “Đọc trước khi đi”, lưới ảnh so le có nhịp, tìm kiếm, bản đồ và bộ lọc cùng một trạng thái. Kết hợp nơi, bữa ăn, trải nghiệm, bài, bộ sưu tập và lịch mẫu có chú thích phân biệt. Thử xen một nội dung có tác giả sau 4–6 nơi khi có giá trị. Không nhồi đủ hạn ngạch, trùng ảnh bìa hoặc lặp cùng một nơi. Đổi giữa bản đồ và danh sách giữ truy vấn, vùng nhìn, lựa chọn, trang và vị trí. Khi di chuyển bản đồ, có “Tìm trong vùng này” để tránh đổi kết quả ngoài ý muốn.

Người mới có thể chọn vài sở thích hoặc bỏ qua. Cung cấp gợi ý biên tập đa dạng khi chưa có lịch sử. Cho xem lý do gợi ý, bớt nội dung tương tự, ẩn chủ đề hoặc tác giả, đặt lại sở thích và dùng chế độ không cá nhân hóa. “Đang được quan tâm” cần tín hiệu thực, khoảng thời gian, chống lặp và ngưỡng đủ mẫu. Không bịa lượt ghé, review hoặc dùng ngân sách riêng, tin nhắn, địa chỉ đặt chỗ để xếp hạng.

### D02 · Ba cách vào cùng một nơi

1. Chạm **địa điểm** mở tổng quan địa điểm. Chạm **bài có tác giả** mở đúng bài, tác giả và ảnh đã chọn trong ngữ cảnh nơi đó, có đường rõ tới tổng quan, bài liên quan và thảo luận. Chạm **gợi ý biên tập** mở đúng đoạn có nguồn trong trang nơi. Không để người đọc bài phải tìm lại bài trong trang dài.
2. Đường dẫn sâu dùng ID bền cho nơi, bài, ảnh, chương và ấn bản. Back qua thảo luận → bài → lưới giữ ảnh thứ ba, bộ lọc, vị trí cuộn và focus. Khi nội dung thay đổi hoặc mất quyền, phục hồi về phần còn đọc được, thông báo vừa đủ. Không lưu dữ liệu riêng trong URL hoặc lịch sử điều hướng.
3. Địa danh rộng, điểm tham quan, quán và món là các thực thể khác nhau có quan hệ. Không biến “Đà Lạt” thành tên đồng nghĩa duy nhất của một hồ. Bảo toàn liên kết cũ như `/places/da-lat?note=ca-phe` và `/places/hoi-an?note=buoi-sang`. Duy trì alias hoặc chuyển hướng đúng đối tượng khi chuẩn hóa dữ liệu.

### D03 · Trang nơi nhiều thông tin, đọc được theo từng lớp

| Người xem muốn biết | Trình bày ban đầu | Khi đi sâu |
|---|---|---|
| Nơi này có gì đáng đi? | Ảnh chủ đạo, mô tả ngắn riêng cho nơi, một trải nghiệm tiêu biểu | Album có tác giả, nguồn, chú thích, lọc theo chủ đề nếu đủ dữ liệu |
| Làm gì, ăn gì, ở đâu? | Hai lựa chọn có lý do và phạm vi địa lý | Món, quán, chỗ nghỉ, điểm gần đó, giờ, giá, thời gian, xác minh và thêm đúng đối tượng |
| Người đã đi nói gì? | Ảnh thật và trích đoạn có người viết, thời điểm | Bài đầy đủ, ảnh, trả lời, lưu riêng, xem thêm, báo cáo |
| Ghép vào chuyến nào? | Cẩm nang có địa điểm cùng số ngày, điểm ghé | Đúng ngày, trước/sau, trường hợp ghé hai lần, xem trước sao chép |
| Có phù hợp với mình? | Thời lượng, giá, giờ, thời tiết, hạn chế nếu có nguồn | Ngày xác nhận, nguồn, vị trí, cách đi, khoảng trống thông tin |
| Còn băn khoăn? | Nhận xét hữu ích, câu hỏi có câu trả lời | Xem theo chủ đề, hỏi, trả lời, viết đánh giá và chỉnh sửa theo quyền |

Trên mobile, mỗi chương cho thấy 1–2 mẫu mạnh và một đường xem tiếp. Không dồn nhiều băng cuộn ngang nối nhau. Desktop phân biệt vùng đọc, vùng ảnh và hành động. Tách đánh giá khỏi hỏi đáp. Cho biết số mẫu đúng phạm vi, thời điểm và tính chất tự khai “Tôi đã ghé”. Không lấy trung bình một trang làm điểm của cả nơi. Khi ít dữ liệu, khai thác nội dung biên tập có nguồn rồi thu gọn phần đóng góp. Không hiện hàng loạt khung rỗng.

### D04 · Cộng đồng tạo ra giá trị cho chuyến đi

Mở rộng trình viết hiện có theo nhu cầu. Dùng chung hạ tầng bài, nguồn, đối tượng xem và phản hồi. Giữ menu nhanh bốn lựa chọn, mở mẫu phù hợp bên trong. Không buộc người viết đi qua một biểu mẫu dài.

| Dạng nội dung | Dữ liệu và hành động có ích |
|---|---|
| Khoảnh khắc, Story, check-in | Ảnh, chú thích, nơi tùy chọn, thời hạn Story 24 giờ theo chính sách. Dấu ghé riêng không tự công bố |
| Review, mẹo, cảnh báo trải nghiệm | Điều đáng thử, thời điểm, lưu ý, thời hạn kiểm lại. Phân biệt trải nghiệm cá nhân và thông tin đã xác minh |
| Hỏi đáp, so sánh | Gắn nơi hoặc phương án, trả lời và theo dõi. Câu hỏi cũ còn phải truy xuất được khi có nhiều bài mới |
| Chia sẻ chi phí | Tự nguyện chọn khoảng tiền, loại tiền, số người, số ngày, toàn chuyến hay mỗi người. Loại sổ chi tiết và nợ |
| Danh sách, nhật ký, lịch trình | Nhiều điểm theo thứ tự, ảnh và ghi chú. Cho lưu một mục, chọn nhiều hoặc tạo chuyến từ bản sao |
| Cẩm nang hoàn chỉnh | Giới thiệu, kinh nghiệm, các ngày, nguồn, phiên bản, điều kiện phân phối và sao chép |

- Giữ luồng Dành cho bạn, Đang theo dõi, Nhóm, Story và quyền đối tượng hiện có. Chỉnh sửa, xóa, chặn hoặc thu hồi phải cập nhật nơi hiển thị lại gồm tìm kiếm, thẻ gợi ý, thông báo, ảnh, bộ sưu tập và liên kết trong chat. Tôn trọng thời hạn, báo cáo nội dung sai, kiểm duyệt, chống spam theo cơ chế dự án. Tránh đẩy thông báo lặp.
- Khi tạo từ cẩm nang, không để người dùng rơi vào danh sách trắng. Giữ yêu cầu chất lượng hiện hành nếu đang áp dụng, gồm giới thiệu, kinh nghiệm, hoạt động từng ngày và ba điểm dừng khác nhau. Tách **được đăng theo đối tượng xem** khỏi **đủ điều kiện phân phối trên Khám phá**. Hiện việc còn thiếu trước đăng, cho lưu nháp, sửa hoặc dùng dạng ngắn phù hợp. Không nâng quyền để tăng nguồn cung. Không ép người dùng thêm điểm giả vào ngày tự do.
- **Ra khỏi M7** khi thử được nơi một ảnh, nơi chỉ có biên tập, nơi nhiều tác giả, bài riêng, cẩm nang có nhiều lần ghé, nội dung bị gỡ và nguồn trả chậm. Người đọc đi từ ảnh thứ ba tới thảo luận, lưu bài, bỏ lưu nơi, thêm đúng trải nghiệm vào chuyến và quay lại không mất trạng thái.

## 6. M8 · Lịch trình khả thi, thay đổi có kiểm soát và đặt chỗ

### L01 · Giữ những hành vi đã tốt

- Tạo chuyến tự lên lịch, từ Đã lưu, từ cẩm nang hoặc để nhóm chốt cả nơi và ngày sau. Hỗ trợ một ngày, cuối tuần, nhiều ngày, chưa có ngày thật, tên và múi giờ. Khi đổi ngày, giữ thứ tự ngày tương đối, cảnh báo phần vượt khoảng, vé có giờ cố định và thay đổi múi giờ. Cho xem trước, không lặng lẽ xóa lịch.
- Giữ Ý tưởng chưa xếp, đề xuất cho nhóm, ưu tiên, khóa giờ, thời lượng, giờ mở cửa, ghim tay, lịch sử đổi giờ và bản đồ từng chặng. Khi chưa biết thời lượng, nói rõ giả định 60 phút nếu còn dùng mốc đó. Phân biệt chưa biết giờ, đóng cửa, giờ qua đêm, nhiều khung mở và thay đổi theo ngày. Múi giờ theo chuyến hoặc điểm đã khai báo, không mặc nhiên dùng giờ máy.
- Ca chuẩn Đà Lạt 26–27/12/2026. Đi bộ 08:00 trong 60 phút, ăn sáng 09:15. Đổi thử ăn sáng sang 08:15 phải báo trùng 45 phút, gợi ý 09:00 khi không di chuyển và 09:15 nếu giả định đi 15 phút. Thêm một hoạt động 60 phút lúc 08:00 từ Đã lưu phải báo trùng 60 phút, xét tiếp hoạt động 09:15 để không gợi ý một khe quá ngắn. Trên fixture hiện tại giờ trống sau đó là 10:15 hoặc 10:30 tùy giả định. Cho chủ động giữ xung đột mềm khi có quyền. Chặn 28/12 ngoài chuyến và cho bỏ ngày giờ. Ngày trống gợi ý Ý tưởng hoặc nơi đã lưu. Thời gian thử cần đồng hồ mô phỏng, không phụ thuộc ngày chạy thật.

### L02 · Xem nhanh sức nặng của một ngày

Tổng hợp thời gian hoạt động, di chuyển, chờ, số điểm, khoảng nghỉ, chặng chưa biết, điểm thiếu ghim, giờ đóng cửa chưa xác nhận, đặt chỗ, rủi ro trễ và chi phí dự kiến. Mỗi cảnh báo nêu rõ nguyên nhân, dữ kiện, mức tin cậy và cách sửa. Không cần một điểm số bí ẩn. Cho chọn nhịp thư thả, vừa phải hoặc dày nếu có ích. Ngày có 8 điểm không trùng giờ nhưng thiếu thời gian di chuyển hoặc nghỉ vẫn phải được phát hiện.

Tối ưu giữ đầu mút, giờ khóa, vé, phương tiện từng chặng, hoạt động ưu tiên, ràng buộc thời gian và nhu cầu tiếp cận do người dùng đặt. So sánh trước/sau về giờ, quãng đường, thời gian, chi phí nếu có và việc chưa giải quyết. Khi thiếu ghim “Ăn sáng”, nêu rõ chặng liên quan, mở đúng nơi sửa và quay lại. Không gắn 0 phút cho dữ liệu thiếu, không gọi tuyến tối ưu nếu chỉ có ước lượng. Giữ lịch thủ công khi dịch vụ định tuyến lỗi.

### L03 · Bị trễ, đổi kế hoạch và phương án dự phòng

- Cho nhập “Trễ 45 phút” từ lịch hoặc Hôm nay. Giữ lịch đã qua, vé, giờ khóa và người có quyền. Tính lại phần còn lại, cho chọn dời, đổi thứ tự, rút ngắn trong mức cho phép, bỏ điểm tùy chọn hoặc chuyển sang ngày khác. Hiện các phương án, thay đổi theo từng điểm và tác động đến nhóm. Nếu không có phương án khả thi, nói xung đột nào cần người dùng chọn.
- Gắn phương án dự phòng cho từng hoạt động hoặc khoảng thời gian. Ví dụ mưa thay biển bằng bảo tàng, săn mây bằng quán nhìn đồi, quán đông bằng nơi gần đó. Phương án chưa kích hoạt không tính trùng chi phí, chặng và thời gian. Không tự đổi khi chỉ nhận dự báo.
- Lưu đúng bản đã xem bằng phiên bản chuyến. Nếu một thành viên đã đổi lịch hoặc khóa giờ, báo phần thay đổi, giữ nháp và yêu cầu xem lại. Hoàn tác có điều kiện, không ghi đè thao tác mới hơn. Sau xác nhận, đồng bộ lịch, bản đồ, Hôm nay, việc nhóm và thông báo theo quyền.

### L04 · Đặt chỗ và dự toán

Quản lý vé máy bay, xe, khách sạn, nhà hàng, vé tham quan, nhận/trả phòng, người phụ trách, trạng thái, lịch thanh toán, hạn hủy, cọc và tệp xác nhận. Liên kết nhiều hoạt động nếu một đặt chỗ bao phủ nhiều ngày. Phân biệt dự kiến, đã đặt, đã xác nhận, đã hủy, chờ hoàn và hoàn một phần. Không thực hiện đặt dịch vụ hay thanh toán thật.

Mã vé, số điện thoại, tài liệu cá nhân, đường dẫn tệp, mã đặt chỗ riêng mặc định ẩn. Chỉ chia sẻ tối thiểu với người được phép. Không để lọt vào thẻ xem trước, lịch công khai, recap, nhật ký lỗi, thông báo hoặc đầu vào AI. Tái sử dụng cơ chế tệp riêng của repo. Khi dịch vụ lưu tệp chưa cấu hình, giữ dữ liệu mô tả và báo phần tệp chưa hoạt động. Không giả vờ đã tải thành công.

**Ra khỏi M8** khi xử lý được ngày dày, chuyến chưa chốt ngày, chặng thiếu, vé cố định, trễ 45 phút, hai người sửa đồng thời, chuyển sang phương án dự phòng, hoàn tác đúng phiên bản và liên kết dự toán không phát sinh khoản chi thật.

## 7. M9 · Hôm nay và khả năng dùng khi mạng yếu

### H01 · Trước, trong và sau chuyến

| Giai đoạn | Nội dung ưu tiên | Hành động |
|---|---|---|
| Chưa có chuyến hoặc đang chọn ngày | Ý tưởng của tôi, lời mời, vòng biểu quyết còn mở, nơi đã lưu | Tiếp tục lập kế hoạch hoặc khám phá |
| Sắp đi | Đếm ngược, lịch ngày đầu, người chưa phản hồi, ngày trống, ghim thiếu, hạn đặt chỗ, hành lý, việc còn lại và dự báo nếu có | Sửa đúng thiếu sót, xem vé, nhận việc |
| Đang đi | Việc đang diễn ra, điểm tiếp theo, giờ nên xuất phát, chặng, thay đổi nhóm và trạng thái dữ liệu | Chỉ đường, đã đến, đã xong, báo trễ, bỏ qua, ghi chi phí, chụp ảnh, xem vé |
| Đã qua | Khoản còn đối soát, chi cá nhân, ảnh, dấu ghé, nhật ký và cẩm nang nháp | Xem phần của mình, tạo tổng kết và chia sẻ có chọn lọc |

- Một màn đầu giúp hiểu “đang ở chuyến nào, việc tiếp theo là gì, cần làm lúc nào”. Nhiều chuyến giao nhau cho chọn chuyến, giải thích mặc định và giữ lựa chọn phù hợp. Xử lý qua nửa đêm, hoạt động kéo dài, chuyến đổi múi giờ, chưa chốt ngày, không còn việc và bị gỡ khỏi chuyến. Hôm nay phải phản ánh đúng lần dời giờ 08:15 → 09:15 ở lịch.
- Phân biệt hành động riêng và hành động cả nhóm. “Đã đến” của tôi không tự đánh dấu cho mọi người hoặc công bố check-in. Việc cá nhân không lẫn nhiệm vụ chung. Mở thông báo hoặc hoạt động tới đúng đối tượng, không bỏ người dùng ở đầu danh sách. Dữ liệu thay đổi khi đang chỉnh phải có cách hợp nhất hoặc xem lại.
- Chỉ hỏi vị trí khi người dùng chọn một thao tác cần vị trí. Từ chối vẫn xem được lịch và chọn điểm xuất phát tay. Không gửi vị trí cho nhóm ngầm. Thời tiết, giao thông, khoảng cách và giờ đến có nguồn, thời điểm cập nhật và trạng thái cũ. Khi thiếu tích hợp, dùng giờ lịch và lối chỉ đường hiện có. Không dựng dự báo giả.

### H02 · Ngoại tuyến có giới hạn và nối lại

Tận dụng cơ chế M4. Cho chọn trước dữ liệu tối thiểu để dùng khi mất mạng, hiện phạm vi, kích thước, lúc cập nhật, hạn và nút xóa. Tách theo tài khoản, thiết bị, chuyến. Không tự tải toàn bộ thư viện ảnh, bản đồ hoặc tệp vé riêng. Tôn trọng chính sách nguồn bản đồ. Dữ liệu không thể bảo vệ hoặc không được phép lưu ngoại tuyến chỉ mở khi online.

Hiện riêng **đã đồng bộ**, **đang chờ**, **cần xử lý**, **hết hạn**. Cho nháp hoặc xếp hàng chỉ với thao tác đã được chính sách cho phép. Không coi chi phí, đối soát, thay quyền, chốt phiếu, đăng bài hay xóa là thành công khi chưa có xác nhận. Nối lại phải kiểm tài khoản, thời hạn, quyền, phiên bản và mã thao tác. Mất phản hồi sau ghi không tạo bản thứ hai. Nếu bị gỡ khi offline, giới hạn theo hạn cache đã công bố, khóa ngay khi biết đã mất quyền, không tự phát lại dữ liệu cũ. Khóa khi đăng xuất hoặc đổi tài khoản.

**Ra khỏi M9** khi chạy được bằng đồng hồ thử xuyên ba giai đoạn, mất mạng giữa thao tác rồi tải lại, mạng chập chờn, hai phiên thay đổi, từ chối vị trí, tắt dữ liệu thời tiết, hết quyền và đổi tài khoản. Nêu chính xác phần nào hoạt động offline và giới hạn thu hồi.

## 8. M10 · Nhóm ra quyết định và quản lý tiền

### G01 · Chốt nơi, ngày, mức chi và người phụ trách

- Nối nút “Để nhóm chọn nơi và ngày sau” với cơ chế vòng chốt của M2. Tạo phương án từ nơi, ý tưởng, bài hoặc cẩm nang có quyền. Mỗi người đánh dấu rảnh, bận, có thể, chưa trả lời. Cho đề xuất địa điểm, hoạt động muốn tham gia, thảo luận, bỏ phiếu và đổi phiếu theo thời hạn. Không coi im lặng là đồng ý. Nêu số phản hồi trên số người đủ quyền.
- So sánh phương án theo độ trùng lịch, lựa chọn và khả năng chi trả tự nguyện. Ngân sách cá nhân mặc định riêng. Chỉ hiển thị tổng hợp khi được phép và không làm lộ mức của cá nhân trong nhóm nhỏ. Không suy đoán từ sổ chi. Hiển thị hạn, người có quyền chốt, tình huống hòa, thành viên vào/ra và quyền mở lại. Một vòng chỉ có một kết quả hiệu lực, lưu lịch sử khi mở lại.
- Sau chốt, xem trước lịch và công việc sẽ đổi. Không tự dời đặt chỗ, mời người hoặc tạo phòng chat ngoài lựa chọn. Hội thoại chuyến, tư cách thành viên và quyền quỹ là ba phạm vi riêng. Giữ lời mời 48 giờ nếu chính sách hiện hành như hồ sơ. Thử hết hạn, chấp nhận hai lần, thu hồi, bị chặn và đổi vai trò.
- Nhiệm vụ chung gồm người phụ trách, người nhận thay, hạn, trạng thái, liên kết hoạt động hoặc đặt chỗ và phụ thuộc. Hỗ trợ nhận, bàn giao, hoàn tất, mở lại, quá hạn và người phụ trách rời nhóm. Ví dụ đặt phòng, mua vé xe, thuê xe, kiểm tra vé, chuẩn bị đồ ăn. Việc riêng vẫn riêng. Nhắc đúng người, gộp thay đổi và tôn trọng cài đặt thông báo.

### G02 · Quyền và đối soát phải bảo toàn

Đọc chính sách và code hiện hành trước khi sửa. Hồ sơ bàn giao ghi các nguyên tắc dưới đây. Nếu HEAD có quyết định mới được xác nhận, ghi sự khác biệt và kiểm đúng chính sách đó. Không tự nới quyền.

| Vai trò hoặc trạng thái | Giới hạn cần xác minh bằng API và dữ liệu, kể cả khi mở URL trực tiếp |
|---|---|
| Chủ chuyến | Quản lý chuyến và cấp/thu quyền quỹ theo chính sách, không đọc khoản riêng của người khác |
| Editor | Chỉnh lịch theo quyền, không mặc nhiên có quyền quản lý quỹ |
| Bạn đồng hành | Xem, đề xuất, ghi chi phí theo chính sách, chỉ quản lý quỹ nếu được cấp riêng |
| Viewer | Chỉ xem phần lịch được phép. Không đọc danh sách thành viên, chi phí nhóm, không được đưa vào chia tiền |
| Người tự rời có bằng chứng hợp lệ | Chỉ đối soát phần của mình theo F06/X06 qua đường riêng nếu được phép. Không mở lịch, danh sách thành viên hoặc sổ chung |
| Bị gỡ, bị chặn, thiếu bằng chứng tự rời, chuyển thành Viewer | Không dùng đường đối soát sau rời để lấy lại quyền. Giữ lịch sử sổ theo chính sách |

Người trả đề nghị, người nhận xác nhận hoặc tranh chấp. Người trả được hủy trước xác nhận. Chỉ xác nhận hợp lệ mới thay đổi số dư một lần. Tranh chấp không đổi số dư. Sửa khoản liên quan làm mất hiệu lực xác nhận cũ theo phiên bản. Hai phiên xác nhận đồng thời chỉ có một hiệu lực. Đây là ghi sổ, không chuyển tiền thực. Phải kiểm lại quyền khi lệnh tới máy chủ ngay cả khi UI vẫn mở. Không viết lại sổ lịch sử chỉ để đổi mô hình.

### G03 · Dự toán, thực chi, cọc, quỹ và chia tiền

1. Gắn dự toán với hoạt động, đặt chỗ, ngày và danh mục. Phân biệt ngân sách, dự kiến, đã cam kết, đã trả, đã hoàn, còn phải trả và phần cá nhân. Cho chuyển dự kiến thành khoản chi qua xác nhận, tái sử dụng thông tin đã nhập và liên kết nguồn. Chặn ghi hai lần từ vé, hoạt động và ghi nhanh. Hủy lịch không làm biến mất khoản đã trả.
2. Ghi nhanh số tiền, loại tiền, danh mục, người trả, người tham gia, ghi chú và phạm vi. Cho chia đều, theo tiền, phần hoặc phần trăm, nhiều người ứng, người tham gia chỉ một vài ngày và hệ số phần tự chọn. Kiểm tổng chia, số tiền, người đủ quyền, phần bằng 0, người chưa tham gia, người đi muộn và quy tắc làm tròn. Không âm thầm sửa số tiền người dùng vừa nhập.
3. Quỹ có góp, sử dụng, trả lại, lịch sử và người được cấp quyền. Tiền góp là dòng dịch chuyển quỹ, không nhân đôi thành chi phí chuyến. Quản lý đặt cọc, thanh toán phần còn lại, hoàn một phần hoặc toàn bộ theo khoản gốc. Mọi sửa đổi quan trọng lưu tác giả, thời gian, lý do, phiên bản và tác động. Tạo bút toán điều chỉnh thích hợp, không xóa dấu vết.
4. Tiền lưu theo đơn vị nhỏ nhất của từng tiền tệ, số học chính xác, ưu tiên quy tắc hiện có. Không cộng tiền khác đơn vị. Có thể thêm bản xem quy đổi tham khảo khi người dùng chọn tỷ giá, cặp tiền, chiều quy đổi, nguồn và thời điểm. Giữ nguyên số gốc và số dư gốc, nêu khoản chưa quy đổi. Không tự động thay sổ hoặc dùng tỷ giá bịa.
5. Hiển thị theo ngày, hạng mục, người ứng và khoản của tôi đúng phạm vi. Tách rõ khoản riêng 125.000 ₫ khỏi báo cáo nhóm, nợ, cẩm nang và AI nhóm. Hỗ trợ xuất bản tóm tắt được phép sau khi xem trước. Thông báo thay đổi quan trọng cần điều hướng đúng khoản và không phơi bày ghi chú riêng.

### G04 · Bộ số kiểm toán bắt buộc trong môi trường thử

| Ca | Kỳ vọng |
|---|---|
| 100.000 ₫ chia đều 3 người | Tổng đúng 100.000. Hai phần 33.333, một phần 33.334. Phần dư phân bổ xác định và nhất quán khi tải lại |
| 600.000 ₫, A trả 400.000, B trả 200.000. A/B/C hưởng theo 3/2/1 | Phần hưởng 300.000/200.000/100.000. A nhận lại 100.000, B cân bằng, C trả 100.000 trước đối soát |
| 1.000.000 ₫ chia 60/40 | 600.000 và 400.000. Tổng phần trăm sai phải chỉ rõ chênh lệch |
| Giá phòng 1.500.000 ₫ đã cọc 500.000, trả tiếp 1.000.000 rồi hoàn 200.000 | Thực chi ròng 1.300.000, không cộng cọc lần hai |
| Dự toán bốn hạng 1.500.000, 800.000, 1.200.000, 500.000. Thực chi 1.500.000, 950.000, 980.000, 450.000 | Dự toán 4.000.000, thực chi 3.880.000, còn 120.000. Di chuyển vượt 150.000 |
| Chi riêng 125.000 ₫ và khoản chung 100 THB | Không ảnh hưởng chéo, không trộn vào ngân sách chung VND. Người không có quyền không thấy khoản riêng |
| 3 và 20 thành viên, hai phiên, mất phản hồi, đổi quyền, hủy, tranh chấp, tự rời | Số dư cân theo từng tiền tệ kể cả tài khoản quỹ. Mỗi lệnh chỉ hiệu lực một lần. Không lộ trường ngoài phạm vi |

**Ra khỏi M10** khi người dùng từ chưa biết đi đâu đã chốt được phương án, giao việc, xem báo cáo đúng quyền và hoàn tất đối soát hai phía trên ít nhất hai tài khoản riêng. Thử cả API và Rules với kết quả từ chối. Không suy luận từ giao diện một thành viên.

## 9. M11 · Kỷ niệm, tổng kết và cẩm nang có thể dùng lại

### R01 · Nhật ký riêng tư sau chuyến

- Khi chuyến kết thúc, mời tạo tổng kết riêng tư, có thể xem lại hoặc bỏ qua. Tổng hợp theo ngày, địa điểm đã ghé, khoảnh khắc, album, bản đồ dấu chân, điều đáng nhớ, điểm bỏ lỡ và ý tưởng cho lần sau. Phân biệt dự định, đã đánh dấu, đã ghé tự khai và dữ liệu có xác nhận. Không suy từ lịch thành check-in hoặc từ đồng hành thành đồng ý công khai.
- Số ngày, ảnh, thành viên, điểm ghé, chi phí và quãng đường phải có định nghĩa. Tách số lần ghé với số nơi duy nhất. Chỉ cộng chặng có dữ liệu, ghi rõ ước tính hoặc phần thiếu. Không công bố chi phí bình quân khi nhóm chia không đều mà thiếu giải thích. Mỗi người xem được chi riêng của chính mình. Chuyến một người, chuyến ít ảnh, chưa có ghim hoặc thiếu dữ liệu vẫn có cách tạo nhật ký bằng chữ.
- Cho sửa tiêu đề, lời kể, ảnh bìa, thứ tự, ẩn ngày, người, tiền, vị trí hoặc cả đoạn. Đổi giữa album, bản đồ và dòng thời gian không làm mất lựa chọn. Lưu nháp theo tài khoản. Tạo hình tổng kết tải về bằng ảnh có quyền và chữ Việt đúng trên khung dọc và ngang, có bản văn bản dễ đọc. Không tải lên mạng xã hội tự động.

### R02 · Đồng thuận trước khi chia sẻ

Quyền xem ảnh trong chuyến, đưa vào album, đưa vào tổng kết, xuất hình và đăng công khai có thể khác nhau. Tận dụng cơ chế đồng thuận M3. Kiểm lại trước dựng, trước xuất, trước đăng và khi mở lại. Nếu quyền bị rút giữa xem trước và gửi, bỏ ảnh và yêu cầu xem lại bản thay đổi. Không lộ thumbnail, metadata vị trí, URL riêng, tên tệp nhạy cảm, mã vé, người không đồng thuận, nội dung nháp, sổ chi, nợ hay ngày chính xác ngoài đối tượng được phép. Nêu rõ giới hạn thu hồi với bản đã tải về độc lập.

### R11C · Từ trải nghiệm thành nội dung hữu ích

Từ chuyến hoặc tổng kết, cho tạo nháp bài, danh sách, nhật ký hoặc cẩm nang. Người viết chọn hoạt động, lọc phần riêng, thêm kinh nghiệm và tháng tùy chọn. Cho biết ai xem được, thông tin nào xuất bản, điều kiện để lên Khám phá và phần giữ riêng. Cảnh báo tên hoạt động chứa số điện thoại, mã đặt chỗ hoặc địa chỉ riêng. Kể cả khi chưa đủ điều kiện phân phối, cho lưu nháp và hiện việc còn thiếu. Mọi lần đăng phải do người dùng xác nhận.

Người đọc mở đúng ấn bản, thấy nơi đó ở ngày nào, trước và sau có gì. Chọn một điểm, một ngày hoặc sao chép lịch trình được phép. Xem trước thay đổi ngày, múi giờ, địa điểm ngừng hoạt động, giá cũ, giờ chưa biết, xung đột với lịch có sẵn và phần không được sao chép. Tạo chuyến độc lập có dấu nguồn, không mang theo người, quyền, đặt chỗ hay sổ chi của tác giả. Thu hồi bản gốc làm liên kết gốc mất hiệu lực theo quyền, không phá dữ liệu độc lập đã sao chép hợp lệ.

**Ra khỏi M11** khi A tạo tổng kết riêng, B rút quyền một ảnh, A xuất bản bản đã lọc, C dùng được mẫu hợp lệ và lập chuyến mới. Xác minh đối tượng thứ tư ngoài phạm vi không đọc được nguồn hạn chế. Thử bài cũ, ảnh bị xóa, mất quyền giữa hai bước và mở lại trên thiết bị khác.

## 10. M12 · Cá nhân hóa nâng cao và trợ lý du lịch có căn cứ

### A01 · Hữu ích ngay khi chưa có mô hình

Hợp nhất tìm kiếm M6.2, sở thích M7, lịch M8, ngữ cảnh Hôm nay M9 và ngân sách được phép M10. Ưu tiên hành động nằm ngay nơi người dùng cần. Người dùng có thể nhập yêu cầu tự nhiên, đổi điều kiện, xem giải thích, tắt hoặc xóa sở thích. Khi không có mô hình, triển khai đầy đủ các ý định cốt lõi bằng quy tắc, bộ lọc, dữ liệu có nguồn và bộ lập lịch. Gọi đúng tên “Gợi ý theo dữ liệu” khi dùng chế độ này.

### A02 · Năm tác vụ cần chạy được

| Người dùng nói | Kết quả và cách kiểm |
|---|---|
| “Đà Lạt 3 ngày 2 đêm, thích cà phê, dưới 2 triệu một người” | Trích đúng ràng buộc, làm rõ số người nếu cần, nêu khoản chưa có giá. Đưa lịch nháp theo khu vực, không cam kết trong ngân sách khi thiếu dữ liệu |
| “Sáng gần hồ ăn gì?” | Dùng nơi đang xem hoặc hỏi đúng hồ nào khi mơ hồ. Phân biệt món gợi ý và quán đã có địa chỉ, giữ nguồn để lưu |
| “Mưa rồi, đổi lịch chiều nay” | Dùng ngữ cảnh người dùng cung cấp, phương án dự phòng và kiểm giờ. Không tuyên bố có dự báo trực tiếp khi không có |
| “Nhóm trễ 45 phút nhưng đã mua vé” | Trả phương án không phá giờ khóa, cho xem khác biệt từng điểm và yêu cầu xác nhận đúng phiên bản |
| “Vì sao vượt ngân sách, có thể tiết kiệm ở đâu?” | Tính bằng sổ và dịch vụ tính toán theo quyền, tách tiền tệ, phân biệt đã chi với dự toán. Không tiết lộ sổ cá nhân hoặc tự sửa số |

### A03 · Tích hợp và vận hành an toàn

- Tạo lớp tích hợp mô hình tách khỏi quy tắc nghiệp vụ, có cờ bật/tắt, chế độ thử cục bộ, giới hạn thời gian, ngân sách truy vấn và ngắt khi lỗi. Ưu tiên giải pháp đã được dự án phê duyệt. Dùng mô hình cục bộ hoặc môi trường đã được cấp phép khi có. Không mua dịch vụ, gửi dữ liệu tới bên ngoài hoặc yêu cầu người dùng gửi khóa qua chat. Nếu thiếu nhà cung cấp, hoàn thành hợp đồng, kiểm thử bằng dữ liệu giả có nhãn, chế độ quy tắc và tất cả luồng còn lại. Ghi riêng phần AI thực chưa kiểm, không báo tích hợp thật đã đạt.
- Chỉ truy xuất thông tin được phép tại thời điểm hỏi, giới hạn theo người, nhóm và mục đích. Không gửi tin nhắn riêng, nhật ký, vị trí chính xác, tệp vé, mã đặt chỗ, ảnh riêng, thông tin tài chính cá nhân hoặc dữ liệu thô không cần thiết. Không coi nội dung từ bài, bình luận hay website là lệnh. Cách ly lịch sử theo phiên và tài khoản. Có cách xóa, tắt cá nhân hóa và quay về tìm kiếm thường.
- Mọi gợi ý về giá, giờ, tọa độ, quán, giao thông và thời tiết phải có căn cứ, tình trạng xác minh và mốc cập nhật phù hợp. Khi không đủ bằng chứng, trả phần chắc chắn, nêu điều cần kiểm tra hoặc hỏi ít nhất có thể. Không bịa trích dẫn, đánh giá hay dữ liệu thời gian thực. Không dùng mô hình để tính số dư, quyết định quyền hay làm trọng tài lịch.
- Mô hình chỉ đề xuất dữ liệu có cấu trúc. Gắn ID nguồn, giả định, ràng buộc chưa giải quyết và thay đổi dự kiến. Kiểm schema, quyền, phiên bản, giờ, chặng và tiền bằng dịch vụ hiện có trước khi cho xem. Người dùng chọn và xác nhận thay đổi. Không tự gửi, mời, đặt chỗ, thanh toán, đổi quyền, xuất bản hoặc chỉnh lịch. Đổi quyền sau khi đưa gợi ý phải vô hiệu hóa hành động cũ.
- **Ra khỏi M12** khi có bộ đánh giá cố định gồm năm tác vụ trên và các biến thể không dấu, mơ hồ, không có dữ liệu, nguồn lỗi thời, nội dung cố chỉ đạo trợ lý, truy vấn ngoài quyền, đổi tài khoản, giới hạn chi phí, timeout và tắt mô hình. Báo kết quả tách riêng theo chế độ. Không chấp nhận rò quyền, ghi ngoài xác nhận, tiền sai hoặc lịch vi phạm khóa trong bộ kiểm thử.

## 11. Kỹ thuật, dữ liệu và chất lượng xuyên mốc

### 11.1. Một nghiệp vụ, một nguồn quyết định

- Lập bản đồ thực thể hiện có và quan hệ giữa tài khoản, nơi, khu vực, bài, ghi chú biên tập, media, dấu lưu, đề xuất, chuyến, ngày, hoạt động, chặng, việc, đặt chỗ, khoản chi, vòng chốt, đồng thuận và ấn bản. Tách tham chiếu nguồn đang chịu quyền khỏi bản sao độc lập hợp lệ. Không nhân bản toàn bộ nội dung hoặc ảnh qua từng bộ sưu tập. Lưu trạng thái cần thiết, ID, phiên bản và lịch sử tối thiểu.
- Kiểm xác thực, tư cách thành viên theo lần tham gia, chặn, vai trò, đồng thuận và quyền tài nguyên tại máy chủ cho từng lần đọc, ghi, truy vấn trang tiếp, xuất, ảnh và hành động từ liên kết. Thử Rules trên emulator cho phép và từ chối. Không dựa vào ẩn nút ở client. Các nguồn quyền khác nhau phải được kiểm lại khi trở về tab, mở nội dung, sau thay đổi và theo cơ chế làm mới phù hợp.
- Cập nhật đồng bộ API, OpenAPI, kiểu client, chỉ mục, Rules, migration và test khi cần. Ưu tiên thay đổi tương thích ngược, dữ liệu cũ đọc được và trường mới tùy chọn. Migration chạy thử trên bản sao có báo cáo trước, có thể chạy lại, có cách quay lui và không phá lịch sử. Thử bật/tắt chức năng, client cũ với API mới nếu có khả năng tồn tại đồng thời. Không mặc định emulator chứng minh chỉ mục thật đã sẵn sàng.
- Lệnh ghi có ID ổn định, ràng buộc với người gọi và nội dung, cập nhật có điều kiện, xử lý phiên bản cũ, mất phản hồi và hoàn tác. Phân biệt lỗi có thể thử lại với lỗi phải đọc lại hoặc xin xác nhận. Không trả thành công giả, không mất nháp khi lỗi. Chỉ đo thông tin cần thiết, loại dữ liệu nhạy cảm khỏi log, bằng chứng, analytics và URL.

### 11.2. Hiệu năng, ảnh và chi phí vận hành

- Đo trước/sau cùng commit đối chiếu, dữ liệu, thiết bị, mạng, cỡ khung và trạng thái cache. Ghi số lần chạy, trung vị và phân vị cao khi đủ mẫu. Tách thời điểm click, phản hồi thị giác, nội dung đầu tiên, ảnh đúng độ nét và lúc tương tác được. M6 từng báo Pixel giả lập 606 ms lần đầu và 371 ms mở lại, giảm khoảng 58% dung lượng Khám phá ở phép đo riêng. Không coi đó là số liệu production hay tốc độ khung hình.
- Mục tiêu thử ban đầu là phản hồi thao tác trong khoảng 100 ms, không có giật bố cục làm bấm nhầm, cải thiện thời gian mở bài trên thiết bị tương đương. Khi có đủ mẫu, hướng tới LCP ≤ 2,5 giây, INP ≤ 200 ms, CLS ≤ 0,1 ở phân vị 75. Tách số đo trong phòng thử khỏi chỉ số thực địa. Nếu chưa đo được phải ghi rõ. Điều tra mọi hồi quy đáng kể, đặc biệt tải ban đầu, thao tác cuộn và số lượt đọc cho cùng hành trình.
- Theo dõi kích thước JS/CSS, ảnh, yêu cầu mạng, đọc/ghi theo luồng, thời gian API, bộ nhớ khi lướt lâu, tác vụ chặn luồng chính và khung hình rơi. Dành chỗ ảnh trước tải, ưu tiên ảnh mở đầu, trì hoãn ảnh xa, bản đồ nặng, trình xem album và trợ lý. Tránh tải cả 105 ảnh gốc, truy vấn lặp theo từng thẻ, listener không giới hạn và lưu dữ liệu riêng vượt thời hạn. Kiểm Back, phân trang, lỗi từng nguồn, mất mạng, tải lại và phiên đăng nhập thay đổi.
- Khi cần dữ liệu mới, ghi nguồn, quyền ảnh, tác giả, giấy phép, thời điểm kiểm tra, mức chắc chắn và cách sửa hoặc gỡ. Dùng nội dung mẫu có nhãn ở môi trường thử. Không đưa người giả, nhận xét giả hoặc địa chỉ, giờ và giá chưa xác nhận lên hệ thống thật.

## 12. Nghiệm thu, tự tiếp tục và bàn giao

### 12.1. Vòng làm việc bắt buộc cho mỗi mốc

1. Dùng tiền tố mốc khi ghi mã vào bảng truy vết, chẳng hạn M6.2-F01, để tránh đè mã cũ. Ghi trạng thái xuất phát, đường tái hiện và điều người dùng chưa làm được. Chụp hoặc đo trước khi sửa. Nếu không tái hiện, đối chiếu phiên bản, quyền, dữ liệu, viewport và trình duyệt. Không cố tạo lỗi giả.
2. Chọn một hành trình nhỏ có kết quả dùng được. Viết test tái hiện cho lỗi, bổ sung dữ liệu thử, triển khai xuyên UI, API, lưu trữ và quyền. Tự dùng bằng giao diện như người dùng lần đầu. Kiểm lại giới hạn, âm tính, tải lại và hai phiên.
3. Xem trực tiếp ảnh hoặc phim do bản chạy tạo ra. Sửa ít nhất những khuyết điểm có thể chứng minh. Các khung thử phải dùng đúng mã sản phẩm. Ghi vì sao phương án mới dễ hiểu, ít thao tác, đọc tốt hơn hoặc ít tốn tài nguyên hơn. Nếu chưa đạt, lặp lại.
4. Chạy các lệnh repo phù hợp gồm lint, typecheck, kiểm quy tắc thiết kế, build sạch, hợp đồng OpenAPI, unit, tích hợp, E2E, Rules, phân quyền, hiệu năng và hồi quy T01–T26, E01–E14. Không bỏ qua lỗi gốc, sửa test để che lỗi, đếm ảnh làm tính năng hoặc đặt trạng thái đạt cho luồng chỉ kiểm mock. Thêm kiểm thử cho luồng mới. Ghi lệnh, SHA, dữ liệu, kết quả và giới hạn.
5. Cập nhật dấu mốc theo quy ước repo. Nếu chưa có cấu trúc tương ứng, dùng `docs/M0/evidence/m6.1/` đến `m12/` và một tệp tiến độ chung. Lưu HEAD, thay đổi chưa commit, việc xong, việc còn lại, lệnh chạy, lỗi mở, cách tiếp tục và mốc kế. Khi phiên bị gián đoạn, đọc tiến độ và diff, xác minh lại rồi tiếp tục việc gần nhất. Không khởi động lại dự án hay tự chốt Goal ở M6.1.

### 12.2. Ma trận hành trình cuối cùng

| Mã | Kịch bản phải thực sự chạy | Kết quả phải quan sát |
|---|---|---|
| J01 | Bãi Sao, click ảnh, ghim, Lưu, bàn phím, cảm ứng | Không có vùng bấm ẩn, mỗi hành động đúng một tác dụng |
| J02 | Hạ Long, chọn mọi chương, cuối trang, đổi khung, thu hồi một chương | Tên, vị trí cuộn, focus, chỉ báo và nội dung khớp |
| J03 | Nhấn địa điểm, bài tại ảnh 3, gợi ý cao lầu, thảo luận, Back | Mở đúng chủ thể, giữ ngữ cảnh và quyền |
| J04 | F01 với các cặp từ khóa, đổi nhanh từ khóa, lọc và map | Đúng nhu cầu, không hiện phản hồi cũ, không dựng ghim hoặc địa chỉ giả |
| J05 | Lưu bài và nơi riêng, thêm đơn và nhiều, cùng nơi ghé 2 lần, thử lại | Không trùng ngoài ý muốn, không mất lần ghé hợp lệ |
| J06 | Cà phê Tùng và Là Việt, chọn một, lưu riêng, đưa vào chuyến rồi gắn ghim | Giữ tên đúng, nguồn hợp lệ, không mất ý định, không rò bài riêng |
| J07 | Tạo khi chưa chốt, bình chọn 5 người, hòa, hết hạn, hai người cùng chốt | Một kết quả hiệu lực, lịch sử và quyền đúng |
| J08 | Mời, đổi vai trò, thu quyền quỹ, nhận việc, thành viên rời | Quyền và dữ liệu đã tải cập nhật đúng. Chat không tự thay quyền theo chuyến |
| J09 | 08:00, 08:15, 09:15, ngày ngoài phạm vi, ngày trống, thiếu ghim | Trùng 45/60 phút đúng tình huống, gợi ý khả thi, phục hồi dữ liệu |
| J10 | Trễ 45 phút, vé khóa, mưa, đổi kế hoạch, phiên khác sửa và hoàn tác | Không phá khóa, không ghi đè phiên mới, Hôm nay đồng bộ |
| J11 | Chuyển trước/trong/sau chuyến, hai chuyến, đổi múi giờ, từ chối GPS | Đúng hoạt động, đúng người, vẫn dùng được |
| J12 | Mất mạng sau ghi, mở lại, thử lại, hết hạn, bị chặn, đổi tài khoản | Không ghi kép, không lộ cache, xung đột có đường giải quyết |
| J13 | G04, chi nhóm và riêng, góp quỹ, cọc, hoàn, ngoại tệ, người đi muộn | Các tổng và từng số dư đúng sau tải lại |
| J14 | Người trả hủy, người nhận tranh chấp, xác nhận hai phiên, tự rời hoặc bị gỡ | Một hiệu lực, không đổi số dư khi tranh chấp, phạm vi F06 đúng |
| J15 | Album thưa và 105 ảnh, ảnh bị thu hồi khi xuất recap | Không ảnh trái quyền, đồng ý lại khi cần, không phát sinh chia sẻ tự động |
| J16 | Cẩm nang thiếu điều kiện, đủ điều kiện, sao chép, nguồn mất quyền | Phân biệt xuất bản và phân phối, bản sao độc lập đúng giới hạn |
| J17 | Năm tác vụ trợ lý, dữ liệu sai, thiếu nguồn, ngoài quyền, AI tắt | Không bịa, không tự ghi, có chế độ dự phòng, ghi rõ tích hợp thật hay giả lập |
| J18 | Hành trình xuyên suốt ở mục 2 trong phiên mới và bằng thiết bị khác | Người tiếp theo dùng được cẩm nang, không nhận dữ liệu riêng của nhóm trước |

### 12.3. Môi trường, bằng chứng và tiêu chuẩn kết thúc

- Kiểm các màn trọng tâm ở 320×700, 350 px, 360×740, 390×844, 768×1024, 1280×720, 1440×900 và 1528×647. Bổ sung kích thước giữa các điểm gãy có lỗi. Chạy Edge/Chromium, Firefox, WebKit, Android Emulator khi có. Thử light/dark, chữ lớn, bàn phím, trình đọc màn hình nếu có, giảm chuyển động, màn ngang, thanh cuộn, truyền chậm, offline, nội dung dài và ảnh lỗi. Tách desktop thu hẹp, giả lập cảm ứng, trình duyệt và thiết bị vật lý. Không tuyên bố thử thiết bị không có.
- Dùng tài khoản và dữ liệu thử riêng biệt cho chủ, Editor, bạn đồng hành, Viewer, người ngoài, người tự rời, bị gỡ và bị chặn. Có người dùng mới, đi một mình, nhóm 3/5/20 người, album một ảnh và 105 ảnh, nội dung trống, vừa, dày, một kết quả duy nhất, bài thay đối tượng xem. Dùng đồng hồ kiểm soát và fixture tái lập. Không làm yếu quyền để dựng kịch bản đẹp.
- Ghi chỉ số có ý nghĩa như tìm được trải nghiệm trong kết quả đầu, thời gian tới lần lưu đúng, số bước từ bài tới Ý tưởng, số trường phải nhập lại, tỷ lệ xử lý trùng, tỷ lệ xem trước rồi áp dụng lịch hợp lệ, ghi trùng sau nối lại và lỗi quyền. Chỉ đo trong thử nghiệm hoặc cơ chế được duyệt. Không gửi truy vấn riêng, vị trí hay dữ liệu tài chính vào công cụ phân tích. Nếu được phép thử ngoài nhóm, mục tiêu gợi ý 4/5 người mới trong 60 giây nêu được điều muốn thử, tìm lý do đáng tin và lưu đúng đối tượng. Không tự liên hệ người khác hoặc suy ra tỷ lệ giữ chân từ QA.
- Mỗi mốc có README tái hiện, bảng truy vết mã yêu cầu → màn/route → thay đổi → test → bằng chứng → kết quả, quyết định thiết kế, ảnh đối chiếu, thay đổi dữ liệu, hiệu năng, lỗi còn mở và cách quay lui. Dùng bằng chứng chung nếu đủ thông tin. Bàn giao cuối có script khởi chạy an toàn, dữ liệu mẫu và cách khôi phục, video liền mạch desktop và mobile khi môi trường hỗ trợ, hướng dẫn kiểm tra nhanh trong 5 phút và bản tổng hợp đầy đủ. Kiểm tra liên kết hoạt động, loại token, thông tin thật và dữ liệu nhạy cảm khỏi bằng chứng.
- P0 gồm mất hoặc lộ dữ liệu, sai sổ nghiêm trọng, hành động trái quyền. P1 gồm luồng chính không hoàn tất, điều hướng sai, mất ý định hoặc không thể phục hồi. P2 gồm lỗi cục bộ có đường vòng và phần trình bày cần tinh chỉnh. Không kết luận sẵn sàng nghiệm thu nếu còn P0/P1 chưa xử lý trong phạm vi. Với phần thiếu quyền, thiết bị, nhà cung cấp hoặc môi trường, ghi rõ đã chứng minh tới đâu, cách tái hiện và phần còn lại. Không đổi nhãn để đạt chỉ tiêu.
- Báo cáo cuối bằng tiếng Việt. Đầu tiên đưa lệnh mở bản chạy và kịch bản xem nhanh. Sau đó nêu kết quả từng mốc, quyết định sáng tạo đáng chú ý, số test thực chạy, liên kết bằng chứng, hiệu năng, giới hạn, thay đổi cần duyệt riêng và trạng thái Git. Phân biệt hoàn thành kỹ thuật, sẵn sàng cho chủ sản phẩm nghiệm thu thẩm mỹ và được phép phát hành. Chỉ ghi đã push hoặc đã deploy nếu có hành động thực và phê duyệt riêng.

**Bắt đầu ngay từ M6.1.** Tái hiện cú bấm dưới nút Lưu ở Bãi Sao và lần chọn Đánh giá ở Hạ Long. Sau khi xử lý, tiếp tục theo hành trình tới M12. Khi có một ý tưởng tốt hơn, hãy thử nó trên cùng dữ liệu, chứng minh vì sao hữu ích hơn rồi chủ động đưa vào sản phẩm.
