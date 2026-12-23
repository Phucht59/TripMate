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

## Đo trong lúc bàn phím mở

[Kiểm sau 800 ms](early.json) vẫn bắt gặp lúc vùng nhìn đã đổi còn thuộc tính bàn phím của trang đang là false, nút chưa cuộn lên. Có thể tái hiện tình trạng che tạm thời trên máy ảo. [Lần lấy mẫu tiếp theo](no-reader.json) ghi được thay đổi từ 552 xuống 394 px trong 420 ms sau mẫu đầu. Số này chỉ mô tả một lượt. Bộ thử lưu các thay đổi theo sáu trường trong loginTimeline gồm thời gian kể từ mẫu đầu (ms), chiều cao bố cục, chiều cao nhìn thấy, mép trên vùng nhìn, mép dưới nút và trạng thái bàn phím của trang. Lấy mẫu khoảng 100 ms, có thể thưa hơn khi máy bận. Sau lấy mẫu vẫn yêu cầu cả ô mật khẩu và nút nằm trọn trong vùng nhìn, bàn phím đang mở và thao tác chạm đăng nhập thành công.

## Thời gian khung hình

[Khoảng cách giữa các lần gọi requestAnimationFrame](no-reader.json), Chrome 124, bản build thử, máy ảo dựng hình bằng phần mềm trên Windows, HTTPS vòng lặp, dữ liệu demo, ngay sau tìm kiếm. Một lần mở, xoay ngang và xoay lại, đóng, lấy mẫu lúc đứng yên, hai lần mở và đóng khi đã tải, một lần bật giảm chuyển động bằng Playwright. Không ghi hình khi đang lấy mẫu. Có giao tiếp với bộ điều khiển trình duyệt và gọi getAnimations trong từng khung. Đơn vị ms, p95 theo thứ hạng làm tròn lên. Mẫu ngắn để phát hiện bất thường. Không dùng làm p75 người dùng, tốc độ khung hình vật lý hay so sánh giữa các loại máy.

| Bước | Số khoảng | Trung vị | p95 | Lớn nhất |
| --- | ---: | ---: | ---: | ---: |
| Mở đầu tiên | 29 | 16,7 | 33,4 | 266,6 |
| Đóng sau khi xoay | 37 | 16,7 | 66,6 | 83,3 |
| Đứng yên | 36 | 16,7 | 16,8 | 16,8 |
| Mở lại lần 1 | 32 | 16,7 | 66,7 | 83,3 |
| Đóng lần 1 | 27 | 16,7 | 66,7 | 100 |
| Mở lại lần 2 | 36 | 16,7 | 50 | 66,6 |
| Đóng lần 2 | 25 | 16,7 | 50 | 50,1 |
| Giảm chuyển động, mở | 45 | 16,7 | 33,4 | 33,5 |
| Giảm chuyển động, đóng | 20 | 16,7 | 16,7 | 16,8 |

Có cả transform và opacity trong 230 ms khi mở, 170 ms khi đóng. Không bắt gặp hiệu ứng nào khi bật giảm chuyển động. Escape trả tiêu điểm về nút tạo trong cả ba lượt lặp. Khoảng trống 266,6 ms vượt cả thời lượng thiết kế. Chưa tách được thời gian bận của máy ảo khỏi chi phí giao diện. Không kết luận luôn mượt hoặc đã kiểm đủ mọi chuyển động chỉ từ M23. Lượt đo này dừng sau đó do cây Android ghi checked=false ở nút Ăn uống khi TalkBack tắt.

## Đối chiếu trạng thái khi bật TalkBack · 10dc79c5

[Trước khi xử lý hộp quyền](prompt.json) có lượt không tìm được ô tiền khi Android hỏi lại về quyền thông báo. Chỉ dùng Back để bỏ qua yêu cầu đó. [Lượt cuối đạt](after.json), ứng dụng 92585c80. Gboard còn mở khi nhấn Đăng nhập. Ô mật khẩu ở 282–330 px, nút ở 346–394 px trong 405 px nhìn thấy. Xác thực 200 và vào được chuyến. Các bước sau không tràn ngang, không có lỗi JavaScript chưa bắt.

Cùng một biểu mẫu trên Chrome 124, trước khi bật TalkBack cả nút hạng mục và ô riêng tư đều có checkable=false trong bản trích xuất Android. Không dùng checked=false của trường hợp này để kết luận người dùng đã bỏ chọn. Bộ thử kiểm vai trò và trạng thái ở phía web trước, sau đó kiểm lại bằng Android trong phiên có TalkBack. Không thay đổi giá trị giữa hai lần đo.

- [Ăn uống](last-food.png) có viền xanh và chữ “On.”. Android trả về sáu ToggleButton và chỉ Ăn uống có checked=true.
- [Chỉ mình tôi](last-private.png) có chữ “not checked.” và CheckBox có checked=false.
- Trường EditText có giá trị 125.000 và nút Button mang tên Lưu khoản chi. Không lưu dữ liệu.

Đây là bằng chứng về tên, trạng thái và tiêu điểm trong bài thử. Không có bản thu giọng nói hay chứng nhận WCAG. Máy ảo, Auth và Firestore đã tắt sau khi kiểm tra. Bộ chạy thường kiểm các bước web và thông tin cơ bản của Android. Phải bật tùy chọn TalkBack ở trên để có thêm readerControls và categoryStates.
