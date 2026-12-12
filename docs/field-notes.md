# TripMate Beta 2 · Từ cảm hứng tới nhật ký

Mốc so sánh 26070ea, nhánh codex/field-notes. Đã đối chiếu mã làm việc với cây của bản Travel Refinement trước khi sửa. Dùng chỉ mục Git riêng để không đưa các thay đổi có sẵn vào phần chênh lệch. Các đặc tả BA, kiến trúc, tiến độ, bộ PNG và API hiện hành là căn cứ về quyền và trạng thái. Bản PDF UI trong bộ tham chiếu đọc được hạn chế, vì vậy dùng thêm ảnh và hành vi thực tế. Các nhận định về mức dễ hiểu là đánh giá heuristic. Chưa có phỏng vấn, dữ liệu chuyển đổi hay bằng chứng sở thích của người dùng.

## Căn cứ và quyết định

- [Apple iOS 27](https://www.apple.com/os/ios/) là mốc Apple công bố được đối chiếu. [Developer](https://developer.apple.com/documentation), [HIG](https://developer.apple.com/design/human-interface-guidelines/), [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) và [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) định hướng phân lớp và tác vụ ngắn. Một số trang cần JS. Không suy ra công thức shader hay thời lượng chuyển động của Apple. Từ tài liệu DNA và nghiên cứu kính đã cung cấp, chọn bề mặt nổi khi nền mang thông tin, nền đặc cho hành động cần đọc kỹ.
- [Facebook](https://about.fb.com/news/2025/12/making-it-easier-to-create-discover-and-share-content-on-facebook/) gợi ý lối tạo bài gần nội dung. [Instagram](https://about.fb.com/news/2025/08/new-instagram-features-help-you-connect/) gợi ý giữ ngữ cảnh người chia sẻ. [Threads](https://about.fb.com/news/2025/03/new-threads-features-more-personalized-experience-you-control/) cho thấy giá trị của lựa chọn nguồn đọc. [Messenger](https://about.fb.com/news/2020/10/a-new-look-for-messenger/) là tham chiếu lịch sử về hội thoại. [Meta Design](https://www.meta.com/design-at-meta/blog/accessibility-and-design-systems/) gợi ý kiểm tra từ cấp component. Giả thuyết ở đây là người đọc nhận ra nút lưu và thảo luận dễ hơn khi chúng ở vị trí cố định, còn nội dung từng bài có nhịp riêng. Không thêm lượng thích, lượt xem hay mô phỏng thuật toán.
- [Airbnb](https://www.airbnb.com/help/article/1236) cho phép gom cảm hứng để quay lại, nhưng danh sách lưu vẫn cần bước xếp lịch. [Wanderlog](https://wanderlog.com/blog/2024/09/02/best-travel-planner-apps-for-each-type-of-traveler/) gợi ý tổ chức theo hành trình, có nguy cơ dày thao tác với người chỉ muốn xem ảnh. [Polarsteps](https://support.polarsteps.com/hc/en-us/articles/24267021915538-I-want-to-write-something-about-my-trip-How-do-I-add-text-to-my-steps) nối lời kể với từng chặng. TripMate đưa ảnh điểm dừng vào cẩm nang và giữ nhật ký riêng. Chỉ xuất bản qua bước duyệt trường được phép.
- Người tìm cảm hứng có đường vào cẩm nang ngay trong feed. Người mới tìm theo điểm đến, người lưu để sau có Saved, người lập kế hoạch xem số hoạt động mỗi ngày. Người đi đường thấy điểm tiếp theo, trưởng nhóm vẫn có chia chi phí và xử lý xung đột. Người ghi nhật ký phân biệt ảnh minh họa với ảnh mình tải lên. Tác giả quay về bản nháp cả khi mới gắn ảnh hay địa điểm.

## Hệ thống giao diện và tương tác

Bảng màu, logo và kiểu chữ nền giữ nguyên. Quy tắc mới nằm trong field-notes.css, travel.css và glassMaterial.ts. Cả hai theme dùng ink, accent-ink, hairline, panel-solid và caption chung. Tên cẩm nang dùng 1.8–3.6 rem, chiều cao dòng 1.1, giới hạn phần giới thiệu 58ch. Ghi chú giữ xuống dòng, rộng tối đa 62ch và cách dòng 1.65. Ảnh minh họa ưu tiên nét mặt, cảnh và điểm dừng trong giới hạn crop của object-fit. Không có phát hiện khuôn mặt tự động.

| Vùng | Lựa chọn và lý do |
|---|---|
| Community | Tác giả, quyền xem, địa điểm, nội dung rồi mới đến thao tác. Với màn rộng dùng cột cẩm nang có một ảnh chính. Ở màn nhỏ đưa dải ảnh cuộn ngang sau bài thứ hai ở Dành cho bạn. Giữ luồng Đang theo dõi tập trung vào người dùng chọn. |
| Tạo bài | Chọn một trong ba chế độ, tên rút gọn dưới 540 px. Nút cao ít nhất 44 px. Giữ hàng chọn khi cuộn và trả lại chiều cao cho vùng nhập ở màn thấp đến 480 px. Đóng khi có thay đổi cho phép giữ nháp. Trạng thái đang ghi khóa thao tác lặp. |
| Thảo luận và ảnh | Mở bài từ ảnh. Tách vùng đọc bình luận khỏi chỗ nhập. Lưu và chia sẻ cạnh bài. Follow cạnh tác giả. Dùng menu cho thao tác ít dùng, xác nhận xóa trên nền đặc, ưu tiên tiêu điểm hủy. Không có Undo giả. |
| Khám phá | Dưới 380 px, ô tìm và điểm đến thành hai hàng. Giữ bộ lọc theo chiều ngang. Bìa có khoảng sáng trước vùng tiêu đề, độ cao phụ thuộc nội dung. |
| Living Guide | Dưới 900 px đưa ảnh lên trước. Nguồn, phiên bản, ngày, chi phí và hành động dùng làm chuyến đi trước danh sách ngày. Mỗi điểm đã biết liên kết đến trang thật. Hộp sao chép dùng chung giữa bài và guide, giữ operation ID, phiên bản và ngày tùy chọn. |
| Planner | Danh sách ngày có số hoạt động. Tên nút gồm giờ và tên điểm. Duy trì bảng chi tiết trên màn rộng và sheet khi hẹp. Bảo toàn nháp và đối chiếu revision khi có 409. |
| Today và chi phí | Vạch tiến độ theo điểm ghé bổ sung cho trạng thái chữ. Sau ghi nhận có đường vào kỷ niệm. Sheet chi phí đưa focus tới số tiền sau khi hiện. Các chi tiết ít dùng nằm sau phần mở rộng. |
| Profile và Memories | Bìa album cho nhiều chuyến, chuyển sang nhật ký một cột khi đọc một chuyến. Có ngày, nhãn riêng tư, liên kết nơi chốn và ghi chú. Chú thích ảnh địa điểm nằm ngoài ảnh để không lẫn với ảnh cá nhân. |
| Navigation và thông báo | Điều hướng chính cố định, chọn nhiều mới hiện thanh thao tác Saved. Màn rộng có drawer giữ ngữ cảnh, màn nhỏ có trang riêng. Chuẩn bị module trên focus hoặc hover chuông, không gọi API sớm. Không dùng kính cho thông báo hay xác nhận. |
| Trạng thái | Phân biệt tải, lỗi có thử lại, rỗng và bị từ chối quyền. Nút bị khóa khi đang ghi. Kiểm thử riêng gửi lại sau mất phản hồi. Bộ chọn popover đóng khi bấm ngoài, Escape trả focus và phím mũi tên duyệt tùy chọn. |

## Vật liệu và chuyển động

Đối chiếu [One More Think](https://liquidglass.onemorethink.dev/), [lịch sử](https://liquidglass.onemorethink.dev/changelog), [nguồn 7780238](https://github.com/bilalgursen/liquid-glass/tree/7780238/src/components/liquid-glass) và [backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter). Mốc registry 3.4.8, UI SDK beta.13, MIT. Đọc source-audit.json cùng LICENSE. Trong 38 đường dẫn tham chiếu, 13 khớp sau trim, 24 có điều chỉnh và glass-counter.tsx không có trong bản cục bộ. Hash rỗng ở dòng đó biểu diễn tệp vắng. Không thay engine trong vòng này. Khi cập nhật cần so sánh từng hash, rà import, lifecycle, snapshot, cleanup, thử sáu nền rồi đo lại trước khi nhận upstream.

Bề mặt kính lấy mẫu màu nền đã chụp. Mô hình bezel uốn tọa độ gần rìa, bendDepth .38, refraction .86 và zoom 1.012. Fresnel .7, mirror .78, reflection .72, caustic .42, saturation 1.12. Ánh sáng con trỏ thay đổi theo vị trí. Tắt swell và pull để không kéo lệch nút. Giảm tách màu .08 xuống .055, frostMix .65 xuống .59 và frostEdge .34 xuống .29 để cảnh bớt trắng ở cạnh. Saved có tint .29 hoặc .35 theo theme, rim .36. Today dùng tint .49, blur 5 và rim .32. Đây là mô phỏng bằng shader và trộn mẫu, không phải tán xạ vật lý, dò tia hay hiệu ứng native.

Chỉ cho một bề mặt trong vùng nhìn chạy WebGL2, loại dialog, Safari theo nhận diện trình duyệt, thiết bị trỏ thô, ít lõi hoặc bộ nhớ thấp, giảm chuyển động hay giảm trong suốt. CSS trên ảnh dùng lớp màu tối và biên nhẹ để bảo toàn chữ. Safari, Android và iPhone cần thử lại trên máy thật, nhất là thay đổi thanh địa chỉ, bàn phím, xoay màn hình, safe area, nhiệt và khôi phục GPU. Không dùng kết quả WebKit Windows thay thế.

Drawer đi vào từ cạnh trong 184 ms. Sheet và hộp thoại đi vào trong 166 ms theo cubic-bezier(.2,.74,.26,1). Trạng thái chọn đổi màu trong 140–160 ms. Tôn trọng Reduced Motion. Không dùng morph khi nội dung chưa sẵn sàng, spring trên thao tác xóa, hoặc cử chỉ vuốt cạnh tranh với cuộn lịch trình. Dãy PNG đóng băng animation thật tại 0, 25, 50, 75, 100% bằng Web Animations, tách khỏi đo rAF tự do. Log từng bước và thời lượng nằm trong tests.

## Windows

Giải nén vào đường dẫn ngắn, mở index.html để xem ngoại tuyến. Để chạy mã, vào source bằng PowerShell 7 với Git, Node 24, npm, Java 21 và Edge. Cài phụ thuộc cần mạng. Chạy npm.cmd ci rồi npm.cmd --prefix firebase ci. Dùng npx.cmd playwright-core install firefox webkit và Chrome đã cài cho kiểm tra bổ sung.

1. Chạy firebase/node_modules/.bin/firebase.cmd emulators:start --config firebase/firebase.json --only auth,firestore --project demo-tripmate-foundation
2. Trong các terminal kế tiếp chạy . ./scripts/travel-local.ps1 rồi tạo dữ liệu một lần bằng node --experimental-strip-types scripts/seed-beta2-demo.mjs > .local/refine/demo.json. Giữ tệp tài khoản cục bộ.
3. Chạy node --experimental-strip-types scripts/serve-beta2-demo-api.mjs và ở terminal khác chạy npm.cmd --workspace apps/web run dev -- --host 127.0.0.1 --port 4173 --strictPort
4. Mở http://127.0.0.1:4173 và /optics.html. Xem tests/commands.txt trong gói bàn giao. Chạy hành trình có ghi sau các kiểm tra chỉ đọc. Dừng máy chủ trước nhóm emulators:exec.
5. Dùng tests, evidence và manifest.json để đối chiếu. Không dùng tài khoản thật. Thời gian tương đối, ngày theo múi giờ, ảnh động và ID lần tạo có thể khác.

Không sửa backend hay quyền, không push, không triển khai hoặc bật dịch vụ tính phí. NOT VERIFIED ON PHYSICAL IPHONE.
