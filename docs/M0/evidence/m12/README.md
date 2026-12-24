# M12 · Gợi ý theo dữ liệu

Mốc đối chiếu 71a84bb0 có tìm kiếm theo nhu cầu, dự toán, lịch và phương án dự phòng ở các màn riêng. Bản thử dùng lại các luồng này. Chỉ tải mã bảng gợi ý khi mở. Không gọi mô hình thật, không gửi câu hỏi ra ngoài và không bật trên bản chính thức.

| Mã | Màn và hành trình | Quan sát trên dữ liệu thử |
|---|---|---|
| M12-A01 | Khám phá, chi tiết địa điểm, Hôm nay, Lịch trình, Chi phí chung | Câu hỏi trong bộ nhớ của hộp thoại. Có nút xóa. Cá nhân hóa theo tùy chọn Khám phá, có thể bỏ ưu tiên trong nháp. [Kiểm thử khi thay tài khoản](suggest.json) |
| M12-A02 | [Đà Lạt](draft.png) và [lịch nháp](plan-320.png) | Nhận 3 ngày 2 đêm, chưa biết số người. Trần dưới 2 triệu là 1.999.999 đồng mỗi người. Chọn bốn người và ngày đi. Không gửi ngân sách hoặc câu hỏi vào lịch. Sau xác nhận tạo ba hoạt động có mã danh mục khác nhau. Sửa tên nhưng giữ mã bị từ chối 409. |
| M12-A02 | [Sáng gần hồ](breakfast.png) | Khám phá hỏi lại hồ nào, trang Hồ Xuân Hương dùng đúng ngữ cảnh. Bánh căn là gợi ý món, không xác nhận quán, giá, địa chỉ hoặc tuyến đường. Nêu nguồn và ngày kiểm tra. |
| M12-A02 | [Mưa](rain.png) và [trễ 45 phút](locked.png) | Dựa trên mưa người dùng báo. Bảo tàng là ý tưởng do nhóm gắn. Chuyển sang hộp xem trước, không đổi lịch. Dùng 15 phút di chuyển do người thử nhập. Vé 17 giờ 15 giữ nguyên. Phiên khác sửa khóa khiến gợi ý cũ hết hiệu lực. Thêm thao tác tải lại ngay tại cảnh báo, thử lại khi vé chưa khóa. |
| M12-A02 | [Giải thích chi phí](reasons.png) · [Kiểm sổ](audit.json) | API GET /v1/trips/{tripId}/expenses/shared-summary chỉ đọc sổ chung sau kiểm quyền. Hạng mục đi lại vượt 150.000, tổng chuyến còn 120.000 đồng. THB riêng đơn vị. Không trả tên, ghi chú, chi riêng 125.000 hay số dư từng người. Viewer và tài khoản vừa mất quyền đều nhận 404. |
| M12-A03 | [Bộ kiểm cố định](../../../../src/apps/web/src/features/suggestionRules.test.ts) | 15 ca quy tắc, 3 ca tích hợp cục bộ gồm mặc định tắt, nguồn thiếu, cũ, sai, giới hạn, quá giờ, ngắt sau hai lỗi và từ chối lệnh ghi. Không có bằng chứng cho mô hình thật. |

## Cách thử lại

Từ thư mục gốc, dùng môi trường QA đã cài như M6. Mỗi lệnh bên dưới chạy riêng, dừng emulator khi kết thúc.

```powershell
$env:TRIPMATE_NEXT='suggest'
$env:TRIPMATE_STAGE='matrix'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
$env:TRIPMATE_NEXT='audit'
$env:TRIPMATE_STAGE='suggest'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
Remove-Item Env:TRIPMATE_NEXT,Env:TRIPMATE_STAGE
```

Trong src chạy `npm.cmd run test --workspace apps/web -- suggestionRules`. [Thử Edge](../../../../src/scripts/m12-suggest.mjs) gồm các khung 320, 350, 360, 390, 768, 1280, 1440 và 1528, có giao diện tối và giảm chuyển động. Ảnh và số liệu chỉ là môi trường thử. [Kiểm thử API sổ](../../../../src/scripts/m10-audit.mjs). Bộ thử Firestore trực tiếp kiểm 32 tình huống, 9 được phép và 23 bị từ chối. Không suy ra số lần quét chỉ mục thực hoặc chi phí từ emulator.

## Phạm vi và cách tắt

- VITE_TRIPMATE_SUGGESTIONS=off ẩn lối vào. Không thay đổi dữ liệu cũ. Mở cờ VITE_TRIPMATE_RANK_FIXTURE=on chỉ trong device-review nếu cần thử phản hồi giả, mặc định tắt. Hợp đồng chỉ nhận số ngày và mã danh mục. Phản hồi không được thêm mã mới, không cho thay lịch. Không triển khai kết nối bên ngoài.
- Lịch mẫu hiện xếp một điểm mỗi ngày, tối đa 12 hoạt động theo màn trình soạn. 9 giờ và 60 phút là giả định, có thể sửa. Người xem cần kiểm tra lại giờ mở cửa, lộ trình và giá. Chưa tự tìm địa chỉ cho quán. Dữ liệu hơn 180 ngày được nhắc kiểm tra lại, không khẳng định dữ liệu mới hơn còn đúng.
- Chưa chốt toàn bộ hành trình liên mốc, thiết bị, hiệu năng hay nghiệm thu thẩm mỹ. [Bảng theo dõi](../PROGRESS-M12.md).

## Android Emulator

Pixel API 35, Chrome, 412 px CSS, 24/12. Dùng máy ảo riêng của dự án, phiên chỉ đọc, dữ liệu thử tạo lại trên localhost. Chạy với TRIPMATE_ASSISTANT_CHECK=1 và scripts/preview-m6.ps1 -Case pixel. Cả 9 màn không tràn ngang. [Bánh căn](pixel/pixel-breakfast.png) và [lịch ba ngày](pixel/pixel-schedule.png) có thanh gợi ý dịch của Chrome che một phần đầu hộp thoại. Giá trị tối đa đọc được là 1.999.999. Lượt đầu gặp URL tương đối không có baseURL trong kịch bản Chrome Android. Đã sửa và chạy lại từ đầu.

[Phép đo](pixel/report.json) gồm một lượt lạnh và một lượt ấm. Nội dung bài hiện sau 451 và 466 ms, phản hồi hiển thị sau 123 và 135 ms. [Mốc M6](../m6/pixel/report.json) là 606 và 371 ms cho nội dung. Mỗi trạng thái chỉ có một mẫu, có kiểm tra tĩnh cùng lúc trong lượt mới. Cần đo riêng trước khi suy ra chênh lệch, đặc biệt phản hồi mở bài và soạn bài còn trên 100 ms. Không suy ra chỉ số thực địa hoặc trải nghiệm thiết bị vật lý.
