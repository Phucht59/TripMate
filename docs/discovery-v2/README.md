# Khám phá DISC-2 trên máy

Trong thư mục gốc TripMate, mở PowerShell 7 rồi chạy một lệnh.

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples -Selective
```

Dùng Node 24, JDK 21, Edge và các gói đã cài trong dự án. Tác vụ tạo Firebase giả lập, dựng web riêng trong `src/.local`, đăng nhập tài khoản mẫu và mở trình đọc, người đăng và quản trị. Không đưa khóa hay mật khẩu cá nhân vào bản này. Đóng cả ba cửa sổ khi xong. Với `-Nine` chỉ có cửa sổ người đọc. Có thể dừng tiến trình bằng Ctrl+C trong cửa sổ PowerShell khởi chạy. Chỉ chạy một bản thử mỗi lần vì dùng chung các cổng cục bộ.

| Muốn thử | Tham số thay sau tên tệp |
|---|---|
| Chín nơi, không bài cộng đồng, 28 ý tưởng có nguồn | `-Nine` |
| Chỉ chín thẻ gốc | `-Nine -GridOnly` |
| Nhiều bài mô phỏng và cẩm nang, thử hai trang và làm mới | `-Supply -Economy` |
| Ví dụ có ảnh, bình luận, quản trị và nhận dạng cục bộ | `-Examples` |
| Không dùng mô hình ngữ nghĩa | `-Examples -Economy` |
| Ưu tiên bài ít chữ và album cần chọn bìa | `-Examples -Selective` |
| Biên tập gói riêng khi đang xem | `-Nine -Draft` |
| Cấu hình khám phá trước DISC-2 | `-Legacy -Examples` |

Nếu môi trường mô hình cục bộ chưa cài, bản thử không tự mua hoặc gọi mô hình ngoài. Đừng tính ảnh mô phỏng thành nội dung chính thức. Đường dẫn trực tiếp chỉ dùng trong phiên đang mở. Dữ liệu bài, chuyến và tài khoản thử biến mất khi tắt môi trường. Tệp nháp biên tập riêng trong `.local` vẫn còn.

## Xem theo thứ tự

1. [Hai phiên từ lưới đến lịch](UX.md) ghi lại các bước trên 390 px và 1440 px, có so sánh hai bố cục.
2. [Kho nội dung và quy trình duyệt](CONTENT.md), [đủ 28 mục](inventory.json) và [xem thử hai kích thước](editor/preview.png).
3. [Cách chọn và làm mới](RANKING.md), [tải và chi phí](COST.md), [kết quả kiểm thử](QA.md), [đối chiếu R/K/D2](TRACE.md), [quay lui](ROLLBACK.md) và [bàn giao](HANDOFF.md).

Đây là bản thử tách khỏi tên miền thật. Không phát hành, không đẩy GitHub, không thay đổi quyền người dùng thật.
