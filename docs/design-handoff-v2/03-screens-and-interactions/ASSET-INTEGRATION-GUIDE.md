# Hướng dẫn Ghép Tài sản Gốc (Brand Logo, Icons & Fonts)

Bắt buộc dùng tài sản gốc trong `05-approved-brand-assets/` cho React Web (và tái sử dụng cho Android VectorDrawable / iOS Asset Catalog sau này):

1. **Logo TripMate (`05-approved-brand-assets/brand/mark.svg`):**
   - Render dạng inline React SVG component `<TripMateMark />`: path chính dùng `currentColor` (`#F5F6F8` trên Dark Mode, `#1F2430` trên Light Mode), mũi tên nhấn khóa cứng `#F47763`.
   - `approved-app-icon.png` và `approved-mark.png` dùng cho favicon, Apple Touch Icon và PWA manifest.
   - Wordmark `TripMate` dùng font `AfterglowSans` (700, tracking `-0.02em`).

2. **Ánh xạ Bộ 14 Icon SVG Gốc (`05-approved-brand-assets/icons/`):**
   - `#1 Cộng đồng`: `community.svg` / `selected/community.svg` (**khóa cứng đồng nhất trên cả Desktop & Mobile**).
   - `#2 Hôm nay`: `home.svg` / `selected/home.svg` (hoặc icon lịch đồng bộ nét `1.75px`).
   - `#3 Khám phá`: `explore.svg` / `selected/explore.svg`.
   - `#4 Chuyến đi`: `journey.svg` / `selected/journey.svg`.
   - `#5 Đã lưu`: `bookmark.svg` / `selected/bookmark.svg`.
   - `#6 Tin nhắn`: `message.svg` · `#8 Tạo`: `compose.svg` · Địa điểm: `pin.svg` · Fork/Lịch trình: `route.svg` · Tìm kiếm: `search.svg` · Ảnh: `photo.svg` · Gợi ý: `bulb.svg` · Sao: `star.svg` · Đóng: `close.svg`.
   - Các icon hệ thống bổ sung (Thông báo chuông, Hồ sơ, Khóa riêng tư, Đóng/Mở sidebar) dùng `lucide-react` đồng bộ `strokeWidth={1.75}` và kích thước `20px–22px`.

3. **Kho Ảnh Catalog Việt Nam (`assets/v71/`):**
   Di chuyển các tệp `.webp` hợp lệ (`da-lat`, `ha-long`, `hoi-an`, `hoi-an-evening`, `son-tra` và bản `-thumb`) cùng `CREDITS.txt` sang `apps/web/public/assets/catalog/`.
