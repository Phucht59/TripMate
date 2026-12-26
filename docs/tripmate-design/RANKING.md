# Xếp hạng Khám phá

## Thay đổi

Trong [thuật toán chọn thẻ](../../src/services/api/src/disc/rank.ts), bộ lọc quyền, sở thích và gỡ nội dung vẫn chạy trước khi chọn. Mỗi ứng viên giữ khóa đếm, giá trị phân xử khi hòa điểm và tối đa năm mức giống nhau với các thẻ vừa xuất hiện. Mỗi lần chọn thêm một thẻ chỉ cần tính cặp mới. Chi phí chọn vẫn tăng theo bình phương số ứng viên trong trường hợp xấu nhất. Không tăng kích thước kho đầu vào để đạt kết quả này.

Khi bật xếp lại, bộ đếm theo trang dùng giới hạn thực thay vì mặc định 20. Năm thẻ cuối vẫn được so qua ranh giới trang. Ngoài truy vấn đã chỉ định nơi đến, một nơi chưa xuất hiện trên trang nhận thêm 0,065 điểm sau vị trí đầu. Đây là trọng số thử nghiệm, có thể thay đổi thứ tự giữa các ứng viên gần điểm. Chặn trùng ảnh và mã vẫn áp dụng cho cả lượt. [Khâu trả kết quả](../../src/services/api/src/disc/feed.ts) dùng trực tiếp hàm chấm điểm khi chỉ cần lý do hiển thị. Không thêm truy vấn cơ sở dữ liệu cho bước xếp hạng.

## Đo CPU

Dùng [rank-profile.mjs](../../src/scripts/disc/rank-profile.mjs) trên Node v24.19.0. Chạy với mã gốc tại `9cae8add` và mã mới, cùng máy, cùng 85 ứng viên tổng hợp, cùng mốc giờ và các khóa thứ tự. Thứ tự chạy là cũ–mới, mới–cũ, cũ–mới. Mỗi tiến trình khởi động nóng 40 lượt, sau đó đo 100 mẫu, mỗi mẫu lấy trung bình 5 lần xếp toàn tập. Mốc p95 tính trên các trung bình này. Đã ngừng các bài kiểm tra ứng dụng trong thời gian đo.

| Mốc tính bằng ms | Lượt 1 | Lượt 2 | Lượt 3 | Trung vị ba lượt |
|---|---:|---:|---:|---:|
| Trung vị cũ | 6,140 | 6,134 | 6,019 | 6,134 |
| Trung vị mới | 1,678 | 1,660 | 1,586 | 1,660 |
| p95 cũ | 6,834 | 6,449 | 6,235 | 6,449 |
| p95 mới | 1,816 | 1,760 | 1,645 | 1,760 |

Thời gian trung vị giảm 72,9% cho riêng hàm xếp thứ tự. Bộ thử này không có mã nhận dạng hình ảnh phức tạp, chi phí tải mạng, đọc Firestore hay vẽ giao diện. Khi tắt xếp lại, đã đối chiếu 160 trường hợp với bản cũ, gồm cả khi bật và tắt cá nhân hóa. Thứ tự, điểm và lý do khớp trong tập đã thử.

## Độ đa dạng và đánh đổi

Cùng 85 ứng viên, 13 địa điểm, một phần ba đầu vào đánh dấu đã xem theo chỉ số chia hết cho 3. Mỗi kích cỡ lấy ba trang đầu cho 10 khóa cố định. Các ô là trung bình của 30 trang. Các số đo số lượng không khẳng định người dùng thích thứ tự mới hơn.

| Thẻ mỗi trang | Nơi khác nhau trước → sau | Chủ đề chính trước → sau | Thẻ chưa xem trước → sau |
|---:|---:|---:|---:|
| 5 | 4,67 → 5 | 5 → 5 | 5 → 5 |
| 8 | 6,33 → 7,67 | 6 → 6 | 8 → 8 |
| 12 | 8,33 → 10,67 | 6 → 6 | 12 → 12 |
| 20 | 10 → 13 | 6,67 → 6,67 | 18,67 → 18,67 |

Trong [kịch bản trình duyệt](../../src/scripts/disc/supply-v2.mjs) với 92 mục, 54 bài mô phỏng, 1 cẩm nang, 9 nơi và 28 ghi chú, cả 40 mã trên hai trang đầu đều khác nhau. Từng thẻ có ít nhất nửa chiều cao trong khung tại hai mốc cách nhau 1.030 ms và tâm không bị che tại thời điểm kiểm. Đây chỉ là phép đo khả năng hiển thị.

| Nhóm 20 thẻ | Mục mới so với các nhóm trước | Chủ đề | Nơi | Tối đa cùng tác giả | Tối đa cùng nơi |
|---|---:|---:|---:|---:|---:|
| Trang đầu | 20 | 6 | 8 | 1 | 3 |
| Trang hai | 20 | 6 | 9 | 2 | 3 |
| Làm mới 1 | 20 | 9 | 9 | 2 | 3 |
| Làm mới 2 | 14 | 5 | 9 | 1 | 3 |

Chưa có cặp cùng tác giả hoặc cùng nơi đứng sát nhau trong mỗi nhóm. Lượt cuối có 14 mục mới, thấp hơn một mục so với [lần đo trước](../discovery-v2/RANKING.md), đồng thời có thêm một chủ đề và một nơi. Lượt đầu có ít hơn một nơi và một chủ đề. Kết quả phụ thuộc nguồn và phiên. Cần theo dõi việc mở, lưu, thêm vào chuyến và ẩn gợi ý theo từng nhóm người dùng có đồng ý trước khi kết luận về mức phù hợp.
