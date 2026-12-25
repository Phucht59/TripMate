# K10 · Lượt lưu qua lại và báo cáo gửi dồn

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

Trong cửa sổ Duyệt Khám phá, mở **Kiểm tra phản hồi** trên một bài của người khác. Để có một đợt báo cáo mẫu, chạy ca `exchange` theo [hướng dẫn](README.md). Xem [màn hình 390 px](exchange/cluster.png) hoặc [320 px, chữ 125%, nền tối](exchange/large.png). Chỉ dùng tài khoản thử. Không tự động kết luận người gửi có phối hợp.

## Kiểm chứng ngày 25/12/2026

[Ca thử qua API và Edge](../../src/scripts/disc/exchange.mjs) dùng bốn tài khoản đăng bài cùng nơi và hai tài khoản bổ sung để gửi báo cáo, duyệt. Có mười hai lượt lưu bài của nhau. Phản hồi từ chính tác giả được gửi cùng lô hiển thị. Mỗi bài chỉ ghi ba người xem khác và ba lượt lưu. Thử trên hai bộ emulator khởi tạo riêng, giữ cùng cấu hình và kịch bản.

| Kiểm tra | [Tắt đối chiếu qua lại](exchange/off.json) | [Bật đối chiếu qua lại](exchange/report.json) |
|---|---:|---:|
| Lượt chuyển đổi trên mỗi bài | 3 | 3 |
| Điểm chuyển đổi dùng khi xếp hạng | 0,710 cho 4 bài | 0,565 cho 2 bài và 0,6132 cho 2 bài |
| Lượt chuyển đổi được đối chiếu trong lô | 0 | 12 |
| Truy vấn gộp | 1 | 1 |
| Khóa mục tiêu đọc | 4 | 4 |
| Lượt ghi | 16 | 16 |

Vị trí hiển thị có thể thay đổi giữa hai lần chạy. Để tách ảnh hưởng vị trí, trong lần bật còn tính lại trên đúng các ô đã ghi, chỉ bỏ số đếm qua lại. Hai bài có điểm gốc 0,710 và hai bài 0,8065. Ở cả bốn bài, phần cộng trên mức 0,420 giảm một nửa. [Lần chạy lại](exchange/repeat.json) kiểm công thức cho từng bài, cả bốn lần này cùng giảm từ 0,710 xuống 0,565.

Ở ca bật, khi bỏ lưu một lần, bài tương ứng còn hai lượt. Điểm trở về đúng mức tính thông thường cho hai lượt đó, khoảng 0,6535. Ba chu kỳ lưu rồi bỏ tiếp theo không tăng số đếm. Thử gộp lại không ghi thêm chuyển đổi. Điểm chất lượng nội dung và trạng thái phân phối không đổi. Giá trị 0,565 là một đầu vào của bộ xếp hạng. Chưa đo hiệu quả trên hành vi người dùng thật.

## Quyền và dữ liệu

- [Bộ gộp](../../src/services/api/src/disc/feedback.ts) dùng các biên nhận và phiên bản nguồn đã đọc, tối đa 12 người xem và 48 nguồn trong một giao dịch. [Đối chiếu trong RAM](../../src/services/api/src/disc/exchange.ts) dùng khóa biên nhận tạm, không tạo hồ sơ quan hệ, không lưu danh tính vào bộ đếm nguồn. Kiểm tra phản hồi của bài và cẩm nang, loại lượt lưu địa điểm, sự kiện cũ, lượt đã gộp, tự lưu và trường hợp đã lên kế hoạch. [Cách tính và hoàn tác](SCORING.md).
- Nguồn có tín hiệu tập trung chỉ bị giới hạn phần cộng điểm chuyển đổi. Không hạ điểm chất lượng gốc hoặc tự đưa ra quyết định kiểm duyệt. Một nhóm du khách cùng thích chuyến đi vẫn có thể tạo mẫu này. Không dùng kết quả để kết luận tác giả vi phạm.
- [API kiểm tra](../../src/services/api/src/disc/admin.ts) dùng POST /v1/discovery/admin/evidence. Chỉ tài khoản duyệt được cấu hình trên emulator, kiểm lại quyền nguồn, thế hệ và phiên bản. Không cho tự kiểm tra báo cáo về bài của chính mình. Chỉ đọc khi bấm nút. Dữ liệu trả về gồm trạng thái tổng hợp và cờ có giới hạn phần tăng điểm. Không trả danh tính, nội dung báo cáo, số người, thời điểm hoặc ngưỡng.
- [Gom báo cáo](../../src/services/api/src/disc/reports.ts) đọc tối đa 41 bản ghi cùng mã mục tiêu. Với tối đa 40 bản ghi, chỉ tính lần đầu đang chờ xử lý theo tài khoản, đúng loại và thời gian. Nếu bốn người gửi trong mười phút, nhắc xem xét theo cụm. Trên 40 bản ghi phải xem hàng đợi gốc. Báo cáo không đi vào điểm xếp hạng. Không thay đổi hàng đợi, thao tác khiếu nại hay quy trình duyệt.
- Sáu yêu cầu báo cáo có một lần thử lại cùng mã thao tác và một lần khác mã từ cùng tài khoản. Có năm bản ghi, bốn người, một cảnh báo. Đã kiểm tra trả 403 khi sai quyền, 409 khi sai phiên bản và 404 sau chặn. Bấm kiểm tra lại sau chặn gỡ thẻ khỏi màn hình. Mở chặn cho phép đọc lại. Thêm 36 bản ghi mô phỏng để thử phản hồi khi vượt giới hạn.

## Độ nhạy và quay lui

Từ src chạy `node --experimental-strip-types scripts/disc/measure-exchange.mjs` để [đo lại](exchange/density.json). Một bài được 11 người lưu, một người lưu qua lại với 11 người, nhóm ba người hoặc nhóm bốn người thiếu một lượt đều không kích hoạt đối chiếu. Khi chia lô bốn người thành hai nửa, bỏ sót cả 12 lượt. Với tám người lưu chéo, chia hai nhóm bốn người chỉ đối chiếu được 24/56. Không lưu liên kết giữa các lô để bù phần này.

[Phép đo tổng hợp](../../src/scripts/disc/measure-exchange.mjs) gồm 1.000 lô cho mỗi mức xác suất lưu độc lập giữa 12 người, hạt giống 1729. Ở mức 30%, không lô nào khớp. Khi tăng lên 50% có 104/1.000 lô khớp. Ở 80% khớp cả 1.000 lô. Đây là thử độ nhạy trên dữ liệu sinh, không suy ra tỷ lệ gian lận hoặc độ chính xác trên người thật. [Chi phí](COST.md).

Đặt TRIPMATE_DISC_EXCHANGE=off trước khi khởi động ca thử để ngừng phát hiện mới và bỏ ảnh hưởng của số đếm qua lại hiện có. Việc kiểm thời gian và gom báo cáo vẫn hoạt động. Không chạy lại biên nhận cũ. Khi quay lui toàn bộ, dùng [quy trình M12](README.md). Không cần thêm collection, sửa Rules hoặc chỉ mục trên máy chủ.

## Kiểm tra hàng chờ khi cập nhật liên tiếp

Bản thử dùng một listener Firestore cho mỗi hàng chờ, chỉ nghe tài liệu có hạn xử lý sớm nhất. Trước sửa, mỗi thay đổi của tài liệu này lại tính 30 giây từ đầu. [Đồng hồ giả lập](../../src/scripts/disc/monitor.test.mjs) tái hiện 30 lần cập nhật mỗi giây một lần mà chưa gộp được lần nào. [Bộ hẹn giờ](../../src/scripts/disc/monitor.mjs) giữ mốc đầu của đợt, tôn trọng hạn mới, chờ nếu đang chạy hoặc vừa gặp lỗi, hủy khi không còn việc. Không thêm listener.

Chạy ca `wake` trong [quy trình emulator](README.md). [Kết quả](exchange/wake.json) với [chín lượt lưu và bỏ lưu qua API](../../src/scripts/disc/wake.mjs), cách nhau khoảng 3 giây. Tác vụ đầu chạy sau 30.064 ms kể từ lúc bắt đầu nghe, có một lần thấy, một lần mở và một chuyển đổi. Sau bỏ lưu và gộp lại còn nguyên lần thấy và lần mở, không còn chuyển đổi. Đây là một lần chạy trên máy, chưa đo độ trễ dưới tải phân tán.

## Hồi quy

- [Bảng duyệt](exchange/admin.json) trên Edge 390 px. Khi chạy lại với bộ xử lý ảnh hiện tại, ảnh hồ Xuân Hương đạt 85 điểm nhưng độ tin cậy 0,6285. API từ chối ghim với mã 422. [Ca duyệt](../../src/scripts/disc/admin.mjs) giữ lại ảnh này để kiểm ngưỡng, thêm ảnh thuyền ở Hạ Long đạt 93 điểm và độ tin cậy 0,6942 để kiểm ghim có hạn, khiếu nại, 6 hồ sơ xem trước, khôi phục cấu hình, chặn và chuyển riêng tư. Giữ ngưỡng 0,65. Cả hai dùng cùng chú thích ngắn. [Nguồn ảnh](../../src/apps/web/public/assets/catalog/CREDITS.txt).
- [Phản hồi](exchange/feedback.json) không ghi công cho tác giả tự xem, hành động quá sớm hoặc nội dung đã lưu trước đó. Lưu rồi thêm vào lịch chỉ tính một lượt chuyển đổi. Xóa điểm dừng rồi bỏ lưu đưa số này về 0.
- [Xóa khi ngừng tài khoản](exchange/privacy.json) đã kiểm việc xóa biên nhận, dữ liệu học và tác vụ chờ, giữ lại nguồn dùng chung và hạn chế của người khác.
- [Demo có mô hình CPU](exchange/preview.json) chạy 16 ảnh. Bài thử xuất hiện trong Cộng đồng trước xử lý. Album được đề xuất với bìa thứ ba. Chân dung tổng hợp chỉ hiện ở Cộng đồng. Món ăn Huế và ảnh Tà Xùa đủ điều kiện phân phối thử.
