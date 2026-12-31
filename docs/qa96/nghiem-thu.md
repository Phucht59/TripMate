# TripMate · Kết quả QA96 tại máy

Bản thử ngày 01/01/2027 trên nhánh Tripmate_beta2, mốc gốc 89353001. Thay đổi nằm trong thư mục làm việc cục bộ và bản vá kèm theo. Không đưa lên GitHub hoặc heytripmate.me. Không gửi tin ra ngoài, không ghi vào tài khoản hay cơ sở dữ liệu thật.

**Ba thay đổi quan trọng nhất** là khóa khoản chi cũ khi câu nhập mới đã sai, không lấy ghim Bãi Sao cho ý tưởng VinWonders và thay đồng bộ tên tự điền khi đổi quán. Ở lượt dùng lại từ tài khoản trống, người đồng hành thấy đúng quán, đúng giờ sau khi báo trễ. Cẩm nang cuối chuyến dùng đúng quán, khoản chi cá nhân không hiện bên người khác.

[Mở sổ tương tác](../../output/QA96/index.html) · [Cách mở hai phiên Edge](README.md) · [Nhật ký của người mới](walkthrough.md) · [Điểm còn khó và cách đo giữ chân](product.md)

## Kết quả theo từng mức

| Mức gốc | Tổng | Đạt sau thay đổi | Đạt khi giữ nguyên |
|---|---:|---:|---:|
| P1 | 11 | 11 | 0 |
| P2 | 31 | 31 | 0 |
| P3 | 10 | 7 | 3 |
| GIỮ | 44 | 8 | 36 |
| **Tổng** | **96** | **57** | **39** |

44 mục GIỮ là các giá trị cần bảo tồn. Q17, Q25, Q27, Q39, Q44, Q83, Q91 và Q96 cần thay đổi để bảo vệ các giá trị đó trong tình huống bổ sung. Q09, Q18 và Q93 được giữ sau khi thử. Không đưa 11 phát hiện ngoài danh sách vào mẫu số. [Xem NEW-001 đến NEW-011 và kiểm tra phục hồi](followup.md).

- Đạt trong phạm vi thử ở cả 9 nhóm P1 và 12 bảng. Mỗi nhóm yêu cầu toàn bộ mã trong nhóm đạt. [Quyết định, đối thủ bị loại, cách phản chứng và quay lui](decisions.md) · [Số liệu chọn phương án và nguồn tham khảo](experiments.md).
- Bảy hành trình E1–E7 gồm đi từ bài viết tới lịch, tìm quán rồi thêm vào lịch, bảo vệ ý tưởng riêng, chủ động ghé lại, tách sổ, lưu và đổi quyền bài viết, xuất bản và rút cẩm nang. [Bảng kết quả và lệnh kiểm từng hành trình](../../output/QA96/E1-E7.tsv).
- 38 nhóm kiểm tra giao diện có kết quả đạt sau khi xử lý hai lần lỗi bộ thử, có nhật ký riêng. Thêm 48/48 lượt mở chi tiết 24 thẻ đúng đích trên 390 và 1536 px. 58/58 thao tác đóng lớp đạt, 8.652 điểm trong hình điều khiển không trúng nhầm. [Kết quả chi tiết theo nhóm](integration.json).
- Đã qua 514 kiểm thử web, 8 kiểm thử dịch vụ Node, 576 kiểm thử API và kiểm tra đồng bộ hợp đồng. Kiểm kiểu, lint, build web và API đều thành công. So với mốc 476 kiểm thử web lúc bắt đầu, bộ cuối thêm 38 kiểm thử web. Số này độc lập với 38 nhóm kiểm tra giao diện. Không cộng vào 96 ghi nhận.
- Biên bản gốc từ Markdown và HTML khớp các trường đã so, đủ 96 mã và 36 lựa chọn. [Tải sổ 96 dòng](../../output/QA96/Q01-Q96.tsv) · [Kiểm đếm](../../output/QA96/trang-thai.json) · [Các bộ thử và lệnh](README.md).

## Phạm vi và giới hạn

Dùng Edge trên Windows, desktop 1536 × 699 và khung cảm ứng mô phỏng 320 × 700, 390 × 844, 768 × 1024. Kiểm thêm các mốc chuyển bố cục theo màn. Đã thử phím, cỡ chữ, sáng tối, giảm chuyển động, vùng an toàn và bàn phím mô phỏng. Chưa kiểm trên điện thoại vật lý, bàn phím thật của iOS hoặc Android, thiết bị trợ năng thật hoặc với nhóm người mới thật. Không xác nhận giá, giờ lễ hay tuyến của nhà cung cấp ngoài. Những lần thử gián đoạn và mất phản hồi thực hiện trên tài khoản giả lập. Một lần trang tự cuộn 242 px chưa xác định nguyên nhân riêng dù 16 lần đổi chuyến sau sửa không lặp lại.

**Chi phí** · Ghi riêng giảm một yêu cầu API trong cả 6 lần thử. Lượt đọc ước tính ở mốc hiển thị lần đầu giảm từ trung vị 37 xuống 26, mở lại từ 36 xuống 25. Ghi chú riêng mới làm tăng một thao tác ghi khi tạo chuyến có ghi chú. Bốn mươi liên kết Khám phá giữ thứ tự và 10 ảnh có nguồn. Thân phản hồi ảnh đã tải ở 390 px tăng từ 232.374 lên 264.398 byte, ở desktop giữ 646.434 byte. Đây là lượng ảnh được yêu cầu đến mốc đo, không phải mức nén của từng tệp. [So 30 cặp đo](performance.md) · [Đối chiếu ở cùng thời lượng](windows.md) · [Số liệu kỹ thuật](../../output/QA96/measurements.tsv).

Mốc dừng phép đo làm thay đổi số yêu cầu đếm được. Đến khi hiện liên kết đầu, trung vị lượt đọc Đã lưu trên desktop từ 18 lên 22. Đo lại trong cùng 2 giây, hai bản đều 36 ở lần đầu và 25 ở năm lần tiếp theo. Trong 36 cặp quan sát của Đã lưu, Tin nhắn và Cộng đồng, 35 cặp có cùng số đọc và ghi. Một lượt quay lại Cộng đồng 390 px tăng 58 → 61, kèm thêm một yêu cầu ảnh đại diện. Hàng đợi cũ nhóm tên trong 45 ms. Không lưu danh sách tên gửi đi, chưa biết hai yêu cầu có trùng người hay không. Cả hai bản từng có 58 và 61 trong cùng nhóm. Chưa chứng minh đây là hồi quy, không kéo dài khoảng gom hoặc giữ ảnh qua thay đổi quyền để cải thiện một lần đo.

Không thêm gói phụ thuộc hay dịch vụ trả phí. Không đổi chỉ mục hoặc chạy migration. Có trường tùy chọn cho ghi chú từng điểm và ngày phát hành bài biên tập. Điểm cần theo dõi là việc tìm thêm tối đa hai trang khi lô đầu rỗng, một lượt tra cứu nếu chuyến đối chiếu nằm ngoài trang đầu, và chi phí khi danh sách có nhiều ảnh. Chưa đo hóa đơn Firestore, tỷ lệ bỏ dở và D1/D7/D30. Chưa có căn cứ để kết luận tăng giữ chân hoặc giảm một tỷ lệ cố định trên dịch vụ thật.

## Bản chạy và đường phục hồi

[Hướng dẫn](README.md) kèm lệnh tạo lại dữ liệu và mở hai phiên. Từ `C:\project\TripMate\src` dùng PowerShell 7.

```powershell
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case preview -Run XemThu
```

Khởi chạy thử tự động với `QA96_PREVIEW_SMOKE=1` đã xác nhận hai phiên mở được lịch. Khi chạy thủ công, để trống biến này để hai cửa sổ hiện ra. Đóng cả hai để hủy dữ liệu tạm.

[Bản vá cục bộ](../../output/QA96/TripMate-QA96.patch) đi cùng [mã kiểm tra và danh sách tệp](../../output/QA96/patch.json). Mã trong thư mục hiện tại đã có các thay đổi. Không áp dụng bản vá lần nữa ở đây. Trên bản sao sạch đúng mốc ở thư mục gốc, dùng `git apply --check <đường-dẫn-bản-vá>` rồi `git apply <đường-dẫn-bản-vá>`. Để rút trên bản sao không có chỉnh sửa thêm, kiểm trước bằng `git apply --reverse --check <đường-dẫn-bản-vá>` rồi dùng cùng lệnh bỏ `--check`. Nếu có xung đột, giữ nguyên thư mục và xem lại các tệp liên quan. Đã kiểm áp dụng và hoàn tác trong bản sao tạm, so nội dung sau chuẩn hóa xuống dòng. Ảnh và kết quả chạy thô ở máy riêng với mã nguồn. Hai đường dẫn circle100 có sẵn được giữ ngoài bản vá.
