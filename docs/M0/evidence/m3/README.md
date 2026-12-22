# M3 · Cộng đồng và nội dung có nguồn

Edge headless, màn hình mô phỏng, tài khoản và dữ liệu thử. Chỉ chạy web trên build cục bộ và trình giả lập Auth/Firestore của demo-tripmate-foundation. Các tệp ảnh là ảnh chụp từ sản phẩm, không phải thử nghiệm với người dùng thật. Xem các ca trong TRACE.csv. Chưa nghiệm thu M3.

## Chọn điểm từ cẩm nang · 22/12/2026 · 59d120f1

[Trước ở 1280](remix/first-1280.png) chỉ có ô ngày đi. [Sau ở 1280](remix/after-1280.png) đưa tác giả, giờ và điểm giữ lại vào cùng bước xác nhận. Sao cả chuyến giữ nguyên số bước. Bấm “Chỉ ngày này” một lần để chuyển phạm vi, bỏ từng điểm bằng ô chọn, đóng để trở về đúng bài. Dự tính riêng thu gọn. Đã sửa thanh xác nhận che chữ bằng vùng cuộn riêng [350](remix/after-350.png), [390 tối](remix/after-390.png). Cùng dữ liệu còn có 1440, 768. Không có tọa độ, giá hoặc giờ thì nói rõ. So theo 60 phút mỗi điểm, chưa tính thời gian đi đường. So với khoảng mở cửa tham khảo có nguồn, chưa có lịch nghỉ đột xuất.

- [Kết quả](remix/result.json) · Cẩm nang Hà Nội của tài khoản B. Hỏa Lò 07:30 ngoài khung tham khảo, cà phê 07:45 trùng 45 phút. [Chọn hai điểm](remix/chosen.png) ở ngày đầu và cuối, từ 27/02 đến 01/03/2027. [Lịch đã tải lại](remix/independent.png) giữ ngày giữa trống. Nhập dự tính nhóm 4 người, 1.555.500 ₫ và đi bộ. Editor và Viewer không nhận dữ liệu này. Không tạo thành viên, chặng đường hay bút toán.
- Mất phản hồi sau commit, thử lại cùng mã qua hai phiên chỉ một lượt tạo. Payload đổi trả 409. Hai phiên đồng thời sao một ngày khác chỉ thêm một lượt. Sửa bản sao không thay đổi nguồn. [Gỡ khi đang xem](remix/withdrawn.png) trả 404 lúc xác nhận, bỏ nội dung nguồn, giữ phần tự chỉnh, tra biên nhận thành công. [Đăng lại bốn phiên bản](remix/editions.json) không phục hồi ba bản đã gỡ.
- Chỉ bật trên demo bằng TRIPMATE_GUIDE_REMIX=on và hai emulator. Đặt off rồi khởi động lại để dừng tạo bản tùy chọn, ẩn dự tính và giữ đọc bản sao độc lập. Không chuyển dữ liệu cũ. Đọc chi tiết chuyến liên kết mới thêm một lần đọc tham chiếu ngoài tài liệu chung, thêm tối đa một lần đọc dự tính của chính chủ. Viewer bỏ qua cả hai. Không tăng lượt đọc danh sách để lấy dự tính.
- Còn mở trước phát hành. Header bản cũ có trường source mà quyền đọc Firestore gốc có thể trả về sau thu hồi. Cần phương án chuyển đổi và kiểm quy tắc trên dữ liệu cũ được duyệt, chốt chính sách giữ bản sao sau thu hồi. Thử nghiệm hiện tại chỉ giữ hoạt động được sao độc lập và kiểm lại ghi công mỗi lần đọc. Chưa chạy khôi phục T25.

[Kiểm thử](remix/tests.txt) 111 web, 8 môi trường, 73 API và đồng bộ token đạt. Đã tạo OpenAPI, chạy typecheck, lint và build thành công. Lệnh tái hiện qua scripts/check-m1.ps1 với -Case remix hoặc -Case withdrawal.

## Nhập nơi từ liên kết · 22/12/2026 · 89dc04fd

- So cùng ghim trên build [trước 350](maplink/first-350.png), [xem trước](maplink/pin.png), [sau 350](maplink/after-350.png) và các cặp 1440, 1280, 768, 390 tối. Trước chỉ báo không hợp lệ. Sau vẫn một lần xem trước, chuyển sang biểu mẫu có thể sửa, kiểm ghim gần 35 m, xác nhận trước khi gộp. Sửa tọa độ hủy xác nhận. [Kết quả](maplink/result.json) hai ghi chú, không gửi URL gốc trong các yêu cầu quan sát.
- [Dán ngay khi đang tìm da lat](maplink/explore-350.png) giữ truy vấn. Có thể bỏ tọa độ, [xem khác khu vực](maplink/check-region.png), lưu Ý tưởng rồi đọc lại hoặc tạo chuyến kèm ghim ngày đầu. [Cảnh báo trùng](maplink/existing.png) theo tên hoặc trong 100 m nếu có tọa độ. Khu vực do người dùng nhập để so sánh và điền điểm đến mới. Chưa suy tỉnh từ tọa độ. Không tự coi ghim gần là cùng địa điểm.
- Đọc cục bộ tối đa 2.048 ký tự. Hỗ trợ URL HTTPS Google Maps q/query và OpenStreetMap mlat/mlon, bỏ phần theo dõi, không dùng tâm bản đồ hoặc mở chuyển hướng. Liên kết hỏng, rút gọn và thiếu dữ liệu cho nhập tay. [Bài và nơi TripMate](maplink/internal.json) được kiểm quyền trước khi đọc và trước khi gửi, không chép nội dung. Chặn Viewer. Chỉ so các đề xuất đã tải, server kiểm lại khi gộp. Tắt VITE_TRIPMATE_MAP_LINKS=off ở bản build để ngừng nhập ghim từ Khám phá, TRIPMATE_TEAM_IDEAS=off tắt luồng nhóm và trường tạo mới. Không di chuyển dữ liệu.
- [195 kiểm thử và đồng bộ token](maplink/tests.txt), OpenAPI, typecheck, lint, build. Chạy scripts/check-m1.ps1 với -Case maplink và -Case near. T24 còn các ca ngoài nhập liên kết.

## Album nhóm theo từng ảnh · 22/12/2026 · 7816db32

- [Trước](consent/first-1280.png) chỉ có album cá nhân. [Sau](consent/after-1280.png) đặt quyền ngay dưới dải ảnh, không thêm bước vào việc giữ riêng. Chọn ảnh, chọn [chỉ trong nhóm](consent/group-choice.png) hoặc [dùng trong tổng kết](consent/recap-choice.png) rồi xác nhận. Ngày ghé tắt mặc định. Tên tác giả luôn đi kèm. [Nhóm ở 350](consent/shared-350.png) chỉ thấy một ảnh. Cặp ảnh ở 1440, 1280, 768, 390 tối, 350. Quyền tổng kết chỉ áp dụng trong nhóm. Chưa cấp phép phát tán ngoài chuyến.
- [Ca consent](consent/result.json) · hai lần đánh dấu cùng stop tạo cùng mã trong hai tài khoản tách biệt. Chủ chuyến không đọc ảnh riêng hoặc đổi quyền thay người đăng. Hai lần cập nhật đồng thời 200/409. Chặn, hạ Viewer, rời nhóm, gỡ ảnh và tắt cờ đều chặn đọc. Tham gia lại hoặc thử biên nhận cũ không khôi phục đồng thuận. Mô phỏng tạm dừng kho ảnh trong lúc lấy bytes, thu hồi giữa chừng trả 404. Mở phóng to kiểm tra lại quyền. [Sau thu hồi](consent/revoked.png) và [hồi quy album riêng](consent/private-recheck.json).
- [Gián đoạn](consent/interrupted.png), [ảnh trùng](consent/duplicate.png). Tệp ảnh mẫu WebP được tải vào kho giả trong RAM. 3 tệp chọn, 2 tệp phân biệt, thử lại cùng phiên, không tạo thêm bản trùng. Giới hạn 20 ảnh, đối chiếu nội dung WebP trong lượt chọn và một kỷ niệm, không tìm trùng qua tài khoản. Chưa có tiếp tục tệp dở sau đóng trình duyệt. Không nhận diện mặt và không lưu tọa độ vào liên kết chia sẻ.
- Tắt TRIPMATE_GROUP_ALBUM=off để ẩn và từ chối API chia sẻ, giữ luồng ảnh riêng. Không chuyển ảnh cũ. Mỗi trang đọc tối đa 8 liên kết, kiểm tác giả, hai chiều chặn, vai trò, ảnh và kỷ niệm tại cùng snapshot. Không đọc trang nhóm khi chỉ xem cá nhân. Làm mới khi mở lại và mỗi 60 giây lúc đang xem, có thể còn hình đã tải trong khoảng đó ở thiết bị khác. Kiểm tổng kết và quyền ảnh tại F09. Đã chạy OpenAPI, typecheck, lint, build.

[195 ca và kiểm tra token](consent/tests.txt) đạt trên bộ kiểm thử khi tích hợp album nhóm. Lệnh tái hiện scripts/check-m1.ps1 -Case consent và -Case album.

## Tổng kết sau chuyến · 22/12/2026 · 994f08d7

[Trước 1440](recap/first-1440.png) · [Sau 1440](recap/after-1440.png) · [390 tối](recap/after-390.png) · [350 sáng](recap/after-350.png) · [Story](recap/story.png) · [Xung đột](recap/conflict.png) · [Kết quả](recap/result.json)

Cùng chuyến đã đóng, cùng hai ảnh của Minh. Trước đây ở Kỷ niệm chỉ có album và bản đồ, chưa có đường làm tổng kết. Nay mở Tổng kết trong một lần bấm, chọn ảnh và địa điểm, lưu nháp rồi mới có thể chia sẻ riêng với người có quyền đóng góp. Ảnh giữ tên Minh, lời kể thuộc Linh. Ở 350 px rút gọn nhãn để giữ bốn tab trên một hàng. Escape đóng Story. Có đường về nháp và gỡ bản nhóm. Các ảnh first và after chụp trên Edge mô phỏng 1440, 1280, 768, 390 và 350 px. Ảnh thử WebP dùng kho tạm trong bộ nhớ như ca consent.

- Chỉ lấy lần ghé đã xác nhận của chính người viết, không lấy lịch, mã đặt chỗ, ghi chú hoặc tọa độ tự nhập. Số ngày là độ dài chuyến. Khoảng cách cộng các đoạn thẳng ước tính theo thứ tự ghé. Thiếu tọa độ hay chưa đủ hai lần ghé thì hiện dấu gạch. 0 là giá trị có thật. Tối đa 250 lần ghé, nếu còn dữ liệu thì báo thiếu và không công bố tổng. Giới hạn 8 ảnh tự chọn, album 8 ảnh/trang, bản nhóm 3 bài/trang.
- Quyền dùng ảnh trong album không đủ để thêm vào tổng kết. Kiểm lại ở lúc lưu, chia sẻ và tải ảnh. Xung đột chặn cả ảnh đang xem. Cấp lại quyền yêu cầu chọn lại. Bản nhóm không đổi khi sửa nháp. Gửi lại biên nhận cũ sau khi gỡ không tái đăng. Thử bỏ ảnh sau khi đăng, xem bằng tài khoản khác và từ chối Viewer. Chỉ chủ chuyến mới được xác nhận khoảng chi chung, nếu đổi khoảng trước chia sẻ thì bị chặn. Không có số tiền gốc.
- Khôi phục lời kể chưa lưu khi nối lại trong cùng tab và đúng phiên bản. Các lựa chọn ảnh chưa lưu cần kiểm lại. Cẩm nang chỉ nhận các điểm đã chọn. Story là bản xem trong ứng dụng, không phát ra ngoài. Đóng góp thể hiện qua ghi công ảnh và lời kể. Chưa kiểm tải thực hay phát video. Tắt TRIPMATE_RECAP=off trên demo để trở lại giao diện album và ngừng cả đọc lẫn ghi tổng kết. Giữ nguyên sổ, ảnh, lịch và dữ liệu nháp.

## Bản đồ hồ sơ · 22/12/2026 · 74ca6cc0

[Trước](footprints/first-1440.png) · [Sau](footprints/after-1440.png) · [390 tối](footprints/after-390.png) · [350 sáng](footprints/after-350.png) · [Tùy chọn](footprints/visibility.png) · [Kết quả](footprints/result.json)

So sánh cùng ba dấu ghé, cùng tài khoản trên Edge mô phỏng ở 1440, 1280, 768, 390, 350 px. Điểm gần nhất là Hồ Xuân Hương. Trước đây phải mở danh sách chọn ghim. Nay chọn ảnh của nơi khác bằng một lần chạm ngay bên cạnh bản đồ hoặc trong hàng ngang trên điện thoại. Trở lại nhóm Đã đến không sửa lịch. Có danh sách khi bản đồ nền chưa sẵn sàng. Đã tách từng công tắc sau khi thấy nhãn chồng sát nhau trên máy nhỏ.

- Chủ tài khoản tự chọn Muốn đến, Sắp đến, Muốn quay lại, Yêu thích. Không suy ra từ bộ sưu tập, vị trí hay lịch. Đã đến chỉ lấy từ kỷ niệm còn quyền. Từng nhóm có thể ẩn. Sửa, ẩn và xóa chỉ áp dụng cho dấu trên hồ sơ. Xóa giữ dấu loại trừ theo lần ghé, không xóa ảnh, check-in hay nội dung đã chia sẻ. Tắt TRIPMATE_PROFILE_MAP=off trở lại bản đồ kỷ niệm cũ, khi đó các tùy chỉnh riêng tạm thời không áp dụng.
- Số điểm duy nhất, tỉnh/thành, quốc gia và số chuyến theo năm chỉ tính phần đã tải. Danh mục 9 điểm trong nước, quy chiếu theo [Nghị quyết 202/2025/QH15](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/6/202qh.signed.pdf). Điểm tự nhập chưa khớp không làm tăng số địa điểm chuẩn. Không suy diễn quốc tịch hay đánh dấu lần đầu ra nước ngoài. Chưa có ca xác nhận mốc này. Màn hình chỉ ghi số chuyến theo năm, chưa đánh dấu chuyến đầu tiên.
- Mỗi trang tối đa 20 bản ghi chỉ đọc trường cần thiết, quyền cùng chuyến được dùng chung trong yêu cầu. Mỗi dấu được kiểm tra bản chỉnh sửa riêng. Khi trang đang mở, làm mới sau 60 giây, ẩn khi mất mạng rồi tải lại. Đã kiểm tranh chấp 200/409, hai lần ghé cùng nơi, hai nơi cùng tỉnh, sửa ngày tương lai bị từ chối, 20+1, đổi quyền giữa trang, chặn và biên nhận lặp. Hồ sơ ngoài tài khoản không gọi hai API bản đồ. Chưa kiểm thiết bị vật lý.

[Nhật ký kiểm thử](footprints/tests.txt) ghi 114 ca web, 8 ca môi trường và 78 ca API. Kiểm tra kiểu dữ liệu, lint, build, đồng bộ token và xuất OpenAPI đều qua. Kiểm tra bằng Edge là ca riêng.

## Hỏi đáp · 22/12/2026 · a9dba32c

[Trước](questions/first-1440.png) · [Sau](questions/after-1440.png) · [390 tối](questions/after-390.png) · [Bản đồ 350](questions/map.png) · [Thu hồi](questions/withdrawn.png) · [Kết quả](questions/result.json)

Edge mô phỏng ở 1440, 1280, 768, 390, 350 px. Trước đây phải đọc ba bình luận để biết có hai người nhắc đến hồ. Bây giờ mở bảng một lần từ câu hỏi. Desktop đặt danh sách cạnh bản đồ, điện thoại ưu tiên ảnh và số người, có nút mở bản đồ. Chọn ghim thứ hai bằng bàn phím hoặc nút duyệt. Escape quay về thảo luận. Mỗi người chỉ tính một lần mỗi nơi, ghim trùng tên chỉ gộp theo ID. Địa chỉ gõ tay vẫn dùng riêng từ bình luận, không tự suy ra tọa độ.

- API kiểm bài, tác giả, chặn, bình luận và nguồn khi ghi. Mỗi lần đọc 20 bình luận chỉ sử dụng trường người gửi, mã điểm và trạng thái gỡ. Chỉ mở bảng mới truy vấn tổng hợp. Làm mới khi hiển thị mỗi 30 giây. Số người tính trên phần đã tải. Tắt bằng TRIPMATE_QUESTION_PLACES=off. Tùy chọn Hữu ích gắn với điểm trong câu hỏi, một phiếu mỗi tài khoản. Demo giới hạn 50 người bỏ phiếu/câu hỏi, cần đo chi phí đọc kiểm lại quyền người bỏ phiếu trước mở rộng.
- Lưu riêng tối đa 12 nơi trong một giao dịch. Không đổi bộ sưu tập cũ. Bỏ một bình luận ngay trước khi lưu hai nơi trả 404, không lưu dở, danh sách phía sau cũng bỏ bình luận cũ. Thử gỡ bình luận của người khác bị từ chối, người viết tự gỡ, đổi bài thành riêng tư, chặn tác giả, thử lại phiếu cũ. Đã mở Sơn Trà, chọn chuyến, lưu vào Ý tưởng, đọc lại không có lịch hoặc lời bình. Không gửi thông báo ra ngoài emulator.

[202 ca qua](questions/tests.txt) gồm 114 web, 8 môi trường, 80 API. Kiểm tra đồng bộ token, xuất OpenAPI, typecheck, lint và build qua. Kiểm tra tương tác bằng Edge thực hiện riêng trên bản dựng cuối đã sửa nút chuyển ghim và làm mới lớp bình luận khi mất quyền. Cần chạy lại lint, typecheck và build toàn dự án sau các chỉnh sửa cuối này.

## Rủ bạn đi · 22/12/2026 · 7c86e729

[Trước](offers/first-1440.png) · [Chọn người](offers/after-1440.png) · [390 tối](offers/after-390.png) · [Xem trước 350](offers/preview.png) · [Hộp thư](offers/inbox.png) · [Kết quả](offers/result.json)

Từ chi tiết hồ, mở Rủ bạn đi, chọn người, xem trước rồi mới gửi. Trước đây chia sẻ liên kết không có luồng xử lý lời rủ riêng. Ở 350 px tách nội dung xác nhận khỏi phần chọn. Trong Tin nhắn, thao tác đồng ý và từ chối cùng hàng, báo cáo và chặn ở hàng kế. Đồng ý mở trang nơi, không ghi quyền chuyến hay nội dung trò chuyện. So sánh năm cỡ Edge như trên, bước đầu là màn chi tiết, bước sau là chọn người từ đúng màn đó.

- Chỉ có người đã chấp nhận trò chuyện trực tiếp. Lựa chọn cùng thích tách riêng cho từng cặp và địa điểm. Cả hai phải bật. Hồ sơ và bộ sưu tập không tham gia. Khi tắt lời rủ hoặc chặn, các lựa chọn cũ của người tắt và các lời nhận cũ không còn hợp lệ. Chặn làm mất hiệu lực cả hai phía ngay cả sau khi bỏ chặn. Kiểm 404 trước gửi, 409 với bản xem trước cũ, 429 khi gửi lặp hoặc vượt hạn mức, từ chối, báo cáo lặp chỉ có một bản, khách thứ ba và so sánh toàn bộ quyền chuyến. Chỉ ghi dữ liệu giả trong emulator. Không có thư, push hay cuộc gọi ra bên ngoài.
- Mức tự chọn cho bản thử là 7 ngày, tối đa 5 người trong 24 giờ và tối đa một lời cho cùng người nhận trong khoảng đó. Mỗi trang 12, kiểm lại quyền, người tham gia và chặn khi đọc và ghi. Tắt TRIPMATE_PLACE_OFFERS=off để dừng API và ẩn lối vào. Trước phát hành cần chốt hạn mức, thời hạn lưu, xử lý báo cáo và kiểm tải dữ liệu.

Bản kiểm tra gồm chỉnh sửa cuối của Hỏi đáp và lời rủ đã qua typecheck, lint và build. Hai ca hợp đồng lời rủ sẽ được chạy trong bộ kiểm tra dấu mốc hồ sơ kế tiếp.

## Dấu mốc riêng trên bản đồ · 22/12/2026 · 768557ce

Đã bổ sung hai mốc còn thiếu của 74ca6cc0. [Ảnh 350 px](footprints/first-abroad.png) và [kiểm tra](footprints/result.json). Chỉ tính các dấu ghé đang hiển thị và chưa ghi nhận mốc đầu tiên nếu còn trang. Lần ghé ở nước ngoài do người dùng tự đánh dấu khi sửa. Tài khoản thử xác nhận lần ghé Hạ Long là ở nước ngoài đối với mình. Không đoán nơi cư trú theo ngôn ngữ, quốc tịch hay GPS. Ẩn hoặc xóa dấu ghé cũng loại nó khỏi mốc này. Thống kê địa lý vẫn dùng danh mục chuẩn. Lần chạy lại bao gồm 20+1, ngày sai, xung đột, thu quyền, năm, ẩn và gỡ. Dữ liệu chỉ có một quốc gia trong danh mục, chưa kiểm chuyến đi qua nhiều nước.

[204 ca qua](footprints/tests.txt) gồm 114 web, 8 môi trường, 82 API có cả hai ca hợp đồng lời rủ. OpenAPI, typecheck, lint, build và đồng bộ token qua trên bản có các dấu mốc.

## Dành cho bạn · 22/12/2026 · bb138e90

So sánh [trước](ranking/first-350.png) và [sau](ranking/after-350.png) cùng bộ 26 bài trên Edge mô phỏng 1440, 1280, 768, 390 tối và 350 px. Trước đó Minh và Hồ Xuân Hương chiếm cả hai vị trí đầu. Sau thay đổi, người lưu Hạ Long thấy trải nghiệm ở vịnh trước rồi vẫn đọc được bài về hồ. Không thêm nhãn vào dòng đọc. Hai lần chạm từ dấu ba chấm để [xem lý do](ranking/why.png) hoặc ẩn. Hoàn tác tại chỗ. Không đủ nơi thì giữ số bài có thật.

[Trước](ranking/before.json) có 10 cặp liền cùng tác giả trong 13 bài hợp lệ và một nơi ở năm vị trí đầu. [Sau](ranking/result.json) còn 0 cặp và 3 nơi. Sửa lỗi bài trang sau lọt vào trang đầu khi Back do phần tử bị ẩn làm ngắn trang. So sánh thứ tự toàn bộ ID khi tải riêng và khôi phục chung. Đang theo dõi và hồ sơ giữ cách sắp cũ. Khách và tài khoản khác không nhận tín hiệu lưu của người đọc.

Thử trên emulator với TRIPMATE_RANKED_FEED=on. Tắt cờ để trở về thứ tự gốc. Kiểm metadata ảnh và nguồn sau phân quyền, không tải tệp để sắp xếp. Đọc thêm các điểm công khai khác nhau trong trang từ danh sách lưu của chính người xem (catalog thử có 9 điểm). Độ mới giảm trong 14 ngày. Cẩm nang, đánh giá hoặc đoạn trải nghiệm có nơi là tín hiệu thay thế cho độ hữu ích. Chưa có phiếu đánh giá hữu ích chung cho mọi bài. Số tim không thể hiện đã đi. Việc thêm vào lịch, dùng bản sao và xác nhận ghé dễ tiết lộ lịch riêng, thiếu đồng ý sử dụng nên không đọc ba nguồn này. Các trọng số là giả định thử, không kết luận về sở thích người dùng thật.

Kiểm sau sửa trên bản thử bb138e90 gồm typecheck, lint, build, [207 ca và đồng bộ token](ranking/tests.txt). Chạy lại -Case hide và -Case flow đều qua, gồm báo cáo mất phản hồi, ẩn hai tab, tìm Đà Lạt, Ý tưởng, xếp lịch, Hôm nay và chi phí. Đây là điểm chuyển sang kiểm M4. Chưa ký nghiệm thu M3 do điều kiện dữ liệu nguồn cũ F01.03 và các ca tổng hợp M5.
