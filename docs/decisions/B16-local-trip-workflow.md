# B16 · Luồng lập chuyến trên thiết bị

Baseline `aa1b070b439af7eff7c7c83f4702dd25df97128f`. Các quyết định B11, B13G, B14 và B15 cùng P1-02 v0.2, P1-03 §§5–8, 10, 13 và P1-05 §§1–2, 5–6 là căn cứ đối chiếu. Đặc tả B16 và handoff là đề xuất triển khai. Ảnh tham chiếu định hướng bố cục TripMate.

## W0 · Khả năng tại B15

| Phạm vi | HTTPS LAN B15 | Emulator | Firebase B13G |
| --- | --- | --- | --- |
| Explore, Saved và bản sao | Explore chặn, địa chỉ demo đọc được từ Today | B04/B05/B11 có catalog, bookmark theo loại, exact-version copy | Pilot giới hạn dữ liệu synthetic đã dọn, admission đóng |
| Trip và Today | Một chuyến mẫu, sửa tên, revision và receipt IndexedDB, Today dùng B07 | B05/B06/B07 có create/copy, editor, Today, đóng và yêu cầu xóa | Đã kiểm tra rename/revision/replay, VIEW/revoke trong phạm vi pilot |
| Identity, Community và offline | Một không gian theo origin, app shell có cache, Community unavailable | B08 prepared owner, B09 synthetic, B10 VIEW, B12 recovery | Chưa có enrollment, catalog thật, publish hoặc quyền ghi mới |

## W1 · Traceability

| UC | Source B15 và contract | Việc B16 và bằng chứng cần có |
| --- | --- | --- |
| 01 | `discovery/explore.dart`, DC-01/20, AS-01 | Mở Explore LAN bằng catalog B11. Search/filter/no match chỉ đọc, AT-01/14 |
| 02 | `discovery/details.dart`, AS-02, UAT-01 | Dùng lại detail, trạng thái phiên bản và nguồn, AT-01/14 |
| 03 | `ContentRef.bookmarkFields`, SUAT-02 | Thêm bookmark typed riêng trong IndexedDB, AT-02 |
| 04 | `_SavedScreen` và `TargetResult` | Mở từ shell và Explore, bỏ bookmark cũ kể cả khi nguồn mất, AT-02 |
| 05 | `TripDraft`, `creation.dart`, DC-02/18, AS-03 | Tạo Trip riêng với ngày tùy chọn và receipt, AT-06 |
| 06 | `TripSource`, `project-b05.mjs`, DC-04/05, AS-03–06, UAT-02/03, SUAT-04 | Chiếu exact guide theo B05, xác minh release/digest và giữ bản sao độc lập, AT-03/04 |
| 07 | `AddPlaceToTrip`, `ItemEditor`, DC-03, SUAT-03 | Chọn Trip, ngày hoặc unscheduled, xác nhận lặp, AT-05 |
| 08 | `EditDraft`, `plan-b06.mjs`, DC-06/07, AS-08, UAT-04 | Dùng quyết định keep/clear/reject của B06, AT-07 |
| 09 | `workspace_editor.dart`, `plan-b06.mjs`, AS-08/16, UAT-04/05 | Dùng cùng bộ áp lệnh, kiểm tra ID, bucket, timing và giới hạn, AT-05/07 |
| 10 | `EditSubmission`, `workspace_editor.dart`, DC-08/18, AS-16–18 | Ghi plan và receipt một transaction, giữ draft khi conflict/unknown, AT-07–09 |
| 11 | `travel_day.dart`, `today/screen.dart`, DC-06/17 | Giữ Today theo timezone và Next toàn chuyến, AT-10/11 |
| 12 | `TodaySession`, B14 `device.js` | Giữ context trong phiên và confirmed plan khi mở lại, AT-11/12 |
| 13 | `app/session.dart`, P1-03 §7.4 | B17. Preview giữ namespace theo origin |
| 14 | `offline/service.dart`, P1-03 §8 | B18. B11 vẫn cấm prepared snapshot cho dữ liệu thật |
| 15 | `offline/store.dart`, `offline/authority.dart`, P1-03 §8 | B18. Pilot cache shell và workspace local theo B14 |
| 16 | `sharing/repository.dart`, `share-b10.mjs`, §7.4 | B19. Không thay VIEW/grant |
| 17 | `discovery/community.dart`, B09 | B19. LAN dẫn tới trạng thái unavailable |
| 18 | `social/composer.dart`, `publish-b09.mjs`, §5.5 | B19. Dùng projection đã lọc khi triển khai |
| 19 | `publish-b09.mjs`, B12 suppression | B19. Review version và target cũ trong Saved |
| 20 | `FirestoreTrips.changeLifecycle`, `privacy-b12.mjs`, §7.5 | Có thể đóng Trip local theo revision. Delete cần retention/suppression và kiểm chứng riêng |
| 21 | `acquire_b11.py`, `publish_b11.py`, DC-20/21 | Reuse provenance, immutable release, báo cáo từ chối và kiểm tra quyền trước khi ghi, AT-13 |
| 22 | `privacy/recovery.dart`, `recovery-b12.mjs`, §12.2 | B16 đối soát operation local. Backup/restore ngoài lát cắt |

| BR | Đối chiếu và quyết định |
| --- | --- |
| 01 | Bookmark map riêng với plan, so sánh plan trước/sau Save và Unsave, AT-02 |
| 02 | B06 add nhận bucket ID; picker chọn đúng Trip và bucket, cancel chỉ bỏ input, AT-05 |
| 03 | B05 copy qua `projectTripSources`, ghi ID và plan riêng với lineage, AT-03 |
| 04 | Recheck exact release/version/digest hoặc Place hiện có khi commit intent mới, AT-04/13 |
| 05 | P1-03 §7.5, receipt ràng buộc operation ID, target, payload, revision và thời điểm, AT-05/06/09 |
| 06 | B06 `EditDraft` tách khỏi confirmed, Apply sửa draft và Success theo transaction, AT-07/11 |
| 07 | Nếu base cũ, B06 giữ draft và đọc lại trước khi chọn reapply/discard, AT-08 |
| 08 | B06 giữ giờ/duration trống, B11 chỉ công bố address lịch sử được duyệt, AT-10/14 |
| 09 | B07 tính travel phase theo timezone và Next trên toàn Trip theo giờ đã xếp, AT-10 |
| 10 | B06 quyết định giữ vào unscheduled, xóa giờ hoặc từ chối theo anchor. Xóa nội dung ngày cần lựa chọn, AT-07 |
| 11 | Local theo origin, Firestore VIEW và publish vẫn theo B09/B10, P1-03 §7.4 |
| 12 | Cache shell B14, prepared authority B08 và cloud B13G giữ ranh giới độc lập |
| 13 | Catalog release chỉ đọc, ghi workspace vào IndexedDB, không dùng social/grant projection ở LAN |
| 14 | B11 kiểm tra row, source, field, licence, quyền copy và withdrawal. AT-13 giữ provenance |
| 15 | Giữ origin/CA, database & key cũ. Mở schema 1, chuyển khi ghi thành công, AT-12 |
| 16 | Đợi transaction hoàn tất, lỗi lưu trả unknown và dùng lại intent, AT-09 |
| 17 | Close theo revision. Deletion, suppression, restore tiếp tục thuộc B12/đợt sau |
| 18 | Không tạo Trip khi search/filter/preview, AT-01 |

| Workflow | Nhánh quyết định tại B16 |
| --- | --- |
| WF-01 | Search/preview chỉ đọc. Save cập nhật đúng typed key. Add với Trip mở và bucket hợp lệ đi vào draft; duplicate cần xác nhận. Không có Trip thì mở form tạo hoặc hủy. Copy xác minh lại nguồn đã preview khi ghi |
| WF-02 | Apply tạo draft, Cancel giữ confirmed. Save kiểm tra revision, command và nguồn trong transaction. Conflict giữ draft, unknown kiểm tra lại bằng cùng receipt |
| WF-03 | Today đọc confirmed. Phân biệt undated, upcoming, active, past, closed và ngày đang xem. Canh Next theo múi giờ Trip |
| WF-04 | B08 vẫn phục vụ prepared trên thiết bị hỗ trợ. B18 cần admission riêng cho prepared iPhone và dữ liệu thật |
| WF-05 | Grant/revoke B10 và publish B09 vẫn tách. Community LAN chờ identity/audience B19 |
| WF-06 | Tải và chiếu chỉ field B11 cho phép, tái chạy kiểm định, đóng gói release vào HTTPS LAN. Lượt tải toàn bộ được hash trong bộ nhớ, chỉ lưu projection đủ quyền. Catalog revision đi cùng phiên bản app shell |

### Các điểm contract cần giữ

- P1-03 §§5.2, 7.3 và B06 cho phép thay đổi ngày với quyết định rõ về hoạt động, giữ giới hạn hiện hành của bộ lệnh. B16 không tự phát sinh ngày hoặc thời lượng.
- P1-03 §§4, 7 và B11 cho phép giữ identity/name trong copy bền. Địa chỉ tiếp tục được tra từ catalog đủ điều kiện, không nằm trong bản sao Trip hoặc prepared snapshot. Các field media, hours, price không có quyền/độ mới tương ứng.
- `OwnerPrivateNote` được mô tả ở P1-03 §§4.1, 7.3. Sau B16, Web V1 bổ sung ghi chú riêng cho Trip và Activity qua revision B06. [Hợp đồng triển khai và bằng chứng Web V1](../design/WEB-TRIP-WORKSPACE.md#notes-và-vòng-đời-activity)
- P1-05 §2.1 và B12 ràng buộc xóa với suppression, grant và phục hồi. Áp dụng Close trong LAN, giữ Delete cho workflow đã có trong Emulator.
- Crosswalk AS-01/02 và UAT-01 theo browse/detail, AS-03–06 và UAT-02/03 theo copy, AS-08/16–18 và UAT-04/05 theo editor, SUAT-01–04 theo điều hướng/bookmark/add/copy. Đây là trace cho bằng chứng từng phần. Manifest 128 parent vẫn `NOT_RUN` và D09 `INCOMPLETE`.

## W2 · Catalog Singapore

Tái dùng `acquire_b11.py`, `publish_b11.py` và quyền `durable-v1` của B11. GeoJSON tải về có 143.746 byte, 109 feature, SHA-256 `b04c5820dcf03640e8a2e00399d4c247df58c0fded4a4f32869554af3e93537d`. Catalog `b11-3f1bbea1f7887eb9f4874bd0` có 26 địa điểm đã rà soát, một điểm đến và một guide biên soạn nội bộ. Có 81 feature ngoài phạm vi duyệt và hai alias bị loại. Hai lượt publish từ cùng projection cho file giống nhau và 7/7 kiểm thử pipeline đạt. [Dataset Tourist Attractions của STB](https://data.gov.sg/datasets/d_0f2f47515425404e6c9d2a040dd87354/view) · [Singapore Open Data Licence](https://data.gov.sg/open-data-licence)

Địa chỉ, dữ liệu quan sát và quyền trường theo release B11. UI gắn nhãn địa chỉ lịch sử. Giờ mở cửa, giá và ảnh liên kết của dataset nằm ngoài danh sách trường được dùng. Guide giữ ngày tương đối và các điểm đã đủ điều kiện. Catalog đóng gói có digest được kiểm tra khi build. Thu hồi nguồn áp dụng khi thiết bị kích hoạt bản app shell mới có release tương ứng. Thiết bị đang offline chỉ có bản đã nhận.

## W3–W4 · Runtime và thiết kế

- Giữ Flutter, Riverpod, go_router, detail và Saved panel B04, tạo chuyến B05, editor B06 và Today B07. `plan-edits.mjs` là cùng bộ áp lệnh cho preview và worker Emulator. Production authority và Firebase Rules không thay đổi.
- `LanWorkspace` lưu plan, bookmark và receipt trong transaction IndexedDB. Chuyển schema 1 sang 2 tại lần ghi thành công đầu tiên để lưu nhiều Trip. Giữ ID, lịch, tên đã sửa, revision và receipt B15. Binary B15 chỉ hiểu schema 1. Tham số ngữ cảnh Today lưu theo origin và được kiểm tra lại với plan đã lưu.
- Desktop có điều hướng ngang biểu tượng và nhãn ở sidebar, lối vào tìm kiếm Explore, bìa màu dự phòng, cột ngày, timeline, lịch và Saved Places. Ở màn nhỏ dùng day strip và bottom navigation. Panel dùng fade 180 ms và bỏ hiệu ứng khi người dùng bật reduced motion.
- Bìa Singapore dùng màu và typography sẵn có vì release chưa có ảnh đủ quyền. Community trong preview hiển thị trạng thái cần phiên thành viên. Fixture giữ hành trình social hiện có.
- Search local debounce 220 ms, render mỗi nhóm tối đa 20 kết quả trước hành động tải thêm. Server LAN dùng Brotli cho JavaScript và WASM lớn khi client hỗ trợ. Kích thước app shell là dung lượng giải nén, khác với tổng content body nén.

## Walkthrough trên iPhone

Để thử trên IP hiện tại, lấy IPv4 của Wi-Fi laptop bằng `Get-NetIPConfiguration`, rồi dùng `scripts/serve-b14.ps1 -Address <IPv4 Wi-Fi của laptop>`. Nếu Windows báo `Use an IPv4 assigned to this laptop`, bước chạy server đã dừng. Đọc địa chỉ tải chứng chỉ mới từ đầu ra của script khi server khởi động. Cổng `8742` chỉ tải chứng chỉ và cổng `8743` phục vụ ứng dụng HTTPS. [Runbook B14](B14-iphone-pwa-local.md)

Để đọc lại dữ liệu B15 đã lưu, mở **đúng Safari hoặc biểu tượng Home Screen** đã dùng với URL HTTPS cũ. Nếu app shell cũ còn được chuẩn bị offline, thử cold reopen URL cũ khi Wi-Fi và dữ liệu di động đều tắt. Để nhận bản build mới tại cùng origin, laptop phải phục vụ lại đúng IP cũ, cổng HTTPS cũ và chứng chỉ hợp lệ cho IP đó. Có thể đặt DHCP reservation trên mạng cũ nếu quản trị router và IP còn trống. Dữ liệu của URL cũ vẫn ở storage cũ khi laptop chuyển sang IP khác. Giữ biểu tượng Home Screen và website data cũ trong lúc kiểm tra.

1. Giữ cùng origin HTTPS của B15 để kiểm tra dữ liệu đã lưu. Mở Safari hoặc đúng biểu tượng Home Screen đã dùng trước đó. Nếu B15 còn mở, đóng các cửa sổ của origin đó rồi mở lại để service worker kích hoạt build mới.
2. Vào **Explore**, tìm **National Gallery Singapore**, mở chi tiết, kiểm tra nguồn và chọn **Save**. Vào **Saved**, mở lại địa điểm, chọn **Add to trip**. Tạo một Trip hoặc chọn Trip đang mở. Có thể để ngày trống và chọn `Asia/Singapore`.
3. Chọn ngày hoặc **Unscheduled**, bấm **Apply to draft**, rồi **Save changes**. Sửa tên hoặc giờ từ menu hoạt động. Đợi **Saved on this device** rồi mở **Today** và chọn đúng Trip.
4. Đóng app, tắt cả mạng và Wi-Fi, mở lại từ Home Screen. Kiểm tra hoạt động, ngày đã chọn và địa chỉ lịch sử. Với bài portable thật, tắt laptop trước khi mở lại. Ghi phiên bản iOS, Safari hay Home Screen, URL và từng bước thực tế.

Khi kiểm thử từng môi trường, ghi lại tên và revision để đối chiếu sau khi mở lại. Mở trình sửa hoạt động, nhập một tên tiếng Việt có dấu và cuộn đến nút **Apply to draft** khi bàn phím đang mở. Kiểm tra **Cancel** trong form, **Cancel draft** sau Apply, và **Save changes** sau Apply ở ba lần riêng. Sau khi lưu, mở lại offline và so tên, giờ và revision với lần lưu đã xác nhận.

Ngày 02/12/2026, Owner xác nhận trên chat rằng B16 trên iPhone đã ổn, duyệt B16 và yêu cầu triển khai bước kế tiếp. Đây là xác nhận của Owner. Chưa có log từng checkpoint cho Safari và Home Screen, phiên bản iOS hoặc bằng chứng nâng cấp ở origin B15 cũ trên iPhone. Nếu Wi-Fi đổi IP, origin cũ giữ vùng lưu trữ riêng. Dữ liệu không tự chuyển sang URL của IP mới.
