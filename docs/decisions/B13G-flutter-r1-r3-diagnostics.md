# Chẩn đoán Flutter live R1 và R3

Hai run live đã dọn sạch database và đóng admission. REST R1–R5 đạt trên Firebase `tripmate-518b6` ở cả hai run.

| Run | Bằng chứng Flutter | Giới hạn |
| --- | --- | --- |
| `b13g-20261201T1550Z-6f382f` | Operator xác minh revoke. Gateway ghi commit R3 có receipt path và HTTP 200. UI và server đều đã xác minh R2, gồm replay, draft conflict và restart. | Nhãn R3 cũ gom nhiều assertion. Chưa xác định Owner UI, lượt đọc lại, hay bước Viewer gây dừng. |
| `b13g-20261202T0308Z-4ac0d1` | Open admission và seed được xác minh. Probe trực tiếp bằng quyền Viewer đọc projection revision 1. Playwright timeout ở nhóm mở Owner/Viewer R1. 21 Listen HTTP từ Chrome, 2 receive streams, 13 add, 11 remove và 9 document events. | Chưa biết target nào đạt `CURRENT`, có lỗi trong HTTP 200, SDK nhận metadata nào, hoặc locator nào hết giờ. R2–R5 chưa chạy. |

Các số add/remove đếm lệnh đi qua gateway. Một truy vấn one-shot của SDK cũng tạo và tháo target. `documentEvents` gồm thay đổi, xóa và remove của mọi target trong cả hai context. Vì vậy các số tổng không chứng minh Owner hoặc Viewer nhận snapshot server hay Flutter đã hiển thị nó. SDK có thể nhận cập nhật chỉ thay đổi metadata. [Firestore listener metadata](https://firebase.google.com/docs/firestore/query-data/listen#events_for_metadata_changes)

Một lỗi gateway tái hiện được ở mock. Khi upstream gửi `X-HTTP-Initial-Response` rồi giữ body, `writeHead` chưa đưa header xuống Chrome. Gateway gọi `flushHeaders` trước khi chờ body. Regression giữ body cho đến khi client quan sát header, rồi xác minh cancellation lan về upstream. Hai lượt live cũ đều đã mở receive stream, nên lỗi này chưa được chứng minh là nguyên nhân timeout của chúng. Các khả năng còn lại gồm server `CURRENT` đến sau `documentChange`, server trả `REMOVE` có cause trong HTTP 200, listener đổi target hoặc cache metadata còn stale, và UI đã cập nhật nhưng locator chờ sai trạng thái.

## Receipt chẩn đoán

Reviewed build trên loopback phát signal cố định cho Auth, SessionGate, route, lifecycle listener, snapshot metadata, revision và lỗi. Checkpoint browser tách R1.01–R1.12 theo thứ tự thực tế, giữ bốn checkpoint R3 và lưu kết quả, thời gian, trạng thái mong đợi và assertion. Failure lưu route đã phân loại, cờ về semantic labels của trạng thái UI và signal SDK gần nhất. Screenshot tái dựng trạng thái đã lọc sau khi rời trang Flutter trong context đã đăng nhập. Console, screenshot và receipt loại bỏ payload, credential, headers, UID và URL động khỏi diagnostics mới. Browser và gateway đối chiếu bằng role cố định và mốc UTC. Nhãn role chỉ có trên đường dẫn loopback, gateway bỏ nhãn trước khi gửi upstream. Target session dùng số thứ tự cục bộ thay cho SID.

## Lượt live ngắn nhất với hợp đồng hiện hành

Chuẩn bị approval bằng `node firebase/b13g/pilot.mjs --prepare --diagnostic-r1 --day YYYY-MM-DD --web-options .local/pilot-web-options.json --output .local/b13g-packet-r1-YYYYMMDD`. Lệnh chuẩn bị đọc cloud và tạo bản chờ duyệt. `flutterScenario=R1_DIAGNOSTIC_ONLY` khóa scope và hash envelope. REST A vẫn phải qua `PHASE_VERIFIED` và cleanup. Flutter chỉ mở R1 rồi kết thúc ở `DIAGNOSTIC_R1_VERIFIED` nếu đạt, kèm cleanup và kiểm tra rỗng. Scope này dành cho chẩn đoán, các lượt R2–R5 yêu cầu approval `R1_R5`.

Tối đa 80 request, 650 read units dự trù, 2 MiB response body, 120 giây gateway và 0 client writes/deletes cho Flutter R1. Marker Flutter có hạn tối đa 5 phút. Một cửa sổ 35 phút có thể dành 15 phút REST, 5 phút reset, 5 phút R1 và 10 phút cleanup cuối. Operator vẫn giữ ngân sách cleanup riêng 700 read units, 4 writes, 148 deletes và 4 MiB. Spark, D09 `INCOMPLETE` và trần D09 giữ nguyên. Nhánh `R1_DIAGNOSTIC_ONLY` tự dừng trước thao tác R2–R5.

Flutter độc lập cần hợp đồng mới và phê duyệt riêng gắn commit/build, exact scope R1, manifest seed, cap 0 writes/deletes phía client, IAM, billing, expiry và cleanup. Guard hiện tại vẫn chặn Flutter thiếu receipt REST và cleanup. [Hợp đồng B13G](B13G-bounded-pilot-authorization.md)
