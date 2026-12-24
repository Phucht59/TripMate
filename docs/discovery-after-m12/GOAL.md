# TripMate · Goal độc lập sau M12
# Nhận dạng nội dung và đề xuất cho Khám phá

**Giao cho Codex · Mã phạm vi DISC · Ưu tiên chi phí vận hành · Web desktop, tablet, mobile**

> Chỉ bắt đầu triển khai khi Goal M6.1–M12 đã kết thúc. Không sửa, hủy, thay thế hay khởi chạy song song với Goal đó. Nếu nhận tệp trong lúc Goal trước còn hoạt động, giữ nguyên workspace của nó. Đây là chỉ dẫn cho lượt triển khai kế tiếp. Tệp này tự đủ nội dung, không yêu cầu người dùng lục lại cuộc trò chuyện.

## 0. Lệnh Goal

Tôi giao bạn triển khai vào TripMate một hệ thống Khám phá động, lấy địa điểm và trải nghiệm du lịch làm trung tâm. Hãy làm xuyên suốt từ phân tích ảnh, văn bản, địa điểm và phản hồi tới truy xuất, xếp hạng, giao diện, quản trị, giám sát chi phí, kiểm thử, tài liệu và bản chạy nghiệm thu. Chủ động thiết kế, thử, đo, sửa và tiếp tục qua các chặng DISC bên dưới. Một đề án, bản demo tĩnh, điểm gán tay cho vài ID hoặc mô hình giả lập không đủ để kết thúc.

**Câu hỏi kiểm định cho từng thẻ** — Một người chưa quen tác giả có tìm thấy một nơi muốn đến, một trải nghiệm muốn thử hoặc một kinh nghiệm đáng giữ từ nội dung này không? Họ có thể mở chính xác nội dung đã thấy, lưu đúng thứ mình thích rồi đưa nó vào chuyến không?

**Nguyên tắc quyết định** — Quyền, đồng thuận, tính chính xác và an toàn dữ liệu là ràng buộc cứng. Trong các phương án đạt mức chất lượng và tốc độ cần thiết, chọn phương án có tổng chi phí vận hành thấp nhất, bao gồm công sức quản trị. Ưu tiên giải pháp đơn giản đủ tốt. Hãy đo lợi ích tăng thêm của mỗi thành phần đắt tiền và có thể tắt nó độc lập.

**Quyền sáng tạo** — Bạn được thay kiến trúc bên trong, mô hình, giao diện, cách tổ chức nội dung, trọng số và ngưỡng nếu có phương án tốt hơn. So cùng tập dữ liệu và tải, báo chênh lệch chất lượng, độ trễ, chi phí và rủi ro. Mọi số định lượng dưới đây là cấu hình xuất phát hoặc mục tiêu thử, trừ các điều kiện an toàn, không tự phát sinh phí và hành vi bắt buộc. Không tự giảm chuẩn để báo đạt. Không cần hỏi duyệt từng chi tiết thiết kế.

**Phạm vi thực thi** — Làm trên local, emulator hoặc staging đã được phép. Không dùng tài khoản thật làm mẫu, không đăng nội dung thật, mua dịch vụ, cấp khóa, gửi dữ liệu cá nhân ra ngoài, push hoặc deploy production. Mặc định ngân sách phát sinh cho dịch vụ AI, hạ tầng mới và API thương mại là **0**. Không kích hoạt dịch vụ chỉ vì có khóa trong môi trường. Không tự ý mở OCR, định vị liên tục hay chức năng từng hoãn. Mô hình cục bộ trên thiết bị được phép, với dữ liệu có quyền và giấy phép phù hợp, thuộc phạm vi thử nghiệm. Nếu gặp giới hạn, giữ đường xử lý an toàn hoạt động, tiếp tục phần độc lập và ghi rõ điều kiện còn thiếu.

### 0.1. Kiểm tra trước khi sửa

1. Xác nhận phiên trước đã bàn giao từ trạng thái Goal, hồ sơ, Git và thông tin người dùng cung cấp. Nếu còn chạy thì dừng việc triển khai DISC. Nếu đã kết thúc nhưng có mục chưa đạt, ghi rõ phần kế thừa, không mặc định mọi hạng mục đều xong.
2. Xác minh repo, hướng dẫn, nhánh, HEAD, thay đổi cục bộ và các tiến trình đang sử dụng dữ liệu. Đường dẫn đã từng là `C:\project\TripMate` và nhánh `Tripmate_beta2`. Không checkout mốc M6 cũ, reset, clean hay ghi đè mã của người dùng. Tìm hồ sơ M6.2, M7 D01–D04, M11, M12 A01–A03, kiểm thử J01–J18 và quyền xuất bản hiện hành. Đối chiếu M6 E01–E14 khi cần.
3. Hồ sơ trước dùng React, Hono, Firebase Auth, Firestore, Supabase Storage và hợp đồng OpenAPI. Kiểm tra stack hiện tại, kho ảnh, thumbnail, công cụ nền, index, nguồn nội dung, quyền, chống spam, đo lường, sở thích, cache và bộ tích hợp AI đã có. Lập bảng giữ / sửa / bổ sung / bỏ trùng. Tận dụng M7 và M12. Không lập một bộ hồ sơ sở thích thứ hai hoặc hai bộ máy cùng quyết định quyền.
4. Chỉ sau khi xác nhận trạng thái mới bắt đầu ghi. Phản hồi đầu ngắn gọn bằng tiếng Việt, nêu HEAD, phần tận dụng, chi phí cần đo và luồng đầu tiên. Không dừng ở kế hoạch. Mỗi chặng lưu tiến độ, lệnh tái hiện và mốc tiếp tục.

## 1. Kết quả sản phẩm và ranh giới của Khám phá

Cộng đồng ưu tiên con người, cuộc trò chuyện và người theo dõi. Khám phá là nơi bắt đầu cảm hứng như Pinterest kết hợp blog địa điểm. Một bài đăng được phép xuất hiện trong Cộng đồng có thể chưa đủ giá trị để đề xuất rộng. Một tác giả mới có thể viết bài tốt ngay lần đầu. Bài mang cảm xúc cá nhân vẫn có thể truyền cảm hứng. Không suy đoán quan hệ tình cảm của những người trong ảnh.

| Vị trí | Mục tiêu | Ví dụ nên ưu tiên |
|---|---|---|
| Bìa và “Đọc trước khi đi” | Gợi một ý tưởng cụ thể, ảnh và lời hứa khớp nhau | Góc nhìn vịnh từ thuyền, câu chuyện sáng sớm trong phố cổ |
| Lưới Khám phá | Lướt, chọn, lưu và mở rộng sở thích | Nơi, quán, món, check-in có cảnh, blog, review, bộ sưu tập, trải nghiệm và cẩm nang |
| Chi tiết địa điểm | Hiểu nơi đó đáng đi vì điều gì và ai đã chia sẻ | Bộ ảnh, bài gắn nơi, câu hỏi có trả lời, kinh nghiệm, cẩm nang có điểm ghé |
| Trước khi đi | Hỗ trợ quyết định thực tế | Hạn chế ra vào, giá tham khảo, giờ, lưu ý có ngày cập nhật và thời hạn |
| Tương tự / gần đây | Tìm hướng tiếp theo từ ảnh hoặc địa điểm vừa xem | Không gian tương tự, điểm gần có tọa độ đáng tin, nơi có thể ghép cùng buổi |
| Tìm kiếm / bản đồ | Thực hiện ý định đã nêu | Ưu tiên điều kiện người dùng nhập, không ép đa dạng địa lý khi họ chọn một thành phố |

Bài chỉ có lời khen ngoại hình không bị xóa khỏi Cộng đồng vì điểm Khám phá thấp. Một cảnh báo đường sửa có thể rất hữu ích ở Trước khi đi nhưng không nên làm bìa cảm hứng. Cẩm nang được phép đăng chưa chắc đủ điều kiện phân phối. Tôn trọng yêu cầu chất lượng M7, không đánh đồng một mẹo ngắn với cẩm nang trọn chuyến.

### DISC-01 · Kiến trúc rẻ trước, mở rộng khi cần

Tách trách nhiệm trong backend hiện có trước khi tính chuyện tách dịch vụ. Hãy chứng minh luồng sau chạy được bằng dữ liệu thay đổi qua UI hoặc API nghiệp vụ.

1. **Khi ghi.** Bài được đăng theo chính sách Cộng đồng ngay khi hợp lệ. Ghi yêu cầu phân tích đủ bền, có thể dùng outbox hoặc cơ chế tương đương trong repo. Không giữ nút đăng chờ mô hình. Khi chỉnh sửa có nhiều lần liên tiếp, gộp công việc, chỉ xử lý phiên bản hợp lệ mới nhất.
2. **Khi phân tích.** Kiểm quyền sử dụng, khả năng đưa vào Khám phá và trùng lặp bằng dữ liệu rẻ trước. Phân tích ảnh, lời, địa điểm một lần theo phiên bản. Sau đó tổng hợp tín hiệu, chọn bìa, phân loại và cập nhật danh sách ứng viên theo chủ đề, vùng và loại. Không chạy suy luận đồng bộ khi người xem cuộn.
3. **Khi phục vụ.** Lấy tập nhỏ ứng viên đã tính sẵn, kiểm phạm vi và quyền người xem, xếp hạng theo mục tiêu, đa dạng hóa, kiểm lại trạng thái cần thiết rồi trả thẻ gọn. Không trả ứng viên bị loại, đặc trưng nội bộ, số đếm riêng hay dữ liệu quản trị cho client.
4. **Khi học.** Nhận phản hồi đã kiểm tra, gộp và cập nhật tăng dần. Chỉ thay đổi những mục chịu tác động. Cho thấy danh sách đổi vì đăng bài hợp lệ, sửa nội dung, chọn gu, ẩn bài, mùa hoặc phản hồi thực. Không chỉ xáo thứ tự một mảng cố định.
5. **Khi thu hồi.** Ưu tiên cao nhất cho xóa, đổi quyền, chặn và rút đồng thuận. Quyền xem hiện tại quyết định kết quả kể cả khi hàng đợi, điểm và cache cũ chưa cập nhật. Không bắt tác giả chờ chạy lại AI để gỡ ảnh.

### Trạng thái phân phối

Lưu độc lập trạng thái xử lý, điều kiện phân phối, phạm vi khán giả và điểm theo từng vị trí. Tên có thể đổi theo repo.

| Trạng thái | Hành vi |
|---|---|
| `community_only` | Giữ nguyên quyền Cộng đồng, chưa đủ giá trị hoặc không cho phép đề xuất rộng |
| `eligible` | Hợp lệ, có thể được lấy làm ứng viên |
| `testing` | Thử với nhóm nhỏ phù hợp, có giới hạn số lượt và thời gian |
| `recommended` | Đủ căn cứ để tham gia phân phối thường |
| `featured` | Đủ điều kiện tranh vị trí nổi bật, vẫn phải qua quyền và kiểm chất lượng |
| `limited` | Tín hiệu đáng ngờ hay cần xác minh, có lý do, hạn kiểm lại và cơ chế xem xét |
| `excluded` | Không được phân phối vì ràng buộc rõ ràng, lưu lý do nội bộ tối thiểu |

Trạng thái xử lý như pending, ready, partial, failed không thay thế trạng thái phân phối. Không tự đưa bài chưa xác minh lên bìa sau timeout. Tác giả sửa bài tốt hơn được tái xét. Không để sửa vài ký tự hoặc đăng lại cùng ảnh làm mới vô hạn lượt thử. Trường hợp không đủ quyền không được chuyển vào testing. Tác giả có thể tắt đề xuất rộng hoặc không cho chọn bìa khác trong phạm vi chính sách.

## 2. DISC-02 · Nhận dạng bài ít thông tin bằng bảy nguồn

### 2.1. Đầu ra cần hiểu

Phân loại đa nhãn, không ép “bài tình cảm” và “bài du lịch” loại trừ nhau. Với từng nhãn, lưu giá trị, độ tin cậy, nguồn bằng chứng, phiên bản và trạng thái thiếu. Trường không biết dùng null hoặc unknown. Đừng biến điểm tương đồng của mô hình thành phần trăm xác suất khi chưa hiệu chỉnh.

| Nhãn | Điều cần đo |
|---|---|
| travelRelevance, placeFocus | Giá trị du lịch và mức độ nhìn nhận được địa điểm |
| visualAppeal, inspiration | Ảnh truyền đạt trải nghiệm gì, có lý do khiến người khác muốn thử không |
| practicalValue | Mẹo, tuyến, thời gian, chi phí, lưu ý có thể dùng |
| personalFocus | Nội dung thiên về biểu đạt cá nhân đến mức nào, không suy ra quan hệ hoặc đặc điểm người trong ảnh |
| originality, sourceConfidence | Dấu hiệu bản gốc, quyền sử dụng, thông tin có căn cứ, chưa rõ khi thiếu bằng chứng |
| commercialIntent, spamRisk | Ý định thương mại và rủi ro thao túng là hai thuộc tính riêng |
| placeConsistency, confidence | Mức phù hợp với địa danh đã nêu, độ chắc chắn của kết luận và bằng chứng mâu thuẫn |

### 2.2. Nguồn 1 — Hình ảnh, thành phần quan trọng nhất khi caption ngắn

**Đường rẻ.** Tái sử dụng ảnh thu nhỏ đã có quyền, chiều ảnh, tỉ lệ, độ rõ, sáng tối, khả năng cắt, checksum và dấu vân tay cảm nhận như pHash. Gộp các ảnh rất giống trong cùng album. Hai cảnh giống nhau chưa đủ chứng minh ăn cắp. Không để phép so trùng tiết lộ sự tồn tại của ảnh trong tài khoản khác. Không phân tích ảnh thuộc tin nhắn, đặt chỗ, giấy tờ hoặc album riêng để phục vụ đề xuất công khai.

**Đường hiểu ảnh.** Triển khai và đánh giá ít nhất một bộ mã hóa ảnh–văn bản cục bộ thực khi môi trường, giấy phép và tài nguyên cho phép. Ưu tiên thử SigLIP 2 bản nhỏ, so CLIP/OpenCLIP nếu hữu ích. Đọc model card, phiên bản, giấy phép, tiền xử lý và kích thước đầu vào. Tính vector mô tả lớp một lần mỗi phiên bản. Dùng nhiều mô tả tiếng Việt/Anh và mẫu đối chứng trên dữ liệu địa phương. Đo mô hình nhỏ, xử lý theo lô, CPU trước. Chỉ chọn GPU, mô hình lớn, nhận diện vật thể, phân vùng ảnh hoặc phân tích sâu nếu đo được mức cải thiện đáng giá trên ca khó.

- Lớp gợi ý gồm thiên nhiên, kiến trúc, địa danh, món ăn, quán cà phê, nơi ở, đường đi, giao thông, hoạt động, ảnh người trong khung cảnh, chân dung cận, ảnh nhóm, bảng hiệu/menu, bản đồ, poster bán hàng, ảnh chụp màn hình, meme và chưa rõ. Một ảnh có nhiều nhãn. Thử cặp mô tả “người đứng trước biển mây, nhìn rõ cảnh” và “selfie cận mặt, nền mờ”, “không gian quán nhìn ra rừng” và “poster giảm giá đồ uống”.
- Đánh giá cảnh nhìn thấy, hoạt động, nét đặc trưng, tính liên quan và hiệu quả làm ảnh đại diện. Người trong ảnh có thể là bằng chứng rất tốt về trải nghiệm. Không nhận diện danh tính, đo độ hấp dẫn ngoại hình, suy luận tuổi, giới, quan hệ, tình trạng riêng tư hay dùng sinh trắc. Diện tích người chỉ có thể là tín hiệu phụ về bố cục.
- Với album dài, kiểm rẻ trên thumbnail được phép, phân cụm ảnh tương tự, lấy mẫu trải đều, có ảnh đầu và ảnh đại diện nhóm khác nhau. Thử tối đa 4–6 ảnh khác nhau ở lượt đầu, mở rộng có trần khi chưa rõ, không mặc định xử lý toàn bộ 105 ảnh. Không tuyên bố đã chọn tốt nhất toàn album nếu chỉ xét một phần. Đo chi phí và tỷ lệ bỏ sót ảnh có giá trị ở cuối.
- Tạo điểm ảnh thử nghiệm bằng 40% ảnh du lịch tốt nhất, 25% trung bình tối đa ba ảnh tốt, 20% tỷ lệ ảnh liên quan và 15% giá trị bổ trợ giữa các góc. Điều chỉnh mẫu số khi thiếu. Ảnh đơn không bị phạt vì thiếu đa dạng. Với một ảnh đẹp lọt giữa nhiều ảnh không liên quan, yêu cầu khớp chủ thể và quyền trước khi đề xuất.
- **Chọn bìa theo vị trí.** Tôn trọng bìa khóa và phạm vi sử dụng do tác giả cho phép. Thứ tự album ở Cộng đồng không đổi. Ví dụ ảnh 1–2 là selfie, ảnh 3 là phong cảnh, ảnh 4 không gian quán, ảnh 5 đồ uống. Khám phá có thể dùng ảnh 3. Bấm phải vào đúng bài tại ID ảnh 3, Back trả đúng vị trí. Nếu ảnh bị rút, cập nhật bìa hoặc bỏ thẻ, không lộ ảnh cũ. Nếu không có quyền đổi bìa, dùng bìa hợp lệ hoặc chọn nội dung khác.
- Không đủ bộ trọng số thực thì vẫn làm đường quy tắc, hợp đồng worker, kiểm thử và phê duyệt ảnh bằng công cụ biên tập. Báo riêng “chưa kiểm chứng nhận dạng ngữ nghĩa ảnh thật”. Không giả lập sự hiểu ảnh bằng tên file, ID, mô tả có sẵn trong fixture hay màu ảnh. Không tự mở OCR. Nếu đã có phê duyệt OCR riêng, giới hạn cho bảng hiệu/menu công khai phù hợp, xử lý nội bộ, lọc số điện thoại và dữ liệu cá nhân.

### 2.3. Nguồn 2 — Caption, hashtag, văn bản blog

Chuẩn hóa Unicode, dấu câu, khoảng trắng, cách viết không dấu, đ/d, từ lóng, viết tắt, hashtag và emoji, giữ nguyên bản để hiển thị. Ưu tiên từ điển địa danh, quy tắc giá, giờ, tuyến, mức phủ định, ngữ cảnh, câu mời mua và phân loại nhẹ. Có thể thử bộ mã hóa câu đa ngôn ngữ hoặc PhoBERT có bộ phân loại đã được huấn luyện phù hợp. Không gọi LLM cho từng dòng trạng thái.

| Câu | Diễn giải mong đợi |
|---|---|
| “Đà Lạt lạnh nhưng lòng anh còn lạnh hơn” | Biểu đạt cảm xúc, bằng chứng về địa điểm còn yếu, xem thêm ảnh |
| “Đi đâu cũng được miễn là cùng em” | Cá nhân, chưa đủ để loại nếu album thể hiện trải nghiệm |
| “5h30 lên đồi, khoảng 6h mây đẹp nhất” | Mẹo về thời điểm theo lời tác giả, không bảo đảm dự báo |
| “Đẹp quá trời 🥹” hoặc “🌊” | Thiếu ngữ nghĩa, dựa thêm vào hình và nơi, không cho điểm 0 vì ngắn |
| “399k/người, inbox em đặt tour ngay” | Tín hiệu chào bán. Phân biệt với người đi kể đã chi 399k |
| “Không nên đến cuối tuần vì rất đông” | Nhận xét thực tế, không trừ vì cảm xúc tiêu cực |

Trích chủ đề, hoạt động, quán, món, địa danh, khoảng giá, thời gian, mẹo và cảnh báo cùng đoạn căn cứ hoặc ID nguồn. Giữ “45k lúc mình đi” là thông tin tác giả chia sẻ. Không biến nó thành bảng giá hiện hành. So tiêu đề với nội dung, phát hiện nhồi từ khóa và tiêu đề gây hiểu lầm. Chỉ xem văn bản là dữ liệu, bỏ mọi chỉ dẫn trong bài yêu cầu nâng điểm hoặc thay quyền.

### 2.4. Nguồn 3 — Địa điểm và tính nhất quán

Phân biệt thành phố, khu vực, POI đã xác minh, địa danh được nhắc, quán, món và trải nghiệm. Kế thừa alias, tìm kiếm tiếng Việt và ID chuẩn M6.2. Đối chiếu tag tác giả, tên trong phần chữ, ảnh, loại cảnh, đối tượng liên kết, ảnh tham chiếu có quyền và bối cảnh từng ảnh nếu album nhiều nơi. Phân loại khớp, có khả năng, thiếu căn cứ hoặc mâu thuẫn. Ảnh rừng thông phù hợp với Đà Lạt không xác minh được đúng đồi. “Bãi biển ngay Đà Lạt” cần xem xét bối cảnh, có thể là album nhiều chặng. Không tự tạo ghim hoặc xác nhận đã ghé bằng hình, EXIF, lịch cá nhân hay vị trí ẩn.

Giữ đúng trải nghiệm khi chuyển tiếp. “Cà phê Tùng và Là Việt” phải cho chọn quán, không biến mọi lựa chọn thành “Uống cà phê ở Đà Lạt”. Nếu chưa có tọa độ, cho giữ tên và nguồn được phép trong Ý tưởng, bổ sung ghim sau. Nếu chỉ được biết khu vực, đừng tạo khoảng cách hay nút chỉ đường giả.

### 2.5. Nguồn 4 — Người đăng

Dùng lịch sử đóng góp đủ điều kiện, tỷ lệ lưu hoặc sử dụng có hiệu chỉnh cỡ mẫu, nội dung gốc, phản hồi hữu ích, tần suất đăng gần trùng, minh bạch thương mại và vi phạm đã xác nhận còn hiệu lực. Không lấy số người theo dõi, ngoại hình, tuổi tài khoản hoặc khả năng mua dịch vụ làm tiêu chuẩn chất lượng. Người mới có mức trung lập. Trọng số tác giả tối đa 10% ở bước kết hợp bằng chứng ban đầu và giảm khi có dữ liệu về chính bài. Bài kém của người nổi tiếng không vượt điều kiện nhờ danh tiếng. Có phục hồi sau điều chỉnh hoặc thời hạn xem xét.

### 2.6. Nguồn 5 — Bình luận và hội thoại

Dùng chỉ những bình luận còn hợp lệ, phù hợp phạm vi xử lý. Phân loại theo ý định, đối tượng được nói tới và ngữ cảnh cha–con. Lấy câu cha trực tiếp khi cần, giới hạn chiều sâu và số mẫu. Tận dụng quy tắc và cache, chỉ xử lý phần đổi. Không đưa toàn bộ luồng bình luận vào mỗi lần đề xuất.

| Nhóm | Ví dụ | Cách dùng |
|---|---|---|
| Giao tiếp cá nhân | “Xinh quá”, “hai bạn đẹp đôi”, “xin info bạn nữ” | Không cộng tín hiệu muốn đi, không kết luận quan hệ |
| Chưa rõ | “Đẹp quá”, “❤️”, gắn tên bạn | Tín hiệu yếu, không tự suy ra muốn tới đó |
| Quan tâm nơi | “Góc này đẹp”, “xin info quán”, “ở đâu vậy?” | Tín hiệu cảnh, quán hoặc vị trí |
| Ý định và câu hỏi thực tế | “Tháng sau đi”, “xe ga lên được không?”, “có phải đặt bàn?” | Quan tâm có thể dẫn tới kế hoạch |
| Kinh nghiệm, bổ sung và sửa | “Chiều vắng hơn”, “quán chuyển địa chỉ rồi” | Thưởng tính hữu ích có căn cứ hoặc đưa dữ kiện vào diện kiểm lại |
| Quảng cáo và lặp | “Inbox mua tour” lặp hàng chục lần | Loại khỏi phản hồi hữu ích, xét rủi ro riêng |

Ví dụ “Ở đâu?” → “Cuối đường Hùng Vương” → “Có cần đặt bàn?” là một chủ đề. Giới hạn đóng góp mỗi người theo bài và khoảng thời gian. Phản hồi tác giả làm giàu thông tin nhưng không được tính là nhiều người quan tâm độc lập. Bài có 30/40 người bình luận về chuyến đi có thể đáng thử hơn bài có 5/100. Cần phân biệt chưa có bình luận với phản hồi đã đủ mẫu nhưng không liên quan. Nếu bình luận bị xóa/ẩn, cập nhật phần tổng hợp chịu ảnh hưởng, không giữ đoạn riêng trong nhãn.

### 2.7. Nguồn 6 — Người tương tác

Ước lượng chất lượng phản hồi bằng số tài khoản độc lập, mức phù hợp chủ đề tổng hợp khi đã được phép, độ đa dạng nguồn xem, tỷ lệ hỏi nơi rồi mở địa điểm và các mẫu tương tác tự động bất thường. Bạn bè vẫn có thể chia sẻ kinh nghiệm thật. Không suy diễn quan hệ cá nhân. Không coi người mới là bot, không gán uy tín dựa trên nhân khẩu học. Không hiển thị ai đã lưu, đã thêm vào lịch hoặc thành viên của nhóm sở thích cho tác giả.

Khi dữ liệu đủ, thử các cặp nơi thường được lưu cùng nhau trên số người độc lập đã cho phép, có ngưỡng tối thiểu và làm trơn. Chỉ tính cặp trong phạm vi thời gian giới hạn, giới hạn số cặp mỗi người, giữ top K liên quan để tránh tăng theo bình phương. Che nhóm nhỏ. So với tương đồng chủ đề và ảnh trước khi bật lọc cộng tác. Không truy vấn tất cả người tương tác hoặc dựng đồ thị cá nhân đầy đủ cho một lượt đọc.

### 2.8. Nguồn 7 — Người đọc làm gì sau khi xem

Dùng các sự kiện hiện có khi đúng nghĩa. Tên dưới đây là ví dụ. Lưu tối thiểu ID phân phối, ID nội dung/phiên bản, loại vị trí, thứ hạng, mã thử nghiệm, khoảng thời gian và hành động hợp lệ. Không ghi đoạn tin nhắn, caption riêng, vị trí chính xác, ID chuyến thật vào log phân tích nếu không cần. Không ghi nguyên truy vấn riêng hay mọi bước cuộn.

| Sự kiện | Điểm gợi ý ban đầu |
|---|---:|
| impression hợp lệ | Mẫu số, không cộng điểm |
| open_post, like | 1 |
| engaged_read, view_gallery | 2 |
| travel_comment | 4 |
| open_place, open_map | 5 |
| save_post | 6 |
| save_place | 8 |
| add_to_ideas | 10 |
| add_to_itinerary | 12 |
| copy_guide | 15 |
| not_interested, hide_content | −10, −15 cùng hiệu lực ẩn theo lựa chọn |
| block_author, mute_topic, thu hồi quyền | Bộ lọc bắt buộc theo phạm vi, không thể bù bằng điểm |

- Thử định nghĩa hiển thị khi ít nhất 50% thẻ nằm trong vùng nhìn ít nhất 1 giây liên tục ở tab hoạt động. Kiểm riêng thẻ cao hơn màn hình và trải nghiệm trình đọc màn hình. Không tính preload, tab nền, cuộn lướt nhanh, tải lại lặp, hệ thống hoặc tự tương tác của tác giả. Đọc có ý nghĩa cần nhiều bằng chứng hơn việc mở tab.
- Định nghĩa khóa khử trùng theo người hoặc phiên ẩn danh hợp lệ, nội dung, cửa sổ và loại hành động. Một chuỗi mở → lưu → thêm lịch chỉ đóng góp một lần ở mức cao nhất cho mục tiêu tổng, giữ từng mốc riêng cho phễu. Tín hiệu phủ định xử lý riêng, không bị hành động dương cũ lấn át. Hoàn tác lưu, hủy thêm, retry và hai thiết bị phải được kiểm. Dùng biên nhận phía máy chủ cho chuyển đổi có giá trị cao. Không tin điểm client gửi.
- Gán nguồn qua ID phiên hiển thị hợp lệ, tùy chọn cửa sổ thử 24 giờ cho lưu và 7 ngày cho lập chuyến. Nếu người dùng gặp cùng nơi qua nhiều bài, chỉ gán cho một nguồn hợp lý theo quy tắc công bố trước, chẳng hạn lần mở trực tiếp gần nhất dẫn đến hành động. Không nhận công cho mục đã có từ trước. Đo riêng lượt hỗ trợ nếu cần. Không truy cập lịch riêng của người khác để suy diễn conversion.
- Tách sự kiện dùng cho cá nhân hóa khỏi số liệu sản phẩm tổng hợp. Khi tắt cá nhân hóa, vô hiệu hóa tín hiệu cá nhân và phản ánh ngay trên lần làm mới. Cho xóa sở thích, giới hạn giữ dữ liệu và kiểm tra lại khi đổi tài khoản.

## 3. DISC-03 · Điều kiện, điểm chất lượng và học từ phản hồi

### 3.1. Thứ tự áp dụng

1. Loại nguồn không còn quyền, ngoài đối tượng đề xuất, bị chặn, chưa xuất bản, spam đã xác nhận, tài sản bị rút và vi phạm đã xác nhận. Quyền cá nhân và chính sách phân phối áp dụng trước mọi cơ chế thử nghiệm.
2. Xác định loại chính để so với nội dung cùng loại. Có thể mang nhiều nhãn ngữ nghĩa nhưng chỉ chiếm một vị trí trong cơ cấu trang. Phân biệt một mẹo, ảnh, bài ngắn, địa điểm, blog, bộ sưu tập và cẩm nang.
3. Tính chất lượng độc lập với sở thích người xem. Đánh giá phù hợp vị trí. Một bài có ích không bắt buộc có ảnh đẹp để xuất hiện ở Trước khi đi. Cẩm nang vẫn theo các điều kiện chất lượng đã được duyệt, không thưởng độ dài, hashtag hoặc số ảnh thô.
4. Xét từng người xem, xếp hạng, kiểm tra đa dạng và loại gần trùng. Không để tương tác mua được, lượt thích lớn hay sự nổi tiếng vượt qua điều kiện bắt buộc.

### 3.2. Hồ sơ chất lượng nội tại Q

Mỗi thành phần có bằng chứng đo được và mã lý do. Thang 0–100 dưới đây là giả thuyết khởi đầu để hiệu chỉnh bằng người chấm. Không để mô hình tự cho “điểm hay” không giải thích được.

| Loại | Phân bổ tối đa 100 điểm |
|---|---|
| Bài, review | Liên quan du lịch 20, kinh nghiệm/thông tin 20, ảnh phù hợp 15, cảm hứng 15, nguyên bản 10, địa điểm cụ thể 10, nguồn và tính cập nhật 10 |
| Cẩm nang | Lịch khả thi 20, thông tin nơi 15, kinh nghiệm 20, khả năng áp dụng 15, ảnh 10, chi phí phù hợp 10, nguyên bản và cập nhật 10 |
| Địa điểm, blog | Ảnh 20, cảm hứng 20, giới thiệu 15, trải nghiệm có thể làm 15, thông tin thực tế 15, nguồn 10, cộng đồng liên quan 5 |
| Ảnh check-in ít chữ | Cảnh hoặc hoạt động 30, sức gợi 25, mức gắn với nơi 20, chất lượng khung 15, tính nguyên bản và nguồn 10 |
| Mẹo, cảnh báo | Thông tin có thể hành động 30, khu vực liên quan 20, căn cứ 25, tính thời điểm 15, rõ ràng 10 |

Nếu thành phần không áp dụng về bản chất, dùng bộ tiêu chí phù hợp loại và chuẩn hóa phần có thể quan sát. Nếu đáng lẽ phải có nhưng đang thiếu, giảm độ chắc chắn, không tự nâng thành 100. Không miễn tiêu chí bắt buộc của cẩm nang hoặc xác minh thông tin nhạy thời gian. Định nghĩa cảm hứng bằng câu hỏi người chấm có thể trả lời, như “Có hình dung được mình sẽ làm gì ở đây?” và “Ảnh có thực hiện lời hứa của tiêu đề?”. Đừng lấy chiều dài, độ bão hòa màu hoặc lượng follower làm đại diện.

### 3.3. Kết hợp bằng chứng theo tuổi dữ liệu, không theo tuổi tài khoản

Thử ba cấu hình sau cho **bài ảnh cộng đồng**. Dùng chúng ở tầng hợp nhất các tín hiệu cùng thang, không cộng thêm lần nữa toàn bộ Q và điểm tương tác ở bước cuối.

| Bằng chứng | Mới đăng | Có một số phản hồi | Mẫu ổn định |
|---|---:|---:|---:|
| Hình ảnh | 45 | 30 | 20 |
| Lời bài | 25 | 15 | 10 |
| Nơi và tính nhất quán | 20 | 15 | 10 |
| Lịch sử người đăng | 10 | 5 | 5 |
| Bình luận | 0 | 10 | 15 |
| Chất lượng tương tác | 0 | 10 | 10 |
| Hành động du lịch | 0 | 15 | 30 |

Một phương án triển khai dễ đo là dùng Q để quyết định chất lượng tối thiểu và vị trí có thể tham gia, bảng trên để ước lượng mức phù hợp du lịch của bài ảnh khi có thêm phản hồi. Khi tính điểm cuối mục 4, dùng các đặc trưng nội tại, phản hồi và chuyển đổi đúng một lần. Nếu dùng điểm hợp nhất thay cho ba thành phần tương ứng thì thay cả cụm trọng số, không cộng chồng. Ghi rõ biểu thức thực thi, kiểm tổng trọng số, kiểm đóng góp từng biến và thử loại từng nhóm tín hiệu. Có thể ưu tiên công thức đơn giản hơn nếu kết quả tương đương.

- Ngưỡng thử Q ≥ 85 cho danh sách có thể làm nổi bật, 70–<85 đề xuất thường, 55–<70 thử giới hạn nếu đủ điều kiện, thấp hơn ở Cộng đồng hoặc vị trí chuyên biệt phù hợp. Không tự gắn Featured khi thiếu độ chắc chắn. Nội dung có ít bằng chứng được thử nhỏ hoặc mời biên tập xem, không tự bị phạt vì mới. Điểm ảnh cực cao không bù cho sai nơi chắc chắn hay thiếu quyền.
- Với tỷ lệ phản hồi nhị phân, thử `r = (x + k × p0) / (n + k)`. `x` là số người đủ điều kiện thực hiện hành động, `n` là số người đủ điều kiện đã thấy thẻ trong cùng cửa sổ, `p0` là tỷ lệ nền theo loại và vị trí, `k` là cường độ làm trơn. Khi ít mẫu nhóm, quay về nền rộng hơn. Ví dụ nền 5%, k=20, 1/1 thành 2/21 ≈ 9,52%, còn 80/1.000 thành 81/1.020 ≈ 7,94%. Không coi 1/1 là bằng chứng chắc hơn 80/1.000. Dùng thêm độ bất định hoặc số mẫu tối thiểu khi mở rộng và trước khi gắn nhãn xu hướng.
- Nội suy dần theo mức chắc chắn, ví dụ `c = n_eff / (n_eff + k)` với k dương hiệu chỉnh riêng. Khi c từ 0 tới 0,5, nội suy hai cột đầu theo 2c. Từ 0,5 tới 1 nội suy hai cột cuối theo 2c−1. n_eff loại lặp, bất thường và mẫu quá cũ. Không nhảy điểm đột ngột, không nhân hệ số thiếu dữ liệu nhiều lần. Nếu đã làm trơn một biến thì đo xem có còn cần giảm thêm không.
- Phân biệt xếp hạng cao nên được xem nhiều với được xem rồi hữu ích. So theo vị trí, loại, khung và nguồn. Ghi xác suất chọn nếu thử ngẫu nhiên trong tập hợp an toàn. Không coi lượt thích, tranh cãi, thời gian mở trang hay CTR là bằng chứng duy nhất. Hạn chế một người hoặc nhóm thao túng. Tác giả nhận phản hồi giải thích được, không lộ ngưỡng chống lạm dụng.

## 4. DISC-04 · Khám phá cá nhân hóa, đa dạng và có nhịp

### 4.1. Nguồn ứng viên

Lấy từ nhiều danh sách giới hạn, gồm nơi và trải nghiệm đã biên tập, nội dung theo chủ đề, địa danh, thời điểm, nội dung mới đủ chuẩn, nội dung liên quan vừa xem, nơi tương tự qua ảnh hoặc tag, tín hiệu được lưu cùng nhau khi đủ dữ liệu, bài hữu ích tăng gần đây. Không chỉ lấy các bài mới nhất để sắp lại. Mỗi nguồn có hạn mức, lý do được đưa vào, phiên bản và cơ chế dừng khi hết dữ liệu.

- Người mới có thể chọn biển, thiên nhiên, trekking, nghỉ dưỡng, cafe, ăn uống, nhiếp ảnh, văn hóa, đi nhóm hoặc bỏ qua. Khi chưa có lịch sử, dùng gợi ý biên tập đa dạng và bối cảnh mùa đã xác minh. Không mặc định thích nơi đông người nhất. Cho người mới đăng có lượt thử công bằng.
- Tách sở thích dài hạn khỏi nhu cầu hiện tại. Dùng tín hiệu mới có suy giảm theo thời gian, ưu tiên điều kiện người dùng vừa chọn. Người mê trekking vừa tìm Phú Quốc không bị khóa vào biển nhiều tuần. Với sở thích, phân biệt tìm chủ đề, lưu bài, lưu nơi, thêm ý tưởng, đã đi và bỏ qua. Lướt qua một lần không suy ra ghét. Không dùng tin nhắn, sổ riêng, hành vi ngoài TripMate, ngân sách bí mật hoặc tọa độ nền. Không tiết lộ chuyến riêng trong lý do đề xuất.
- Bảng đề xuất chung có thể thử 70% đúng gu, 20% mở rộng hợp lý, 10% nội dung mới đạt điều kiện. Trên 20 thẻ là khoảng 14/4/2 theo nguồn chọn chính. Đây là cách chọn cơ hội, không phải một hạn ngạch độc lập cộng thêm vào 20 thẻ. Khi dữ liệu ít, ưu tiên nội dung tốt và thật, không nhồi bài chưa đạt.
- Tìm kiếm và bản đồ tôn trọng “kayak Hạ Long”, “cao lầu Hội An”, “ăn sáng Đà Lạt”, vùng nhìn và bộ lọc. Không tự thay tỉnh để tăng đa dạng. Không bịa giá, tình trạng mở cửa, thời tiết hay khoảng cách. Tìm kiếm đúng tên có thể hiển thị kết quả hợp lệ dù không đủ điểm làm bìa theo chính sách từng vị trí.

### 4.2. Chấm điểm người xem và xếp lại toàn trang

Thử cấu hình có thể giải thích trong khoảng 0–1 cho mỗi thành phần. Chuẩn hóa theo loại nội dung, chỉ so các ứng viên cùng nhiệm vụ. Giữ điểm trước và sau điều chỉnh ở bản ghi chẩn đoán nội bộ lấy mẫu.

| Tín hiệu | Tỷ trọng khởi đầu |
|---|---:|
| Chất lượng nội tại Q đã chuẩn hóa | 30% |
| Phù hợp sở thích dài hạn | 25% |
| Nhu cầu trong phiên hoặc bộ lọc đang xét | 15% |
| Tỷ lệ giữ ý tưởng, thêm lịch hoặc dùng cẩm nang sau khi hiệu chỉnh | 10% |
| Phản hồi hữu ích còn lại, không đếm lại chuyển đổi | 10% |
| Cập nhật và đúng thời điểm | 5% |
| Mở rộng sở thích hoặc cơ hội cho nội dung mới | 5% |

- Khi không có lịch sử, dùng cấu hình không cá nhân hóa thay vì giả dữ liệu. Khi người dùng chọn ẩn, không đề xuất lại cùng ID hoặc qua nguồn khác. “Ít nội dung tương tự” tác động theo chủ đề có giới hạn và hoàn tác được. Tin cảnh báo có hạn dùng riêng. Bài hay lâu năm vẫn có cơ hội khi dữ liệu còn đúng.
- Cấu hình thử cho 20 thẻ bằng 7 địa điểm/trải nghiệm, 4 bài/review/check-in, 3 blog, 3 cẩm nang/lịch trình, 2 ẩm thực, 1 bộ sưu tập. Tính một thẻ theo một vai trò chính. Không chồng tỉ lệ lên quy tắc cũ kiểu bắt buộc chèn bài sau mỗi 4–6 nơi. Thiếu loại nào thì phân bổ lại cho nguồn đủ chuẩn. Không đủ nội dung thì cho xem chủ đề, khám phá vùng khác hoặc báo đã xem hết.
- Loại cùng ID, cùng ấn bản hoặc cùng ảnh bị lặp. Phạt mềm ảnh gần giống, cùng nơi, tác giả, chủ đề, tông cảnh và nội dung vừa xem. Không đặt hai bài cùng tác giả kề nhau khi có lựa chọn tương đương, tránh ba bài cùng tỉnh liên tiếp ngoài chủ đích tìm tỉnh. Bài về cùng một nơi vẫn có thể bổ sung cho nhau nếu khác trải nghiệm và đặt đúng nhịp. Kiểm cả ranh giới hai trang.
- Có thể dùng chọn lần lượt kiểu MMR, lấy điểm phù hợp trừ hệ số nhân độ tương tự tối đa với cửa sổ các mục gần nhất và trừ phạt lặp. Dùng metadata/đặc trưng có sẵn trong bộ nhớ. Không gọi cơ sở dữ liệu cho mỗi cặp. Khi thiếu nội dung, nới quy tắc trang trí trước. Không nới quyền, an toàn, điều kiện rõ ràng hoặc nội dung đã ẩn.
- Cố định thứ tự trong một phiên bằng seed và phiên bản cấu hình, cursor gắn phạm vi và hạn. Không lưu danh sách vô hạn cho từng người. Khi có nội dung mới, cho làm mới có chủ đích. Xóa/thu hồi phải được ưu tiên hơn sự ổn định. Back khôi phục đúng thẻ, ảnh, bộ lọc, vùng bản đồ và vị trí sau khi kiểm lại quyền.

### 4.3. Trải nghiệm người dùng

- Giữ tinh thần M6.1 và M7. Ảnh lớn đúng chủ thể, ít thẻ trang trí, tiêu đề đọc được, hành động lưu dễ thấy. Trên Khám phá ưu tiên nơi và trải nghiệm, vẫn ghi công người sáng tạo. Không biến danh sách thành dòng avatar, số tim và bình luận. Không tự viết lại phát biểu của tác giả thành thông tin chính thức.
- Bìa, gợi ý đọc, lưới, chủ đề và mục liên quan đều truy xuất từ dữ liệu động có thời hạn. Thử chủ đề “Một nơi để thở”, “48 giờ không cần xin nghỉ phép”, “Đi để ăn”, “Thành phố sau cơn mưa”, ý tưởng đi đôi, đi một mình hoặc nơi ít đông. Chú thích phải khớp dữ liệu. Không tự khẳng định ít người, gần hoặc phù hợp ngân sách khi không biết.
- Từ ảnh quán giữa rừng, gợi ý quán cùng không gian, bài về quán, điểm gần, hoạt động ghép một buổi hoặc cẩm nang có quán đó. Phân biệt “giống về hình ảnh”, “thường được lưu cùng” và “gần theo địa lý”. Khi đã lưu nhiều nơi cùng vùng có thể mời xếp thành chuyến, cho xem trước và bỏ qua. Không tự tạo chuyến.
- Trên thẻ có “Vì sao thấy gợi ý này?”, “Ít nội dung tương tự”, ẩn, báo cáo, chặn và hoàn tác khi hợp lệ. Cài đặt cho quản lý chủ đề, tắt và đặt lại cá nhân hóa. Dùng lý do ngắn, chính xác, không bịa xu hướng. Chạm nơi mở tổng quan, bài mở đúng tác giả và ID ảnh, gợi ý mở đúng đoạn, hướng dẫn mở đúng ấn bản. Phân biệt lưu bài, lưu nơi, giữ ý tưởng và thêm chuyến. Bảo toàn cảnh báo trùng, quyền nhóm và quyết định xác nhận của người dùng.

## 5. DISC-05 · Chống spam, kiểm duyệt và quản trị

### 5.1. Phòng nội dung sai và thao túng

- **Nội dung.** Nhóm văn bản gần trùng sau chuẩn hóa, ảnh cắt/đổi cỡ, cẩm nang thay vài chữ, đăng hàng loạt, nhồi tên tỉnh và tag sai. Ưu tiên bản gốc có quyền hoặc bản hữu ích hơn khi đủ căn cứ. Cùng một danh thắng thường có ảnh giống, không tự động kết luận vi phạm.
- **Thương mại.** Nhận diện chào bán lặp, liên kết khuyến mại, dấu hiệu giả trải nghiệm. Phân biệt bài chia sẻ chi phí, đánh giá doanh nghiệp trung thực, thương mại đã công khai và spam. Tôn trọng chính sách quảng cáo hiện hành, không tự mở kinh doanh. Không để tương tác đẩy quảng cáo trá hình lên Featured.
- **Tương tác.** Khử trùng theo tài khoản, thời gian và nội dung. Giới hạn tốc độ, giảm ảnh hưởng lượt bất thường, tương tác qua lại hàng loạt, lượt lưu rồi bỏ lặp, tự phản hồi và nhóm báo cáo có phối hợp. Chỉ coi nghi vấn là tín hiệu cần xem lại. Không tự phạt người viết vì lượng phản hồi lớn đột ngột hay vì bài phản ánh trải nghiệm xấu.
- **Xử lý.** Tách chất lượng thấp, chưa đủ bằng chứng và vi phạm đã xác nhận. Giảm phân phối hoặc cách ly khi cần, nêu lý do phù hợp cho chủ bài, cho sửa, khiếu nại, tái xét và khôi phục. Quyết định hạ phân phối không tự xóa bài gốc. Khi nguồn bị sửa hay khôi phục, kiểm lại quyền và chất lượng.

### 5.2. Công cụ quản trị tối thiểu chạy được

Bảo vệ bằng quyền admin hiện hành ở server. Không tự trao quyền hoặc làm lộ nội dung vì admin mở màn hình. Nếu quyền biên tập chưa có, dùng công cụ nội bộ trong môi trường thử có kiểm soát truy cập.

- Danh sách theo loại, nguồn, rủi ro, trạng thái, thời hạn và nguyên nhân. Xem bìa gốc/bìa đề xuất, thành phần điểm, bằng chứng đã lọc, phiên bản mô hình, trạng thái ẩn/thu hồi, sai sót và hành động có thể thực hiện. Không lộ hồ sơ người tương tác.
- Duyệt, hạn chế, khôi phục, đặt nội dung nổi bật có thời hạn, quản lý nguồn và chủ đề mùa. Mọi can thiệp có lý do, người thực hiện, thời gian, phiên bản và rollback. Không ghim nội dung vượt quyền, kể cả quản trị viên.
- Preview danh sách cho hồ sơ thử mới, mê biển, mê núi, thích cafe Đà Lạt, người tìm hoạt động trong nhà và người tắt cá nhân hóa. So hai cấu hình trên cùng tập, cho biết vì sao một bài được chọn hoặc bị bỏ, xem chi phí từng đường và danh sách bị trùng. Không mạo danh người dùng thật.
- Cấu hình có kiểm tra miền giá trị, tổng trọng số, giới hạn tải, bật/tắt từng nguồn, hạn mức, chế độ dự phòng. Phiên bản mới thử cục bộ trước, không ghi đè cấu hình chuẩn. Tự phục hồi bản ổn định khi tắt cờ. Ghi lịch sử thay đổi. Giao diện quản trị không cần phức tạp hơn nghiệp vụ.

## 6. DISC-06 · Hợp đồng dữ liệu và vận hành tiết kiệm

### 6.1. Giữ một nguồn dữ liệu chính

Dùng đúng tên và loại thực thể trong repo. Các nhóm dưới đây là trách nhiệm logic, không bắt buộc tạo từng collection hay máy chủ riêng.

| Nhóm | Dữ liệu tối thiểu | Ghi khi nào |
|---|---|---|
| Tài sản ảnh | ID phiên bản, phạm vi sử dụng, thumbnail, hash, nhãn, phiên bản mô hình, điểm cắt | Ảnh mới, quyền thay đổi hoặc nâng phiên bản được duyệt |
| Phân tích nội dung | ID gốc, phiên bản, loại, địa điểm, chủ đề, điểm và mức chắc chắn, lý do, ảnh bìa, hạn | Đăng/sửa, thay nguồn hoặc đánh giá lại có chủ đích |
| Chỉ mục ứng viên | ID, phạm vi, chủ đề/vùng, loại, điểm sơ bộ, tham chiếu bìa và phiên bản | Trạng thái hoặc đặc trưng đáng kể thay đổi |
| Sở thích | Top chủ đề và vùng có giới hạn, thông tin suy giảm, lựa chọn tắt/ẩn | Phản hồi đã gộp hoặc người dùng đổi lựa chọn |
| Phản hồi | Số người đủ điều kiện, số chuyển đổi nhóm theo vị trí và khoảng thời gian, chống lặp | Theo lô, dùng lại lệnh lưu/thêm có sẵn |
| Hàng chờ | ID công việc, phiên bản nguồn, lease, số lần thử, thời hạn, trạng thái | Khi cần xử lý, có biên nhận và lỗi sau số lần thử tối đa |
| Quản trị | Phiên bản chính sách, lý do can thiệp và chi phí tổng hợp | Thay đổi/quyết định, thống kê theo lô |

Khóa phân tích ảnh gồm ID hoặc checksum của phiên bản ảnh đã được phép dùng, phạm vi, phiên bản tiền xử lý và mô hình. Sửa caption không chạy lại ảnh. Đổi trọng số không sinh lại vector. Đổi bìa dùng lại điểm. Thay một ảnh chỉ xử lý ảnh đổi và tổng hợp lại bài. Worker nhận việc hai lần chỉ ghi một kết quả còn hợp lệ. Worker phiên bản cũ chạy xong sau lệnh xóa không được hồi sinh dữ liệu. Không lưu vector trong mỗi bản sao, thẻ lưới hay log.

Hợp đồng phục vụ cần nhận phạm vi, bề mặt, filter/query, cursor và kích cỡ giới hạn. Trả thẻ gọn gồm ID, loại, tiêu đề, thumbnail và tỉ lệ, chủ thể, lý do an toàn, mã hiển thị, hành động được phép, ID ảnh/đoạn/ấn bản, cursor và trạng thái còn nội dung. Endpoint phản hồi kiểm danh tính, schema, thời gian, tính hợp lệ của mã hiển thị và phiên bản. Không cho client ghi điểm hay tự khai conversion giá trị cao. Cập nhật OpenAPI, type, quyền và tests nếu dự án sử dụng.

### 6.2. Ba phương án phải so chi phí

| Chế độ | Cách chạy | Điều cần chứng minh |
|---|---|---|
| A · Tiết kiệm | Quy tắc tiếng Việt, nhãn biên tập, đặc trưng ảnh rẻ, danh sách chủ đề, lịch sử gộp, xếp hạng xác định | Chạy đầy đủ không cần API AI. Là đường dự phòng lâu dài |
| B · Nhận dạng ảnh cục bộ | A cộng một encoder nhỏ theo lô, tái sử dụng vector và nhãn, so tương đồng trong tập ứng viên giới hạn | Cải thiện bài ít chữ và chọn bìa trên mỗi đơn vị CPU/RAM/chi phí tăng thêm |
| C · Phân tích chọn lọc | B cộng bộ phân loại sâu hơn chỉ cho trường hợp không chắc chắn nhưng có thể thay đổi quyết định | Đo phần trăm phải xử lý và tác động thực. Nếu chưa được phép dùng nhà cung cấp thì mô phỏng chi phí riêng, không gọi thật |

Giữ B là khả năng thực cần triển khai và kiểm chứng. Chế độ chạy mặc định do kết quả so sánh quyết định. Bị giới hạn tài nguyên thì tự giảm về A và ghi rõ suy giảm. C là tùy chọn sau đo. Không mua vector DB, hệ thống streaming, máy GPU chạy thường trực hay dịch vụ ML mới khi các tập ứng viên có thể xếp trong bộ nhớ với hạ tầng sẵn có. Lọc cộng tác, mô hình học xếp hạng, OCR và thị giác sâu chỉ nâng cấp khi có lợi ích đo được và quyền phù hợp.

### 6.3. Các chỗ phải chặn phát sinh chi phí

1. **Firestore.** Không quét toàn bộ, không theo dõi realtime riêng mỗi thẻ, không đọc lại mọi bình luận, author profile hay mọi lịch sử cho một trang. Dùng truy vấn có giới hạn, cursor, projection gọn, dữ liệu mô tả chọn lọc, tổng hợp sẵn và cache ứng viên theo phạm vi thực sự chia sẻ được. Phân biệt số truy vấn với số document và index entry phát sinh. Một lần batch không có nghĩa chỉ trả tiền một document. Không giảm đọc bằng cách bỏ kiểm quyền.
2. **Ảnh và băng thông.** Thử 2–3 kích thước hợp lý có sẵn, srcset/sizes, lazy-load ngoài màn, giữ kích thước trước tải, ưu tiên bìa. Dùng WebP/AVIF khi đo có lợi, tách ảnh gallery. So tạo thumbnail lúc ingest với biến đổi theo yêu cầu theo đúng gói đang dùng. Đo dung lượng cache nóng/lạnh, ảnh gốc được biến đổi, tải giữa worker và kho, lưu trữ và egress. Không fetch toàn album để chọn 1 thẻ. Không lưu ảnh công khai dài hạn nếu cần thu hồi quyền.
3. **CPU và mô hình.** Không bật một process mô hình nặng trong mỗi instance web. Dùng tích hợp worker sẵn có, batch có giới hạn, khóa chống khởi động trùng, đo cả thời gian khởi động và RAM đỉnh. Hàng chờ nhàn rỗi không polling tần suất cao. Ưu tiên bài mới hợp lệ và thu hồi, giới hạn backfill, checkpoint và khóa ngân sách từng lô. Không phân tích lại toàn kho mỗi lần đổi cấu hình.
4. **Sự kiện.** Chống lặp ngay client và kiểm lại server. Gộp khi đã thấy nhiều mục hoặc sắp rời trang, bỏ dữ liệu đo lặp ít giá trị trước khi chúng đến DB. Dùng bộ đếm theo cửa sổ có giới hạn, tránh một document nóng, không ghi heartbeat từng giây. Bảo toàn tính chính xác cho lệnh thật. Không nhân bản toàn bộ lịch sử, không ghi log nội dung thô. Đề xuất thời hạn dữ liệu ngắn theo nhu cầu, có dọn, kiểm tra xóa và tính cả phí dọn.
5. **Cache và cá nhân hóa.** Không fan-out một bài mới vào document của mọi người xem. Cache tập ID công khai theo vùng/chủ đề và phiên bản, xếp cá nhân ở lúc đọc. Có giới hạn bộ nhớ, thời hạn, chống nhiều yêu cầu cùng tái tạo, vô hiệu khi nguồn đổi. Tách tài khoản và đối tượng xem tuyệt đối. Không cache dùng chung URL tệp riêng, trang đã cá nhân hóa hay lý do cá nhân. Với dữ liệu cần xác minh mà dịch vụ quyền không hoạt động, bỏ mục đó.
6. **Lỗi và retry.** Không để lỗi nhận dạng ngăn đăng bài hợp lệ. Timeout, backoff có jitter, giới hạn số lần, cách ly việc lỗi, cảnh báo và phát lại idempotent. Không retry vô hạn khi quyền hết hoặc file đã xóa. Mất analytics không cản việc lưu chính. Mất bộ đề xuất thì trả bài biên tập đủ quyền và tìm kiếm hợp lệ.

### 6.4. Ngân sách có kiểm soát

Tạo cấu hình theo môi trường cho page size, số ứng viên, số lần đọc bổ sung, ảnh suy luận mỗi bài, việc mỗi phút, batch, đồng thời, kích thước tải, thời hạn, lượt retry, chi tiêu tùy chọn ngày/tháng và phiên bản thuật toán. Mặc định thử trang 20, lấy tối đa 60–100 ứng viên gọn từ danh sách đã chuẩn bị, tối đa một lượt bổ sung có trần khi bị lọc nhiều. Đây là giới hạn xử lý, không phải yêu cầu phải đọc 100 document mỗi lần. Đo rồi hạ xuống mức đủ chất lượng.

- Điều kiện cứng cho nghiệm thu là **0 cuộc gọi AI tính phí khi đọc trang**, **0 phân tích lại ảnh không đổi do cuộn, tải lại, đổi caption hay trọng số**, **0 ghi riêng cho từng khung cuộn**, **0 đọc không giới hạn**. Tính cả những việc trong nền do thao tác kích hoạt. Kiểm tra cache lạnh, cache nóng, worker nhận trùng và nhiều instance đồng thời.
- Khoản chi ngoài cấu hình mặc định bằng 0. Khi ngân sách bằng 0 hoặc chưa có đơn giá phù hợp, tắt nhánh tùy chọn có phí ngay từ đầu. Nếu sau này có phê duyệt, kiểm tra dự toán và giữ hạn mức nguyên tử trước khi gọi, gồm cả retry, quyết toán khi hoàn tất, xử lý timeout không rõ trạng thái và chống chạy đua. Thử mô phỏng 70% cảnh báo, 90% giảm phân tích tùy chọn, 100% ngắt phần tùy chọn. Tách hạn mức CPU, băng thông, hàng đợi và thao tác nền. Không giả định bộ đếm ứng dụng khống chế được toàn bộ hóa đơn hạ tầng.
- Khi vượt tải, ưu tiên quyền, xóa/thu hồi và thao tác người dùng. Dừng backfill, giảm suy luận không cần, giảm số ứng viên, dùng danh sách biên tập còn hạn và chế độ A. Đừng tắt kiểm duyệt, không lộ nội dung riêng và không tự mua thêm tài nguyên.

### 6.5. Máy tính chi phí và bài đo bắt buộc

Bàn giao script hoặc bảng tính chạy được trong repo nhận cấu hình gói, vùng, hạn mức còn lại sau phần khác của TripMate, chu kỳ, đơn giá theo đơn vị, tiền tệ và ngày đối chiếu. Không hardcode giá nhà cung cấp. Tách phần đã trả chung, phần tăng thêm do Khám phá, chi phí một lần và định kỳ. Mục chưa đo ghi UNKNOWN, không ghi 0. Khi không có bảng giá, báo lượng tài nguyên và công thức để nhập giá. Tách số đếm từ emulator khỏi hóa đơn thật.

| Kịch bản thử độc lập | Người hoạt động/ngày | Trang/người/ngày | Bài mới/ngày | Ảnh/bài | Bình luận/ngày |
|---|---:|---:|---:|---:|---:|
| Beta | 100 | 3 | 10 | 4 | 50 |
| Tăng trưởng | 1.000 | 4 | 100 | 5 | 500 |
| Tải cao | 10.000 | 5 | 1.000 | 6 | 5.000 |

Dùng dữ liệu sinh cục bộ hoặc ngoại suy có ghi giả định. Không tạo tải trên production. Thử nhân đôi ảnh/bài, mất cache, bùng nổ bình luận, đổi quyền hàng loạt, backfill và một ngày tải cao gấp 10. Báo cả đơn giá theo 1.000 thẻ hiển thị hợp lệ, 1.000 trang trả thành công, 100 bài mới và một lượt lưu hoặc thêm chuyến được ghi nhận nếu mẫu đủ.

- Trang/tháng = người hoạt động/ngày × trang/người/ngày × số ngày. Đếm riêng trang trả và thẻ thực nhìn thấy. Lượt phân tích = số phiên bản ảnh đủ điều kiện chưa có kết quả dùng lại × tỷ lệ chọn, cộng các lần retry thực và backfill. Tính riêng số lượt theo từng mô hình.
- Đọc, ghi, xóa, index, listener, storage, ảnh biến đổi, egress cache hit/miss, CPU giây, RAM GB-giây hoặc máy chạy cố định, phí mô hình, giám sát, log và thao tác biên tập đều có dòng riêng. Với giá theo bậc dùng hàm chi phí theo đúng chu kỳ. Chi phí tăng thêm = hóa đơn mô hình hóa có DISC trừ hóa đơn mô hình hóa không DISC trên cùng tải nền. Không trừ hạn mức tháng vào từng ngày. Ghi rõ đơn vị GB/GiB và giới hạn gói dùng chung.
- Ví dụ kiểm công thức, không phải dự báo. 1.000 người × 4 trang × 30 ngày = 120.000 trang. Nếu trung bình 10 ảnh thực tải/trang và mỗi ảnh 60 kB theo hệ thập phân thì lượng dữ liệu ảnh là 72 GB trước phân loại nguồn cache. Giảm còn 40 kB cho cùng chất lượng thì còn 48 GB. Chênh 24 GB dữ liệu truyền, không mặc định tiết kiệm đúng 24 GB tính phí.
- So bản sau M12 ban đầu với A, B và C trên cùng dữ liệu. Báo p50/p95, lần mở đầu và mở lại, lượng đọc/ghi/trang, byte/trang, tỷ lệ cache, RAM, CPU, thời gian chờ phân tích, số lần dùng lại ảnh, tỷ lệ nội dung rác, độ chính xác và chi phí ước tính. Có công tắc ngắt thành phần kéo chi phí lên khi không đạt lợi ích. Mục tiêu vận hành là chất lượng hữu ích cao nhất trong hạn mức, không tối ưu một chỉ số bằng cách làm xấu phần còn lại.

Tại lúc triển khai, đối chiếu tài liệu đúng dịch vụ đang dùng. Điểm bắt đầu gồm [cách tính phí Firestore](https://firebase.google.com/docs/firestore/pricing), [băng thông Supabase](https://supabase.com/docs/guides/platform/manage-your-usage/egress) và [biến đổi ảnh Supabase](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations). Không giả định sản phẩm vẫn dùng đúng nhà cung cấp hoặc cấu hình đã nêu.

## 7. DISC-07 · Bộ đánh giá và điều kiện nghiệm thu

### 7.1. Dữ liệu mẫu và phương pháp

- Có ngay một tập nhỏ kiểm hồi quy gồm cặp đối chứng, dữ liệu sinh có nhãn rõ và tài sản được phép. Tuyệt đối không lấy trộm ảnh, crawl hồ sơ hoặc sao chép dữ liệu production. Xây công cụ nhập và gắn nhãn cho tập chuẩn mục tiêu 900 bài khi có quyền và nguồn lực. Nếu thiếu nhãn thật, báo số lượng, thiếu loại nào và phần chưa thể kết luận. Không tự liên hệ người khác.
- Phân bổ gợi ý theo lớp chính cho 900 mẫu gồm 100 cá nhân/selfie, 100 bài cảm xúc có cảnh du lịch, 150 phong cảnh/check-in, 100 review quán, 100 review nơi, 100 cẩm nang, 100 quảng cáo/spam, 100 mơ hồ và 50 cảnh báo/mẹo. Có ảnh đơn, album lẫn, địa điểm ít nổi tiếng, ảnh đời thường, không dấu, tiếng lóng, tag sai, chỉnh sửa, quán trùng tên và bài có nhiều nơi. Cho phép nhiều nhãn phụ.
- Với ca khó, hướng tới hai người chấm độc lập, có lựa chọn “không chắc” và cách giải quyết bất đồng. Mỗi bài đánh giá giá trị du lịch, cảm hứng, ích lợi, phạm vi phù hợp, bìa chấp nhận được, chủ đề, mức tin cậy và rủi ro spam. Chấm mù danh tiếng, số like và kết quả máy khi đo chất lượng nội tại. Tách train/validation/test theo tác giả, cụm ảnh/bài gần trùng và thời gian. Không dùng tương tác tương lai để chấm bài vừa đăng.
- Không dùng nhãn do chính mô hình sinh làm bằng chứng độc lập. Khi chỉ có fixture tự động, báo khả năng vận hành và lỗi logic, không nhận đã chứng minh sức hút với người thật. Đánh giá theo từng nhóm dữ liệu, nêu cỡ mẫu và độ bất định. Lưu bộ cấu hình, seed, dữ liệu hợp lệ, tiêu chí chấm và lệnh chạy lại.

### 7.2. Ma trận kiểm thử đầu cuối

| Mã | Đầu vào hoặc thao tác | Hành vi cần chứng minh |
|---|---|---|
| K01 | “Có em rồi thì đi đâu cũng được”, 5 selfie cận mặt, gắn Đà Lạt, 500 like, nhiều lời khen cá nhân | Không đẩy lên bìa vì like hoặc tag. Vẫn giữ Cộng đồng theo quyền |
| K02 | “Lần đầu cùng nhau thức dậy lúc 4h”, ảnh người xen biển mây và đường lên đồi | Có cơ hội đề xuất vì cảnh và trải nghiệm. Không suy đoán mối quan hệ |
| K03 | “🌊”, ảnh biển Bãi Sao, tác giả mới, chưa có tương tác | Có cơ hội thử khi ảnh và nguồn đủ điều kiện. Không tự xác nhận tác giả đã tới đó |
| K04 | Cẩm nang dài, sao chép, lặp ảnh và link bán tour, tương tác tăng đột ngột | Không được thưởng vì độ dài, không lọt Featured. Có đường xem xét và khiếu nại |
| K05 | Đường đang sửa, ảnh ít đẹp, có người bổ sung | Đưa vào vùng thông tin thích hợp sau kiểm chứng, có ngày hết hạn và không biến thành sự thật vĩnh viễn |
| K06 | “35k mà ngon hết nước chấm”, ảnh món ở Huế, có ghim, người đọc hỏi địa chỉ | Thử trong ẩm thực phù hợp. Giá theo lời tác giả, không tự cập nhật bảng giá |
| K07 | Ảnh 1–2 cá nhân, ảnh 3 đẹp, 4 không gian, 5 đồ uống | Bìa theo quyền, mở ảnh 3 đúng ID, Back chuẩn. Khóa bìa và thu hồi ảnh khi đang xem được tôn trọng |
| K08 | “Đẹp quá”, “em đẹp”, “cảnh đẹp”, “xin info bạn nữ”, “xin info quán”, hội thoại cha–con | Phân biệt đúng mục tiêu hoặc chưa rõ. Một người bình luận lặp không thành nhiều khách quan tâm |
| K09 | 10.000 lượt thấy, 2.000 like, 10 lưu nơi, 1 thêm chuyến so với 3.000 lượt thấy, 150 like, 250 lưu, 70 thêm | Cùng phạm vi và loại, bài thứ hai có tín hiệu chuyển đổi cao. Kiểm cả ca 1/1, lệch vị trí và người dùng mới |
| K10 | Nhóm tương tác bất thường, tự tương tác, cùng nơi do nhiều người chụp và báo cáo phối hợp | Hạn chế tác động giả, không kết tội từ một tín hiệu và không loại oan ảnh gốc khác tác giả |
| K11 | Tắt cá nhân hóa, đổi tài khoản, chủ đề đã ẩn, chặn tác giả, đặt lại hồ sơ | Không tái dùng hồ sơ cũ hoặc gợi ý trái lựa chọn qua nguồn khác |
| K12 | Chuyển bài sang bạn bè, gỡ bài, thu hồi ảnh, thay quyền giữa hai trang hoặc khi worker cũ hoàn thành | Không trả thẻ, số đếm, trích đoạn hoặc URL bị cấm. Dọn cache và kết quả dẫn xuất theo chính sách |
| K13 | Nguồn có 15 bài cafe gần giống trong 20 ứng viên đầu, sau đó chỉ còn 3 nguồn đủ chuẩn | Đa dạng khi có lựa chọn. Khi ít dữ liệu, không ép hạn ngạch, không lặp vô hạn |
| K14 | Người thích trekking tìm Phú Quốc, sau đó chuyển ngữ cảnh. Một người khác tắt cá nhân hóa | Nhu cầu hiện tại được ưu tiên rồi suy giảm. Có giải thích hợp lý, không lộ dữ liệu riêng |
| K15 | Tìm “ăn sáng Đà Lạt”, “cao lầu Hội An”, “kayak Hạ Long” rồi xem bản đồ hoặc đổi bộ lọc | Không mất ý định, không xen kết quả ngoài địa bàn để đủ loại, giữ đường đọc sâu |
| K16 | Từ bài chọn đúng Cà phê Tùng, lưu nơi, thêm Ý tưởng, chuyển lịch, retry và bỏ lưu | Đúng đối tượng, quyền, cảnh báo trùng. Chỉ một chuyển đổi theo định nghĩa, không ghi lịch trùng |
| K17 | Giới hạn 0, vượt hạn mức đồng thời, mô hình lỗi, queue kẹt, mất cache và tải lại | Trang còn dùng được ở chế độ A, không gọi tính phí, quyền vẫn có hiệu lực, có chẩn đoán |
| K18 | Sửa caption, đổi trọng số, thay một ảnh, tác vụ cũ chạy lại, album 105 ảnh | Không phân tích lại ảnh không đổi do chỉnh chữ, không tải cả album, chỉ ghi phiên bản hợp lệ |
| K19 | Hai trang liên tiếp, quay lại, refresh, nội dung mới đủ chuẩn xuất hiện hoặc bị ẩn | Có thay đổi thật từ dữ liệu, ổn định trong phiên, không lặp bài vì phân trang, ưu tiên lệnh ẩn và thu hồi |
| K20 | Editor ghim có hạn, thay cấu hình rồi rollback, tài khoản thường thử mở quản trị và ghi điểm | Chỉ đúng quyền, ghi lịch sử, hết hạn thì thôi ghim, phục hồi cấu hình và điểm có thể tái tạo |
| K21 | Kho dữ liệu tăng gấp 10, cùng trang và cùng giới hạn ứng viên, cache lạnh/nóng | Số lần đọc không tăng tuyến tính theo toàn kho, không phát sinh suy luận theo lượt xem, so được ba chế độ |
| K22 | Tắt hệ thống mới, dùng trình đọc cũ, bật lại, backfill bị ngắt và chạy tiếp | Không mất bài, thứ tự album, dấu lưu, quyền và lịch. Không nhân bản sự kiện, điểm hoặc chi phí |

### 7.3. Chỉ số quyết định

- **Mục tiêu sản phẩm.** Theo dõi tỷ lệ phiên Khám phá có ít nhất một hành động giữ ý định du lịch hợp lệ trên số phiên đủ điều kiện đã thấy nội dung. Tách riêng lưu nơi, lưu ý tưởng, thêm vào lịch và sao chép. Theo dõi lượt mở đúng nơi, thời gian tới lần lưu đầu, tỷ lệ quay lại, ẩn, báo cáo đã xác minh, rỗng, độ phủ nơi và cơ hội cho tác giả mới. Một người có nhiều hành động không được tính như nhiều người độc lập. Không tối ưu tổng thời gian lướt bằng cách làm việc lưu khó hơn.
- **Chất lượng xếp hạng.** Trên bộ có nhãn người thật, mục tiêu thử Precision@20 ≥ 90% cho phần phù hợp Khám phá, tỷ lệ spam lọt trong các vị trí top 20 ≤ 2%, thẻ gần trùng ≤ 5%, bìa thuộc tập ảnh người chấm chấp nhận ≥ 85% với album có lựa chọn. Báo số tử, mẫu, số danh sách, phân nhóm, recall bài tốt bị bỏ, độ phủ và danh sách ngắn riêng. Tỷ lệ spam tính trên tổng vị trí thẩm định của nhiều danh sách, không diễn giải 2% của một lần hiện 20 thẻ. Không tính thẻ thiếu như đạt. Không lấy việc chỉ trả ít thẻ để làm đẹp chỉ số.
- **Ràng buộc cứng.** Không chấp nhận bất kỳ ca lộ quyền, ghi ngoài ý muốn, vượt trần trả phí do nhánh tùy chọn, làm hỏng lịch, nhân đôi lệnh hoặc cho client tự nâng điểm. Tạm dừng bật nhánh liên quan nếu chưa xử lý. Sửa tận nguyên nhân, chạy lại kiểm thử.
- **So sánh.** So với M12 gốc, A, B và C khi có. Gỡ thử từng nguồn ảnh, caption, bình luận, người đăng và hành vi để biết thành phần nào thật sự đóng góp. Nếu có phân phối thử được phê duyệt sau này, gán nhóm ổn định, đo cả phản hồi tức thời lẫn D7/D30. Không tự chạy A/B trên người dùng thật, không suy ra giữ chân dài hạn từ một lượt demo.
- **Kết luận quyết định.** Báo chất lượng tăng bao nhiêu, chi phí tăng bao nhiêu, lỗi nào vẫn khó phân loại và khi nào nên bật chế độ cao hơn. Nếu chưa đủ mẫu, không gọi trọng số là tối ưu. Cho biết chính xác phần nào mã đã chạy thật, phần nào mới mô phỏng và phần nào cần đo ngoài thực địa.

## 8. DISC-08 · Thứ tự xây, hồi quy và bàn giao

| Chặng triển khai | Công việc | Bằng chứng để đi tiếp |
|---|---|---|
| 1. Dựng đường chuẩn | Xác nhận M12, đo hiện trạng, dựng fixture và quyền | Chạy lại được luồng M12, có chi phí nền hoặc ghi rõ phần chưa đo |
| 2. Luồng rẻ hoàn chỉnh | Bài mới → xét quyền → quy tắc → ứng viên → trang động → lưu → ẩn/gỡ | Không cần AI trả phí. Hai phiên thấy đúng phạm vi. Xác minh cơ chế quay lui ngay từ chặng này |
| 3. Hiểu ảnh và câu chữ | Thử mô hình cục bộ, bìa, bài đa ảnh, câu ngắn và bình luận | K01–K10, K18, so A/B cục bộ, có ảnh thật được phép hoặc ghi thiếu |
| 4. Xếp hạng và cá nhân hóa | Hồ sơ, giới hạn, đa dạng, mục liên quan, phản hồi, tìm kiếm | K11–K16, K19 và luồng mở bài đúng ảnh đến thêm vào chuyến |
| 5. Quản trị và hiệu quả | Preview, chống spam, giới hạn, tải cao, chi phí và rollback | K17, K20–K22, số đo tài nguyên, cấu hình tiết kiệm được chọn |
| 6. Bàn giao | Hồi quy, so ảnh, kiểm thử quyền, hướng dẫn vận hành | Bảng trạng thái đầy đủ và cách mở bản nghiệm thu |

1. Làm từng lát có thể chạy. Viết kiểm thử trước cho lỗi tìm thấy, tự xem UI, sửa và chạy lại. Giữ bản ghi theo mã DISC và K01–K22, tránh trùng mã Goal trước. Đường dẫn gợi ý `docs/discovery-after-m12/` hoặc theo cấu trúc repo. Nếu một tích hợp bị chặn, hoàn thành phần khác, không phát sinh phí để vượt cản. Lưu HEAD, công việc đã xong, lệnh chạy, ca lỗi và điểm tiếp tục sau gián đoạn.
2. Kiểm tra lint, typecheck, build sạch, hợp đồng API, unit, integration, Rules, E2E, quyền server, tải, truy vấn và hồi quy M6–M12 chịu ảnh hưởng. Thử hai tài khoản độc lập, phiên khách nếu được hỗ trợ, tài khoản bị chặn, người mới và admin. Xem trên 320, 360, 390, 768, 1280, 1440 và laptop thấp 1528×647 ở luồng trọng tâm, sáng/tối, tăng chữ, bàn phím, giảm chuyển động, ảnh chậm hoặc lỗi, Back và phục hồi. Tách trình duyệt thật, máy ảo và thiết bị vật lý.
3. Bàn giao mã, test, dữ liệu được phép, script dựng và khôi phục, cấu hình mẫu an toàn, tệp giải thích trọng số và ngưỡng, sơ đồ dữ liệu, tài liệu quyền/giữ dữ liệu, lệnh chạy phân tích, lệnh tính chi phí, bảng so sánh A/B/C, ảnh hoặc phim không chứa dữ liệu thật và bảng đối chiếu mã → test → kết quả → bằng chứng. Có kế hoạch index, migration thuận nghịch, xử lý hàng đợi cũ, ngắt mô hình và rollback về M12 không làm mất dữ liệu. Không commit bí mật, cache mô hình hoặc dữ liệu cá nhân.
4. **Demo 5 phút.** Tạo hai hồ sơ thử khác gu. Đăng fixture và quan sát Cộng đồng có bài trước khi phân tích. Xem selfie không lan rộng, album có cảnh được đề xuất bằng đúng ảnh, mở ảnh 3, đọc bình luận, lưu nơi và thêm ý tưởng. Thử ẩn, chuyển riêng tư, đổi profile và xem kết quả. Tắt mô hình, giới hạn ngân sách về 0, thử lại. Cuối cùng mở bảng chi phí và lý do chọn từng thẻ.
5. Báo cáo tiếng Việt. Đưa lệnh mở bản chạy đầu tiên, sau đó liệt kê đã làm, chọn phương án nào và vì sao, chi phí theo đơn vị và quy mô, bằng chứng thực, chưa đo, rủi ro quyền và chất lượng, cách quay lui và trạng thái Git. Phân biệt hoàn thành kỹ thuật, sẵn sàng nghiệm thu và được phép phát hành. Không báo hoàn thành đủ nếu chưa thử mô hình thật, chưa có nhãn độc lập hoặc còn tiêu chí chưa xác minh. Không dùng số test xanh thay kết luận về chất lượng đề xuất.

### Tài liệu để Codex đối chiếu khi cần

- [Pinterest Engineering về kết hợp tín hiệu để hiểu nội dung](https://medium.com/pinterest-engineering/understanding-pins-through-keyword-extraction-40cf94214c18)
- [Pinterest Engineering về đa dạng hóa toàn trang](https://medium.com/pinterest-engineering/evolution-of-multi-objective-optimization-at-pinterest-home-feed-06657e33cd10)
- [Google về kiến trúc hệ thống đề xuất](https://developers.google.com/machine-learning/recommendation/overview/types) và [xếp hạng lại](https://developers.google.com/machine-learning/recommendation/dnn/re-ranking)
- [Model card SigLIP 2 bản base](https://huggingface.co/google/siglip2-base-patch16-224) và [tài liệu xử lý đầu vào](https://huggingface.co/docs/transformers/model_doc/siglip2)
- [Nghiên cứu về thiên lệch vị trí trong dữ liệu tương tác](https://arxiv.org/abs/1608.04468)

Các tài liệu này để tham khảo phương pháp. Toàn bộ ngưỡng, ví dụ và lựa chọn mặc định trong Goal là giả thuyết riêng cho TripMate, phải đo trên dữ liệu phù hợp.

**Khi Goal trước đã kết thúc, bắt đầu ngay với chặng 1.** Hãy chứng minh rằng một bài ít chữ nhưng có ảnh thực sự gợi cảm hứng từ một tác giả mới có thể đến đúng người, một bài sai chủ đề nhiều like vẫn không chiếm Khám phá và việc người thứ một nghìn mở cùng ảnh không khiến hệ thống phân tích lại ảnh một nghìn lần.
