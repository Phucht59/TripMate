# M6.1 · Đọc và điều hướng

[Tiến độ chung](../PROGRESS-M12.md) · [Mục tiêu](../MASTER-M6.1-M12.md) · [Quyền ảnh kế thừa](../m6/SOURCES.md)

Đối chứng 55691f2f với công cụ đo từ 6229958a. Thay đổi chính c6099d72, kiểm tra đọc và tương tác lại trên 96cb01fd. Dùng cùng kịch bản seed, ID thử tự sinh. Ma trận và các hồi quy M6 chạy ở những lượt riêng trong lúc phát triển, không cộng thành một lượt. Mục tiêu là chất lượng nội bộ, chưa có phê duyệt thẩm mỹ hay phát hành.

## Cách chạy

Từ gốc repo, Node 24, PowerShell 7, Edge. Dữ liệu dùng một lần. Lệnh tạo Auth, Firestore và kho ảnh mô phỏng. Dừng bằng cách đóng hai cửa sổ nếu chạy preview tương tác.

```powershell
foreach ($case in 'reader','gestures') {
  $env:TRIPMATE_NEXT=$case
  pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
  if($LASTEXITCODE){throw $case}
}
Remove-Item Env:TRIPMATE_NEXT
foreach ($case in 'recovery','routes','journey','density','matrix') {
  pwsh -NoProfile -File .\src\scripts\preview-m6.ps1 -Case $case
  if($LASTEXITCODE){throw $case}
}
```

[Trước](before/report.json) · [Sau](after/report.json) · [Bàn phím, chạm giả lập và hai phiên](gestures/report.json) · [29 khung](matrix/report.json)

| Yêu cầu | Thao tác và quyết định | Trước và sau | Kiểm tra |
|---|---|---|---|
| M6.1-U01 | /explore, Bãi Sao. Ghim dưới Lưu có opacity 0 và tabIndex 0. Đổi sang nút địa danh 44 px ngoài ảnh. Vẫn một lần bấm để xem bản đồ. | [Trước](before/hit-390.png) · [Sau](after/hit-390.png) · [Bản đồ](gestures/map.png) | reader tại 390, 1440, 1528 px. gestures thử Tab, Space, Enter, hover, giữ chạm khi tải ảnh và Back |
| M6.1-U02 | /places/ha-long. PlaceChapters lấy ID từ các chương được phép xem thay cho hai danh sách lệch thứ tự. Đo chiều cao thanh, chừa 14 px, ưu tiên đích lúc hết trang. | [Trước](before/reviews-1440.png) · [Sau](after/reviews-1440.png) · [Gỡ bài](gestures/removed.png) | reader kiểm vị trí và focus ở 390, 768, 1440, 1528. gestures chọn cả hai chiều, cuộn tay, đổi khung và mất chương |
| M6.1-U03 | /explore. Bìa laptop rộng 834 cao 300 thay cho 926 × 294. Dời trọng tâm về phía mặt nước, giới hạn vùng tối quanh chữ. | [Trước](before/grid-1528.png) · [Sau](after/grid-1528.png) | Ảnh gốc 800 × 533, tỷ lệ chiều cao giữ được tăng từ khoảng 48% lên 54% |
| M6.1-U04 | Câu dẫn từ ghi chú đã kiểm tra. Đổi bài Đà Lạt sang đi bộ ven hồ, giữ lưới theo thứ tự DOM. | [Trước](before/grid-1440.png) · [Sau](after/grid-1440.png) | reader, gestures. Chưa tối ưu nhịp bài có tác giả của M7 |
| M6.1-U05 | Gộp tìm kiếm, bản đồ, bộ lọc trên màn nhỏ. Bảng chọn riêng. Tablet có ảnh ngang với ba bài phía dưới. | [320 trước](before/grid-320.png) · [320 sau](after/grid-320.png) · [768 trước](before/grid-768.png) · [768 sau](after/grid-768.png) | 390 px bìa từ y=232 lên 182, lưới từ 585 lên 535. 320 px bìa từ 280 lên 182. Không tràn ngang ở tám khung. Tablet phải cuộn xa hơn để tới lưới |
| M6.1-U06 | Tách loại nội dung khỏi số bộ lọc phụ. Khi chỉ có một gợi ý, đặt ảnh bên cạnh đoạn nguồn trên màn rộng. | [Trước](before/kayak-1440.png) · [Sau](after/kayak-1440.png) | [recovery](recovery.json), filters, M6.2 bổ sung điều kiện đã hiểu |
| M6.1-U07 | /places/ha-long. Chú thích toàn cảnh, cỡ chữ, hàng thao tác. | [Trước](before/place-390.png) · [Sau](after/place-390.png) | Giữ khung 358 × 239 và 703 × 469 tại 390 và 1440 |
| M6.1-U08 | /places/ha-long. Ảnh món đứng giữ tỷ lệ, ảnh trải nghiệm dùng srcset và tách phạm vi khỏi nút mở. | [Trước](before/experiences-390.png) · [Sau](after/experiences-390.png) | reader, xem lại thủ công |
| M6.1-U09 | Album có dải ảnh gần ảnh hiện tại, phóng theo vị trí chạm. Tách ảnh biên tập khỏi ảnh bài. | [Trước](before/album-390.png) · [Sau](after/album-390.png) | [density](density.json), [recovery](recovery.json). 105 ảnh là các bài tại nơi. Cần kiểm riêng xung đột vuốt khi phóng |
| M6.1-U10 | Đưa Trước khi đi sát trải nghiệm khi ít đóng góp, mở form khi chọn Viết đánh giá. | [Trước](before/reviews-390.png) · [Sau](after/reviews-390.png) | [routes](routes.json) nhập, tải lại, sửa. [journey](journey.json) hỏi, trả lời, đổi người đọc |
| M6.1-U11 | /places/hoi-an?note=buoi-sang. Dùng một hàng ảnh và đoạn nguồn, giới thiệu là gợi ý ăn sáng. | [Trước](before/cao-1440.png) · [Sau](after/cao-1440.png) | reader, routes và truy cập sâu bằng bàn phím |

Không thay quyền hay chuyển đổi dữ liệu ở M6.1. Đọc tệp density.json cho lượt gọi, tải ảnh và dịch chuyển khi mở trang. Chưa có phân vị ngoài thực địa. Có thể dựng lại web và API từ 55691f2f trong thư mục khác để so sánh. Giữ các phiên bản dữ liệu và chỉ mục đang dùng. Chưa thử người dùng thật, máy vật lý hoặc trình đọc màn hình trong đợt này.

## U09 · Ảnh hỏng giữa lúc vuốt

Từ 55edeb90, màn 320 × 700, chữ 200%. Chặn ảnh thuyền thứ ba của Hạ Long. Khi ảnh bìa dùng chung trạng thái chọn với album, lỗi tải làm album [nhảy về đầu](album/before.png). Đã tách lựa chọn, chỉ thay bìa khi ảnh tại địa điểm đã tải thành công. Sau thay đổi, giữ nguyên [3 / 4, có Thử lại](album/retry.png), [phục hồi](album/restored.png) rồi đóng về đúng bìa. Không thay dữ liệu. Có thể lùi riêng thay đổi ở PlaceChapters và Explore.

[Đo trên Edge](album/report.json) dùng CDP mô phỏng cảm ứng. [Một ảnh](album/count-1.png), [hai ảnh](album/count-2.png), [ảnh dọc](album/portrait.png), [kéo khi phóng](album/pan.png). Vuốt ngang đi một ảnh, vuốt dọc và hủy không đổi. Chạm lệch tâm phóng đúng phía và kéo từ 452 về 0 px. Phím mũi tên không đổi ảnh khi phóng. Escape trả focus. Tái hiện bằng TRIPMATE_NEXT=album, TRIPMATE_STAGE=fixed và preview-m5.ps1 -Smoke. Tách khỏi ca 105 ảnh bài đăng trong density.

## Bổ sung ở lượt liên mốc

- [U02](../m12/journeys/chapters-review.json) với sáu chương, thu hồi cả ba cẩm nang, quay lại từ liên kết sâu và đổi kích thước. Mục lục và phần đọc cùng dựa trên danh sách hiện hành. Giữ chương người dùng đang xem khi có thể, chuyển focus tới chương còn đọc được khi chương cũ bị gỡ.
- [U09 trước](../m12/journeys/single-before.png) và [sau](../m12/journeys/single-after.png). Hỏa Lò chỉ có một ảnh. Bỏ chú thích trùng tên, giữ tác giả, giấy phép và văn bản thay thế. [Kiểm vuốt khi phóng](album/report.json), [khôi phục sau lỗi](../m12/journeys/explore.json).
- Chạy lại bằng [check-m12-journeys.ps1](../../../../src/scripts/check-m12-journeys.ps1) với các ca chapters-review, solo-review, explore-density, explore-matrix. Đây là các kiểm tra nội bộ. [Mốc phát hành trước đó](../m6.2/production.md) có phạm vi riêng.
