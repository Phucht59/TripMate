# Đo bản gốc và bản tích hợp

Mỗi ô là trung vị [nhỏ nhất–lớn nhất], 3 lượt trên mỗi bản, cùng máy, Edge và cấu hình thử. Mỗi lần mở là một điều hướng đầy đủ. Phiên Edge vừa đăng nhập dùng lại hồ sơ trong một vòng, đi qua 7 trang theo thứ tự đảo qua từng lượt. Lượt đầu và mở lại đi riêng. Bộ chặn mạng có thể vô hiệu hóa cache HTTP. Không coi đây là phép đo cache nóng của dịch vụ thật.

Mốc bắt đầu của trang là lúc điều hướng, kết thúc ở hai khung hình liên tiếp có nội dung cần dùng. Ví dụ với Đã lưu là liên kết hồ, Tin nhắn là luồng nhóm, Cộng đồng là bài đầu, Khám phá là thẻ đầu. Không phải tốc độ tải xong mọi ảnh. Với chi phí là từ sự kiện nhập câu đến lúc hộp đóng và ghi chú xuất hiện, gồm thao tác bấm nút của bộ thử. Lần mở lại đã mở rồi đóng trình soạn một lần. Dùng con số như dấu hiệu cần điều tra, không suy ra p95 hay năng lực hệ thống thật.

Mỗi cặp đi từ bản gốc Time0B sang bản tích hợp Time1. Chỉ đếm yêu cầu, phản hồi API và đọc ghi đã quan sát đến mốc đo. Các phản hồi đến sau mốc đó có thể làm hai lượt có số khác nhau. Không gộp với số cho toàn hành trình.

| Màn | Khung | Lượt | Thời gian (ms) | Yêu cầu API | Đọc ước lượng | Ghi ước lượng |
|---|---|---|---|---|---|---|
| Cộng đồng | 390 | Đầu | 383 [376–467] → 443 [360–455] | 6 [6–6] → 6 [6–7] | 39 [39–40] → 40 [39–41] | 0 [0–0] |
| Cộng đồng | 390 | Lại | 347 [339–413] → 349 [346–390] | 6 [5–6] → 5 [5–6] | 39 [37–45] → 42 [39–45] | 0 [0–0] |
| Khám phá | 390 | Đầu | 424 [420–445] → 421 [386–448] | 4 [3–4] → 4 [4–4] | 17 [13–19] → 19 [17–25] | 0 [0–0] |
| Khám phá | 390 | Lại | 392 [361–400] → 412 [386–458] | 4 [4–4] | 16 [16–17] | 0 [0–0] |
| Đã lưu | 390 | Đầu | 363 [329–389] → 346 [343–354] | 6 [6–6] → 6 [6–8] | 20 [18–23] → 22 [18–26] | 0 [0–0] |
| Đã lưu | 390 | Lại | 330 [319–334] → 348 [326–348] | 6 [6–6] | 18 [18–18] → 18 [18–20] | 0 [0–0] |
| Tin nhắn | 390 | Đầu | 371 [351–536] → 378 [322–533] | 3 [2–3] → 3 [3–3] | 23 [18–30] | 0 [0–0] |
| Tin nhắn | 390 | Lại | 332 [323–342] → 385 [372–386] | 2 [2–3] | 18 [17–23] → 18 [18–23] | 0 [0–0] |
| Ý tưởng | 390 | Đầu | 348 [343–784] → 375 [337–474] | 3 [2–4] → 3 [2–3] | 4 [2–9] → 4 [2–8] | 0 [0–0] |
| Ý tưởng | 390 | Lại | 315 [281–321] → 300 [295–310] | 3 [2–3] → 3 [3–4] | 7 [2–10] | 0 [0–0] |
| Lịch trình | 390 | Đầu | 348 [340–357] → 373 [355–985] | 2 [2–2] → 3 [2–7] | 5 [5–8] → 6 [5–19] | 0 [0–0] |
| Lịch trình | 390 | Lại | 358 [297–380] → 305 [304–337] | 2 [2–3] → 2 [2–2] | 6 [5–7] → 5 [5–8] | 0 [0–0] |
| Hôm nay | 390 | Đầu | 421 [368–440] → 422 [345–438] | 9 [9–11] → 9 [9–10] | 21 [18–27] → 18 [16–20] | 0 [0–0] |
| Hôm nay | 390 | Lại | 332 [313–356] → 353 [316–375] | 8 [8–9] | 17 [16–24] → 18 [18–21] | 0 [0–0] |
| Cộng đồng | 1536 | Đầu | 409 [404–507] → 399 [359–409] | 7 [7–10] → 7 [6–7] | 42 [39–48] → 39 [38–40] | 0 [0–0] |
| Cộng đồng | 1536 | Lại | 351 [340–360] → 341 [330–368] | 6 [6–6] | 38 [37–41] → 37 [37–38] | 0 [0–0] |
| Khám phá | 1536 | Đầu | 438 [419–461] → 426 [392–488] | 3 [3–4] | 12 [12–16] | 0 [0–0] |
| Khám phá | 1536 | Lại | 395 [379–405] → 372 [360–390] | 4 [3–4] | 16 [9–16] | 0 [0–0] |
| Đã lưu | 1536 | Đầu | 375 [366–434] → 402 [364–408] | 6 [6–10] → 8 [6–9] | 18 [18–26] → 22 [22–33] | 0 [0–0] |
| Đã lưu | 1536 | Lại | 343 [307–388] → 374 [318–393] | 9 [6–10] → 9 [6–11] | 26 [25–34] → 33 [22–34] | 0 [0–0] |
| Tin nhắn | 1536 | Đầu | 401 [356–468] → 396 [392–563] | 3 [2–3] | 26 [22–27] → 26 [21–27] | 0 [0–0] |
| Tin nhắn | 1536 | Lại | 343 [332–348] → 335 [332–341] | 3 [2–3] → 2 [2–3] | 21 [21–27] → 22 [21–26] | 0 [0–0] |
| Ý tưởng | 1536 | Đầu | 362 [332–412] → 365 [362–623] | 6 [3–7] → 6 [4–7] | 10 [6–18] → 10 [7–18] | 0 [0–0] |
| Ý tưởng | 1536 | Lại | 336 [286–342] → 306 [300–313] | 3 [3–7] → 4 [3–7] | 10 [6–18] → 10 [7–18] | 0 [0–0] |
| Lịch trình | 1536 | Đầu | 347 [324–381] → 341 [314–403] | 3 [3–3] | 16 [14–16] → 16 [15–17] | 0 [0–0] |
| Lịch trình | 1536 | Lại | 339 [300–385] → 298 [293–322] | 3 [3–3] | 16 [16–17] → 16 [14–16] | 0 [0–0] |
| Hôm nay | 1536 | Đầu | 429 [376–500] → 363 [356–400] | 10 [9–10] → 9 [9–9] | 20 [18–21] → 20 [18–25] | 0 [0–0] |
| Hôm nay | 1536 | Lại | 358 [292–393] → 328 [294–335] | 8 [8–9] → 9 [8–9] | 18 [16–20] → 18 [16–22] | 0 [0–0] |
| Ghi riêng | 390 | Đầu | 173 [153–187] → 160 [156–179] | 5 [5–5] → 4 [4–4] | 37 [33–38] → 26 [22–27] | 4 [4–4] |
| Ghi riêng | 390 | Lại | 160 [152–169] → 169 [165–172] | 5 [5–5] → 4 [4–4] | 36 [34–39] → 25 [23–28] | 4 [4–4] |

## Ảnh ở hai lô 20 thẻ

Phản hồi ảnh do trình duyệt nhận được đến lúc kiểm xong thứ tự lô hai. Các ảnh ngoài vùng nhìn có thể chưa được tải. Đếm byte thân phản hồi qua Playwright, không gán bằng dung lượng truyền trên dây.

- 390 px, 40 liên kết giống thứ tự. 232374 → 264398 byte, số tranh 23 → 0, số ảnh danh mục 10 → 10.
- 1536 px, 40 liên kết giống thứ tự. 646434 → 646434 byte, số tranh 23 → 0, số ảnh danh mục 10 → 10.

## Giới hạn

Bảng costs.tsv trong output/QA96 bổ sung số byte và số yêu cầu ngoài bị chặn. Có thể không có yêu cầu ảnh trong khoảng ngắn đo thao tác ghi. Phép đo Firestore chỉ theo dõi các luồng đọc do máy chủ ứng dụng gửi và số thao tác trong lệnh commit. Không đếm chi phí quét mục chỉ mục, các yêu cầu từ SDK trình duyệt, áp dụng quy tắc hay thời gian máy chủ thật. Khi có số liệu vận hành, tính riêng chi phí lượt đọc tính phí × đơn giá đọc, lượt ghi tính phí × đơn giá ghi, dữ liệu lưu và băng thông theo gói. Chưa đo tiền hoặc hạn mức miễn phí. Không bật theo dõi người dùng.
