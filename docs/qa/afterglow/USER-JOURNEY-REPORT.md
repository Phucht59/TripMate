# Báo cáo nghiệp vụ theo hành trình người dùng

Ngày kiểm tra: 2026-12-06  
Môi trường: Chrome trên Windows, preview desktop `http://127.0.0.1:7415/`, khung nhìn khoảng 1111 × 810 px. Đây là fixture local dùng Firebase Emulator. Không có tài khoản thật hoặc dự án Firebase production nào được truy cập. Tôi không tạo chuyến đi và không lưu đánh giá trong lượt kiểm tra này.

## Kết luận cho người dùng

Luồng khám phá Singapore và xem chi tiết một địa điểm dùng được. Form chuyến đi và đánh giá có kiểm tra dữ liệu bắt buộc, nhưng preview hiện tại vẫn là sandbox nên người dùng thật không thể đăng ký. Dữ liệu địa điểm thiếu thông tin thực tế đã xác minh, danh mục hiện tập trung vào Singapore, còn đánh giá khó tìm. Bản hiện tại chưa phù hợp để mời người dùng thật sử dụng như một dịch vụ đang hoạt động.

## Vấn đề theo mức độ ảnh hưởng

| Mức | Hành trình | Quan sát | Ảnh hưởng đến người dùng |
| --- | --- | --- | --- |
| P1 | Bắt đầu dùng tài khoản thật | Trang đầu ghi “Sandbox sign-in”, “Local Firebase emulator” và “Choose a fictional account”. Các lựa chọn là Fixture owner/member/other/outsider. Form email chỉ có đăng nhập; trong preview không thấy Đăng ký hoặc Quên mật khẩu. Gửi form trống báo “Enter your email and password.” | Người dùng mới không thể tự tạo tài khoản hoặc bắt đầu bằng danh tính thật từ preview hiện chạy. Backend đăng ký đã qua kiểm thử Emulator, nhưng luồng đó chưa được đưa lên một preview production có thể đăng ký. |
| P1 | Chọn nơi để đi | Explore hiển thị một điểm đến nổi bật là Singapore và một danh mục địa điểm được tuyển chọn cho Singapore. | Người định đi nơi khác có thể không tìm thấy điểm đến/địa điểm phù hợp và không hoàn thành kế hoạch. Phạm vi catalog cần được mở rộng hoặc nêu rõ trước khi giới thiệu sản phẩm. |
| P1 | Tin vào thông tin địa điểm | National Gallery Singapore hiển thị “Current address and access are unverified”. Ở cuối trang, nút chi tiết thực tế báo “Practical details unavailable”; bản ghi nguồn có release ngày 2018-06-19. | Người dùng chưa thể dựa vào trang để xác nhận giờ mở cửa, giá vé, khả năng tiếp cận hoặc thông tin đi lại. Cảnh báo hiện có giúp nhận biết rủi ro nhưng không giải quyết nhu cầu lập kế hoạch. |
| P1 | Dùng chuyến đi khi mất mạng | Kiểm thử hiện có ghi nhận Singapore release không cấp trường place/destination cho gói offline, nên các chuyến tải xuống hiện không dùng được theo catalog này. | Người đi du lịch có thể mất quyền xem thông tin địa điểm khi không có mạng, đúng lúc cần lịch trình nhất. Đây là giới hạn nghiệp vụ cần được giải thích rõ trong màn tải xuống. |
| P1 | Bật nhắc chuyến đi | Tùy chọn nhắc chuyến đi được lưu theo tài khoản, nhưng chưa có tác vụ gửi thông báo. | Người dùng có thể bật nhắc rồi chờ thông báo không bao giờ được gửi. Cần phân biệt rõ “lưu tùy chọn” với “nhận thông báo” cho đến khi dịch vụ gửi được triển khai. |
| P2 | Dùng sản phẩm bằng tiếng Việt | Các màn được xem trong lượt này—Today, Explore, tạo chuyến đi, chi tiết địa điểm và form đánh giá—đang hiển thị tiếng Anh. | Người dùng tiếng Việt phải tự dịch các bước và có thể hiểu sai nhãn, nhất là ngày giờ, chia sẻ và quyền riêng tư. Báo cáo hiện có cũng ghi localization mới hoàn tất một phần. |
| P2 | Tìm và viết đánh giá | “TripMate reviews” bị thu gọn ở cuối trang địa điểm, sau danh sách gợi ý, cộng đồng và Practical details. Phải tự cuộn xuống rồi mở mục này mới thấy “Write or edit your review”. Form 1–5 sao và nhận xét tối đa 800 ký tự; thiếu sao báo “Choose a rating from 1 to 5 stars”, thiếu nhận xét báo “Write a review before saving.” | Chức năng đánh giá hoạt động rõ khi đã tìm thấy, nhưng nhiều người có thể không phát hiện ra. Form không giải thích ngay tại chỗ ai có thể xem đánh giá hoặc quy tắc hiển thị. |
| P2 | Lập chuyến đi có ngày giờ | Form yêu cầu tên và điểm đến, và hiển thị lỗi rõ khi để trống. “Set trip dates” mặc định tắt; timezone mặc định đang là Asia/Singapore. | Người muốn lịch có ngày cụ thể phải bật thêm tùy chọn; người ở Việt Nam hoặc nơi khác nên xác nhận múi giờ trước khi lập lịch. Chưa kiểm tra giá trị mặc định này bằng tài khoản production đã lưu timezone khác. |

## Phần hoạt động như mong đợi

- Màn Today của tài khoản fixture mới có lời chào và nút “Create a trip” dễ thấy.
- Từ Explore có thể chuyển đến Singapore, xem các địa điểm và mở chi tiết National Gallery Singapore.
- Trang địa điểm có hành động Save và Add to trip.
- Form chuyến đi nêu cụ thể lỗi thiếu tên và điểm đến.
- Form đánh giá có đủ 1–5 sao, ô nhận xét và giới hạn ký tự; hai trường bắt buộc được kiểm tra riêng.
- Các kiểm thử Auth/Firestore Emulator xác nhận đăng ký bằng email đã xác minh, khôi phục mật khẩu, lưu đánh giá 1–5 sao, sửa/xóa đánh giá và từ chối thao tác không hợp lệ. Chi tiết trong [Functional QA](FUNCTIONAL-QA.md) và [Backend Emulator report](PRODUCTION-BACKEND-EMULATOR.md).

## Giới hạn của lượt kiểm tra

Lượt kiểm tra bằng trình duyệt dừng trước khi lưu chuyến đi hoặc đánh giá. Nó không xác nhận việc gửi email thật, sản phẩm production, dữ liệu production, thanh toán, giờ mở cửa hiện tại, quyền riêng tư của từng màn Community/Inbox, hoặc hành vi Safari trên macOS. Nhận dạng địa điểm bằng hình ảnh được chủ dự án hoãn lại và không tính vào lượt này. Các hành trình còn lại có bằng chứng tự động cục bộ nhưng vẫn cần kiểm tra với tài khoản thật trên staging trước khi chấp nhận người dùng.

## Báo cáo liên quan

[UI](VISUAL-QA.md) · [Hiệu năng](PERFORMANCE-REPORT.md) · [Backend](PRODUCTION-BACKEND-EMULATOR.md) · [Tiến độ hiện tại](CURRENT-PROGRESS-REPORT.md) · [Các vấn đề còn mở](KNOWN-ISSUES.md)
