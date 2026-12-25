# Xếp thử chuyến đi từ các điểm đã lưu

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

Trong Khám phá, tìm Hội An. Lưu Chùa Cầu và Hai Café. Bấm [Xếp thử](saved-plan/prompt.png) để xem [lịch nháp](saved-plan/draft.png). Có thể đổi số ngày, chuyển từng điểm vào Ý tưởng, chọn chuyến đang có hoặc quay lại. Bấm dấu × để bỏ qua gợi ý cho nơi đó trong phiên. Ở Đã lưu, bấm Chọn nhiều để tìm các nhóm trong danh sách đã tải. Vẫn có thể tự đánh dấu từng điểm.

## Quyết định cho bản thử

- Chỉ đề nghị khi có 2–20 mã địa điểm khác nhau cùng tên điểm đến và vùng trong danh mục. Trùng vùng rộng chưa đủ để xếp chung. Không dùng định vị, khoảng cách suy đoán hay lịch sử của người khác. Chưa tối ưu đường đi hoặc giờ mở cửa.
- Khám phá và Trải nghiệm liên quan dùng các dấu lưu đã xác nhận của phiên hiện tại trong kết quả đang mở. Loại kết quả chỉ khớp ghi chú, không tra toàn bộ thư viện khi cuộn. Có thể bỏ sót nơi đã lưu ở trang khác. Ở Đã lưu, chỉ hiện tối đa hai nhóm khi chưa gõ tìm kiếm hoặc tự chọn điểm.
- Mã điểm nằm trong bộ nhớ tài khoản của tab. Lịch sử điều hướng chỉ có khóa ngẫu nhiên và nơi quay lại. Giữ tối đa 12 nhóm đã mở và 20 lựa chọn bỏ qua gần nhất. Tải lại hoặc đăng xuất xóa các nhóm. Đây là giới hạn của lời mời, không thay đổi quy trình lưu biên nhận khi người dùng đã xác nhận tạo chuyến.
- Mở lịch mới kiểm lại quyền. Dừng khi đủ mã, hết trang hoặc tới ba trang mỗi danh sách, 20 mục mỗi trang. Nếu vẫn còn con trỏ mà thiếu mã, báo chưa kiểm được và khóa xác nhận. Không tự suy ra người dùng đã bỏ lưu. Cách chọn thủ công cũ vẫn dùng được.
- Dùng lại thuật toán chia ngày, mặc định chưa chốt ngày và khoảng ba điểm mỗi ngày. Lịch nháp không tạo chuyến. Khi xác nhận, giao dịch phía máy chủ kiểm lại từng dấu lưu và biên nhận cũ. Nếu một điểm không còn, người dùng quyết định có bỏ điểm đó khỏi lịch nháp hay không.

## Tái hiện

Chạy ca `itinerary` theo [hướng dẫn](README.md). Xem [kịch bản](../../src/scripts/disc/itinerary.mjs), [kiểm nhóm](../../src/apps/web/src/lib/savedRoute.test.ts) và [giới hạn phân trang](../../src/apps/web/src/lib/catalog.test.ts). Bản thử chỉ bật khi VITE_TRIPMATE_DISC là on và dự án là demo-tripmate-foundation. Để quay về luồng M12, bỏ cờ DISC và khởi động lại bản thử M12. Không cần chuyển dữ liệu, xóa dấu lưu hay xóa chuyến đã tạo.

## Kiểm thử ngày 25/12/2026

[Kết quả Edge](saved-plan/report.json) trên máy tính, tài khoản và dữ liệu thử, Auth và Firestore Emulator. Đã kiểm tra 17 khung hình, không tràn ngang. Chiều rộng 320 và 768 px tăng cỡ chữ lên 125%, 360 và 1280 px dùng giao diện tối. Có thêm 390, 1440 và 1528 × 647. Đã thử Enter, chế độ giảm chuyển động, quay lại Khám phá, Trải nghiệm liên quan và Chọn nhiều. Chưa thử điện thoại thật.

| Tình huống | Kết quả |
|---|---|
| Lưu một rồi hai điểm ở Hội An | Có lời mời sau lần hai, không yêu cầu danh sách Đã lưu. Bỏ qua rồi lưu điểm thứ ba vẫn không bị mời lại. |
| [Chữ lớn](saved-plan/library-320.png) và [giao diện tối](saved-plan/library-360.png) | Ban đầu 5/5 nhãn ảnh đè ô chọn ở 320 px. Bản sửa đầu còn cắt tên. Sau khi cho thẻ cao theo nội dung, cả 7 cỡ đều không chồng nhãn lên ô chọn hoặc mất dòng đầu. |
| [320 px](saved-plan/day-320.png), [360 px](saved-plan/day-360.png) và [laptop thấp](saved-plan/day-1528.png) | Cả ba điểm vào ngày đầu, chưa chốt ngày. Không ghi chuyến qua bất kỳ thao tác xem trước nào. |
| [Bỏ lưu ở tab thứ hai](saved-plan/removed.png) | Trước sửa nút vẫn cho gửi. Nay khóa tạo chuyến, cho bỏ Chợ Hội An, giữ Hai Café ở Ý tưởng và Chùa Cầu ở ngày 1. |
| Xác nhận và thử lại | Giao diện gửi một lần. Gọi lại API với cùng mã thao tác trả cùng mã chuyến. Đọc lại đúng hai điểm. Chọn chính chuyến đó báo hai điểm đã có, cần xác nhận thêm lần ghé khác. |
| Bỏ lưu qua API không phát tín hiệu tab | Mô phỏng thiết bị khác. Máy chủ trả 403, không có biên nhận. Giao diện đọc lại, chặn gửi tiếp. Tải lại trang báo hết phiên và không giữ các điểm cũ. |

Xem [chi phí](COST.md). Chưa đo lợi ích đối với tỷ lệ tạo chuyến thực tế.
