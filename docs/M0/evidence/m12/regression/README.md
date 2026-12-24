# Kiểm lại T01–T26 trên nhánh Tripmate_beta2

Bộ [check-m12-regression.ps1](../../../../../src/scripts/check-m12-regression.ps1) ở 3a0c677a ánh xạ 26 hành trình gốc sang 54 ca độc lập và chạy từng ca đúng một lần trong mỗi lượt. Một ca có thể phục vụ nhiều hành trình. Mỗi lần chạy có phiên Auth và Firestore Emulator riêng. Dùng tài khoản thử và kho ảnh cục bộ. Không dùng tài khoản của chủ sản phẩm.

## Bằng chứng theo lượt

[Lượt đầu](first.json) từ 9d0c4792 đến 63363cd9, kết thúc với 47 ca qua và bảy ca cần xử lý. Trường ref là HEAD khi khởi chạy từng ca. Trường localChanges ghi nhận thay đổi cục bộ trong mã theo dõi tại thời điểm bắt đầu. Trong lượt này vẫn có chỉnh sửa ở thư mục làm việc. Không diễn giải thành một bản build duy nhất. Các tệp JSON theo tên ca là phần checks từ kết quả chạy, không lưu nhật ký đăng nhập và yêu cầu HTTP thô.

| Ca | Điều đã quan sát | Cách xử lý |
|---|---|---|
| community | Mở bài đầu lưới nằm ở Đà Lạt, khác bài ảnh Hội An cần kiểm | Chọn đúng ID bài ảnh, đọc trong ngữ cảnh nơi rồi bấm Thảo luận tới bài đầy đủ |
| navigation | [Tràn ngang 9 px](navigation-before.json) ở 320 px, tiếng Anh, chữ 200% | Thu khoảng cách ở khung hẹp và cho phép ngắt từ trên thẻ Chuyện hôm nay. Đo thêm chiều rộng thẻ |
| live | Mỗi 90 giây hai nơi cùng kiểm lại quyền của một ấn bản | Hộp sao chép dùng lần kiểm của trang đọc. Hộp mở từ thẻ hoặc bài viết giữ cơ chế kiểm độc lập |
| shelf | Tìm nút Lưu trong phần giới thiệu đã thay đổi | Chọn đúng nút lưu địa điểm theo đối tượng, vẫn kiểm ba tab, số lượt đọc, hoàn tác và xung đột |
| faults | Dữ liệu ảnh nhỏ vẫn tải được khi ảnh gốc bị chặn | Chặn cả hai phiên bản, kiểm tên hai tệp bị lỗi, khôi phục nguồn, bản đồ và luồng Back |
| phases | Có hai ô nhập thay vì một ô | Tìm ô thời gian theo nhãn để kiểm độ trễ, mất mạng và giới hạn số phút |
| deposit | Ghi lại khoản cọc cùng số tiền của cùng hoạt động bị từ chối 409 sau khi hoàn | Kiểm cảnh báo và số dư trước, xác nhận cọc khác rồi kiểm lại biên nhận và cuộc đua hoàn hoặc dùng cọc |

## Đối chiếu kết quả đã chạy

- **M12-J07** · [Năm người bỏ phiếu](rounds.json) theo ba địa điểm lấy từ bài, cẩm nang và nơi đã lưu. [Nguồn đề xuất](places.png). Hòa 2–2–1. Khi hết hạn, đổi phiếu trả 409. Thiếu lý do trả 422. Hai phiên chốt hai nơi khác nhau nhận 200 và 409, phiên bản chuyến tăng một lần, lịch sử một kết quả. Vòng sáu người có một người không phản hồi. Phiếu cá nhân không xuất hiện ở phiên khác. Mở lại và chuyển chủ chuyến có lịch sử riêng.
- **M12-J08** · [Thành viên](members.json) kiểm lời mời 48 giờ, hai lượt chấp nhận chỉ có một quyền mới. Vai trò chỉnh sửa được thu ngay. Rời chuyến vẫn ở trong hội thoại và rời hội thoại vẫn ở trong chuyến. [Quỹ](fund.json), [phân quyền và thay đổi người tham gia](finance.json), [ý tưởng nhóm](ideas.json).
- **M12-J09–J12** · [Ràng buộc ngày](constraints.json), [chặng](routecheck.json), [đổi ngày](midnight.json), [hai tài khoản](together.json) và [mạng yếu](offline.json). Hai lần thử chỉ một dòng chi. Khi quyền bị thu thì số lệnh gửi từ hàng chờ bằng 0. Kiểm hết hạn, đổi người dùng, bộ nhớ đầy và xác nhận lại phiên bản.
- **M12-J13–J14** · [Chia chi phí và phát hiện trùng hai chiều](split.json), [cảnh báo chia nâng cao](split-warning.png), [đối soát](finance.json) và [phạm vi sau khi tự rời](mine.json). Mã token trong báo cáo là tên phép kiểm HTTP 409, không lưu giá trị xác thực. Người nhận tranh chấp không đổi số dư. Xác nhận đồng thời có một lần thành công. Chỉ người trả hủy trước xác nhận. Hai lần gửi sau mất phản hồi giữ một mã thao tác. Thử người bị gỡ, bị chặn và Viewer qua URL riêng.
- **M12-J15–J16** · [Đồng thuận](consent.json), [sao chép](remix.json), [chọn một điểm](one.png), [thu hồi](access.json). Thử cả một ngày và cả chuyến. Hai yêu cầu cùng thao tác chỉ sinh một chuyến. Thu hồi trước xác nhận trả 404. Sau khi sao chép độc lập, chỉnh sửa còn nguyên, liên kết nguồn và thông tin tác giả bị gỡ.

## Chạy lại từ gốc repo

```powershell
pwsh -NoProfile -File .\src\scripts\check-m12-regression.ps1
pwsh -NoProfile -File .\src\scripts\check-m12-journeys.ps1
```

Đợi từng lệnh kết thúc. Để kiểm tra riêng, chạy trong PowerShell bằng `& .\src\scripts\check-m12-regression.ps1 -Only navigation,live`. Các phiên thử mới ghi chỉ mục riêng trong src/.local, không ghi lên Firebase thật. Không chạy hai script dùng cùng cổng một lúc.

## Lượt xử lý bảy ca còn lại

[Lượt hai](retry.json) có sáu kết quả thành công. [Cộng đồng](community.json) từ chối ảnh bị rút và bài riêng bằng 404. [Kiểm lại quyền](live.json) dừng truy vấn khi bị từ chối. [Đã lưu](shelf.json) giữ lựa chọn mới hơn sau hoàn tác. [Lỗi từng nguồn](faults.json) phục hồi sau khi chặn cả hai cỡ ảnh. [Tiền cọc](deposit.json) trả 409 trước khi người dùng xác nhận, phát lại biên nhận đúng và chỉ một phiên được dùng cọc. Navigation đã hết tràn, sau đó có thêm chỉnh sửa ngắt dòng ở 225b1525.

Phases còn lỗi khi đọc ô giờ đang thu gọn sau tải lại. Ở d66fbbba mở lại đúng phần bằng giao diện. Ở f88299ac thêm giờ tải lịch và nút tải lại trên Hôm nay cùng kiểm tra giờ 07:40 tại Việt Nam. Các lượt đầu chỉ ghi HEAD và trạng thái thay đổi thư mục apps, services, packages, scripts khi bắt đầu mỗi ca. Từ e4c9a8e1 các lượt mới kiểm thêm firebase, package, lockfile và ghi lại cả khi kết thúc.

## Lượt kiểm tra sau chỉnh sửa

[Lượt ba](review.json) kiểm lại bốn ca, ba ca thành công gồm phases, navigation và split. Khi đối chiếu theo tên ca với lượt đầu và lượt hai, cả bảy lỗi của lượt đầu đều có lần chạy lại thành công.

- [Ba giai đoạn](phases.json) hiển thị [giờ tải lịch](active.png) theo giờ chuyến. Thử tải lại, bản tin mô phỏng không hợp lệ, nhập 15 phút, mất kết nối, tải lại cả trang và mở lại điều khiển ngày đi.
- [Điều hướng](navigation.json) thử ở 320 và 390 px, tiếng Việt và tiếng Anh. [Câu hỏi sau](wrapping-after.png) giữ cả dấu hỏi với chữ cuối ở mức 200%.
- [Chia tiền](split-review.json) xác minh hai chiều và giữ nguyên biên nhận. [Trước](quick-before.png) và [sau](quick-after.png) cùng độ rộng 350 px. Cảnh báo và ô xác nhận nằm trên nút gửi. Chuyển danh mục bỏ xác nhận trước.
- Offline được mở rộng thêm đặt chỗ cá nhân 81.000 đồng. API trả 404 khi đọc sổ chuẩn bị do kịch bản cũ tắt TRIPMATE_TEAM_IDEAS. Từ 38b1c2fb bật lại đúng cấu hình demo, xác nhận khả năng chuẩn bị trước khi chạy. Từ 0effacc8 một khoản chờ cần xác nhận sẽ hiện Cần xử lý. Mỗi khoản giữ trạng thái riêng theo phiên bản lịch, không tự gửi khi nối lại.

## Kết quả kiểm lại J12

[Ca ngoại tuyến](offline-final-run.json) bắt đầu ở d3c95008 và kết thúc thành công. [Kết quả](offline-final.json) và [cảnh báo trùng đặt chỗ](booking-review.png). Khi nối lại sau khi nhập 81.000 đồng, máy chủ trả 409. Bỏ khoản chờ giữ một dòng. Xác nhận khoản khác cho phép hai dòng. Gửi lại cùng lệnh trả đúng biên nhận. Mã vé không hiện. Tình huống mất phản hồi gửi hai lần và chỉ có một dòng. Khi bị thu quyền không gửi khoản chờ. Hết hạn hoặc đăng xuất thì khóa dữ liệu.

Đối chiếu theo tên ca ở bốn lượt cho thấy mỗi ca trong số 54 ca đều có ít nhất một kết quả thành công. Bản ghi lần đầu và các lỗi trước sửa vẫn được giữ. Các lượt có nhiều SHA và có thay đổi mã giữa các ca.
