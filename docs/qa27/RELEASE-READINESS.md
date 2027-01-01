# Khuyến nghị trước khi phát hành QA27

**Đề nghị beta giới hạn trên môi trường riêng. Hoãn mở rộng công khai.** Bốn ca chặn E41, E29, E55 và E36 đều đạt ba lượt độc lập. [Hai lượt ổn định](STABILITY.md) cùng đạt 90/90 bước trên mã sau khi sửa quyền phòng chat. Phiên duy trì ngày 02/01/2027 có 720 lần quan sát trong hai giờ. [Kiểm tra liên tầng](QA-RESULTS.md) chưa ghi nhận lỗi P0 hoặc P1 còn mở trong các luồng đã thử với API mới.

Phạm vi đề nghị chỉ gồm nhóm thử dùng dữ liệu tách biệt, một phiên bản API ghi và cơ chế dừng từng phần. Nếu chưa tách được đường ghi cũ, chưa cho phép ghi cọc hoặc xuất báo cáo. Không hạ đồng loạt API. Bản QA96 đã phát hành trước đợt này là [2e3e4040 trên web và API](../../output/QA96-live/production.json). Tại thời điểm đề xuất, QA27 được kiểm tại máy phát triển. Yêu cầu phát hành sau đó và cách kiểm phiên bản đang phục vụ được ghi trong [bàn giao](BAN-GIAO.md).

## Rủi ro phải quản lý

- Sổ riêng và lịch theo giờ cần kiểm cùng bản. [Nhật ký từng lượt](RUNS.md) giữ lại lần trượt, lần dở, mã nội dung, ba lượt riêng của bốn ca bắt buộc và các phép thử sau sửa. [Sổ bằng chứng theo mục](TRACEABILITY.csv) tách khiếm khuyết thực khỏi quan sát lịch sử.
- Đã xác nhận [giới hạn quay lui](../../output/QA27/R54-speed/rollback.json). Bộ đọc cũ trả 503 khi mở nháp bình chọn chưa đặt hạn. Một truy vấn riêng cũng trả 503 khi đọc cẩm nang có các điểm cùng giờ. Đường xác minh xuất bản trả 404 trên API cũ. Không hạ toàn bộ API hoặc tự gán hạn, sửa giờ, xóa nháp để làm cho bộ đọc cũ chạy được.
- Đã tái hiện trường hợp một máy chủ cũ ghi khoản cọc mà không đổi phiên bản dùng để xác minh sổ. Trước khi bật đọc theo phiên bản, phải ngừng nhận ghi ở bản cũ, chờ các lệnh cũ hoàn tất rồi cho máy khách đọc lại trọn sổ. Nếu không xác minh được tình trạng máy chủ, tạm dừng ghi cọc và xuất báo cáo. Không chạy song song hai đường ghi.
- Các phép đo trên máy không cho biết chi phí tài khoản thật, phí chỉ mục, độ trễ thật từ thiết bị đến vùng lưu dữ liệu hay khả năng phục vụ tải cao. Chưa có quy mô được xác nhận. Chỉ dùng tải nhẹ có ngưỡng dừng. Xem [mẫu chi phí](COST.md).
- Edge ở khung cảm ứng và WebKit trên máy tính chưa kiểm chứng được Safari iPhone hoặc Chrome Android thật, bàn phím ảo, tai thỏ, thanh hệ thống, thao tác bằng VoiceOver và TalkBack. Dùng thử trên máy thật phải có sự đồng ý. Không có trình cầu nối Android tại máy kiểm tra. Đã kiểm cây truy cập và thao tác bàn phím riêng.
- Định vị, chỉ đường, dịch vụ thư và chặn phản hồi tới muộn có phần được kiểm soát. Kiểm tra với nhà cung cấp thật trên tài khoản thử được phép là bước riêng. Chưa có đầu mối tiếp nhận cho trợ giúp chi tiêu. Giữ tự trợ giúp, xem trước và sao chép, không bật chuyển tiếp. Không diễn giải thao tác mô phỏng thành ý kiến khách.
- Dữ liệu thử được tạo cho từng đợt. Hủy phiên giả lập sau khi hoàn thành. Chỉ giữ bộ bằng chứng cục bộ, không công khai nhật ký kỹ thuật hoặc ảnh chụp. Không ghép nhận dạng người dùng vào đo lường.

## Kế hoạch có kiểm soát

1. **Nội bộ.** Khóa mã bằng dấu nội dung. Dựng API trước, kiểm quyền và hợp đồng từ thiết bị thử cũ và mới. Không có bước sửa hàng loạt dữ liệu. Kiểm lại sổ, giấy phép truy cập và nháp trước khi mở phần ghi cho nhóm. Không ghi thay người dùng.
2. **Beta giới hạn khi được phép.** Chỉ bật cho nhóm nội bộ được chỉ định ở môi trường tách biệt hoặc đợt phát hành được duyệt riêng. Dùng API mới cho cả nhóm, triển khai web theo nhóm. Chỉ cho tạo vòng và cẩm nang nâng cao trên máy khách tương thích. Cần có người theo dõi lỗi và người có quyền dừng. Đối chiếu các chỉ số sau 24 giờ, 72 giờ và 7 ngày. Số người và ngưỡng bên dưới là đề xuất vận hành, chưa phải kết quả đã đo.
3. **Mở rộng có điều kiện.** Cần kiểm lại với ít nhất một thiết bị iOS và một Android thật, trình đọc màn hình, nhiều loại kết nối, thử phục hồi và cảnh báo theo số người dự kiến, xác minh tác vụ với người tham gia mới. Chỉ cân nhắc sau khi không còn lỗi nghiêm trọng, có kế hoạch chi phí và kiểm lại đường lùi trên chính tập tính năng bật.

Dừng ngay khi có một sự cố sai sổ, xuất sai, lộ dữ liệu, lịch tự đổi giờ đã qua, ghi trùng, không thể chọn địa điểm hay chạm nhầm nút chính. Đề xuất dừng tăng nhóm khi lỗi 5xx vượt 1% trên tối thiểu 100 yêu cầu hợp lệ trong 15 phút, hoặc p95 hay lượt đọc trên hành trình cao hơn 20% so với đối chứng cùng điều kiện qua hai cửa sổ liên tiếp. Với mẫu nhỏ hơn xem từng lỗi, không kết luận từ tỷ lệ. Giới hạn thử tải máy riêng là một lỗi, một thao tác từ 2,5 giây, tổng từ 90 giây hoặc heap từ 1 GiB.

## Đường quay lui đã diễn tập trên máy

Từ thư mục src, với các cổng giả lập trống và mã 2e3e4040 còn trong kho, dùng lệnh sau để tái hiện kiểm tra chéo. Thay tên lượt khi chạy lại. Toàn bộ lệnh dưới chỉ chạy ở máy phát triển.

```powershell
$env:QA27_CASES='rollback'
$env:QA27_OFFLINE='0'
$env:QA27_MAIL='0'
$env:QA27_SOAK='0'
pwsh.exe -NoProfile -File scripts/qa96/run.ps1 -Case qa27 -Run verify-rollback-01
if ($LASTEXITCODE) { throw 'Phiên kiểm tra không thành công' }
$trial = Get-Content -Raw ../output/QA27/verify-rollback-01/rollback.json | ConvertFrom-Json
if ($trial.allChecksExecuted -ne $true) { throw 'Chưa kiểm đủ các nhóm' }
if ($trial.fullRollbackSafeInSample -ne $true) { throw ('Chặn hạ phiên bản vì ' + ($trial.blockers -join ', ')) }
```

[Chương trình](../../src/scripts/qa27/rollback.mjs) trích mã nguồn API cũ và hợp đồng đúng phiên bản vào thư mục riêng, chạy hai phiên API trong tiến trình dùng chung một DB giả lập. `allChecksExecuted` cho biết các phép thử được thực thi. `fullRollbackSafeInSample` mới biểu thị khả năng hạ toàn bộ trong mẫu. Lượt đối chứng và lượt trên mã sau khi sửa phòng chat đều cho kết quả lần lượt đúng và sai. Lệnh trên chủ động dừng tại bước kiểm tra an toàn sau khi phát hiện bốn điểm không tương thích.

| Nếu gặp sự cố | Đã chứng minh | Cách xử lý khi có quyền vận hành |
|---|---|---|
| Kiểm tra đồng thời nhiều nút lưu | API cũ trả 404 cho đường gộp. Đường từng mục giữ kết quả, đọc chéo đúng sau đổi từ cả hai phía. | Lùi riêng phía gọi sang đọc từng mục, giữ quyền kiểm tra theo người đọc. |
| Sổ riêng | Hai bản cùng đọc 78.000, thêm 2.000 qua đường cũ và phát lại cùng ý định vẫn là 80.000, hai dòng, sổ chung 0, Viewer bị từ chối. | Giữ đường mới và kiểm phiên bản, tạm ngừng xuất nếu chưa xác minh được. Không phát lại khoản chờ bằng mã khác. |
| Đặt cọc | Một hàng đã ghi bằng bản cũ, bản mới đọc cả sổ thấy 1 nhưng đọc có phiên bản báo chưa đổi. Hoàn qua bản mới và gửi lại cùng lệnh, kết quả đúng hai hàng. | Chỉ để API mới ghi. Nếu từng lẫn đường ghi, bắt buộc mở lại và đọc từ đầu, đối chiếu cả hàng cọc lẫn tổng trước khi cho xuất. |
| Vòng bình chọn | Hạn cụ thể đọc được hai chiều. Hạn trống chặn mở. Chỉ sau khi chủ chọn hạn thật mới đọc được bằng bản cũ. | Dừng mở vòng mới ở nhóm bị ảnh hưởng, duy trì API và trình đọc mới cho nháp. |
| Cẩm nang | Tra cứu biên nhận cũ qua dịch vụ mới đúng ID. Giờ song song mở được bằng bản mới, vẫn một phiên bản sau gửi lại. | Giữ API mới và dữ liệu gốc, dừng ghi nếu không thể xác minh. Chuyển đọc lại sang phiên bản hỗ trợ đúng lược đồ. |

Khi phát hiện lỗi, dừng phát cho nhóm tiếp theo. Bảo toàn biên nhận, quyền và dữ liệu gốc. Đưa nhóm bị ảnh hưởng về phiên bản tương thích gần nhất đã kiểm. Không phục hồi nguyên DB chỉ để lùi mã. Nếu dữ liệu sai, cô lập phần ghi liên quan và lập biên bản đối chiếu theo từng giao dịch trước khi xin phép phục hồi dữ liệu thật. Chưa diễn tập chuyển lưu lượng hoặc khôi phục bản sao lưu của hạ tầng công khai.

## Đo giá trị sử dụng sau beta

[Thống nhất sáu phép đo với kế hoạch kiểm chứng trải nghiệm](UX-BEFORE-AFTER.md#sáu-phép-đo-đề-xuất). Đo trên nhóm tham gia tự nguyện trong 28 ngày. Thống kê thời gian lưu có ích theo trung vị và p90, chỉ tính lần lưu dẫn tới tìm lại hoặc thêm vào lịch trong 7 ngày. Tách dữ liệu thử khỏi mẫu và xóa dữ liệu thô trong tối đa 14 ngày sau cửa sổ đối chiếu. Chưa bật thu thập và chưa có kết quả từ người dùng thật.
