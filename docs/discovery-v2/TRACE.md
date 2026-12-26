# Đối chiếu hành vi

Mốc đối chiếu là cây ban đầu `d03148f5`. Số đo ở tên miền 26758400 là quan sát trong hồ sơ được giao. Không thao tác trên trang thật để tái hiện. “Cũ” trỏ về hồ sơ DISC đã có, “mới” trỏ vào báo cáo trong thư mục này. Mục đánh dấu một phần giữ nguyên giới hạn đã nêu dù kiểm tra kỹ thuật có thể qua.

## R01–R15

| Ca | Dữ liệu và thao tác | Điều cần kiểm | Kết quả và chứng cứ |
|---|---|---|---|
| R01 | 9 nơi tắt ưu tiên, mở thêm rồi đổi | Mới theo mã ý tưởng và biết khi đã hết | 37 mục, sau khi trả đủ còn 0 mục chưa trả. [Kho nhỏ](grid/report.json), [kho nhiều nguồn](supply/report.json) |
| R02 | Hai tab trống và bài từ chối phân phối | Đúng tab, có lối ra, công khai không tự đủ điều kiện | [Tab và đường quay lại](search/report.json), [quyền phân phối](checks/consent.json) |
| R03 | Xem lý do, ẩn ý tưởng, đổi người đọc, hoàn tác | Không dùng lý do sở thích khi tắt | [Hai tài khoản](search/report.json), [tách phạm vi ẩn](../../src/services/api/test/disc-edition.test.ts) |
| R04 | Tìm bữa sáng và bánh căn ở Đà Lạt | Mở `an-sang` | [Đích trên giao diện](search/report.json), [lưu riêng](checks/d2-m12.json) |
| R05 | Gõ và dán nhanh kayak có và không dấu rồi Back | Đúng đoạn, giữ truy vấn và focus | [Tìm kiếm](search/report.json), [điều hướng sâu](supply/report.json) |
| R06 | Bánh mì, cao lầu, thêm bài đúng món, chuyển riêng tư | Khớp chính trước nhắc phụ, loại bài vừa rút | [Hai cách gõ](supply/report.json), [ảnh](supply/bread.png) |
| R07 | Bánh cuốn chả mực Hạ Long | Có nguồn, không mượn tọa độ cửa hàng | [Danh sách](inventory.json), [mã kiểm](../../src/services/api/test/disc-edition.test.ts) |
| R08 | Chọn Tùng, Là Việt, cả hai và ghi lịch | Không nhầm quán, không trùng sau gửi lại | [Hành trình](journey/report.json), [Tùng ở DISC](checks/tung.json) |
| R09 | Địa điểm, Thiên nhiên, Miền Bắc rồi xóa | 9 → 4 → 1, trở về Tất cả | [Bộ lọc](search/report.json) |
| R10 | Chọn hồ trên bản đồ, tiếp theo rồi Back | Ghim, thẻ và nơi đang xem đồng nhất | [Bản đồ](search/report.json). Không nhập thứ tự cố định vào sản phẩm |
| R11 | Mục lục hẹp, chọn Ăn & chơi, mục đánh giá trống | Nhãn trọn, có lối đổi chương và lời mời đúng chủ đề | [Giữ nhãn](search/experiences.png), [đánh giá](search/reviews.png), [mã điều hướng](../../src/apps/web/src/features/PlaceChapters.tsx) |
| R12 | Tìm chuỗi vô nghĩa trên khung 320 | Đường tự nhập có cảnh báo chưa có tọa độ | [Màn hình](search/manual.png) |
| R13 | 2/4, 3/4, đóng, xoay, tăng chữ | Tối đa 4 px nếu giữ khung, giữ đoạn khi xoay | [Sáu trường hợp](album-standard/report.json) và [mở rộng](album/report.json) |
| R14 | Bữa sáng Hội An | Bìa món và đích ghi chú | [Ảnh mở](grid/breakfast.png), [kiểm liên kết](../../src/services/api/test/disc-edition.test.ts) |
| R15 | Làm mới và mở lưới | Phản hồi rõ, không đổi URL để giả mới | [Hai bố cục](UX.md), [làm mới](../../src/apps/web/src/features/Explore.tsx) |

## K01–K22

| Ca | Thao tác, tiêu chí | Bằng chứng và giới hạn |
|---|---|---|
| K01 | Năm chân dung và tín hiệu xã giao không lấn át du lịch | [Bộ chấm](blind.json), [bố cục](checks/composition.json). Một phần vì mẫu tổng hợp |
| K02 | Cảnh đồi có người vẫn có cơ hội thử | [Đối chứng cảnh](checks/composition.json) |
| K03 | Bãi Sao chỉ emoji, so A và B | [Mười bài](ablation.json), [mô hình](checks/vision.json) |
| K04 | Đặt tour, phủ định và nội dung tiếp thị | [Mẫu bán hàng](checks/marketing.json). Một phần vì không đủ nhãn quảng cáo trá hình |
| K05 | Tin có hạn chỉ ở đúng nơi, hết hạn thì loại | [Liên quan](checks/related.json), [logic](../../src/services/api/src/disc/feed.ts) |
| K06 | Cùng món ghi Huế và ghim chợ | [Thử chợ](checks/market.json). Không xác minh giá |
| K07 | Tôn trọng khóa và mở đúng bìa thứ ba | [Album](checks/album.json), [ảnh hỗn hợp](checks/mixed.json) |
| K08 | Bình luận trả lời đi đúng câu cha, thu hồi đúng quyền | [Thảo luận](checks/thread.json) |
| K09 | So cỡ mẫu, tránh cộng hai lần, hoàn tác | [Bộ kiểm tín hiệu](../../src/services/api/test/disc-feedback.test.ts), [phiên](../../src/services/api/test/disc-funnel.test.ts) |
| K10 | Lưu dồn, đợt lặp, tác giả mới và nhóm bạn | [Tín hiệu](../../src/services/api/test/disc-feedback.test.ts), [trao đổi](checks/exchange.json). Một phần vì quan sát trong lô có giới hạn |
| K11 | Bật, tắt, đặt lại, ẩn, hai phiên | [Phản hồi](checks/feedback.json), [tắt ưu tiên](search/report.json) |
| K12 | Bài bị rút, ảnh phụ, tác vụ hoàn tất muộn | [Ảnh](checks/measure-b.json), [dọn dẹp](checks/orphans.json), [tải](after/scale.json). Một phần đối với dữ liệu thật và lịch sử di chuyển |
| K13 | Bốn mươi bài quán, hai trang, ảnh trùng | [Kiểm lệch](../../src/services/api/test/disc-edition.test.ts), [40 ID](supply/report.json) |
| K14 | Đổi ý định từ Phú Quốc về Hạ Long | [Tìm chủ động](checks/intent.json), [sở thích giảm theo thời gian](../../src/services/api/test/disc-feedback.test.ts) |
| K15 | Điều hướng cũ, lưu, quay về | [M12](checks/d2-m12.json), [giao diện](UX.md) |
| K16 | Ý tưởng, lịch, lặp, không lộ ghi chú | [Tùng](checks/tung.json), [hai hành trình](journey/report.json) |
| K17 | Tranh hạn mức và tác vụ lỗi | [Ngưỡng](checks/limits.json), [hai bên tranh suất](budget/report.json) |
| K18 | Khung cũ, cache và nâng phiên bản | [Nhập lại](checks/restore.json), [album](checks/album.json). Một phần vì không có nhãn cắt ảnh độc lập |
| K19 | Con trỏ nhiều tiến trình, đổi tài khoản và rút quyền | [Đồng thời](checks/parallel.json), [hai trang](after/scale.json) |
| K20 | Quyền quản trị, xem trước cấu hình | [Duyệt](checks/admin.json), [hai chính sách](checks/policy.json) |
| K21 | 64 và 640 bài, lạnh, nóng và đồng thời | [Số đo](COST.md), [đồng thời](checks/parallel.json) |
| K22 | Ngắt và tiếp tục nhập, tắt và bật lại | [Nhập lại](checks/restore.json), [quay lui](ROLLBACK.md) |

## D2-01–D2-12

| Ca | Đầu vào và hành động | Kỳ vọng và quan sát trên máy | Bằng chứng |
|---|---|---|---|
| D2-01 | Tắt ưu tiên, không bài cộng đồng, mở hai lượt với và không có gói | 9 gốc và 28 ghi chú tách biệt. Không báo mới sau khi đã trả hết 37 | [Đường chuẩn](before/report.json), [lưới](grid/report.json), [phiên đến lịch](journey/report.json) |
| D2-02 | Tạo bài và cẩm nang ở máy thử, đổi phiên bản, thu hồi ghi chú | Thay gói không dựng lại, từ chối bản xem trước cũ, gỡ bản lưu nguồn nhưng giữ ghi chú riêng. Các luồng dùng các kho thử tách biệt | [Biên tập](editor/report.json), [tạo bài](supply/report.json), [cẩm nang](checks/consent.json) |
| D2-03 | 54 bài mô phỏng, cẩm nang, nguồn biên tập và tình huống lệch | 40 ID trên hai trang, không lặp bìa chính xác, sau làm mới 20 và 15 mục mới, đúng focus khi Back | [ID và cửa sổ nhìn](supply/report.json), [kiểm kho lệch](../../src/services/api/test/disc-edition.test.ts) |
| D2-04 | Đổi bìa, khóa ảnh, lỗi tải ảnh và thu hồi | Kiểm ảnh khớp ghi chú, ưu tiên bìa hợp lệ, chi tiết giữ ảnh và tác giả. Chưa có đánh giá độc lập về chất lượng bìa | [Kiểm liên kết](../../src/services/api/test/disc-edition.test.ts), [album](checks/album.json), [bìa lỗi](viewport/no-image.png), [đích bữa sáng](grid/breakfast.png) |
| D2-05 | Gõ nhanh, có và không dấu, lọc, ghim, thêm rồi rút bài bánh mì | Đích ghi chú cụ thể, khớp chính đứng trước nhắc phụ, bỏ lọc không đổi nhầm tab | [Tìm và bản đồ](search/report.json), [bánh mì](supply/report.json) |
| D2-06 | Lưu hai quán riêng rồi cả hai, ghi vào chuyến, lặp và thử xóa bằng tab cũ | Hai lựa chọn và hai giờ khác nhau, không đưa phần riêng vào hoạt động. Kiểm phiên bản cũ, Viewer và hoàn tác | [Toàn hành trình](journey/report.json), [lưu riêng](checks/tung.json) |
| D2-07 | 2/4, 3/4, đóng ba cách, xoay, chữ lớn, chậm ảnh, Back sâu | 0 px cùng khung ở sáu nhánh chuẩn. Giữ đoạn khi xoay. Có giới hạn về thiết bị | [Sáu lượt](album-standard/report.json), [mở rộng](album/report.json), [vị trí sâu](supply/report.json) |
| D2-08 | Tài khoản trung tính, hai phiên bật/tắt, ẩn, đổi tài khoản và hoàn tác | Không ghi khi tắt, tách ẩn nơi và ý tưởng. Dữ liệu học cũ không phục hồi từ yêu cầu muộn | [Ẩn và hoàn tác](search/report.json), [hai phiên](checks/d2-operations.json), [đối chiếu DISC](checks/feedback.json) |
| D2-09 | Công khai tắt phân phối, chặn và rút quyền khi cache nóng | Không tạo việc cho bài từ chối, ngăn tải lại ảnh và đọc nguồn quá hạn. Không thể thu hồi bản sao đã tải về máy | [Phân phối](checks/consent.json), [tệp](checks/measure-b.json), [xóa dữ liệu dẫn xuất](checks/privacy.json), [dọn](checks/orphans.json), [chặn](checks/policy.json) |
| D2-10 | Rao bán, trao đổi lượt lưu, báo cáo, tranh chấp nội dung, đổi chính sách | Bằng chứng cơ chế, chưa xác định tỷ lệ nhầm lẫn trong cộng đồng thật | [Gỡ tín hiệu](ablation.json), [quảng cáo](checks/marketing.json), [phản hồi](checks/exchange.json), [thử phân phối](checks/trial.json), [hai phương án](checks/policy.json) |
| D2-11 | Hai tác vụ, hết trần, lỗi xử lý, mất phản hồi, tiếp tục nhập và tải đồng thời | Kiểm giữ suất, thử lại, không nhân đôi, không gọi mô hình khi xếp trang. Lỗi mạng ở khâu ghi được thử bằng ngắt phản hồi và ngoại tuyến | [Giới hạn](checks/limits.json), [giữ suất](budget/report.json), [M12](checks/d2-m12.json), [khôi phục](checks/restore-v2.json), [tải](checks/parallel.json) |
| D2-12 | Lần lượt tắt gói, xếp lại, DISC, mở bản cũ và dựng lại | Đối chiếu biên nhận, hai ý tưởng và lịch trên cùng kho. So UI cũ và A trên kho mới. Chưa diễn tập chuyển dữ liệu production | [Trạng thái](journey/report.json), [hai lần nhập](checks/restore.json), [cách quay lui](ROLLBACK.md) |

## Nhận diện phiên bản

Các mốc lịch sử bên dưới đều là tổ tiên của nền làm việc `d03148f5`. Đối chiếu bằng lịch sử Git tại máy và mã đối tượng tệp trong từng cây. Không đổi nhánh hoặc khôi phục cây cũ. Cột thứ hai là `Explore.tsx`, hai cột kế là `disc/feed.ts` và `disc/worker.ts` của API. Các mã tệp dùng tám ký tự đầu. Dấu gạch ngang chỉ đường dẫn chưa có tại mốc đó.

| Git | Web | Phục vụ | Tác vụ nền | Ý nghĩa |
|---|---|---|---|---|
| 74430604 | b9ce5545 | — | — | M12 trước DISC |
| 16e81568 | ebe94bed | bce1d24f | 659e6203 | [Hồ sơ DISC](../discovery-after-m12/HANDOFF.md) trên máy |
| 26758400 | e9b8cf6f | be8438dc | 659e6203 | Cặp triển khai lịch sử trong [bản ghi phát hành](../discovery-after-m12/PRODUCTION.md) và quan sát được giao |
| d03148f5 | 33c63d3d | f676d646 | 0147c1a8 | Nền đo đường chuẩn của DISC-2 |
| 341cc5f3 | 0d6ecda5 | 7a16eef6 | 34e6db2a | Mã của bản mới tại máy |

`src/firebase/firestore.indexes.json` vẫn ở đối tượng `8a3d6481` qua cả năm mốc. Đây là cấu hình trong mã. Chưa truy vấn chỉ mục của môi trường thật. `scripts/disc/encoder.mjs` giữ đối tượng `b2afac4b` từ DISC. Mẫu B ghi nhận `siglip2-dedd1e3500-int8-single-d9760b114d`. Web và API thử dùng cùng cây, worker chạy ở máy, dữ liệu khởi tạo trong từng ca. [Cờ thử](../../src/scripts/preview-disc.ps1), [điều kiện phía máy chủ](../../src/services/api/src/disc/edition.ts).

Đối chiếu [kiểm thử cũ](../discovery-after-m12/QA.md), [chấm điểm](../discovery-after-m12/SCORING.md), [chi phí](../discovery-after-m12/COST.md). Ví dụ R13 là hiện tượng từng được ghi trên trang thật nhưng không tái hiện sai lệch 182 px ở đường chuẩn máy. Lỗi xoay khung được tái hiện và sửa riêng. R14 đã đối chiếu bằng tài nguyên và đích mở. Các hàng R01–R15 mô tả phép thử lại và kết quả đạt được tại máy, không suy rằng mọi lỗi đã từng có ở từng mốc cũ hay còn tồn tại trên trang thật.
