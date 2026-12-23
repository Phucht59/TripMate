# M6 · Phép đo nội bộ

Windows, Node 24.19.0, JDK 21, Edge 159.0.4402.78, Vite build chế độ device-review, HTTPS localhost, Auth và Firestore demo, kho ảnh thử. Không giới hạn tốc độ mạng. Mỗi cỡ có một lần lạnh và một lần lặp. Đây là quan sát từng lượt, không phải phân vị hay ước tính cho người dùng thật.

## Khám phá rồi vào Vịnh Hạ Long

Xóa cache trình duyệt trước khi mở Khám phá ở lượt lạnh, giữ cùng phiên đăng nhập. Khám phá xong mới mở trang nơi nên một phần tài nguyên của nơi đã có sẵn. Thời gian tính từ bắt đầu điều hướng đến khi Playwright thấy ô hoặc phần tử ảnh, không chờ giải mã mọi ảnh. Ghi tài nguyên cùng nguồn sau 850 ms. KB chia 1.000. Dịch chuyển là tổng sự kiện layout-shift không kèm thao tác gần đó trong cửa sổ quan sát, một phép kiểm thận trọng đối với đích 0,1. Không tương đương CLS ngoài thực địa.

| Bản | Rộng | Lượt | Trang | Thấy (ms) | Request / API | Tổng KB | Ảnh KB | Khóa / truy vấn / kết quả | Ghi | Dịch chuyển |
|---|---|---|---|---|---|---|---|---|---|---|
| M5 | 390 | Lạnh | Khám phá | 371 | 61 / 14 | 3629 | 2515 | 59 / 3 / 12 | 0 | 0,00000 |
| M5 | 390 | Lạnh | Vịnh | 250 | 43 / 7 | 20 | 0 | 25 / 3 / 6 | 0 | 0,00338 |
| M5 | 390 | Lặp | Khám phá | 310 | 64 / 14 | 161 | 123 | 52 / 3 / 12 | 0 | 0,00000 |
| M5 | 390 | Lặp | Vịnh | 205 | 43 / 7 | 20 | 0 | 25 / 3 / 6 | 0 | 0,00182 |
| M5 | 1440 | Lạnh | Khám phá | 442 | 75 / 25 | 4158 | 3041 | 98 / 5 / 16 | 0 | 0,00000 |
| M5 | 1440 | Lạnh | Vịnh | 207 | 45 / 8 | 21 | 0 | 38 / 4 / 8 | 0 | 0,00038 |
| M5 | 1440 | Lặp | Khám phá | 409 | 75 / 25 | 164 | 123 | 85 / 4 / 14 | 0 | 0,00000 |
| M5 | 1440 | Lặp | Vịnh | 210 | 45 / 8 | 21 | 0 | 38 / 4 / 8 | 0 | 0,00034 |
| M6 | 390 | Lạnh | Khám phá | 451 | 59 / 13 | 1518 | 391 | 53 / 3 / 12 | 0 | 0,00000 |
| M6 | 390 | Lạnh | Vịnh | 269 | 50 / 8 | 129 | 96 | 25 / 4 / 6 | 0 | 0,00026 |
| M6 | 390 | Lặp | Khám phá | 415 | 61 / 13 | 161 | 372 | 46 / 3 / 12 | 0 | 0,00000 |
| M6 | 390 | Lặp | Vịnh | 259 | 50 / 8 | 33 | 0 | 25 / 4 / 6 | 0 | 0,00000 |
| M6 | 1440 | Lạnh | Khám phá | 467 | 73 / 22 | 2559 | 1427 | 87 / 4 / 14 | 0 | 0,00000 |
| M6 | 1440 | Lạnh | Vịnh | 275 | 52 / 9 | 81 | 47 | 38 / 5 / 8 | 0 | 0,00214 |
| M6 | 1440 | Lặp | Khám phá | 407 | 73 / 22 | 165 | 123 | 75 / 4 / 14 | 0 | 0,00000 |
| M6 | 1440 | Lặp | Vịnh | 290 | 52 / 9 | 34 | 0 | 38 / 5 / 8 | 0 | 0,00211 |

## Thao tác trong Edge

Đơn vị ms. Phản hồi ước lượng bằng hai khung hình từ sự kiện click. DOM là lúc quan sát thấy phần tử có kích thước. Hiện là sau hai khung nữa tính từ lúc có DOM, đồng hồ bắt đầu tại click. API là yêu cầu API lâu nhất quan sát được trong lượt, kể cả phần bên dưới và yêu cầu khởi động muộn. Không trừ trực tiếp khỏi thời gian hiển thị. M5 mở hộp thảo luận ngay. M6 đặt nội dung bài lên trước rồi mới mở thảo luận theo yêu cầu. Không lấy hai đích khác nhau để kết luận tốc độ cùng một tác vụ.

| Bản | Rộng | Lượt | Chạm | Phản hồi | DOM | Hiện | API | Khóa / truy vấn / kết quả | Ghi |
|---|---|---|---|---|---|---|---|---|---|
| M5 | 390 | Lạnh | Ô → hộp thoại | 32 | 28 | 32 | 36 | 18 / 1 / 0 | 0 |
| M5 | 390 | Lạnh | Lưu / bỏ | 6 | 63 | 65 | 55 | 2 / 0 / 0 | 1 |
| M5 | 390 | Lặp | Ô → hộp thoại | 24 | 20 | 24 | 28 | 18 / 1 / 0 | 0 |
| M5 | 390 | Lặp | Lưu / bỏ | 5 | 50 | 51 | 33 | 2 / 0 / 0 | 1 |
| M5 | 1440 | Lạnh | Ô → hộp thoại | 25 | 21 | 25 | 34 | 18 / 1 / 0 | 0 |
| M5 | 1440 | Lạnh | Lưu / bỏ | 6 | 57 | 59 | 50 | 2 / 0 / 0 | 1 |
| M5 | 1440 | Lặp | Ô → hộp thoại | 24 | 19 | 24 | 41 | 18 / 1 / 0 | 0 |
| M5 | 1440 | Lặp | Lưu / bỏ | 5 | 58 | 59 | 47 | 2 / 0 / 0 | 1 |
| M6 | 390 | Lạnh | Ô → bài | 23 | 79 | 84 | 59 | 31 / 4 / 6 | 0 |
| M6 | 390 | Lạnh | Thảo luận | 30 | 25 | 30 | 38 | 18 / 1 / 0 | 0 |
| M6 | 390 | Lạnh | Album | 24 | 21 | 24 | – | 0 / 0 / 0 | 0 |
| M6 | 390 | Lạnh | Mục lục | 16 | 14 | 16 | – | 0 / 0 / 0 | 0 |
| M6 | 390 | Lạnh | Lưu / bỏ | 7 | 47 | 49 | 42 | 2 / 0 / 0 | 1 |
| M6 | 390 | Lặp | Ô → bài | 18 | 50 | 55 | 46 | 31 / 4 / 6 | 0 |
| M6 | 390 | Lặp | Thảo luận | 18 | 14 | 18 | 29 | 18 / 1 / 0 | 0 |
| M6 | 390 | Lặp | Album | 20 | 18 | 20 | – | 0 / 0 / 0 | 0 |
| M6 | 390 | Lặp | Mục lục | 11 | 10 | 11 | – | 0 / 0 / 0 | 0 |
| M6 | 390 | Lặp | Lưu / bỏ | 7 | 53 | 55 | 42 | 2 / 0 / 0 | 1 |
| M6 | 1440 | Lạnh | Ô → bài | 18 | 74 | 79 | 54 | 31 / 4 / 6 | 0 |
| M6 | 1440 | Lạnh | Thảo luận | 17 | 13 | 17 | 30 | 18 / 1 / 0 | 0 |
| M6 | 1440 | Lạnh | Album | 21 | 17 | 21 | – | 0 / 0 / 0 | 0 |
| M6 | 1440 | Lạnh | Mục lục | 10 | 8 | 10 | – | 0 / 0 / 0 | 0 |
| M6 | 1440 | Lạnh | Lưu / bỏ | 8 | 41 | 42 | 36 | 2 / 0 / 0 | 1 |
| M6 | 1440 | Lặp | Ô → bài | 17 | 53 | 57 | 44 | 31 / 4 / 6 | 0 |
| M6 | 1440 | Lặp | Thảo luận | 16 | 12 | 16 | 25 | 18 / 1 / 0 | 0 |
| M6 | 1440 | Lặp | Album | 17 | 14 | 17 | – | 0 / 0 / 0 | 0 |
| M6 | 1440 | Lặp | Mục lục | 10 | 8 | 10 | – | 0 / 0 / 0 | 0 |
| M6 | 1440 | Lặp | Lưu / bỏ | 7 | 27 | 29 | 19 | 2 / 0 / 0 | 1 |

## Dữ liệu ít, vừa và dày

Hỏa Lò có một ảnh. Vịnh có bài và cẩm nang. Giữ Vịnh rồi thêm 21 bài của ba tài khoản, mỗi bài năm ảnh kiểm thử xen kẽ dọc và ngang, hai đánh giá nữa. Một lần ở từng cỡ, thứ tự ghi trong JSON, không xóa cache giữa các trang. Mốc đo dừng sau khi nội dung và ảnh đầu đã xuất hiện. M5 tải nhiều ảnh ngay ở lưới. Vì vậy 0 KB khi vào nơi có thể do cache. Ảnh thử có dung lượng thấp, không dùng để dự báo ảnh do khách tải lên.

| Bản | Bộ | Mục lục hoặc tab y | Thấy ảnh ms | Request / API | Tổng KB | Ảnh KB | Media bài | Khóa / truy vấn / kết quả | Ghi | Dịch chuyển |
|---|---|---|---|---|---|---|---|---|---|---|
| M5 | sparse-390 | 982 | 202 | 42 / 7 | 14 | 283 | 0 | 8 / 3 / 0 | 0 | 0,00182 |
| M5 | medium-390 | 938 | 181 | 42 / 7 | 22 | 0 | 0 | 29 / 3 / 10 | 0 | 0,00579 |
| M5 | sparse-1440 | 926 | 202 | 44 / 8 | 15 | 0 | 0 | 21 / 4 / 2 | 0 | 0,00034 |
| M5 | medium-1440 | 887 | 190 | 44 / 8 | 23 | 0 | 0 | 42 / 4 / 12 | 0 | 0,00107 |
| M5 | dense-1440 | 887 | 222 | 44 / 8 | 35 | 0 | 0 | 55 / 4 / 28 | 0 | 0,00059 |
| M5 | dense-390 | 938 | 241 | 42 / 7 | 35 | 0 | 0 | 42 / 3 / 26 | 0 | 0,00324 |
| M6 | sparse-390 | 588 | 314 | 43 / 7 | 298 | 283 | 0 | 8 / 3 / 0 | 0 | 0,00000 |
| M6 | medium-390 | 590 | 276 | 51 / 9 | 764 | 729 | 1 | 36 / 4 / 10 | 0 | 0,00026 |
| M6 | sparse-1440 | 646 | 246 | 45 / 8 | 16 | 0 | 0 | 21 / 4 / 2 | 0 | 0,00000 |
| M6 | medium-1440 | 706 | 261 | 53 / 10 | 270 | 234 | 1 | 49 / 5 / 12 | 0 | 0,00225 |
| M6 | dense-1440 | 706 | 291 | 54 / 11 | 51 | 1 | 1 | 67 / 7 / 29 | 0 | 0,00240 |
| M6 | dense-390 | 590 | 249 | 52 / 10 | 51 | 1 | 1 | 54 / 6 / 27 | 0 | 0,00026 |

Lưới chuyên sâu có đủ 105 ID ảnh kiểm thử riêng biệt. Tọa độ ảnh đo từ mép trên trước và sau Back là 388.15625 và 388.15625 px. Đã kiểm lại sau khi rút một bài.

Đếm lời gọi SDK trong tiến trình API theo khoảng đo, gồm số khóa yêu cầu, lượt truy vấn, số tài liệu trả về và ghi do commit. Có thể bao gồm tác vụ lân cận. Giá trị found và missing nằm trong JSON. Không quy đổi sang số mục chỉ mục quét, chi phí tính tiền hoặc số đọc sản xuất. Cờ quyền, danh tính và kiểm quan hệ vẫn hoạt động.

## Android Emulator

AVD TripMate_Pixel_API35, Android 15, Chrome 124, màn 1080 × 2400, chạm qua CDP, dựng hình phần mềm. Lượt lạnh xóa cache trước Khám phá. Giữ nguyên thứ tự đi từ ô vào bài rồi đến Cộng đồng. Cột chuyển động ghi thời lượng khai báo của các hiệu ứng còn hoạt động khi nội dung xuất hiện, kể cả vòng tải. Hiệu ứng có thể chạy song song. Không cộng vào thời gian DOM.

| Bản | Lượt | Chạm | Phản hồi | DOM | Hiện | API | Chuyển động |
|---|---|---|---|---|---|---|---|
| M5 | Lạnh | Ô → hộp thoại | 246 | 550 | 582 | 118 | 140, 850 |
| M5 | Lạnh | Soạn bài | 325 | 306 | 325 | – | 280 |
| M5 | Lặp | Ô → hộp thoại | 161 | 140 | 161 | 109 | 140, 850 |
| M5 | Lặp | Soạn bài | 222 | 210 | 222 | – | 280 |
| M6 | Lạnh | Ô → bài | 132 | 521 | 606 | 129 | 200 |
| M6 | Lạnh | Thảo luận | 240 | 194 | 240 | 75 | 140, 850 |
| M6 | Lạnh | Soạn bài | 375 | 361 | 375 | – | 280 |
| M6 | Lạnh | Album | 117 | 110 | 117 | – | 166 |
| M6 | Lạnh | Mục lục | 38 | 31 | 38 | – | 260 |
| M6 | Lạnh | Lưu / bỏ | 30 | 72 | 179 | 49 | 100 |
| M6 | Lặp | Ô → bài | 181 | 341 | 371 | 162 | 200, 190 |
| M6 | Lặp | Thảo luận | 90 | 79 | 90 | 94 | 160, 140, 850 |
| M6 | Lặp | Soạn bài | 170 | 160 | 170 | – | 280 |
| M6 | Lặp | Album | 59 | 51 | 59 | – | 166 |
| M6 | Lặp | Mục lục | 39 | 33 | 39 | – | 260 |
| M6 | Lặp | Lưu / bỏ | 23 | 134 | 151 | 68 | 160 |

[Edge M5](timings-m5/report.json) · [Edge M6](timings/report.json) · [Mật độ M5](density-m5/report.json) · [Mật độ M6](density/report.json) · [Pixel M5](pixel-m5/report.json) · [Pixel M6](pixel/report.json) · [Đo SDK và giao diện](../../../../src/scripts/m6-meter.mjs)

## Đọc kết quả

- Ở 390 px, Khám phá lạnh chuyển 3.629 KB ở M5 và 1.518 KB ở M6, giảm khoảng 58%. Ở 1440 px, 4.158 KB xuống 2.559 KB, giảm khoảng 38%. Thay đổi chính là dùng đúng bản thu nhỏ theo kích thước và tránh tải lại bìa trùng. Ảnh KB là kích thước nội dung mã hóa, có thể lấy từ cache nên đôi lúc lớn hơn số byte truyền qua mạng.
- Dung lượng giảm nhưng lần thấy ô đầu lạnh ở 390 px là 451 ms so với 371 ms, ở 1440 px là 467 so với 442 ms. Cửa sổ thử chỉ có một lượt mỗi loại. Bố cục cần chờ sắp xếp nhiều nguồn và ưu tiên ảnh dẫn. Không khẳng định lần mở Khám phá nhanh hơn.
- Với bài được chọn trong Edge, bản cuối đạt 55–84 ms từ click đến hiện chữ. Cách làm là khởi động truy vấn có ràng buộc bài và nơi cùng lúc với hồ sơ công khai. Các nguồn chương khác chỉ bắt đầu sau khi có khung đầu, không chờ hết chuyển động. Trạng thái gốc của từng nút lưu được kiểm trên máy chủ, mỗi lần đổi thành công ghi một lần.
- Ở Hạ Long dày, 390 px, API tăng từ 7 lên 10 lượt, số khóa yêu cầu từ 42 lên 54. M6 có ảnh bài, đối chiếu quyền và câu hỏi riêng khi trang đầu chưa đủ. Ảnh bài chỉ tải một ở tổng quan. Đây là đánh đổi để giữ nội dung và quyền. Không dùng số thấp của ảnh thử để ngoại suy một chuyến có 105 ảnh chụp thật.
- Các phép đo trang M6 trong bảng đều thấp hơn đích dịch chuyển 0,1. Một lượt thử trước đó thấy nội dung Ăn & chơi chen lên khi danh sách đang tải. Phiên bản đo cuối giữ chỗ phần đầu và có giới hạn chờ cho nguồn chậm. Số đo chỉ bao phủ khoảng quan sát khi mở trang.

### Vì sao cần đo tiếp trên Android

Trong [lượt trung gian](pixel-first.json), bài hiện ở 488 / 467 ms, thảo luận ở 121 / 74 ms, soạn bài ở 175 / 164 ms. Sau khi hoãn đọc các chương phụ, đo lại bằng cùng AVD khởi động mới. Lần đầu hiện chữ chậm hơn, lần lặp nhanh hơn. Không đủ căn cứ kết luận cải thiện đồng đều.

- Lạnh, hai yêu cầu hồ sơ nơi và bài khởi động ở 115 và 117 ms, nhận xong ở 240 và 245 ms. Đoạn chữ có kích thước ở 521 ms, qua hai khung ở 606 ms. Khoảng 276 ms từ khi nhận xong đến khi quan sát được chữ cần theo dõi ở luồng giao diện. Có thể bao gồm lập lịch của máy giả lập.
- Lặp, hồ sơ và bài nhận xong ở 203 và 212 ms. Đến 341 ms đã có chữ, 371 ms qua hai khung. Ba truy vấn chương bắt đầu ở 571–576 ms. Chúng không nằm trên đường chờ đọc bài. API lâu nhất 162 ms ở dòng này thuộc nội dung bên dưới.
- Trình soạn lần đầu 375 ms không có yêu cầu API trong khoảng đo. DOM hiện ở 361 ms. Thảo luận lần đầu 240 ms, DOM 194 ms, yêu cầu API vẫn còn chạy khi hộp hiện. Tránh kéo dài hiệu ứng hoặc bỏ kiểm quyền để che độ trễ. Nếu tiếp tục tối ưu, ưu tiên ghi lại main thread khi tạo biểu mẫu, tính bố cục và dựng màn đọc trên điện thoại thật.
- Lạnh và lặp là thứ tự lượt trong kịch bản. Ở Android, chỉ lần đầu mở Khám phá mỗi bản được xóa cache. Lượt trước và sau kiểm thử Android có thể khác về thời gian khởi động máy, tải CPU và dịch vụ nền. Mã đo theo dõi click, không tính từ lúc đầu ngón tay chạm kính.
