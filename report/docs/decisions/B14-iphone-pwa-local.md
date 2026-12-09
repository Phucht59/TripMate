# B14 · Pilot iPhone trên HTTPS LAN

Branch `codex/tripmate-b14` bắt đầu tại `9a0bd89ccefd18540389df2d846245de5dd555e5`. Build B14 dùng entrypoint riêng và một hành trình giả lập hai ngày tại Lumen Harbor. Today đọc kế hoạch và địa chỉ được phép. Trips sửa tên hoạt động bằng editor hiện có. Explore và Community vẫn có trong điều hướng và hiển thị trạng thái của bản local. Nhãn **Local only** áp dụng cả khi Wi-Fi có mạng. Giao diện xác nhận **Saved on this device** sau khi IndexedDB hoàn tất transaction.

Build chỉ tải tài nguyên từ origin LAN của laptop. Dart không khởi tạo Firebase. Service worker cache app shell và tài nguyên đúng build, dùng Cache Storage riêng cho mỗi phiên bản và chờ phiên trước đóng trước khi kích hoạt phiên mới. IndexedDB lưu chuyến đi, revision và receipt cho từng lần sửa trong một transaction. Gửi lại operation ID cùng payload trả revision đã lưu, payload đổi hoặc base cũ bị chặn. Mở lại và khôi phục kết nối dùng cùng dữ liệu local.

## Chạy trên laptop

Nạp toolchain đã pin ở PowerShell rồi chạy từ thư mục gốc.

```powershell
. .\.local\activate.ps1
.\scripts\build-b14.ps1
.\scripts\serve-b14.ps1
```

Server công bố một URL HTTPS và một URL tải chứng chỉ. Mặc định chọn IPv4 của adapter có default gateway duy nhất. Nếu laptop có nhiều adapter, dùng `-Address <IPv4 Wi-Fi của laptop>`. Server chỉ bind IP đã chọn và phục vụ thiết bị trong cùng subnet. Cổng 8742 phục vụ duy nhất file chứng chỉ public. Cổng 8743 phục vụ build tĩnh qua TLS. Chứng chỉ server có IP SAN đúng địa chỉ đó. Khóa riêng được lưu trong thư mục người dùng Windows. Chứng chỉ server có hiệu lực 21 ngày.

Giữ laptop và iPhone trên cùng Wi-Fi tin cậy. `127.0.0.1` trên iPhone trỏ về chính iPhone. Nếu IP laptop đổi, URL và origin mới có bộ nhớ riêng. Kiểm tra lại IP, Wi-Fi isolation và firewall khi Safari báo không kết nối được. Phiên LAN hiện tại có thể dừng bằng Ctrl+C nếu mở trực tiếp trong PowerShell.

## Thao tác trên iPhone thật

1. Trong Safari, tải URL chứng chỉ từ laptop. Mở **Settings → General → VPN & Device Management** hoặc mục **Profile Downloaded** để cài profile. Trong **Settings → General → About → Certificate Trust Settings**, bật trust cho chứng chỉ có tên **TripMate B14 Local CA** kèm IP laptop. Mở URL HTTPS từ laptop và kiểm tra Safari tải trang bình thường. [Apple · Tin cậy chứng chỉ cài thủ công](https://support.apple.com/en-us/102390)
2. Trong Safari, chọn **Share → Add to Home Screen → Open as Web App** rồi mở biểu tượng TripMate. Bấm **Prepare demo trip** trong chính cửa sổ Home Screen. Khi Today và nhãn **Local only** xuất hiện, cả cache shell và dữ liệu trip đã được ghi. Home Screen có bộ nhớ riêng với Safari. [Apple · Thêm website vào Home Screen](https://support.apple.com/en-us/guide/iphone/iph42ab2f3a7/ios) · [Apple Developer · Bộ nhớ của web app](https://developer.apple.com/videos/play/wwdc2023/10120/)
3. Mở **Today → Walk the quay** và đọc địa chỉ **12 Fictional Signal Lane**. Bật Airplane Mode, tắt cả Wi-Fi, rồi mở **Trips → Lumen Harbor demo**. Kiểm tra ngày 1 và ngày 2. Đổi tên hoạt động ở ngày 1, chọn **Apply to draft → Save changes**, và ghi lại **Local revision 2**. Kiểm tra bàn phím, nút lưu, thanh tab và vùng home indicator khi thao tác.
4. Vuốt tắt hẳn TripMate trong app switcher và mở lại từ Home Screen khi thiết bị vẫn offline. Lặp kiểm tra Today, hai ngày, địa chỉ và tên đã lưu. Tắt Airplane Mode, nối lại Wi-Fi và kiểm tra revision vẫn là 2. Ghi phiên bản iOS cùng kết quả từng bước. Để kiểm tra trực tiếp điều kiện laptop off, tạm tắt laptop sau khi prepare và trước khi cold launch.
5. Khi kết thúc pilot, xóa biểu tượng thử nghiệm và profile CA thử nghiệm khỏi iPhone nếu không còn dùng. Nếu iOS dọn website data, mở lại origin qua HTTPS và bấm **Prepare demo trip** để tạo chuyến mẫu mới. [WebKit · Storage và eviction](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Kiểm thử và phạm vi nghiệm thu

`scripts/verify-b14.ps1` chạy Flutter tests và Chromium mobile 390 px trên HTTPS loopback. Browser test tắt listener, sửa dữ liệu, đóng hẳn browser rồi mở lại profile khi listener vẫn tắt. Reconnect kiểm tra revision và điều hướng. Kết quả và ảnh màn hình thử nghiệm nằm ở `docs/evidence/b14-*/` trên máy chạy.

Các kịch bản B14-L1–L5 chỉ mô tả pilot tổng hợp local. Chúng là bằng chứng một phần cho các luồng liên quan đến AS-20, AS-21 và UAT-06/07/08/11. Cả 128 mục trong manifest giữ `NOT_RUN`. EG-05, UAT-07 và SUAT-08 cần cold launch trên iPhone thật. Thử nghiệm dùng một hồ sơ synthetic, lưu thay đổi đã bấm Save trong origin. Độ bền khi iOS giải phóng bộ nhớ, bàn phím Safari và hành vi Home Screen cần kiểm chứng trên thiết bị.

Pilot chưa nhận dữ liệu cá nhân thật hay prepared grant trên web. Cloud admission và D09 `INCOMPLETE` theo hồ sơ B13G. Mọi lượt cloud tiếp theo cần phê duyệt riêng. [Hồ sơ B13G](B13G-live-pilot-closeout.md)
