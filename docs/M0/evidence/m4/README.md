# M4 · Thử nghiệm web tách biệt

Theo dõi trạng thái tại [TRACE](../../TRACE.csv). Các ảnh do Codex tự kiểm bằng Edge headless trên Windows, cơ sở dữ liệu và tài khoản giả lập của demo-tripmate-foundation. Mỗi ca khởi động lại Firebase Auth và Firestore. Không dùng dữ liệu thật. Chạy từ src bằng PowerShell 7, Node 24, JDK 21 và scripts/check-m1.ps1 -Case tương ứng.

## Lịch mang theo và khoản chờ · 22/12/2026 · 99535355

[Trước 350](offline/first-350.png) chỉ báo mất kết nối. [Sau 350](offline/after-350.png) cho đọc 07:30, ghi chú tập trung 07:15, liên hệ tự nhập và 125.000 ₫ chờ ngay trên màn hình. Lần đầu danh sách chờ bị đẩy dưới biểu mẫu, đã đưa lên trước. [390 tối](offline/after-390.png) và [1440](offline/after-1440.png) cùng chuyến, có thêm 768 và 1280 trong thư mục. Lúc có mạng, mở Mang theo khi mất mạng ở Hôm nay, chọn điểm, tùy chọn địa chỉ và ghi chú chung, nhập liên hệ nếu cần, tải rồi đánh dấu trang /road.html. Nếu rớt mạng ngay trong chuyến, dùng Mở bản đã tải. Chỉ trang này có thể khởi động lại khi mất mạng. Chưa hỗ trợ khởi động toàn ứng dụng từ /today khi mất mạng.

[Ca offline](offline/result.json) trên Edge với chứng chỉ HTTPS tạm giới hạn theo khóa của phiên thử. Cài service worker chỉ cho /road.html. Cache Storage chứa 14 tệp giao diện, không chứa API hoặc ảnh. Dữ liệu chọn lưu bằng IndexedDB, AES-GCM với khóa không xuất được cùng vùng lưu trình duyệt. Tách theo UID, kiểm phiên khi offline. Không bảo vệ trước người điều khiển trình duyệt, mã độc cùng nguồn hoặc mất thiết bị đã mở khóa. Dùng máy cá nhân. Người nhập phải loại thông tin nhạy cảm khỏi tên, liên hệ và ghi chú. Không lưu chi tiết đặt chỗ, vé, ghi chú riêng, thành viên, media, tọa độ, bản đồ hoặc sổ chung. Một bản cho mỗi tài khoản, hạn tối đa 24 giờ hoặc hết quyền sớm hơn. Hết hạn ẩn lịch, còn lối xử lý khoản chờ sau khi xác thực. Có nút xóa kèm xác nhận, không đảm bảo xóa vật lý khi thiết bị đóng. Khi chưa có mạng không thể biết quyền vừa bị thu hồi.

Edge báo online dù đã ngắt mạng sau reload. Khi yêu cầu không kết nối được, kiểm thêm tài nguyên công khai ngoài cache. Không dùng lỗi 403/404 để chuyển sang ngoại tuyến. Mở lại trang mới trong cùng phiên sau khi đóng tab. Mất phản hồi sau ghi, thử lại cùng mã, hai lần gửi cho một bút toán riêng. Thay số tiền nhận 409. [Lịch đổi từ phiên khác](offline/conflict.png) trả 409 rồi người dùng xác nhận mới ghi. Không tự đẩy khoản, không đổi phiên bản lịch. Thu hồi lúc offline rồi nối lại có 0 lần gửi, [khóa cả sau reload](offline/locked.png), cấp lại cùng vai trò không thể gửi khoản cũ (403). Đăng xuất tab khác, đăng nhập Viewer, hết quota giả lập, cấm IndexedDB, quá hạn 25 giờ và xóa bản tải đều đã kiểm. Chỉ hỗ trợ VND cá nhân, không chia nhóm khi offline. Chưa thử mất nguồn máy, iOS, Android hoặc tải lớn.

Tắt TRIPMATE_OFFLINE hoặc bỏ entry device-review để ngừng cung cấp gói mới. Giữ API đọc biên nhận khi xử lý tồn trước rollback. Việc tắt cờ không thể thu hồi ngay bản nằm trên máy đang ngắt kết nối. Không có migration. Lối xóa trên máy vẫn cần tồn tại khi dừng thử.

Typecheck, lint, build, [207 test và kiểm tra token](offline/tests.txt) qua sau thay đổi ngoại tuyến. Số này không bao gồm ca Edge nêu trên.

## Tám trạng thái Hôm nay · 22/12/2026 · 011c7064

[Đồng hồ và kích thước](phases/result.json) trên một tài khoản thử từ chưa có chuyến qua chưa chốt, sắp đi, trong 7 ngày, trong 24 giờ, đang đi, mới về, đã về 30 ngày. Giữ ưu tiên cho thao tác đang ghi, chuyến được chọn hợp lệ, đang đi, sắp đi gần nhất, chưa chốt rồi mới các chuyến cũ. Sau 30 ngày chỉ mời xem lại album tại chỗ. Đây là mốc UX thử, không thông báo tự động. Không tự mở dữ liệu đặt chỗ.

[Chưa chốt trước](phases/first-planning-390.png) và [sau](phases/after-planning-390.png) đưa bình chọn vào một chạm. Trên desktop [trước](phases/first-tomorrow-1440.png) ảnh đẩy thao tác xuống dưới. [Sau](phases/after-tomorrow-1440.png) giảm chiều cao từ 384 xuống 280 px để thấy cả việc cần làm lẫn giờ đầu. Mốc 07:59 ngày 25/12 còn thuộc tuần chuẩn bị. [Đúng 08:00](phases/after-tomorrow-350.png) chuyển sang vé và giấy tờ cho điểm hẹn 08:00 ngày 26/12. Nếu chưa có giờ, không lấy 00:00 làm giờ hẹn.

[Đang đi](phases/manual-travel.png) giữ nút ghé và chỉ đường ở đầu, tự nhập 15 phút cho kết quả 07:45. Phép tính dùng thời gian thực trôi qua, từ chối giờ lặp hoặc bị khuyết. Giá trị chỉ để xem thử và mất sau reload. Mưa là phương án tự chọn, không giả định đã có dự báo hoặc đã có chỗ. [Vừa về](phases/after-returned-390.png) có kiểm tra số dư, album và viết cẩm nang nếu là chủ chuyến. Kiểm mở bình chọn, đặt chỗ, cẩm nang và 0/1 điểm sau reload. Hồi quy 116 ca web, gồm qua nửa đêm và đổi giờ Mỹ. Chưa đo trên thiết bị thật.

## Cuối tuần đi đâu · 23/12/2026 · c8e3bbff

Trước đây [bắt đầu bằng tên nơi đến](weekend/first-1440.png). Từ Chuyến đi hoặc Hôm nay khi chưa có chuyến, [chọn ngày, nhóm và khoảng chi](weekend/after-1440.png) để tìm phương án. [Không có kết quả](weekend/empty.png) với thiên nhiên trong 20 km tính từ Dinh Độc Lập. Bỏ riêng lọc sở thích mới có [phương án tại mốc](weekend/result-350.png). Đây là khoảng cách đường thẳng từ ghim tham chiếu. Chưa tính thời gian đường bộ, không hỏi GPS, không tự thay đổi phạm vi.

[Ca demo](weekend/result.json) dùng dữ liệu thử 100.000 ₫ đi lại cả nhóm, 500.000 ₫ một đêm cả nhóm, 200.000 ₫ ăn mỗi người mỗi ngày. Hai người hai ngày là 1.400.000 ₫. Danh mục ngày 22/12 ghi [vé vào Dinh](https://dinhdoclap.gov.vn/gio-tham-quan/) 40.000–80.000 ₫ mỗi người. Phần tính được 1.480.000–1.560.000 ₫, bị loại khi giới hạn 1 triệu cho cả nhóm. 1 triệu mỗi người vẫn phải kiểm tra các khoản còn thiếu. Không dùng con số mẫu làm giá dịch vụ. Có khoảng vé cho ba điểm có nguồn trên chín điểm thử.

Bỏ giới hạn bán kính và chọn lại thiên nhiên. [Hồ Xuân Hương](weekend/lake.png) có lý do từ điểm đã lưu và lịch sử bản đồ khi bật. Không đọc lịch sử trước lựa chọn. Xét các trang đã tải, có tải thêm. [Nháp](weekend/draft.png) giữ ngày và điểm đầu, quay lại giữ điều kiện trong bộ nhớ tài khoản. Tạo đúng một lần sau khi xác nhận, đọc lại ngày 26/12, không gửi dự tính riêng. Ảnh desktop, tablet 768, mobile 390 tối và 350. Đặt VITE_TRIPMATE_WEEKEND=off khi build device-review để tắt. Không chuyển dữ liệu cũ.

Bản c8e3bbff qua typecheck, lint, build, [119 web + 8 môi trường + 85 API và đồng bộ token](weekend/tests.txt). Chạy lại -Case prep sau thay đổi Hôm nay cũng qua.

## Hạn xem ngoại tuyến · 23/12/2026 · d6787285

Khi kiểm tra lịch chưa bấm áp dụng, hai phản hồi đọc cùng dữ liệu khác nhau vì mốc 24 giờ được tính lại ở máy chủ. Đã tách thời hạn quyền với giới hạn giữ bản trên máy, chạy lại [ngoại tuyến](offline/result.json) và kiểm tra khóa lịch. Quyền có hạn ngắn hơn vẫn chi phối.

## Kiểm tra tuyến theo ngày · 23/12/2026 · 2866dac5

[Trước](routecheck/first-350.png) chỉ có thể thử lại. [Sau](routecheck/after-350.png) nêu chặng Vườn hoa đến Bữa trưa cùng nhóm. Điền 25 phút, [xem trước](routecheck/manual.png), rồi áp dụng. Có thể bỏ ước tính, đóng để về lịch hoặc sửa ghim khi thiếu tọa độ. Chạy Edge trên bản build ở 1440, 1280, 768, 390 tối và 350 px. Chi phí thời gian do ca thử cung cấp, dùng bộ giả lập Auth và Firestore. Không coi số phút là dữ liệu giao thông thật.

[Ca hai ngày](routecheck/result.json) dời hai giờ thành 09:15 và 10:40. Không ghi khi xem, chỉ tăng một phiên bản kể cả gửi lại, giữ xe ngày sau 06:00. Phiên khác đổi bữa trưa thành 11:05 thì yêu cầu cũ bị từ chối. [So tuyến](routecheck/compared.png) giữ vị trí ưu tiên, hai đầu và phương tiện, giảm 55 còn 28 phút. [Ma trận gián đoạn](routecheck/matrix-down.png) chỉ tính lại giờ. [Hai giờ khóa xung đột](routecheck/locked.png) không thể áp dụng. [Hồi quy khóa](routecheck/locks.json) có cả thiếu ghim, sửa ghim, hoàn tác sau reload và từ chối hoàn tác cũ. Kiểm tra đơn vị bổ sung lịch hôm trước tràn ngày, giờ lặp và giờ khuyết tại New York.

VITE_TRIPMATE_ROUTE_GUARD=off khi build để bỏ chế độ thử. API vẫn nhận yêu cầu cũ thiếu travelMinutes. Khi có trường này, máy chủ kiểm tra giờ và tính nhất quán của các chặng được khai báo, gồm điểm sau nếu có tọa độ. Không lưu số phút hay tự xác minh độ chính xác của nhà cung cấp. Tuyến dài so theo cụm tối đa 12 điểm. Chưa tính đường đi từ hôm trước trong lần tối ưu ngày sau.

Bản 2866dac5 qua lint, typecheck, build và [216 ca cùng kiểm tra token](routecheck/tests.txt).

## Rà lịch trong ngày · 23/12/2026 · 9cee45cb

[Trước](constraints/first-390.png) phải đọc giờ từng mục. [Sau](constraints/after-390.png) trên màn 390 tối thấy có hai mục cần sửa, mở [chi tiết](constraints/detail.png) rồi chạm vào giờ nhận phòng để sửa. Cùng bộ dữ liệu ở 1440, 1280, 768, 390 và 350. Hiện một dòng tổng và thời lượng trước lịch. Cộng từng hoạt động kể cả khi trùng, mặc định 60 phút nếu thiếu, loại thời gian chờ. Chỉ tính số phút di chuyển đã có và đếm chặng chưa biết. Ngưỡng 600 phút là giả định UX để gợi ý nghỉ. 530 phút không hiện lời nhắc, đúng 600 phút thì có. Không dùng mức này để khóa lịch.

[Tàu lúc 09:00](constraints/window.png) cần đến sớm 30 phút, thời lượng 60 phút tính cả lúc chờ. [Sau lưu](constraints/saved.png) 08:30–09:30, đọc lại tăng một phiên bản. [Đổi ngày](constraints/date.png) có nhắc kiểm tra. Khung giờ do người dùng nhập, được cả nhóm đọc như giờ hoạt động, không nhập thông tin đặt chỗ. Sáu mẫu chuyển thành khung trong ngày, kết thúc chậm nhất 23:59. Loại lịch hẹn và số phút đến sớm chỉ dùng để tính giờ. Khi có khung cũ, nút ghi rõ sẽ thay trong nháp. Khi đổi cả lịch qua công cụ đổi ngày, vẫn phải kiểm tra giờ từng nơi. Không có dự báo xác minh. Ngân sách so riêng khoản chung theo cùng đồng tiền và báo nếu còn đồng khác. Không phát sinh truy vấn. Tắt bằng VITE_TRIPMATE_DAY_REVIEW=off khi build. [Kết quả](constraints/result.json).

Qua lint, typecheck, build, [127 web, 8 môi trường, 85 API và đồng bộ token](constraints/tests.txt).

## Đánh giá R02 bằng nhập tay · 23/12/2026 · d409e9c5

[Trước](manualplan/first-1440.png) đã có hồ và ngày. [Sau](manualplan/after-1440.png) có thể xếp giờ trước khi tạo chuyến. Màn 350 [chỉnh từng hoạt động](manualplan/edit.png), bỏ rồi khôi phục cả nháp khi còn mở biểu mẫu. Ngày 26/12 lúc 10:00 đi Hồ Xuân Hương theo danh mục thiên nhiên. [Ngày 27/12](manualplan/day2.png) 10:30 hẹn cà phê, chưa chốt quán. Ngày 28/12 lúc 11:00 dạo vườn, cần kiểm tra thời tiết. Không ghi khi 07:30 sớm hơn mức 09:00 hoặc trùng 30 phút. Nguồn hoạt động sau là người lập lịch, chưa có ghim hay giờ mở cửa. Đánh giá nội bộ, chưa thử với khách du lịch thật.

[Phép tính](manualplan/result.json) 5 người × 2 triệu là 10 triệu. Dữ liệu giả định xe 2 triệu, phòng 1,5 triệu × 2 đêm, ăn 200 nghìn × 5 × 3. Thêm 2,2 triệu khiến [vượt mức](manualplan/over.png). Sửa còn 400 nghìn, phần tính được 8,4 triệu. Còn vé, đường đi và phát sinh chưa xác minh. Không báo đủ tiền. Kiểm tra trước gửi và trong API với giờ địa phương, ngày hợp lệ và khoảng không chồng. Máy chủ chỉ nhận lịch. So ước tính trên máy, không gửi giờ mong muốn hoặc tiền, không mời 4 người. Tạo một lần, đọc lại phiên bản 1, lặp yêu cầu cùng ID, API từ chối ba lịch sai với 422.

Giữ tối đa 12 hoạt động cho bản nháp thử. Bỏ VITE_TRIPMATE_AGENDA khi build bằng giá trị off và ngừng bật TRIPMATE_MANUAL_AGENDA sau khi xử lý yêu cầu chờ. Cờ máy chủ chỉ bật trong demo. Lịch đã tạo dùng cấu trúc hoạt động cũ. Không migration.

### Các phương án R02 còn lại

| Nhu cầu | Cách kiểm tra bằng tay | Rủi ro cần giải quyết nếu cân nhắc tự động hóa |
|---|---|---|
| Đọc hóa đơn | Nhập số tiền, người trả, phần chia, so tổng với sổ. Xem các ca finance, split và deposit trong M2. | Số thập phân, dòng hoàn tiền, lộ thông tin. Không chi hoặc quyết toán từ bản nhận dạng. |
| Lấy địa điểm | Dán hai dạng link được hỗ trợ và kiểm lại ghim. Xem maplink trong M3. | Link chuyển hướng và trùng tên. Không gửi link riêng sang nhà cung cấp. |
| Tóm tắt ý kiến | Đọc đề xuất, phiếu và người chưa trả lời trước khi chốt. Xem rounds và together trong M2. | Bỏ sót ý kiến thiểu số. Chỉ kết quả chốt trên máy chủ có hiệu lực. |
| Phương án mưa | Mở Hôm nay, kiểm tra mốc khởi hành và chọn phương án tay. Xem phases. | Chưa có nguồn dự báo. Không tự dời lịch hay khẳng định đã đặt chỗ. |
| Cẩm nang và tổng kết | Duyệt lại từng mục, loại thông tin riêng và chỉ dùng ảnh được phép. Xem remix và recap trong M3. | Trích nhầm chi phí hoặc ảnh hết quyền. Chặn khi nguồn thay đổi. |

Không đánh giá độ chính xác của mô hình. Không có mô hình, OCR, dịch vụ AI hay dự báo mới được bật.

Bản d409e9c5 qua lint, typecheck, build, [129 web + 8 môi trường + 85 API, đồng bộ token](manualplan/tests.txt). Các ca trình duyệt ghi riêng. Chuyển sang kiểm tra tích hợp M5, chưa kết luận đạt hết P1.
