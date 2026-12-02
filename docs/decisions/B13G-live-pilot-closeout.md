# B13G · Chốt pilot Firebase ngày 02/12/2026

**B13G đã chốt. REST A và Flutter R2–R5 đạt trên Firebase thật. Admission đóng. D09 `INCOMPLETE`. 128 acceptance scenarios `NOT_RUN`.**

Pilot dùng một trip synthetic trên `tripmate-518b6`, database `(default)` vùng `nam5`, Rules B13C và hai composite indexes `READY`. Các lượt PASS có receipt và commit riêng.

| Lượt | Run và commit đã chạy | Kết quả |
| --- | --- | --- |
| REST A | `b13g-r1-20261202T044242Z-2dae64` · `19d1ba05a52000ac49fb9ce41ce6d2d59af49558` | REST R1–R5 PASS ở revision 1–5, `PHASE_VERIFIED`, cleanup đã xác minh. |
| Flutter độc lập | `b13g-solo-r2-r5-20261202T0742Z-0d02cd` · `b0f05a7e97f4cb6c99d688bf281678c768a4bc6b` | R1.01–R1.12 PASS trước lượt sửa đầu tiên. R2–R5 PASS ở revision 2–5, `PHASE_VERIFIED`, cleanup đã xác minh. |

Flutter dùng approval `bounded-flutter-r2-r5-rest-evidence/v2`, gắn chứng cứ REST A và lượt Flutter R1 riêng `b13g-solo-r1-20261202T0633Z-ee9964`. Journal của `0d02cd` giữ pha REST rỗng. Cửa sổ phê duyệt từ `07:42Z` đến `07:49Z` cho Flutter và đến `07:59Z` cho cleanup, tương ứng 14:42, 14:49 và 14:59 giờ Việt Nam. SHA-256 của build Flutter đã chạy là `00b365becf5d1d10379e33f61cdea0bed7a7f7eae77ee1e1936b5f212b051202`.

Flutter xác nhận replay giữ nguyên receipt và revision, draft xung đột còn để reapply, và trạng thái được đối soát sau restart. Viewer bị thu hồi ở R3, projection vắng ở R4 và projection cũ bị từ chối ở R5. Tài khoản ngoài phạm vi và các phiên sau khi đóng admission bị từ chối.

## Bốn checkpoint R3 trên Firebase thật

| Checkpoint | Kết quả | Quan sát trong receipt | Thời gian (ms) |
| --- | --- | --- | ---: |
| R3.01 | PASS | Owner thấy `Changes saved.` rồi `Synced · Confirmed revision 3` ở itinerary. | 10034 |
| R3.02 | PASS | Lượt đọc server riêng bằng danh tính Owner trả metadata revision `3`. | 1825 |
| R3.03 | PASS | Viewer kiểm tra trên itinerary đang mở, thấy `Shared access unavailable`. SDK ghi `permission-denied` cho projection và lượt đọc server riêng cũng bị từ chối. | 1676 |
| R3.04 | PASS | Viewer rời trang và mở lại đúng link cũ. SDK ghi lượt `permission-denied` mới và giao diện hiện `Shared access unavailable`. | 1246 |

## Cleanup và giới hạn kết luận

- REST A ghi `EMPTY_AND_MARKER_ABSENT_VERIFIED` ở receipt của pha REST. Postflight của run cũ lúc `04:54:00.804Z` xác nhận Firestore rỗng và admission đóng sau khi pha Flutter chẩn đoán của run đó dừng. Kết quả PASS của REST lấy từ receipt riêng của REST A.
- Flutter `0d02cd` ghi `EMPTY_AND_MARKER_ABSENT_VERIFIED`. Postflight độc lập ở `07:45:29.171Z` (14:45:29 giờ Việt Nam) kiểm tra toàn bộ descendants và xác nhận Firestore rỗng, admission marker trả `404`, đọc ẩn danh trả `403`. Ledger operator và cleanup đều có `unsettled=0`.
- Spark, billing tắt và không liên kết trước và sau các lượt ghi nhận. Chi phí phát sinh ghi nhận `0 VND`. Gateway Flutter ghi 183 request, 1426 đơn vị đọc theo mô hình, 24 lượt ghi gửi đi, 0 lượt xóa từ client và 166076 byte response body qua gateway. D09 vẫn `INCOMPLETE`. Headroom lịch sử và billed outbound vẫn chưa xác minh. Writes và storage giữ `NO_SAMPLES`.
- Cả 128 mục acceptance giữ nguyên `NOT_RUN`. Hồ sơ này ghi nhận kết quả của pilot giới hạn đã được Owner duyệt. Chạy lại cần approval riêng. [Manifest acceptance](../acceptance-parent-manifest.json)

## Nguồn bằng chứng lưu tại máy chạy

Receipt gốc nằm dưới `.local/b13g-runs/<runId>/`. Bảng dùng đường dẫn tương đối từ thư mục của từng run ở trên và SHA-256 của file gốc.

| Lượt | File | SHA-256 |
| --- | --- | --- |
| REST A | `rest/rest-smoke.json` | `9fe0e23758930208055d6e88eab278c506f317b6e3a77fdfe3b8471f32ac75da` |
| REST A | `rest/phase-receipt.json` | `8b3e2b774009aa41c02da8b60aac96a2433dd8db7a4d45cb71fbda8095055734` |
| REST A | `postflight.json` | `abc6ff049cd61c970a439d3cfb1bbb7ce6bff03c33b865ee2850dea12be6d8c2` |
| Flutter `0d02cd` | `flutter/receipt.json` | `46efb4678ce453b97fd4282308f13773becd4d437c40cd86d3bdc3334e4fe6cd` |
| Flutter `0d02cd` | `flutter/phase-receipt.json` | `28cd92387c78e5baeebbb789f508ec53a8b566263518e2d44a2913b28bfe59f1` |
| Flutter `0d02cd` | `postflight.json` | `d881c9a027d83f5806d652a180084925b51b3e8fd75de8314d7f169d7f3a4cc9` |

Đối soát ngày 02/12/2026 dùng receipt đã lưu, hash bằng chứng trong approval và manifest acceptance local.
