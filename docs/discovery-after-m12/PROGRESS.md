# Khám phá sau M12

[Goal DISC](GOAL.md) · [Bàn giao M12](../M0/evidence/m12/HANDOFF.md) · [J01–J18](../M0/evidence/m12/JOURNEYS.md)

## Chặng 1 · 24/12/2026

Tripmate_beta2, 74430604756e89b4649d6538c550642f6476bd61, cây làm việc sạch, không có bộ emulator cạnh tranh ở các cổng thử. M12 đã bàn giao. M7 chưa có dữ liệu xu hướng thật. M12 có quy tắc và bộ xếp hạng thử giả lập cho lịch, chưa kiểm mô hình thật. Tệp mới trong Downloads có SHA-256 205CC204BDC771577ED97C825DA0A8B2CFFA54F2A54C02830D3FEDC3B29B9818. Đường dẫn cuối lời giao trỏ về tệp cũ.

[Chạy lại trên Edge](baseline.json) từ thư mục gốc bằng `pwsh -NoProfile -File src/scripts/preview-m6.ps1 -Case timings`. Đăng nhập thử, Khám phá, bài Hạ Long, thảo luận, địa điểm, album, mục lục và lưu. Tài khoản và kho ảnh dùng riêng trên máy.

| Khung | Cache | Lưới, ms | Byte trang | Khóa SDK | Truy vấn | Kết quả truy vấn | Mở bài, ms |
|---|---|---:|---:|---:|---:|---:|---:|
| 390 | lạnh | 1041 | 1497555 | 39 | 3 | 12 | 100 |
| 390 | ấm | 433 | 41542 | 39 | 3 | 12 | 62 |
| 1440 | lạnh | 552 | 2297808 | 75 | 5 | 16 | 80 |
| 1440 | ấm | 505 | 43231 | 62 | 4 | 14 | 70 |

Một lượt mỗi ô, chưa suy ra phân vị. Không đồng nhất khóa SDK với số đọc tính tiền. Phần chỉ mục, hạn mức còn lại, dữ liệu truyền từ kho thật và giá thực tế chưa biết.

| Thành phần | Giữ | Sửa hoặc bổ sung | Tránh trùng |
|---|---|---|---|
| React Explore, DiscoveryGrid | Bố cục, ảnh co giãn, deep link, Back | Xếp chung có hạn, bìa theo ID, phản hồi và lý do | Bỏ nhịp chèn cứng khi trang mới trả thứ tự |
| Hono community, guides | postVisible, enabledAuthor, readGuide, tier và kiểm chặn | Xếp hàng giao dịch, kiểm lại khi trả kết quả | Tách khỏi feed người theo dõi, không sao chép bài |
| M6.2, M7, M11 | Catalog, từ khóa, nơi, phiên bản cẩm nang, ảnh theo quyền | Đặc trưng tính trước, chỉ lấy nguồn công khai đủ điều kiện | Không suy ra đã đi hoặc vị trí mới |
| beta2Accounts/settings/discovery | Ưu tiên, ít hơn, ẩn chủ đề, tác giả, tắt và phiên bản | Gộp tín hiệu có thời hạn, xóa khi tắt | Một hồ sơ, dùng lại hiddenPosts và chặn |
| media.ts và Supabase | Kiểm WebP, gắn với bài, checksum, Sharp, biến thể feed | Chọn mẫu trước, tính một lần và đối chiếu phiên bản | Không đưa mô hình vào instance web hoặc đọc ảnh trong lúc xếp |
| M12 và vận hành | Tách dịch vụ gợi ý theo tác vụ khỏi quyền nghiệp vụ | Worker CPU cục bộ, cờ, kiểm soát tải, emulator và đo SDK | Không gọi API mô hình, OCR hoặc dịch vụ trả phí |

M12 dùng discoverPosts trên cửa sổ đã tải từ Cộng đồng. Một tag nơi có thể đưa bài thuần cá nhân qua cổng này. Điểm M12 có thưởng độ dài. Chặng 2 kiểm đối chứng trước khi thay đổi. Tắt chức năng phải giữ được đường đọc cũ. Không đẩy Git hoặc phát hành.

### Nguồn đối chiếu

[Firestore](https://firebase.google.com/docs/firestore/pricing) tách tài liệu, lượt quét chỉ mục và ngoại lệ. [Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress) và [biến đổi ảnh](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations) cần nhập theo gói thực tế. [SigLIP 2 base](https://huggingface.co/google/siglip2-base-patch16-224), [bản ONNX](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/tree/dedd1e35000301332db9d8d769b3c0f9d5af72ad) Apache 2.0 và [xử lý đầu vào](https://huggingface.co/docs/transformers/model_doc/siglip2). Đã tải bằng python src/scripts/disc/fetch_model.py vào src/.local, kiểm checksum và mở cả hai graph INT8 bằng ONNX Runtime trên CPU. Không commit trọng số. Chưa tính bước mở model là đánh giá ngữ nghĩa.
