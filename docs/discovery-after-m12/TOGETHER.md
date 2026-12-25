# DISC-02, 03, 04, 06, 07 · Khi hai địa điểm được lưu cùng nhau

```powershell
pwsh -NoProfile -File src/scripts/preview-disc.ps1 -Examples
```

**Quyết định ngày 25/12/2026**. Giữ gợi ý [địa điểm liên quan](CONNECTIONS.md) theo nơi, ghim, ảnh và chủ đề. Chỉ thử cặp lưu chung ngoại tuyến. Chưa có nguồn đồng thuận riêng từ người dùng thật hoặc bằng chứng độc lập rằng thêm tín hiệu này giúp họ chọn nơi. Hiện 0/900 bài đủ nhãn độc lập. Cá nhân hóa sở thích vẫn là một lựa chọn riêng tư. Không đưa tên người lưu, nhóm nhỏ, điểm, biên nhận hay nhãn “thường lưu cùng” lên web.

## Lỗi đã sửa trong bản thử

Từ 09838253, [kiểm thử K11](../../src/services/api/test/disc-feedback.test.ts) tái hiện lỗi ẩn một địa điểm có cả hai chủ đề Biển đảo và Thiên nhiên. Thẻ biến mất, nhưng chính tín hiệu từ nơi đó vẫn khiến bộ tìm ứng viên yêu cầu thêm bài Thiên nhiên.

[Đọc hồ sơ](../../src/services/api/src/disc/learning.ts) giờ loại đóng góp của địa điểm hoặc cẩm nang đã ẩn và của sự kiện mang chủ đề bị ẩn, trước khi tính tín hiệu gần đây và dài hạn. Khớp bằng khóa có sẵn dùng chung với [bước ghi](../../src/services/api/src/disc/feedback.ts). Không đổi định dạng, thêm ID thô, đọc Firestore hay tạo hồ sơ thứ hai. Dữ liệu đã học từ nguồn khác vẫn đóng góp. Hoàn tác chỉ khôi phục phần còn hạn theo mốc cũ. Tắt cá nhân hóa xóa tín hiệu học và giữ thư viện đã lưu. Giới hạn của phép lọc là các chủ đề đã lưu trong từng tín hiệu, tối đa bốn. Phép thử này không xác minh mọi tình huống ẩn tác giả hoặc tài khoản bị chặn.

[Kiểm tra Edge 360 px và Auth/Firestore Emulator](together/report.json). Hai tài khoản đăng nhập riêng, mỗi tài khoản lưu Bãi Sao và Đại Nội bằng API qua mã hiển thị hợp lệ. Mở trang Sơn Trà, chọn Trải nghiệm liên quan → dấu ba chấm trên Bãi Sao → [Ẩn địa điểm này](together/hidden.png) → [Hoàn tác](together/restored.png). Đã kiểm dấu lưu trên web, kết quả trả về ở cả hai tài khoản, tín hiệu còn lại và thời gian gốc. [Hồi quy lưu, bỏ lưu, thêm chuyến, thu hồi và hết hạn](together-feedback/report.json). Dữ liệu trong ảnh và biên nhận đều thuộc bản thử.

## Giới hạn quyền và phạm vi

[Ca tích hợp](../../src/scripts/disc/together-check.mjs) kiểm một lần đọc nhất quán cho hai tài khoản thử được chỉ định. Mỗi tài khoản có trạng thái thành viên, tùy chọn, biên nhận phản hồi và hai dấu lưu. Biên nhận cần có thời điểm tạo khớp tuyệt đối với dấu lưu hiện tại. Chỉ hai người thì không đưa ra cặp nào. Thêm 48 hồ sơ sinh, trong đó 8 hồ sơ góp cặp trên và 40 hồ sơ chỉ lưu một nơi khác. Rút quyền giả lập của một bên, hết hạn, đổi phiên bản lựa chọn hoặc bỏ lưu qua API đều làm mất cặp khi tính lại. Quyền thử là đối tượng riêng trong bộ nhớ có mục đích, chủ thể, phiên bản, hiệu lực và thời hạn. Chưa có cơ chế xin quyền này cho người dùng thật.

[Thuật toán tách riêng khỏi API](../../src/scripts/disc/together.mjs) chỉ nhận ảnh chụp trạng thái từ thử nghiệm trong bộ nhớ, không kết nối DB. Từ chối trùng mã tài khoản, tên nằm ngoài mẫu thử, quá 10.000 tài khoản hoặc quá 32 nơi. Mỗi tài khoản có tối đa 128 biên nhận. Cần còn hoạt động, bật cá nhân hóa và có quyền thử riêng. Loại tín hiệu trước khi cấp quyền, nguồn ẩn, biên nhận chưa xác nhận và dấu lưu đã thay. Không suy ra đồng thuận từ hành động lưu.

- Chỉ xét bốn địa điểm khác nhau gần nhất trong bảy ngày, mỗi cặp cách nhau tối đa 48 giờ. Mỗi tài khoản góp tối đa sáu cặp, một lần mỗi cặp. Không đọc lịch, chuyến, tin nhắn hay tọa độ.
- Cần ít nhất 40 tài khoản còn ít nhất một dấu lưu hợp lệ, 10 tài khoản cho cặp và ba khung giờ khác nhau. Bản đầu lọt trường hợp 20 lượt cùng giờ cộng hai lượt cũ. Đã loại khi ít nhất 60% dồn trong hai ô giờ liền nhau, gồm cả đợt vắt qua mốc tròn giờ. [Kiểm thử giới hạn](../../src/scripts/disc/together.test.mjs). Không kết luận có gian lận.
- Với chiều A → B, đặt p bằng tỷ lệ tài khoản đủ điều kiện có lưu B. Tính (số người lưu cả hai + 20 × p) / (số người lưu A + 20) − p. Giữ tối đa hai nơi có mức tăng cao nhất từ 0,05. Có thể hai chiều khác nhau. Bảng tạm chỉ chứa mã nơi công khai, không lưu ra tệp. Đây là ngưỡng thử, chưa chứng minh ẩn danh hoặc độc lập giữa những người thật.
- Không tự đưa sang môi trường thật. Khi thử lại cần tính mới từ trạng thái hiện tại. Không phục vụ lại kết quả cũ sau khi thay quyền. Trước khi xem xét sử dụng rộng hơn cần quy trình đồng thuận, rà xóa và kiểm soát suy luận từ thay đổi của nhóm nhỏ, dữ liệu đủ quyền và kiểm thử chất lượng độc lập.

## So sánh ngoại tuyến

[Chương trình](../../src/scripts/disc/measure-together.mjs) dùng danh mục 15 nơi, hàm xác định quan hệ, xếp hạng và đa dạng hiện có. Mỗi phương án có cùng danh mục ban đầu, thứ tự hòa điểm theo cùng mã phiên và cùng nơi mục tiêu. Tất cả giữ cùng điểm đến và khoảng cách giữa hai ghim. Nhánh ảnh dùng bốn cặp tính từ ảnh thật công khai. Nhánh lưu cùng thử ngữ cảnh 0,45 và chọn giá trị lớn hơn khi đã có quan hệ, không cộng chồng. Điểm chuyển đổi đặt bằng nhau. Không có bài thành viên trong bài đo này.

Mô phỏng một điểm xuất phát và một nơi lưu tiếp. Xác suất chọn bạn ghép theo tuyến sinh là 38%, cùng điểm đến 25%, chung chủ đề 20%, còn lại ngẫu nhiên. Nếu thiếu lựa chọn thì chọn ngẫu nhiên. Kịch bản độc lập chọn hoàn toàn ngẫu nhiên. Đây là kiểm tra theo giả thiết, không đại diện hành vi thật. Trong mô phỏng, ảnh không trực tiếp sinh đáp án, do đó kết quả cũng không đo được giá trị cảm hứng của ảnh.

Mỗi kịch bản có tám lần sinh, mỗi lần dùng 640 hồ sơ ban đầu (32 ở ca ít mẫu), 256 quyết định tiếp theo để xét có dùng cặp hay không và 500 quyết định sau đó để đo. Lặp lại trên tám hạt giống mới. Các kịch bản dùng chung một số đầu vào đối chứng, không cộng thành số người độc lập. Kiểm tra cứng đủ 15 nơi sau khi phát hiện một lần nạp sớm chỉ có 9 nơi. Chạy lại hai lần có kết quả xếp hạng trùng nhau.

**Tỷ lệ nơi lưu tiếp có trong ba thẻ đầu, %**. Cột Theo đợt so phương án Ghép với cả hai mốc Chủ đề và Thêm ảnh. Chỉ nhận khi mỗi so sánh có ít nhất 20 lượt khác kết quả đúng/sai và cận dưới Wilson 95% của tỷ lệ thắng trong nhóm này vượt 50%. Nếu không, quay lại Thêm ảnh. Cột Cập nhật xét lại trước mỗi 125 lượt bằng đúng 256 lượt đã kết thúc gần nhất. Không dùng đáp án của chính lượt đang xét. Ngưỡng này chỉ dùng để thử, không bảo đảm mức tin cậy khi kiểm nhiều lần hoặc khi các lượt có tương quan.

| Kịch bản, 4.000 lượt mỗi hàng | Chủ đề | Thêm ảnh | Thêm cặp lưu | Ghép cả hai | Theo đợt | Cập nhật |
|---|---:|---:|---:|---:|---:|---:|
| Tuyến ổn định | 38,125 | 35,975 | 50,400 | 47,375 | 45,375 | 45,475 |
| Đổi trước nhóm xét | 39,350 | 37,300 | 35,750 | 33,175 | 37,300 | 37,300 |
| Đổi ngay sau nhóm xét | 39,350 | 37,300 | 35,750 | 33,175 | 34,850 | 36,825 |
| Chỉ có địa bàn, chủ đề và ngẫu nhiên | 39,225 | 37,475 | 39,225 | 37,475 | 37,475 | 37,475 |
| Độc lập | 22,575 | 21,800 | 22,575 | 21,800 | 21,800 | 21,800 |
| Chỉ 32 hồ sơ ban đầu | 38,125 | 35,975 | 38,125 | 35,975 | 35,975 | 35,975 |

[Chi tiết, gồm hạng đầu, nghịch đảo thứ hạng trong ba vị trí và lần lặp](together/simulation.json). Khi tuyến ổn định, cập nhật theo cửa sổ tăng 9,5 điểm phần trăm so với Thêm ảnh, lần lặp tăng 9,9. Khi tuyến đổi đột ngột vẫn giảm lần lượt 0,475 và 0,225 điểm. Khi biết thay đổi sớm, cả hai đợt đều giữ mốc Thêm ảnh. Phương án chỉ thêm cặp vào chủ đề đạt cao nhất khi tuyến ổn định, nhưng cũng thấp hơn mốc chủ đề khi tuyến thay đổi. Do đó chưa chọn cách mới để phục vụ.

## Chi phí, chạy lại và khôi phục

Từ src, chạy ngoại tuyến với Node 24.

```powershell
node --experimental-strip-types --test scripts/disc/together.test.mjs
node --experimental-strip-types scripts/disc/measure-together.mjs
npm.cmd test --workspace services/api -- disc-feedback disc-pool
```

Sau đó chạy lần lượt hai ca together và feedback theo [hướng dẫn](README.md). [Chi phí](COST.md) tách phép thử đọc 10 khóa khỏi phép tính trong RAM. Không có thay đổi quyền Firestore, chỉ mục, hợp đồng API hoặc dữ liệu lưu. Bỏ công cụ mô phỏng không ảnh hưởng web hay API. Khi cần khôi phục mã cũ, có thể quay về 09838253 nhưng mốc đó còn lỗi học từ nguồn đã ẩn. Có thể tắt DISC khi thử quay lui. Bản chính thức vẫn ở [M12](../M0/evidence/m12/production.md).
