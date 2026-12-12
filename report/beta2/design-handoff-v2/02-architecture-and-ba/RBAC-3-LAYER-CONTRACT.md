# Đặc tả Phân quyền 3 Lớp (`M18`) — Shared Server & Multi-Platform Client Contract

**Nguyên tắc tối thượng:** Mọi kiểm tra quyền bắt buộc thực thi trên **Firestore Security Rules** và **Hono API Middleware (`verifyIdToken`)**. Cả 3 client (React Web, Kotlin Android, Swift iOS) chỉ phản ánh đúng quyền lên UI để trải nghiệm mạch lạc, tuyệt đối không dùng client làm hàng rào bảo mật.

## Lớp 1: Vai trò cấp Hệ thống (Platform Roles)
- **`Guest`:** Chỉ đọc nội dung công khai (nếu bật public browsing); bấm thao tác ghi mở đăng nhập nhẹ giữ nguyên đường dẫn quay lại.
- **`Unverified User`:** Chỉ truy cập `/auth/otp`, đổi email hoặc đăng xuất; chặn toàn bộ private domain.
- **`Verified Member`:** Đầy đủ tính năng người dùng cuối (`M01–M19`).
- **`Moderator / Admin`:** Tách biệt hoàn toàn khỏi giao diện người dùng cuối; không có quyền đọc Trip riêng tư, ghi chú cá nhân hay DM nếu không có yêu cầu hợp lệ.

## Lớp 2: Ma trận Phân quyền trong Chuyến đi & Chi phí (`Trip Roles`)

| Chức năng / Thao tác | `Owner` | `Editor` | `Companion` | `Viewer` |
| :--- | :---: | :---: | :---: | :---: |
| Xem Lịch trình & Bản đồ | Có | Có | Có | Có (Projection) |
| Xem ghi chú **Chung** của chuyến | Có | Có | Có | Ẩn mặc định |
| Xem ghi chú **`Chỉ mình tôi`** của người khác | **Không** | **Không** | **Không** | **Không** |
| Thêm / Sửa / Reorder hoạt động (`baseRevision`) | Có | Có (khi write gate bật) | Không | Không |
| Gửi **Đề xuất** địa điểm / góp ý | Có | Có | Có | Không |
| Duyệt & Áp dụng đề xuất vào lịch gốc | Có | Có | Không | Không |
| Check-in `Đã ghé` ở Today & góp ảnh `Memories` | Có | Có | Có | Không |
| Xem sổ chi phí chung & bảng cân đối nhóm | Có | Có | Có | Ẩn (chỉ thấy tổng dự kiến nếu bật) |
| Thêm/sửa khoản chi của chính mình & `Đã tất toán` | Có | Có | Có | Không |
| Sửa/xóa khoản chi của người khác & đặt ngân sách tổng | Có | Có | Không | Không |
| Mời thành viên, đổi vai trò, `Revoke` quyền | Có | Không | Không | Không |
| Xuất bản / Thu hồi `Living Guide` (`M15`) | Có | Không | Không | Không |
| Đóng (`CLOSED`), mở lại, chuyển Owner, xóa Trip | Có | Không | Không | Không |

## Lớp 3: Luật Ranh giới Dữ liệu Xuyên Module
1. **Chat ≠ Trip Grant:** Thành viên nhóm chat (`M13`) không tự có quyền đọc Trip private khi có người gửi link; thẻ đính kèm hiển thị Tombstone nếu thiếu `Grant`.
2. **Field-level Privacy (`Chỉ mình tôi`):** Ghi chú cá nhân & khoản chi cá nhân gắn biểu tượng khóa, chỉ truy vấn được bởi đúng `ownerUid == request.auth.uid`.
3. **Revoke tức thì & Tombstone an toàn:** Thu hồi quyền có hiệu lực ngay ở lần resolve kế tiếp; mọi entry chuyển sang Tombstone trung tính, không lộ thumbnail hay tiêu đề từ cache.
4. **Server Allowlist (`M15`):** Bản xuất bản Living Guide do server lọc allowlist, mặc định bỏ ghi chú riêng, sổ chi phí chi tiết, bảng nợ nhóm, thông tin liên hệ và mã booking.
5. **Block 2 chiều:** Chặn hoàn toàn hiển thị hồ sơ, bài viết, bình luận, DM và lời mời chuyến đi giữa hai tài khoản.
