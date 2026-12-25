# Bàn giao Khám phá sau M12 · 25/12/2026

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

Từ gốc TripMate, dùng PowerShell 7. [Hướng dẫn 5 phút, công cụ và cách dựng lại](README.md) · [Kết quả từng ca K01–K22](QA.md) · [Goal gốc](GOAL.md)

**Phạm vi** Đã hoàn tất vòng kỹ thuật trên máy cho mã `16e81568`, nhánh `Tripmate_beta2`. Chủ dự án bỏ yêu cầu chấm độc lập 900 mẫu cho vòng này. Số phiếu độc lập vẫn là 0. Có thể nghiệm thu luồng trên Edge và emulator với dữ liệu mẫu. Chưa có kết luận về chất lượng với người thật hoặc phê duyệt phát hành. Không push, không triển khai lên heytripmate.me, không mua dịch vụ. Mốc chính thức đã đối chiếu trước đó là M12 `74430604`.

## Quyết định cho bản thử

Chọn B để duyệt trên máy vì ảnh giúp bài ít chữ có cơ hội xuất hiện đúng chủ đề. Chạy SigLIP 2 INT8 trên CPU khi xử lý nội dung, dùng lại kết quả theo phiên bản và kiểm lại quyền khi đọc. Giữ A làm phương án tiết kiệm khi thiếu tài nguyên, hết hạn mức hoặc mô hình lỗi. C chỉ là kịch bản tính chi phí, chưa có căn cứ để mua hay bật.

| Chặng | Kết quả kỹ thuật và bằng chứng |
|---|---|
| DISC-01 | [Đo M12](baseline.json), [kế thừa nguồn, quyền, sở thích và lịch](PROGRESS.md). |
| DISC-02 | [Hai hồ sơ, 16 ảnh trên CPU](finish/vision.json). Bài có trước ở Cộng đồng. Năm chân dung tổng hợp có 500 tim vẫn chỉ ở Cộng đồng. B chọn ảnh 3, [A chọn ảnh 5](finish/economy.json). [Mở đúng ảnh 3, Back, khóa bìa và rút quyền](mixed-rgb2/report.json). |
| DISC-03 | [Điểm và ngưỡng](SCORING.md), [ngữ cảnh tìm kiếm](intent/report.json), [đồng thuận](consent/report.json). Tách tín hiệu phiên với hồ sơ dài hạn. [Cặp lưu chung](TOGETHER.md) mới thử ngoại tuyến. |
| DISC-04 | [Chủ đề và địa điểm](finish/coverage.json), [Cà phê Tùng](tung/report.json), [lập chuyến từ dấu lưu](saved-plan/report.json). [16 lần chụp](finish/matrix.json) không tràn ngang với khung từ 320 đến 1528 px, gồm 1528×647. Đây là kích thước mô phỏng trên Edge. |
| DISC-05 | [Quản trị](finish/admin.json), [so cấu hình](finish/policy.json), [tương tác phối hợp](EXCHANGE.md). Thử chặn, chuyển riêng tư, từ chối sai quyền, ghim có hạn và khôi phục. |
| DISC-06 | [Hạn mức](limits.json), [1.024 lượt](finish/scale.json), [hai tiến trình](PARALLEL.md), [mô hình chi phí](COST.md). |
| DISC-07 | [Đối chứng 10 bài](finish/compare.json), [gói chấm mù 25 bài](labels/demo-report.json), [công cụ nhập và đánh giá](LABELS.md). Dữ liệu thử có ảnh được phép, chân dung tổng hợp và phản hồi giả lập. |
| DISC-08 | [Hồi quy](finish/tests.json), [chạy lại sau gián đoạn](finish/restore.json), [dọn sau thu hồi](RETENTION.md). Lệnh và giới hạn ở [nhật ký QA](QA.md). |

### Đối chứng và lỗi đã sửa

- Trên cùng 10 bài, seed `ablation-041`, A có 4 bài đủ điều kiện và hiện 3, B có 8 và hiện 6 sau giới hạn thử. B đưa bài Bãi Sao chỉ có biểu tượng sóng lên đầu. Cả hai loại bài bán tour và sai địa bàn trong tập này. Bỏ caption làm lọt quảng cáo. Bỏ riêng bình luận hoặc tác giả chưa đổi thứ tự ở mẫu nhỏ này. Hai lô 5 ảnh dùng 1.279 và 1.082 ms suy luận, khởi động đầu 1.143 ms, đỉnh bộ nhớ ghi nhận 212.008.960 byte. Số bài hiện tăng không cho biết độ chính xác tăng bao nhiêu.
- [K06 tại Chợ Đông Ba](finish/hue.png) dùng ảnh bún bò của Chainwit. đã thu nhỏ, [nguồn và CC BY 4.0](../../src/scripts/disc/fixtures/CREDITS.md). Giữ nguyên ảnh và “35k mà ngon hết nước chấm”, chỉ thêm ghim chợ do tác giả chọn trong danh mục thử. [Điểm tăng từ 67 lên 75](finish/market.json) do nơi và nguồn, mỗi phần tăng 4. Hai câu hỏi của một người tính một lần. Không cập nhật giá, không xác nhận đã ghé hay suy ra quầy bán.
- K20 trước đây lấy 12 bài theo ID nên có thể bỏ sót bài mới hoặc điểm cao, hiện nơi đã ẩn và lẫn cảnh báo vào trang chủ. [So sánh mới](../../src/services/api/src/disc/comparison.ts) dùng cùng cách lấy ứng viên và xếp hạng với trang đọc, kiểm quyền trước khi hiện tiêu đề. Giao diện bỏ phản hồi về muộn khi người duyệt đổi cấu hình. Trên 64 bài nền, hai thứ tự khớp lần lượt 20/20 và 8/8 với phiên trung tính sau áp dụng. Đã khôi phục cấu hình. Xem [390 px](finish/comparison.png), [320 px chữ lớn nền tối](finish/large.png) và [1280 px](finish/wide.png).
- Chi phí của một lần so hai cấu hình tăng từ 2 truy vấn trả 12 tài liệu và 53 khóa trực tiếp lên 4 truy vấn trả 49 tài liệu và 38 khóa trực tiếp, gồm 16 khóa không tồn tại. Chỉ phát sinh khi yêu cầu so sánh. Không ghi và không chạy mô hình. Đây là bộ đếm SDK tại máy, không dùng làm đơn vị thanh toán.

## Tải và chi phí

Đo trực tiếp hàm phục vụ trang trên Firestore Emulator. Một bài ảnh Hạ Long đã phân tích 3 ảnh và kho bài nền sinh từ một tác giả. Mỗi cỡ kho có 12 lượt lạnh và 500 lượt sau làm nóng. Thời gian dưới đây không bao gồm tải ảnh và vẽ giao diện.

| Bài nền | Cache | Lượt | p50 / p95 ms | Khóa SDK p95 | Tài liệu truy vấn p95 | Trúng cache |
|---|---|---:|---:|---:|---:|---:|
| 64 | Lạnh | 12 | 126,1 / 141,7 | 31 | 49 | 0 |
| 64 | Sau làm nóng | 500 | 95,5 / 111,7 | 34 | 0 | 496 |
| 640 | Lạnh | 12 | 118,1 / 152,6 | 31 | 49 | 0 |
| 640 | Sau làm nóng | 500 | 95,4 / 111,1 | 31 | 0 | 496 |

[1.024/1.024 lượt](finish/scale.json) có bài ảnh, 0 suy luận lại và 0 ghi trong đường đọc đã đo. Ghi khi nhập bài và các lô phản hồi được tính riêng. Hai trang có 40 mục khác nhau, lệnh ẩn và thu hồi có hiệu lực. Đây là lượt tuần tự của tài khoản thử. [Đo đồng thời](PARALLEL.md) tách riêng.

Phí dịch vụ mới phát sinh bằng 0. Nếu mỗi trang tải 10 ảnh 60 kB, 1.000 trang truyền 0,6 GB ảnh. Với 9.000, 120.000 và 1.500.000 trang/tháng, tương ứng 5,4 / 72 / 900 GB trước phân loại cache. Theo [giả định và bảng từng đơn vị](COST.md), B xử lý tối đa 1.200 / 7.200 / 7.200 ảnh trong ba kịch bản với trần 240 ảnh/ngày. C giả định chuyển 10% lượng đó, thực gọi 0. Chưa biết chi phí tăng thêm thành tiền, lượt quét chỉ mục tính phí, công biên tập và giá mỗi lượt lưu hợp lệ trên tải thật.

## Giới hạn và quay lui

- Chưa đo Precision@20, tỷ lệ spam lọt, bỏ sót, trùng lặp, bìa được người chấm chấp nhận, chuyển đổi và D7/D30 ngoài thực tế. Cần chú ý nhóm tương tác tách lô và nguy cơ nhầm bạn bè thật. [Thử album 105 vị trí](LONG-ALBUM.md) dùng mẫu ngoại tuyến. Bài thông thường vẫn giới hạn 5 ảnh.
- Chưa thử điện thoại vật lý, lịch dọn dữ liệu lịch sử và nhiều cụm máy chủ thật. Trước phát hành cần kiểm quyền nguồn, xóa dữ liệu dẫn xuất, chỉ mục, dự toán và giám sát trong môi trường được duyệt. Dừng nhánh liên quan nếu sai quyền hoặc có ghi ngoài ý muốn.
- Đóng ba cửa sổ thử để dừng. Thêm `-Economy` vào lệnh đầu để dùng A. Muốn về M12, dừng worker, tắt `TRIPMATE_DISC` và `VITE_TRIPMATE_DISC`, gỡ người duyệt thử và dùng cặp web/API M12. Giữ nguồn, quyền, dấu lưu và lịch. Khi bật lại, [tiếp tục theo mốc đã lưu](README.md), không phát lại biên nhận. [Phép thử phục hồi](finish/restore.json) dùng lại 3 ảnh khi chỉ sửa chữ, phân tích lại khi phiên bản xử lý ảnh đổi.
