# Web V1 · Hành trình và tiêu chí chấp nhận

| Giai đoạn | Việc người dùng muốn làm | Kết quả ứng dụng xác nhận |
| --- | --- | --- |
| Khám phá | Tìm địa điểm thật, đối chiếu khu vực và nguồn | Explore mở detail có provenance. Kết quả trống có thể thử lại. UI phân biệt thông tin lịch sử |
| Chuẩn bị | Giữ địa điểm hoặc guide để xem sau | Saved dùng khóa có loại và version khi cần. Bỏ lưu chỉ bỏ bookmark |
| Lập kế hoạch | Tạo Trip độc lập, chọn ngày/giờ, thêm hoặc đổi hoạt động | Editor phân biệt thay đổi nháp và revision đã lưu. Today chỉ đọc kế hoạch đã lưu |
| Đi du lịch | Xem ngày theo múi giờ Trip, cập nhật tiến độ | Today lưu hoàn thành/bỏ qua vào itinerary. Next bỏ các hoạt động đã xử lý |
| Chia sẻ | Soạn guide hoặc cấp quyền xem Trip | Guide dùng version độc lập. Viewer dùng projection B10, quyền có thể thu hồi |
| Mở lại | Vào đúng Trip và đọc dữ liệu đã lưu | Workspace local đọc cùng origin và browser storage. Sandbox yêu cầu tài khoản đã duyệt |

## Explore → Saved → Planner → Today

1. Local user có catalog đóng gói hoặc thành viên đã vào sandbox. Người dùng tìm tên, alias hay địa chỉ, lọc theo danh mục và mở detail. Từ detail có thể Save, Unsave hoặc Add to trip. Saved giữ quyền mở detail theo catalog hiện hành.
2. Người dùng tạo Trip riêng, chọn destination/timezone và có thể để ngày trống. Khi Add to trip, người dùng xác nhận Trip, bucket và trường hợp thêm trùng. Lần duyệt nguồn và Apply to draft chỉ tạo thay đổi trong bộ nhớ.
3. Save changes xác nhận revision và quyền ghi. Receipt bền ghi cùng plan. Cancel bỏ draft. Khi conflict, người dùng xem bản hiện hành và chọn thay đổi để áp lại. Khi hồi đáp chưa rõ, đối chiếu bằng cùng intent trước khi thử một thao tác mới.
4. Today đọc confirmed itinerary, suy ra ngày theo timezone, cho xem các ngày khác và Next. Với item đủ điều kiện, owner có thể đánh dấu, bỏ qua hoặc hoàn tác. Trạng thái thành công xuất hiện sau receipt và đọc lại. Nếu Trip đóng, kế hoạch ở chế độ đọc.

**Chấp nhận** Search, preview/cancel và bookmark không tạo Trip. Saved đi cùng đúng workspace. Plan đã commit còn sau reload. Một lần Save thành công tăng đúng một revision. Position và ID còn ổn định sau move. Today và Trip mở cùng revision đã xác nhận. [Trace B16](../decisions/B16-local-trip-workflow.md)

## Living Guide → Trip riêng

1. Thành viên mở Community → Living Guides. Người tạo duyệt catalog cùng destination, đặt tiêu đề, description, day label và sắp thứ tự các place đã có. Nháp riêng mang revision và có thể mở lại. Trùng place trong cùng ngày bị từ chối khi review.
2. Review trả về version và preview. Publish chỉ chấp nhận cùng digest và snapshot khi quyền nguồn, owner và parent còn hợp lệ. Bản đã publish xuất hiện cho thành viên. Lần chỉnh sửa có version mới. Unpublish rút quyền đọc và dùng nguồn ở lần tiếp theo.
3. Thành viên khác tìm guide và xem version. Use this guide xác nhận đúng source do UI vừa trình bày. Khi được phép, hệ thống ghi một Trip riêng với provenance theo phiên bản. Các thay đổi của Trip đi theo revision riêng, kể cả khi guide bị sửa hoặc thu hồi.

**Chấp nhận** Nháp không hiện với tài khoản khác. Người ngoài membership bị từ chối. Draft, version và quyền được kiểm tra ở Emulator. Người nhận không sửa được guide gốc. Bản cũ còn trong lineage của Trip đã copy. [B09](../decisions/B09-social-publishing.md)

## Quyền xem, Privacy và offline

- Owner chọn đúng member, xem projection rồi cấp VIEW. Viewer mở link còn hạn. Thu hồi hoặc đóng authority khiến lần đọc tiếp theo bị từ chối. Fixture outsider, viewer cố sửa và link không còn hiệu lực cần được kiểm thử riêng. [B10](../decisions/B10-controlled-sharing.md)
- Privacy Report chạy trong tài khoản hiện hành. Delete hoặc disable đi qua B12 trong fixture disposable và có suppression. Dữ liệu cache và recovery là hai lớp khác nhau. [B12](../decisions/B12-privacy-retention-recovery.md)
- Local PWA mở lại offline sau khi đã cache online, với cùng scheme, hostname và port. Khi đổi IP, IndexedDB của origin cũ vẫn thuộc URL cũ. Bài migration dùng một profile disposable, cùng origin với hai build, đối chiếu dữ liệu trước và sau lần ghi. [B16](../decisions/B16-local-trip-workflow.md) · [Ma trận xác nhận](../qa/WEB-V1-TRACEABILITY-MATRIX.md)
