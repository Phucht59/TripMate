# TripMate · Chốt Foundation ngày 02/12/2026

Owner xác nhận **TripMate Flutter Web đã mở và chạy trên iPhone thật**. Đây là kết quả mở ứng dụng B14 theo xác nhận của Owner. Foundation đủ để chuyển trọng tâm sang phát triển sản phẩm. [Hồ sơ B14](B14-iphone-pwa-local.md)

| Mốc | Bằng chứng và phạm vi |
| --- | --- |
| B13G · `9a0bd89` | REST A và Flutter R1–R5 đạt với dữ liệu synthetic trên Firebase thật theo hợp đồng pilot. Flutter ghi đủ bốn checkpoint R3. Cleanup PASS, database rỗng và admission đóng ở lần xác minh cuối. [Hồ sơ B13G](B13G-live-pilot-closeout.md) |
| B14 · `c18a8b8` | Owner xác nhận mở và chạy Flutter Web trên iPhone thật. Receipt Chromium riêng kiểm tra prepare, mất mạng, ghi local, khởi động lại và reconnect. [Receipt B14 trên máy chạy](../evidence/b14-20261202T095251178Z/receipt.json) |
| FE-29 và offline trên thiết bị | Home Screen, cold launch khi cả mạng và laptop tắt, tính bền của bản chuẩn bị và bàn phím iPhone vẫn cần bằng chứng thiết bị. |
| Chi phí và admission | Firebase Spark, billing disabled và 0 VND theo lần xác minh B13G. D09 `INCOMPLETE`. B15 dùng chính laptop và HTTPS LAN có sẵn, với tài nguyên local. |
| Acceptance | 128 mục `NOT_RUN`. Kết quả pilot và regression giữ bằng chứng riêng. [Manifest](../acceptance-parent-manifest.json) |

Native iOS build/signing, native Android validation, đo D09 đầy đủ và các bài thiết bị chuyên sâu được hoãn theo quyết định của Owner. Những mục cần cho nghiệm thu V1 được đưa lại vào đúng mốc có tính năng để kiểm tra. [Roadmap sản phẩm](B15-product-engineering-roadmap.md)
