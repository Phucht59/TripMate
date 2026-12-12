# Screen Index & React Route Map (23 PNGs)

## 1. Cấu trúc Route React SPA (`React Router` / `TanStack Router`)

- **Route mặc định sau đăng nhập (`/`):** chuyển trực tiếp tới `/community` (**Cộng đồng** — ưu tiên #1).
- **Thứ tự Sidebar trái trên Desktop (10 mục cố định):**
  1. `Cộng đồng` (`/community`)
  2. `Hôm nay` (`/today`)
  3. `Khám phá` (`/explore`)
  4. `Chuyến đi` (`/trips`)
  5. `Đã lưu` (`/saved`)
  6. `Tin nhắn` (`/inbox`)
  7. `Thông báo` (Liquid Glass Slide-out Drawer trên Desktop / `/notifications` trên Mobile)
  8. `Tạo` (Popover chọn: Viết bài / Tạo chuyến đi / Tạo Living Guide)
  9. `Hồ sơ` (`/profile`)
  10. `Xem thêm` (`/settings`, đổi Dark/Light, Đăng xuất)
- **Thứ tự Floating Bottom Capsule trên Mobile (5 mục cố định):** `Cộng đồng` · `Hôm nay` · `Khám phá` · `Chuyến đi` · `Đã lưu`. Top Utility Bar gọn chứa `+`, `Tin nhắn`, `Thông báo`, `Avatar Hồ sơ`.
- **Loại bỏ hoàn toàn** khối Account Profile trùng lặp ở góc trên bên phải.

## 2. Danh mục đầy đủ 23 Ảnh UI (`06-ui-screens-png/`)

### A. Desktop Dark Mode (12 màn hình chính)
| Tệp PNG | Màn hình | Module | Ghi chú kỹ thuật & Override bắt buộc |
| :--- | :--- | :--- | :--- |
| `desktop-dark/01_Desktop_Community_Default_Dark.png` | Cộng đồng (Mặc định) | M11, M04, M05 | **Chuẩn Sidebar mở rộng** (`Cộng đồng` #1, nút đóng/mở sidebar, không có Profile góc trên phải). Gồm bài Text-only + chip Place + bài chia sẻ Trip. |
| `desktop-dark/02_Desktop_Today_Active_Dark.png` | Hôm nay (Đang đi) | M09, M17, M19 | **Override khi code:** Áp dụng đúng Sidebar ảnh `01` (`Cộng đồng` #1, `Hôm nay` #2, có nút đóng/mở) và **bỏ khối Account Profile góc trên phải**, đẩy `Checklist hôm nay` lên đầu cột phải. |
| `desktop-dark/03_Desktop_Explore_2Axis_Dark.png` | Khám phá (Lọc 2 trục) | M03, M05 | Chuẩn lọc 2 trục (`Mọi điểm đến ▾` tách khỏi hàng chip gu cố định) + Hero Living Guide Tầng 2 + Điểm đến xu hướng. |
| `desktop-dark/04_Desktop_Place_Detail_Dark.png` | Chi tiết Địa điểm | M04, M11, M05 | Mở từ bài viết (`← Quay lại bài viết`), nhãn nguồn cập nhật, trường thiếu ghi `"Chưa có thông tin"`, nối ngược Bài viết & Living Guide. |
| `desktop-dark/05_Desktop_Trips_Planner_2Tier_Dark.png` | Chuyến đi — Planner 2 tầng | M07, M08, M18 | **Override khi code:** Khóa thứ tự icon Sidebar thu gọn (`Cộng đồng` #1, `Hôm nay` #2, `Khám phá` #3, `Chuyến đi` #4) kèm nút mở rộng ở đầu rail như ảnh `15`. |
| `desktop-dark/06_Desktop_Trips_Expense_Split_Dark.png` | Chuyến đi — Chi phí & Cân đối | M19, M18 | Sidebar thu gọn, 3 thẻ tổng quan nhẹ, dòng `Chỉ mình tôi` có khóa, bảng `Cân đối nhóm tối giản` có nút `Đã tất toán`. Solo tự ẩn phần chia nhóm. |
| `desktop-dark/07_Desktop_Saved_Collections_Dark.png` | Đã lưu & Chọn nhiều | M06 | **Override khi code:** Dùng thứ tự Sidebar ảnh `01` (`Cộng đồng` #1, `Hôm nay` #2, có nút đóng/mở). Giữ thanh Liquid Glass `Select Mode` nổi đáy. |
| `desktop-dark/08_Desktop_Inbox_3Pane_Dark.png` | Tin nhắn (3 cột) | M13, M10, M18 | Sidebar thu gọn chuẩn, tab `Chính / Tin nhắn chờ`, thẻ đính kèm Place & Trip kiểm quyền, cột Info đóng/mở bên phải. |
| `desktop-dark/09_Desktop_Profile_Memories_Dark.png` | Hồ sơ, Kỷ niệm & Dấu chân | M02, M17, M05 | Gu du lịch, thanh Dấu chân hành trình, tab `Riêng tư` chỉ chủ tài khoản thấy, nút 1 chạm `Biến thành Living Guide`. |
| `desktop-dark/10_Desktop_Auth_OTP_Dark.png` | Xác thực Email & OTP | M01 | Split-screen tối giản, 6 ô OTP tách biệt, hiển thị `auth@heytripmate.me` và countdown từ server. |
| `desktop-dark/11_Desktop_Settings_Privacy_Dark.png` | Cài đặt & Quyền riêng tư | M16 | 2 cột phân nhóm, chuyển `Tối / Sáng / Theo hệ thống`, stepper xóa tài khoản (`requested → processing → completed`). |
| `desktop-dark/12_Desktop_Viewer_RBAC_Revoked_Dark.png` | Chế độ Viewer & Thu hồi quyền | M10, M18, J07 | Nhãn `Chỉ xem (Viewer)`, khóa nút chỉnh sửa, dòng Tombstone không lộ ảnh/tên riêng, màn bảo vệ khi link hết hạn/thu hồi. |

### B. Desktop Popups & Overlays (5 bề mặt tương tác lõi)
| Tệp PNG | Popup / Overlay | Module | Ghi chú triển khai |
| :--- | :--- | :--- | :--- |
| `desktop-popups/13_Popup_Post_Composer_Dark.png` | Tạo bài viết mới | M11, M07, M04 | 3 chế độ (`Trạng thái` / `Ảnh & Trải nghiệm` / `Chia sẻ chuyến đi`), Audience, preview thẻ Trip tự ẩn ghi chú riêng, tải ảnh tùy chọn WebP. |
| `desktop-popups/14_Popup_Post_Detail_2Col_Dark.png` | Chi tiết bài viết (2 cột) | M11, M04 | Trái: Ảnh + thanh Địa điểm & `Dùng làm chuyến đi`; Phải: Thảo luận hỗ trợ gắn chip địa điểm inline. |
| `desktop-popups/15_Popup_Notifications_CollapsedNav_Dark.png` | Ngăn trượt Thông báo | M14, M10 | **Chuẩn Sidebar thu gọn có nút mở rộng.** `Chưa đọc / Tất cả`, nút `Chấp nhận` lời mời inline, dòng trung tính khi bị thu hồi. |
| `desktop-popups/16_Popup_Share_LivingGuide_Allowlist_Dark.png` | Chia sẻ & Xuất bản Guide | M15, M05, M10 | Tách 3 đường chia sẻ; hiển thị song song Bản xem trước công khai (`4/4 tiêu chí` Tầng 2) và Bộ lọc Server Allowlist. |
| `desktop-popups/17_Popup_Revision_Conflict_409_Dark.png` | Xung đột Revision 409 | M08, M18 | So sánh song song bản máy chủ (`#9`) với bản nháp chưa lưu; cho phép chọn rebase an toàn. |

### C. Desktop Light Mode (2 màn chuẩn sáng)
- `desktop-light/18_Desktop_Community_Default_Light.png` — Cộng đồng Porcelain Light
- `desktop-light/19_Desktop_Trips_Planner_2Tier_Light.png` — Planner 2 tầng Porcelain Light

### D. Mobile — iPhone App & Safari Web (4 màn dọc `9:16`)
- `mobile-iphone/20_Mobile_Community_Default_Dark.png` — **Override icon:** Dùng đúng `community.svg` cho tab `Cộng đồng` ở Bottom Capsule.
- `mobile-iphone/21_Mobile_Today_OneHanded_Dark.png` — Hôm nay thao tác 1 tay (đồng nhất `community.svg`).
- `mobile-iphone/22_Mobile_Explore_2Axis_Dark.png` — Khám phá lọc 2 trục Mobile.
- `mobile-iphone/23_Mobile_Trips_Expense_QuickSheet_Dark.png` — Tab Chi phí & Bottom Sheet Ghi chi tiêu nhanh 3 giây.
