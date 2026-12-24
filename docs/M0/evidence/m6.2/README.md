# M6.2 · Tìm và giữ đúng trải nghiệm

[Tiến độ](../PROGRESS-M12.md) · [Bản trên heytripmate.me](production.md)

## Phạm vi đã thử

- **F01** · 03c52827 tách cụm địa bàn với nhu cầu, giữ điều kiện đã chọn và gợi ý có nguồn. [11 truy vấn](intent/report.json) đều trả đúng đối tượng đầu tiên trên bộ thử trong lúc làm F04. Phản hồi cũ không ghi đè từ khóa mới. [Bữa sáng](intent/breakfast.png) · [Cà phê](intent/cafe.png). Gợi ý chưa có ghim dùng thẻ chữ, còn nhiều khoảng trống trên màn 390 px.
- **F02 và F03** · 96cb01fd xác nhận [lần ghé bổ sung](visits/repeat.png) bằng ID của lần trước trong phiên bản hiện hành. Chỉ một trong hai lệnh đồng thời thành công. Chuyến cũ nằm trong nhóm mở rộng. Tên và ngày hiện lại bên dưới [ô chọn](visits/destination.png) vì trình duyệt cắt chuỗi dài.
- **F04** · 5f4f1082 giữ ID gợi ý và lựa chọn [Tùng, Là Việt, cả hai hoặc chung](visits/options.png). Ghi chú cá nhân lưu dưới tài khoản, không vào lịch nhóm. Bản xuất nhóm ideas chỉ gồm ID và lời tự viết. [Hai tài khoản trên emulator](visits/report.json) kiểm tải lại, tách quyền, xuất riêng, giữ ý tưởng qua chuyến, gửi lại lệnh và tắt nguồn. Đã thử thêm Tùng vào chuyến. Lưu cả hai tạo hai mục cá nhân.

## Còn phải kiểm trước khi chốt mốc

Kiểm tra các đường thêm nhiều, chốt đề xuất và sao chép, thay đổi quyền giữa hai thao tác, bổ sung ghim sau khi lưu, tạo chuyến từ hai lựa chọn. Tiếp tục thử album cảm ứng và trợ năng. Chưa nghiệm thu đầy đủ F01–F04 hoặc J01–J18.

Bộ hồi quy trên cây làm việc trước khi bổ sung xuất ghi chú cho kết quả 141 web, 8 Node, 126 API và 9 Rules. Luồng tìm, lưu, lịch, hôm nay, chi phí và hai bộ M6 routes, after đều chạy qua. Sau khi bổ sung xuất ghi chú đã chạy lại visits, tạo OpenAPI, kiểm kiểu và lint. Các lượt độc lập không cộng thành một lần chạy trên cùng SHA.

## Bổ sung trên máy sau phát hành · 5124b94a

- F02 · [Trước sửa](checks/before.json), chủ chuyến chốt một đề xuất cùng ID khi địa điểm đã có và máy chủ ghi lần thứ hai. [Sau sửa](checks/batch.json), máy chủ từ chối 409, lịch giữ một lần. Khi người sửa chuyển sang Viewer ngay trước lúc máy chủ nhận yêu cầu, trả 403 và ẩn đề xuất. Chủ chuyến chọn [lần ghé khác](checks/editor.png) mới được ghi. Gửi lại cùng nội dung và mã không tạo lần nữa. Thử chặn danh sách xác nhận thiếu, thừa và trùng ID từ cả bài và Đã lưu. Qua giao diện chọn hai nơi, một nơi đã có, xếp lần thứ ba vào ngày hai và thêm nơi mới vào Ý tưởng.
- F02/F03 · [Ca hai phiên](checks/saved.json) phát hiện giờ trong bản xem trước đi theo thứ tự nhập. Đã sắp xếp theo giờ. Sau khi mất mạng và bỏ lưu một nơi từ phiên thứ hai, gửi lại đúng mã được từ chối, bỏ mục không còn rồi chỉ thêm hai nơi mới. [Hồi quy đề xuất và ảnh](checks/ideas.json) qua ở lượt độc lập.
- F01/F04 · [Thẻ không có ảnh](checks/breakfast.png) không còn giữ tỷ lệ ảnh 3:2. [11 cụm từ](checks/compact.json) vẫn đạt vị trí đầu. [ID quán](checks/origin.json) nay tách theo địa điểm cha, đoạn và lựa chọn. Chọn cùng quán lần nữa cần xác nhận, không tự biến quán thành hồ.

Chạy lại với TRIPMATE_NEXT là decisions, intent, visits. Dùng check-m1.ps1 -Case saved và -Case ideas cho hai bộ hồi quy. Chưa phát hành các thay đổi tại mục này.

## Kiểm bổ sung M12

- [Chọn một](../m12/journeys/visits-pin.json), [chọn cả hai](../m12/journeys/visits-pair.json). 6f4282aa bổ sung secondEditorial tùy chọn trong yêu cầu tạo chuyến. Đối chiếu nguồn trước khi ghi. Hai tên độc lập cùng một lần xác nhận, một biên nhận, không cần nhập lại tên hay địa bàn. Không tự giả định giờ hoặc tọa độ. [Sau khi sửa vị trí ô chọn](../m12/journeys/pair-after.png).
- [Mở từ Đã lưu](../m12/journeys/saved-slot.json) và [chọn giờ sau bữa sáng](../m12/journeys/clash.png). [Hai phiên sửa cùng chuyến](checks/origin.json). Các ca visits-pin và visits-pair chạy trong check-m12-journeys.ps1. Nếu cần lùi, ẩn lối tạo hai quán trước khi trả API về bản cũ. Giữ nguyên hai hoạt động đã tạo.
