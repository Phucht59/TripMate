# Responsive and animation QA · TripMate V5 Afterglow

Ngày kiểm tra: 2026-12-06  
Phương pháp: thao tác thủ công bằng Computer Use trong Microsoft Edge.  
Môi trường: preview local `http://127.0.0.1:7415/`, Firebase Emulator, tài khoản fixture. Không lưu story, chuyến đi hay review.

## Phạm vi

- Cửa sổ Edge khoảng 817 × 810 px ở zoom 100%; thử zoom 110% rồi trả về 100%.
- Cửa sổ Edge tối đa hóa khoảng 1536 × 816 px cho các lượt quan sát trước đó.
- Kiểm tra thủ công trên Explore, Community và trình soạn story; không đo frame rate, thời gian phản hồi chính xác, layout shift bằng công cụ hay chế độ reduced motion.

## Responsive và bố cục

- **Explore, khoảng 817 px:** thanh tìm kiếm và bộ lọc vẫn nằm trong khung; dòng nguồn/license tự xuống dòng, không tái hiện phần chữ bị cắt trong ảnh đính kèm. Ảnh điểm đến tải vào vùng đã giữ chỗ. Ở cả khung hẹp và màn hình tối đa hóa, lưới địa điểm có card ảnh cao hơn card chỉ có chữ; hàng tiếp theo đợi theo card cao nhất nên để khoảng trống lớn dưới các card ngắn.
- **Community, khoảng 817 px:** feed chuyển thành một cột và không thấy chữ chồng nhau. Sidebar gợi ý thành viên/guide không xuất hiện ở khung này. Header chuyển sang biểu tượng; khi zoom 110%, nhãn chữ điều hướng không còn hiển thị.
- **Logo:** biểu tượng nhỏ cạnh chữ TripMate có độ tương phản thấp trên nền tối ở màn đăng nhập hẹp; ở Community biểu tượng vẫn nhỏ hơn wordmark đáng kể.
- **Trình soạn story, khoảng 817 px:** form xếp thành một cột và nội dung đều đọc được. Ở zoom 100%, viền input sát mép phải hơn mép trái; ở zoom 110%, viền chạm mép ảnh chụp. Chưa xác nhận được phần chữ bị cắt, nhưng lề phải cần kiểm tra lại bằng viewport CSS cố định.
- Hình đính kèm cho thấy dòng nguồn/license có thể bị cắt ở mép ảnh; lần chạy live này không tái hiện lỗi đó ở Explore hoặc chi tiết địa điểm tại các khung đã xem.

## Animation và trạng thái tải

- **Chuyển Community → Explore:** màn Explore hiện trước khi ảnh nền Singapore xuất hiện; ảnh xuất hiện trong khung đã có sẵn ở lần quan sát kế tiếp. Không thấy khối nội dung nhảy vị trí rõ rệt.
- **Mở/đóng composer ở khung hẹp:** trang soạn story hiện ngay trong lần chụp sau thao tác và quay lại feed ngay sau nút đóng. Không thấy chuyển động trượt, giật hay chớp rõ rệt; thời lượng animation chưa được đo.
- **Tải composer:** dòng “Loading eligible attachments…” đổi sang ghi chú catalog chỉ có story văn bản và nút chọn địa điểm. Phần nội dung dưới media card dịch nhẹ khi trạng thái tải hoàn tất; không thấy chữ chồng hoặc mất nút.
- **Popover tìm kiếm và composer ở lượt desktop trước:** mở/đóng được; popover không làm xô trang thấy rõ. Không có kiểm tra từng frame nên đây chỉ là quan sát cảm nhận.

## Kết luận và việc cần theo dõi

Không thấy lỗi animation nghiêm trọng trong các tương tác đã quan sát; chuyển trang, ảnh nền và composer đều hoàn tất, nhưng đây không phải kiểm tra timing hay hiệu năng animation. Cần ưu tiên xác nhận lề phải của composer bằng kích thước viewport CSS cố định, cân chiều cao/lưới card địa điểm và kiểm tra lại độ tương phản của logomark. Chưa kiểm tra reduced motion, mạng chậm, Safari/macOS hoặc toàn bộ animation trong sản phẩm.

Không chỉnh sửa source/UI, không build và không deploy trong lượt QA này.
