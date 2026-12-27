# TripMate · Tốc độ và chuyển động

## Chi phí đọc dữ liệu

Đo trang đầu của Đang theo dõi trên Firebase Emulator với cùng 1.200 quan hệ và 100 bài thử. Bộ đếm tách truy vấn, tài liệu trả về qua truy vấn và tài liệu được yêu cầu trực tiếp. Các số này không dùng để tính hóa đơn Firestore.

| Chỉ số | Cách cũ | Cách mới |
| --- | ---: | ---: |
| Truy vấn | 42 | 3 |
| Tài liệu do truy vấn trả về | 1.221 | 82 |
| Tham chiếu tài liệu trực tiếp | 6 | 7 |
| Tài liệu tìm thấy qua tham chiếu | 4 | 4 |
| Byte phản hồi | 4.645 | 4.645 |
| Trung vị thời gian phản hồi trong máy | 199,8 ms | 69,1 ms |

Đo 10 lượt mỗi cách sau một lượt làm nóng, đổi thứ tự giữa các vòng. Mỗi cặp trả về cùng các bài và cùng thứ tự trên trang đầu của bộ dữ liệu này. Thời gian tính từ lúc gọi API trong tiến trình tới khi đọc xong JSON, chưa tính mạng Internet, khởi động máy chủ hay hiển thị giao diện. Khi bốn trang liên tiếp đều trống, người đọc có thể bấm **Tải thêm** để tiếp tục.

Với tối đa 60 người được theo dõi, API vẫn tìm bài theo từng nhóm tác giả. Khi có nhiều hơn, API chỉ xét quan hệ của tác giả trong trang. Một trang có thể trống nếu các tác giả vừa đăng đều nằm ngoài danh sách. Con trỏ vẫn tiến theo thứ tự bài gốc. Luồng thử gồm bốn trang trống liên tiếp, bỏ theo dõi giữa hai trang, chặn, ẩn bài và khôi phục vị trí.

## Lịch trình và quyền truy cập

- Chuyến chưa chốt ngày về lưu ngày cuối dự kiến với phiên bản lịch trong cùng lần ghi. Nếu thông tin này thiếu, cũ hoặc sai định dạng, danh sách chuyến đọc lại lịch. Viewer chỉ nhận dữ liệu dành cho Viewer.
- Xóa điểm dừng cũng gỡ thông tin di chuyển từ điểm đó. Chỉnh lịch chung không cần đọc ghi chú riêng nếu thao tác không dùng ghi chú. Ghi chú ban đầu vẫn được tạo phục vụ xuất dữ liệu.
- Danh sách chi phí kiểm tra quyền và đọc sổ trong cùng giao dịch. Tổng quan tải song song sổ, hồ sơ, quyền quản lý và đề nghị đang chờ. Thử với ba thành viên trên bộ dữ liệu trong bộ nhớ, số lần đọc theo lô giảm từ 7 xuống 5. Quy tắc xác nhận hai bên và đối soát sau khi rời chuyến giữ nguyên.
- Khi mở phòng nhóm có tin chưa đọc, bộ đếm trong bộ nhớ ghi nhận 10 lượt đọc tài liệu so với 15 trước đây. Các kiểm tra quyền dùng lại kết quả trong cùng giao dịch. Khi mở lại, API kiểm tra quyền mới.

## Giao diện và kiểm tra lại

Hiệu ứng kính tập trung ở thanh điều hướng và menu tạo nhanh. Khi kéo trên điện thoại, trình duyệt cập nhật vị trí tối đa một lần mỗi khung hình và xử lý riêng vị trí cuối lúc thả. Vạch chọn nguồn bài, mục điều hướng và ngày trong chuyến di chuyển độc lập với chữ. Chế độ giảm chuyển động bỏ chuyển cảnh. Chế độ giảm độ trong suốt dùng nền đặc.

Từ thư mục `src`, chạy `./scripts/tm94/regression.ps1`, `./scripts/tm94/check.ps1 -Suite glass` và `./scripts/tm94/check.ps1 -Suite morph -ReuseWeb`. Bộ thử giao diện dùng tài khoản giả lập. Các kịch bản máy chủ sau cần từng phiên Auth và Firestore giả lập trống riêng, dự án `demo-tripmate-foundation`, cổng 19829 và 19830, `TRIPMATE_RUN_KIND=canonical-ephemeral`.

- `scripts/check-m5-following.mjs --baseline` và `scripts/check-m5-following.mjs --timing` so sánh cách chia trang. Phép đo thời gian chạy luân phiên hai cách sau khi làm nóng, cùng tiến trình và cùng dữ liệu.
- `scripts/check-m5-finance-reads.mjs` thử tranh chấp lượt gửi cuối, phát lại, chặn và chuyển sang Viewer.

Không cần chuyển đổi hàng loạt, thêm chỉ mục hoặc thay đổi Firestore Rules. Nếu cần tạm quay lại đường đọc cũ, đặt riêng `TRIPMATE_BOUNDED_FOLLOWING`, `TRIPMATE_SCOPED_PLAN_READS` hoặc `TRIPMATE_SKIP_UNCHANGED_NOTES` thành `off` rồi triển khai lại API. Mỗi biến chỉ điều khiển phần tương ứng.
