# Web V1 · Traceability và kế hoạch kiểm thử

133 use case và 32 kịch bản browser từ master prompt. PASS ở bảng Use case ghi nhận assertion trong đúng phạm vi được mô tả. Kịch bản browser vẫn cần bằng chứng ở bảng riêng. NOT_RUN nghĩa là chưa xác minh đầy đủ trên ứng viên. BLOCKED dùng cho dependency đã xác định. NOT_APPLICABLE chỉ áp dụng biến thể có điều kiện.

## Lệnh và mức kiểm thử

| Mức | Lệnh hoặc phương pháp | Phạm vi |
| --- | --- | --- |
| 1 · Static | `scripts/verify.ps1 -WithEmulator`, `node --check`, `git diff --check` | Dart analyze, khóa dependencies, JavaScript cú pháp, build release trong verifier browser |
| 2 · Unit | `flutter test --no-pub`, unit xử lý command và pipeline | State, timestamp, revision, duplicate, rules về dữ liệu nguồn |
| 3 · Integration | `scripts/verify.ps1 -WithEmulator` | Auth/Firestore loopback, projection, quyền, revision và vòng đời |
| 4 · Widget | `flutter test --no-pub` | Điều hướng, Today, editor, quyền, kích thước editor, lỗi lưu |
| 5 · Browser | `scripts/verify-b17.ps1 -WebV1 -Singapore`, thêm `-Visual` để chạy ma trận responsive. `scripts/verify-b14.ps1 -BaselineBuild <B15 build>` kiểm tra HTTPS | Chromium tài khoản, guide và quyền. Chromium HTTPS cho offline và dữ liệu B15 |

## Use case

### Application Shell

Mã nguồn/contract chính: `app/lib/main.dart`, `app/lib/app/shell.dart`, `app/lib/app/session.dart`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-APP-01 | Khởi động ứng dụng. | PASS | Chromium Singapore · từ khởi động đến sign-in, sau đó mở shell. |
| UC-APP-02 | Start planning. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-APP-03 | Điều hướng giữa các module. | PASS | Chromium Sandbox và HTTPS · chuyển Today, Explore, Trips và Community trong hai hành trình. |
| UC-APP-04 | Khôi phục trạng thái phiên. | NOT_RUN | Web khôi phục URL sau đăng nhập lại và dùng scope tài khoản mới. Fixture vẫn yêu cầu xác thực sau reload. |
| UC-APP-05 | Hiển thị trạng thái kết nối. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-APP-06 | Xử lý route không hợp lệ. | PASS | Chromium Sandbox · URL nội bộ không tồn tại có Page unavailable và Back to Today. Fragment trỏ ngoài site mở Today cùng origin. [Receipt](../evidence/web-v1-navigation-20261203T050633051Z/receipt.json) |
| UC-APP-07 | Khôi phục sau lỗi tải dữ liệu. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

### Authentication & Account

Mã nguồn/contract chính: `app/session.dart, app/account.dart`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-AUTH-01 | Bắt đầu local session. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-AUTH-02 | Đăng nhập fixture account. | PASS | B17 Browser · đăng nhập owner/member |
| UC-AUTH-03 | Đăng xuất. | PASS | B17 Browser · xác nhận đăng xuất |
| UC-AUTH-04 | Chuyển đổi tài khoản. | PASS | B17 Browser · đổi owner sang member và quay lại |
| UC-AUTH-05 | Khôi phục phiên hợp lệ. | NOT_RUN | Fixture yêu cầu đăng nhập lại sau reload. |
| UC-AUTH-06 | Từ chối tài khoản ngoài sandbox. | PASS | B17 Browser · outsider bị chặn |
| UC-AUTH-07 | Xử lý phiên hết hạn hoặc không hợp lệ. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-AUTH-08 | Xem và cập nhật hồ sơ. | PASS | Chromium · sửa hồ sơ của chính mình, Cancel, lỗi tên trống, Community readback và đăng nhập lại. Emulator · từ chối sửa hồ sơ người khác, khóa khi membership vô hiệu và giữ hồ sơ sau reseed. [Chromium](../evidence/web-v1-profile-browser-20261203T045712109Z/receipt.json) · [Emulator](../evidence/web-v1-profile-rules-20261203T045255418Z/emulator.log) |
| UC-AUTH-09 | Quản lý dữ liệu tài khoản. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

### Explore

Mã nguồn/contract chính: `features/discovery/explore.dart, B11`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-EXP-01 | Xem danh sách địa điểm. | PASS | Chromium HTTPS và B11-W01 · danh sách Singapore. |
| UC-EXP-02 | Tìm kiếm theo từ khóa. | PASS | Chromium Sandbox và HTTPS · tìm National Gallery Singapore. |
| UC-EXP-03 | Tìm kiếm theo tên, địa chỉ hoặc alias. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-EXP-04 | Lọc theo danh mục. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-EXP-05 | Lọc theo quốc gia/thành phố trong phạm vi dataset. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-EXP-06 | Xem chi tiết địa điểm. | PASS | Chromium Sandbox và HTTPS · detail National Gallery có provenance và địa chỉ lịch sử. |
| UC-EXP-07 | Lưu địa điểm. | PASS | B16 Flutter · typed bookmark |
| UC-EXP-08 | Bỏ lưu địa điểm. | PASS | B16 Flutter · typed bookmark |
| UC-EXP-09 | Thêm địa điểm vào chuyến đi. | PASS | Chromium HTTPS · place từ Saved vào Trip rồi commit. |
| UC-EXP-10 | Khám phá các địa điểm liên quan nếu có cơ sở dữ liệu phù hợp. | NOT_RUN | Cần tiêu chí liên quan dựa trên dữ liệu đủ chất lượng. |
| UC-EXP-11 | Xử lý tìm kiếm không có kết quả. | PASS | Chromium HTTPS · search không khớp có empty state và không tạo Trip. |

### Saved

Mã nguồn/contract chính: `features/discovery/details.dart`, `features/discovery/repository.dart`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-SAV-01 | Xem danh sách địa điểm đã lưu. | PASS | B17 Browser · Saved riêng theo UID |
| UC-SAV-02 | Lưu địa điểm từ Explore. | PASS | B17 Browser · Save từ Place detail |
| UC-SAV-03 | Bỏ lưu. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-SAV-04 | Tìm kiếm/lọc trong Saved. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-SAV-05 | Xem lại place detail. | PASS | Chromium HTTPS · mở detail từ Saved. |
| UC-SAV-06 | Thêm địa điểm đã lưu vào chuyến đi. | PASS | Chromium HTTPS · thêm place từ Saved và xác minh place ID ở plan. |
| UC-SAV-07 | Khôi phục Saved sau reload. | PASS | B17 Browser · bookmark còn khi đăng nhập lại |
| UC-SAV-08 | Cách ly Saved giữa các account. | PASS | B17 Browser · member không thấy bookmark owner |

### Living Guide

Mã nguồn/contract chính: `features/social/living_guide.dart, firebase/publish-b09.mjs`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-GDE-01 | Xem danh sách guide. | PASS | Chromium · Living Guides hiển thị guide v1 của tài khoản khác |
| UC-GDE-02 | Tìm kiếm guide. | PASS | Chromium · tìm theo tiêu đề trong danh sách đã tải |
| UC-GDE-03 | Xem chi tiết guide. | PASS | Chromium · mở detail và xác minh template v1 |
| UC-GDE-04 | Tạo guide cá nhân. | PASS | Chromium · tạo guide, thêm venue, lưu riêng, mở lại và công bố |
| UC-GDE-05 | Chỉnh sửa guide. | PASS | WEB-GDE-01 · công bố v2 từ v1 và giữ snapshot của Trip đã copy. Cần browser cho editor sửa guide |
| UC-GDE-06 | Thêm địa điểm vào guide. | PASS | WEB-GDE-01 · duyệt danh sách stop và copy |
| UC-GDE-07 | Tổ chức địa điểm theo ngày hoặc section. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-GDE-08 | Sắp xếp thứ tự. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-GDE-09 | Lưu guide draft. | PASS | WEB-GDE-01/02 · draft riêng, giữ revision và discard |
| UC-GDE-10 | Publish guide trong phạm vi sandbox. | PASS | WEB-GDE-01 · publish exact snapshot |
| UC-GDE-11 | Unpublish/archive guide. | NOT_RUN | Có unpublish, chưa có archive riêng cho guide. |
| UC-GDE-12 | Tạo trip từ guide. | PASS | WEB-GDE-01 · copy độc lập |
| UC-GDE-13 | Chia sẻ guide theo visibility policy. | NOT_RUN | Có audience thành viên sandbox, chưa có grant theo người cho guide. |
| UC-GDE-14 | Kiểm tra quyền chỉnh sửa và truy cập. | PASS | WEB-GDE-01 · quyền draft, revision và read |

### Trips

Mã nguồn/contract chính: `features/trips/workspace.dart, firebase/project-b05.mjs`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-TRP-01 | Tạo chuyến đi trống. | PASS | B17 Browser · tạo chuyến riêng |
| UC-TRP-02 | Tạo chuyến đi từ guide. | PASS | WEB-GDE-01 · copy guide đã publish |
| UC-TRP-03 | Xem danh sách chuyến. | PASS | Chromium Sandbox · mở danh sách Trips, phân biệt Trip của owner và member. |
| UC-TRP-04 | Xem chi tiết chuyến. | PASS | B17 Browser · mở Trip của owner |
| UC-TRP-05 | Chỉnh sửa thông tin chuyến. | PASS | Owner sửa tên và mô tả, hủy nháp, rồi lưu cùng thay đổi Activity. Có kiểm tra tên trống, tiếng Việt, revision cũ và đọc lại. [Chromium](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/receipt.json) · [Emulator](../evidence/web-v1-trip-metadata-rules-20261203T054344239Z/emulator.log) |
| UC-TRP-06 | Chỉnh sửa ngày bắt đầu/kết thúc. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-TRP-07 | Thêm ngày vào lịch trình. | PASS | Chromium HTTPS · thêm Day 2 và xác minh trong plan đã lưu. |
| UC-TRP-08 | Thêm activity. | PASS | Chromium HTTPS · tạo activity thủ công và từ catalog. |
| UC-TRP-09 | Chỉnh sửa activity. | PASS | Chromium HTTPS · đổi tiêu đề và flexible time. |
| UC-TRP-10 | Di chuyển activity sang ngày khác. | PASS | Chromium HTTPS · move sang Day 2 giữ ID. |
| UC-TRP-11 | Sắp xếp activity. | PASS | Chromium HTTPS · đổi thứ tự hai hoạt động đã lưu. |
| UC-TRP-12 | Xóa activity. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-TRP-13 | Duplicate trip nếu phù hợp domain model. | PASS | Trip đang mở sao chép thành Trip riêng với ID mới, lịch và mô tả đã lưu. Có kiểm tra tiến độ mới, ghi chú riêng, quyền truy cập, xung đột, nguồn bị thu hồi và retry offline. [Chromium Sandbox](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/receipt.json) · [HTTPS](../evidence/web-v1-trip-metadata-https-20261203T054053091Z/browser-receipt.json) |
| UC-TRP-14 | Archive trip. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-TRP-15 | Delete trip với confirmation. | PASS | Chromium Sandbox · Cancel giữ Trip. Confirm xóa Trip thử nghiệm, ẩn khỏi danh sách/URL và hiển thị trạng thái cleanup trong Privacy & Data. [Ảnh](../evidence/web-v1-profile-browser-20261203T045845250Z/privacy-cleanup-390.png) |
| UC-TRP-16 | Khôi phục dữ liệu đã lưu sau reload. | PASS | B17 Browser · đăng nhập lại và mở Trip |
| UC-TRP-17 | Xử lý link trip private/public/shared. | NOT_RUN | Đã kiểm tra link Trip private và VIEW qua đăng nhập, refresh và thu hồi quyền. Trip public chưa có trong hợp đồng quyền hiện hành. [Receipt](../evidence/web-v1-navigation-20261203T050633051Z/receipt.json) |
| UC-TRP-18 | Xử lý thay đổi dữ liệu cạnh tranh. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

### Planner

Mã nguồn/contract chính: `features/trips/workspace_editor.dart, firebase/plan-edits.mjs`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-ITN-01 | Xem itinerary theo ngày. | PASS | Chromium HTTPS · xem kế hoạch và các ngày, kể cả sau khi tắt server. |
| UC-ITN-02 | Tạo activity thủ công. | PASS | Chromium HTTPS · thêm Lunch break bằng editor. |
| UC-ITN-03 | Tạo activity từ place. | PASS | Chromium HTTPS · tạo activity tham chiếu stb-1001. |
| UC-ITN-04 | Chỉnh sửa activity. | PASS | Chromium HTTPS · đổi tiêu đề và flexible time. |
| UC-ITN-05 | Chọn ngày. | PASS | Chromium HTTPS · chọn Day 1/2 và chuyển bucket. |
| UC-ITN-06 | Chọn giờ hoặc flexible time. | PASS | Chromium HTTPS · flexible local 09:30 được lưu và hiện trong Today. |
| UC-ITN-07 | Thay đổi thứ tự. | PASS | Chromium HTTPS · Move up đổi thứ tự trong plan. |
| UC-ITN-08 | Move activity. | PASS | Chromium HTTPS · chuyển Day 1 sang Day 2, giữ ID và flexible time. |
| UC-ITN-09 | Delete activity. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-ITN-10 | Apply to draft. | PASS | B17 Browser · Apply thay đổi draft |
| UC-ITN-11 | Save changes. | PASS | Chromium HTTPS · Save changes cập nhật revision đã xác nhận. |
| UC-ITN-12 | Cancel draft. | PASS | B06 Flutter · Cancel bỏ draft |
| UC-ITN-13 | Xử lý unsaved changes. | PASS | Chromium Sandbox · All trips yêu cầu xác nhận khi có nháp. Keep editing, đổi tab, Back và Forward giữ nháp trong phiên. Reload và sign-out hủy nháp của phiên đã đóng. |
| UC-ITN-14 | Validate itinerary. | PASS | B06 kiểm tra timing, giao nhau, ngày và thứ tự. Chromium HTTPS từ chối activity trống và giữ nguyên plan đã lưu. |
| UC-ITN-15 | Xử lý save failure. | PASS | Chromium HTTPS · lỗi ghi giữ plan và hiển thị Check and retry. Khi mất xác nhận sau commit, retry xác nhận cùng revision và receipt. [Receipt](../evidence/web-v1-planner-retry-20261203T045739157Z/browser-receipt.json) |
| UC-ITN-16 | Khôi phục lịch trình đã commit. | PASS | Chromium HTTPS · mở lại thấy revision và activity đã commit. |

### Today

Mã nguồn/contract chính: `features/today/screen.dart, travel_day.dart`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-TDY-01 | Chọn active trip. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-TDY-02 | Xem hoạt động trong ngày. | PASS | B07-W01 · empty, upcoming, undated, elapsed và closed |
| UC-TDY-03 | Xem hoạt động tiếp theo. | PASS | B07-U03 · thứ tự hoạt động theo giờ |
| UC-TDY-04 | Xem activity detail. | PASS | Chromium Sandbox · mở chi tiết activity rồi Mark complete. |
| UC-TDY-05 | Đánh dấu completed. | PASS | Chromium · commit và đọc lại sau reload |
| UC-TDY-06 | Đánh dấu skipped nếu được hỗ trợ. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-TDY-07 | Hoàn tác trạng thái. | PASS | Chromium · Undo nhận receipt ở revision kế tiếp |
| UC-TDY-08 | Chuyển sang ngày khác. | PASS | Chromium HTTPS · Today mở đúng ngày đã chọn trong Trips. |
| UC-TDY-09 | Xử lý ngày không có activity. | PASS | B07-W01 · không có hoạt động |
| UC-TDY-10 | Khôi phục trạng thái sau reload/offline. | PASS | Chromium Sandbox kiểm tra reload của completion. Chromium HTTPS kiểm tra plan đã lưu khi offline. |

### Community

Mã nguồn/contract chính: `features/discovery/community.dart, guide_library.dart`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-COM-01 | Khám phá public/published guide. | PASS | Chromium · tài khoản thành viên khác khám phá guide đã công bố |
| UC-COM-02 | Tìm kiếm guide. | PASS | Chromium · tìm theo tiêu đề trong danh sách đã tải |
| UC-COM-03 | Lọc guide theo destination. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-COM-04 | Xem hồ sơ author. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-COM-05 | Xem guide detail. | PASS | Chromium · mở guide có nguồn v1 |
| UC-COM-06 | Tạo trip từ community guide. | PASS | Chromium và WEB-GDE-01 · copy độc lập và đọc đúng activity |
| UC-COM-07 | Quản lý guide do mình publish. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-COM-08 | Unpublish nội dung. | PASS | Chromium · sau khi thu hồi, người nhận vẫn có Trip đã copy |
| UC-COM-09 | Xử lý content không còn khả dụng. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-COM-10 | Ngăn hiển thị private/draft content ngoài quyền truy cập. | PASS | WEB-GDE-01 · member khác không đọc nháp |

### Sharing

Mã nguồn/contract chính: `features/sharing, firebase/share-b10.mjs`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-SHR-01 | Share trip. | PASS | Chromium Sandbox · preview đúng người nhận, xác nhận VIEW. |
| UC-SHR-02 | Share guide. | NOT_RUN | Guide đã công bố theo audience sandbox. Chưa có share riêng theo grant. |
| UC-SHR-03 | Cấp viewer access. | PASS | B10 Emulator · VIEW |
| UC-SHR-04 | Cấp editor access nếu supported. | NOT_APPLICABLE | Biến thể có điều kiện. Hiện chỉ VIEW, không cấp quyền ghi Editor. |
| UC-SHR-05 | Xem danh sách thành viên. | PASS | Chromium Sandbox · bảng quyền hiển thị grant và có nút Revoke. |
| UC-SHR-06 | Thay đổi quyền thành viên. | NOT_RUN | VIEW được cấp/thu hồi. Chuyển giữa vai trò ghi chưa có. |
| UC-SHR-07 | Thu hồi quyền. | PASS | B10 Emulator · revoke |
| UC-SHR-08 | Truy cập tài nguyên qua link. | PASS | Chromium Sandbox · mở route Shared itinerary từ index và thử URL sau revoke. |
| UC-SHR-09 | Từ chối unauthorized access. | PASS | B10 Emulator · chỉ owner hoặc viewer đủ quyền |
| UC-SHR-10 | Xử lý link không còn hợp lệ. | PASS | Chromium Sandbox · URL sau revoke hiển thị Shared access unavailable. |
| UC-SHR-11 | Xử lý resource đã bị xóa hoặc unpublish. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-SHR-12 | Xử lý concurrent edits hoặc stale revision. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

### Privacy & Data

Mã nguồn/contract chính: `features/privacy, firebase/privacy-b12.mjs`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-PVD-01 | Xem thông tin lưu trữ dữ liệu. | PASS | Chromium Sandbox · Privacy & Data mở báo cáo bằng đúng phiên owner. |
| UC-PVD-02 | Xem trạng thái local/cloud/sandbox. | PASS | Chromium Sandbox · Privacy & Data hiển thị Local demo account. |
| UC-PVD-03 | Export dữ liệu cá nhân nếu phù hợp scope. | NOT_RUN | Chuẩn export cá nhân từ UI chưa được duyệt. |
| UC-PVD-04 | Import/restore dữ liệu theo format được validate nếu triển khai backup. | NOT_RUN | Restore người dùng từ file chưa được triển khai. |
| UC-PVD-05 | Xóa dữ liệu cục bộ có confirmation. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-PVD-06 | Quản lý dữ liệu đã lưu của tài khoản. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |
| UC-PVD-07 | Từ chối truy cập dữ liệu tài khoản khác. | PASS | B12 Emulator · cách ly Privacy |
| UC-PVD-08 | Xử lý schema migration. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

### Offline

Mã nguồn/contract chính: `features/offline, features/lan, scripts/verify-b14.ps1`.

| ID | Nghiệp vụ | Trạng thái | Chứng cứ hoặc phần còn thiếu |
| --- | --- | --- | --- |
| UC-OFF-01 | Mở web đã được cache khi mất kết nối. | PASS | Chromium HTTPS · warm offline cold reopen khi máy chủ ngừng. |
| UC-OFF-02 | Đọc dữ liệu local offline. | PASS | Chromium HTTPS · đọc địa chỉ đủ quyền và activity offline. |
| UC-OFF-03 | Chỉnh sửa dữ liệu local offline. | PASS | Chromium HTTPS · lưu chỉnh sửa IndexedDB khi offline. |
| UC-OFF-04 | Reload và khôi phục dữ liệu đã lưu. | PASS | Chromium HTTPS · dữ liệu và revision còn sau đóng profile và mở lại. |
| UC-OFF-05 | Reconnect. | PASS | Chromium HTTPS · reconnect giữ revision và authority local. |
| UC-OFF-06 | Xử lý dữ liệu chưa đồng bộ nếu có sync. | NOT_RUN | Chưa có cơ chế hòa giải ghi offline giữa các authority. |
| UC-OFF-07 | Xử lý duplicate writes. | PASS | Chromium HTTPS · hai lần click và gửi lại cùng lệnh giữ mỗi activity, revision và receipt đúng một lần. |
| UC-OFF-08 | Xử lý schema migration. | PASS | Chromium HTTPS · migrate B15 schema 1 sang schema 2 sau lần ghi tiếp theo. |
| UC-OFF-09 | Xử lý persistence failure. | PASS | Chromium HTTPS · lỗi ghi IndexedDB giữ nguyên bản đã lưu. Sửa vẫn nằm trong nháp và retry lưu thành công. |
| UC-OFF-10 | Phân biệt các workspace và account. | NOT_RUN | Cần bằng chứng đúng kịch bản và điều kiện. |

## Browser E2E

| ID | Kịch bản | Trạng thái | Phạm vi chứng cứ |
| --- | --- | --- | --- |
| E2E-01 | Khởi động web và hoàn thành onboarding. | PASS | Chromium Emulator vào shell qua fixture sign-in. Chromium HTTPS kích hoạt workspace local. |
| E2E-02 | Tìm địa điểm thực trong Explore và mở chi tiết. | PASS | Chromium Singapore tìm National Gallery Singapore và thấy attribution. |
| E2E-03 | Save địa điểm, reload và kiểm tra Saved. | PASS | Chromium Sandbox · bookmark còn sau reload và đăng nhập lại bằng cùng fixture. |
| E2E-04 | Tạo trip trống, thêm địa điểm và lưu itinerary. | PASS | Chromium HTTPS B16 flow · tạo Trip, thêm địa điểm từ Saved, kiểm tra plan trước/sau Save. |
| E2E-05 | Tạo trip từ Living Guide. | PASS | Chromium Sandbox · tài khoản thứ hai tạo Trip từ guide v1 và thấy National Gallery Singapore. |
| E2E-06 | Chỉnh sửa trip vừa tạo, xác nhận guide gốc không thay đổi. | PASS | Chromium · Theo sửa giờ và thêm hoạt động riêng. Mira mở guide v1, thấy đủ hai điểm gốc và không thấy hoạt động riêng của Theo. [Guide v1](../evidence/web-v1-20261203T044348733Z/guide-v1-after-copy-edit-390.png) |
| E2E-07 | Chỉnh sửa guide gốc, xác nhận trip đã tạo vẫn độc lập. | PASS | Chromium · Mira bỏ một điểm và công bố v2. Theo mở đúng Trip đã sao chép từ Today, thấy đủ hai điểm gốc, giờ 09:30 và hoạt động riêng. [Receipt](../evidence/web-v1-20261203T044348733Z/receipt.json) · [Guide v2](../evidence/web-v1-20261203T044348733Z/guide-v2-removed-source-stop-390.png) · [Trip sau v2](../evidence/web-v1-20261203T044348733Z/guide-copy-unchanged-after-v2-390.png) |
| E2E-08 | Chỉnh sửa activity, thời gian và thứ tự. | PASS | Chromium HTTPS · đổi tiêu đề, lưu 09:30 và đảo thứ tự hai hoạt động. Chromium Sandbox · chỉnh 09:30 cho activity từ guide và kiểm tra trong bố cục mới. |
| E2E-09 | Apply to draft rồi Cancel draft, xác nhận persisted revision không đổi. | PASS | Chromium HTTPS · so sánh record IndexedDB trước Apply, sau Apply và sau Cancel. |
| E2E-10 | Save changes và kiểm tra dữ liệu sau reload. | PASS | Chromium HTTPS · thời gian sửa trong plan vẫn còn sau mở lại ở revision 3. |
| E2E-11 | Move activity sang ngày khác. | PASS | Chromium HTTPS · đưa hoạt động từ Day 1 sang Day 2, giữ ID và flexible time. |
| E2E-12 | Today phản ánh đúng committed itinerary. | PASS | Chromium HTTPS · Today đọc Gallery visit với Suggested 09:30 đã lưu. |
| E2E-13 | Completion state được lưu và khôi phục. | PASS | Chromium Sandbox · mark complete, reload, đọc lại và Undo. |
| E2E-14 | Đăng xuất owner, đăng nhập member, xác nhận cách ly Trips và Saved. | PASS | B17 Browser và lần chạy Web V1 trước phần guide xác minh Trips và Saved cách ly. |
| E2E-15 | Đăng nhập lại owner, xác nhận dữ liệu đã commit vẫn tồn tại. | PASS | B17 Browser và lần chạy Web V1 trước phần guide xác minh Trip, bookmark còn khi đăng nhập lại. |
| E2E-16 | Xác nhận draft và temporary form state không rò rỉ sang account khác. | PASS | B17 Browser và lần chạy Web V1 trước phần guide xác minh draft và giá trị form không hiện ở phiên khác. |
| E2E-17 | Outsider truy cập private trip bằng URL trực tiếp và bị từ chối. | PASS | B17 Browser và lần chạy Web V1 trước phần guide xác minh member khác bị từ chối ở URL Trip của owner. |
| E2E-18 | Viewer được xem nhưng không thể sửa bằng UI hoặc data access. | PASS | Chromium Sandbox · viewer xem projection, không có nút sửa/lưu. B10-R01 xác minh Firestore từ chối quyền ghi của viewer. |
| E2E-19 | Editor được sửa đúng phạm vi nếu được hỗ trợ. | NOT_APPLICABLE | Master prompt đặt điều kiện hỗ trợ Editor. Hợp đồng hiện hành chỉ cấp VIEW. |
| E2E-20 | Thu hồi quyền và xác nhận truy cập tiếp theo bị từ chối. | PASS | Chromium Sandbox · grant cho Theo, revoke, kiểm tra danh sách và URL truy cập trực tiếp. |
| E2E-21 | Publish guide trong sandbox và kiểm tra khả năng discover từ account khác. | PASS | Chromium Sandbox · owner công bố và member tìm thấy v1. |
| E2E-22 | Unpublish guide và xác nhận không còn xuất hiện trong public discovery. | PASS | Chromium Sandbox · member không còn thấy guide đã thu hồi. Trip đã copy vẫn còn. |
| E2E-23 | Offline reopen sau khi đã tải web online. | PASS | Chromium HTTPS · cold reopen sau khi cache online, tắt máy chủ và tắt mạng của context. |
| E2E-24 | Khôi phục dữ liệu đã lưu khi offline. | PASS | Chromium HTTPS · đọc cả hai ngày và edit đã xác nhận. |
| E2E-25 | Reconnect không tạo duplicate activity hoặc bookmark. | PASS | Chromium HTTPS · bật lại mạng và mở lại app giữ nguyên IndexedDB cùng origin. Saved còn đúng một bookmark đã lưu và hai activity mới có một ID mỗi mục. [Saved](../evidence/web-v1-planner-retry-20261203T045739157Z/saved-after-reconnect.png) |
| E2E-26 | Invalid input, empty state và error recovery. | PASS | Chromium HTTPS · tìm kiếm rỗng, Trip và activity thiếu tên, lỗi ghi và retry. Chromium Sandbox · hồ sơ bị chặn khi để trống tên. [Lỗi ghi](../evidence/web-v1-planner-retry-20261203T045739157Z/planner-save-unconfirmed.png) |
| E2E-27 | Double-click, repeated submit và retry không tạo duplicate. | PASS | Chromium HTTPS · gây lỗi ghi trước commit và mất xác nhận sau commit trong hồ sơ thử nghiệm. So dữ liệu thật của IndexedDB trước, sau và khi retry để xác nhận mỗi thay đổi có đúng một activity, revision và receipt. [Receipt](../evidence/web-v1-planner-retry-20261203T045739157Z/browser-receipt.json) |
| E2E-28 | Browser back/forward, refresh và deep link. | PASS | Chromium Sandbox · Back/Forward giữa Explore và Trip giữ nháp, reload giữ đường dẫn VIEW qua đăng nhập lại, link Trip mở đúng ID và query ngày cho owner. Member khác hoặc Viewer đã bị thu hồi nhận trạng thái từ chối. URL lạ có đường về Today. [Receipt](../evidence/web-v1-navigation-20261203T050633051Z/receipt.json) |
| E2E-29 | Responsive layout tại nhiều viewport. | PASS | Chromium · 128 ảnh ở 16 trạng thái và 8 viewport. Kiểm tra kích thước, vùng thao tác, các panel theo breakpoint và vị trí focus trong form Activity 360×520. Cuộn để mở menu sửa của activity dài ở 360×800. [Ma trận ảnh và kiểm tra trực quan](../design/WEB-TRIP-WORKSPACE.md#responsive-web-v1) · [Receipt](../evidence/web-v1-visual-20261203T051542141Z/receipt.json) |
| E2E-30 | Privacy & Data workflow, sử dụng disposable fixtures. | PASS | Chromium Sandbox · xác nhận và hủy xóa Trip thử nghiệm, kiểm tra Cleanup complete ở tài khoản chủ, URL cũ bị từ chối và tài khoản thứ hai không thấy trạng thái xóa của chủ. [Receipt](../evidence/web-v1-profile-browser-20261203T045845250Z/receipt.json) |
| E2E-31 | Storage/schema migration trên fixture dữ liệu cũ. | PASS | Chromium HTTPS · xác nhận service worker mới kích hoạt sau khi đóng tab B15. Bản mới đọc schema 1 cùng origin, giữ edit và receipt cũ, rồi ghi schema 2 ở lần lưu tiếp theo. [Receipt](../evidence/web-notes-https-20261203T043501996Z/browser-receipt.json) · [Service worker](../evidence/web-notes-https-20261203T043501996Z/upgrade-shell.json) |
| E2E-32 | Concurrent/stale revision handling nếu shared writes được hỗ trợ. | NOT_APPLICABLE | Biến thể ghi chung. Hiện chỉ owner có quyền ghi. Revision cạnh tranh của cùng owner vẫn được test ở B06 và B09. |
