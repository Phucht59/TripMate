# Giữ bộ lọc chi phí trong tầm nhìn

23/12/2026 · D03.05 và F06. Tài khoản chủ mở Chi phí trên chuyến thử có sẵn. Dùng Tab từ “Tất cả” sang phải tới “Khác”, rồi Shift+Tab quay về. Không nhấn Enter trong khi di chuyển.

## Tình huống lỗi

Ở chiều rộng 350 px, khi tới “Vé tham quan”, [ảnh trước sửa](before-edge-350-100-4.png) chỉ hiện chữ “Vé”. Trong 99 px chiều rộng nút, 80 px bị cắt bởi khung cuộn. Ở chiều rộng 320 px và cỡ chữ gốc 150%, [nút bị cắt 89 px](before-edge-320-150-4.png). Trở ngược còn có lúc mất 87 px bên trái. [Dữ liệu trước sửa](before-result.json) ghi nhận 5 trong 24 lượt bị cắt trên Edge. Nút vẫn có tên và nhận được phím.

Trước đó [kiểm tra bằng phím qua năm trang](initial.json) vẫn đạt ở tất cả 274 lượt theo tiêu chí có ít nhất một điểm nhìn thấy trong chín điểm lấy mẫu. Với “Vé tham quan” chỉ 3 điểm nhìn thấy. Việc đọc tên từ cây trợ năng và thấy một phần nút chưa chứng minh đọc được nhãn trên màn hình. Do vậy có thêm phép kiểm tra riêng với cả hai cạnh của từng nút.

## Cách sửa

Mã ứng dụng 2c250372 cuộn theo nút đang nhận tiêu điểm bàn phím, kể cả khi khung đổi kích thước. Khi sử dụng bàn phím, tạm bỏ cơ chế tự dừng ở đầu mục gần nhất trên thanh lọc. Không tự áp dụng bộ lọc khi Tab. Khi không có tiêu điểm bàn phím trong thanh, bộ lọc đang áp dụng vẫn được ưu tiên khi đổi ngôn ngữ hoặc đặt lại từ bên ngoài.

## Cách thử lại

Từ src trên máy Windows đã chuẩn bị như [hướng dẫn M5](../README.md), dùng các trình duyệt cài cục bộ và hai bộ giả lập Auth, Firestore. Chạy lần lượt.

```powershell
./scripts/check-m1.ps1 -Case tab-path
./scripts/check-m1.ps1 -Case ledger
```

Bài tab-path đo tọa độ từng nút so với hai cạnh thanh lọc sau 125 ms, cho phép làm tròn 1 px, kiểm nút cao ít nhất 44 px, có tiêu điểm bàn phím và “Tất cả” vẫn đang áp dụng. Mỗi tổ hợp đi sáu bước tới và sáu bước ngược. Chế độ tối, giảm chuyển động. Thay cỡ chữ gốc của tài liệu bằng CSS cho ca 150%. Không đổi cấu hình hệ điều hành.

## Kiểm tra kết nối và vùng bấm

[Lượt đầu sau sửa](first.json) qua 96 lượt đổi tiêu điểm nhưng không qua điều kiện không có lỗi trang. WebKit báo năm lỗi “Fetch API cannot load http”. Lượt này tải trang qua HTTPS trong khi bộ nghe Firestore dùng địa chỉ HTTP của bộ giả lập. Không kết luận từng URL từ chuỗi lỗi rút gọn. [Ảnh ban đầu](first.png) cũng cho thấy viền đã vào trong thanh nhưng rất sát chữ.

Mã 1b87c6a0 thêm khoảng đệm cho nút và nâng vùng bấm danh mục cùng nút thao tác từng khoản lên ít nhất 44 × 44 CSS px. Kịch bản kiểm tra dùng lại đường dẫn Listen qua HTTPS cùng nguồn của máy chủ thử, chỉ chuyển tới Firestore Emulator cục bộ. Kiểm mã phản hồi và nguồn của Listen, không lưu tham số, nội dung tài liệu hoặc thông tin đăng nhập.

Trong ca Tab theo trang trên Edge, đi từ liên kết bỏ qua điều hướng vào nội dung chính rồi Tab tối đa 32 lần, dừng sau khi ra khỏi nội dung chính. Chạy ở 350 × 680 và 1440 × 900 trên Khám phá, Hồ Xuân Hương, lịch, Hôm nay và Chi phí. Với mỗi lần dừng, đọc vai trò và kiểm tra có tên trong cây trợ năng của trình duyệt. Không lưu tên, chỉ lưu trạng thái có tên hay không. Chín điểm lấy mẫu theo lưới ở 15%, 50%, 85% chiều rộng và chiều cao của vùng bấm, giúp phát hiện đối tượng bị che hoàn toàn. Một phần của ảnh có thể chứa một nút hành động khác. Không ngoại suy kết quả sang các bước ngoài mẫu. Không ghi nhận đây là thử nghe bằng Narrator, thử bàn phím ảo hay điện thoại vật lý.

## Kết quả ở bản 1b87c6a0

Kịch bản 4782a396, [dữ liệu sau sửa](result.json). Cả 96 lượt đều giữ nút trong thanh, đủ vùng bấm, còn viền bàn phím theo trạng thái trình duyệt và chưa đổi bộ lọc. Hai mươi phản hồi Listen quan sát được cùng nguồn, mã 200, không ghi nhận lỗi trang. Các phản hồi này không đại diện số listener đồng thời hoặc số lần tính phí.

| Trình duyệt trên Windows | 350 px, chữ 100% | 320 px, chữ 150% |
|---|---:|---:|
| Edge | [12/12](edge-350-100-4.png) | [12/12](edge-320-150-4.png) |
| Chrome | [12/12](chrome-350-100-4.png) | 12/12 |
| Firefox | 12/12 | [12/12](firefox-320-150-4-back.png) |
| WebKit | 12/12 | [12/12](webkit-320-150-4-back.png) |

Trên Edge, cả mười tổ hợp trang và kích thước đi được từ liên kết bỏ qua điều hướng vào nội dung chính. Cây trợ năng cho biết có tên ở 145 lượt nút, 100 liên kết, 25 nút mở chi tiết, hai ô tìm và hai ô nhập. Tổng 274 lần dừng, tính cả nút đầu tiên khi ra khỏi nội dung chính nếu có. Tám lần tới nút thao tác từng khoản cho kích thước 44 × 44 px, trước sửa là 36 × 36 px. Không dùng số lượt dừng để kết luận tất cả thành phần trên mọi trang đều đạt WCAG.

[Đối chiếu sổ](ledger.json) trên Edge dùng lại bản dựng của tab-path với giả lập mới. Trong 21 dòng riêng, hiện tổng 145.000 ₫ khớp máy chủ ngay từ trang đầu. Lọc “Khác” rồi tải thêm có 20.000 ₫. Chọn “Tất cả” lại thấy 145.000 ₫. Chủ chuyến không thấy dòng riêng của người khác. Hai phiên xử lý cùng khoản chỉ ghi một lần. Ca ledger dùng quy trình tương thích cũ, không thay kết quả thử hai bên ở [hồ sơ quỹ](../finance-reads/README.md).
