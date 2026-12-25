# Khám phá trên heytripmate.me · 25/12/2026

Chủ dự án yêu cầu đưa Khám phá lên tên miền chính thức sau khi bàn giao bản thử trên máy. Firebase Hosting phát hành lúc 20 giờ 06 phút 44 giây theo giờ Việt Nam. [Khám phá](https://heytripmate.me/explore) · [Phiên bản web](https://heytripmate.me/release.json) · [API](https://api.heytripmate.me/api/health)

| Thành phần | Đang phục vụ khi kiểm tra | Mốc khôi phục M12 |
|---|---|---|
| Git | 26758400c3771067475597624fe6912e8cdeecef | 74430604756e89b4649d6538c550642f6476bd61 |
| Firebase Hosting | 9358af8e0f39a49a | 47c67ec3c7c8100a |
| Vercel | dpl_GFaqgEW4uwN4c9FJvsf4eyovDbK7 | dpl_HWhXWviStzL5r6U6kWsCzYqHEK3a |

## Phạm vi phát hành

- [Đường đọc trực tuyến](../../src/services/api/src/disc/feed.ts) chọn từ danh mục, tối đa 12 bài công khai và 8 cẩm nang thuộc nhóm Khám phá trong một giao dịch chỉ đọc. Áp dụng phân tích chữ, kiểm ghim, thẩm quyền tác giả, chặn hai chiều, ẩn, hiệu lực ảnh, quyền phân phối và sở thích người đọc. Dùng cùng hàm xếp hạng và đa dạng hóa với bản thử. Trang sau kiểm lại quyền và thứ tự, không phụ thuộc bộ nhớ riêng của một máy chủ. Cửa sổ ứng viên có giới hạn, nội dung cũ hơn vẫn có thể tìm qua bộ lọc và tìm kiếm.
- Có giải thích, làm mới, tùy chỉnh theo lựa chọn, gợi ý liên quan, trả lời theo câu cha cho bài công khai, lựa chọn phân phối và lập chuyến từ dấu lưu. Không đổi thứ tự ảnh, dùng bìa đầu của tác giả. Dùng dữ liệu ảnh danh mục đã tính sẵn và đối chiếu mã ảnh. Không phân tích hình ảnh do người dùng tải lên, không học ngầm từ lượt xem, không mở công cụ quản trị thử, cảnh báo thử hoặc hàng đợi trên máy chủ. Không đưa dữ liệu mẫu lên dịch vụ thật.
- Đây là chế độ trực tuyến riêng. Kết quả CPU, tải và chi phí trong [bản nghiệm thu trên máy](HANDOFF.md) chỉ áp dụng cho môi trường thử. Không mua dịch vụ AI. Chi phí đọc và băng thông theo lưu lượng thật chưa được đo. Giữ nguyên DNS, Rules, chỉ mục và dịch vụ hiện có.

## Cách kiểm tra

Từ src, dùng PowerShell 7. Dựng bằng git archive từ commit trong bảng, npm ci ngoại tuyến, OpenAPI --check và typecheck. Đặt TRIPMATE_RELEASE bằng SHA đầy đủ và TRIPMATE_DISC_RELEASE=on cho package-authority.mjs prod và build-online-release.mjs prod trong thư mục tách biệt. Dùng cùng lock API với M12 sau khi so gói phụ thuộc. Kiểm bản Vercel chưa gắn tên miền, sau đó kiểm API chính thức với web cũ và bản web sắp phát hành trước khi chuyển Hosting. Không đăng nhập hay ghi dữ liệu thử lên dịch vụ thật.

```powershell
node scripts/monitor-cloud.mjs prod 26758400c3771067475597624fe6912e8cdeecef --deployed-contract --post-shell
node scripts/check-hosted-web.mjs prod --discovery
```

[Kiểm thử riêng cho quyền và phân trang](../../src/services/api/test/disc-hosted.emulator.test.ts) chạy với emulator. Bộ npm test đã qua 178 kiểm thử web, 8 Node API, 212 Vitest API và đồng bộ gói hợp đồng. Trên API chính thức, khách nhận được 9 gợi ý tại thời điểm kiểm tra. Hai trang đầu có 4 mục khác nhau khi giới hạn 2, con trỏ cũ trả 409. Tùy chọn tài khoản và quản trị đòi đăng nhập. Đã kiểm CORS, hợp đồng, Hỏi đáp, Cộng đồng, Cẩm nang và 7 truy vấn tìm kiếm. Edge 390 px qua giải thích, làm mới, bản đồ, liên quan, album 4 ảnh, mục lục, 5 truy vấn mở nguồn rồi quay lại và so 12 tệp ảnh.

**Kiểm sau phát hành** [19/19 phép kiểm đạt](production-monitor.json). Lượt đầu vướng giới hạn bộ đệm đọc hợp đồng từ Git, đã sửa công cụ kiểm trên máy. Một lượt hết thời gian kết nối khi kiểm cache, lượt chạy lại đầy đủ đạt. Edge, Chrome, WebKit và Firefox qua kiểm tra khách, điều hướng cần quyền, CSP, danh sách và chi tiết ở 320, 390, 768 và 1440 px. Chưa thử bằng tài khoản thật hoặc trên điện thoại vật lý.

## Khôi phục

Kiểm lại mã đang chạy trước khi thao tác. Nếu có sự cố, trả Hosting về mốc trước trong bảng trước để web cũ tiếp tục dùng API tương thích. Nếu cần trả cả API, kiểm tương thích dữ liệu đã phát sinh với M12 trên bản thử rồi mới chuyển lại Vercel. Giữ nguyên dữ liệu nguồn, không xóa sở thích hay dấu lưu. Kiểm lại web và API sau khi chuyển.
