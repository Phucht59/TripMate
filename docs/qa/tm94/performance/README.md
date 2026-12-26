# Hiệu năng và chi phí của bản thử

[So sánh trước và sau](ket-qua.md) · [Số đo theo từng chỉ tiêu](comparison.json) · [Web gốc](reference.json) · [Web mới](current.json) · [Hàm phục vụ gốc](reference-api.json) · [Hàm phục vụ mới](current-api.json)

## Phương pháp

- Chạy [đối chứng](../../../../src/scripts/tm94/compare.ps1) từ thư mục `src` bằng `pwsh -NoProfile -File scripts/tm94/compare.ps1`. Lệnh lấy mã đã có trong Git ở mốc `b86dbe94`, giải nén vào thư mục con ngẫu nhiên của `.local/tm94`, dùng chung gói cài trên máy và liên kết từng workspace về đúng mã. Không chép biến bí mật hoặc tải dữ liệu ngoài. Dùng mã kiểm tra giống nhau ở hai bên. Với kết quả đã bàn giao, `node scripts/tm94/measurements.mjs` tính lại và kiểm sai khác từ bốn tệp JSON. Chỉ dùng tùy chọn `--archive` để ghi đè bộ số liệu khi thay cả đợt đối chứng.
- [Trình duyệt](../../../../src/scripts/tm94/timings.mjs) là Edge trên Windows cùng máy, HTTPS loopback, không giả lập độ trễ mạng, không hạ xung CPU. Hai kích thước 390 × 844 và 1440 × 900. Cùng dữ liệu mẫu và năm giá trị khởi tạo thứ tự gợi ý. Cửa sổ ứng dụng đã đăng nhập. JS, CSS, font có tên theo nội dung được lưu lâu. Ảnh và tệp tĩnh dưới `/assets/` lưu một giờ theo [quy tắc Hosting](../../../../src/firebase/firebase.json). Không dùng quyền lưu đệm này cho dữ liệu theo tài khoản.
- Mỗi bản có 55 lượt. Với từng khổ, lặp năm lần chuỗi mở lạnh, rời và mở lại, tải lại, mở chi tiết và Back, cuộn và xem tiếp. Xóa cache trình duyệt và vô hiệu danh sách nguồn ở đầu mỗi chuỗi. Máy chủ đã khởi động. Năm lượt lỗi riêng ở 1440 trả 503 cho tùy chọn, chờ vùng phản hồi. Chặn yêu cầu trong trình thử làm thay đổi khả năng cache nên chỉ so lỗi với lỗi. Vùng lỗi mới không hiện lại thẻ khi chưa xác minh được loại trừ.
- Lưới đo từ khi bắt đầu điều hướng tới khung hình đầu có thẻ. Sẵn sàng tính cả thao tác tự động tới lúc đủ 20 hoặc 40 thẻ và qua hai khung hình. Byte là tổng transferSize của tài nguyên cùng nguồn, không tính HTML điều hướng. Giá trị này dùng quy ước kích thước header của trình duyệt, không phải dung lượng tính phí. Ghi LCP và CLS trong cửa sổ quan sát ngắn. Tách mô phỏng khỏi chỉ số người dùng thật. Năm lần chỉ báo trung vị và p75 theo thứ hạng. Không có INP, LCP hay CLS hiện trường.
- [Hàm phục vụ](../../../../src/scripts/disc/operations-v2.mjs) có 12 lượt lạnh và 60 lượt nóng mỗi bản với dữ liệu nhiều tác giả, không trộn vào lượt trình duyệt. Trúng cache nguồn khi không truy vấn lại danh sách. [Bộ đếm SDK](../../../../src/scripts/m6-meter.mjs) ghi khóa yêu cầu, số tìm thấy và thiếu, truy vấn, kết quả, lượt ghi và khóa xuất hiện lại trong một lượt. Không lưu tên tài liệu. Một khóa được đọc hai lần có thể là hai lần kiểm quyền cần thiết. Không bỏ các lần xác minh này để giảm số đo. Không đo số mục chỉ mục quét hoặc chi phí Firestore thật.

## Dự toán 30 ngày và 1.000 đơn vị

[AD-09](../admin/final.json) và [dữ liệu tình huống v1](../../../../src/scripts/tm94/insight-fixture.mjs) kiểm công thức độc lập với lần đo Edge. Mẫu nhỏ v1 có năm lượt trang, hai hiển thị hợp lệ, bốn ảnh mới và một phiên hữu ích có lưu hoặc xếp lịch. Mỗi cột dưới bằng lượng đầu vào của mẫu × 1.000 chia mẫu số tương ứng. Số này dùng để kiểm phép tính. Không ngoại suy hành vi thực của khách du lịch.

| Tài nguyên mô phỏng | 1.000 trang | 1.000 thẻ đã thấy | 1.000 ảnh mới | 1.000 phiên hữu ích |
|---|---:|---:|---:|---:|
| Yêu cầu | 600 | 1.500 | 750 | 3.000 |
| Truy vấn | 200 | 500 | 250 | 1.000 |
| Lượt đọc | 3.000 | 7.500 | 3.750 | 15.000 |
| Lượt ghi | 600 | 1.500 | 750 | 3.000 |
| Lưu trữ thêm (MB) | 200 | 500 | 250 | 1.000 |
| Truyền ra (KB) | 9.600 | 24.000 | 12.000 | 48.000 |
| Ảnh mới | 800 | 2.000 | 1.000 | 4.000 |
| Ảnh riêng biệt, tác vụ nền và lượt nhận dạng trước hạn mức, mỗi loại | 600 | 1.500 | 750 | 3.000 |
| Trúng cache và bản đồ, mỗi loại | 200 | 500 | 250 | 1.000 |
| Thông báo | 400 | 1.000 | 500 | 2.000 |
| Gọi dịch vụ ngoài v1 | 0 | 0 | 0 | 0 |

Giả định v1 có 25% ảnh dùng lại. Nếu mỗi ảnh riêng biệt đều cần nhận dạng một lượt, tải phân bố đều, đủ người đóng góp và mỗi người chưa chạm mức 24 ảnh/ngày, giới hạn toàn hệ thống là 240 × 30 = 7.200 lượt. Cột hoãn là nhu cầu vượt năng lực tháng đó, chưa cam kết sẽ xử lý ở tháng sau.

| Tải trang | Ảnh mới | Ảnh riêng biệt | Tối đa qua hạn mức | Phải hoãn hoặc bỏ qua |
|---:|---:|---:|---:|---:|
| 9.000 | 1.200 | 900 | 900 | 0 |
| 120.000 | 15.000 | 11.250 | 7.200 | 4.050 |
| 1.500.000 | 150.000 | 112.500 | 7.200 | 105.300 |

- [Bài kiểm hạn mức](../flows/quota.json) dùng hai tiến trình và khởi động lại. Chỉ một tiến trình lấy được suất cuối. Khi hạn mức bằng 0, không có lượt mới. Ảnh lặp và tác vụ đọc lại không chạy mô hình thêm. Một mẫu SigLIP ngoại tuyến tốn 2.375 ms khởi tạo, 445 ms suy luận, 1.844 ms CPU và đỉnh 190.656.512 byte. Đây là một mẫu duy nhất. Không dùng làm giá dự toán hay cam kết thời gian. Đường đọc hoạt động khi tắt AI.
- Với máy chưa có môi trường mô hình cục bộ, bộ `quota` dùng Python tại `.local/disc-env/Scripts/python.exe`, các gói ghim trong [requirements](../../../../src/scripts/disc/requirements.txt), và bộ trọng số đúng phiên bản tại `.local/disc-model` theo [trình kiểm tra tệp](../../../../src/scripts/disc/fetch_model.py). Chỉ cần chuẩn bị phần này để tái hiện thử nghiệm có mô hình. Bản xem thông thường tắt xử lý ảnh nền.
- Chi phí tháng bằng tổng lượng tính phí sau cache, tái sử dụng và hạn mức × đơn giá từng loại, cộng chi phí cố định. [Giá QA-UNIT-01](../admin/measurement.md) là số thử ngày 01/09/2026 tại emulator, hai bảng USD và VND độc lập để kiểm phép nhân. Trường hợp thiếu giá trả về chưa xác định. Chưa có đơn giá vận hành thật và chưa phát sinh phí hạ tầng mới trong đợt thử.
- Khi có dữ liệu được phép, tách người mới và cũ, thử nghiệm và phiên bản, bot và QA. Đo phiên có lưu sau khi xem, mục lưu đủ bảy ngày có xếp lịch, đóng góp của hai người, ngày mở Hôm nay theo múi giờ chuyến, D1/D7/D30 và chuyến thứ hai trong 90 ngày. Theo dõi nguồn trống, ẩn, báo cáo, lỗi, thời gian chờ và đảo quyết định. Không suy tỷ lệ từ nhấn nút đơn thuần hoặc từ phiên chưa đủ thời gian.

## Điều tra lượt mở chậm

Trong lượt đo đầu, lưới lạnh của bản thử ở 390 px mất 681 ms so với 358 ms, ở 1440 px mất 575 ms so với 328 ms. Kiểm tra thư mục máy thử cho thấy nơi xuất tệp cũ có hơn 11.000 tệp còn lại từ nhiều lần dựng. Mỗi yêu cầu tệp tĩnh qua Vite preview trên Windows cần kiểm tra tên tệp trong thư mục. Hai bản khi đó dùng hai thư mục có lịch sử rất khác nhau.

[Bốn lần kiểm tra, mỗi lần năm lượt](diagnosis.json) dùng [trình ghi khung hình](../../../../src/scripts/tm94/startup.mjs) ở 390 × 844. Lần này giữ cố định một thứ tự đề xuất thay vì năm thứ tự trong bảng đối chứng. Trung vị tới lưới như sau.

| Điều kiện thử | Mốc | ms |
|---|---|---:|
| Gốc, thư mục riêng | b86dbe94 | 336 |
| Bản thử, thư mục tích lũy tệp | dc12f96d | 553 |
| Cùng mã bản thử, thư mục mới | dc12f96d | 408 |
| Tách thư mục, nhóm các tệp nhỏ và bắt đầu tải mã Khám phá trước khi dựng giao diện | f5c483de | 298 |

Chỉ hai dòng giữa dùng cùng mã ứng dụng. Chênh lệch giữa hai dòng này cho thấy ảnh hưởng của cách chạy thử. Dòng cuối còn thay đổi mã nên không thể quy toàn bộ phần tăng tốc cho một kỹ thuật. [Cấu hình thử](../../../../src/scripts/check-m1.mjs) chỉ dọn thư mục riêng của đợt thử. Giữ nguyên kho cũ trên máy. Bảng đối chứng chính dựng lại cả hai bản trong thư mục tách biệt.

Ứng dụng bắt đầu tải mã màn hình khi vào thẳng Khám phá. Máy chủ chọn nén gzip khi trình duyệt hỗ trợ. Kết quả theo tài khoản vẫn không lưu đệm. [Kiểm quyền và lỗi](../reliability/preferences-final.json) xác nhận không hiện thẻ khi chưa xác minh được tùy chọn, khôi phục đủ 20 thẻ sau thử lại. [Các thao tác tìm kiếm](../discovery/explore-final.json) và [màu giao diện khi vào trang](../shell/final.json) đã được kiểm lại.

## Kết quả cuối và cách diễn giải

[Đợt so sánh chính](ket-qua.md) giữa `b86dbe94` và `bfd5007c` có 110 lượt web và 144 lần đo hàm phục vụ. Mỗi ô thời gian ghi trung vị cũ → mới. Thẻ đầu trang giữ nguyên số lượng, thao tác xem thêm tăng từ 20 lên 40.

| Chỉ tiêu | 390 × 844 | 1440 × 900 |
|---|---:|---:|
| Byte khi mở lại | 51.870 → 37.660 (−27,4%) | 54.432 → 11.370 (−79,1%) |
| Byte phản hồi Khám phá khi mở lại | 21.273 → 6.113 | 21.273 → 6.106 |
| Tới lưới lần đầu | 389 → 343 ms | 287 → 304 ms |
| Tới lưới khi mở lại | 224 → 214 ms | 217 → 205 ms |
| Tới lưới khi tải lại | 201 → 219 ms | 244 → 208 ms |

- Lượng truyền nóng giảm hơn 20% ở cả hai khổ. Riêng phản hồi danh sách sau giải nén vẫn có trung vị 20.973 byte. Phần truyền giảm khoảng 15,2 KB nhờ nén. Cả năm lượt 390 px giữ trung vị 7 lần gọi API và 15 khóa. Ở 1440 px có trung vị 14 lần gọi API và 40 khóa trên cả hai bản.
- Số giảm 79,1% trên desktop nhạy với thời điểm hoàn tất tệp tĩnh. Ba lượt bản mới có 61 tài nguyên lấy lại từ cache, hai lượt còn lại có 56 và 57. Lượng truyền thực đo ở hai lượt này là 40.259 và 40.191 byte. Không dùng mức 79,1% để dự toán giảm phí. Bảng cuối [kết quả](ket-qua.md) tính trên tổng mẫu và nêu từng mẫu số.
- Lần mở lạnh 1440 px tăng 17 ms và tải lại ở 390 px tăng 18 ms. Mức tăng trung vị tới lưới cao nhất 9%. p95 hàm phục vụ nóng tăng 79,7 → 80,6 ms (+1,2%), với 60/60 lượt dùng lại nguồn ở mỗi bản. Cả hai chỉ tiêu nằm trong giới hạn tăng 10% của phép thử. Vẫn làm các bước kiểm quyền, duyệt khóa còn hiệu lực và xếp hạng. Không có lần ghi hoặc gọi mô hình khi đo đường đọc.
- Thời gian sẵn sàng cho thao tác sau khi Playwright đợi đủ thẻ và thêm hai khung hình có biến động lớn hơn. Mở lạnh desktop tăng 421 → 470 ms (+11,6%) và Back 390 px tăng 144 → 159 ms (+10,4%). Trường hợp lỗi tăng 2,8% thời gian và 2,4% byte. Khi lỗi tùy chọn, bản mới giữ kín danh sách và cho thử lại. Với cỡ mẫu này chưa tách được ảnh hưởng lịch vẽ, xử lý phía trình duyệt và độ trễ trình điều khiển.
- Bước tối ưu tiếp theo khi có số đo thực là phân tách thời gian JavaScript, giải mã ảnh và dựng thẻ theo thiết bị, ưu tiên tệp nhỏ trên đường hiển thị đầu tiên. Đối chiếu riêng các khóa trùng và yêu cầu khi quay lại, chỉ chia sẻ kết quả trong cùng phạm vi quyền. Không bỏ xác minh để cải thiện thời gian. Giữ chỉ số lần mở đầu và tỷ lệ lỗi theo phiên bản để phát hiện hồi quy.
