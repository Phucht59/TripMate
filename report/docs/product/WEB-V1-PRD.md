# TripMate Web V1

## Sản phẩm và phạm vi

Người đi du lịch dùng Explore để tìm địa điểm có nguồn, giữ lại trong Saved, tạo một kế hoạch cá nhân, xem hoạt động đã lưu trong Today, rồi chia sẻ hoặc tái sử dụng nội dung đủ quyền. Màn hình đích là web Chromium ở desktop, laptop, tablet và mobile browser. Mốc nền là B17 `b3ef531`, được tiếp nối trên branch `codex/tripmate-web-v1`. [PRD P1-02 v0.2](../baseline/TRIP-P1-02_Product_Definition_and_UX_PRD_v0.2.md) · [B16](../decisions/B16-local-trip-workflow.md) · [B17](../decisions/B17-sandbox-accounts.md)

| Module | Nghiệp vụ và tiêu chí chấp nhận | Code tại B17 và khoảng trống |
| --- | --- | --- |
| Shell | Bốn tab, lối vào Saved và Account, lịch sử trình duyệt và route lỗi có đường quay lại | `app/shell.dart`, `main_b14.dart`. Cần bằng chứng back/forward, lỗi route và trạng thái offline |
| Account | Auth Emulator và membership xác nhận danh tính, đổi phiên không rò dữ liệu, hồ sơ an toàn | `app/session.dart`, `app/account.dart`. Web sandbox đăng nhập lại sau reload, hồ sơ hiện chỉ đọc |
| Explore | Tìm tên/alias/địa chỉ, lọc địa điểm và guide, hiển thị provenance, chuyển sang Saved/Trips | `features/discovery`. B11 có địa điểm thật, cần kiểm tra search theo address và data coverage |
| Saved | Bookmark typed và đẳng hiệu, mở lại nội dung còn quyền, lọc và tìm trong thư viện | `features/discovery/details.dart`. Filter theo kind có sẵn, tìm kiếm Saved cần bổ sung |
| Living Guide | Soạn itinerary theo ngày, lưu nháp riêng, phát hành bản immutable trong sandbox, đọc/chỉnh/thu hồi theo quyền | B05 sao chép editorial guide, B09 tạo template từ Trip. Cần authoring trực tiếp, lưu nháp bền và khám phá guide cộng đồng |
| Trips | Tạo từ đầu hoặc đúng source version, sửa tên/mô tả, nhân bản Trip riêng, lifecycle, ngày và thay đổi theo revision | `features/trips`, B05/B06/B10/B12. Date range dẫn xuất từ start day và số ngày. CLOSED là trạng thái archive hiện hành. [Chỉnh thông tin và nhân bản](../design/WEB-TRIP-WORKSPACE.md#chỉnh-thông-tin-và-nhân-bản-trip) |
| Planner | Apply tạo draft riêng, Cancel bỏ draft, Save ghi một revision, move/reorder giữ ID và quan hệ | B06 và `LanWorkspace`. Cần thêm bằng chứng browser cho move, cancel, stale và thao tác bàn phím |
| Today | Đọc confirmed plan theo múi giờ điểm đến. Trạng thái hoạt động lưu trên cùng itinerary | B07 projection và B16 offline. Cần luồng đánh dấu và hoàn tác trạng thái |
| Community | Lọc guide đã phát hành theo đích đến, đọc author và tạo Trip độc lập | B09 feed, profile, template và thu hồi đã có. Cần luồng guide trực tiếp |
| Sharing | Owner cấp/thu hồi VIEW theo từng Trip. Viewer đọc projection đủ quyền. Guide giới hạn thành viên đã được duyệt | B10. Editor/collaboration realtime cần contract quyền ghi riêng và là biến thể có điều kiện trong UC-SHR-04/12 |
| Privacy & Data | Kiểm tra storage, mode, recovery và xóa có xác nhận trên fixture disposable | B12 và màn Privacy. Export/restore là biến thể có điều kiện, giữ rõ ranh giới operator và user |
| Offline | Local workspace đọc và ghi được sau lần mở online, migration giữ dữ liệu, reconnect không nhân đôi | B16 HTTPS + IndexedDB. Sandbox tài khoản cần đọc server, không tự gộp với local workspace |

## Actor và luật nghiệp vụ

| Actor | Đọc | Thay đổi |
| --- | --- | --- |
| Local user | Catalog đóng gói và Trip trong IndexedDB của origin hiện tại | Trip, bookmark và draft cục bộ |
| Thành viên sandbox | Catalog hiện hành, guide và bài đủ quyền, Trip do chính mình sở hữu | Trip, Saved, guide nháp và nội dung của chính mình |
| Owner | Trip/guide của mình, quyền đã cấp và projection sẽ chia sẻ | Commit revision, phát hành/thu hồi guide, quản lý VIEW theo từng Trip |
| Viewer | Projection Trip còn hiệu lực theo grant | Các resource riêng của chính mình theo tư cách thành viên |
| Editor | Biến thể có điều kiện nếu có contract ghi chia sẻ | Cần kiểm tra riêng quyền ghi, version và giới hạn hành động trước khi bật |
| Outsider | Nội dung được phép ở local workspace theo mode | Các thao tác private của sandbox bị từ chối |

1. **BR-W01** ID phiên không tự cấp quyền trên resource. Authority kiểm tra membership, UID, quyền đối tượng và revision ngay khi ghi.
2. **BR-W02** Guide version đã phát hành là snapshot theo catalog và quyền trường. Trip mới lưu nguồn và bản sao ngày/địa điểm của version đã chọn. Chỉnh sửa Trip và guide đi theo các revision riêng.
3. **BR-W03** Bookmark tham chiếu nội dung theo loại. Unsave giữ nguyên kế hoạch đã chứa địa điểm. Nội dung bị thu hồi xuất hiện dưới dạng unavailable.
4. **BR-W04** Apply/Cancel chỉ tác động draft. Commit là xác nhận bền của IndexedDB hoặc receipt Emulator. Hồi đáp chưa rõ được đối chiếu bằng cùng operation ID.
5. **BR-W05** Ngày du lịch suy ra từ timezone và ngày bắt đầu. Archive độc lập với trạng thái chuyến đang diễn ra theo thời gian. UI giữ riêng lifecycle, draft, trạng thái lưu và authority.
6. **BR-W06** VIEW chỉ đọc projection đã lọc. Quyền có hiệu lực theo recipient và hạn. Thu hồi chặn các lần đọc tiếp theo.
7. **BR-W07** Workspace local, tài khoản sandbox và prepared snapshot có authority và vòng đời riêng. Migration cùng origin giữ dữ liệu và không diễn ra qua URL mới.
8. **BR-W08** Địa chỉ, media và thuộc tính thực tế chỉ lấy từ trường có provenance và quyền phù hợp. UI biểu đạt giá trị đang thiếu hoặc đã cũ.

## Acceptance và vận hành

Web Gate yêu cầu functional, data, security, quality, responsive và operations đều PASS. Bài native nằm ngoài gate này. Chứng cứ hiện hành được theo dõi riêng với 128 parent acceptance cũ. Các yêu cầu có chữ “nếu supported” trong master prompt được đánh giá theo capability và lý do kỹ thuật, không dùng để thu hẹp yêu cầu bắt buộc. Firebase Cloud, Spark và admission giữ cấu hình đã duyệt. [Traceability và test plan](../qa/WEB-V1-TRACEABILITY-MATRIX.md)
