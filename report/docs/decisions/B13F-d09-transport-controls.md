# B13F — Ledger operator và giới hạn transport

Gate B giữ `BLOCKED`. B13F dùng Rules và indexes B13C đang triển khai. Adapter cloud chỉ hỗ trợ đọc, gồm các RPC `RunQuery`, `ListCollectionIds` và truy vấn metadata đã rà soát. Mọi lệnh commit qua adapter đó bị từ chối trước khi gọi mạng. Gateway browser chỉ có upstream HTTP tại `127.0.0.1`. Các mutation dùng để kiểm chứng phục hồi diễn ra trên Firestore Emulator với dữ liệu synthetic và approval giả lập trong test.

## Operator và journal

Guard chuyển từng action sang adapter cùng journal có lease một operator. `close-admission` và `cleanup` dùng ngân sách riêng. Với mỗi request, adapter ghi bền vững phần dự trù trước khi gửi, gồm lượt gọi, đọc, ghi, xóa và số byte tối đa cho response. Sau khi kết thúc, adapter ghi số byte đã nhận vào phần phản hồi được chấp nhận và giải phóng phần dự trù còn thừa. Nếu tiến trình dừng trước khi ghi đối soát, khoản giữ và document operations vẫn nằm trong ledger khi mở lại journal. Các lượt gửi mơ hồ giữ nguyên chi phí đã dự trù. [Adapter](../../../src/firebase/b13f/operator-adapter.mjs) · [Lease và checkpoint](../../../src/firebase/b13e/operator-store.mjs)

Trần tài nguyên D09 theo kênh giữ như B13E. Ledger tách tối đa 250 request kiểm tra điều kiện cho operator và 140 cho cleanup. Nếu request kiểm tra có đọc Firestore, read units vẫn trừ vào đúng kênh. Response bytes của cả metadata và dữ liệu dùng chung cap của kênh. Inventory dùng truy vấn toàn bộ descendants, giữ 38 rows làm ngưỡng phát hiện vượt 37 tài liệu của pilot. Nếu đủ 38 rows hoặc cấu trúc response chưa xác minh được, guard dừng trước khi xác nhận inventory hoàn chỉnh.

Trên Emulator, thử mất phản hồi sau khi marker đã đóng, mất kết nối trước khi delete được áp dụng, mở lại journal và gửi lại có precondition. Cleanup chỉ được xác nhận khi đọc lại marker vắng và toàn bộ cây tài liệu rỗng. Test còn kiểm tra document dưới ancestor vắng và trường hợp đạt ngưỡng sentinel.

Lượt thử cleanup giữ cả hai lần gửi trong ledger, tổng cộng 26 delete attempts cho 13 đường dẫn. Lần gửi đầu bị ngắt trước khi áp dụng. Sau lần gửi có xác nhận, truy vấn đọc lại thấy không còn tài liệu và marker, đồng thời ledger không còn khoản giữ chưa đối soát. [Log Emulator](../evidence/b13f-tests-20261201T141327247Z/emulator.log)

## WebChannel và egress loopback

Gateway được gắn vào hành trình Chromium R1–R5 từ trước Auth và Firestore. Browser giữ cùng Flutter app và SDK đã pin. Gateway kiểm tra target database, endpoint, frame và giới hạn trước khi chuyển request. Một HTTP `Listen` có thể mang nhiều `addTarget` hoặc `removeTarget`. Bộ đếm cộng từng `addTarget`, target có resume token, lần mở lại luồng nhận và tín hiệu reset hoặc existence filter theo cách dự phòng. SDK có thể gửi `verify` trong commit khi transaction chỉ đối chiếu phiên bản. `verify` được dự trù như lượt kiểm tra đọc, tách khỏi document updates. [Firestore Listen RPC](https://docs.cloud.google.com/firestore/docs/reference/rpc/google.firestore.v1#listenrequest) · [Firestore billing cho listeners](https://firebase.google.com/docs/firestore/pricing#listening_to_query_results)

Gateway giải mã WebChannel streaming theo frame, bao gồm frame chia qua nhiều chunk UTF-8. Với các event document, gateway dự trù read units trước khi chuyển frame tới browser. Nếu transport thấy shape chưa rà soát, nguồn ngoài loopback hoặc chạm cap, nó dừng chuyển tiếp. B13F thử request nhiều target vượt read cap, `Write` stream ngoài phạm vi, resume/reopen, frame bị cắt và hai request đồng thời cạnh tranh chung một egress cap. Trần kiểm thử Flutter giữ 220 HTTP requests, 1.800 read units dự trù, 100 writes, 0 deletes, 12 MiB response body và tối đa 15 phút.

Lượt Chromium R1–R5 đi qua gateway ghi 166 HTTP requests, 75 lần `addTarget`, 43 lần resume, 24 request có nhiều lệnh và 74 document events. Ledger ghi 1.503 read units dự trù, 24 writes, 0 deletes và 132.101 byte response body chuyển tới browser. Kiểm thử mô phỏng riêng đã xác minh hành vi khi mở lại luồng nhận và khi vượt cap. [Receipt Chromium](../evidence/b13f-flutter-20261201T141347624Z/receipt.json)

| Nhóm bằng chứng | B13F chứng minh được | Phần còn thiếu cho Gate B |
| --- | --- | --- |
| Operation ledger | Chặn trước khi gửi nếu lượt gọi hoặc phần dự trù vượt cap. Qua restart, lịch sử dùng ngân sách và các khoản giữ chưa đối soát vẫn được tính. | Chứng minh transport có kiểm soát tương đương trên đường live và nguồn quản trị ngoài adapter. |
| Gateway egress | Tổng response-body bytes được chuyển tới browser không vượt cap chung. Byte đã nhận từ upstream và header bytes quan sát được ghi riêng. | Upstream có thể đã phát thêm byte trước khi bị hủy. TLS, overhead của transport và cách Google tính egress theo kỳ nằm ngoài bộ đếm loopback. |
| Provider usage | Cloud preflight chỉ đọc xác minh dự án, Rules, indexes, billing, database rỗng và marker vắng. | Writes và storage thiếu mẫu trong hồ sơ Monitoring trước đó. Billed outbound theo kỳ và headroom lịch sử vẫn chưa xác minh. |

Lượt đo lại trên cloud ngày 01/12 nhận 33 document reads và một delete trong cửa sổ chẩn đoán `08:12:30–14:12:30 UTC`. Writes và storage giữ `NO_SAMPLES`. Kết quả outbound theo kỳ giữ `null`. Đây là các mẫu trả về qua Monitoring, không đủ để suy ra tổng quota. [Receipt Monitoring](../evidence/b13e-b13f-d09-20261201/receipt.json)

Các mức dự phòng read units trong gateway dùng quy tắc đếm B13E và phạm vi synthetic đã khóa. Khi gateway chặn một response, thao tác tạo response có thể đã xảy ra phía Firestore. Do đó cap gateway chứng minh lượng được phép chuyển qua ranh giới local, còn upper bound theo invoice chưa được chứng minh. [Firestore network bandwidth](https://firebase.google.com/docs/firestore/pricing#network_bandwidth)

Không nâng bằng chứng loopback thành `operatorAndClientCapsVerified=true` hoặc `billedOutboundBoundVerified=true` của Gate B. Hợp đồng `verified-d09-headroom/v1`, các ngưỡng D09 và trạng thái `NO_SAMPLES` giữ nguyên. 128 acceptance scenarios giữ `NOT_RUN`.

B13G hiện cung cấp hợp đồng ngoại lệ riêng đang chờ Owner phê duyệt và đường thực thi có guard sau khi được duyệt. [Hợp đồng B13G](B13G-bounded-pilot-authorization.md)

## Chạy kiểm chứng

```powershell
. .\.local\activate.ps1
.\scripts\verify-cloud-pilot.ps1 -B13F
.\scripts\verify-shared-rename.ps1 -B13F
. .\scripts\common.ps1
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
node firebase/b13f/inspect.mjs --output docs/evidence/b13f-cloud-YYYYMMDDTHHMMSSZ
```

Receipts tương ứng nằm trong các thư mục `b13f-tests-*`, `b13f-flutter-*` và `b13f-cloud-*` ở `docs/evidence/`. Receipt giữ số đếm tổng hợp và mã lỗi. Dữ liệu xác thực, headers và payload gốc không thuộc evidence. [Phương pháp D09 B13E](B13E-d09-operational-accounting.md)
