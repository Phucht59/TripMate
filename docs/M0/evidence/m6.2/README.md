# M6.2 · Tìm và giữ đúng trải nghiệm

[Tiến độ](../PROGRESS-M12.md) · [Bản trên heytripmate.me](production.md)

## Phạm vi đã thử

- **F01** · 03c52827 tách cụm địa bàn với nhu cầu, giữ điều kiện đã chọn và gợi ý có nguồn. [11 truy vấn](intent/report.json) đều trả đúng đối tượng đầu tiên trên bộ thử trong lúc làm F04. Phản hồi cũ không ghi đè từ khóa mới. [Bữa sáng](intent/breakfast.png) · [Cà phê](intent/cafe.png). Gợi ý chưa có ghim dùng thẻ chữ, còn nhiều khoảng trống trên màn 390 px.
- **F02 và F03** · 96cb01fd xác nhận [lần ghé bổ sung](visits/repeat.png) bằng ID của lần trước trong phiên bản hiện hành. Chỉ một trong hai lệnh đồng thời thành công. Chuyến cũ nằm trong nhóm mở rộng. Tên và ngày hiện lại bên dưới [ô chọn](visits/destination.png) vì trình duyệt cắt chuỗi dài.
- **F04** · 5f4f1082 giữ ID gợi ý và lựa chọn [Tùng, Là Việt, cả hai hoặc chung](visits/options.png). Ghi chú cá nhân lưu dưới tài khoản, không vào lịch nhóm. Bản xuất nhóm ideas chỉ gồm ID và lời tự viết. [Hai tài khoản trên emulator](visits/report.json) kiểm tải lại, tách quyền, xuất riêng, giữ ý tưởng qua chuyến, gửi lại lệnh và tắt nguồn. Đã thử thêm Tùng vào chuyến. Lưu cả hai tạo hai mục cá nhân.

## Còn phải kiểm trước khi chốt mốc

Kiểm tra các đường thêm nhiều, chốt đề xuất và sao chép, thay đổi quyền giữa hai thao tác, bổ sung ghim sau khi lưu, tạo chuyến từ hai lựa chọn. Tiếp tục thử album cảm ứng và trợ năng. Chưa nghiệm thu đầy đủ F01–F04 hoặc J01–J18.

Bộ hồi quy trên cây làm việc trước khi bổ sung xuất ghi chú cho kết quả 141 web, 8 Node, 126 API và 9 Rules. Luồng tìm, lưu, lịch, hôm nay, chi phí và hai bộ M6 routes, after đều chạy qua. Sau khi bổ sung xuất ghi chú đã chạy lại visits, tạo OpenAPI, kiểm kiểu và lint. Các lượt độc lập không cộng thành một lần chạy trên cùng SHA.
