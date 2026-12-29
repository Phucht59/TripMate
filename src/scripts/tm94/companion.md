# Thử Companion trong môi trường tách biệt

Thư mục chạy là `src`. Dùng Node 24, PowerShell 7, Edge, JDK 21, Git và tar. Cần có mã web gốc `ce670ce83185d3f577765a71f942a0047b317a49` trong kho Git để kiểm tra ứng dụng cũ. Cài các gói từ hai tệp khóa của dự án nếu máy chưa có. Không đưa khóa dịch vụ hay tài khoản thật vào phiên này.

Cấu hình cho tên miền chính được mô tả trong [tài liệu vận hành](../../../docs/Van-hanh.md). Để kiểm tra thêm các màn chính trên điện thoại và máy tính, đặt `TRIPMATE_DALAT_ONLY=screens` cho một lượt chạy bộ `dalat`, rồi xóa giá trị này để chạy đầy đủ. Thêm `-WithCompanion` cho các bộ khác khi cần kiểm tra trong cùng giao diện, ví dụ `./scripts/tm94/check.ps1 -Suite profile -WithCompanion`.

## Thiết lập

```powershell
npm.cmd ci
npm.cmd --prefix firebase ci
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
$env:CI='true'
$env:TRIPMATE_TWO_PARTY_FINANCE='on'
$env:TRIPMATE_DALAT_ONLY=$null
./scripts/tm94/check.ps1 -Suite dalat
```

Bỏ qua hai lệnh cài nếu đã có đúng các gói. Nếu dùng JDK trong `.local/toolchains/jdk21`, `preview-m5.ps1` tự tìm nó. Khi chạy trực tiếp bộ hồi quy bên dưới cần có Java 21 trên PATH. Chỉ chạy từng bộ một vì dùng chung cổng. Bộ thử tạo tài khoản và chuyến tổng hợp trong dự án `demo-tripmate-foundation`, Auth 19829, Firestore 19830 và web HTTPS 4173 trên máy cục bộ. Trình thử từ chối địa chỉ khác. Không chạy bộ thử với một cơ sở dữ liệu cần giữ lại.

Trong phiên cục bộ, cờ Companion chỉ có hiệu lực khi đồng thời có đúng dự án giả lập, địa chỉ Auth giả lập và `VITE_TRIPMATE_COMPANION=on`. Máy chủ kiểm tra riêng môi trường và quyền mỗi người. Bộ dalat bật cờ này, dữ liệu ngoại tuyến và xác nhận tiền hai bên, tắt nhận diện ảnh. Không có mô hình bên ngoài. Ngày chuẩn ở [dữ liệu thử](./fixtures/companion.json) là 28/12/2026, 16 giờ 05 theo Asia/Ho_Chi_Minh. Hành trình chính đi ngày 02–03/01/2027. Kiểm tra hiệu lực quyền dùng ngày thực tại nơi đi và ngày kết thúc cố định trong tương lai. Các kịch bản New York và Tokyo tự đặt đồng hồ. Thời gian di chuyển, thời tiết và dữ liệu nguồn mâu thuẫn là đầu vào kiểm thử.

## Chạy từng phần

```powershell
$env:TRIPMATE_DALAT_ONLY='journey'
./scripts/tm94/check.ps1 -Suite dalat
Copy-Item .local/tm94/dalat/results.json .local/tm94/journey-proof.json
$env:TRIPMATE_DALAT_ONLY='C03-prepare'
./scripts/tm94/check.ps1 -Suite dalat -ReuseWeb
$env:TRIPMATE_DALAT_ONLY=$null
$env:TRIPMATE_TM94_FOCUS='reviews'
./scripts/tm94/check.ps1 -Suite admin
$env:TRIPMATE_TM94_FOCUS=$null
./scripts/tm94/check.ps1 -Suite speech
```

`-ReuseWeb` chỉ dùng ngay sau khi dựng đúng loại web và chưa sửa web hoặc cấu hình dựng. Mỗi lần chạy thay kết quả mới nhất tại `.local/tm94/<bộ>/results.json`. Giữ bản sao trước khi chạy lại. Đối chiếu mã kiểm tra, kích thước và các giá trị sau ghi với mã thoát của tiến trình. Một dòng chưa ghi trạng thái không đủ để kết luận khi tiến trình thất bại. Không đưa ảnh, hồ sơ trình duyệt hay tệp giả lập vào Git.

| Giá trị TRIPMATE_DALAT_ONLY | Điều cần kiểm tra |
|---|---|
| journey | Tìm da lat, lưu, tạo lịch, trùng giờ, thẻ thứ hai, báo trễ linh hoạt và có khóa, sổ riêng, ngoại tuyến. Đo vùng chạm của ghim và lưu, kiểm tra ô tiền hiện đủ số trước khi ghi. Gây lỗi đọc tùy chọn và thử lại ghi sau mất phản hồi. |
| finance | Ngân sách chưa rõ đơn vị, nháp đúng chuyến, bản cũ, CSV theo tiền tệ, chia dư, cọc và quyền. |
| daily | Ngày linh hoạt, nghỉ, chuẩn bị riêng, tuyến, phân việc, trợ giúp. |
| explore | Tên thật và tên khác, vị trí, so hai quán, nguồn giờ, Hôm nay. |
| community, library, social | Chạy riêng từng tên. Lùi bản, điều hướng, bảng tin và nguồn, bộ sưu tập, nhóm, múi giờ và vị trí ảnh. |
| sharing, stories | Chạy riêng từng tên. Tin chờ, giờ yên lặng, nháp, kho tin, đánh giá, kỷ niệm, cẩm nang. |
| load | C18. Đo tuần tự ở hai quy mô, sau đó đọc đồng thời với bốn vai trò. Kiểm tra quyền, ghi chú riêng, truy vấn và byte JSON. |
| effort | Cùng khoản 55k có ghi chú, so sánh với web gốc. Một cặp cho mỗi chiều rộng. |
| layout | Thử dự toán, dữ liệu nhập, bưu thiếp riêng, khôi phục và phóng to trang. |
| reading | Dự toán, tìm quanh mốc, so sánh, hành lý, nhắc việc và lựa chọn riêng. Kiểm tra vị trí quán khi lỗi ảnh, không tràn ngang, vùng chạm, tắt cá nhân hóa, lịch sử trong giờ yên lặng, độ rộng bảng sửa tuyến và phóng to chữ. |
| speech | Kiểm tra thông báo trợ năng với Companion bật, dùng giọng Việt cài trên Windows. |
| access | Thử phóng to 200% trong hồ sơ Edge tạm. Tiện ích cục bộ chỉ điều chỉnh độ phóng to trong hồ sơ này. |
| C19 | Tắt máy chủ Companion khi đang sửa và đọc lịch bằng web cũ lấy từ Git. |

Có thể chỉ định một mã đầu nhóm như A14, A25 hoặc C03-prepare trong [danh sách kiểm thử](./dalat.mjs). A17 ở bộ dalat kiểm tra phía người dùng. Bộ admin chạy riêng qua HTTPS localhost dùng hai nhân viên giả lập và khóa xác thực ảo. Bộ speech kiểm tra bàn phím và giọng đọc thử từ cây trợ năng Edge khi Companion tắt. Nghe tệp `.local/tm94/speech/reader.wav` và phân biệt với trình đọc màn hình hệ điều hành.

### Đọc số liệu C18

Mỗi phiên ở 1440 và 390 px đo 32 yêu cầu cho từng tổ hợp ba API và hai quy mô. Sau khi thêm đủ 100 bài, 20 điểm và bốn thành viên, mỗi đợt gửi đồng thời bốn yêu cầu từ bốn phiên đăng nhập tách biệt. Lặp tám lần cho từng API gồm bảng tin, lịch, thành viên và ghi chú riêng. Đo đến khi đọc xong JSON, gồm cả 404 theo quyền của Viewer ở hai API cuối. Kiểm tra vai trò ở từng phản hồi, chỉ chủ chuyến đọc được nội dung ghi chú đánh dấu. Kết quả không ghi nội dung hay thông tin đăng nhập.

Đọc trường `parallel` cạnh `before` và `after`. P95 tính từ thời gian của từng yêu cầu. Bộ đếm theo dõi cả đợt và quy đổi trên 1.000 yêu cầu, không coi việc hai người đọc cùng khóa là một lượt đọc thừa. `bytes` đo JSON sau khi mã hóa lại. Cả hai kích thước dùng API trên cùng máy, cỡ màn hình chỉ phân biệt phiên. Bài thử dùng bài chữ, không đo thời gian lên ảnh.

`keys` đã gồm cả khóa tìm thấy và khóa thiếu. `results` chỉ đếm số tài liệu trả về qua truy vấn. `emptyQueries` đếm truy vấn không trả về tài liệu, theo dõi riêng từng luồng kể cả khi có nhiều người đọc cùng lúc. Để ước tính, có thể giả định một đơn vị cho mỗi khóa, mỗi tài liệu qua truy vấn và mỗi truy vấn rỗng. Tổng này chưa tính mục chỉ mục, hạn mức miễn phí hay truyền tải. Đối chiếu đơn giá theo vùng của cơ sở dữ liệu trước khi quy đổi.

## Kiểm tra mã và hồi quy

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd --workspace services/api run openapi -- --check
npm.cmd --workspace services/api run build
git diff --check
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --only auth,firestore --project demo-tripmate-foundation --config firebase/afterglow-social-emulator.json "node scripts/tm94/verify-emulators.mjs && npm.cmd test"
```

## Dữ liệu và khôi phục

Không cần sửa hàng loạt chuyến cũ. Tùy chọn ngày nằm trong `beta2Accounts/{uid}/dayPreferences/{tripId}`. Bản ghi vắng mặt tương ứng chưa cấp quyền chuẩn bị. Phiên bản và phạm vi quyền được kiểm ở máy chủ. Trường nội bộ `prepareEpoch` thay đổi theo lần sửa lịch ngày hoặc múi giờ để quyền cũ không sống lại. Ý tưởng dự phòng chỉ tính trong bộ nhớ từ điểm đã lưu, còn quyền và chưa dùng. Chỉ khi người dùng mở và lưu mới dùng luồng ghi thông thường. Không có hàng đợi gửi tin hoặc sửa lịch tự động.

Khi cần lùi, ngừng cờ Companion ở máy chủ, tắt cờ khi dựng lại web hoặc dùng web đã kiểm chứng ce670ce8 với API tương thích. Đọc lại cùng chuyến, phiên bản, giờ khóa, ghi chú riêng và hai sổ. Không xóa bản ghi mới hoặc tự phát lại yêu cầu đang chờ. Nếu có mất nháp, trùng khoản, sai quyền hoặc đổi lịch không xác nhận thì dừng phát hành và lưu bằng chứng đã loại dữ liệu riêng. Việc tắt cờ chỉ tắt tính năng phụ thuộc cờ. Các sửa lỗi nền trong nhánh thử cần lùi đúng phiên bản mã khi muốn tắt hoàn toàn.


## Bàn phím Android và TalkBack

Mặc định bộ kiểm tra chỉ đối chiếu nhãn trong cây trợ năng. Để nghe TalkBack, khởi động riêng thiết bị thử bên dưới và bỏ đối số `-no-audio`. Không bật chuyển tiếp micrô. Chọn giọng tiếng Việt trên thiết bị thử và nghe câu mẫu trước. Đặt `$env:TRIPMATE_QA_TALKBACK='record'` trước khi chạy bộ Android. Trình thử ghi màn hình và âm thanh phát ra từ trình giả lập vào `.local/tm94/qa-avd/TripMate-voice.webm` sau đăng nhập với tài khoản tổng hợp. Nghe lại tên nút thêm, ô ghi chú riêng và thứ tự khi chuyển tiêu điểm. Kiểm tra ghi chú không bị đọc thành ghi chú chung. Bản ghi chỉ dành cho máy thử, không đưa vào Git. Hết lượt thử đặt `$env:TRIPMATE_QA_TALKBACK=$null`. Mã thoát 0 chưa chứng minh tệp có lời đọc hay phát âm đúng.

Bài thử Android là tùy chọn riêng. Cần SDK tại ANDROID_HOME, trình giả lập, Java, ảnh hệ thống Android 35 có Chrome, TalkBack và bàn phím. Trên máy đang thử, thiết bị riêng nằm dưới `.local/tm94/qa-avd`. Chỉ tạo thiết bị trống khi chưa có và cổng 5584 đang rảnh. Không dùng hồ sơ Android của người dùng. Không chạy chung với bộ giả lập Firebase khác.

```powershell
$env:ANDROID_AVD_HOME=(New-Item -ItemType Directory -Path '.local/tm94/qa-avd' -Force).FullName
$env:Path="$env:ANDROID_HOME/platform-tools;$env:ANDROID_HOME/emulator;"+$env:Path
if(!(Test-Path -LiteralPath "$env:ANDROID_AVD_HOME/TripMate_Pixel_API35.ini")){
  'no' | & "$env:ANDROID_HOME/cmdline-tools/latest/bin/avdmanager.bat" create avd -n TripMate_Pixel_API35 -k "system-images;android-35;google_apis;x86_64" -d pixel_6
}
Start-Process -FilePath "$env:ANDROID_HOME/emulator/emulator.exe" -WindowStyle Hidden -ArgumentList @('-avd','TripMate_Pixel_API35','-port','5584','-no-snapshot','-no-window','-no-audio','-gpu','swiftshader_indirect','-cores','2','-memory','2048','-no-boot-anim','-camera-back','none','-camera-front','none')
adb -s emulator-5584 wait-for-device
adb -s emulator-5584 shell getprop sys.boot_completed
```

Đợi trạng thái khởi động bằng 1. Đối chiếu đường dẫn từ `adb -s emulator-5584 emu avd path`. Bài thử từ chối máy không đúng đường dẫn, tên, trạng thái trợ năng ban đầu hoặc cổng đang dùng. Mở trình duyệt riêng, tạm nối cổng HTTPS, bật TalkBack trong lúc thử rồi khôi phục, không thay đổi thiết lập hệ điều hành máy tính.

```powershell
$env:TRIPMATE_DALAT_ONLY='android'
./scripts/tm94/check.ps1 -Suite dalat
$env:TRIPMATE_DALAT_ONLY=$null
```

Với lệnh khởi động mặc định ở trên, máy ảo tắt âm thanh. Khi ghi âm, nếu Android liên tục hỏi quyền hiện thông báo của Android Accessibility Suite, chỉ xử lý trên máy thử trống. Ghi lại trạng thái ban đầu và thu hồi quyền đã cấp tạm sau khi thử. Kiểm tra lại việc tắt trợ năng và gỡ chuyển tiếp cổng. Xác nhận đúng máy thử vừa khởi động trước khi chạy `adb -s emulator-5584 emu kill`. Ảnh chụp và nút trong cây trợ năng không xác nhận được cách phát âm của TalkBack.
