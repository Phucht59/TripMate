# B13E — Đo và giới hạn tài nguyên cho live pilot

Gate B đang `BLOCKED`. Các ngưỡng D09 giữ nguyên cho `tripmate-518b6`, Firestore Standard `(default)` tại `nam5`, Spark và billing không liên kết. Cấu hình đang chạy lấy từ [receipt Gate A](../evidence/b13d-gate-a-deploy-20261201T1329Z/receipt.json).

B13F nối adapter operator với ledger bền vững và kiểm tra WebChannel, retry và cap response body qua gateway loopback. Kết quả đó bổ sung bằng chứng kiểm soát cục bộ. Headroom lịch sử và billed outbound vẫn cần bằng chứng theo kỳ. [Hồ sơ D09 và transport B13F](B13F-d09-transport-controls.md)

## Bằng chứng và đơn vị

| Loại | Số liệu và cách dùng |
| --- | --- |
| Provider measurements | Chẩn đoán Monitoring B13E ngày 01/12 trả 33 reads và 1 delete trong cửa sổ sáu giờ ghi tại receipt. Read/delete là tổng các mẫu DELTA được trả. Writes và gauge `data_and_index_storage_bytes` vẫn `NO_SAMPLES`, giá trị `null`. Monitoring có độ trễ và cửa sổ kiểm tra khác kỳ quota, nên tổng mẫu chưa chứng minh cân đối của kỳ.  |
| Observed client operations | REST loopback R1–R5 quan sát 73 request, 23 document writes gửi đi, 0 delete từ client, 22 HTTP từ chối/lỗi dự kiến và 1 retry R4. Một commit thành công được runner chủ động bỏ phản hồi ở R2. Mô hình gán 81 document reads, 277 Rules-dependent reads và 3 index-read units, tổng dự phòng 361. 55.096 byte là body thực nhận ở adapter REST loopback. |
| Observed Flutter operations | Chromium chạy UI bằng Email/Password trên Auth/Firestore Emulator qua đúng B13C Rules. Receipt tách Auth HTTP, Firestore HTTP, batch-get document attempts, commit writes, query attempts, WebChannel HTTP, browser network failures và response-body observations. WebChannel mang nhiều thao tác trong một request. Một request HTTP chỉ là một đơn vị transport. |
| Conservative estimates | Bảng envelope bên dưới, mô hình document/index storage, và byte margin của pilot. Tính cả lỗi, retry, reconnect và cuộc gọi out-of-band của operator. Không cộng byte CDP với body Playwright khi nguồn quan sát có thể trùng nhau. |
| Proven upper bounds | Ledger REST chặn các lần gửi vượt cap request/read/write/delete trước khi truyền. Các lần bị từ chối và kết quả mơ hồ vẫn giữ phần tài nguyên đã dự trù. Chỉ có thể nâng các ước lượng pilot thành upper bound đầu-cuối sau khi mọi nguồn ghi, logical operations, index scan, WebChannel, reconnect và outbound được bao phủ theo hợp đồng. |
| Unknown historical usage | Kỳ ngày Pacific và kỳ outbound do provider áp dụng vẫn chưa có bằng chứng đầy đủ. Inventory rỗng chứng minh trạng thái tại thời điểm scan. B13D ghi nhận 114.900 byte API qua 91 phản hồi làm chỉ báo chẩn đoán. Billed monthly outbound vẫn `null`. |

Nguồn máy đọc được gồm [số liệu B13D](../../firebase/b13d/measurement-20261201.json), [cloud preflight chỉ đọc B13E](../evidence/b13e-readonly-20261201/receipt.json), và [mô hình accounting](../../firebase/b13e/accounting.mjs). Không ghi token, mật khẩu, Authorization headers, query string hay response payload vào evidence.

## Phương pháp tính

- **Point và query.** Đếm từng document được lấy, gồm lượt kiểm tra miss để dự phòng. Query rỗng tối thiểu một read. Với truy vấn có tính index scan, làm tròn lên mỗi 1.000 index entries. Trip query có `createdAt` và `__name__` nên dự phòng một batch. Binding equality có thể miễn index reads. Journal query giữ thêm một batch để dự phòng. Tính phạm vi `1` trip, `1` binding/view và tối đa `12` journal rows. Dùng Query Explain bằng IAM trong giai đoạn được duyệt nếu cần kiểm tra query scan, và ghi mức tính riêng của cuộc gọi Explain. [Firestore pricing và Query Explain](https://firebase.google.com/docs/firestore/pricing)
- **Rules-dependent reads.** Cộng các document phụ mà Rules có thể đọc, gồm cả request bị từ chối. B13C có 2 lookup cho membership/admission, tối đa 3 cho plan/journal create theo đường tương ứng, 8 cho Viewer projection, 17 cho atomic rename có projection và 14 khi không có projection. Counting tĩnh dự phòng theo từng lần gửi, dù Firestore có thể tái sử dụng kết quả trong một request. Operator dùng Google IAM, đếm document reads của chính preflight/inventory và các commit trả phí theo operation. [Firestore pricing, mục Security Rules](https://firebase.google.com/docs/firestore/pricing#cloud_firestore_security_rules)
- **Listeners, batch, reconnect.** Khi persistence tắt, tính mỗi lần attach/reconnect như query mới. Cộng các thay đổi và kiểm tra lại Rules. Tách batch-get theo số document. Tách WebChannel theo Listen target, delivery và resume, dù cùng một HTTP. Dự phòng Flutter riêng cho point reads, query/attach, Viewer polling ba giây, SDK transaction tối đa hai lần mỗi đường, journal và retry ba-bốn writes khi projection biến mất. Theo dõi `Status`/timeout và lần gửi trước khi biết kết quả. [Firestore listener pricing](https://firebase.google.com/docs/firestore/pricing#listening_to_query_results)
- **Writes/deletes.** Mỗi set/update/delete là một document operation. Index cập nhật nằm trong mô hình storage, không cộng một document write cho mỗi index entry. Dự phòng cả commit bị từ chối hoặc mất phản hồi. Operator có hai lần seed 12 tài liệu, hai marker create, hai vòng revoke/remove/restore, hai close và hai cleanup. Mỗi vòng có tối đa 37 tài liệu gồm seed/marker và hai dynamic collections, mỗi collection tối đa 12. Tối đa hai lệnh close và hai lệnh cleanup mỗi vòng, lần thứ hai chỉ sau khi đọc lại và xác lập `updateTime`. Các giới hạn trong bảng ghi cả phần dự phòng. [Firestore billing per operation](https://firebase.google.com/docs/firestore/pricing#reads_writes_and_deletes)
- **Storage.** Chuỗi tính UTF-8 + 1, tên document cộng các segment và 16 byte, document cộng tên, field tên/giá trị và 32 byte. Với automatic indexes dùng collection scope, mỗi entry cộng tên document, tên document cha nếu có, field tên/giá trị và 32 byte. Dự toán hai chiều cho scalar và một array entry mỗi phần tử. Với hai composite B13C, cộng các giá trị được lập chỉ mục và document/parent metadata, tính `__name__` trong phần tên document. Dữ liệu seed 12 rows tính **20.764 byte** tổng. Bộ 37 rows dự trù **99.916 byte**, gồm 11.747 document bytes, 85.553 automatic-index bytes và 2.616 composite-index bytes. Đây là mô hình theo schema và dữ liệu synthetic, có phần dự phòng cho overhead chưa đo. [Firestore storage formulas](https://firebase.google.com/docs/firestore/storage-size) · [Firestore index defaults](https://firebase.google.com/docs/firestore/query-data/index-overview)
- **Network.** Đếm body trả về, gồm lỗi, Auth, operator và retry. REST abort stream khi vượt cap nội bộ. Phần đã truyền và chunk cuối vẫn có thể lớn hơn cap đọc của ứng dụng. Chromium theo dõi aggregate CDP và kết quả commit do test proxy nhận riêng. Muốn chứng minh billed-outbound bound cần biên bao phủ toàn bộ đường truyền dành cho Firestore, kể cả protocol overhead, transport termination, accounting của kỳ và hoạt động ngoài pilot. Local bytes và service-runtime distributions có giá trị để kiểm soát workload và tìm lệch tải. [Firestore network bandwidth pricing](https://firebase.google.com/docs/firestore/pricing#network_bandwidth)

## Pilot resource envelope đề xuất

Mỗi hàng là cap độc lập của kênh. Cleanup có dự phòng riêng. Phần đọc, ghi, xóa lấy theo tổng các cap, nên dư địa cần chứng minh được tính trên cap đầy đủ của cả hai lượt.

| Kênh | Logical requests hoặc trần transport ghi rõ | Read units dự phòng | Writes gửi đi | Deletes gửi đi | Response-body cap vận hành |
| --- | ---: | ---: | ---: | ---: | ---: |
| REST smoke | 90 | 900 | 28 | 0 | 4 MiB |
| Flutter smoke | 220 HTTP và ledger logical song song | 1.800 | 100 | 0 | 12 MiB |
| Operator | 70 | 850 | 52 | 8 | 4 MiB |
| Cleanup riêng | 32 | 700 | 4 | 148 | 4 MiB |
| **Tổng cap dự phòng** | | **4.250** | **184** | **156** | **24 MiB body** |

Dự phòng **4 MiB storage** và đề xuất **32 MiB billed outbound** cho một lượt hai pha. Trần outbound này cần bằng chứng trước khi dùng. D09 giữ **5.000 reads/ngày, 2.000 writes/ngày, 1.000 deletes/ngày, 100 MiB storage, 1 GiB outbound/tháng**. Với envelope đề xuất, mức sử dụng đã có phải được chặn trên tương ứng ở 750 reads, 1.816 writes, 844 deletes, 96 MiB storage và 992 MiB outbound kỳ tương ứng. Chỉ dừng giờ hoạt động sau khi dành riêng thời gian và tài nguyên cho cleanup.

## Hợp đồng khi thiếu lịch sử

Guard hiện chỉ nhận `verified-d09-headroom/v1`. Hồ sơ phải gắn đúng target, kỳ Pacific từng ngày và kỳ tháng xác nhận cho outbound, cutoff gần nhất, nguồn đầy đủ, đơn vị và upper bound cho từng metric. Guard đối chiếu tổng upper bound và cap với D09, kiểm tra hash hồ sơ và window kiểm soát đến hết cleanup. Hai cờ chứng minh kiểm soát đầu-cuối và billed outbound cần evidence riêng do người rà soát đối chiếu. Receipt Monitoring, số 0 suy từ thiếu mẫu, body bytes và kết quả Emulator đều không đủ để đạt hợp đồng.

Nếu provider tiếp tục thiếu lịch sử, có thể chuẩn bị ledger kiểm soát độc quyền từ đầu kỳ mới. Đóng mọi nguồn thao tác Firestore ngoài operator đã ghi danh trong kỳ quan sát, đưa cả các probes vào ledger và chứng minh giới hạn transport. Kỳ tháng cũ cần được phân loại riêng nếu có khoảng chưa đo. Phương án này không cần Owner truy tìm các biểu đồ Console thiếu mẫu.

Nếu vẫn không chứng minh được, đề xuất chính sách riêng **`bounded-pilot-exception/proposed`**, hiện chưa có hiệu lực. Owner sẽ phải xác nhận rõ chấp nhận rủi ro rằng usage toàn kỳ có thể vượt D09 dù mức tăng do pilot được giới hạn. Hồ sơ cần target, hashes, một lần chạy, một operator, hai pha và cap ở trên, số liệu chưa biết, tín hiệu dừng, thời gian và thẩm quyền cleanup riêng, Spark billing-disabled, điều kiện mất kết nối và tiêu chí soát lại. Cần quyết định có văn bản và một thay đổi guard riêng trước khi chính sách này có thể áp dụng. Ngưỡng D09 và trạng thái measurement vẫn giữ nguyên.
