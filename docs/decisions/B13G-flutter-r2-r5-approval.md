# B13G · Approval riêng cho Flutter R2–R5

`bounded-flutter-r2-r5-rest-evidence/v2` áp dụng cho một lượt trên `tripmate-518b6` với một trip synthetic. Hồ sơ gắn SHA-256 của REST R1–R5 và cleanup từ `b13g-r1-20261202T044242Z-2dae64`, cùng Flutter R1.01–R1.12 và cleanup từ `b13g-solo-r1-20261202T0633Z-ee9964`. Runner đối chiếu fixture cùng ngày UTC, Web options, Rules, indexes và artifact B13C. Receipt R1 giữ hash build đã chạy khi đó. Approval v2 gắn riêng hash build Flutter hiện tại, commit và hash runner. Build mới phải đạt R1.01–R1.12 trong chính lượt chạy trước sửa đổi R2. Mọi scope mặc định tắt và hồ sơ chờ Owner duyệt.

Run `b13g-solo-r2-r5-20261202T0653Z-e9b8f8` ghi timeout của query `sharedTripIndex` ở 3.007 ms và gateway nhận `CURRENT` ở 3.179 ms. Query nay dùng chung deadline đọc server 5 giây với projection và trip. Regression giữ frame document đến trước rồi trì hoãn riêng `CURRENT` cho từng lượt đọc index và projection. Mỗi lượt phải nhận snapshot server trước khi R1 hoàn tất.

Lượt chạy seed lại revision 1 theo manifest đã duyệt. Runner xác nhận dữ liệu gốc trên các phiên trình duyệt mới trước khi sửa từ R2. REST A giữ nguyên receipt cũ. Lượt R2–R5 kiểm tra mất phản hồi, replay receipt, conflict/reapply, đối soát sau restart, grant thu hồi, projection vắng hoặc cũ, sai tài khoản và đóng admission.

Runner mở một tiến trình Chromium riêng cho Viewer để kiểm tra như phiên ở foreground trên thiết bị thứ hai. R3.03 dùng thao tác kiểm tra quyền của giao diện đang mở, kể cả `Check again` nếu lượt xác nhận trước đã hết hạn, rồi đối chiếu quyền qua mạng.

| Checkpoint | Bằng chứng cần có |
| --- | --- |
| R3.01 | Owner thấy `Changes saved.` và `Synced · Confirmed revision 3`. |
| R3.02 | Một lần đọc server bằng danh tính Owner trả metadata revision 3. |
| R3.03 | Viewer refresh ngay trên link đang mở, thấy `Shared access unavailable`, SDK ghi `permission-denied` cho projection và lần đọc server độc lập cũng bị từ chối. |
| R3.04 | Viewer rời trang rồi mở lại đúng link cũ. SDK ghi lượt từ chối mới và giao diện hiện `Shared access unavailable`. |

Dừng khi checkpoint thất bại, lưu checkpoint, trace đã lọc và trạng thái UI rồi cleanup bằng cùng journal. Khi thành công, runner chạy đến R5, đóng admission và cleanup. Đối soát cả descendants, marker vắng và anonymous read bị từ chối. Nghiệp vụ revoke, remove-projection và restore-stale-projection chỉ dùng operator manifest đã có. Cửa sổ Flutter tối đa 15 phút và chừa ít nhất 10 phút cho cleanup. Recovery trong cửa sổ dùng `--phase cleanup-flutter`; hết hạn cần thẩm quyền phục hồi riêng.

Flutter giữ cap đã kiểm thử của B13G là 220 HTTP requests, 1.800 read units theo mô hình, 100 writes gửi đi, 0 deletes, 12 MiB response body và 900 giây. Ngân sách toàn lượt gồm operator và cleanup là 3.350 read units, 156 writes, 156 deletes, 20 MiB response body và 4 MiB storage dự trù. D09 vẫn `INCOMPLETE`, historical headroom và billed outbound chưa xác minh. Spark, billing disabled, IAM, Rules, indexes và điều kiện dừng vẫn theo guard B13G. Không dùng ngoại lệ này cho production hoặc lượt khác.

Chuẩn bị hồ sơ chỉ đọc bằng `node firebase/b13g/pilot.mjs --prepare --standalone-r2-r5 --day YYYY-MM-DD --web-options .local/pilot-web-options.json --output .local/b13g-packet-r2-r5-YYYYMMDD`. Chỉ sau khi Owner duyệt đúng hồ sơ và giờ, launcher mới nhận mật khẩu synthetic bằng prompt ẩn, rồi chạy `--execute --phase flutter` với run ID đã duyệt. `--phase rest` bị guard từ chối.
