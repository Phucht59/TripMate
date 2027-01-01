# B14 · Hiệu năng và chi phí trên môi trường thử

Đối chiếu [initial-B14](../../output/QA27/initial-B14/benchmark.json) → [R54-speed](../../output/QA27/R54-speed/benchmark.json) trên Edge giả lập hai kích thước. Dữ liệu tải đồng thời lấy từ [R54-join](../../output/QA27/R54-join/pressure.json). Tất cả dùng Auth và Firestore cục bộ, dữ liệu tổng hợp và tài khoản đã đăng nhập.

## Kết quả đáng chú ý

- Với một nhóm 30 địa điểm, số đọc trung vị từ gọi riêng sang gọi theo lô là 60 → 2 khi chưa lưu mục nào và 60 → 31 khi đã lưu cả 30. Lợi ích phụ thuộc số mục trùng.
- Trong 28 tổ hợp màn hình, kích thước và chu kỳ, 4 tổ hợp giảm trung vị số đọc, 10 tổ hợp tăng và 14 tổ hợp giữ nguyên.
- Mức tăng trung vị thời gian lớn nhất tính bằng ms ở Lịch trình 1536 px, lạnh (337 → 359). Mức giảm lớn nhất ở Khám phá 390 px, ấm (516 → 373). Mỗi tổ hợp chỉ có ba mẫu mỗi lượt. Chênh lệch nhỏ có thể do dao động của máy.
- Có 15 mẫu gốc và 19 mẫu mới thiếu ít nhất một kích thước ảnh. Tổng ảnh ở các mẫu này là mức tối thiểu đã đo được.

## Mở màn hình

Mỗi lượt có 84 lần mở. Ba phiên đăng nhập mới cho từng chiều rộng, mỗi phiên mở bảy màn hình hai vòng và đảo thứ tự. Lạnh là lần đầu vào màn hình trong phiên, ấm là lần thứ hai. Bộ thử chặn kết nối ngoài nên trình duyệt tắt bộ nhớ đệm HTTP ở cả hai vòng. Ứng dụng và máy chủ có thể dùng lại trạng thái trong phiên.

Bắt đầu ở điều hướng trang, kết thúc khi thành phần mục tiêu có chiều cao và nội dung cần tìm qua hai lần kiểm liên tiếp. Đây là thời gian tới thao tác đầu tiên có thể nhận ra trên mẫu. Không suy ra thời gian giải mã ảnh đầu, LCP hoặc hoàn tất mọi yêu cầu.

Các cặp số ghi gốc → mới, mỗi vế là trung vị (nhỏ nhất–lớn nhất). Nếu các mẫu bằng nhau chỉ ghi một số. P95 dùng hạng làm tròn lên, với ba lần chính là số lớn nhất.

### 390 px

| Màn hình | Vòng | n mỗi lượt | Thời gian ms | P95 ms | Gọi API | Đọc | Ghi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cộng đồng | Lạnh | 3 | 482 (401–552) → 390 (381–469) | 552 → 469 | 6 (5–6) → 6 (5–6) | 39 (39–40) → 41 (40–41) | 0 → 0 |
| Cộng đồng | Ấm | 3 | 404 (381–431) → 341 (332–360) | 431 → 360 | 5 (5–6) → 5 | 40 (38–45) → 40 (39–42) | 0 → 0 |
| Khám phá | Lạnh | 3 | 508 (430–522) → 441 (410–444) | 522 → 444 | 4 → 3 (3–4) | 17 (17–19) → 9 (9–19) | 0 → 0 |
| Khám phá | Ấm | 3 | 516 (448–576) → 373 (359–375) | 576 → 375 | 4 (3–4) → 4 (3–4) | 16 (13–23) → 16 (9–16) | 0 → 0 |
| Đã lưu | Lạnh | 3 | 371 (352–407) → 352 (350–378) | 407 → 378 | 6 → 6 (6–7) | 22 (18–26) → 21 (18–24) | 0 → 0 |
| Đã lưu | Ấm | 3 | 352 (340–371) → 341 (321–343) | 371 → 343 | 6 → 6 | 18 → 18 (18–21) | 0 → 0 |
| Tin nhắn | Lạnh | 3 | 395 (385–416) → 371 (367–586) | 416 → 586 | 2 (2–3) → 3 (2–3) | 18 (16–23) → 23 (17–30) | 0 → 0 |
| Tin nhắn | Ấm | 3 | 381 (345–413) → 343 (334–367) | 413 → 367 | 3 (2–3) → 3 (2–3) | 18 (18–23) → 18 (18–23) | 0 → 0 |
| Ý tưởng | Lạnh | 3 | 424 (358–480) → 340 (323–497) | 480 → 497 | 2 (2–3) → 2 (2–3) | 2 (2–7) → 2 (2–10) | 0 → 0 |
| Ý tưởng | Ấm | 3 | 318 (313–411) → 292 (270–318) | 411 → 318 | 3 (2–3) → 3 (2–3) | 6 (2–11) → 10 (2–10) | 0 → 0 |
| Lịch trình | Lạnh | 3 | 394 (366–559) → 375 (354–420) | 559 → 420 | 2 (2–3) → 2 (2–7) | 7 (6–7) → 7 | 0 → 0 |
| Lịch trình | Ấm | 3 | 331 (326–335) → 322 (317–324) | 335 → 324 | 2 → 2 (2–3) | 6 (6–7) → 7 (7–8) | 0 → 0 |
| Hôm nay | Lạnh | 3 | 406 (385–448) → 416 (358–705) | 448 → 705 | 9 (9–11) → 9 | 20 (18–21) → 20 (18–21) | 0 → 0 |
| Hôm nay | Ấm | 3 | 362 (342–362) → 320 (303–340) | 362 → 340 | 8 (8–9) → 8 (8–9) | 18 (16–26) → 19 (19–26) | 0 → 0 |

### 1536 px

| Màn hình | Vòng | n mỗi lượt | Thời gian ms | P95 ms | Gọi API | Đọc | Ghi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cộng đồng | Lạnh | 3 | 429 (408–457) → 419 (350–424) | 457 → 424 | 7 (7–8) → 7 | 41 (39–44) → 50 (50–51) | 0 → 0 |
| Cộng đồng | Ấm | 3 | 367 (360–430) → 333 (330–380) | 430 → 380 | 6 → 7 (6–7) | 39 (37–40) → 47 (45–50) | 0 → 0 |
| Khám phá | Lạnh | 3 | 450 (429–460) → 425 (402–426) | 460 → 426 | 3 (3–4) → 3 (3–4) | 12 (12–16) → 12 (12–16) | 0 → 0 |
| Khám phá | Ấm | 3 | 409 (402–421) → 368 (368–421) | 421 → 421 | 4 (3–4) → 4 | 16 (10–16) → 16 (16–19) | 0 → 0 |
| Đã lưu | Lạnh | 3 | 369 (359–375) → 342 (341–373) | 375 → 373 | 6 (6–10) → 7 (6–10) | 22 (20–26) → 21 (21–26) | 0 → 0 |
| Đã lưu | Ấm | 3 | 359 (328–368) → 354 (330–368) | 368 → 368 | 10 (6–10) → 9 (7–11) | 26 (19–26) → 33 (20–34) | 0 → 0 |
| Tin nhắn | Lạnh | 3 | 388 (379–423) → 366 (365–400) | 423 → 400 | 3 → 3 (2–3) | 26 (22–27) → 26 (21–27) | 0 → 0 |
| Tin nhắn | Ấm | 3 | 383 (371–404) → 342 (314–351) | 404 → 351 | 2 (2–3) → 2 (2–3) | 21 (20–27) → 22 (21–26) | 0 → 0 |
| Ý tưởng | Lạnh | 3 | 396 (358–420) → 344 (307–361) | 420 → 361 | 6 (3–6) → 6 (3–7) | 10 (7–10) → 10 (6–18) | 0 → 0 |
| Ý tưởng | Ấm | 3 | 354 (297–366) → 310 (290–364) | 366 → 364 | 4 (3–7) → 4 (4–7) | 7 (2–18) → 8 (6–18) | 0 → 0 |
| Lịch trình | Lạnh | 3 | 337 (336–382) → 359 (329–393) | 382 → 393 | 3 (3–4) → 3 (3–4) | 16 (14–16) → 16 | 0 → 0 |
| Lịch trình | Ấm | 3 | 327 (316–352) → 324 (298–332) | 352 → 332 | 3 (3–8) → 3 | 16 (15–16) → 15 (15–16) | 0 → 0 |
| Hôm nay | Lạnh | 3 | 379 (350–393) → 339 (338–384) | 393 → 384 | 9 → 9 (9–10) | 21 (18–24) → 21 (18–25) | 0 → 0 |
| Hôm nay | Ấm | 3 | 359 (315–377) → 316 (292–339) | 377 → 339 | 8 (8–9) → 8 (8–9) | 18 (18–24) → 18 (18–21) | 0 → 0 |

### Dung lượng phản hồi

Dung lượng dùng byte. API đếm phần thân phản hồi hoàn thành trước mốc chụp số liệu của máy chủ. Ảnh đếm các phản hồi ảnh thành công đã bắt đầu ở trình duyệt trong cửa sổ đo. Hai nhóm có thể trùng. Cột thiếu đếm số phản hồi không đọc được kích thước.

| Màn hình | px | Vòng | API B | Ảnh B | Thiếu | Bị chặn ngoài máy |
| --- | --- | --- | --- | --- | --- | --- |
| Cộng đồng | 390 | Lạnh | 14.548 (14.377–14.548) → 14.548 (14.377–14.548) | 0 → 0 | 0 → 0 | 0 → 0 |
| Cộng đồng | 390 | Ấm | 14.377 (14.377–14.876) → 14.377 (14.377–14.433) | 0 → 0 | 0 → 0 | 0 → 0 |
| Khám phá | 390 | Lạnh | 6.867 (6.864–129.295) → 6.267 (6.181–129.253) | 88.486 (88.486–93.948) → 0 | 2 → 2 | 0 → 0 |
| Khám phá | 390 | Ấm | 129.248 (6.301–129.310) → 129.172 (6.264–129.253) | 88.486 → 0 | 4 → 4 | 0 → 0 |
| Đã lưu | 390 | Lạnh | 81.378 → 81.378 (81.378–81.382) | 0 → 0 | 0 → 3 | 0 → 0 |
| Đã lưu | 390 | Ấm | 81.378 → 81.378 | 0 → 0 | 0 → 0 | 0 → 0 |
| Tin nhắn | 390 | Lạnh | 1.003 (1.003–124.007) → 124.007 (1.003–124.007) | 0 → 0 | 2 → 2 | 0 → 0 |
| Tin nhắn | 390 | Ấm | 1.008 (1.003–124.007) → 1.008 (1.003–124.007) | 0 → 0 | 2 → 2 | 0 → 0 |
| Ý tưởng | 390 | Lạnh | 2.564 (2.564–35.984) → 2.564 (2.564–35.984) | 0 → 0 | 0 → 0 | 0 → 0 |
| Ý tưởng | 390 | Ấm | 35.984 (2.564–35.984) → 35.984 (2.564–35.984) | 0 → 0 | 0 → 0 | 0 → 0 |
| Lịch trình | 390 | Lạnh | 868 (868–36.595) → 868 (868–36.595) | 0 → 0 | 0 → 0 | 0 → 0 |
| Lịch trình | 390 | Ấm | 868 → 868 (868–873) | 0 → 0 | 0 → 0 | 0 → 0 |
| Hôm nay | 390 | Lạnh | 116.351 (83.102–126.895) → 116.378 (83.129–116.378) | 0 (0–183.944) → 0 | 0 → 0 | 0 → 0 |
| Hôm nay | 390 | Ấm | 82.931 (82.931–116.351) → 82.958 (82.958–116.378) | 0 → 0 | 0 → 0 | 0 → 0 |
| Cộng đồng | 1536 | Lạnh | 14.548 (14.386–14.548) → 15.152 (15.010–15.152) | 0 → 0 | 3 → 0 | 0 → 0 |
| Cộng đồng | 1536 | Ấm | 14.377 → 14.511 (14.482–15.010) | 0 → 0 | 0 → 2 | 0 → 0 |
| Khám phá | 1536 | Lạnh | 6.330 (6.295–129.334) → 6.315 (6.172–129.181) | 193.720 (0–225.618) → 0 | 2 → 1 | 0 → 0 |
| Khám phá | 1536 | Ấm | 129.284 (6.296–129.308) → 129.293 (6.313–129.388) | 225.618 (211.860–225.618) → 0 | 3 → 4 | 0 → 0 |
| Đã lưu | 1536 | Lạnh | 81.378 (81.378–88.805) → 81.412 (81.378–88.805) | 0 → 0 | 0 → 2 | 0 → 0 |
| Đã lưu | 1536 | Ấm | 88.805 (81.378–88.805) → 81.477 (81.407–88.896) | 0 → 0 | 0 → 2 | 0 → 0 |
| Tin nhắn | 1536 | Lạnh | 125.324 (2.325–125.324) → 125.324 (2.320–125.324) | 0 → 0 | 2 → 1 | 0 → 0 |
| Tin nhắn | 1536 | Ấm | 2.320 (2.320–125.324) → 2.320 (2.320–125.324) | 0 → 0 | 3 → 2 | 0 → 0 |
| Ý tưởng | 1536 | Lạnh | 9.991 (9.991–35.984) → 10.082 (9.991–35.984) | 0 → 0 | 1 → 0 | 0 → 0 |
| Ý tưởng | 1536 | Ấm | 35.984 (10.082–46.528) → 46.528 (10.082–46.528) | 0 → 0 | 1 → 1 | 0 → 0 |
| Lịch trình | 1536 | Lạnh | 1.031 (1.031–1.036) → 1.031 (1.031–1.036) | 0 → 0 | 0 → 0 | 0 → 0 |
| Lịch trình | 1536 | Ấm | 1.031 (1.031–36.758) → 1.031 | 0 → 0 | 0 → 0 | 0 → 0 |
| Hôm nay | 1536 | Lạnh | 116.351 (83.102–116.351) → 116.378 (83.129–126.922) | 0 → 0 | 0 → 0 | 0 → 0 |
| Hôm nay | 1536 | Ấm | 82.931 (82.931–116.351) → 82.958 (82.958–116.378) | 0 → 0 | 0 → 0 | 0 → 0 |

### Khám phá sau khi tải thêm

Mỗi cỡ có một lần mở rồi tải thêm một trang. Chỉ đo phản hồi trong /assets/catalog/. Không gộp phép đo này vào 84 lần mở. Nguồn [gốc](../../output/QA27/initial-B14/grid.json) và [mới](../../output/QA27/R54-speed/grid.json).

| px | Thẻ | Trùng mã | Cùng vị trí | Ảnh danh mục | Hình minh họa | Thẻ có nút đè chữ | Ảnh B | Vị trí thẻ 12 px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390 | 40 → 40 | 36 | 12 | 10 → 9 | 0 → 0 | 0 → 0 | 264.398 → 155.842 | 1654 → 1670 |
| 1536 | 40 → 40 | 36 | 12 | 10 → 9 | 0 → 0 | 0 → 0 | 646.434 → 475.844 | 885 → 953 |

Các thẻ và thứ tự xuất hiện khác nhau giữa hai bản. Số ảnh danh mục cũng khác. Chưa thể quy chênh lệch dung lượng cho cách nén hay tốc độ tải ảnh.

## Ghi chi phí riêng ở 390 px

Từ khi nhập đến lúc hộp thoại đóng và dòng mới hiện. Mỗi lần gửi đúng một khoản 57.000–62.000 ₫ cho Ăn uống. Lạnh là lần ghi đầu khi vào biểu mẫu. Ấm có thao tác nhập thử, xóa rồi đóng và mở lại trước khi đo. Sáu lần dùng cùng sổ, số dòng tăng dần. Nguồn [gốc](../../output/QA27/initial-B14/expenses.json) và [mới](../../output/QA27/R54-speed/expenses.json).

| Vòng | n mỗi lượt | Thời gian ms | P95 ms | Gọi API | Đọc | Ghi | API B |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lạnh | 3 | 179,6 (151,5–184,7) → 173,3 (162,6–236) | 184,7 → 236 | 4 → 4 | 26 (22–27) → 27 (23–28) | 4 → 4 | 4.393 (3.545–4.675) → 4.587 (3.737–4.869) |
| Ấm | 3 | 159 (155,7–195,2) → 153,7 (153,2–158,2) | 195,2 → 158,2 | 4 → 4 | 25 (23–28) → 26 (24–29) | 4 → 4 | 4.111 (3.829–4.957) → 4.305 (4.023–5.151) |

## Kiểm tra trạng thái Đã lưu

Tìm “cà phê Đà Lạt” ba lần trong cùng phiên ở mỗi chiều rộng. Đếm truy vấn trạng thái ở trình duyệt và số đọc của toàn quy trình tìm kiếm. Lần đầu tách riêng, hai lần sau gộp trung vị và khoảng dao động. Chênh lệch toàn trang có thể gồm cả thay đổi khác trong Khám phá.

| Lượt | px | Thẻ mỗi lần | Gọi trạng thái từng lần | Đọc lần đầu | Đọc hai lần sau | Đổi so với R14, hai lần sau |
| --- | --- | --- | --- | --- | --- | --- |
| [R14-anchors](../../output/QA27/R14-anchors/markers.json) | 390 | 4 | lẻ + lẻ + lẻ + lẻ / lẻ + lẻ + lẻ + lẻ / lẻ + lẻ + lẻ + lẻ | 50 | 45 | 0% |
| [R15-batch](../../output/QA27/R15-batch/markers.json) | 390 | 4 | lô 4 / lô 4 / lô 4 | 44 | 39 | -13,3% |
| [R54-join](../../output/QA27/R54-join/markers.json) | 390 | 4 | lô 4 / lô 4 / lô 4 | 39 | 34 | -24,4% |
| [R14-anchors](../../output/QA27/R14-anchors/markers.json) | 1536 | 4 | lẻ + lẻ + lẻ + lẻ / lẻ + lẻ + lẻ + lẻ / lẻ + lẻ + lẻ + lẻ | 47 | 45 | 0% |
| [R15-batch](../../output/QA27/R15-batch/markers.json) | 1536 | 4 | lô 4 / lô 4 / lô 4 | 41 | 39 | -13,3% |
| [R54-join](../../output/QA27/R54-join/markers.json) | 1536 | 4 | lô 4 / lô 4 / lô 4 | 36 | 34 | -24,4% |

### Đối chứng 30 dấu lưu

Mỗi mẫu gọi 30 yêu cầu riêng song song hoặc một yêu cầu lô, kiểm cùng thứ tự và giá trị. Số đọc gồm cả cấp quyền cho API. R14 thiếu đường dẫn lô, phần kiểm thử đó trượt. Dấu gạch là chưa đo. Hai lượt sau còn kiểm tra tách người dùng và từ chối đầu vào sai.

| Lượt | Đã lưu / 30 | n lẻ / lô | Đọc lẻ | Đọc lô | Đổi số đọc | ms lẻ | ms lô | P95 ms lẻ / lô |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R14-anchors | 0 | 6 / 0 | 60 | — | — | 98,8 (94–108,3) | — | 108,3 / — |
| R14-anchors | 3 | 6 / 0 | 60 | — | — | 83,6 (73–88,6) | — | 88,6 / — |
| R14-anchors | 30 | 6 / 0 | 60 | — | — | 77,6 (71,2–95) | — | 95 / — |
| R15-batch | 0 | 6 / 6 | 60 | 2 | -96,7% | 89,8 (74,5–108) | 30,1 (14,4–31,5) | 108 / 31,5 |
| R15-batch | 3 | 6 / 6 | 60 | 4 | -93,3% | 97 (81,3–116,8) | 29,1 (24,3–39,5) | 116,8 / 39,5 |
| R15-batch | 30 | 6 / 6 | 60 | 31 | -48,3% | 97,1 (90,5–146) | 35,7 (30–42,3) | 146 / 42,3 |
| R54-join | 0 | 6 / 6 | 60 | 2 | -96,7% | 82,4 (65,5–95,8) | 30,6 (19,1–37,8) | 95,8 / 37,8 |
| R54-join | 3 | 6 / 6 | 60 | 4 | -93,3% | 83 (76–100,5) | 31 (27,7–31,6) | 100,5 / 31,6 |
| R54-join | 30 | 6 / 6 | 60 | 31 | -48,3% | 69,1 (62,7–79,5) | 32,3 (31,1–44,4) | 79,5 / 44,4 |

## Tải tăng rồi hạ

Ba đợt có lần lượt 1, 3 và 1 tài khoản giả lập hoạt động đồng thời. Mỗi tài khoản lặp tám vòng, mỗi vòng bật hoặc tắt một dấu lưu, kiểm tra sáu dấu và lấy 12 kết quả Khám phá không trùng. Gọi API trực tiếp trong tiến trình. Không có độ trễ mạng công cộng hay thời gian dựng giao diện.

Đã hoàn thành 120 thao tác trong 3,394 giây tính cả dọn dữ liệu, 0 lỗi. Ngưỡng dừng gồm một lỗi, một thao tác từ 2,5 giây, tổng từ 90 giây hoặc bộ nhớ heap từ 1 GiB. Số đọc và ghi lấy trước dọn dữ liệu.

| Đợt | Đồng thời tối đa | Hoàn tất | Còn chờ | Đọc | Ghi | CPU ms | Heap MiB trước → sau | P95 vòng sự kiện ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 24 | 0 | 99 | 8 | 469 | 137,2 → 122,2 | 16,6 |
| 2 | 3 | 72 | 0 | 288 | 24 | 516 | 122,3 → 144 | 18,8 |
| 3 | 1 | 24 | 0 | 96 | 8 | 234 | 144,1 → 163,4 | 16,8 |

| Đợt | Thao tác | n | Trung vị (khoảng) ms | P95 ms |
| --- | --- | --- | --- | --- |
| 1 | Lưu hoặc bỏ lưu | 8 | 95,1 (77,1–101,3) | 101,3 |
| 1 | Đối chiếu 6 dấu | 8 | 29,7 (23,4–32,3) | 32,3 |
| 1 | Khám phá | 8 | 32,5 (29,8–46) | 46 |
| 2 | Lưu hoặc bỏ lưu | 24 | 43,3 (19,9–86,9) | 86,2 |
| 2 | Đối chiếu 6 dấu | 24 | 10,3 (8–14,2) | 13,8 |
| 2 | Khám phá | 24 | 31,3 (22,6–58,9) | 43,7 |
| 3 | Lưu hoặc bỏ lưu | 8 | 91,9 (82,6–94,7) | 94,7 |
| 3 | Đối chiếu 6 dấu | 8 | 30,9 (13,3–32) | 32 |
| 3 | Khám phá | 8 | 31,5 (21,5–40,2) | 40,2 |

## Ước lượng theo một lần thành công

Mỗi hàng lấy tổng số đo chia số lần hoàn thành. Các màn hình được cân đều hai cỡ, hai vòng và ba phiên. Mốc hoàn thành là thấy thành phần mục tiêu, hoặc thấy đúng dòng mới khi ghi khoản chi. Đây là trung bình phục vụ dự toán.

| Tác vụ | n | Gọi API | Đọc | Ghi | API B | Ảnh B mới | Đổi số đọc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cộng đồng | 12 | 6,08 → 6,08 | 40,08 → 44,67 | 0 → 0 | 14.476,33 → 14.664,75 | ≥ 0 | +11,4% |
| Khám phá | 12 | 3,67 → 3,58 | 15,58 → 14,08 | 0 → 0 | 67.894,33 → 67.754,33 | ≥ 0 | -9,6% |
| Đã lưu | 12 | 7 → 7,25 | 21,58 → 22,92 | 0 → 0 | 83.234,75 → 82.637,25 | ≥ 0 | +6,2% |
| Tin nhắn | 12 | 2,58 → 2,58 | 21,58 → 22,67 | 0 → 0 | 52.914 → 63.163,92 | ≥ 0 | +5% |
| Ý tưởng | 12 | 3,67 → 3,83 | 7 → 8,5 | 0 → 0 | 22.017 → 22.903,25 | ≥ 0 | +21,4% |
| Lịch trình | 12 | 3,08 → 3,08 | 11 → 11,42 | 0 → 0 | 6.904,42 → 3.927,58 | 0 | +3,8% |
| Hôm nay | 12 | 8,83 → 8,75 | 20,17 → 20,33 | 0 → 0 | 100.548,17 → 100.575,17 | 0 | +0,8% |
| Ghi chi phí | 6 | 4 → 4 | 25,17 → 26,17 | 4 → 4 | 4.251,67 → 4.445,33 | chưa đo | +4% |
| Vòng tải hỗn hợp mới | 40 | 3 | 12,08 | 1 | chưa đo | chưa đo | — |

- Ví dụ với 1.000 vòng tải có cùng tỷ lệ bật và tắt dấu lưu, dự kiến 12.075 đơn vị đọc và 1.000 thao tác ghi, dựa trên 40 vòng thành công. Không ngoại suy từ ba người đồng thời sang tải công khai.
- Chi phí tài liệu cho một lần thành công xấp xỉ số đọc bình quân nhân đơn giá đọc cộng số ghi bình quân nhân đơn giá ghi, với giả định mọi thao tác ghi cùng giá. Khi lập hóa đơn cần tách xóa, trừ hạn mức theo ngày và cộng chi phí chỉ mục, truyền dữ liệu thực, lưu trữ và máy chủ.
- Bộ đếm máy chủ ước lượng mỗi luồng đọc tối thiểu một lượt hoặc số tài liệu được yêu cầu, tăng thêm khi nhận nhiều tài liệu hơn. Ghi đếm các mục trong lệnh commit thành công, gồm cả xóa. Không có số dòng chỉ mục quét, chi phí nghe trực tiếp ở trình duyệt, byte nén trên mạng, bộ nhớ đệm CDN hay đơn giá của dự án. Không thể xác nhận còn trong gói miễn phí.
- Các đo đạc chỉ tính tới mốc đã nêu. Yêu cầu hoàn thành muộn hoặc hoạt động nền có thể lệch cửa sổ đếm. Mẫu không đủ ước lượng lỗi hiếm, tỷ lệ quay lại hoặc số lần thử lại trên kết nối yếu.

## Độ tin cậy của nguồn

| Lượt | Edge | Node | Mã sản phẩm đầu lượt | Ổn định đến cuối đợt | Mô-đun liên quan |
| --- | --- | --- | --- | --- | --- |
| [initial-B14](../../output/QA27/initial-B14/run.json) | [159.0.4402.78](../../output/QA27/initial-B14/environment.json) | v24.19.0 | chưa ghi | chưa ghi | baseline đạt |
| [R54-speed](../../output/QA27/R54-speed/run.json) | [159.0.4402.78](../../output/QA27/R54-speed/environment.json) | v24.19.0 | d55e36d4cad2 | Có | baseline đạt |
| [R14-anchors](../../output/QA27/R14-anchors/run.json) | [159.0.4402.78](../../output/QA27/R14-anchors/environment.json) | v24.19.0 | 758081064c39 | Có | markers trượt |
| [R15-batch](../../output/QA27/R15-batch/run.json) | [159.0.4402.78](../../output/QA27/R15-batch/environment.json) | v24.19.0 | 5259f593c546 | Có thay đổi | markers đạt |
| [R54-join](../../output/QA27/R54-join/run.json) | [159.0.4402.78](../../output/QA27/R54-join/environment.json) | v24.19.0 | d55e36d4cad2 | Có | markers đạt, pressure đạt |

Đối chiếu theo từng mô-đun. Lượt có mã nguồn thay đổi chỉ cung cấp dữ liệu tham khảo. Hai lượt đích trùng mã sản phẩm khi bắt đầu. Tất cả có cùng mã nguồn kịch bản tạo dữ liệu. Trạng thái sau các tác vụ trước trong cùng lượt vẫn có thể khác nhau.

Cách đo được ghi trong [bộ đo trang](../../src/scripts/qa96/benchmark.mjs), [ghi khoản chi](../../src/scripts/qa96/money-cost.mjs), [lưới](../../src/scripts/qa96/grid.mjs), [đọc dấu lưu](../../src/scripts/qa27/markers.mjs), [tải đồng thời](../../src/scripts/qa27/pressure.mjs) và [bộ đếm](../../src/scripts/qa96/lab.mjs).

## Đo lại tới khi hết yêu cầu ngắn

Đối chiếu mã Git 2e3e4040 với bản đích bằng [48 lượt mở theo cặp](../../output/QA27/R56-browse-1/steady.json). Mỗi nhóm 6 cặp từ 3 phiên, mỗi phiên có lần mở thứ nhất và thứ hai. Đảo thứ tự hai phiên bản và thứ tự trang. Cùng 24 bài thử và cùng một dấu lưu Đà Lạt. Tắt học theo hành vi. Cả hai bản đều đọc tệp ứng dụng trên máy qua trình duyệt không dùng bộ nhớ đệm HTTP. Không gộp các mẫu này với phép đo 84 lượt ở trên.

Mốc sớm là khi nhận được thẻ đầu hoặc liên kết Đà Lạt qua hai khung. Mốc cuối phải qua 2 giây và thêm ít nhất 850 ms yên sau phản hồi hữu hạn cuối. Loại luồng nghe kéo dài khỏi điều kiện chờ. Số dưới đây là trung bình đơn vị đọc ước tính qua API trên mỗi lần mở, số dương ở cột chênh là tăng.

| Trang và độ rộng | Cùng tập đích / thứ tự | Sớm cũ → mới | 2 giây cũ → mới | Cuối cũ → mới | Chênh cuối trung bình [min, max] |
|---|---:|---:|---:|---:|---:|
| Cộng đồng 390 | 6 / 6 | 37,17 → 39,17 | 52,17 → 52 | 52,17 → 52 | -0,17 [-3, 3] |
| Đã lưu 390 | 6 / 6 | 18,67 → 18,67 | 26,83 → 25,67 | 26,83 → 25,67 | -1,17 [-7, 0] |
| Cộng đồng 1536 | 6 / 6 | 38 → 46 | 70 → 70 | 70 → 70 | 0 [0, 0] |
| Đã lưu 1536 | 6 / 6 | 18,67 → 18,67 | 25,67 → 26,83 | 25,67 → 26,83 | 1,17 [-4, 7] |

Với Đã lưu, tập đích chỉ so liên kết Đà Lạt. Với bảng tin, so các ID xuất hiện khi đo xong. Khác thứ tự hoặc tập bài có thể đổi chi phí theo nội dung. Đo riêng lệnh đọc khi đã đăng nhập, không tính đăng nhập, khởi tạo, dọn dữ liệu, chỉ mục, CDN hay lưu lượng tới bộ nghe ở máy khách. Mốc 2 giây không phải phép đo tốc độ ảnh.

Tổng theo từng yêu cầu khớp bộ đếm độc lập trong cả 48 lần mở. Dưới đây chỉ liệt kê đường dẫn thay đổi trung bình theo từng nhóm sau khi làm tròn.

| Trang | Đường dẫn | Cũ | Mới |
|---|---|---:|---:|
| Cộng đồng 390 | `/v1/account` | 37,17 | 37 |
| Đã lưu 390 | `/v1/posts/9999999999998-demo-hoi-an-photo/media/:id` | 8,17 | 7 |
| Đã lưu 1536 | `/v1/posts/9999999999998-demo-hoi-an-photo/media/:id` | 7 | 8,17 |

### Độ phân tán khi kết thúc mỗi lần mở

| Trang | Trung vị cũ [min, max] | Trung vị mới [min, max] | Số cặp giảm / bằng / tăng | Lần còn đọc sau hai giây |
|---|---:|---:|---:|---:|
| Cộng đồng 390 | 51,5 [51, 54] | 51 [51, 54] | 3 / 1 / 2 | 0 / 12 |
| Đã lưu 390 | 25 [25, 36] | 25 [25, 29] | 1 / 5 / 0 | 0 / 12 |
| Cộng đồng 1536 | 70 [70, 70] | 70 [70, 70] | 0 / 6 / 0 | 0 / 12 |
| Đã lưu 1536 | 25 [25, 29] | 25 [25, 32] | 1 / 3 / 2 | 0 / 12 |

Cột cuối gộp cả hai bản trong 12 lần mở mỗi hàng. Các lần thuộc cùng phiên có liên quan với nhau. Số liệu chỉ mô tả màn vừa mở, chưa tính đến thao tác cuộn và người bật học theo hành vi.

Trong [lượt trước khi sửa phòng chat](../../output/QA27/R45-browse/steady.json), Cộng đồng 390 px từng giảm khoảng 13% do số lần gọi cẩm nang khác nhau. Ở lượt này, cả hai bản đều không đọc cẩm nang trên 390 px. Chênh lệch còn 0,17 lượt. Trên 1.536 px, hai bản cùng đọc 70 ở cả sáu cặp dù tại mốc sớm bản mới đã đọc nhiều hơn.
Trung vị Đã lưu là 25 ở cả hai khổ và cả hai bản. Trong đúng một lần mở ở bản cũ 390 px và một lần ở bản mới 1.536 px, yêu cầu ảnh cần 14 đơn vị thay vì 7. Đó là nguồn gốc chênh lệch 1,17 ở trung bình mỗi khổ. Chưa đủ mẫu để quy chênh lệch cho thay đổi mã hay công bố tiết kiệm 50% trên Đã lưu.

## Chi phí của sáu truy vấn tìm địa điểm

[Dữ liệu từng truy vấn](../../output/QA27/R58-mixed-1/query-cost.json) và [phép đo](../../src/scripts/qa27/query-cost.mjs) đối chiếu Git 2e3e4040 với bản tại máy. Edge đăng nhập riêng, cùng dữ liệu, không bật học hành vi. Mỗi khổ và phiên bản có ba phiên. Mỗi phiên nhập sáu câu, sau đó lặp lại trong cùng tab. Đổi thứ tự hai bản giữa các phiên. Trình duyệt tắt bộ nhớ đệm HTTP ở cả hai lượt.

Đích chuẩn là bốn quán cà phê Đà Lạt hoặc ba quán bún bò Huế. Tính cả nơi chưa rõ giá trong số địa điểm tìm được. Vị trí đầu xét trên các liên kết địa điểm trong vùng nội dung, loại liên kết lặp. Một lượt rỗng sai nếu không tìm được bất kỳ mã chuẩn nào. Kiểm riêng giá bằng [biên 100.000 đồng](../../output/QA27/R56-query-1/boundary.json).

Thời gian từ sự kiện nhập đến khi có ít nhất một liên kết đúng ở hai khung liên tiếp. Loại mẫu đã có đích trên trang trước khi nhập hoặc không quan sát được đích. Với mẫu còn lại dùng trung vị và p95 theo thứ hạng gần nhất, kèm cỡ mẫu. Mẫu nhỏ chỉ có tính mô tả. Lượt đọc, ghi và dung lượng API tính đến khi không còn yêu cầu ngắn trong ít nhất 850 ms sau mốc 600 ms. Không gồm lần mở trang hay đăng nhập, bộ nghe, phí chỉ mục hoặc CDN.

| Khổ | Lượt | Bản | Đủ tập /18 | Đúng đầu /18 | Rỗng sai /18 | Có giờ đo | p50 / p95 ms | Đọc TB | Ghi TB | KB API TB |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 390 | Đầu | Git | 6 | 6 | 9 | 7 | 212 / 222 | 25,33 | 0 | 3,05 |
| 390 | Đầu | Mới | 18 | 18 | 0 | 15 | 196 / 247 | 25 | 0 | 3,19 |
| 390 | Lặp | Git | 6 | 6 | 9 | 9 | 193 / 202 | 25,33 | 0 | 2,91 |
| 390 | Lặp | Mới | 18 | 18 | 0 | 18 | 193 / 202 | 25 | 0 | 3,05 |
| 1536 | Đầu | Git | 6 | 6 | 9 | 8 | 202 / 212 | 25,33 | 0 | 3,05 |
| 1536 | Đầu | Mới | 18 | 18 | 0 | 16 | 194 / 222 | 25 | 0 | 3,19 |
| 1536 | Lặp | Git | 6 | 6 | 9 | 9 | 190 / 204 | 25,33 | 0 | 2,91 |
| 1536 | Lặp | Mới | 18 | 18 | 0 | 18 | 187 / 205 | 25 | 0 | 3,05 |

### Chi tiết câu tìm

| Câu | Bản | Đủ tập /12 | Đúng đầu /12 | Rỗng sai /12 | Có giờ đo | p50 / p95 ms | Đọc TB | Gọi API TB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Bún bò Huế | Git | 12 | 12 | 0 | 9 | 187 / 222 | 29 | 7,5 |
| Bún bò Huế | Mới | 12 | 12 | 0 | 7 | 189 / 207 | 25 | 5,5 |
| coffee in da lat under 50k | Git | 0 | 0 | 12 | 0 | — | 23 | 5 |
| coffee in da lat under 50k | Mới | 12 | 12 | 0 | 12 | 205 / 247 | 25 | 5 |
| Bún bò Huế dưới 50k | Git | 0 | 0 | 12 | 0 | — | 23 | 4 |
| Bún bò Huế dưới 50k | Mới | 12 | 12 | 0 | 12 | 190 / 194 | 25 | 5 |
| cà phê Đà Lạt dưới 100k | Git | 12 | 12 | 0 | 12 | 204 / 214 | 31 | 8 |
| cà phê Đà Lạt dưới 100k | Mới | 12 | 12 | 0 | 12 | 195 / 199 | 25 | 5 |
| bún bò huế tối đa 50k | Git | 0 | 0 | 12 | 0 | — | 23 | 4 |
| bún bò huế tối đa 50k | Mới | 12 | 12 | 0 | 12 | 192 / 202 | 25 | 5 |
| ca phe da la | Git | 0 | 0 | 0 | 12 | 194 / 201 | 23 | 4 |
| ca phe da la | Mới | 12 | 12 | 0 | 12 | 190 / 221 | 25 | 5 |

### So khi hai bản cùng tìm đúng

Trong 72 cặp cùng câu, kích thước, phiên và lượt, có 24 cặp tìm đủ tập và có đích phù hợp ở vị trí đầu trên cả hai bản. Trung bình số đọc trong nhóm này là 30 → 25. Có 18 cặp đo được cả hai thời gian. p50 / p95 trong nhóm đó là 193 / 214 → 193 / 199 ms. Đo tới liên kết đúng đầu tiên, các yêu cầu khác có thể còn đang xử lý.
Ở 48 cặp còn lại, kết quả khác nhau. Không tính các câu trả thiếu hoặc rỗng là tác vụ thành công khi so độ trễ. Chênh lệch số đọc ở nhóm này có thể xuất phát từ chính việc nay hiện thêm kết quả, gồm cả trạng thái đã lưu.

| Khổ | Lượt | Số cặp tìm đúng cả hai | Đọc TB Git → mới | Số cặp có giờ đo | p50 / p95 ms Git → mới |
|---|---|---:|---:|---:|---:|
| 390 | Đầu | 6 | 30 → 25 | 3 | 213 / 214 → 199 / 199 |
| 390 | Lặp | 6 | 30 → 25 | 6 | 192 / 202 → 190 / 198 |
| 1536 | Đầu | 6 | 30 → 25 | 3 | 210 / 212 → 194 / 198 |
| 1536 | Lặp | 6 | 30 → 25 | 6 | 186 / 204 → 193 / 196 |
