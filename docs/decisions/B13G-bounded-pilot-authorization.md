# B13G — Hợp đồng phê duyệt một pilot giới hạn

**Pilot B13G đã chốt, admission đóng, D09 measurement `INCOMPLETE`.** Hai receipt PASS từ REST A và Flutter độc lập đã được đối chiếu. [Hồ sơ chốt B13G](B13G-live-pilot-closeout.md)

Chính sách `bounded-pilot-exception/v1` mô tả một lần pilot gồm hai lượt tuần tự. Mỗi lượt mới vẫn cần approval riêng của Owner. Guard D09 tiêu chuẩn `verified-d09-headroom/v1` giữ nguyên.

## Phạm vi Owner xác nhận

| Mục | Điều kiện |
| --- | --- |
| Project và dữ liệu | Firebase `tripmate-518b6` (`250622662177`), mặc định `(default)` tại `nam5`, Web App `1:250622662177:web:2018aaed388e80f719f560`, Spark và `billingEnabled=false`. Chỉ một synthetic trip B13C, đúng ba UID Owner, Viewer, Outsider trong template. Chỉ Owner và Viewer có membership. Hết pilot, dữ liệu phải được đối soát và dọn. |
| Thẩm quyền | Một operator có hash principal trùng phiên Firebase CLI hiện tại và đúng IAM Owner đã xác minh. Template gắn `ownerReference`, `operatorReference`, `runId`, `approvedAtUtc`, `reviewedCommit`, Rules release, index IDs, và SHA-256 của B13C, fixture, Web options, toàn bộ build Flutter, transport controls, hồ sơ và ngân sách. Các giá trị mật khẩu và token chỉ ở bộ nhớ tiến trình. |
| Bằng chứng D09 | `INCOMPLETE`. Headroom lịch sử và billed outbound chưa xác minh. Writes và storage giữ `NO_SAMPLES` với giá trị `null`. `NO_SAMPLES` không được diễn giải thành zero. Body bytes qua gateway chỉ đo tại ranh giới gateway. |
| Rủi ro chấp nhận | Quota exhaustion có thể xảy ra dù pilot nằm trong cap tăng thêm, gây gián đoạn service và trì hoãn cleanup. Marker có expiry để giới hạn thời gian cấp quyền. Expiry không xác nhận dữ liệu đã được dọn. |
| Thời gian | Cửa sổ UTC mới tối đa 60 phút, trong một ngày UTC của fixture và một ngày quota Pacific. Approval được lập trước cửa sổ, tối đa 24 giờ trước `start`. `start < restExpiry < resetBy < flutterExpiry < cleanupBy`. Mỗi lượt chạy tối đa 15 phút. Dự phòng ít nhất 5 phút cho cleanup A và 10 phút cho cleanup cuối. |
| Kết thúc | Chỉ một lượt A rồi một lượt B. B yêu cầu A có kết quả hoàn chỉnh `PHASE_VERIFIED` và cleanup đã xác minh. Một lượt A từng thất bại hoặc cleanup từng bị đánh dấu dừng vẫn chặn B trong approval này, kể cả khi cleanup khôi phục sau đó. Điều khoản không mở rộng quyền production hoặc tái sử dụng cho lần chạy khác. |

## Ngân sách cộng dồn

| Kênh | Request cap | Read units dự trù | Writes gửi đi | Deletes gửi đi | Response-body cap |
| --- | ---: | ---: | ---: | ---: | ---: |
| REST A | 90 | 900 | 28 | 0 | 4 MiB |
| Flutter B, gồm client probes | 220 | 1.800 | 100 | 0 | 12 MiB |
| Operator, preflight và seed/checkpoints | 70 | 850 | 52 | 8 | 4 MiB |
| Cleanup dự phòng | 32 | 700 | 4 | 148 | 4 MiB |
| **Cộng dồn** | | **4.250** | **184** | **156** | **24 MiB** |

Operator có tối đa 250 request control-plane thuộc ngân sách trước và trong lượt chạy. Cleanup có 140 request control-plane dành riêng. Lượt kiểm tra có đọc tài liệu vẫn trừ read units, và response bytes vẫn dùng chung cap của kênh. Reservation được ghi trước request, gồm cả retry và các lượt có kết quả mơ hồ. B13G giữ 4 MiB dự phòng storage và mức đề xuất 32 MiB outbound cho đối chiếu D09. Mức 32 MiB chưa được chứng minh là giới hạn billed outbound. Trần D09 giữ ở 5.000 reads/ngày, 2.000 writes/ngày, 1.000 deletes/ngày, 100 MiB storage và 1 GiB outbound/tháng. [Chi tiết accounting B13E](B13E-d09-operational-accounting.md) · [Giới hạn transport B13F](B13F-d09-transport-controls.md)

## Chạy theo đúng thứ tự đã duyệt

1. Lượt A dùng tài khoản synthetic thật để chạy REST R1–R5 sau seed manifest. Kiểm tra Outsider, replay cùng receipt, marker đóng và denial với phiên còn hiệu lực. Cleanup phải xác minh toàn bộ descendants rỗng và marker vắng.
2. Lượt B dùng cùng manifest từ revision 1 và operation IDs mới. Compile sẵn `ReviewedSandbox`, giữ source mặc định `_admittedSandbox = null`, serve từ `127.0.0.1`. Hai Chrome context riêng cho Owner và Viewer, context khác cho draft cũ, trial restart và Outsider. R1–R5 kiểm tra mất phản hồi, retry, conflict/reapply, restart, receipt, sai tài khoản và admission closure. Cleanup lại xác minh toàn bộ descendants rỗng và marker vắng.
3. Guard dùng lease và journal `.local/b13g-runs/<runId>/`. Một launcher cho mỗi lượt. Operator chỉ gửi đúng các mutation manifest, với `exists:false` cho create, `updateTime` cho patch/delete và đọc lại kết quả. Checkpoint có phản hồi bị mất có thể được xác minh bằng read-back, trong khi reservation mơ hồ vẫn giữ nguyên. Adapter inspect chỉ đọc tiếp tục từ chối commit. Firestore IAM OAuth từ Firebase CLI dùng cho operator. Auth Firebase ID tokens dùng cho client. [Firestore REST authentication](https://firebase.google.com/docs/firestore/use-rest-api)

## Điều kiện dừng và rollback

Dừng ngay khi project, App, hashes, IAM, UID, Rules, indexes, billing, dữ liệu hoặc deadline lệch, request/phản hồi không thuộc giao thức đã duyệt, chạm cap, quota 429, lỗi dịch vụ, hoặc trạng thái mutation không đối soát được. Không đẩy Flutter B tiếp sau A thất bại. Dừng browser trước cleanup, đóng marker có precondition rồi đọc lại. Cleanup thuộc hành động đã được duyệt trong cửa sổ riêng. Nếu bị gián đoạn, dùng cùng run ID và journal, đọc lại trước lần gửi cleanup tiếp theo. Nếu quá `cleanupBy`, Owner phê duyệt một đợt phục hồi riêng. Rollback Rules deny-all chỉ dùng khi có phê duyệt riêng cho release và thời gian, theo quy trình B13D. Rules/indexes đang triển khai được giữ nguyên trong hợp đồng này.

## Những việc Owner còn làm

1. Chọn ngày và cửa sổ UTC mới. Dùng packet phát hành sau kiểm chứng để xác nhận cả hai lượt bằng một file approval. Ghi `decision: OWNER_APPROVED_ONE_PILOT`, `approvedAtUtc`, `ownerReference`, `operatorReference`, run ID duy nhất, và xác nhận nguyên vẹn các điều khoản đã điền trong `acceptedException`. Bật scope trong template sau khi đối chiếu hashes, UID, ngân sách và thời gian. Packet mặc định để quyết định pending và scopes tắt.
2. Dùng đúng phiên Firebase CLI Owner đã gắn hash. Chỉ cấp ba mật khẩu synthetic trong biến môi trường tiến trình lúc bắt đầu lượt tương ứng. Dùng cùng approval và journal cho A/B. Giữ thời gian cleanup và thẩm quyền ứng cứu riêng nếu đã hết cửa sổ. Owner không cần tìm lại telemetry thiếu mẫu.

### Lệnh vận hành

Chuẩn bị packet ở repo sạch và đã build ReviewedSandbox đúng Web options. Lệnh này chỉ đọc cloud.

```powershell
. .\.local\activate.ps1
. .\scripts\common.ps1
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
node firebase/b13g/pilot.mjs --prepare --day YYYY-MM-DD `
  --web-options .local/pilot-web-options.json --output .local/b13g-packet-YYYYMMDD
```

Sau phê duyệt mới, dùng lệnh dưới ở TTY với `--phase rest`. Dùng `--phase flutter` sau mốc `resetBy` và receipt A xác nhận hoàn chỉnh. Phục hồi dùng `cleanup-rest` hoặc `cleanup-flutter` khi còn trong cửa sổ tương ứng. `--confirm-run` cần đúng run ID đã duyệt.

```powershell
node firebase/b13g/pilot.mjs --execute --phase rest --confirm-run APPROVED_RUN_ID `
  --approval .local/b13g-owner-approved.json --web-options .local/pilot-web-options.json
```

## Checklist live có phạm vi chặt

- Trước lượt A, fresh preflight cần đúng Web options, IAM Owner, Rules/hash, hai index, Spark, marker vắng và inventory rỗng. 403 ngoài dự kiến, 429, HTTP/TLS timeout hoặc dị biệt API thì dừng trước mutation kế tiếp.
- Trong B, xác nhận ngay lượt sign-in đầu, Listen handshake, refresh/reconnect, Query và Commit/Verify theo giải mã đã kiểm thử. Kiểm tra quyền của ba UID và Auth endpoint/key restrictions. Giữ TLS verification, endpoint allowlist và body cap với streaming, retry và reconnect. Gateway giữ response streaming và gửi request hữu hạn qua HTTP/1.1 loopback. Chỉ chấp nhận denied responses dự kiến ở các checkpoint. Đóng marker và cleanup nếu giao thức Firebase live thêm biến thể chưa kiểm chứng. [Chrome streaming request restrictions](https://developer.chrome.com/docs/capabilities/web-apis/fetch-streaming-requests)
- So sánh receipt A/B với read-back cuối. Dừng sau cleanup; 128 acceptance scenarios giữ `NOT_RUN`.
