# Bàn giao DISC-2

Chạy tại thư mục gốc TripMate trên máy đã cài các công cụ của dự án.

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples -Selective
```

Muốn xem câu hỏi nghiệm thu cốt lõi, dùng `-Nine` thay cho `-Examples -Selective`. Để thử kho nhiều tác giả, dùng `-Supply -Economy`. Các cấu hình và cách dừng có trong [README](README.md).

## Có thể đi từ ảnh tới hoạt động cụ thể không?

Có, trong hai phiên bằng tài khoản thử tắt cá nhân hóa trên kho chín nơi và không có bài cộng đồng. Từ thẻ trên lưới, chọn đoạn về kayak, xem vách đá ở ảnh 2/4, đóng ảnh, ghi chú rồi lưu riêng. Lịch lúc đó vẫn trống. Sau khi chọn chuyến, ngày và 09:00, tải lại chỉ có một hoạt động “Chèo kayak ở Hạ Long”. Đoạn ghi riêng không nằm trong lịch chung. Trên desktop, hành trình thứ hai kết thúc ở “Ăn cao lầu ở Hội An” lúc 07:30. Xem [video Hạ Long](film/journey-390.webm), [video Hội An](film/journey-1440.webm), [từng ảnh theo thứ tự](UX.md) và [kết quả khi tải lại](journey/report.json).

## Bốn kết luận

| Câu hỏi | Mức đạt | Chứng cứ, giới hạn và rủi ro |
|---|---|---|
| Sẵn sàng thử trên máy | Đạt trong môi trường dự án | [Luồng trình duyệt](UX.md), [Android giả lập](mobile/report.json), [WebKit](checks/d2-m12.json), [kết quả](QA.md). Mỗi phiên dùng kho tạm. Không dùng dữ liệu thật để thử |
| Chất lượng nội dung | Đạt một phần | [28 ý tưởng](CONTENT.md) trên 9 nơi, 9 chủ đề, mỗi nơi ít nhất hai. Có 6 bìa trải nghiệm, 22 mục chữ. Còn thiếu ảnh riêng, cần người duyệt nguồn, thời điểm và cách cắt trước phát hành |
| Hiệu quả với người thật | Chưa kiểm | [Độ mới và đối chứng](RANKING.md) dựa vào bài mô phỏng. Chưa có phiếu độc lập, chưa thể kết luận Precision@20, lọt spam, nhận xét bìa, tỷ lệ lưu thật hay D7/D30 |
| Sẵn sàng phát hành | Chưa đạt | Chỉ bật trong môi trường thử. Cần duyệt nội dung và quyền hình ảnh, thử thiết bị và trợ năng thực tế, kiểm chi phí với đơn giá và số mục chỉ mục thật, rà riêng quy trình vận hành và quay lui. Không đưa lên trang thật |

## Quyết định kỹ thuật

- Giữ lưới làm mặc định vì thấy 2 thẻ trọn vẹn trên 390 px và 7 trên 1440 px. Phương án câu chuyện cho 1 và 5. [Hai bố cục](UX.md).
- Mặc định đề xuất B chọn lọc khi đã có mô hình cục bộ. Với máy hạn chế, thử A bằng `-Economy`. Trong mười ca đối chứng, A bỏ qua ba bài có bằng chứng ảnh mà B chọn. Chọn lọc giữ cùng số bài với B đầy đủ ở lần thử này. Trần 240 ảnh/ngày, 24 cho một tác giả ở mức trần, không có yêu cầu mô hình trả phí. Chưa thể quy đổi thành hóa đơn hạ tầng.
- [Chi phí và độ trễ](COST.md). Tải lại trên 390 giảm 88.469 xuống 67.087 byte. Desktop 1440 giảm 90.458 xuống 70.224,5 byte. Mức giảm lần lượt 24,17% và 22,37%. Lượt lạnh tăng 4,25% và 2,43%. Lưới chậm thêm tối đa 2,8% ở trung vị. Mở chi tiết khi nóng tăng khoảng 23 ms. Thời gian p95 phục vụ khi nóng tăng dưới 1% ở hai cỡ 64 và 640.
- [Hướng dẫn quay lui](ROLLBACK.md) và [đối chiếu từng ca](TRACE.md). Bật, tắt và thay đổi quyền trên máy thử không cấp thêm quyền cho tài khoản thật.

## Ba điểm chủ dự án nên xem trước

1. Với `-Nine`, đọc thẻ kayak và bữa sáng, so [hai hành trình](UX.md) với nội dung muốn khách lần đầu thấy. Kiểm câu dẫn có tạo hứng thú khi không biết tác giả hay số tim.
2. Xem [cặp bìa và chữ](editor/preview.png), thử ẩn một ý tưởng và thử chọn riêng Tùng, riêng Là Việt, cả hai. Duyệt [nguồn và khoảng trống ảnh](CONTENT.md).
3. Với `-Supply -Economy`, xem hai trang rồi làm mới hai lượt. Đối chiếu [thứ tự và độ mới](supply/report.json) với [chi phí](COST.md) và cân nhắc ba trường hợp ít chữ có thể bỏ lỡ nếu luôn tắt mô hình.

## Phiên bản trên máy

Nhánh `Tripmate_beta2`, nền `d03148f5`. Mốc `db4df45f` thêm gói biên tập, hành trình, cách xếp và xử lý ảnh. Mốc `c2f4448f` bổ sung kiểm hai phiên, tách đồng ý học hành vi, kiểm quản trị, sửa dọn dữ liệu và bổ sung phép đo. Mốc `341cc5f3` hoàn thiện kiểm tìm kiếm, đo đồng thời, chạy mẫu nhiều tác giả và rà hồ sơ. Dùng `git log -1 --oneline` để xem mã của lần bàn giao gồm hồ sơ. Chưa push GitHub, chưa triển khai lên tên miền.
