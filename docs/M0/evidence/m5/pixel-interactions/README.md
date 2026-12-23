# D03 · Thao tác trên Pixel giả lập

23/12/2026 · Web 5b071356 · Windows, GPU NVIDIA GTX 1650 qua Android Emulator, Android 15, Chrome 124.0.6367.219, Gboard. Vùng hiển thị ban đầu 412 × 765 CSS px, tỉ lệ 2,625. Mạng nội bộ qua HTTPS, Auth và Firestore demo. Chrome khởi động lại, không xóa bộ nhớ đệm toàn máy. Không giới hạn CPU. Thực hiện trên bản build, không khởi động máy chủ dev.

## Phương pháp

Dùng [cấu hình máy ảo](../pixel/README.md) với `-gpu host` thay cho `-gpu swiftshader_indirect`. Từ src trong PowerShell sau khi máy khởi động, chạy với JDK 21 và Android SDK như tài liệu trên.

```powershell
$env:TRIPMATE_QA_PIXEL_MOTION='1'
try { ./scripts/check-m1.ps1 -Case pixel }
finally { Remove-Item Env:TRIPMATE_QA_PIXEL_MOTION }
node ../docs/M0/evidence/m5/pixel-interactions/verify.mjs
```

[Bộ chạy Pixel](../../../../../src/scripts/check-m5-pixel.mjs) kiểm đúng AVD, đăng nhập, kiểm bàn phím với cụm “da lat” rồi mới [đo thao tác](../../../../../src/scripts/check-m5-pixel-motion.mjs). Chạm qua Chrome sau khi kiểm nút ở giữa vùng nhìn, Escape để thu bảng, nhập liệu, chọn tệp và thay vị trí bằng Playwright. Ảnh từ danh mục cục bộ. Gửi tin vào phòng demo, không có người nhận bên ngoài. Không đăng nháp ảnh. Đo phần lựa chọn ngoại tuyến, xem riêng [tải, hủy, lỗi và nối lại](../road/README.md).

- frames là mốc requestAnimationFrame tính từ lúc gắn bộ đo, đơn vị ms. Chênh hai mốc liên tiếp cho biết khoảng cách giữa callback. Mức 16,7 ms ở 60 Hz dùng để tham khảo. Cửa sổ đo gồm 120 ms trước lệnh và 850 ms sau khi lệnh trả về. Không chụp màn hình hoặc đọc bố cục mỗi khung.
- events ghi loại, thời gian quan sát, thuộc tính hoặc tên hiệu ứng và elapsedTime quy ra ms. Có hiệu ứng động dùng Web Animations hoặc trực tiếp đổi trạng thái không phát transitionend. Không suy diễn từ sự vắng mặt của sự kiện.
- entries ghi loại đo, tên sự kiện, lúc bắt đầu, thời lượng và phần xử lý của sự kiện nếu có. Event Timing do Chrome làm tròn và có thể bỏ các mẫu ngắn. Không coi thời lượng chuyển tiếp là thời gian phản hồi. Không suy ra INP thực tế hay tần số quét của điện thoại.

## Kết quả

[Chạy thiếu dữ liệu](no-story.json) dừng sau khi quay về bảng tin ở chế độ giảm chuyển động. Bản seed mặc định không có Story. Ca thử sau tạo Story Hội An qua API bằng ảnh mẫu đúng tác giả rồi đợi thẻ xuất hiện. Giữ nguyên bước kiểm mở và đóng. Không cộng lượt thiếu dữ liệu vào bốn lượt trọn vẹn.

[Bộ kiểm lại](verify.mjs) đọc bốn tệp. Mỗi lượt 27 hành động, mỗi hành động kiểm trạng thái cuối và chiều rộng trang. Có cả chuyển nguồn bài bình thường rồi lặp lại với giảm chuyển động. Số hành động trùng với số mã M01–M27 một cách ngẫu nhiên. Xem cách đối chiếu theo nhóm bên dưới.

| Bản | Khoảng khung | p50 / p95 (ms) | Khoảng trên 50 ms | Tác vụ dài |
|---|---:|---:|---:|---:|
| [5b071356 lượt 1](result.json) | 1.526 | 16,7 / 33,3 | 42 | 7 |
| [5b071356 lượt 2](repeat.json) | 1.544 | 16,7 / 33,4 | 47 | 9 |
| [cd6dc30a lượt 1](after.json) | 1.490 | 16,7 / 33,4 | 53 | 10 |
| [cd6dc30a lượt 2](after-repeat.json) | 1.522 | 16,7 / 33,4 | 49 | 9 |

Phân vị theo hạng gần trên của tất cả các khoảng liên tiếp trong từng hành động của một lượt, gồm thời gian tĩnh. Hai lần cho từng hành động không đủ để tính phân vị phản hồi từng nút. Lần thứ nhất sau sửa có kiểm kiểu web và lint lúc khởi động máy chủ thử, cả hai đã kết thúc trước khi đo. Không giới hạn tải nền của Windows.

[Community](../../../../../src/apps/web/src/features/Community.tsx) chỉ theo dõi trạng thái cần cho nút mở nháp và nhóm liên quan. Composer vẫn nhận nội dung đầy đủ. Khi một bài và dữ liệu đi kèm không đổi, React có thể bỏ qua phần dựng thẻ do component cha cập nhật. Các thay đổi tài khoản, quyền, dữ liệu bài và điều hướng vẫn có thể làm thẻ cập nhật. Không giữ thêm dữ liệu ngoài phiên. Có thể hoàn tác riêng thay đổi cd6dc30a.

- Chọn Chỉ mình tôi, phần xử lý click trước là 41,1 và 37,7 ms, sau là 24 và 29,9 ms. Event Timing cả thao tác trước 128 và 144 ms, sau 120 và 144 ms.
- Mở trình soạn trước 312 và 320 ms, sau 328 và 320 ms. Thảo luận trước 312 và 296 ms, sau 328 và 344 ms. Thay đổi không giải quyết độ trễ mở lần đầu. Khi đổi URL, các phần dùng trạng thái định tuyến vẫn cập nhật.
- Số khoảng trên 50 ms của cả kịch bản tăng ở hai lượt sau. Các màn ngoài bảng tin cũng biến động. Chưa thể quy nguyên nhân hoặc tuyên bố nhanh hơn trên toàn ứng dụng. Ưu tiên đo riêng dựng lớp thảo luận, giao diện sáng, vào tùy chọn ngoại tuyến và giải mã ảnh trước khi phát hành. Các lệnh kiểm tra hoàn tất không cần bấm lại. Ngưỡng INP 200 ms trong Master Goal dành cho p75 ngoài thực tế. Chưa có dữ liệu đó.

## Liên hệ với [ma trận thao tác](../tuong-tac.md)

| Nhóm | Hoạt động trên Pixel | Kiểm bổ sung |
|---|---|---|
| M01, M21, M26 | Chuyển nguồn bài 120 và 190 ms, khi giảm chuyển động không còn chuyển tiếp transform | [Tab và focus](../feed-tabs/contrast.png) |
| M02, M03, M07, M08 | Mở ảnh Story 260 ms rồi đóng bằng Escape | [Đổi ảnh, quay lại, mất quyền](../album-view/result.json) |
| M04, M15, M25 | Dùng Gboard, tìm lại Hội An sau Đà Lạt | [Tìm, đổi ý và thử lại](../search-motion/result.json) |
| M05, M06 | Lưu, bỏ lưu, thích, bỏ thích. Nhấn 100 ms và tim 200 ms | [Gửi mất phản hồi](../hearts/result.json) |
| M09, M12 | Mở thảo luận, đóng, soạn ảnh. Mở 280 ms | [Phản hồi trễ và hai nháp](../photo-order/result.json) |
| M10, M11, M27 | Quản lý chuyến 210 ms, Escape trả focus, kiểm tên tệp khi đổi thứ tự | [Xung đột lịch](../sort/result.json) |
| M13, M14 | Hai tệp cục bộ, hiệu ứng 150 ms, hủy nháp | [Tải lại, thử lại và quyền đăng](../photo-order/result.json) |
| M16, M17 | Gửi tin, tin hiện và hết trạng thái chờ | [Nhận khi đang đọc lịch sử](../chat/result.json) |
| M18 | Chọn một điểm mang theo, kiểm nút tải bật, đóng | [Lưu bền, lỗi và thu hồi](../../m4/offline/result.json) |
| M19, M20, M22 | Phản hồi lưu 160 ms, chọn tối, sáng và theo hệ thống 180 ms | [Hoàn tác](../feedback/undo.json) |
| M23 | Đo trong ca riêng với hai cách kết xuất | [92 lần mở và đóng](../menu-profile/README.md) |
| M24 | Mở danh sách 210 ms và chọn riêng tư | [Điều hướng bàn phím](../audience/README.md) |

Đường dẫn dữ liệu mới là src/.local/m1/pixel/interactions.json. Chạy mỗi lượt với emulator Firebase trống, lưu riêng tệp trước khi lặp. Có thể truyền đường dẫn tương đối từ thư mục này cho verify.mjs để kiểm một lượt mới. Khởi động lại cùng bộ chạy b7d0f275 với web 5b071356 nếu muốn đối chiếu. Không dùng số liệu ở đây để khẳng định đã nghe âm thanh TalkBack, có kết quả 120 Hz, Safari iOS hoặc điện thoại vật lý.

## Kiểm hồi quy trình soạn

Sau thay đổi cd6dc30a, [lượt đầu trên bốn trình duyệt](compose-first.json) phát hiện đúng một vấn đề ở WebKit 1440 px. Sau Enter và Escape trên nút Chia sẻ ảnh, hộp thoại đã ẩn nhưng kiểm tra ngay sau đó cho thấy focus chưa về nút. [Ảnh chụp tiếp theo](webkit-focus.png) lại có viền ở nút máy ảnh. Không có bằng chứng người dùng mất focus vĩnh viễn.

Modal trước đó đóng dialog và trả focus ở bước dọn useEffect, có thể chạy sau khi phần tử đã bị tháo. Bản 3c0299c9 chuyển việc dọn sang useLayoutEffect. Vẫn giữ thứ tự mở theo lớp, kiểm khi đang lưu và thời lượng hiệu ứng. [Ca kiểm](../../../../../src/scripts/check-m5-compose.mjs) giữ assertion ban đầu, thêm MutationObserver trước Escape, kiểm nút gốc có focus ngay khi thấy trình soạn đã bị gỡ khỏi cây DOM. Chạy từ src bằng `./scripts/check-m1.ps1 -Case compose`.

[Lượt sửa trên 3c0299c9](compose-fixed.json) qua đủ Edge, Chrome, Firefox và WebKit. Tám mẫu ở 1440 px thường và 350 px giảm chuyển động đều trả focus về đúng nút tại thời điểm MutationObserver báo gỡ dialog và ở lần kiểm tiếp theo. Kiểm nháp hai tab, phản hồi đến trễ, nhận lại ảnh sau tải lại, thử lại khi lỗi mạng, hủy và đọc lại thứ tự ảnh. Ca Edge còn thử thu hồi quyền nhóm. Không có lỗi trang, 28 lượt Listen bị ngắt khi điều hướng tài liệu, 0 lượt ngắt ngoài lúc điều hướng.

So SHA-256 ảnh chụp mới trong src/.local/m1/compose với [hồ sơ ảnh trước](../photo-order/README.md) cùng tên. Bốn ảnh reorder và bốn ảnh descriptions khớp từng byte. Ảnh five của Edge và Chrome và ảnh retry của Edge khác byte. Không dùng chúng để tuyên bố toàn màn giống tuyệt đối. Khi chuyển ảnh có thể còn trạng thái kiểm tra ảnh, và khi thử lại đang chờ máy chủ. Kiểm riêng phần tử nhận focus, viền, việc bấm và thứ tự của đủ năm tên tệp sau di chuyển.

[40 ca thảo luận](discussion.json) trên web 3c0299c9, lệnh `./scripts/check-m1.ps1 -Case discussion` với axe-core cục bộ như [hướng dẫn](../desktop/README.md). Edge, Chrome, Firefox, WebKit, tiếng Việt nền tối và tiếng Anh nền sáng, 1440, 1280, 768, 390 và 350 px. [Ví dụ ở 390 px](discussion-390.png). Tất cả giữ bản nháp, trả đúng focus khi thu bảng thêm điểm, độ lệch cuộn bằng 0 và không tràn ngang. Ở 350 px kiểm cả lời mời nhóm, không gửi thật. Trong 10 lần quét ở Edge, không có mục vi phạm hoặc chưa kết luận của tập quy tắc đã chọn.
