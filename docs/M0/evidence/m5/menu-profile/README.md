# Chi phí mở Tạo nhanh trên Pixel

Ngày 23/12/2026 · D03.03 · [Máy ảo, điều kiện và cách khởi động](../pixel/README.md). Đo sau khi đăng nhập, tìm “da lat” và thu bàn phím. Cùng một vị trí trên Khám phá, 11 thẻ trong trang, 412 × 765 CSS px. Chrome Android 124, máy ảo Pixel API 35 kết xuất bằng phần mềm. Dữ liệu demo, bản web build, HTTPS vòng lặp, không điều tiết CPU và mạng. Tài nguyên có thể nằm trong bộ nhớ đệm. “Lần đầu” là lần mở menu đầu tiên sau khi mở lại Chrome trong kịch bản. Không xóa bộ nhớ đệm hệ thống.

## Cách đọc

[Bộ đo](../../../../../src/scripts/check-m5-menu-profile.mjs) phát chạm qua Chrome trên máy ảo, dùng Escape để đóng. Gắn bộ theo dõi sự kiện, thay đổi phần tử và requestAnimationFrame trước khi chạm. Không chụp ảnh, chờ selector hoặc đọc bố cục trong vòng lấy mẫu. Mỗi lần mở phải có đúng bốn liên kết, đóng phải gỡ bảng và trả tiêu điểm về nút mở.

- `frames` lưu cặp thời gian của khung và thời gian chạy callback so với lúc bắt đầu đo, đơn vị ms. Khoảng lớn nhất là chênh lệch giữa hai mốc khung liên tiếp trong cả cửa sổ đo.
- `events` lưu loại sự kiện, đích, thời gian sự kiện, thời gian đến bộ lắng nghe và thuộc tính chuyển động nếu có. `mutations` ghi khi bảng được gắn vào trang, ngừng nhận thao tác và được tháo. Bảng có mặt trong DOM chưa có nghĩa người dùng đã thấy.
- `entries` lưu Event Timing, tác vụ dài và khung kéo dài khi trình duyệt cung cấp. Thời gian xử lý click tính từ processingStart tới processingEnd. Thời lượng Event Timing bao gồm chờ xử lý và chờ trình duyệt hiển thị, được làm tròn. Đây là mẫu thao tác trong phòng thử nghiệm, không phải INP hiện trường. Không suy ra FPS thực tế từ số lần gọi JavaScript.
- Từ src, dùng `node ../docs/M0/evidence/m5/menu-profile/compare.mjs` để [kiểm lại và in bảng số liệu](compare.mjs). Bảng tách lần đầu và lần mở lại cùng trang. Dòng trống ở thời gian sự kiện có nghĩa API không trả mẫu tương ứng.

## Đối chiếu trên bản 92585c80

[Lượt thay CSS trong cùng phiên](reload.json) gồm 14 lần mở và 14 lần đóng. Thay từng thuộc tính bằng stylesheet chỉ trong ca thử. Dùng bố cục gốc ở đầu, giữa và cuối. Lần đầu có khoảng 233,4 ms, sau đó khi tải lại với cùng CSS gốc còn 83,3 và 150,1 ms. Không dùng các lượt tải lại để kết luận về lần đầu. Bắt đầu đo tại lần đầu, sau sự kiện click 25,5 ms đã thấy bảng trong DOM. Trình duyệt bắt đầu chuyển opacity và transform ở khoảng 211 ms kể từ đầu phép đo. Khoảng gián đoạn lớn nhất bắt đầu ở 221,9 ms, trùng với một khung dài không có script được ghi nhận. Không đủ dữ liệu để quy toàn bộ thời gian cho GPU hoặc JavaScript.

| Cấu hình mở lại Chrome | Xử lý click (ms) | Event Timing (ms) | Khoảng khung lớn nhất (ms) |
| --- | ---: | ---: | ---: |
| [Gốc](before-3-base.json) | 25,8 | 312 | 216,7 |
| [Bỏ bóng đổ](before-0-plain.json) | 27,7 | 304 | 216,7 |
| [Giữ dấu cộng đứng yên](before-1-still.json) | 26 | 312 | 233,3 |
| [Tắt chuyển tiếp bảng và nút](before-2-static.json) | 41 | 440 | 50 |

Trong lúc thử bản tắt chuyển tiếp, máy chủ Windows cũng chạy kiểm thử web. Có thể có tranh chấp CPU. Khoảng khung thấp hơn nhưng độ trễ từ chạm tới hiển thị vẫn cao. Không tắt chuyển động mặc định dựa vào số này. Bóng đổ và xoay nút không giải thích được khoảng ngắt khi xét riêng từng yếu tố.

## Giữ nguyên các liên kết không thay đổi · 3095e95b

Khi Tạo nhanh thay đổi trạng thái, các liên kết khác ở thanh trên và thanh dưới vẫn dùng cùng dữ liệu. [AdaptiveShell](../../../../../src/apps/web/src/components/tripmate/AdaptiveShell.tsx) dùng React.memo cho NavItem. Nút Tạo vẫn nhận trạng thái mới. Từng liên kết vẫn nhận thay đổi route, ngôn ngữ và lựa chọn trong workspace qua các hook. Không thêm state hoặc trì hoãn phản hồi. Không lưu trước thông tin người dùng.

| Mỗi dòng khởi động Chrome lại | Xử lý click (ms) | Event Timing (ms) | Khoảng khung lớn nhất (ms) |
| --- | ---: | ---: | ---: |
| [Hiệu ứng gốc](memo-0-base.json) | 21,8 | 320 | 233,4 |
| [Bảng chỉ đổi độ mờ](memo-1-fade.json) | 24,7 | 304 | 250,1 |
| [Bảng chỉ thu phóng](memo-2-scale.json) | 21,7 | 296 | 216,7 |
| [Chỉ xoay nút, bảng xuất hiện ngay](memo-3-cross.json) | 21,9 | 312 | 250 |
| [Không chuyển tiếp bảng và biểu tượng](memo-4-static.json) | 22,2 | 296 | 16,8 |

Ở lượt đầu với hiệu ứng gốc, xử lý click giảm từ 25,8 xuống 21,8 ms. Thời lượng sự kiện tổng cộng vẫn cao. Mỗi ô là một mẫu. Khi tắt cả hai hiệu ứng, các callback cách nhau khoảng 16,7 ms nhưng trình duyệt vẫn báo 296 ms cho lần chạm đó. Không coi khoảng thời gian callback là bằng chứng toàn bộ màn hình đã vẽ xong.

## Phân biệt độ trễ của trang với độ trễ dựng hình

[Thử will-change](swift-1-ready.json) vẫn có khoảng 216,6 ms. [Lặp bản gốc sau đổi NavItem](swift-2-base.json) có 233,4 ms và Event Timing 296 ms. Không giữ thay đổi CSS thí nghiệm. Bản dựng có thay đổi React giữ nguyên hiệu ứng. Tính cả hai lượt sau chỉnh với hiệu ứng gốc, xử lý sự kiện mở lần đầu mất 21,8 và 24,4 ms. Hai lượt gốc trước chỉnh là 25,8 và 25,8 ms. Mẫu nhỏ, không suy ra phần trăm cải thiện hoặc giảm thời gian hiện nội dung từ đây.

Ở [lượt chẩn đoán riêng](swift-0-trace.json) dùng Chrome Tracing trong lúc mở bảng, `engine` chỉ lưu tác vụ hoàn chỉnh từ 4 ms theo dạng [số thứ tự luồng, tên tác vụ, mốc bắt đầu tương đối, thời lượng]. Không lưu đối số hoặc bản ghi trình duyệt thô. SurfaceFlinger trả về Google SwiftShader, OpenGL ES 3.0, SwiftShader 4.0.0.1. Trong cửa sổ đo có RasterDecoderImpl::DoEndRasterCHROMIUM 641,3 ms, bao gồm Flush 589,8 ms. Không cộng các khoảng lồng nhau. Thời lượng click của Event Timing không có trong mẫu này. Bật Tracing có thể làm chậm chính thao tác. Dùng để tìm bước có nguy cơ gây chờ. Không dùng 641,3 ms làm độ trễ tương tác của bản bình thường.

## So sánh trên cùng máy ảo với GPU máy chủ

Khởi động lại AVD ở chế độ chỉ đọc với `-gpu host` thay cho `-gpu swiftshader_indirect`. SurfaceFlinger trả Android Emulator OpenGL ES Translator, NVIDIA GeForce GTX 1650, OpenGL ES 3.1, driver 621.47. Giữ Web 3095e95b, Chrome 124, độ phân giải và nội dung như trên. Chạy lại bộ thử 1181c287. Ba phiên thông thường liên tiếp, sau đó một phiên riêng có Tracing.

| Phiên | Xử lý click mở đầu (ms) | Event Timing mở đầu / mở lại (ms) | Khoảng khung lớn nhất mở đầu / mở lại (ms) |
| --- | ---: | ---: | ---: |
| [1](host-0-base.json) | 26,6 | 176 / 88 | 100 / 16,8 |
| [2](host-1-base.json) | 22,1 | 160 / 96 | 83,4 / 16,8 |
| [3](host-2-base.json) | 23,5 | 176 / 96 | 100,1 / 16,8 |

[Lượt có Tracing](host-3-trace.json) ghi RasterDecoderImpl::DoEndRasterCHROMIUM tối đa 30 ms, gồm Flush 29,8 ms. Chrome báo Event Timing 224 ms khi đo sâu. Không gộp lượt này vào ba lượt thường. Khác biệt lớn khi đổi bộ dựng hình, trong khi thời gian xử lý click còn gần nhau. Có bằng chứng về ảnh hưởng của cấu hình giả lập. Chưa thể gán toàn bộ độ trễ cho bộ dựng hình hay kết luận thay đổi trong mã đã làm giảm độ trễ đầu cuối. Mở lần đầu vẫn có khoảng khung dài hơn 16,7 ms trên cả hai cấu hình. Không dùng kết quả GPU để thay cho phép đo máy yếu.

## Tái lập

Sau khi đã khởi động đúng AVD thử theo [hướng dẫn Pixel](../pixel/README.md), từ src dùng PowerShell. Mỗi lần chạy một giá trị. Mặc định không bật tùy chọn đo trong bài kiểm Pixel chuẩn.

```powershell
$env:TRIPMATE_QA_MENU_PROFILE='base,base,base,trace'
try { ./scripts/check-m1.ps1 -Case pixel }
finally { Remove-Item Env:TRIPMATE_QA_MENU_PROFILE }
```

Kết quả mỗi phiên tại src/.local/m1/pixel theo thứ tự từ 0 và tên cấu hình. Chép kết quả cần giữ trước khi chạy lại. Để kiểm các yếu tố riêng trên bản web hiện tại, dùng `1` cho lượt cùng phiên, `plain,still,static,base` cho nhóm đầu, `base,fade,scale,cross,static` cho nhóm thứ hai hoặc `trace,ready,base` cho lượt chẩn đoán. Để tái lập bản cũ cần dùng mã ứng dụng 92585c80 với bộ đo mới trong bản sao riêng. Chế độ này đo menu sau tìm kiếm, không chạy tới bước nhập khoản chi. Chạy ca Pixel chuẩn riêng để thử xoay màn hình, quỹ và TalkBack.

## Kiểm tra điều hướng ở bốn trình duyệt

Chạy `./scripts/check-m1.ps1 -Case motion` từ src trên mã ứng dụng 3095e95b. [Kết quả](motion.json) gồm 24 lượt menu, mỗi trình duyệt thử 1440 × 900, 390 × 844, 568 × 260 ở cả mức chuyển động chuẩn và giảm. Edge, Chrome, Firefox và WebKit đều qua. Khi dùng thiết lập thường, bảng mở 230 ms. Sau Escape trả tiêu điểm về nút. Cả 96 lượt kiểm liên kết có viền focus, kích thước tối thiểu 44 × 44 px, không cắt viền. Tám lượt chọn Khám phá rồi mở bảng và Back về Cộng đồng đều giữ đúng mục và tiêu điểm, không còn bảng cũ. [Chrome ở 390 px](chrome-390.png) và [Edge ở 568 px](edge-568.png). Đây là ảnh trình duyệt trên Windows, khác với phép đo Android ở trên.

Cùng máy có tác vụ cài sạch và kiểm kiểu trong lúc chạy kiểm thử bốn trình duyệt. Chỉ dùng lượt này để kiểm hành vi và giao diện. Phép đo thời gian trên Pixel đã kết thúc trước khi khởi động hai tác vụ này.
