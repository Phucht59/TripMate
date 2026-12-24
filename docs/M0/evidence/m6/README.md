# M6 · Khám phá và Chi tiết địa điểm

**Cập nhật ngày 24/12/2026** · [Đã phát hành lên heytripmate.me](production.md) sau xác nhận riêng của chủ dự án. Phần bên dưới ghi lại giai đoạn nghiệm thu cục bộ trước khi phát hành.

Bản nghiệm thu cục bộ trên nhánh Tripmate_beta2, từ `503d825b`. Gốc M5 `6be48eae` nằm trong lịch sử của HEAD đầu đợt. Từ bản web M5 kiểm thử `3c0299c9` tới bàn giao chỉ đổi kiểm tra route trong src. Hai commit tiếp theo liên quan tới đóng gói, kiểm thử và hồ sơ phát hành. Toàn bộ phép thử M6 ở đây dùng dữ liệu mô phỏng trên máy. Không áp dụng thay đổi cho website công khai.

## Mở để thử

Trong PowerShell 7 ở gốc repo dùng Node 24, môi trường như [M5](../m5/README.md).

```powershell
pwsh -NoProfile -File .\src\scripts\preview-m6.ps1
```

Hai cửa sổ Edge độc lập. Từ Khám phá, mở ảnh Vịnh Hạ Long, sau đó trở lại và mở bài “Sáng sớm trên boong tàu”. Minh, Linh, bài đăng, hỏi đáp và đánh giá đều là dữ liệu thử. Đóng cả hai cửa sổ để dừng. Không nhập dữ liệu thật. Để chạy tự động, dùng thêm `-Case after` cho đường đọc hoặc `-Case journey` cho hai phiên. Chạy tuần tự để nhường cổng cho emulator.

**Lộ trình xem trong một phút**. Chọn ảnh vịnh để hiểu nơi này có gì. Thử đổi góc nhìn rồi mở album. Trở lại Khám phá, chạm bài của Minh để xem tác giả và ảnh, mở thảo luận rồi đóng. Chọn Lưu bài viết, thử bỏ lưu địa điểm và tải lại. Tìm “cao lầu”, theo nguồn tại Hội An rồi thử Thêm ý tưởng. Đặt mục tiêu về khả năng sử dụng cho đợt thử sau. Chưa có mẫu 5 người dùng bên ngoài.

[Đối chiếu E01–E14](TRACE.md) · [Hiệu năng](PERFORMANCE.md) · [Nguồn và quyền ảnh](SOURCES.md) · [Kiểm tra kỹ thuật](validation/README.md)

| Xem hành trình | Điện thoại mô phỏng | Desktop |
|---|---|---|
| Phim trong Edge | [390 px](film/journey-390.webm) | [1440 px](film/journey-1440.webm) |
| 12 khung từ phim | [Dọc](film/frames-390.jpg) | [Ngang](film/frames-1440.jpg) |
| Ảnh chụp Khám phá | [390 px](matrix/edge-390-explore.png) | [1440 px](matrix/edge-1440-explore.png) |
| Ảnh chụp trang nơi | [390 px](matrix/edge-390-place.png) | [1440 px](matrix/edge-1440-place.png) |
| Đọc ảnh thứ ba trong bài | [390 px](matrix/edge-390-third.png) | [1440 px](matrix/edge-1440-third.png) |

## So sánh ban đầu

Ảnh chụp Edge 159 trên Windows, cùng bộ seed M5. Thứ tự và ID bài được tạo lại mỗi phiên. Mốc trước dùng mã ứng dụng gốc và gắn thêm trình đo. Mốc đầu sau sửa chú trọng điều hướng, chưa bao gồm các lượt thay đổi tiếp theo.

| Thao tác | Trước | Lượt đầu M6 |
|---|---|---|
| Khám phá | [390](before/explore-390.png) · [1440](before/explore-1440.png) | [390](first-pass/explore-390.png) · [1440](first-pass/explore-1440.png) |
| Tìm “ha long” | [390](before/single-390.png) · [1440](before/single-1440.png) | [390](first-pass/single-390.png) · [1440](first-pass/single-1440.png) |
| Vào từ nơi | [390](before/place-390.png) · [1440](before/place-1440.png) | [390](first-pass/place-390.png) · [1440](first-pass/place-1440.png) |
| Vào từ bài | [390](before/story-390.png) · [1440](before/story-1440.png) | [390](first-pass/story-390.png) · [1440](first-pass/story-1440.png) |
| Tìm nội dung | [Kết quả API](before/report.json) | [Kết quả API](first-pass/report.json) · [kayak](first-pass/kayak-390.png) · [đoạn có nguồn](first-pass/note-390.png) |
| Xem sâu | Tại nơi chưa có trình xem ảnh và mục lục | [Ảnh](first-pass/album-390.png) · [Mục lục](first-pass/chapters-390.png) · [Cẩm nang](first-pass/guides-1440.png) |

Ở 390 × 844, ảnh trước 358 × 179, sau 358 × 239. Dòng chọn nội dung bắt đầu ở y=938 và y=590. Ở 1440 × 900, khung 807 × 342 thành 703 × 469. API thí điểm dùng 15 điểm. Khác với phiên công khai được mô tả, “ha long” còn có bài và cẩm nang đủ quyền. Không lấy mốc này để kết luận bố cục một kết quả duy nhất đã đạt.

## Cách đọc

Phương án cũ đặt thông tin thực dụng và các tab trước bài. Người xem phải tìm từng loại dữ liệu, trong khi “Trên vịnh” lặp lại lời dẫn. Phương án M6 đưa ảnh và lời dẫn cạnh nhau khi đủ rộng, nối các chương theo chiều dọc và tách thảo luận khỏi lần mở bài. Mỗi lần vào chỉ có một chủ thể chính. Khi nhảy vào một gợi ý, dòng đánh dấu dẫn tới đoạn có nguồn. Không dùng tên quán được nhắc để tạo địa chỉ hoặc ghim.

```text
Rộng    [Ảnh và các góc nhìn          ][Tên · lời dẫn · thao tác]
        [Mục lục · Bài viết · Ăn & chơi · Cẩm nang · …         ]
                    [Chương đang đọc và đường đi sâu]
Hẹp     [Ảnh]          hoặc   [Người viết · bài đã chọn]
        [Tên · lời dẫn]       [Ảnh · nội dung · thảo luận]
        [Hành động]           [Khám phá nơi]
        [Mục lục · chương]    [Mục lục · chương]
```

Tham chiếu apple-design, layout.md › Visual hierarchy, “Order content by relative importance.” và searching.md › Best practices, “Clearly display the current scope of a search.” Kích thước và nhịp sau đây là quyết định thiết kế TripMate. Chữ hệ thống, tiêu đề 30–44 px, thân 16–18 px, dòng 1,55. Dùng lại bảng màu trong discovery.css. Tỉ lệ tính từ cặp màu phẳng sRGB, chưa thay thế kiểm tra trên ảnh thực.

| Nền | Chữ chính | Phụ | Liên kết |
|---|---|---|---|
| #ffffff | #1c1c1f · 17,00 | #55565b · 7,32 | #b33314 · 6,18 |
| #141416 | #f7f6f5 · 17,05 | #c4c3c7 · 10,49 | #ff9a7b · 8,90 |

Bộ kiểm tra ban đầu phát hiện trang bài giữ độ cuộn của lưới. Đã sửa và thêm phép kiểm tọa độ nội dung đầu bài. So sánh kết quả theo [bảng theo dõi](TRACE.md). Chưa có thử nghiệm người dùng ngoài nhóm QA.

## Đối chiếu cùng dữ liệu

Các cặp dưới đây dùng cùng kích thước và kịch bản. Hai ảnh mồi câu chuyện lấy từ danh mục được phép dùng trong dữ liệu thử. Các ảnh màu ghi “QA” chỉ kiểm kích thước và phân trang. M5 chưa có khai báo “Tôi đã ghé” nên tải cùng bài không có thuộc tính đó. Ảnh, chủ thể, văn bản và danh sách điểm giữ nguyên. Hình trong tài liệu tham chiếu chỉ dùng để so hướng thiết kế.

| Trạng thái | M5 390 · 1440 | M6 390 · 1440 |
|---|---|---|
| Khám phá cùng dữ liệu M5 | [Hẹp](before/explore-390.png) · [Rộng](before/explore-1440.png) | [Hẹp](after/explore-390.png) · [Rộng](after/explore-1440.png) |
| Chỉ một nơi, lọc Địa điểm | [Hẹp](density-m5/one-390.png) · [Rộng](density-m5/one-1440.png) | [Hẹp](density/one-390.png) · [Rộng](density/one-1440.png) |
| Hỏa Lò, một ảnh | [Hẹp](density-m5/sparse-390.png) · [Rộng](density-m5/sparse-1440.png) | [Hẹp](density/sparse-390.png) · [Rộng](density/sparse-1440.png) |
| Hạ Long, vừa | [Hẹp](density-m5/medium-390.png) · [Rộng](density-m5/medium-1440.png) | [Hẹp](density/medium-390.png) · [Rộng](density/medium-1440.png) |
| Hạ Long, thêm 105 ảnh | [Hẹp](density-m5/dense-390.png) · [Rộng](density-m5/dense-1440.png) | [Hẹp](density/dense-390.png) · [Rộng](density/dense-1440.png) |
| Mở bài “Hạ Long buổi sáng” | [Hẹp](before/story-390.png) · [Rộng](before/story-1440.png) | [Hẹp](after/story-390.png) · [Rộng](after/story-1440.png) |
| Album ở trang nơi | [Ảnh tĩnh](before/place-390.png), chưa có album | [Hẹp](after/album-390.png) · [Rộng](after/album-1440.png) |
| Mục lục | [Vị trí tab](before/place-1440.png), chưa có bảng chọn | [Hẹp](after/chapters-390.png) · [Rộng](after/chapters-1440.png) |
| Gợi ý Ăn & chơi | [Hẹp](density-m5/experiences-390.png) · [Rộng](density-m5/experiences-1440.png) | [Hẹp](density/experiences-390.png) · [Rộng](density/experiences-1440.png) |
| Đánh giá | [Hẹp](density-m5/reviews-390.png) · [Rộng](density-m5/reviews-1440.png) | [Hẹp](density/reviews-390.png) · [Rộng](density/reviews-1440.png) |
| Cẩm nang | [Hẹp](density-m5/guides-390.png) · [Rộng](density-m5/guides-1440.png) | [Hẹp](density/guides-390.png) · [Rộng](density/guides-1440.png) |

## Những quyết định sau khi tự dùng thử

- Khi chỉ có một hồ sơ, người đọc cần biết mình nên làm gì tiếp. Đặt trích đoạn có nguồn cạnh ảnh ở màn rộng, nối ngay sau ở màn hẹp. Lựa chọn loại nội dung tách khỏi gu. Mở một món không kích hoạt thao tác lưu nhầm cả thành phố.
- Khi đã chọn bài, tên nơi chỉ là lối ra tổng quan. Giữ ảnh thứ ba theo mã media và mở thảo luận riêng. Ở màn rộng, đặt lối xem album địa điểm vào cột phụ. Thu phần chữ ký và ảnh trong bài để còn thấy chữ. Khi chọn ảnh đứng, giữ đủ khung.
- Mức thưa và dày có cùng thứ tự chương. Không lấy trung bình một trang đánh giá rồi gắn cho cả địa điểm. Khi phần bài còn trang khác, đọc thêm theo chỉ mục câu hỏi để một câu hỏi cũ không bị 20 bài mới che khuất. Khi ít bài thì dùng ngay trang đã tải.
- Tách lỗi từng nguồn. Nếu mất mạng hoặc quyền, từ chối đọc bài riêng. Khi quay lại, dùng độ sâu và vị trí liên kết trên trang mới đã kiểm quyền. Không lưu cả bài, ảnh hoặc dữ liệu cẩm nang trong lịch sử giao diện.
- Đợt đầu gặp nội dung dưới bài nhảy lên khi danh sách về chậm, hiện tượng nhảy về đầu trang và ảnh cùng địa điểm lặp trong lưới. Đã dành chỗ cho mục đầu, ghi tọa độ cạnh liên kết và loại bìa trùng. Màn laptop thấp dùng ảnh mở đầu ngắn hơn. Trong phim có thể thấy các lần chuyển giữa danh mục, album, bài, cẩm nang và Back.

## Vận hành, giới hạn và quay lui

- [Hồ sơ biên tập](SOURCES.md) ghi tác giả, giấy phép và ngày đối chiếu. Danh mục thí điểm kế thừa 15 điểm M5. Có thể tắt nhóm điểm thí điểm theo cơ chế M5. Chưa xác nhận giờ, giá và tuyến tàu cho mọi trường hợp. Việc người dùng ghi đã ghé là tự khai, không suy ra từ lịch cá nhân.
- Truy vấn cộng đồng xếp hạng theo từng cửa sổ có phân quyền. Chỉ các kết quả đã được phép mới vào xếp hạng. Không ước tính tổng từ một trang. Danh sách rất dài có thể cần “Tìm thêm”. Không có chỉ mục tìm kiếm toàn văn toàn hệ thống. Khi quay lại, cơ chế M5 khôi phục tự động tối đa bốn trang bổ sung. Tối đa 24 vị trí gần nhất mỗi loại và mỗi phiên.
- Không có đợt ghi chuyển đổi hàng loạt. API thêm trường tùy chọn, câu hỏi dùng purpose đã có. Hai chỉ mục beta2Posts bổ sung cho bộ lọc câu hỏi kèm placeIds, có hoặc không kèm visibility. Trước khi phát hành cần kiểm tra chỉ mục ở môi trường đích được phê duyệt. Emulator chưa chứng minh chỉ mục sản xuất đã sẵn sàng. Không sửa Rules hoặc cấp thêm quyền.
- Muốn ngừng cấp ảnh bổ sung, dùng `TRIPMATE_PLACE_GALLERY=off`. Muốn dừng nhận và hiện nhãn tự khai, dùng `TRIPMATE_SHARED_VISIT=off`. Tắt ghi chú qua `TRIPMATE_VISITOR_NOTES=off` trả về hồ sơ gốc. [Thử tắt và bật lại](recovery/report.json). Ẩn metadata không xóa tệp đã phát. Nếu cần rút quyền ảnh phải gỡ tệp, tham chiếu và bản cache công khai theo quy trình phát hành.
- Quay lui toàn bộ bằng cách dựng lại web và API đồng bộ từ `503d825b` trong thư mục mới. Ngừng viết trường mới trước khi đổi API. Không xóa bản ghi, lịch, bản nháp hoặc những gì người dùng đã sao chép hợp lệ. Giữ các chỉ mục bổ sung đến khi xác nhận không còn ứng dụng đọc. Đã dựng và chạy riêng bản cũ với dữ liệu thử tương đương. Chưa diễn tập đổi phiên bản trên dữ liệu sản xuất.
- Kiểm mỗi lần mở nguồn, khi trở lại thẻ/cửa sổ và theo chu kỳ 90 giây trên các danh sách M6 đang mở. Giới hạn đợi mạng cho lượt xác nhận nền là 10 giây. Không bảo đảm biến mất tức thì trên màn hình đang đứng yên ở thiết bị khác. Mã 404 khi rút bài và ảnh được kiểm độc lập. Một số lượt kho giả lập còn báo chờ dọn tệp.
- M6 chỉ ở máy local, không đưa lên remote hay tên miền. Thử nội bộ sẵn sàng cho chủ sản phẩm xem giao diện. Chưa đo điện thoại vật lý, trình đọc màn hình, chỉ số ngoài thực địa hay chi phí hóa đơn. Chưa có phê duyệt phát hành M6.
