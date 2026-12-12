# Đo lường và thử nghiệm sản phẩm

## Sự kiện đề xuất

Chưa kích hoạt theo dõi hành vi. Bước đầu chỉ có số liệu vận hành, kiểm thử và biên nhận nghiệp vụ. Trước pilot, thông báo cách đo, xin đồng ý và cho phép rút lại. Phân biệt staging, nhân viên, tài khoản QA và người tham gia thực sự. Không lấy dữ liệu có sẵn để suy đoán một cá nhân đang đi đâu hoặc đã chi bao nhiêu.

| Sự kiện | Điểm xác nhận | Khử trùng |
|---|---|---|
| user_registered | Auth xác nhận tạo mới | Một lần mỗi tài khoản |
| onboarding_completed | Server lưu hồ sơ đầu tiên | Người và phiên bản onboarding |
| content_viewed, place_opened, guide_opened, today_opened | Nội dung thật đã tải và hiện trên màn hình | Một lần mỗi đối tượng trong phiên |
| place_saved | PUT bật bookmark thành công từ trạng thái chưa lưu | Người và lần thay đổi trạng thái |
| guide_forked, trip_reused | Server trả ID chuyến mới từ đúng nguồn guide hoặc chuyến | ID chuyến đích |
| trip_created | Lần ghi đầu tiên của chuyến | ID chuyến, ghi nhận nguồn trống hoặc fork |
| activity_added, planner_committed | Receipt của chỉnh sửa xác nhận revision | Mỗi operation, activity_added chỉ khi thêm mới |
| check_in_completed, memory_created | Ghi nhận điểm đến và tạo memory lần đầu | Người, chuyến và điểm dừng |
| guide_published | Version bất biến đã được ghi | Guide và version |
| invitation_accepted | Pending chuyển thành accepted | ID lời mời |

Chỉ ghi sự kiện thay đổi sau xác nhận phía máy chủ. Không tính nhấn nút, retry, 409, timeout chưa đối soát hay optimistic state là thành công. Phần liên kết giữ bên máy chủ, dùng định danh ngẫu nhiên riêng pilot, ngày UTC, loại hành trình và phiên bản phát hành. Không đưa UID, email, tên, nội dung, từ khóa, ảnh, tọa độ, liên kết chuyến, số tiền, token hay mã OTP vào phân tích. Đề xuất xóa dữ liệu liên kết sau 35 ngày, chỉ giữ tổng nhóm tối thiểu 5 người. Đánh giá thời hạn và sự đồng ý trước khi bật.

## Chỉ số và cách quyết định

| Chỉ số | Tử số và mẫu số |
|---|---|
| Activation 7 ngày | Người tạo hoặc fork chuyến rồi lưu ít nhất một thay đổi lịch trong 7 ngày đầu chia số đăng ký đã quan sát đủ 7 ngày |
| Save → Plan 14 ngày | Người thêm đúng Place đã lưu vào chuyến trong 14 ngày chia người có lần lưu đầu đủ 14 ngày |
| Guide reuse | Guide có ít nhất một fork thành công bởi người khác chia số guide được người khác mở trong cùng kỳ |
| Invite acceptance | Lời mời duy nhất được chấp nhận trong 48 giờ chia lời mời gửi hợp lệ đã hết cửa sổ đo |
| Trip reuse 28 ngày | Chủ chuyến có một chuyến khác được tạo từ bản cũ trong 28 ngày chia chủ chuyến đủ thời gian theo dõi |
| Mutation success | Số thao tác logic được xác nhận chia tổng thao tác logic có kết quả, báo riêng số chưa đối soát |
| Error rate | HTTP 5xx trên tổng yêu cầu, chia theo route, tách 401/403, 409 và 429 |
| Sự cố riêng tư | Số sự cố xác nhận, số tài nguyên ảnh hưởng và thời gian thu hồi. Dừng thử nghiệm nếu xác nhận rò dữ liệu |
| Toàn vẹn | Đếm receipt trùng, orphan và lệch revision giữa header, plan và projection sau đối soát |

Đề xuất mời riêng 3 nhóm bạn, mỗi nhóm 3–5 người trưởng thành, cùng một số người đi một mình. Chưa gửi lời mời. Tuần 1 xem họ tìm và lưu điểm đến rồi tạo chuyến. Tuần 2 quan sát chia sẻ, thu hồi quyền và quản lý chi phí. Tuần 3 kiểm tra check-in, ghi nhớ và xuất guide. Tuần 4 theo dõi tái sử dụng, phỏng vấn cả người bỏ cuộc. Chờ đủ cửa sổ 28 ngày trước khi kết luận retention. So sánh với quy trình họ đang dùng, ghi số người cần trợ giúp và nguyên nhân. Ưu tiên sửa lỗi quyền hoặc mất dữ liệu trước mọi thử nghiệm tăng trưởng. Mẫu nhỏ chỉ hỗ trợ quyết định tiếp theo, chưa đủ kết luận product-market fit.
