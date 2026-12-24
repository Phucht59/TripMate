# Đối chiếu sản phẩm M6.1–M12

[Chẩn đoán khi bắt đầu](../PROGRESS-M12.md) · [Yêu cầu](../MASTER-M6.1-M12.md) · [Xem nhanh](TRY.md) · [T01–T26](regression/README.md) · [E01–E14](journeys/README.md)

Dấu **Đã kiểm** bên dưới tương ứng với “đã có và đã xác minh” trong phạm vi cụ thể ghi ở từng dòng. **Một phần** nghĩa là có phần đã chạy được nhưng chưa chứng minh hết. Dữ liệu là dữ liệu thử. Các mốc sản phẩm có nhiều lượt chạy độc lập. Tên ca trong cột cuối dùng với hướng dẫn tái hiện ở README từng mốc. Không dùng các kết quả này để suy ra trạng thái dịch vụ thật hoặc phê duyệt thị giác.

## Từ khám phá đến kế hoạch

| Mã | Màn hình và thay đổi | Đã kiểm ở đâu |
|---|---|---|
| M6.1-U01 | /explore · Bãi Sao tách ghim khỏi ảnh và Lưu | Đã kiểm · [gestures](../m6.1/gestures/report.json) |
| M6.1-U02 | /places/ha-long · chỉ báo theo chương hiện có. Phục hồi focus sau khi kiểm quyền | Đã kiểm · [chapters-review](journeys/chapters-review.json) |
| M6.1-U03 | Khám phá · bố cục bìa thấp và giới hạn vùng tối | Đã kiểm · [reader trước](../m6.1/before/report.json) và [sau](../m6.1/after/report.json) |
| M6.1-U04 | Khám phá · câu dẫn dựa trên ghi chú và trật tự lưới | Đã kiểm · [ảnh đối chiếu](../m6.1/README.md) |
| M6.1-U05 | Khám phá · gom điều khiển, bảng lọc tách khỏi trang | Đã kiểm · [ma trận](journeys/matrix.json) |
| M6.1-U06 | Ô tìm · phân biệt rỗng, lỗi và kết quả đơn | Đã kiểm · [recovery](journeys/explore.json) |
| M6.1-U07 | Trang nơi · tên, chú thích toàn cảnh và hành động chính | Đã kiểm · [reader](../m6.1/after/report.json) |
| M6.1-U08 | Ăn và chơi · giữ chiều dọc ảnh món, nhiều độ phân giải | Đã kiểm · [ảnh trước và sau](../m6.1/README.md) |
| M6.1-U09 | Album · phóng tại điểm chạm, vuốt, khôi phục và thử lại | Đã kiểm · [album](../m6.1/album/report.json), [ảnh đơn](journeys/single-after.png), [density](journeys/explore.json). 105 ảnh thuộc các bài, không phải 105 ảnh bìa biên tập |
| M6.1-U10 | Trang nơi · tùy mật độ, mở form khi chọn đóng góp | Đã kiểm · [routes và journey](journeys/explore.json) |
| M6.1-U11 | /places/hoi-an?note=buoi-sang · giữ dấu và tiêu điểm ở đúng đoạn | Đã kiểm · [ảnh Hội An](../m6.1/after/cao-1440.png) |
| M6.2-F01 | /explore · từ khóa, địa bàn, điều kiện, kết quả đến muộn | Đã kiểm · [11 cụm từ](../m6.2/checks/compact.json) đều ở vị trí đầu. [Năm truy vấn mở rộng](../../../../src/scripts/m62-intent.mjs) có cả điều kiện không xác minh được |
| M6.2-F02 | Đã lưu, bài, điểm, đề xuất · cần xác nhận lần ghé khác | Đã kiểm · [một](../m6.2/checks/origin.json), [nhiều và mất quyền](../m6.2/checks/batch.json), [thay đổi từ phiên khác](../m6.2/checks/saved.json) |
| M6.2-F03 | Chọn chuyến · gợi ý theo nơi, thời gian, vai trò và nhóm đã qua | Đã kiểm · [visits](../m6.2/visits/report.json), [ngày và giờ](journeys/clash.png) |
| M6.2-F04 | Cà phê · chọn một, hai, tên chung hoặc tự gắn ghim | Đã kiểm · [pin](journeys/visits-pin.json), [pair](journeys/saved-slot.json) |
| M7-D01 | Khám phá · tìm trong vùng khi xác nhận, chủ động điều chỉnh gợi ý | Một phần · [tablet](../m7/area/tablet.json), [area](../m7/area/report.json), [choices](../m7/choices/report.json), [outage](../m7/outage/report.json). Không có tín hiệu đủ để công bố xu hướng. Nền bản đồ trực tuyến chưa xác minh |
| M7-D02 | Nơi, ảnh từ bài và đoạn biên tập · giữ đường dẫn và vị trí đọc | Đã kiểm · [reading](../m7/reading/report.json), tọa độ trước và sau đều 321 px |
| M7-D03 | Trang nơi · câu hỏi và đánh giá theo chủ đề, chỉ tính điểm khi đủ trang | Đã kiểm · [topics](../m7/topics/report.json), 21 người viết, [liên kết cẩm nang](journeys/explore.json) |
| M7-D04 | Cộng đồng · mẫu viết và cơ chế theo dõi theo quyền | Đã kiểm · [chi phí](../m7/costs/report.json), [mẹo](../m7/advice/report.json), [chuỗi điểm](../m7/sequence/report.json), [hai phiên](../m7/watch/race.json), [so sánh](journeys/compare-after.json) |

## Từ xếp lịch đến tổng kết

| Mã | Màn hình và thay đổi | Đã kiểm ở đâu |
|---|---|---|
| M8-L01 | Lịch và Ý tưởng · thời lượng, lịch mở cửa, thời gian trống | Đã kiểm · [trùng 45](regression/slot.json), [trùng 60 phút](journeys/saved-slot.json), [ràng buộc](regression/constraints.json) |
| M8-L02 | Xem lại ngày · phát hiện ngày dày, ước lượng và chặng thiếu | Đã kiểm · [day](../m8/day/report.json), [routecheck](regression/routecheck.json). Phép đo tuyến dùng mô phỏng |
| M8-L03 | Lịch và Hôm nay · trễ, rút ngắn, đổi thứ tự, đổi ngày và dự phòng | Đã kiểm · [delay](../m8/delay/report.json), [adjust](../m8/adjust/report.json), [alternative](../m8/alternative/report.json). Cần tính lại chặng khi đổi đầu mút |
| M8-L04 | Chuẩn bị · đặt chỗ nhiều ngày, mốc tiền và ảnh riêng | Đã kiểm · [booking](../m8/booking/report.json), [quyền tệp](../m8/README.md). Nhận một ảnh xác nhận. Không có thanh toán thật |
| M9-H01 | Hôm nay · giai đoạn, nguồn giờ, đã đến và hoàn tất riêng | Đã kiểm · [phases](regression/phases.json), [overnight](../m9/overnight/report.json), [arrival](../m9/arrival/report.json) |
| M9-H02 | Lịch mang theo · tải có hạn, xử lý từng khoản riêng | Đã kiểm · [đặt chỗ trùng sau nối lại](regression/offline-final.json) và [chi tiết các lần thử](regression/README.md). Không xác nhận đối soát, thay quyền hoặc tự đăng bài khi ngoại tuyến |
| M10-G01 | Bình chọn, phân công và nhận thay · giới hạn theo lần tham gia | Đã kiểm · [mở việc từ nhắc hạn](../m10/direct.json), [vòng chốt](regression/rounds.json), [khả năng chi trả tự nguyện](../m10/rounds.json), [việc và đặt chỗ](journeys/tasks-linked.json). Nhắc trong ứng dụng, không gửi thông báo ra ngoài |
| M10-G02 | Quỹ, đối soát và finance/mine theo X06/F06 | Đã kiểm · [phân quyền](regression/finance-version.json), [tự rời](regression/mine-version.json), [quỹ](regression/fund-latest.json). Kiểm phiên bản theo tiền tệ và người liên quan |
| M10-G03 | Chi phí · xử lý trùng, dự toán, tiền cọc, hoàn và chia | Đã kiểm · [chia](regression/split-review.json), [cọc](regression/deposit-latest.json), [ghi trước](../m10/manual.json), [đặt chỗ trước](../m10/duplicate.json), [chuyển dự toán](../m10/convert.json) |
| M10-G04 | Kiểm toán · làm tròn, tổng tiền riêng và nhóm, đổi quyền, xuất CSV | Đã kiểm · [audit](../m10/audit.json), nhóm đến 20 người. Không gộp THB vào VND |
| M11-R01 | Kỷ niệm · nhật ký riêng, điểm đã ghé, xuất ảnh và nháp theo phiên | Đã kiểm · [recap](../m11/recap.json), [chuyển tab](../m11/tabs.json). Giới hạn 250 lần ghé |
| M11-R02 | Đồng thuận · cập nhật quyền trước khi xuất hoặc chia sẻ | Đã kiểm · [consent](regression/consent.json), [thu hồi trong chuyến](journeys/journey-review.json) |
| M11-R11C | Cẩm nang · chọn một điểm, ngày hoặc lịch trình. Bản sao độc lập | Đã kiểm · [remix](regression/remix.json), [thu hồi](regression/access.json) |
| M12-A01 | Khám phá, Hôm nay, Lịch, Chi phí · gợi ý theo dữ liệu theo yêu cầu | Đã kiểm · [suggest](suggest.json), [tắt trợ lý](journeys/solo-review.json) |
| M12-A02 | Năm ý định · nguồn, giới hạn, xem trước và xác nhận | Đã kiểm · [bộ câu hỏi](README.md), [quyền xem ngân sách](audit.json) |
| M12-A03 | Lớp tích hợp tách khỏi quy tắc nghiệp vụ | Một phần · [kiểm tra cố định](../../../../src/apps/web/src/features/suggestionRules.test.ts). Quy tắc và phản hồi giả có nhãn. Chưa kết nối mô hình thật |

## Bằng chứng dùng chung

[Hợp đồng](../../../../src/packages/api-contract/openapi.json) · [Web](../../../../src/apps/web/src/features) · [Máy chủ](../../../../src/services/api/src) · [Chỉ mục](../../../../src/firebase/firestore.indexes.json) · [Bộ thử](../../../../src/scripts). Các thư mục M6.1–M12 ghi chi tiết từng thay đổi, cách dựng lại và giới hạn tại thời điểm thử. Phiên bản đang chạy trên máy và bản chính thức có phạm vi khác nhau.
