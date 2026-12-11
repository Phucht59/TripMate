# Quy tắc Responsive, Safe-Area & Phòng hờ Dữ liệu lớn (React Web)

## 1. Breakpoints Tailwind v4 & Chuyển đổi Bố cục
| Bề rộng | Vỏ Điều hướng | Bố cục nội dung |
| :--- | :--- | :--- |
| `320px – 599px` | Top Utility Bar + Floating Bottom Capsule (5 mục) | 1 cột dọc, Bottom Sheet cho Inspector / Quick Expense / Share; touch target >= `44×44px`. |
| `600px – 1023px` | Bottom Capsule (`max-w-[440px]` căn giữa) + Top Utility | Lưới 2 cột cho Explore/Saved; Planner chuyển tab trượt ngày + Inspector Sheet. |
| `1024px – 1279px` | **Collapsed Sidebar (`72px`)** | Cộng đồng ẩn cột gợi ý phải để giữ cột đọc `680px`; Inbox hiển thị 2 cột. |
| `1280px – 1920px+` | **Expanded Sidebar (`240px`)** (tự thu gọn ở Planner/Chi phí/Inbox/Thông báo) | Đầy đủ cột đọc + phụ; trần `max-w-[1360px]` cho Explore/Saved và `max-w-[680px]` cho Feed. |

## 2. Bảo toàn Trạng thái xuyên Breakpoint (AC-RESIZE-02)
- Mọi trạng thái đang thao tác (`Post Composer draft`, `Saved Select Mode`, `Explore query/destination/filter`, `Activity Inspector draft`) lưu trong **Zustand store** tách biệt hoàn toàn khỏi shell component.
- Kéo cửa sổ liên tục qua `1440 ↔ 1280 ↔ 1024 ↔ 1023 ↔ 390 ↔ 320px` tuyệt đối không reset form, không đóng modal đang nhập và không mất các mục đã chọn.

## 3. Safari iOS Web, Phóng chữ 200% & Dữ liệu lớn
- Thiết lập `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />` và dùng `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`.
- Danh sách cuộn luôn chừa khoảng đệm đáy `calc(96px + env(safe-area-inset-bottom))`; modal/composer dùng `100dvh` để bàn phím ảo iPhone không che nút CTA.
- Tiêu đề dài dùng `line-clamp-2`, caption dùng xem thêm sau 4 dòng; các cột `Planner / Chi phí / Inbox` có `overflow-y-auto` độc lập với sticky header; danh sách dài phân trang cursor 20 mục/lần (kèm virtualization khi > 100 mục).
- Kiểm phóng chữ trình duyệt lên `200%` tại `320px`: cụm nút hành động tự động `flex-wrap` không tràn ngang và không cắt chữ.
