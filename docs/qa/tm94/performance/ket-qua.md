# Đo lặp trên Edge 159.0.4402.78

Bản gốc `b86dbe94` và bản thử `bfd5007c`. Dữ liệu trên máy cục bộ, cùng kích thước, giá trị khởi tạo thứ tự gợi ý và điều kiện lưu tệp tĩnh. Mỗi dòng có 5 lần mỗi bản. Mỗi cặp số là trung vị / p75. Dấu trừ ở chênh lệch byte nghĩa là tải ít hơn. Mỗi lượt mở, tải lại và quay lại có 20 thẻ. Xem tiếp có 40 thẻ.

| Rộng | Hành động | Sẵn sàng gốc (ms) | Sẵn sàng mới (ms) | Byte gốc | Byte mới | Δ trung vị |
|---:|---|---:|---:|---:|---:|---:|
| 390 | Mở lạnh | 443 / 527 | 421 / 433 | 703075 / 713851 | 700229 / 707656 | -0.4% |
| 390 | Mở lại | 295 / 305 | 301 / 310 | 51870 / 51953 | 37660 / 37781 | -27.4% |
| 390 | Tải lại | 312 / 314 | 312 / 323 | 23722 / 24360 | 9077 / 9193 | -61.7% |
| 390 | Quay lại | 144 / 216 | 159 / 209 | 37279 / 37398 | 23995 / 24420 | -35.6% |
| 390 | Xem tiếp | 134 / 135 | 108 / 114 | 110220 / 114087 | 95756 / 99803 | -13.1% |
| 1440 | Mở lạnh | 421 / 433 | 470 / 489 | 875950 / 998228 | 873371 / 995051 | -0.3% |
| 1440 | Mở lại | 327 / 331 | 336 / 352 | 54432 / 54468 | 11370 / 40191 | -79.1% |
| 1440 | Tải lại | 333 / 382 | 322 / 325 | 26201 / 26237 | 11374 / 11604 | -56.6% |
| 1440 | Quay lại | 193 / 238 | 157 / 182 | 39414 / 39450 | 26368 / 26433 | -33.1% |
| 1440 | Xem tiếp | 145 / 174 | 159 / 186 | 185442 / 207636 | 171312 / 193902 | -7.6% |
| 1440 | Lỗi tùy chọn | 253 / 259 | 260 / 268 | 519137 / 519137 | 531454 / 531454 | 2.4% |

## Lần vẽ lưới đầu tiên

| Rộng | Lượt | Lưới gốc (ms) | Lưới mới (ms) | Δ trung vị | LCP gốc (ms) | LCP mới (ms) | CLS mới |
|---:|---|---:|---:|---:|---:|---:|---:|
| 390 | Mở lạnh | 389 / 429 | 343 / 348 | -11.8% | 420 / 468 | 384 / 388 | 0.0011 / 0.0011 |
| 390 | Mở lại | 224 / 226 | 214 / 216 | -4.5% | 260 / 268 | 260 / 264 | 0.0011 / 0.0011 |
| 390 | Tải lại | 201 / 219 | 219 / 220 | 9% | 252 / 264 | 256 / 260 | 0.0011 / 0.0011 |
| 1440 | Mở lạnh | 287 / 300 | 304 / 320 | 5.9% | 352 / 356 | 360 / 384 | 0.0018 / 0.0018 |
| 1440 | Mở lại | 217 / 220 | 205 / 243 | -5.5% | 268 / 284 | 256 / 284 | 0.0018 / 0.0018 |
| 1440 | Tải lại | 244 / 256 | 208 / 224 | -14.8% | 296 / 304 | 260 / 272 | 0.0018 / 0.0018 |

## Hàm phục vụ Khám phá

| Dữ liệu | Lượt | Trung vị (ms) | p75 (ms) | p95 (ms) | Khóa | Truy vấn | Hàng truy vấn | Ghi | Trúng cache nguồn |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Gốc · Mở lạnh | 12 | 101.1 | 119.6 | — | 56 | 3 | 48 | 0 | 0/12 |
| Gốc · Mở lại | 60 | 70.0 | 76.6 | 79.7 | 56 | 0 | 0 | 0 | 60/60 |
| Mới · Mở lạnh | 12 | 94.1 | 94.9 | — | 56 | 3 | 48 | 0 | 0/12 |
| Mới · Mở lại | 60 | 70.0 | 77.9 | 80.6 | 56 | 0 | 0 | 0 | 60/60 |

Chênh lệch p95 phục vụ nóng là 1.2%. Đây là thời gian của hàm lấy dữ liệu và xếp hạng, chưa gồm đường truyền, nén, đăng nhập và hiển thị. [Phương pháp và chi phí](README.md).

## Tài nguyên cho 1.000 đơn vị đo trên web

Lấy tổng từng chỉ tiêu trong năm lần mở lại của từng khổ màn hình, chia cho số trang hoặc số thẻ đủ điều kiện rồi nhân 1.000. Mỗi thẻ phải hiện ít nhất một nửa trong khoảng một giây lúc tab hoạt động. Với thẻ cao hơn khung nhìn, so với nửa chiều cao khung. Cột yêu cầu gồm cả tệp có sẵn trong cache. Khóa gồm cả lượt đọc không tìm thấy. Đây là đơn vị kỹ thuật trong cửa sổ quan sát, chưa tính giá.

| Bản | Rộng | Mẫu số × 1.000 | Yêu cầu | Trong cache | Gọi API | Khóa | Truy vấn | Ghi | Byte ảnh | Byte nguồn | Tổng byte |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Gốc | 390 | trang (n = 5) | 64800 | 53800 | 7000 | 15000 | 0 | 0 | 0 | 21271400 | 46527200 |
| Gốc | 390 | thẻ (n = 15) | 21600 | 17933 | 2333 | 5000 | 0 | 0 | 0 | 7090467 | 15509067 |
| Gốc | 1440 | trang (n = 5) | 72800 | 54200 | 13600 | 39200 | 1000 | 0 | 0 | 21271400 | 54344400 |
| Gốc | 1440 | thẻ (n = 45) | 8089 | 6022 | 1511 | 4356 | 111 | 0 | 0 | 2363489 | 6038267 |
| Mới | 390 | trang (n = 5) | 67800 | 54800 | 7000 | 15000 | 0 | 0 | 0 | 6139200 | 37697200 |
| Mới | 390 | thẻ (n = 15) | 22600 | 18267 | 2333 | 5000 | 0 | 0 | 0 | 2046400 | 12565733 |
| Mới | 1440 | trang (n = 5) | 75800 | 59200 | 13600 | 39200 | 1000 | 0 | 0 | 6138600 | 22715400 |
| Mới | 1440 | thẻ (n = 48) | 7896 | 6167 | 1417 | 4083 | 104 | 0 | 0 | 639438 | 2366188 |

Trong phép thử máy chủ tách riêng, một lần lưu dùng 17 khóa và 3 lượt ghi. Lặp 1.000 lần cùng kiểu thao tác sẽ dùng 17000 khóa và 3000 lượt ghi, chưa gồm mở trang hay các bước khác của phiên. Gửi lại phản hồi đã ghi có 0 lượt ghi mới. [Dự toán ảnh mới và phiên hữu ích](README.md).
