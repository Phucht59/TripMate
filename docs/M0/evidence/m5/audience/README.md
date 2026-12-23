# Ai có thể xem · M24

Cộng đồng → Bạn vừa đi đâu? → chọn người xem bài viết. Màn 29.01 theo [danh mục](../../../frames.csv). Ngày 23/12/2026, Windows và Playwright, tài khoản thử của nhóm Hội An. Chạy trong src bằng `./scripts/check-m1.ps1 -Case audience`.

Khi người viết dùng bàn phím, có hai trạng thái khác nhau. Dấu tích và chữ đậm cho biết ai đang được chọn. Viền bao quanh mục sẽ nhận phím Enter. Escape chỉ đóng danh sách, giữ đối tượng trước đó và trả focus về nút mở.

## Phát hiện qua ảnh

[Kiểm tra đầu tiên](initial.json) cho qua sai số 1 px tại 568 × 320. [Ảnh](before-edge-short.png) cho thấy viền bị cắt. Bổ sung 568 × 240 và kiểm khoảng trống, vùng bấm và viền. Ở chiều cao 240 px, End vẫn chọn hàng cuối nhưng hàng đó nằm hẳn ngoài khung. Nhấn Enter lúc này có thể chọn nhóm dù chỉ nhìn thấy hai mục khác. Ca kiểm không đăng bài.

| 568 × 240 | Trước sửa | Sau sửa giữ focus, d72f2eee |
|---|---|---|
| Edge | [Mất hàng cuối](before-edge-tiny.png) | [Nhóm ở trong khung](focus-edge-tiny.png) |
| Chrome | [Trước](before-chrome-tiny.png) | [Sau](focus-chrome-tiny.png) |
| Firefox | [Trước](before-firefox-tiny.png) | [Sau](focus-firefox-tiny.png) |
| WebKit | [Trước](before-webkit-tiny.png) | [Sau](focus-webkit-tiny.png) |

[Trước](before-result.json) · [Sau](focus-result.json). Với cả hai chế độ chuyển động của bốn trình duyệt, mép hàng cuối từ vượt 77 px thành còn 4 px. Home lên đầu, End xuống cuối. Viền focus nằm trong nút. Cuộn trong menu theo kích thước và focus, không cuộn nội dung soạn bài ở phép thử. Bỏ quan sát khi đóng. Đã chạy lại [32 trường hợp menu bài](menus.json) và [40 trường hợp thảo luận](discussion.json) trên cùng bản sửa dùng chung.

## Kiểm lựa chọn khi mở lại

eb9ea5a6 thêm dấu tích theo đúng trạng thái aria-pressed. Kiểm khi bắt đầu, chọn nhóm, chuyển về Chỉ mình tôi. [Lần đầu chọn nhóm](without-proxy.json) hiển thị đúng một dấu ở từng bước, nhưng WebKit có bốn lỗi kết nối. Lần đó dùng trang thử HTTPS và không cấu hình đường dẫn cùng nguồn cho kết nối Firestore. Giữ lại báo cáo lỗi. 06a531fe dùng cấu hình thử cục bộ như bộ soạn bài, bổ sung điều kiện nhận phản hồi Listen cùng nguồn thành công trên từng trình duyệt.

[Kết quả chạy lại](after-result.json) trên mã f5d976e9. Mỗi trình duyệt có 5 phản hồi 200 qua đường Listen cùng nguồn, không còn lỗi trang. Đạt 8 lượt xoay, mỗi lượt kiểm 3 trạng thái, mỗi trạng thái đúng một dấu, một nút được chọn, nhãn khớp nút mở và không tràn. Cùng lúc có thể thấy [viền trên nhóm, dấu tích ở Người theo dõi](after-edge-short.png). So sánh với [lần chưa có dấu](focus-edge-short.png). Tại [568 × 240](after-edge-tiny.png), phần ngoài vùng nhìn của menu có thể cuộn tới bằng phím.

- [Người theo dõi](original.png) → [Nhóm Hội An cuối tuần](group.png) → [Chỉ mình tôi](private.png), sau khi đóng và mở lại ở 360 × 640.
- Kiểm ở bước soạn. Ca này không kiểm quyền đọc của người nhận bài đã xuất bản hay thử dịch vụ bên ngoài giả lập.
