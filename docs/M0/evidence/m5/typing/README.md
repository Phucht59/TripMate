# Viết ghi chú riêng khi xoay màn hình

23/12/2026 · D03.05 · Bố cục 5ffcb904, bản kiểm tra cuối f55a12f7 · [Kịch bản](../../../../../src/scripts/check-m5-typing.mjs). Mô phỏng phần màn hình còn lại khi bàn phím mở, dùng nội dung giả lập trên web đã dựng. Kích thước tính theo CSS px. Chụp đúng vùng còn nhìn thấy trên Edge.

| Màn hình | Cao còn lại | Thân biểu mẫu trước → sau | Hình ảnh |
|---|---:|---:|---|
| 390 × 844 | 490 | 364 → 364 | [Trước](before-390-490.png) · [Sau](after-390-490.png) |
| 320 × 568 | 260 | 134 → 134 | [Trước](before-320-260.png) · [Sau](after-320-260.png) |
| 568 × 320 | 160 | 34 → 99 | [Trước](before-568-160.png) · [Sau](after-568-160.png) |
| 844 × 390 | 175 | 47 → 112 | [Trước](before-844-175.png) · [Sau](after-844-175.png) |

[Bản gốc](before-result.json) dùng giao diện trước 5ffcb904. Ở 568 × 320, tâm ô ghi chú nằm ngoài phần bấm được trên cả bốn trình duyệt. Ở 844 × 390, tâm nhận bấm nhưng cạnh trên bị khuất. Khi cuộn đến cuối ghi chú dài, không còn thấy đang viết cho ai.

Khi mở bàn phím ở màn ngang thấp, nút lưu nằm cùng hàng với tiêu đề. Trong thứ tự bàn phím, nút lưu vẫn đứng sau các trường. Khi ô ghi chú có focus, đầu biểu mẫu nhắc lại phạm vi, kèm ổ khóa nếu là ghi chú riêng. Ở 320 px, tiêu đề được giữ cho công cụ hỗ trợ, nhường chỗ trên màn hình cho nhãn phạm vi. Trường nhập giữ nhãn riêng theo từng lựa chọn.

## Các lần kiểm tra kết nối

- Lần đầu WebKit báo sáu lỗi khi dùng HTTP cho Firestore từ trang HTTPS. [Sau đổi sang proxy HTTPS cục bộ](layout-result.json), còn một lỗi. [Ghi rõ giai đoạn](listen-result.json) cho thấy lỗi Listen lúc tải lại. [Thử XHR](xhr-result.json) vẫn có một lỗi, dù cả bốn trình duyệt đều nhận thu hồi. Đã bỏ thử nghiệm XHR, giữ nguyên SDK và giao thức của ứng dụng.
- [Chuyển giới hạn kết nối về CSP của máy chủ thử](after-result.json), vẫn có một lỗi của WebKit trong giai đoạn tải lại. Lệnh typing tại 5ffcb904 trả mã 1. Không bỏ qua pageerror. Cả bốn trình duyệt vẫn lưu, nhận phản hồi 200 của Listen sau tải lại và gỡ lịch khỏi màn hình khi chủ chuyến thu quyền Editor. Dữ liệu riêng cũng trả 404 cho Editor cũ.
- [Tách khỏi TripMate và Firebase](unload.json). [Trang thử độc lập](../../../../../src/scripts/check-m5-unload.mjs) dùng HTTP trên loopback, để sẵn một kết nối đang truyền dữ liệu và một yêu cầu chờ. Mỗi điều kiện chạy ba lần. WebKit có 0/3 lỗi khi chỉ giữ kết nối đang mở, 3/3 khi gửi thêm yêu cầu từ pagehide, 3/3 từ visibilitychange và 0/3 khi đặt lịch gửi ở tác vụ tiếp theo. Edge có 0/12 lỗi. Lúc tài liệu bị hủy, tác vụ đã đặt có thể không diễn ra. Phép thử tách riêng thời điểm bắt đầu yêu cầu, không chứng minh rằng một tác vụ đặt muộn đã gửi thành công.
- [Thử dời việc bỏ theo dõi quyền](deferred.json) vẫn lỗi. [Thử long polling](polling.json) trên bản thử cho thấy trong chuỗi sự kiện WebKit, sau khi yêu cầu tải lại, trình duyệt phát beforeunload, có một lần gọi đọc Listen, sau đó mới tới pagehide và trạng thái ẩn. Trường lifecycle ở bản chẩn đoán này dùng hide cho beforeunload, leave cho pagehide khi không giữ trang, hidden cho visibilitychange. Các thử nghiệm dời bỏ theo dõi và long polling đều đã được gỡ.
- [Kết nối lại ngay](early-resume.json) tạo yêu cầu mới trước khi WebKit đóng tài liệu. [Chờ 500 ms](resume.json) không còn lỗi trong lần đo với nhật ký vòng đời. Chỉ trên bản device-review dùng proxy cùng nguồn ở 127.0.0.1:4173 và dự án demo, tạm dừng mạng Firestore trong beforeunload. Khi trang vẫn hiện, cho phép kết nối lại sau 500 ms. Khi quay lại trang, pageshow và visibilitychange cũng có thể khôi phục kết nối. Vẫn dùng API để kiểm quyền. Không thay đổi điều kiện hiển thị hay luồng xác nhận dữ liệu. Lùi thay đổi bằng cách khôi phục chatSignal.ts ở 5ffcb904 rồi dựng lại web.

## Kết quả sau sửa

[Chạy lại toàn bộ ở f55a12f7](final.json) không gắn mã theo dõi vòng đời và không thay fetch. Cả 20 lượt đều đạt. Các điều khiển đều cao từ 44 px, tâm nhận thao tác, không có tràn ngang hoặc mất nháp. Con trỏ ở cuối bài, phần cuộn còn lại từ 0 đến 2 px. Sau tải lại có đúng một hoạt động. Không có lỗi trang ở Edge 159.0.4402.72, WebKit 27.2, Firefox 159.0 và Chrome 159.0.8154.113.

Sau khi tải lại thật, phát thêm sự kiện beforeunload có chủ ý và giữ tài liệu đang mở để mô phỏng nhánh hủy. Cả bốn nhận phản hồi Listen 200 sau sự kiện này. Lúc chủ chuyến thu hồi, cả bốn phiên Editor nhận 404 khi đọc lại lịch và phần riêng. Việc ẩn hoạt động được kiểm tra trên giao diện. Chưa thao tác với hộp thoại xác nhận rời trang của hệ điều hành hoặc đo tỷ lệ khôi phục bộ nhớ đệm Back/Forward. Chưa kết luận hành vi khi quá trình điều hướng mất trên 500 ms hoặc mạng thật bị ngắt.

### Kiểm tra chéo với trình soạn bài

[Trước](../compose/result.json) có ba lỗi trang WebKit liên quan tới Listen. [Chạy lại ở f55a12f7](compose.json) bằng `./scripts/check-m1.ps1 -Case compose` không còn lỗi trang hoặc thất bại nghiệp vụ. Có 78 phản hồi Listen 200 và 21 sự kiện requestfailed của Listen, gồm sáu trên Edge, sáu trên Chrome, sáu trên WebKit và ba trên Firefox. Cả 21 xảy ra trong lúc chuyển tài liệu. Hai loại sự kiện có thể trùng trên một kết nối, không cộng chúng thành số yêu cầu riêng biệt. Bộ thử xác nhận từng trình duyệt vẫn chặn bản lưu cũ, giữ chữ mới và không đăng sau khi hủy. Kiểm tra trực tiếp quyền khi tín hiệu trở lại nằm trong ca typing ở trên.

## Chạy lại

Từ src, chuẩn bị Node 24, JDK 21, phụ thuộc theo lock, Edge, Chrome và các bản Playwright Firefox, WebKit như [hướng dẫn](../README.md). Dùng `./scripts/check-m1.ps1 -Case typing` trên cổng trống và đọc .local/m1/typing/result.json. Chạy `node scripts/check-m5-unload.mjs` để xem riêng hành vi trình duyệt trong .local/m5-stream.json. Trang chẩn đoán này chỉ dùng loopback, không có Firebase, không tạo tài khoản. Trong kịch bản chính, HTTPS, Auth, API và dữ liệu thử dùng trình giả lập tạm.

Mở một chuyến mới theo lời mời Editor. Viết “Hẹn ở cổng chính” cho nhóm, gõ nhiều dòng trong phần riêng, thêm một ký tự sau mỗi lần đổi kích thước. Mỗi trình duyệt thử bốn kích thước trong bảng rồi trở lại 390 × 844 với vùng cao 350 px lệch 42 px. Mô phỏng bằng thay đổi visualViewport.height và offsetTop, không sửa kích thước bố cục để giả làm bàn phím. Kiểm focus, con trỏ, phần cuối văn bản, biên và tâm của ô, nút đóng và lưu. Lưu ở 568 × 320 khi bàn phím mô phỏng vẫn mở. Tải lại, đọc cả lịch và phần riêng từ API. Chủ chuyến không thấy ghi chú riêng của Editor. Sau thu hồi, chờ chính trang đang mở nhận 404 và ẩn hoạt động rồi kiểm tra lại quyền đọc riêng.

Đây là QA trên Windows với trình duyệt chạy không cửa sổ. Hệ thống kiểm soát lệnh tự động chặn kết nối chuyển tiếp ADB cho máy ảo Android 15. Đã tắt máy ảo thử, không có kết quả bàn phím Android hay TalkBack. Không suy rộng sang điện thoại vật lý, bàn phím hệ thống, gõ dấu qua IME, tiếng đọc hoặc Safari thật.
