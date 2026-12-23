# TripMate trên trình giả lập Android

Ngày 23/12/2026 · D03, F06 · Bản web 1b87c6a0. Phạm vi thử trên máy ảo theo chỉ dẫn của chủ sản phẩm. Dữ liệu ứng dụng dùng Auth và Firestore Emulator trong dự án demo-tripmate-foundation. Không sử dụng điện thoại cá nhân, tài khoản thật hoặc dịch vụ tính phí.

## Môi trường

Máy ảo QA có sẵn TripMate_Pixel_API35 trên Windows, Android 15, Chrome 124.0.6367.219, Gboard, màn hình mô phỏng 1080 × 2400, 420 dpi. Cửa sổ trình duyệt có thanh địa chỉ và vùng điều hướng Android. Playwright kết nối với Chrome của máy ảo, không đặt kích thước trang. Xoay màn hình bằng cài đặt của Android. Bàn phím gốc được kiểm bằng trạng thái input_method và vùng nhìn của trình duyệt. Lệnh nhập văn bản qua Android không kiểm việc chạm chính xác từng phím hay bộ gõ tiếng Việt.

Máy ảo chạy chỉ đọc, không lưu snapshot, không âm thanh, không có DNS Internet. Chrome nhận trang qua cổng vòng lặp 4173 nối tới máy chủ thử cùng máy bằng adb reverse. Dòng “No internet connection” trong ảnh là thông báo của hệ điều hành. Trang vẫn kết nối được máy chủ thử. Dùng chứng chỉ ngắn hạn của bộ chạy. Chính sách của máy chủ thử giới hạn kết nối của trang về cùng nguồn.

## Lượt đầu

[Bản ghi ban đầu](initial.json). Bàn phím cho tìm kiếm giảm chiều cao nhìn thấy từ 765 xuống 453 CSS px, nhập “da lat”, đóng bằng nút Back vẫn giữ nội dung. Ghi nhanh khoản chi có 449 px khi bàn phím số mở. Đóng bàn phím giữ giá trị 125.000 ₫. Lượt này còn hộp nhắc của Chrome về lưu mật khẩu và dịch trang che phần trên của một số ảnh. Không chọn lưu hoặc dịch.

## Tái lập môi trường

Dùng Pixel thử có sẵn trong src/.local/android-qa/avd, thuộc máy phát triển. Thư mục này không nằm trong Git. Cần Android SDK, hệ thống google_apis x86_64 API 35 có Chrome, Gboard và TalkBack, cùng điều kiện của [bản thử M5](../README.md). Nếu tạo lại AVD thì dùng tên TripMate_Pixel_API35, 1080 × 2400, 420 dpi, bàn phím vật lý tắt. Chỉ dùng AVD QA không tài khoản cá nhân. Cổng 5584 và 4173 phải dành riêng cho bài thử. Không kết nối thiết bị thật.

Trong PowerShell từ src, dùng hai bước sau để mở máy ảo không cửa sổ và kiểm tra máy đã khởi động. Chờ getprop trả 1.

```powershell
$env:ANDROID_AVD_HOME=(Resolve-Path .local/android-qa/avd).Path
$env:Path="$env:ANDROID_HOME/platform-tools;$env:ANDROID_HOME/emulator;"+$env:Path
Start-Process -FilePath "$env:ANDROID_HOME/emulator/emulator.exe" -ArgumentList '-avd TripMate_Pixel_API35 -port 5584 -no-window -no-audio -no-boot-anim -read-only -no-snapshot -gpu swiftshader_indirect -dns-server 127.0.0.1 -no-metrics' -WindowStyle Hidden
adb.exe -s emulator-5584 shell getprop sys.boot_completed
```

Chạy `./scripts/check-m1.ps1 -Case pixel`. Kết quả ở src/.local/m1/pixel. Kịch bản bỏ dữ liệu xác thực của riêng nguồn HTTPS 127.0.0.1:4173 trong phiên thử Android trước mỗi lần đăng nhập. Các thao tác không ghi khoản chi. Không in thông tin đăng nhập. Khi đã xong toàn bộ ca thử, tắt máy ảo QA bằng `adb.exe -s emulator-5584 emu kill`.

## Các bước trên Chrome Android

Mã bộ chạy 6bd1d322. Sau [lần hai](second.json) và [lần ba](submit.json) hết thời gian ở đăng nhập, lượt thứ tư [ghi được vị trí nút](result.json). Bàn phím chỉ để lại 419 px, nút Đăng nhập ở 504–552 px. Đóng bàn phím bằng Back rồi chạm nút trả 200. Không chụp màn hình biểu mẫu đăng nhập. Chín mốc sau đó đều không tràn ngang và không phát sinh lỗi JavaScript chưa bắt. Bốn phản hồi Listen quan sát được đều trả 200 qua cùng nguồn.

| Thao tác | Quan sát |
| --- | --- |
| [Tìm “da lat”](search.png) rồi [đóng Gboard](results.png) | Nội dung tìm vẫn còn. Vùng nhìn từ 765 xuống 453 rồi trở lại 765 px. Có kết quả Hồ Xuân Hương trong danh sách. |
| [Mở Tạo nhanh](create.png), [xoay ngang](wide.png), [trở về dọc](portrait.png) | Bốn dòng, cao ít nhất 52 / 44 / 52 px. Khoảng cách tới nút mở là 10 / 4 / 10 px. Không cắt bảng khi vùng nhìn chỉ còn 866 × 287 px. |
| [Đi bằng Tab](category.png) | Bắt đầu ở nút đầu. Sau bốn lần Tab, Vé tham quan nằm trọn trong thanh, kích thước 111 × 44 px. Tiêu điểm không tự đổi bộ lọc. |
| [Gõ 125000](amount.png), [đóng bàn phím](retained.png) | Gboard số để lại 449 px. Tâm ô tiền và tâm nút Lưu nhận được thao tác. Mép dưới nút cách bàn phím 11 px. Giá trị còn nguyên sau Back. Không nhấn Lưu. Phép thử ghi thực sự trên dữ liệu demo ở [bộ kiểm sổ](../tab-path/ledger.json). |

## Trình đọc màn hình Android

Trong cùng lượt thứ tư, đã bật TalkBack 15.0.0.639625893 của Android, bỏ qua hộp hỏi quyền thông báo bằng Back, dùng Tab trên Android. Viền xanh và chữ của TalkBack lần lượt ghi được ở [Di chuyển](reader-tab.png), [Ăn uống](reader-food.png), [Chỉ mình tôi](reader-private.png) và [Lưu khoản chi](reader-save.png). Ảnh thứ ba hiện “not checked.” theo ngôn ngữ hệ thống. Chữ hiển thị theo từng đoạn, không đủ để xác nhận toàn bộ câu đọc. Chuyển Tab sau Lưu đi qua thanh địa chỉ Chrome rồi quay về biểu mẫu. Không kích hoạt nút Lưu hoặc cấp quyền thông báo. Không nghe âm thanh, không suy ra chất lượng giọng Việt, VoiceOver hoặc trải nghiệm người dùng thực từ bốn ảnh.

Để lặp lại, trên máy ảo thử mở phần cài đặt TalkBack, Advanced settings → Developer settings → Display speech output. Đặt `$env:TRIPMATE_QA_TALKBACK='1'` trước khi chạy ca pixel. Phần thủ công có tối đa khoảng 180 giây từ ảnh talkback-start. Thử phím Tab, quan sát vị trí và chữ, lưu ảnh nếu cần. Có thể kết thúc sớm từ src bằng `Set-Content .local/m1/pixel/finish.txt done`. Bỏ biến môi trường sau thử. Bộ chạy yêu cầu máy ảo chưa bật dịch vụ trợ năng trước khi thử. Sau lượt này đã xác minh dịch vụ trợ năng trở về null và cờ kích hoạt về 0, không còn ánh xạ adb reverse.

## Giữ nút Đăng nhập trong tầm chạm · 92585c80

Đã tái hiện lỗi với cả cách cuộn tới phần tử gần nhất. [Phép thử không đạt](nearest.json) đo vùng cao 405 px nhưng nút vẫn kết thúc ở 552 px. Màn hình tài khoản nay chừa khoảng cuộn bằng phần bàn phím che. Khi ô mật khẩu nhận tiêu điểm hoặc vùng nhìn đổi chiều cao, chỉ cuộn đủ để đưa nút lên. Trên màn hình quá thấp, ưu tiên giữ ô mật khẩu. Không xử lý trong khi người dùng cuộn trang hay đang phóng to. Tháo trình nghe khi rời màn hình.

[Lần đầu sau sửa](first-controls.json) đo cuộn 158 px, vẫn có tiêu điểm tại ô mật khẩu ở 282–330 px và nút ở 346–394 px. Chạm ngay trong khi Gboard còn mở, xác thực trả 200 và mở được danh sách chuyến. Kết quả tổng của lượt này là FAIL ở bước kiểm cây trợ năng sau khi nhập tiền. Phép kiểm yêu cầu đồng thời checkable và checked của nút bật tắt đều là true. Cần đối chiếu trực tiếp từng thuộc tính của Android với loại điều khiển.
