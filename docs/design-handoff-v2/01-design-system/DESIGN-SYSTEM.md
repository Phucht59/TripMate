# TripMate Design System — Multi-Platform Token Sync & Liquid Glass (Beta 2)

## 1. Nguyên tắc Đồng bộ 3 Nền tảng qua Design Tokens

`tokens.json` là **Single Source of Truth** đặt tại `packages/design-tokens/tokens.json` trong monorepo. Cả 3 nền tảng đọc chung cùng một bảng mã màu, độ tương phản, bo góc, spacing và nhịp typography:
- **Web (React 19 + Tailwind v4):** Map sang `tokens.web.css` (CSS Custom Properties + `@theme`).
- **Android (Kotlin + Jetpack Compose):** Map sang `TripMateTokens.android.kt` (`CompositionLocalProvider` / `MaterialTheme`).
- **iOS (Swift + SwiftUI / UIKit):** Map sang `TripMateTokens.ios.swift` (`Color` / `UIColor` dynamic provider).

## 2. Bảng màu Obsidian Dark & Porcelain Light

Màu nhấn thương hiệu khóa theo asset gốc `mark.svg` (`#F47763` Warm Coral & `#1F2430` Deep Charcoal), cân chỉnh WCAG AA (>= 4.5:1 cho chữ thường, >= 3.0:1 cho viền/control).

### A. Dark Mode — Obsidian Glass (Mặc định)
| Token | Giá trị | Mục đích |
| :--- | :--- | :--- |
| `bgCanvas` | `#0B0C10` | Nền chính toàn ứng dụng |
| `bgSidebar` | `#101218` | Nền thanh điều hướng trái |
| `surfaceBase` | `#141720` | Thẻ nội dung phẳng (Feed post, expense row, list item) |
| `surfaceElevated` | `#1B1F2A` | Ô nhập liệu, chip tĩnh, container lồng |
| `glassFill` | `rgba(26, 30, 41, 0.72)` | Bề mặt Liquid Glass (active pill, floating dock, tab bar, inspector) |
| `glassFillStrong` | `rgba(22, 25, 34, 0.88)` | Modal/Sheet nhiều chữ (Composer, Conflict 409, Allowlist) |
| `glassSpecularRim` | `rgba(255, 255, 255, 0.14)` | Viền phản sáng mỏng 1px |
| `borderSubtle` | `rgba(255, 255, 255, 0.08)` | Đường phân cách vùng tĩnh |
| `inkPrimary` | `#F5F6F8` | Chữ chính (contrast > 16:1) |
| `inkSecondary` | `#A2AAB8` | Chữ phụ, metadata |
| `inkMuted` | `#6E7685` | Placeholder, trạng thái khóa |
| `accentBrand` | `#F47763` | Nút hành động chính (CTA), mục đang chọn |
| `accentHover` | `#FF8773` | Hover CTA |
| `accentSoft` | `rgba(244, 119, 99, 0.16)` | Nền mềm cho chip/badge nhấn |
| `semanticSuccess` | `#34C77B` | Đã đồng bộ, đạt 4/4 tiêu chí Tầng 2, đã tất toán |
| `semanticWarning` | `#F5A623` | Xung đột 409, cảnh báo quota |
| `semanticDanger` | `#F05A5A` | Thu hồi quyền, xóa tài khoản, lỗi thất bại |

### B. Light Mode — Porcelain Glass (Thiết kế chủ đích cho ban ngày)
| Token | Giá trị | Mục đích |
| :--- | :--- | :--- |
| `bgCanvas` | `#F5F6F8` | Nền trắng sứ dịu mắt |
| `bgSidebar` | `rgba(255, 255, 255, 0.80)` | Thanh điều hướng trái sáng mờ |
| `surfaceBase` | `#FFFFFF` | Thẻ nội dung chính |
| `surfaceElevated` | `#EEF0F4` | Input, chip nền tĩnh |
| `glassFill` | `rgba(255, 255, 255, 0.78)` | Bề mặt Liquid Glass sáng |
| `glassFillStrong` | `rgba(255, 255, 255, 0.94)` | Modal/Sheet sáng |
| `glassSpecularRim` | `rgba(255, 255, 255, 0.85)` | Viền sáng kính trên nền sứ (kèm outer hairline `rgba(17,19,24,0.08)`) |
| `borderSubtle` | `rgba(17, 19, 24, 0.08)` | Đường phân cách vùng |
| `inkPrimary` | `#111318` | Chữ chính (contrast > 15:1) |
| `inkSecondary` | `#5E6573` | Chữ phụ, metadata |
| `inkMuted` | `#8A92A1` | Placeholder |
| `accentBrand` | `#E0563E` | Coral đậm hơn nhẹ trên nền sáng để chữ trắng đạt >= 4.5:1 |
| `accentSoft` | `rgba(224, 86, 62, 0.12)` | Nền mềm cho chip/badge nhấn |

## 3. Quy tắc Chất liệu Liquid Glass theo Nền tảng

### Web (React 19 + Tailwind CSS v4 + shadcn)
- **Thư viện chuẩn:** Cài trực tiếp qua `npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json`.
- **Chỉ áp dụng cho 5 nhóm bề mặt nổi/điều hướng:**
  1. `nav-pill`: Active Pill của Sidebar Desktop & Floating Bottom Capsule 5 mục trên Mobile.
  2. `segmented-bar`: Thanh tab phân đoạn nổi trong `Trips` (`Lịch trình / Chi phí / Kỷ niệm / Thành viên`) & bộ chọn chế độ trong `Post Composer`.
  3. `floating-dock`: `Saved Select Mode Bar`, nút nổi `Tin nhắn`, dock thông tin trên ảnh Hero `Today`.
  4. `modal-surface`: `Post Composer`, `Post Detail`, `Notifications Drawer`, `Share Allowlist`, `Conflict 409`, `Quick Expense Sheet` (tăng độ đục `glassFillStrong` để bảo đảm độ đọc chữ).
  5. `inspector-panel`: Bảng `Chi tiết hoạt động` trượt phải trong Planner & `Cân đối nhóm`.
- **Không áp dụng** WebGL2/SVG displacement lên từng bài viết/dòng chi tiêu trong danh sách cuộn dài (`Feed`, `Expense List`, `Timeline`); các item lặp dùng `surfaceBase` + `borderSubtle`.
- **Fallback bắt buộc:** Tự động hạ về CSS `backdrop-filter: blur(14px) saturate(160%)` + `glassSpecularRim` khi WebGL2 không khả dụng, trên trình duyệt di động yếu pin, hoặc khi người dùng bật `prefers-reduced-motion` / `prefers-reduced-transparency`.

### Android & iOS (Định hướng đồng bộ giai đoạn sau)
- **Android (Kotlin / Compose):** Dùng `Modifier.blur` / RenderEffect (Android 12+) kết hợp `glassFill` + viền `glassSpecularRim` 1dp, fallback translucent sạch cho thiết bị cũ hơn.
- **iOS (SwiftUI / UIKit):** Dùng native Apple Liquid Glass / `.ultraThinMaterial` & `.regularMaterial` kết hợp tint từ `TripMateTokens.ios.swift`.

## 4. Typography, Spacing & Radius
- **Font:** `Inter` cho UI & số liệu (`font-variant-numeric: tabular-nums` cho mọi cột tiền tệ), `AfterglowSans` cho wordmark `TripMate`, `Newsreader` (tùy chọn) cho tiêu đề bài đọc Living Guide.
- **Lưới Spacing:** Bội số `4px` (`4, 8, 12, 16, 20, 24, 32, 40`).
- **Bo góc:** Pill/Chip/Bottom Capsule `999px` · Modal/Sheet/Hero `20px` (Mobile Sheet top `24px`) · Card/Row `16px` · Input/Mini button `12px`.
- **Vùng chạm tối thiểu:** Desktop `36–40px` · Mobile `44×44px`.
