# Kiểm tra giao diện theo tác vụ

## B03 · Chọn lại điểm trong lịch

Khách đang đi cần chọn đúng quán cùng tên và trở lại giờ hẹn đang sửa. [Ngang trước sửa](../../output/QA27/R0-e36/pin-base-844x390.png) cho thấy ô tìm còn nguyên nhưng không thể chạm cả hai kết quả. [Thử danh sách ưu tiên](../../output/QA27/R0-e36/pin-B-320x700.png) hiện đủ chữ, tuy nhiên dấu ghim đứng riêng, hai địa chỉ căn giữa khó so sánh, bản đồ còn mời đặt ghim trong khi nút xác nhận đang khóa. Xem [số đo phần giao của mọi phần tử cha và 5 điểm chạm](../../output/QA27/R0-e36/E36.json).

### Phương án trước khi sửa

Ưu tiên một danh sách có trục căn trái cố định. Mỗi hàng đặt tên cạnh ghim, dòng phụ là địa chỉ để phân biệt cơ sở cùng tên. Bản đồ đi sau lựa chọn. Ở màn thấp dành phần thân cho tìm kiếm khi có kết quả, cho cuộn tự nhiên khi phóng chữ. Khi đã chọn, giữ vị trí ghim và hiện lại nút xác nhận. Bỏ lời nhắc đặt ghim lặp trong lúc người dùng đang chọn quán. Dùng chính hộp thoại, chữ Inter và màu của TripMate. Giữ một chuyển động mở hộp có sẵn. Tránh đổi chiều cao bằng hoạt ảnh khi bàn phím thay đổi vùng nhìn.

```text
Hẹp hoặc thấp                Rộng
[Chọn trên bản đồ     ×]     [Chọn trên bản đồ                        ×]
[Tên quán            🔎]     [Tên quán                               🔎]
[⌖ Tên quán            ]     [⌖ Tên quán                              ]
[  Đường, thành phố    ]     [  Đường, thành phố                      ]
[⌖ Tên quán            ]     [⌖ Tên quán                              ]
[  Thành phố khác      ]     [  Thành phố khác                        ]
[cuộn nếu cần          ]     [Bản đồ                                  ]
```

Cỡ đề xuất 1,125 em cho tiêu đề, 1 rem cho tên, 0,875 rem cho địa chỉ, cách dòng 1,4, hàng ít nhất 44 px. 44 px là mục tiêu nội bộ. [WCAG 2.2, tiêu chí 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) nêu mức 24 × 24 CSS px cùng các ngoại lệ, cần xét cả khoảng cách và phần thực nhận chạm. [Mẫu hộp thoại WAI](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) hướng dẫn đưa tiêu điểm vào đúng lớp và chuyển về điểm gọi. [Kích thước hàng tự động của CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/grid-auto-rows) là cơ sở thử chiều cao theo nội dung. Đọc ngày 01/01/2027. Các lựa chọn bố cục cụ thể là phán đoán thiết kế cho TripMate.

| Vai trò trong discovery.css | Sáng trên #ffffff | Tối trên #171e21 |
|---|---|---|
| Tên | #182329 · 16.02:1 | #f5f7f7 · 15.70:1 |
| Địa chỉ | #53616a · 6.39:1 | #b7c3c8 · 9.37:1 |
| Ghim | #a83813 · 6.48:1 | #ffa380 · 8.68:1 |
| Hành động | #b63d14 · 5.73:1 | #ff9a72 · 8.13:1 |

Đây là tỷ lệ tính từ biến nguồn khi nền đặc. Xem phép đo hộp thực ở phần C19 bên dưới.

## B14 · Tệp chi phí

Ở cả hai màn, nút xem trước bị gỡ khỏi cây khi chuyển nội dung và tiêu điểm rơi về BODY. Vòng R1 đưa về tiêu đề H2 trong hộp trước khi người dùng chọn tải. Bằng chứng trong [sổ xung đột](../../output/QA27/R1-private/E29.json) và [sổ ngoại tuyến](../../output/QA27/R1-private/E55.json). Các vòng kế tiếp kiểm [xem trước và tải lại](../../output/QA27/R54-p1-3/E29.json), [trạng thái mạng](../../output/QA27/R56-boundaries-1/road-races.json), [lớp hiển thị khi mất quyền](../../output/QA27/R56-boundaries-1/ledger-edges.json) và [bàn phím](../../output/QA27/R54-join/proof-access.json).

## Kết quả đánh giá độc lập ngày 01/01/2027

**Từ bài viết đến một lịch có thể dùng được là lợi thế rõ nhất.** Chọn quán và hồ từ cùng một nhật ký, quay lại đúng bài rồi mở lịch vừa lưu đều giữ được tên, thứ tự và giờ. Người mới còn phải đoán ý nghĩa dấu lưu trên thẻ chữ và đọc nhiều tùy chọn trước khi viết. Vòng đầu từng có thẻ mang nhãn ảnh mà chỉ thấy nền màu. X010 được kiểm lại với ảnh thật trong bộ dữ liệu thử.

| Cách đọc kết quả | Đã chấm | Trước | Sau | Thay đổi |
|---|---:|---:|---:|---:|
| Trải nghiệm tổng quát C | 20/20 | 66/100 | **82/100** | +16 |
| Giao diện D | 20/20 | 64/100 | **79/100** | +15 |
| Trải nghiệm D | 20/20 | 68/100 | **85/100** | +17 |

| Nhóm tác vụ tham chiếu | Mã | UI trước → sau /25 | UX trước → sau /25 | Tổng thô /50 | Điểm TripMate /100 |
|---|---|---:|---:|---:|---:|
| Instagram · ảnh và chia sẻ | D01–D10 | 17 → 19 | 20 → 20 | 37 → 39 | 74 → 78 |
| Threads · đọc và viết | D11–D20 | 16 → 20 | 20 → 22 | 36 → 42 | 72 → 84 |
| Pinterest · tìm và lưu | D21–D30 | 16 → 19 | 17 → 21 | 33 → 40 | 66 → 80 |
| Apple Maps và HIG · thao tác và tin cậy | D31–D40 | 15 → 21 | 11 → 22 | 26 → 43 | 52 → 86 |

Mỗi hàng tham chiếu cộng 10 điểm thành phần rồi nhân hai. Tên ứng dụng chỉ xác định nhóm tác vụ. C và D có phần trùng nhau nên giữ ba tổng riêng. Điểm dưới đây phản ánh nhận định chuyên gia trên các tình huống đã quan sát. Chưa có số liệu về mức yêu thích, khả năng tự học hay tỷ lệ quay lại của khách hàng.

### Cách chấm và phạm vi

- **Trước** lấy nguyên mã, mô tả và điểm lịch sử ở phụ lục A và D trong [nguồn đối chiếu](sources.json). **Sau** dựa trên [sổ tiến độ](progress.json), ảnh, kết quả thao tác và dữ liệu đọc lại từng vòng tại [QA27](../../output/QA27/). [Tệp điểm](scores.json) ghi từng nhận định cùng đường dẫn bằng chứng tính từ thư mục QA27. Dùng cùng câu hỏi và thang gốc. Có cặp cùng khung ở các lỗi tái hiện được. Với các mục còn lại chỉ có mốc lịch sử và phép thử sau, nên không thể quy toàn bộ mức tăng cho một thay đổi mã.
- **C** từ 0 đến 5. Điểm 0 khi không hoàn thành luồng chính, 1 khi sai lệch quan trọng, 2 khi có tình huống bị chặn, 3 khi phải làm thêm hoặc gặp bất nhất, 4 khi vướng nhỏ, 5 khi liền mạch trong mẫu.
- **D** từ 1 đến 5. Điểm 1 khi bị chặn hoặc dễ quyết định sai nghiêm trọng, 2 khi phải đi vòng hoặc có trở ngại lớn, 3 khi dùng được nhưng dễ nhầm, 4 khi tốt và còn vướng nhỏ, 5 khi hoàn thành rõ ràng trong mẫu. Mỗi mã có ít nhất một quan sát trực tiếp. Các phần chưa đo được ghi riêng, không cộng điểm cho giả định ngoài mẫu.
- [Môi trường R35](../../output/QA27/R35-touch/environment.json) dùng Edge 159, dự án demo cục bộ, giao diện tiếng Việt và giờ Việt Nam. Có thêm một số phép đo WebKit. Các khung điện thoại mô phỏng vùng hiển thị. Cấu hình phóng chữ 200% thay đổi cỡ chữ gốc. Chưa kiểm chứng cảm giác trên máy thật, bàn phím ảo, trình đọc màn hình hay tải qua mạng di động. Dữ liệu của từng vòng thuộc các bản thử khác nhau. Cần đối chiếu lại nếu mã bản phát hành thay đổi.

### Bốn việc khách mới cần làm

Đếm một lần chọn nút, liên kết, hàng hoặc nhấn Enter, Esc là một thao tác. Tách riêng phần nhập chữ, cuộn và chuyển tiêu điểm bằng Tab. Số dưới đây là đường đi trong một đoạn đã kiểm, không suy ra thời gian làm quen từ số lần bấm.

1. **Nhìn ra nơi muốn đi và rủ bạn.** [Ảnh mở đầu](../../output/QA27/R22-collection/opening-390.png) có tên Hội An ngay trên ảnh. Từ nhật ký có hai nơi, một lần chọn “Lên lịch từ bài viết” mở bước chọn hai điểm. [Lịch đã tạo](../../output/QA27/R21-writer/story.json) giữ mã của cả hai nơi. Từ chuyến đã có quyền, một lần chọn “Chia sẻ” mở hộp nêu điều kiện truy cập và thu hồi. [Phiên vai trò](../../output/QA27/R25-account/roles.json) kiểm cả người chỉ xem. Đây là hai đoạn riêng, giữa chúng còn bước tạo chuyến. Chưa đo người bạn thật nhận lời và vào đúng chuyến. Ảnh bìa lớn dễ nhận hơn [nền trống trên bảng tin trước sửa](../../output/QA27/R35-touch/edition24-390.png). [Ảnh cùng kích thước sau sửa](../../output/QA27/R37-browse/edition24-390-cover-2s.png) cho thấy địa điểm thay cho nền trống.
2. **Viết nhanh và trở về chỗ cũ.** Từ Cộng đồng, hai lần chọn “Tạo” → “Viết bài” mở trình soạn. Ở ba lần chụp trạng thái ban đầu, ô viết chưa nhận tiêu điểm. Thêm một lần chạm để chủ động gõ. “Đóng” → “Lưu nháp” thêm hai lần. [Tab mới](../../output/QA27/R21-writer/writer.json) giữ hai dòng, emoji, người xem và bốn giá trị chi phí. Với [bình luận](../../output/QA27/R20-cards/reader.json), Esc rồi mở lại là hai thao tác, câu đang gõ còn nguyên. Chưa đo thời gian chọn ảnh thật và hoàn tất đăng tin.
3. **Tìm hai nơi đã lưu hôm qua.** Bắt đầu tại Đã lưu, chọn “Địa điểm” một lần, nhập “da lat” thì cả hai hiện ra. Từ danh sách có cả hai, bốn lần chọn “Chọn điểm dừng” → quán → hồ → “Xem lịch nháp”. [Thử đổi từ khóa, lọc rỗng rồi xóa lọc](../../output/QA27/R19-safety/saved-flow.json) vẫn giữ lựa chọn. Tải lại còn cả hai, bỏ quán rồi đăng nhập lại còn hồ. Chưa đo khả năng tự nhớ đường sau 24 giờ.
4. **Chọn đúng quán và đúng giờ khi đang đi.** Từ [hộp đã nhập tên](../../output/QA27/R35-touch/choose-844.png), Enter → chọn dòng có thành phố đúng → “Dùng vị trí này” → “Lưu thay đổi” là bốn thao tác. Đường bàn phím thêm các lần Tab. [Năm lượt thử](../../output/QA27/R35-touch/pin-flow.json) gồm thoát bằng Back hoặc Esc, đổi hướng, chọn từng địa chỉ, kiểm tọa độ đã lưu và giữ 09:15 sau sửa. Màn [320 px phóng chữ](../../output/QA27/R35-touch/choose-320.png) cần cuộn tới dòng hai. Chọn đúng trong phản hồi địa chỉ dựng sẵn chưa chứng minh độ đúng của nguồn địa lý ngoài mạng.

## Đối chiếu cùng khung và cùng tác vụ

Mỗi cặp dưới dùng hai ảnh cùng kích thước lấy ở hai vòng khác nhau. Thời điểm “trước” trong bảng ảnh là lúc tái hiện được vấn đề tương ứng. Có thể mở ảnh nguyên cỡ để so từng chi tiết.

| Việc đang làm | Khung CSS px | Trước | Sau | Điều quan sát được |
|---|---|---|---|---|
| Tìm hai quán cùng tên khi xoay ngang | 844 × 390 | [R0](../../output/QA27/R0-e36/pin-base-844x390.png) | [R31](../../output/QA27/R31-p1/pin-current-844x390.png) | Hai dòng cao 41 px đều bị cắt hết. Nay mỗi dòng lộ đủ 66,69 px. |
| Đọc địa chỉ ở màn hẹp | 320 × 700 | [R0](../../output/QA27/R0-e36/pin-base-320x700.png) | [R31](../../output/QA27/R31-p1/pin-current-320x700.png) | Quan sát lại được 28/65 px ở dòng một và 0 ở dòng hai. Sau sửa thấy đủ cả hai dòng. Mẫu lịch sử ghi 29/89 px. |
| Lọc quán bún theo giá | 390 × 844 | [R7](../../output/QA27/R7-discover/venue-390-4.png) | [R8](../../output/QA27/R8-discover/venue-390-4.png) | Mức chi cả chuyến làm danh sách trống. “Mỗi phần” giữ ba kết quả, cả ba còn thiếu giá để quyết định. |
| Cuộn lịch 29 px | 390 × 844 | [R0](../../output/QA27/R0-dock/dock-390-base-29.png) | [R35](../../output/QA27/R35-touch/dock-390-base-29.png) | Phần hành động ở mép dưới được cắt trước thanh điều hướng. Cần cuộn thêm để thấy trọn. |
| Chờ tên hai điểm về | 390 × 844 | [R18](../../output/QA27/R18-stableB/slow-after-390.png) | [R20](../../output/QA27/R20-cards/slow-after-390.png) | Ảnh ghi trạng thái cuối. [Số đo cũ](../../output/QA27/R18-stableB/slow-places.json) và [mới](../../output/QA27/R20-cards/slow-places.json) cho thấy độ dời hàng thao tác từ 44 về 0 px ở cả 320 và 390. |
| Quét lưới Khám phá | 390 × 844 | [R20](../../output/QA27/R20-cards/opening-390.png) | [R22](../../output/QA27/R22-collection/opening-390.png) | Có thêm ảnh địa điểm ở đầu. Trong hai cột rộng 172 px, thẻ cà phê cao khoảng 331 px còn nhiều chữ. |
| Quét lưới trên máy tính | 1536 × 699 | [R20](../../output/QA27/R20-cards/opening-1536.png) | [R22](../../output/QA27/R22-collection/opening-1536.png) | Hội An vẫn là điểm nhìn chính, xen giữa các thẻ chữ đã có ảnh để nhận ra địa danh kế tiếp. |

### Những chi tiết ảnh tĩnh dễ bỏ sót

- **Trở về bài.** [R18](../../output/QA27/R18-stableB/stability.json) hoàn thành 90 bước ở chế độ nhanh. Mỗi lượt từ bảng tin đối chiếu thứ tự 24 mã. [R20](../../output/QA27/R20-cards/reader.json) trả tiêu điểm sau hộp thảo luận ở 5 khung. [R24](../../output/QA27/R24-distribution/guide-back.json) trả đúng liên kết cẩm nang ở 4 khung, kiểm lại tâm và sai số dọc tối đa 0,1875 px. Các lượt này chưa đại diện cho phiên sử dụng dài.
- **Hộp chọn địa chỉ B03.** [R31](../../output/QA27/R31-p1/E36.json) dò 5 điểm trên mỗi hàng của 2 hàng ở 14 khung, 140/140 trúng đích khi chữ cỡ thường. [R35](../../output/QA27/R35-touch/pin-flow.json) dùng chạm ở 390, 320, 375 và bàn phím ở 1536, 844. Tại 320 phóng 200% hàng một cao 235,38 px, dòng hai lộ 161,30/194,78 px trước cuộn. Không gộp lượt này vào 140 điểm dò.
- **Ngoại lệ sau mốc chấm C19.** [R36](../../output/QA27/R36-plans/proof-access.json) kiểm thêm đường thoát bằng Esc ở 320 px, nền sáng, chữ 200%. Nút gọi đã nhận tiêu điểm nhưng mép trên ở 784,36 px trong khi vùng nhìn của hộp kết thúc ở 580,25 px. Tâm nút không chạm được ở trạng thái này. Đường chọn bằng chạm đã qua ở R35 không chứng minh đường thoát bằng bàn phím. [Lượt R38](../../output/QA27/R38-query/proof-access.json) sau sửa đưa nút lên y 530,36, mép dưới 574,36. [Ảnh bàn phím](../../output/QA27/R38-query/access-320-restored.png) và đo tâm xác nhận nút hiện trọn ở 4/4 cấu hình. Tương phản thấp nhất đo tại phần chữ kết quả còn hiện trong ba mẫu có dữ liệu là 5,78∶1 trên nền sáng và 8,31∶1 trên nền tối.
- **Thanh dưới và bàn phím.** [R35 kiểm tĩnh](../../output/QA27/R35-touch/touch.json) có 14 khung, trong đó 9 khung chạy đường chạm hành động dưới. Cả 54 vị trí chuyển tiêu điểm ở 9 khung đều thấy và trúng tâm. [Khi di chuyển](../../output/QA27/R35-touch/dock-motion.json) ghi 693 mẫu ở 11 khung, 363 mẫu có ít nhất một phần tử bị cắt. Chỉ có 51 lượt tâm hữu hiệu được dò, không gặp va chạm ở 51 lượt đó. Không tính phần khuất hoàn toàn là nút còn dùng được. [Menu Tạo](../../output/QA27/R35-touch/navigation.json) giữ bốn đích theo thứ tự ở 320, 390, 768 và 1536, mỗi hàng 214 × 50 px.
- **Tiền và giờ.** [E29](../../output/QA27/R31-p1/E29.json) và [E55](../../output/QA27/R31-p1/E55.json) xác nhận lại tiêu đề H2 có tiêu điểm. Tổng, dòng, nhóm, ngày, xem trước và CSV cùng khớp lần lượt 78.000 và 80.000 đồng sau xung đột và gửi lại. Chưa suy rộng ra toàn bộ B14 chỉ bằng việc H2 nhận tiêu điểm. [E41](../../output/QA27/R31-p1/E41.json) đối chiếu 08:00, 10:30, 19:00, 21:00 tại 14:59 và đường hoàn tác, bảo vệ cả lúc giao diện đã mở từ trước.
- **Tín hiệu cộng đồng.** [24 bài trong R35](../../output/QA27/R35-touch/edition24.json) có 24 nội dung phân biệt, cùng nguồn biên tập và 6 lần hiện chuỗi “19:58”. Chưa thể suy ra hội thoại thật. [Ảnh ở 320](../../output/QA27/R35-touch/editorial-320-100.png) có bài chữ nói Cà phê Tùng và hồ nhưng đính kèm thẻ Tam Cốc. [Bộ thử chữ dài](../../src/scripts/qa27/editorial.mjs) đổi riêng mã đính kèm của bài thứ hai thành vn-tam-coc và giữ phần chữ của [dữ liệu nền](../../src/scripts/qa96/posts.mjs). Khi cả hai mã đính kèm là địa điểm ở Đà Lạt, [đọc lại lịch](../../output/QA27/R54-media/story-goals.json) có đúng quán và hồ theo thứ tự. Ghi chú của người đọc chỉ nằm ở phần riêng.

### Chữ, màu và chuyển động

Ở [320 px](../../output/QA27/R35-touch/editorial-320-100.png), chữ thân bài 16/24 px, tên 15,44/19,76 px, thời gian 13/17,55 px, nhãn nguồn 12,96/17,50 px. [13 lượt đo](../../output/QA27/R35-touch/editorial.json) trên 10 khung đều giữ nguyên từ “Đăng” trên một dòng và không tràn ngang. Khi [tăng chữ 200%](../../output/QA27/R35-touch/editorial-320-200.png), cả cụm ngày phải xuống dòng, “Hôm nay” tách làm hai dòng.

[Tên dài, giờ và màu thực tế của bảng tin](../../output/QA27/R35-touch/labels.json) được kiểm trên hai nền, ba chiều rộng 320, 390, 1536 và hai mức chữ. Tất cả 12 mẫu không tràn ngang. Tính độ tương phản từ độ chói tương đối sRGB của từng cặp màu hiệu lực theo công thức (sáng + 0,05) / (tối + 0,05).

| Cặp chữ | Tối trên nền #101416 | Sáng trên nền #ffffff |
|---|---:|---:|
| Tên và thân bài | #f5f7f7 · 17,23∶1 | #182329 · 16,02∶1 |
| Giờ | #b7c3c8 · 10,28∶1 | #53616a · 6,39∶1 |
| Nhãn nguồn | #93ded4 · 12,03∶1 | #11605e · 7,35∶1 |
| Hành động | #ffa380 · 9,53∶1 | #a83813 · 6,48∶1 |

D31 chỉ chấm nền tối đặc. Mẫu sáng là đối chiếu bổ sung. Các cặp này không đại diện cho chữ đè trên ảnh, nền kính, hộp chọn ghim hay toàn bộ yêu cầu tiếp cận.

[R17](../../output/QA27/R17-interactions/motion.json) có 28/142 đoạn ghi từng xuất hiện quãng cách khung hình trên 50 ms. [R35](../../output/QA27/R35-touch/motion.json) còn 26/142. Chênh hai đoạn trong hai lần chạy chưa đủ kết luận nhanh hơn. Sáu mẫu mở ảnh có độ dời ảnh bằng 0. Khi giảm chuyển động, [mở ảnh ở Edge desktop](../../output/QA27/R35-touch/motion-edge-1536-reduce-1x-photo-open.json) không còn khung chạy hiệu ứng, tương tự Edge và WebKit ở 390. Vẫn có đoạn ngắt đáng chú ý.

| Lát cắt R35 | P95 cách khung hình | Lâu nhất | Từ đầu vào đến ổn định |
|---|---:|---:|---:|
| Edge 1536, mở chi tiết | 13,8 ms | 263,5 ms | 676 ms |
| Edge 1536, mở ảnh | 21,1 ms | 152,7 ms | 383 ms |
| Edge 320, mô phỏng CPU chậm 4 lần, đổi sang 390 | 360,8 ms | 360,8 ms | 589 ms |

Cần xem riêng [lần cuộn bản đồ ở 320 px](../../output/QA27/R35-touch/motion-edge-320-no-preference-1x-scroll.json). Cuối đoạn, các tâm chuyển điểm, thu phóng và định tâm rơi vào vùng thanh trên. [Sau đổi sang 390](../../output/QA27/R35-touch/motion-edge-320-no-preference-1x-resize390.json) các tâm này lại trúng. Đây là dấu hiệu cần phân biệt nút bị cuộn khuất với nút còn hiện mà nhận sai thao tác. Một số cờ ở [hộp đang mở](../../output/QA27/R35-touch/motion-edge-1536-no-preference-1x-sheet-open.json) là tâm trúng phần tử đánh dấu chưa hiện. Không gộp các cờ thành số lần khách bấm nhầm.

### Chi phí hiển thị và tải

So [R20](../../output/QA27/R20-cards/grid.json) với [R22](../../output/QA27/R22-collection/grid.json) trên cùng cách đọc hai đợt, 40 thẻ. Số byte là tổng thân phản hồi thành công của đường dẫn ảnh danh mục mà trình duyệt đã yêu cầu đến lúc lấy mẫu. Lượng này phụ thuộc ảnh nào đã tới vùng tải. Không đại diện cho toàn trang, lưu lượng nén hay riêng lần mở đầu.

| Rộng | Trước (byte) | Sau (byte) | Thay đổi |
|---:|---:|---:|---:|
| 320 | 122.402 | 155.842 | +27,3% |
| 390 | 173.608 | 185.844 | +7,0% |
| 768 | 485.024 | 322.976 | −33,4% |
| 1536 | 646.434 | 475.844 | −26,4% |

[Lặp lại R37](../../output/QA27/R37-browse/grid.json) vẫn ghi 40 thẻ ở từng khung. Mẫu 390 còn 155.842 byte, thấp hơn khoảng 10,2% so với R20. Ba khung khác trùng số byte R22. Cần lặp thêm trước khi xem mức tăng hay giảm ở 390 là ổn định.

Đổi lại có bốn ảnh trong tám thẻ đầu khi [kiểm tiếp ở R24](../../output/QA27/R24-distribution/dozen.json). R24 đi qua 12, 24 rồi 36 mục, nên cần đo lại cùng số mục để xác nhận chi phí bản cuối. Ưu tiên theo dõi ở 320 và 390, nơi chi phí đã tăng. [Phép thử tải cục bộ](../../output/QA27/R30-join/pressure.json) ở ba mức đồng thời 1 → 3 → 1 hoàn thành 120 tác vụ với 480 đơn vị đọc và 40 đơn vị ghi, 0 lỗi. Ở mức 3, p95 tìm kiếm 52,54 ms và ghi 92,62 ms. Chưa có hóa đơn, độ trễ mạng thật hay phép đo ảnh đầu dưới hai giây từ các mẫu này.

## Điểm từng tiêu chí

### C · Trải nghiệm tổng quát

| Mã | Tiêu chí | Trước | Sau | Căn cứ và vướng mắc còn lại | Bằng chứng |
|---|---|---:|---:|---|---|
| C01 | Định hướng khi đã đăng nhập | 4 | **4** | Nguồn đang xem có gạch dưới. Tạo mở đúng bốn đích. Tài khoản mới vẫn thấy nút chọn điểm nổi hơn lối đi tìm nơi đầu tiên khi danh sách còn trống. | [R3 · navigation](../../output/QA27/R3-nav/navigation.json) · [R20 · slow-after-390](../../output/QA27/R20-cards/slow-after-390.png) · [R30 · new-empty-390](../../output/QA27/R30-join/new-empty-390.png) |
| C02 | Thẩm mỹ và phân cấp chữ | 4 | **4** | Nhãn thời gian hết gãy từ, nguồn ảnh gọn hơn. Ở màn rộng, ảnh cẩm nang bên phải còn hút mắt hơn nhật ký chữ. | [R35 · editorial](../../output/QA27/R35-touch/editorial.json) · [R14 · credit](../../output/QA27/R14-anchors/credit.json) · [R35 · edition24-1536](../../output/QA27/R35-touch/edition24-1536.png) |
| C03 | Độ tin cậy của nội dung | 3 | **4** | Ý tưởng VinWonders đã tách khỏi ảnh Bãi Sao, lịch gợi ý ghi rõ giờ. Nhãn tuyển chọn lặp nhiều và các mốc gần nhau vẫn cho cảm giác cùng một nguồn. | [R35 · edition24](../../output/QA27/R35-touch/edition24.json) · [R10 · ideas](../../output/QA27/R10-ideas/ideas.json) · [R22 · idea-390](../../output/QA27/R22-collection/idea-390.png) |
| C04 | Đọc và trở về | 5 | **5** | Giữ đúng bài, thứ tự và tiêu điểm. Cả bốn lượt từ cẩm nang về đều chạm trúng liên kết cũ, lệch dọc tối đa 0,19 px. | [R20 · reader](../../output/QA27/R20-cards/reader.json) · [R24 · guide-back](../../output/QA27/R24-distribution/guide-back.json) · [R18 · stability](../../output/QA27/R18-stableB/stability.json) |
| C05 | Tìm kiếm theo ý định | 3 | **4** | Có kết quả cho tên không dấu, cà phê và món kèm mức chi. Ba quán bún chưa có giá nên người tìm vẫn cần hỏi thêm. | [R8 · venue](../../output/QA27/R8-discover/venue.json) · [R18 · boundary](../../output/QA27/R18-stableB/boundary.json) · [R22 · coverage](../../output/QA27/R22-collection/coverage.json) |
| C06 | Khám phá và tìm lại cẩm nang | 3 | **3** | Gõ đúng tên tìm được bản đủ điều kiện sau đồng bộ. Bản công khai chỉ chia sẻ trong cộng đồng vẫn không xuất hiện qua đường này. | [R6 · distribution](../../output/QA27/R6-units/distribution.json) · [R8 · progress](../../output/QA27/R8-discover/progress.json) |
| C07 | So sánh và nguồn giá | 3 | **4** | Đúng đơn vị mỗi phần và phân biệt dưới với tối đa. Có nguồn giờ quán và nhãn chưa rõ giá. Thiếu giá thật để so ba quán bún. | [R8 · venue-390-4](../../output/QA27/R8-discover/venue-390-4.png) · [R18 · boundary](../../output/QA27/R18-stableB/boundary.json) · [R19 · plan-edges](../../output/QA27/R19-safety/plan-edges.json) |
| C08 | Bản đồ và đổi điểm | 2 | **4** | Hai địa chỉ cùng tên đã hiện trọn cả dọc lẫn ngang. Còn tín hiệu tâm nút bản đồ giao thanh trên khi đang cuộn. Tọa độ thử được dựng sẵn. | [R31 · E36](../../output/QA27/R31-p1/E36.json) · [R35 · pin-flow](../../output/QA27/R35-touch/pin-flow.json) · [R35 · motion](../../output/QA27/R35-touch/motion.json) |
| C09 | Từ cảm hứng đến lịch riêng | 5 | **5** | Chọn hai điểm giữ đúng mã. Đổi từ mẫu Hội An sang hồ đổi đúng tên và thành phố. Lịch tải lại có hai giờ đúng. Ý tưởng không mượn ghim của nơi khác. | [R19 · saved-flow](../../output/QA27/R19-safety/saved-flow.json) · [R21 · story](../../output/QA27/R21-writer/story.json) · [R9 · two-targets](../../output/QA27/R9-ideas/two-targets.json) |
| C10 | Sửa và bảo vệ lịch | 4 | **4** | Đổi ngày giữ điểm ngoài khoảng, nhắc trùng và phân biệt chuyến đóng. Còn hai quy tắc qua đêm giữa tạo lịch nhiều điểm và sửa từng hoạt động. | [R19 · plan-edges](../../output/QA27/R19-safety/plan-edges.json) · [R19 · saved-flow](../../output/QA27/R19-safety/saved-flow.json) · [R12 · lifecycle](../../output/QA27/R12-group/lifecycle.json) |
| C11 | Độ đúng của tự động tối ưu | 1 | **5** | Ở 14 giờ 59, đề xuất giữ mốc đã qua và không đẩy hoạt động tối về sáng. Máy chủ từ chối lệnh cũ, vẫn cho sửa tương lai và hoàn tác. | [R31 · E41](../../output/QA27/R31-p1/E41.json) · [R3 · route-races](../../output/QA27/R3-link/route-races.json) |
| C12 | Đồng hành trong ngày | 4 | **4** | Hẹn 19 giờ và cần 35 phút thì gợi ý rời đi lúc 18 giờ 25. Bỏ qua riêng và hoàn tác được. Khi ghim cũ, ảnh kỷ niệm vẫn lớn hơn việc gần nhất. | [R25 · live](../../output/QA27/R25-account/live.json) · [R25 · evening](../../output/QA27/R25-account/evening.json) · [R28 · pinned-390](../../output/QA27/R28-native/pinned-390.png) |
| C13 | Nhập và xác nhận tiền | 4 | **4** | Gõ tắt 80k ra 80.000, chặn giá trị sai, có đối chiếu chia tiền. Cần đọc kỹ đơn vị khi chuyển giữa số tiền, hạn mức và tỷ lệ. | [R6 · denominations](../../output/QA27/R6-units/denominations.json) · [R31 · split](../../output/QA27/R31-p1/split.json) · [R19 · ledger-edges](../../output/QA27/R19-safety/ledger-edges.json) |
| C14 | Nhất quán sổ và báo cáo | 1 | **5** | Sau xung đột, dòng, tổng, xem trước và tệp khớp 78.000 đồng. Gửi lại khoản 2.000 đồng vẫn chỉ ghi một lần, tất cả khớp 80.000 đồng. | [R31 · E29](../../output/QA27/R31-p1/E29.json) · [R31 · E55](../../output/QA27/R31-p1/E55.json) · [R19 · ledger-edges](../../output/QA27/R19-safety/ledger-edges.json) |
| C15 | Tổ chức nhóm | 3 | **4** | Vòng một ngày có mặc định đúng, trùng người thay bị chặn. Chủ chuyến vẫn phải đặt hạn rồi mở vòng, thành viên vào sau phải chờ vòng mới. | [R12 · team](../../output/QA27/R12-group/team.json) · [R12 · round](../../output/QA27/R12-group/round.json) · [R25 · roles](../../output/QA27/R25-account/roles.json) |
| C16 | Chuẩn bị và lưu trên thiết bị | 4 | **4** | Đổi loại rồi quay lại còn mã và ngày. Hành lý đi theo Hôm nay, hàng chờ có kiểm tra trùng. Bản cục bộ vẫn cần phân biệt với tình trạng chung. | [R28 · preparation](../../output/QA27/R28-native/preparation.json) · [R12 · packing](../../output/QA27/R12-group/packing.json) · [R4 · road-races](../../output/QA27/R4-ledgers/road-races.json) |
| C17 | Đăng và khôi phục nháp | 4 | **4** | Nháp riêng giữ hai dòng, emoji và bốn ô chi phí khi mở tab mới. Giờ lùi bị chặn. Bài và cẩm nang có thời hạn cùng phạm vi lưu khác nhau. | [R21 · writer](../../output/QA27/R21-writer/writer.json) · [R10 · guide-order](../../output/QA27/R10-ideas/guide-order.json) · [R11 · drafts](../../output/QA27/R11-group/drafts.json) |
| C18 | Kiểm soát riêng tư nhìn thấy | 4 | **4** | Chủ thấy ba ảnh, xem như khách và khách thật trong phiên thử thấy một. Liên kết chính sách mở đúng. Cần phân biệt bài riêng và quyền của tài khoản. | [R8 · profile](../../output/QA27/R8-discover/profile.json) · [R21 · writer](../../output/QA27/R21-writer/writer.json) · [R12 · settings](../../output/QA27/R12-group/settings.json) |
| C19 | Bàn phím và màn hẹp | 3 | **4** | Bàn phím trở lại đúng nút, vùng chạm hiện rõ đã tách khỏi thanh dưới. Vài chức năng ở mép màn phải cuộn thêm mới dùng được. | [R3 · navigation](../../output/QA27/R3-nav/navigation.json) · [R35 · touch](../../output/QA27/R35-touch/touch.json) · [R35 · dock-motion](../../output/QA27/R35-touch/dock-motion.json) · [R24 · guide-back](../../output/QA27/R24-distribution/guide-back.json) |
| C20 | Hỗ trợ và bản địa hóa | 2 | **3** | Tiêu đề và ngôn ngữ theo nhau qua hai tab. Tự trợ giúp có mẫu sao chép, thiếu nơi tiếp nhận trực tiếp nên người dùng vẫn phải tự tìm kênh gửi. | [R12 · settings](../../output/QA27/R12-group/settings.json) · [R8 · venue](../../output/QA27/R8-discover/venue.json) |

### D01–D10 · Ảnh, chia sẻ và lịch từ nhật ký

| Mã | Tiêu chí | Trước | Sau | Căn cứ và vướng mắc còn lại | Bằng chứng |
|---|---|---:|---:|---|---|
| D01 · UI | Sức hút ở lần nhìn đầu | 3 | **3** | Sau khi sửa, ảnh Hồ Xuân Hương đã hiện trên thẻ. Cẩm nang lớn bên phải vẫn cạnh tranh với bài chữ và nhãn tuyển chọn còn lặp ở từng bài. Ảnh kiểm sau cuộn chưa cho biết cảm nhận lúc vừa mở trang. | [R20 · slow-after-1536](../../output/QA27/R20-cards/slow-after-1536.png) · [R35 · edition24-1536](../../output/QA27/R35-touch/edition24-1536.png) · [edition24-1536-cover-2s](../../output/QA27/R37-browse/edition24-1536-cover-2s.png) · [edition24-390-cover-2s](../../output/QA27/R37-browse/edition24-390-cover-2s.png) |
| D02 · UI | Kể chuyện qua bộ ảnh | 4 | **4** | Ảnh có chiều sâu, tên Vịnh Hạ Long và dải đổi ảnh dễ nhận. Bốn nút tròn cùng Check-in vẫn chiếm nhiều chỗ trên ảnh. | [R26 · detail-390](../../output/QA27/R26-frames/detail-390.png) · [R26 · engines](../../output/QA27/R26-frames/engines.json) |
| D03 · UI | Nhận ra hành động xã hội | 4 | **4** | Tim, bình luận và gửi ở cạnh nhau, lưu đứng riêng. Lên lịch có màu riêng nhưng nút lịch dưới ảnh mất nhãn chữ ở 320 px. | [R20 · slow-after-390](../../output/QA27/R20-cards/slow-after-390.png) · [R35 · edition24-320](../../output/QA27/R35-touch/edition24-320.png) |
| D04 · UI | Nhận diện người kể | 3 | **4** | Các bài cùng đợt được gom mốc thời gian, còn rõ nhãn tuyển chọn. Tên TripMate và hình đại diện chữ T lặp nên khó nhớ từng người kể. | [R35 · edition24](../../output/QA27/R35-touch/edition24.json) · [R35 · edition24-390](../../output/QA27/R35-touch/edition24-390.png) |
| D05 · UI | Nhất quán hình ảnh và địa danh | 3 | **4** | Người đọc thấy đúng tên VinWonders, lời phân biệt với Bãi Sao và tình trạng chưa có ghim. Liên kết địa điểm liên quan vẫn đứng trên tiêu đề chính. | [R22 · idea-390](../../output/QA27/R22-collection/idea-390.png) · [R9 · two-targets](../../output/QA27/R9-ideas/two-targets.json) |
| D06 · UX | Từ nhật ký sang lịch trình | 5 | **5** | Tên quán và hồ dẫn tới cùng một thao tác lên lịch. Đọc lại đúng mã, ghi chú riêng giữ riêng, quay lại đúng bài. | [R21 · story](../../output/QA27/R21-writer/story.json) · [R20 · slow-places](../../output/QA27/R20-cards/slow-places.json) · [R18 · stability](../../output/QA27/R18-stableB/stability.json) |
| D07 · UX | Từ ảnh sang hành động | 4 | **4** | Ngay dưới ảnh đã có thêm chuyến, lưu và bản đồ. Check-in còn thu hút ngang thao tác lên kế hoạch ngay khi người dùng mới tìm hiểu. | [R26 · detail-390](../../output/QA27/R26-frames/detail-390.png) · [R30 · newcomer](../../output/QA27/R30-join/newcomer.json) |
| D08 · UX | Biết ai sẽ xem bài | 4 | **4** | Chỉ mình tôi xuất hiện cạnh tác giả và cạnh nút đăng, vẫn đúng ở tab mới. Cần đọc lại phạm vi nếu chuyển từ bài riêng sang tin. | [R21 · preview-private-320](../../output/QA27/R21-writer/preview-private-320.png) · [R21 · writer](../../output/QA27/R21-writer/writer.json) · [R8 · post](../../output/QA27/R8-discover/post.json) |
| D09 · UX | Đăng nhanh một khoảnh khắc | 3 | **3** | Mở được bộ chọn ảnh có ghi người xem và thời hạn 24 giờ. Khoảnh khắc và Tạo tin là hai tên cho cùng luồng. Chưa đo thời gian đăng ảnh thật. | [R3 · navigation](../../output/QA27/R3-nav/navigation.json) · [R21 · writer](../../output/QA27/R21-writer/writer.json) |
| D10 · UX | Trải nghiệm sau khi mở ảnh | 4 | **4** | Khối nguồn thu từ 268 xuống 139 px ở 320, giữ hai liên kết và giấy phép. Nhiều đường về ảnh, bưu thiếp và lịch cùng hiện cạnh bình luận. | [R14 · credit](../../output/QA27/R14-anchors/credit.json) · [R14 · credit-390](../../output/QA27/R14-anchors/credit-390.png) · [R20 · reader](../../output/QA27/R20-cards/reader.json) |

### D11–D20 · Đọc và viết

| Mã | Tiêu chí | Trước | Sau | Căn cứ và vướng mắc còn lại | Bằng chứng |
|---|---|---:|---:|---|---|
| D11 · UI | Độ dễ đọc của cột giữa | 4 | **4** | Thân bài 16 px cách dòng 24 px, nền liền và cột giữa dễ đọc. Tiêu đề cẩm nang bên phải còn đậm hơn lời kể. | [R20 · slow-after-1536](../../output/QA27/R20-cards/slow-after-1536.png) · [R35 · editorial](../../output/QA27/R35-touch/editorial.json) |
| D12 · UI | Phân biệt nguồn tin | 4 | **4** | Ba nguồn có nhãn rõ, gạch dưới nguồn đang mở. Biểu tượng bộ lọc đứng cạnh máy ảnh chưa cho biết đang lọc gì. | [R20 · slow-after-390](../../output/QA27/R20-cards/slow-after-390.png) · [R18 · groups](../../output/QA27/R18-stableB/groups.json) |
| D13 · UI | Tên và thời gian ở 320 px | 2 | **5** | Ở 320 px, cả chữ thường và phóng 200% đều giữ nguyên từ Đăng. Cụm ngày xuống dòng theo từ, không tràn ngang. | [R35 · labels](../../output/QA27/R35-touch/labels.json) · [R35 · editorial](../../output/QA27/R35-touch/editorial.json) · [R35 · editorial-320-200](../../output/QA27/R35-touch/editorial-320-200.png) · [R35 · edition24-320](../../output/QA27/R35-touch/edition24-320.png) |
| D14 · UI | Nhịp đọc nhật ký | 3 | **4** | Hai điểm đã gói trong một hàng, hàng tương tác không dịch khi tên về. Trên điện thoại, đường lên lịch và nhóm phản hồi vẫn ở hai hàng riêng. | [R20 · slow-after-390](../../output/QA27/R20-cards/slow-after-390.png) · [R20 · slow-places](../../output/QA27/R20-cards/slow-places.json) |
| D15 · UI | Độ gọn của trình soạn | 3 | **3** | Lời mời viết và người xem ở đầu, nhưng bốn lối đính kèm và ba hàng tuỳ chọn đều hiện trước khi gõ. Lúc lấy mẫu con trỏ chưa ở ô viết. | [R21 · write-390](../../output/QA27/R21-writer/write-390.png) · [R21 · writer](../../output/QA27/R21-writer/writer.json) |
| D16 · UX | Mở và đóng nhanh menu Tạo | 5 | **5** | Bốn lựa chọn theo cùng thứ tự qua bốn kích thước. Tab, Shift+Tab và Esc giữ điểm gọi, kể cả thử ngắt hiệu ứng. | [R3 · navigation](../../output/QA27/R3-nav/navigation.json) · [R19 · motion](../../output/QA27/R19-safety/motion.json) |
| D17 · UX | Không mất câu đang viết | 5 | **5** | Câu bình luận còn sau đóng và mở lại. Bài riêng lưu được cả emoji, số tiền và người xem qua tải lại cùng tab mới. | [R20 · reader](../../output/QA27/R20-cards/reader.json) · [R21 · writer](../../output/QA27/R21-writer/writer.json) · [R11 · drafts](../../output/QA27/R11-group/drafts.json) |
| D18 · UX | Giữ mạch khi quay lại | 4 | **5** | Cẩm nang đã trả đúng liên kết và tâm chạm ở bốn khung. Từ Khám phá, sáu đường quay lại thẻ sâu đều giữ mạch đọc. | [R24 · guide-back](../../output/QA27/R24-distribution/guide-back.json) · [R18 · stability](../../output/QA27/R18-stableB/stability.json) · [R22 · position](../../output/QA27/R22-collection/position.json) |
| D19 · UX | Tìm lại cuộc trò chuyện hoặc bài cũ | 3 | **4** | Tìm thêm bài báo tiến độ qua trang 3, 6, 8 rồi dừng. Có thể thoát hộp tin nhắn đúng chỗ, nhưng tìm bài sâu vẫn cần nhiều lượt. | [R8 · progress](../../output/QA27/R8-discover/progress.json) · [R8 · messages](../../output/QA27/R8-discover/messages.json) · [R18 · inbox-modal](../../output/QA27/R18-stableB/inbox-modal.json) |
| D20 · UX | Thấy cộng đồng đang hoạt động | 3 | **3** | Tuyển tập có nhãn rõ, bớt lặp giờ. Mẫu cùng một nguồn chưa cho thấy đối thoại gần đây giữa nhiều người đi khác nhau. | [R35 · edition24](../../output/QA27/R35-touch/edition24.json) · [R23 · social](../../output/QA27/R23-chapters/social.json) |

### D21–D30 · Tìm và lưu

| Mã | Tiêu chí | Trước | Sau | Căn cứ và vướng mắc còn lại | Bằng chứng |
|---|---|---:|---:|---|---|
| D21 · UI | Ảnh mở đầu Khám phá | 5 | **5** | Phố cổ Hội An nhận ra qua đèn lồng, nơi chốn và một câu ngắn. Nút lưu hiện trên ảnh ở cả khung 390 và 1536. | [R24 · dozen](../../output/QA27/R24-distribution/dozen.json) · [R22 · opening-390](../../output/QA27/R22-collection/opening-390.png) · [R22 · opening-1536](../../output/QA27/R22-collection/opening-1536.png) |
| D22 · UI | Nhịp ảnh trong lưới | 2 | **4** | Tăng từ hai lên bốn ảnh đúng điểm trong tám vị trí đầu. Xen kẽ được các gợi ý chữ, xuống sâu vẫn có đoạn thiên về chữ. | [R22 · grid](../../output/QA27/R22-collection/grid.json) · [R24 · dozen](../../output/QA27/R24-distribution/dozen.json) · [R22 · opening-1536](../../output/QA27/R22-collection/opening-1536.png) |
| D23 · UI | Khả năng quét hai cột hẹp | 2 | **3** | Hai cột 172 px đã tách ảnh và ý tưởng rõ hơn. Mục cà phê vẫn cao 331 px, lặp chưa có ghim riêng. 320 px chuyển một cột. | [R24 · dozen](../../output/QA27/R24-distribution/dozen.json) · [R22 · opening-390](../../output/QA27/R22-collection/opening-390.png) · [R22 · opening-320](../../output/QA27/R22-collection/opening-320.png) |
| D24 · UI | Vị trí và ý nghĩa nút Lưu | 3 | **3** | Màu cam cho biết đã lưu trên ảnh. Nút ở cuối mục chữ có hình gần giống dấu lưu trên ảnh, khó đoán sẽ lưu ý tưởng hay địa điểm. | [R22 · opening-390](../../output/QA27/R22-collection/opening-390.png) · [R22 · coverage](../../output/QA27/R22-collection/coverage.json) · [R19 · saved-flow](../../output/QA27/R19-safety/saved-flow.json) |
| D25 · UI | Phân cấp trong Đã lưu | 4 | **4** | Tên, thành phố và Chưa phân loại đã tách khỏi bộ lọc. Khi trống, Chọn điểm dừng vẫn nổi hơn đường khám phá nơi đầu tiên. | [R19 · saved-match-390](../../output/QA27/R19-safety/saved-match-390.png) · [R30 · new-empty-390](../../output/QA27/R30-join/new-empty-390.png) |
| D26 · UX | Khám phá liên tục | 4 | **5** | Qua 12, 24, 36 mục không xáo trộn. Ba lần làm mới trên mỗi khung không lặp mục trong 36 mục gốc. Quay lại không mất vị trí. | [R24 · dozen](../../output/QA27/R24-distribution/dozen.json) · [R22 · position](../../output/QA27/R22-collection/position.json) |
| D27 · UX | Giữ ý định khi lọc giá | 2 | **4** | Giữ ba quán khi thêm dưới 50k, đổi phạm vi thành mỗi phần. Cả ba thiếu giá nên chưa chọn được nơi chắc chắn trong mức chi. | [R7 · venue-390-4](../../output/QA27/R7-discover/venue-390-4.png) · [R8 · venue-390-4](../../output/QA27/R8-discover/venue-390-4.png) · [R18 · boundary](../../output/QA27/R18-stableB/boundary.json) |
| D28 · UX | Tìm lại đúng cẩm nang | 2 | **3** | Bản đủ điều kiện xuất hiện khi lập chỉ mục xong. Tìm chính xác vẫn phụ thuộc đồng ý phân phối, quyền công khai của liên kết chưa đủ. | [R6 · distribution](../../output/QA27/R6-units/distribution.json) · [R20 · publication](../../output/QA27/R20-cards/publication.json) |
| D29 · UX | Chọn nhiều mà không mất ý | 5 | **5** | Tìm không dấu ra đúng mã. Khi không có kết quả vẫn còn tên, nút bỏ riêng và số đếm. Thêm hồ đúng thứ tự, bỏ quán không mất hồ. | [R19 · saved-flow](../../output/QA27/R19-safety/saved-flow.json) · [R19 · saved-empty-320](../../output/QA27/R19-safety/saved-empty-320.png) |
| D30 · UX | Từ bộ sưu tập sang chuyến đi | 4 | **4** | Đối chiếu không tự chọn chuyến để ghi. Hai điểm dẫn đến Xem lịch nháp rõ ràng. Với một điểm, tên Thêm vào chuyến đi còn gợi ý sẽ ghi ngay. | [R3 · saved](../../output/QA27/R3-nav/saved.json) · [R3 · suggested-390](../../output/QA27/R3-nav/suggested-390.png) · [R19 · saved-flow](../../output/QA27/R19-safety/saved-flow.json) |

### D31–D40 · Thao tác và tin cậy

| Mã | Tiêu chí | Trước | Sau | Căn cứ và vướng mắc còn lại | Bằng chứng |
|---|---|---:|---:|---|---|
| D31 · UI | Tương phản trên nền tối đặc | 5 | **5** | Cả bốn màu chữ trên nền tối đặc phân biệt rõ ở 320 px. Phạm vi chấm chỉ gồm bốn cặp màu của mẫu gốc. | [R35 · editorial](../../output/QA27/R35-touch/editorial.json) · [R35 · labels](../../output/QA27/R35-touch/labels.json) · [R35 · editorial-320-100](../../output/QA27/R35-touch/editorial-320-100.png) |
| D32 · UI | Kích thước và hình dáng nút | 4 | **4** | Các lối chính cao 44 px. Lưu và bản đồ Hạ Long 48 px, nút Tạo lớn hơn. Nhãn Hôm nay vẫn đứng giữa nhiều biểu tượng. | [R35 · dock-motion](../../output/QA27/R35-touch/dock-motion.json) · [R26 · engines](../../output/QA27/R26-frames/engines.json) |
| D33 · UI | Hành động luôn nhìn thấy | 2 | **4** | Thanh dưới đã có ranh giới cắt, các tâm còn hiện trong mẫu cuộn không trùng. Khi sát mép vẫn phải cuộn thêm để thấy trọn một số hành động. | [R35 · touch](../../output/QA27/R35-touch/touch.json) · [R35 · dock-motion](../../output/QA27/R35-touch/dock-motion.json) · [R35 · editorial](../../output/QA27/R35-touch/editorial.json) |
| D34 · UI | Hộp đổi địa điểm khi xoay ngang | 1 | **5** | Hai kết quả khác thành phố hiện đủ khi xoay ngang và ở 320 px. Cả 140 lần dò trên 28 hàng đều trúng đích trong mẫu. | [R35 · pin-flow](../../output/QA27/R35-touch/pin-flow.json) · [R31 · E36](../../output/QA27/R31-p1/E36.json) · [R31 · pin-current-844x390](../../output/QA27/R31-p1/pin-current-844x390.png) · [R31 · pin-current-320x700](../../output/QA27/R31-p1/pin-current-320x700.png) |
| D35 · UI | Chữ, màu và vai trò hành động | 3 | **3** | Chữ có chân phân biệt tên nơi với nút. Ảnh cũ và nút xem kỷ niệm màu cam còn nổi hơn lịch sắp đi dù lịch đã lên trước. | [R26 · detail-390](../../output/QA27/R26-frames/detail-390.png) · [R28 · pinned-390](../../output/QA27/R28-native/pinned-390.png) · [R21 · write-390](../../output/QA27/R21-writer/write-390.png) |
| D36 · UX | Tự quyết và hoàn tác | 4 | **4** | Có lựa chọn giữa tận dụng giờ trống và dời lịch, dùng lại ước tính, xem lại và hoàn tác. Khi tuyến hết hạn vẫn cần nhập lại. | [R25 · evening](../../output/QA27/R25-account/evening.json) · [R1 · travel](../../output/QA27/R1-planner/travel.json) · [R19 · plan-edges](../../output/QA27/R19-safety/plan-edges.json) |
| D37 · UX | Hiểu đúng trạng thái hôm nay | 2 | **4** | Đóng chuyến hiển thị Đã đóng. Ngày sắp đi nằm trên ghim cũ. Vẫn phải phân biệt hai ngày và hai lối mở lịch trên cùng màn. | [R12 · lifecycle](../../output/QA27/R12-group/lifecycle.json) · [R28 · today](../../output/QA27/R28-native/today.json) · [R28 · pinned-390](../../output/QA27/R28-native/pinned-390.png) |
| D38 · UX | Đổi trạng thái có thể dự đoán | 3 | **4** | Hàng thao tác không dịch khi tên về chậm, xem trước báo cáo nhận tiêu điểm. Còn khoảng ngắt khi mở chi tiết và ảnh. | [R20 · slow-places](../../output/QA27/R20-cards/slow-places.json) · [R31 · E29](../../output/QA27/R31-p1/E29.json) · [R17 · motion](../../output/QA27/R17-interactions/motion.json) · [R35 · motion](../../output/QA27/R35-touch/motion.json) |
| D39 · UX | Tin được kết quả sau xác nhận | 1 | **5** | Dòng ngoài, tổng, xem trước và tệp khớp sau xung đột và phát lại khoản ngoại tuyến. Chủ đích gửi lại không tạo thêm dòng. | [R31 · E29](../../output/QA27/R31-p1/E29.json) · [R31 · E55](../../output/QA27/R31-p1/E55.json) · [R19 · ledger-edges](../../output/QA27/R19-safety/ledger-edges.json) |
| D40 · UX | Bảo vệ người dùng trước gợi ý sai | 1 | **5** | Giữ lịch hai điểm khi không có lợi, khóa phần đã qua, từ chối đề xuất hết hiệu lực và cho hoàn tác lịch tương lai. | [R31 · E41](../../output/QA27/R31-p1/E41.json) · [R3 · route-races](../../output/QA27/R3-link/route-races.json) · [R19 · plan-edges](../../output/QA27/R19-safety/plan-edges.json) |

## Ưu tiên tiếp theo và kiểm chứng sau beta

1. Kiểm lại ngay hành động trên bản đồ khi cuộn dưới thanh đầu trang. Khi một nút còn nhận diện được, phần nhìn thấy phải nhận đúng thao tác. Nếu bị che hoàn toàn, phải có đường cuộn đưa nút trở lại và thứ tự Tab hợp lý.
2. Với thẻ chữ và ảnh, phân biệt rõ lưu ý tưởng với lưu địa điểm trước khi bấm. Bỏ nhãn ảnh khi tài nguyên chưa sẵn sàng, thử cả lúc mất mạng. Trong Khám phá, thu gọn mô tả lặp và giữ nguyên dấu hiệu thiếu giá, thiếu tọa độ. Khi tài khoản chưa có gì, “Tìm địa điểm” cần được ưu tiên.
3. Đưa tiêu điểm vào vùng viết khi mở bằng bàn phím và dời tùy chọn ít dùng xuống sau nội dung. Trên Hôm nay, kiểm lại thứ tự chú ý khi có cả hành trình sắp tới lẫn một chuyến cũ đã ghim. Với bản đồ và mở ảnh, tìm nguyên nhân đoạn dừng dài trên máy thật trước khi thêm chuyển động.

### Sáu phép đo đề xuất

Chưa thu số liệu người dùng. Trước khi chạy cần có người đồng ý thử, sự kiện xác nhận lưu thực sự, quy tắc phân biệt phiên và cách ghi nhận ý định chọn đúng. Dưới đây là kế hoạch cho một nhóm mới vào beta trong 28 ngày. Chỉ tính người đủ thời gian theo dõi của từng hàng. Công bố cỡ mẫu, số rời giữa chừng và số từ chối trả lời cạnh mỗi kết quả. Khi mẫu số bằng 0 ghi chưa đo.

| Câu hỏi | Tử số hoặc đại lượng cộng | Mẫu số và hạn quan sát | Dữ liệu còn thiếu |
|---|---|---|---|
| Bao lâu mới có lần lưu hữu ích đầu tiên? | Tổng giây sử dụng chủ động từ mở phiên đầu tới lần lưu đầu mà sau đó người thử tìm lại hoặc thêm vào lịch trong 7 ngày | Số người có lần lưu hữu ích trong phiên đầu, báo thêm trung vị, p90 và số chưa lưu trên toàn nhóm đủ 7 ngày | Thời gian ở tiền cảnh, xác nhận lưu, đối chiếu cùng mục ở lần dùng sau |
| Tìm lại đúng điểm được bao nhiêu lần? | Số nhiệm vụ chọn đúng cả hai mã đã lưu trong 2 phút, không gợi ý | Tổng lượt bắt đầu bài tìm lại sau 24–48 giờ, bỏ dở tính chưa thành công | Hai mã mục tiêu do người thử xác nhận và thời điểm bắt đầu |
| Lưu rồi có dùng vào lịch? | Số cặp người và địa điểm duy nhất xuất hiện trong lịch đã ghi trong 7 ngày sau lần lưu đầu | Tổng cặp đã lưu lần đầu đủ 7 ngày theo dõi, bỏ qua lịch nháp | Xác nhận ghi lịch và khóa đối chiếu ngắn hạn |
| Có phải hoàn tác vì chạm nhầm? | Số lần hoàn tác trong 60 giây mà người thử xác nhận chọn nhầm | Tổng lần chọn đã xác nhận có đường hoàn tác trong 7 ngày đầu. Ghi riêng lượt không rõ lý do | Lý do tự nguyện theo nhóm, tách đổi ý với chọn nhầm |
| Bao nhiêu lần phải nhờ giúp? | Tổng lượt yêu cầu trợ giúp độc lập khi làm bốn tác vụ, gộp mở lại cùng vấn đề trong 30 giây | Tổng lượt bắt đầu bốn tác vụ trong 7 ngày đầu, kể cả bỏ dở. Báo số lần trên 100 lượt | Tín hiệu yêu cầu hỗ trợ hoặc quan sát có đồng ý, tách việc đọc chính sách |
| Có quay lại khi sắp đi? | Số người mở một phiên khác và chủ động xem hoặc sửa đúng chuyến trong ngày 1–7 kể từ lúc tạo | Số người có chuyến đầu tiên khởi hành trong 7 ngày kế tiếp, đã theo dõi đủ 7 ngày | Khóa đối chiếu chuyến, ngày tương đối với giờ địa phương và lần vào chủ động |

**Bảo vệ riêng tư.** Tính đối chiếu trên thiết bị nếu được, dùng mã ngẫu nhiên giới hạn theo phiên thử, tách tài khoản nội bộ và dữ liệu dựng khỏi thống kê. Chỉ ghi loại thao tác, khoảng thời gian và kết quả. Không ghi tên địa điểm, tọa độ, nội dung, số tiền, ảnh, người đi cùng hay mã tài khoản gốc. Cho phép dừng và xóa dữ liệu. Hết cửa sổ đối chiếu thì hủy khóa, xóa bản ghi thô trong tối đa 14 ngày, chỉ giữ tổng nhóm đủ lớn. Không bật thu thập trong đợt đánh giá này.

## Kiểm bổ sung sau khi chấm

### Xem lại ở bản đã sửa quyền trong phòng chat

| Tác vụ | Khung hẹp | Máy tính | Kết luận trong mẫu |
|---|---|---|---|
| Đọc bài có ảnh sau khi cuộn | [390 px](../../output/QA27/R54-touch/edition24-390-cover-2s.png) | [1.536 px](../../output/QA27/R54-touch/edition24-1536-cover-2s.png) | Ảnh Hồ Xuân Hương và nút Lên lịch hiện trên cả hai. Trên điện thoại, nhãn tuyển chọn lặp giữa các bài. Trên máy tính, cẩm nang bên phải vẫn cạnh tranh với ảnh chính. Không dùng ảnh chụp sau cuộn làm số đo thời gian mở trang. |
| Quét trang Khám phá | [390 px](../../output/QA27/R56-browse-1/opening-390.png) | [1.536 px](../../output/QA27/R56-browse-1/opening-1536.png) | Có thể nhận ra Hội An và đồi chè. Mục cà phê vẫn lặp thông báo chưa có ghim. Đây là chỗ nên rút gọn mà vẫn chỉ đúng nơi nào chưa có tọa độ. |
| Lọc bún bò dưới 50.000 đồng | [390 px](../../output/QA27/R56-query-1/venue-390-4.png) | [1.536 px](../../output/QA27/R56-query-1/venue-1536-4.png) | Còn ba địa điểm, giá mỗi phần đều chưa rõ. Chưa có cơ sở giới thiệu quán nào là chắc chắn vừa túi tiền. |

[Phóng chữ 200% trên 320 px](../../output/QA27/R54-touch/editorial-320-200.png) làm hàng thông tin tác giả chiếm nhiều dòng. [Trình soạn trên 390 px](../../output/QA27/R54-story/write-390.png) vẫn hiển thị bốn cách đính kèm và ba tùy chọn trước khi nhập. Giữ nguyên điểm D13 và D15 theo mẫu. [Bộ đối chiếu](../../src/scripts/qa27/handoff.mjs) nối từng tệp dùng để chấm với tệp cùng tác vụ trong [sổ kiểm lại](TRACEABILITY.csv) và so kích thước ảnh. Việc khớp kích thước chỉ xác nhận cỡ hình, nhận xét thị giác ở bảng trên dựa trên ảnh đã xem.

- Ba khung [320, 390, 1536](../../output/QA27/R37-browse/toolbar.json) mở Khám phá từ bài thứ ba đã cuộn. Không có ô tìm bị thanh trên che. Trở lại bằng Back giữ đúng 24 mã, tiêu điểm và cùng tọa độ đo trước khi rời bài. Shift+Tab làm hiện thẻ điều hướng đầu tiên từ sát mép trên. Xem [khung khi vào](../../output/QA27/R37-browse/toolbar-explore-390.png) và [khi về](../../output/QA27/R37-browse/toolbar-pop-390.png).
- [Phép đo sau khi chờ danh mục](../../output/QA27/R37-browse/slow-places.json) xác nhận liên kết địa điểm và ảnh Hội An thực sự giải mã. Ba khung có bề rộng ảnh trình duyệt báo lần lượt 300, 366 và 640 px. Nhóm hành động bài hai điểm giữ đúng vị trí tương đối, lệch 0 px ở cả ba khung. [Kiểm trên tuyển tập](../../output/QA27/R37-browse/edition24.json) xác nhận ảnh Đà Lạt sau hai giây. Đây là kiểm tra trạng thái hiển thị, không phải số đo thời gian tải ảnh đầu trên mạng công cộng.
- Máy chủ tìm địa điểm giả lập trả 503 cho từ khóa cũ sau khi đã có phản hồi mới. [Cây truy cập](../../output/QA27/R38-query/proof-access.json) vẫn có 2 kết quả Đà Lạt và Hà Nội. Tab và Shift+Tab tới đúng lựa chọn, Esc trả đúng nút. Điểm số trên là đánh giá tại mốc đã nêu. Không cộng thêm điểm từ số lần chạy.

### Thanh điều hướng khi trở về Hồ sơ

Khi chủ thu hồi cẩm nang ở một tab và người đọc mở bản sao ở tab khác, [ảnh chụp đầu tiên trên 320 px](../../output/QA27/R59-profile-1/raw-320.png) có khoảng trống 165 px phía trên. [Ảnh tiếp theo](../../output/QA27/R59-profile-1/back-320.png) sau hai khung hình đã có thanh trên và thanh dưới ở đúng vị trí, trước khi yêu cầu đưa tab lên trước. [Số đo](../../output/QA27/R59-profile-1/profile-return.json) cho thấy tài liệu vẫn cuộn 165 px. Không kéo trang lên để tạo ảnh thứ hai. [Sau khi cuộn lên đầu](../../output/QA27/R59-profile-1/top-320.png) là một phép thử riêng.

Để kiểm tra điều người đang dùng có thể gặp, [lặp ở một tab](../../output/QA27/R60-foreground-1/foreground.json) với cùng luồng tạo và thu hồi. Ghi khoảng 650 ms từ lúc đường dẫn Hồ sơ hiện ra. Ở cả 323 khung hình, thanh điều hướng có mép trên y = 0 và tâm nút Cộng đồng nhận thao tác. Đã chạm hoặc bấm để đi tiếp sau mỗi lượt. Cột cuối là khoảng thời gian quan sát ở máy thử từ khung đầu đến khi liên kết Viết cẩm nang nhận lại tiêu điểm.

| Trình duyệt và khổ | Lúc vào trang | Khi đã trả tiêu điểm | Số khung | Chờ tiêu điểm |
|---|---|---|---:|---:|
| Edge 320 | [Mở](../../output/QA27/R60-foreground-1/edge-320-initial.png) | [Trở về](../../output/QA27/R60-foreground-1/edge-320-ready.png) | 93 | 138 ms |
| Edge 390 | [Mở](../../output/QA27/R60-foreground-1/edge-390-initial.png) | [Trở về](../../output/QA27/R60-foreground-1/edge-390-ready.png) | 96 | 149 ms |
| Edge 1.536 | [Mở](../../output/QA27/R60-foreground-1/edge-1536-initial.png) | [Trở về](../../output/QA27/R60-foreground-1/edge-1536-ready.png) | 97 | 178 ms |
| WebKit 390 | [Mở](../../output/QA27/R60-foreground-1/webkit-390-initial.png) | [Trở về](../../output/QA27/R60-foreground-1/webkit-390-ready.png) | 37 | 277 ms |

Khoảng trống có trong ảnh chụp đầu của lượt nhiều tab. Chưa có bằng chứng nó tồn tại ở bố cục ổn định hay làm mất đường đi tiếp. Vẫn cần quan sát khi chuyển ứng dụng trên thiết bị cầm tay. Giữ các ảnh gốc và phép kiểm, chưa chỉnh tọa độ của thanh điều hướng.

### Mép vùng nhìn ở lượt cuối

Lượt [R45 nhanh](../../output/QA27/R45-stability/stability.json) ghi 96 vùng bị cắt trong 46 bước. Có 73 tâm ở ngoài vùng vẽ hiện tại. Còn 23 tâm ở trong và nhận đúng thao tác đo hình học. 19 trong 23 trường hợp này nằm ngay biên màn hình. Bốn trường hợp còn lại là hai nhãn của danh sách ngang qua hai bước mỗi nhãn. Kiểm ảnh [R06](../../output/QA27/R45-stability/R06.png) và [R08](../../output/QA27/R45-stability/R08.png) cho thấy phần nội dung cũ dừng trên thanh dưới. Có thể cuộn ngược và dùng bàn phím trong [thử nghiệm thu hẹp](../../output/QA27/R44-touch/dock-motion.json).

| Điều khiển | Lúc đầu | Chạm trực tiếp | Tab rồi phím cách |
|---|---|---|---|
| [Vé tham quan 412](../../output/QA27/R45-stability/R44.png) | Nút qua mép phải 8,39 px | [Đúng danh mục](../../output/QA27/R45-query/rail-edge-412-touch.png), chữ và gạch chân nhìn thấy nhưng hộp còn vượt 9,81 px, sát mép | [Khi có tiêu điểm](../../output/QA27/R45-query/rail-edge-412-keyboard.png) lệch 0,39 px do làm tròn, sau chọn 0 |
| [Bài viết 320](../../output/QA27/R45-stability/R64.png) | Nút qua mép phải 9,97 px | [Đúng thẻ](../../output/QA27/R45-query/rail-edge-320-touch.png), còn 0 px | [Toàn bộ vùng](../../output/QA27/R45-query/rail-edge-320-keyboard.png) nằm trong khung |

[Đo bốn lần độc lập](../../output/QA27/R45-query/rail-edges.json) bằng chạm tại chính tọa độ nhìn thấy hoặc Tab từ mục trước. Chưa có người thử thật đánh giá khả năng phát hiện phần còn lại của dải cuộn. Không dùng kết quả này để công bố mọi điều khiển đều trọn vẹn.

Lượt R44 kiểm lại chuyển động trên [bản đồ](../../output/QA27/R44-touch/motion-map-gate.json) và [menu](../../output/QA27/R44-touch/motion-menu-gate.json), lần lượt 16 chuỗi với 403 khung, 18 chuỗi với 446 khung. Không phát hiện tâm của nút bị nút khác lấy ở phép thử bản đồ hoặc nút chưa nhìn thấy nhận thao tác ở menu. Xem [dấu thời gian theo từng thiết bị](../../output/QA27/R44-touch/motion.json). Đo nhịp khung bằng trình duyệt mô phỏng không thay phép đo GPU trên điện thoại thật.

### Trở về đúng tiêu đề và điều khiển ở mép trên

Trong [phép đo lúc đầu](../../output/QA27/R47-media/kayak.json), ở 320 × 700 có sai lệch 8 px khi lấy mốc trước khi công cụ gọi bấm. [Ảnh lúc đo](../../output/QA27/R47-media/kayak-before-320-back.png) và [sau khi quay lại](../../output/QA27/R47-media/kayak-after-320-back.png) được giữ lại. Tên đích là “Chèo kayak ở Hạ Long”, cùng mã place-ha-long__tren-vinh. Vị trí thẻ phụ thuộc thứ tự gợi ý.

[Lặp cả hai cách bấm](../../output/QA27/R48-media/kayak.json) ghi riêng trước thao tác, khi nhấn, khi phát sự kiện bấm và sau khi về. Công cụ tìm phần tử tự dịch từ 496,703 xuống 488,703 px trước khi nhấn. Chạm tại tâm đang thấy giữ 496,703 px từ đầu đến cuối. Cả sáu lượt chạm hoặc bấm chuột theo tọa độ ở 320, 390, 1.366 px đều lệch 0 px. Sáu lượt dùng công cụ định vị cũng lệch 0 px từ lúc nhấn. Đã thử cả Back và nút trên trang, đối chiếu tiêu điểm, vùng chạm và thứ tự 60 thẻ. Không nâng ngưỡng 4 px khi đo tiêu đề.

[Thanh công cụ bản đồ trên Edge và WebKit](../../output/QA27/R48-media/map-rail.json) ở 320 × 700 có mép dưới y = 56. Năm nút cao 44 px. Mỗi nút có chín điểm dò. Ở đầu trang, 45/45 điểm chạm được. Khi [cuộn 155 px](../../output/QA27/R48-media/top-edge-edge-partial.png), còn 25 điểm nhận thao tác. Khi [cuộn 177 px](../../output/QA27/R48-media/top-edge-edge-hidden.png), không điểm nào nhận thao tác xuyên qua thanh trên. [Tab đến Điểm tiếp theo](../../output/QA27/R48-media/top-edge-edge-tab.png) đưa cụm nút trở lại vùng nhìn và chạm đổi đúng ghim trong cả hai trình duyệt. Ở vị trí trung gian có thể chỉ thấy một phần nút, nên giữ nhận định về độ rõ khi cuộn.
