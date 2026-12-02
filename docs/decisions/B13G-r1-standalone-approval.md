# B13G — Đề xuất approval riêng cho Flutter R1

Run live `b13g-r1-20261202T044242Z-2dae64` đã đạt REST R1–R5 và cleanup. Flutter xác minh seed, rồi dừng ở `IAM_POLICY_TRANSPORT` khi đọc `getIamPolicy` trước khi mở admission. Receipt chỉ lưu mã chung của transport. Lượt đọc chỉ đọc sau cleanup trả HTTP 200 trong 1.614 ms và xác nhận Owner. Bằng chứng phù hợp với gián đoạn tạm thời, còn loại lỗi và timeout lúc dừng chưa xác định.

Runner chỉ retry POST đọc policy ở đúng endpoint `getIamPolicy` của `tripmate-518b6`. Tối đa ba lần gồm lần đầu, với tối đa 10 giây mỗi lượt và tổng tối đa 30 giây, giới hạn thêm bởi thời hạn phase hoặc cleanup. Backoff tăng theo cấp số nhân với jitter. Điều kiện retry gồm timeout, một số mã transport tạm thời của Node và HTTP 500/502/503/504. HTTP 401/403, principal hoặc policy sai, response không kiểm chứng được và hết ledger đều dừng fail-closed. Ledger trừ request và response budget trước mỗi lần đọc và ghi kết quả từng attempt. Các ghi Firestore tiếp tục theo precondition và read-back hiện hành.

## Hợp đồng đề xuất

Chế độ `bounded-r1-rest-evidence/v1` yêu cầu phê duyệt riêng cho đúng một lượt `R1_DIAGNOSTIC_ONLY`. Mặc định của hợp đồng `bounded-pilot-exception/v1` vẫn yêu cầu REST A và cleanup trước Flutter. Packet độc lập mặc định `PENDING_OWNER_APPROVAL`, mọi scope tắt. Chỉ bật sáu scope sau khi Owner xác nhận đúng run và cửa sổ UTC: seed, activate-membership, open-admission, flutter-smoke, close-admission và cleanup. Scope REST, revoke, remove-projection và restore-stale-projection tiếp tục tắt.

Runner đối chiếu SHA-256 của approval cũ, journal, REST phase và smoke receipts, postflight và nguồn REST. Chỉ tái sử dụng receipt PASS R1–R5 đã chỉ định. Target, Rules release/hash, hai indexes READY, fixture cùng ngày, các artifact B13C, Web options và reviewed Flutter build phải còn khớp. Loader yêu cầu file lịch sử gốc ở `.local`. Approval mới gắn hash của bằng chứng này, commit, controls, operator, resource envelope, UID và thời hạn mới. Journal mới giữ REST chưa chạy.

Trước mutation, CLI kiểm tra fresh preflight với dự án rỗng, marker vắng, truy cập ẩn danh bị từ chối, IAM policy đúng, Spark và billing disabled. Operator chỉ seed manifest R1 với hai membership, mở marker có expiry và ghi ledger. Flutter chỉ thực hiện R1.01–R1.12. Cleanup đóng marker, dọn tài liệu bằng precondition và đối soát toàn bộ descendants. Nếu trình duyệt lỗi hoặc IAM chặn admission sau seed, đường cleanup vẫn có cửa sổ và ngân sách riêng.

Một cửa sổ tối thiểu 15 phút gồm tối đa 5 phút Flutter và ít nhất 10 phút cleanup. Gateway vẫn giới hạn 120 giây, 80 request, 650 read units dự trù, 2 MiB response body và 0 Firestore writes/deletes từ client. Toàn lượt giữ ngân sách tối đa 2.200 read units dự trù, 56 writes, 156 deletes và 10 MiB response body, gồm operator và cleanup. Các lần IAM retry trừ vào control requests hiện hành. D09 giữ `INCOMPLETE`, historical headroom và billed outbound chưa xác minh, writes và storage `NO_SAMPLES` giữ `null`.

Chuẩn bị packet chỉ đọc bằng `node firebase/b13g/pilot.mjs --prepare --standalone-r1 --day YYYY-MM-DD --web-options .local/pilot-web-options.json --output .local/b13g-packet-solo-YYYYMMDD`. Sau phê duyệt riêng, thực thi duy nhất `--execute --phase flutter` với đúng approval và run ID. Recovery dùng `--phase cleanup-flutter` khi còn trong cửa sổ đã duyệt. Lượt R2–R5 cần phạm vi riêng.
