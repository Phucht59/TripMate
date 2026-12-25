# DISC-04 · Vì sao hai nơi liên quan?

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

Trong Khám phá, mở Bãi Sao → Trải nghiệm liên quan → Bán đảo Sơn Trà. Bấm Quay lại rồi bấm dấu ba chấm cạnh thẻ để xem lý do. Thử lại với Hai Café và Chùa Cầu ở Hội An. Mở lại bản thử với -Economy để tắt so ảnh. Dùng tài khoản mẫu trong demo-tripmate-foundation.

## Thay đổi sau 21fb8c96

| Tình huống | [Trước](connections/before.json) | [Sau](connections/report.json) |
|---|---|---|
| Hai Café đã tắt trong danh mục thử nhưng mã vẫn dùng cho chuyến cũ | Còn 1 gợi ý | 0 gợi ý, con trỏ cũ yêu cầu làm mới |
| Hai Café → Chùa Cầu | Cùng điểm đến | Khoảng 200 m giữa hai ghim |
| Bãi Sao → Sơn Trà | Cùng chủ đề Thiên nhiên | Ảnh tương tự · cảnh biển ở Đà Nẵng |
| Bãi Sao → Hạ Long | Cùng chủ đề Thiên nhiên | Giữ lý do chủ đề |

[API](../../src/services/api/src/disc/feed.ts) xác minh điểm xuất phát cho cả trải nghiệm và lưu ý. Khi xếp thứ tự và khi trả thẻ sau kiểm quyền, dùng [cùng quy tắc](../../src/services/api/src/disc/related.ts). Lọc theo điểm đến và chủ đề người đọc chọn trước. Không đưa điểm xuất phát vào kết quả. Lưu ý vẫn cần được kiểm tra, đúng địa điểm và còn hạn.

**Điểm ngữ cảnh** thay tín hiệu hiện tại trong [công thức](SCORING.md). Chỉ lấy một dòng đầu tiên phù hợp. Vị trí cuối còn tùy chất lượng, sở thích, mức chuyển đổi và đa dạng, nên các nơi ở Hội An có thể hiện khác thứ tự khoảng cách.

| Tín hiệu | Điểm |
|---|---|
| Bài hoặc cẩm nang gắn trực tiếp nơi này | 1 |
| Hai ghim có nguồn, cùng vùng và điểm đến, cách nhau tối đa 3.000 m | 0,9 − 0,2 × mét / 3.000 |
| Cùng điểm đến, kể cả cẩm nang nhiều chặng | 0,65 |
| Ảnh danh mục có cảnh tương tự ở điểm đến khác | 0,55 |
| Cùng chủ đề | 0,15 |

Khoảng cách đường chim bay lấy từ hai tọa độ công khai có nguồn, làm tròn 100 m, dưới 100 m chỉ hiện khoảng. Không truy cập vị trí máy, suy đoán nơi người viết đứng hay giờ đi đường. Khi thiếu tọa độ hợp lệ, chỉ nêu cùng điểm đến. [Kiểm các biên và tắt nhánh ảnh](../../src/services/api/test/disc-related.test.ts).

## Đo ảnh ngoại tuyến

[Trình dựng](../../src/scripts/disc/catalog-links.mjs) kiểm đường dẫn và tổng kiểm tra ảnh thu nhỏ công khai. [So trên CPU](../../src/scripts/disc/catalog_pairs.py) dùng lại mã SigLIP 2 của bài ảnh. Chỉ xử lý 2–32 tệp đã duyệt. Véc-tơ ở trong bộ nhớ. [Bảng API](../../src/services/api/src/disc/catalog-links.ts) giữ sáu mã ảnh kèm loại địa điểm, bốn cặp hai chiều và phiên bản. Không đọc ảnh thành viên. Khi đổi loại hay ảnh không còn khớp sổ ảnh, loại liên kết. Tách phiên phân trang theo phiên bản.

[Phép đo](connections/model.json) dùng 15 ảnh, 503.438 byte, 562 ms nạp mô hình, 3.221 ms tính và so ảnh, đỉnh tiến trình 210.833.408 byte trên máy thử. Chạy lại sinh đúng bảng e0151559cd90913a. Tắt và bật liên kết ảnh trong một cặp lượt khách mở Bãi Sao khi cache trống đều có 4 truy vấn, 2 khóa không có tài liệu, 0 kết quả truy vấn và 0 lượt ghi trong hàm phục vụ. Không chạy mô hình khi mở trang. [Giới hạn ngoại suy](COST.md).

Nếu chỉ chọn ảnh có cosine cao nhất, Hỏa Lò trỏ tới Hai Café (0,8041), Cầu Đất trỏ tới Hạ Long (0,8265). Vì thế yêu cầu khác ảnh, khác điểm đến, cùng loại địa điểm và nhóm cảnh, điểm du lịch ≥ 0,62, độ tin cậy ≥ 0,25, tín hiệu thương mại < 0,5 và cosine ≥ 0,75. Hai nơi phải cùng nằm trong hai lựa chọn tốt nhất của nhau sau lọc. Gộp công trình và kiến trúc. Những ngưỡng này là giả thuyết. Chẳng hạn Hỏa Lò và Chùa Cầu có nét giống về kiến trúc nhưng trải nghiệm tham quan có thể rất khác.

Chưa có dữ liệu đủ người độc lập đã cho phép để thử tín hiệu thường lưu cùng. Không dùng ghim, ảnh hay lượt tương tác đơn lẻ để khẳng định hành vi nhóm. Hiện có 0/900 mẫu đủ nhãn độc lập. Chưa kết luận gợi ý nào được yêu thích hơn.

## Quay lại và thu hồi

Lần thử đầu, Quay lại không tải lại danh sách. Giờ lưu mục đang mở và mã phiên trong bộ nhớ lịch sử theo tài khoản, tối đa 24 mục. Chỉ trả tiêu điểm sau khi API kiểm lại và liên kết xuất hiện trong đúng danh sách. Không phục hồi bằng nội dung thẻ cũ. Ở Hạ Long đã thử mở bài, quay lại, mở tiếp, rút quyền phân phối từ phía tác giả rồi quay lại lần nữa. [Thẻ ban đầu](connections-related/related.png) biến mất khỏi cả phản hồi và [giao diện](connections-related/after-withdrawal.png). [Lưu ý](connections-related/notice.png) có mục riêng. [Kết quả](connections-related/report.json).

[Edge trên máy tính](connections/report.json) khôi phục tiêu điểm, lệch 0 px và không tràn ngang ở [320](connections/place-320.png), [360](connections/place-360.png), [390](connections/place-390.png), [768](connections/place-768.png), [1280](connections/place-1280.png), [1440](connections/place-1440.png) và [1528×647](connections/place-1528.png). Thử chế độ tối tại 360 và 1280, chữ 125% tại 360 và 768, phím Enter ở 768, giảm chuyển động. [Tiếng Anh](connections/english.png) kiểm lý do trên thẻ và hộp thoại, nút lưu, ẩn và gợi ý. Nội dung địa phương giữ nguyên. Chưa thử điện thoại thực.

## Dựng lại và khôi phục

Từ src, sau khi thay ảnh được phép, cập nhật nguồn danh mục rồi chạy lần lượt.

```powershell
node scripts/disc/catalog-covers.mjs --write
node scripts/disc/catalog-links.mjs --write
node scripts/disc/catalog-covers.mjs
node scripts/disc/catalog-links.mjs
npm.cmd test --workspace services/api -- disc-related disc-pool
npm.cmd test --workspace apps/web -- discoveryReason
```

Chạy hai ca [connections](../../src/scripts/disc/connections.mjs) và [related](../../src/scripts/disc/related.mjs) lần lượt theo [hướng dẫn](README.md). Đặt TRIPMATE_DISC_CATALOG_VISUALS=off rồi khởi động lại để chỉ bỏ ghép ảnh. -Economy cũng bỏ ghép ảnh. Có thể quay lui mã về 21fb8c96 mà không đổi chỉ mục hay dữ liệu, nhưng mốc cũ còn lỗi nơi đã tắt. Khi cần dùng bản cũ, nên tắt DISC. Trang chính thức vẫn ở [M12](../M0/evidence/m12/production.md).
