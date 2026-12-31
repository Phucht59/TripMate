# Kiểm tra lại lượt đọc sau khi nội dung hiện

Phép đo đầu có thể dừng trước hoặc sau một yêu cầu nền. Để so cùng thời lượng, mở mỗi màn trong 2.000 ms tính từ lệnh điều hướng. Ghi lại cả yêu cầu hoàn thành sau khi thẻ đầu đã hiện. Ba hồ sơ trình duyệt mỗi khung, mỗi hồ sơ đi lần đầu và quay lại theo thứ tự đảo. Ghi riêng từng lần. Cột số liệu ghi trung vị [nhỏ nhất–lớn nhất], n = 3 mỗi bản. Cùng bộ dữ liệu trên Firestore giả lập, web và API cùng phiên bản tương ứng. Không thiết lập dịch vụ mới.

| Màn | Khung | Lượt | Yêu cầu API | Đọc ước tính | Ghi ước tính |
|---|---|---|---|---|---|
| Đã lưu | 1536 | Đầu | 7 [7–7] → 7 [7–7] | 25 [25–36] → 25 [25–36] | 0 [0–0] → 0 [0–0] |
| Đã lưu | 1536 | Lại | 7 [7–7] → 7 [7–7] | 25 [25–25] → 25 [25–25] | 0 [0–0] → 0 [0–0] |
| Đã lưu | 390 | Đầu | 7 [7–7] → 7 [7–7] | 25 [25–25] → 25 [25–25] | 0 [0–0] → 0 [0–0] |
| Đã lưu | 390 | Lại | 7 [7–7] → 7 [7–7] | 25 [25–25] → 25 [25–25] | 0 [0–0] → 0 [0–0] |
| Tin nhắn | 1536 | Đầu | 7 [7–7] → 7 [7–7] | 35 [35–37] → 35 [35–37] | 0 [0–0] → 0 [0–0] |
| Tin nhắn | 1536 | Lại | 7 [7–7] → 7 [7–7] | 35 [35–35] → 35 [35–35] | 0 [0–0] → 0 [0–0] |
| Tin nhắn | 390 | Đầu | 3 [3–3] → 3 [3–3] | 23 [23–23] → 23 [23–23] | 0 [0–0] → 0 [0–0] |
| Tin nhắn | 390 | Lại | 3 [3–3] → 3 [3–3] | 23 [23–23] → 23 [23–23] | 0 [0–0] → 0 [0–0] |
| Cộng đồng | 1536 | Đầu | 9 [9–9] → 9 [9–9] | 70 [70–70] → 70 [70–70] | 0 [0–0] → 0 [0–0] |
| Cộng đồng | 1536 | Lại | 9 [9–9] → 9 [9–9] | 70 [70–70] → 70 [70–70] | 0 [0–0] → 0 [0–0] |
| Cộng đồng | 390 | Đầu | 8 [7–8] → 8 [7–8] | 61 [58–61] → 61 [58–61] | 0 [0–0] → 0 [0–0] |
| Cộng đồng | 390 | Lại | 8 [7–8] → 8 [8–8] | 61 [58–61] → 61 [61–61] | 0 [0–0] → 0 [0–0] |

Thời lượng thực 2007 [1999–2015] ms cho 72 cửa sổ. Dữ liệu thô đã loại thông tin định danh trong Watch0/cost-window.json và Watch1/cost-window.json. Gồm các yêu cầu do API nhận trong khoảng này. Chưa tính các lần đọc trực tiếp từ SDK trình duyệt hoặc quét chỉ mục. Không suy ra tiền trên hóa đơn.
