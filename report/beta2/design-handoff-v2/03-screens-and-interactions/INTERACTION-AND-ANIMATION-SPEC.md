# Đặc tả Tương tác, Liquid Glass (shadcn) & Chuyển động

## 1. Tích hợp Thư viện Liquid Glass cho React Web
- Cài đặt chính thức:
  `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json`
- Bọc component vừa cài thành 1 wrapper duy nhất `apps/web/src/components/tripmate/LiquidGlassSurface.tsx` hỗ trợ 5 preset (`nav-pill`, `segmented-bar`, `floating-dock`, `modal-surface`, `inspector-panel`) đọc trực tiếp CSS variables từ `tokens.web.css`.
- **Fallback an toàn:** Kiểm tra WebGL2 context + media query `prefers-reduced-motion` / `prefers-reduced-transparency` và giới hạn số lượng surface WebGL2 đồng thời trên viewport để đảm bảo Safari Desktop/iOS chạy mượt 60fps không nóng máy; khi vượt ngưỡng hoặc trình duyệt không hỗ trợ, tự động chuyển sang class `.tm-glass-fallback`.

## 2. Điều hướng đóng/mở (Collapsible Adaptive Sidebar)
- Desktop (`>= 1280px`): Mở rộng `240px`, có nút thu gọn ở cạnh phải header logo.
- Desktop thu gọn (`72px`): Khi bấm nút thu gọn, trong dải `1024–1279px`, hoặc khi mở `Trips Planner`, `Chi phí`, `Inbox 3-pane`, `Notification Drawer`.
- Hover icon lúc thu gọn hiện tooltip Liquid Glass sau `200ms`. Transition `220ms cubic-bezier(0.22, 1, 0.36, 1)` mượt, không làm unmount route con.

## 3. Lọc 2 trục trên `Khám phá` & Liên kết Cộng đồng → Địa điểm / Trip
- `Mọi điểm đến ▾` mở popover tìm nhanh theo vùng (*Xu hướng / Miền Bắc / Miền Trung / Miền Nam / Quốc tế*); chọn xong cập nhật nhãn nút kèm nút `×`.
- Bấm chip `Place` trong bài viết (Text-only, Ảnh, hoặc Bình luận) mở `/places/:placeId` kèm state `fromPostId` để nút `← Quay lại bài viết` khôi phục đúng vị trí cuộn.
- Bấm `Dùng làm chuyến đi` mở sheet chọn ngày (hoặc `"Chưa chốt ngày"`) → gọi `POST /v1/trips/copy` kèm `operationId` → chuyển sang Trip mới khi nhận `confirmed receipt`.

## 4. Ghi chi tiêu nhanh 3 giây & Bàn phím / Focus
- Mở từ Tab Chi phí hoặc thanh gợi ý trượt nhẹ sau khi bấm `Đã ghé` ở `Hôm nay`: chỉ cần nhập Số tiền + chọn 1 trong 6 hạng mục là lưu được ngay. Solo trip tự ẩn `Người trả` và `Chia`.
- Mọi modal hỗ trợ phím `Esc` (riêng `Post Composer` có nháp hỏi xác nhận `Lưu nháp / Hủy bỏ`), focus trap chuẩn ARIA và trả focus về nút kích hoạt khi đóng.
