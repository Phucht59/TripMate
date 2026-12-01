# TripMate

Ứng dụng Flutter B01–B10 gồm bốn tab Today, Explore, Trips và Community, cùng lối tắt Saved. Bản phát triển chạy trên Windows với Chrome hoặc Android Emulator, dùng Firebase Emulator, dữ liệu giả lập và ảnh đi kèm dự án.

## Chạy trên Chrome

Chạy từ thư mục gốc trong PowerShell. Dòng đầu áp dụng khi máy này dùng bộ SDK trong `.local`.

```powershell
if (Test-Path .\.local\activate.ps1) { . .\.local\activate.ps1 }
.\scripts\run-local.ps1 -Mode Dev -LowMemory
```

Lệnh mở Auth và Firestore Emulator, nạp dữ liệu mẫu rồi mở Chrome tại `http://127.0.0.1:7357`. Chọn **Fixture owner** để thử workspace chuyến đi, **Fixture member** cho tài khoản `@theo`, **Fixture other** cho tài khoản `@jun` hoặc **Fixture outsider** để kiểm tra màn hình từ chối. Gõ `q` trong terminal Flutter để kết thúc phiên. Dữ liệu tạo trong phiên emulator là tạm thời.

Nếu thiếu SDK hoặc dependencies, cần chạy Android, hoặc muốn giữ emulator qua nhiều lần mở ứng dụng, xem [hướng dẫn phát triển local](docs/development.md).

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| [`app/lib/app/`](app/lib/app/) | Điều hướng bốn tab, theme và thành phần giao diện dùng chung. |
| [`app/lib/features/`](app/lib/features/) | `discovery/` chứa Explore, Community và Saved. `trips/` chứa workspace riêng, `sharing/` chứa luồng cấp và xem quyền đọc trực tiếp. |
| [`app/assets/`](app/assets/) và [`app/test/`](app/test/) | Tài nguyên đi kèm và bộ kiểm thử Dart/Flutter. |
| [`firebase/`](firebase/) | Cấu hình Emulator, Firestore Rules và indexes, lệnh seed, worker local xử lý chỉnh sửa, đăng bài và chia sẻ, cùng bộ kiểm thử quyền. |
| [`data/fixtures/`](data/fixtures/) và [`data_pipeline/`](data_pipeline/) | Dữ liệu giả lập, manifest nguồn, kiểm tra và xuất bản bằng Python/DuckDB. |
| [`scripts/`](scripts/) | Kiểm kê máy, cài đặt, chạy local, seed và kiểm thử tổng hợp. |
| [`docs/`](docs/) | Đặc tả gốc, thiết kế, quyết định kỹ thuật và bằng chứng chạy trên máy. |
| [`scaffold/`](scaffold/) | Mẫu khởi tạo cho `setup.ps1`. Sửa ứng dụng hiện tại trong `app/`. |

Git bỏ qua `.local/`, dependencies đã cài, build, dữ liệu staging và bằng chứng chạy trên máy. Giữ các lockfile trong Git để tái lập đúng bộ công cụ.

## Firebase và API

TripMate dùng project giả lập `demo-tripmate-foundation`. Chrome gọi Auth ở `127.0.0.1:9099` và Firestore ở `127.0.0.1:8080`. Android Emulator dùng `10.0.2.2` để tới hai cổng trên máy Windows. [Khởi tạo ứng dụng](app/lib/main.dart) · [Cấu hình Emulator](firebase/firebase.json) · [Firestore Rules](firebase/firestore.rules)

Firebase Cloud, Hosting, Supabase, bản đồ, định tuyến, AI và các API bên ngoài đang tắt. Giữ bộ dữ liệu giả lập và ảnh cục bộ cho môi trường này. [Luồng dữ liệu và cấu hình](docs/development.md#firebase-và-api-bên-ngoài)

## Kiểm thử

Dừng phiên dev, sau đó chạy từ cùng môi trường PowerShell đã nạp SDK.

```powershell
.\scripts\verify.ps1 -WithWebBuild -WithEmulator
```

Báo cáo sinh trong `docs/evidence/foundation-*/receipt.json` và ghi kết quả từng bước. Đối chiếu phạm vi và các điều kiện còn mở qua ghi chú [B04](docs/decisions/B04-local-discovery.md), [B05](docs/decisions/B05-private-trip-workspace.md), [B06](docs/decisions/B06-planning-workspace.md) và [B07](docs/decisions/B07-today-travel-retrieval.md).

B08 có đường tải chuyến để đọc offline trên Android 11+ có khóa màn hình. Chrome tiếp tục chạy bản online local. Lệnh `.\scripts\verify-prepared.ps1` kiểm tra SQLite giữa các tiến trình riêng trên Windows. [Phạm vi và kiểm chứng B08](docs/decisions/B08-prepared-offline-travel.md)

Trong Community, chọn **New story** để soạn bài. Từ một chuyến đi riêng, **Create travel story** cho phép chọn địa điểm đủ điều kiện, xem bản dành cho thành viên và xác nhận đăng. [Luồng đăng, sao chép và thu hồi B09](docs/decisions/B09-social-publishing.md)

Trong chuyến riêng đang mở, chọn **Share trip**, nhập đúng handle như `theo`, chọn hạn và xác nhận bản xem trước. Người nhận mở **Trips → Shared with me**. Chủ chuyến có thể thu hồi quyền từ cùng bảng quản lý. [Kiến trúc và phạm vi kiểm chứng B10](docs/decisions/B10-controlled-sharing.md)
