# TripMate

Ứng dụng Flutter tới B13A gồm bốn tab Today, Explore, Trips và Community, cùng lối tắt Saved. Bản phát triển dùng Firebase Emulator với tài khoản sandbox và hai catalog cục bộ, gồm bộ hồi quy giả lập và catalog Singapore đã rà soát.

## Đăng ký tài khoản thật

TripMate V7.1 là bản chính, lấy giao diện 4311 làm mốc. Để thử đăng ký, xác minh và đặt lại mật khẩu trên máy dự án, dùng bản chạy với Firebase Emulator. [Cách chạy V7.1](../report/docs/v7.1/README.md#chạy-bản-cục-bộ).

Thư mục `src` chứa mã nguồn, cấu hình và công cụ kiểm thử. Chạy các lệnh trong trang này từ `src`. [Tài liệu và hồ sơ bàn giao](../report/README.md).

Mã nguồn có luồng production riêng: đăng ký email/mật khẩu, xác minh email, chọn tên và handle duy nhất, đăng nhập và đặt lại mật khẩu. Bản production không nạp tài khoản hay hồ sơ mẫu. Để tạo bản web cá nhân, đặt Firebase Web config của project thật vào `.local/firebase-production.json`, rồi chạy `scripts/build-production.ps1`. Lệnh chỉ build, không deploy; cấu hình Firebase Auth, rules, indexes, HTTPS và các backend còn lại vẫn cần được thiết lập riêng. [Chi tiết đăng ký và các điều kiện còn thiếu](../report/docs/decisions/B18-real-account-enrollment.md)

## TripMate Travel Workspace

Chạy `.\scripts\run-coastal.ps1` rồi mở [TripMate](http://127.0.0.1:7364/) để lập chuyến, lưu địa điểm và viết nhật ký trong trình duyệt. Explore dùng catalog Singapore Tourism Board và ảnh Wikimedia Commons. [Thiết kế, dữ liệu và kết quả tester](../report/docs/design/TRIPMATE-TRAVEL-WORKSPACE.md)

## Chạy trên Chrome

Chạy từ thư mục gốc trong PowerShell. Dòng đầu áp dụng khi máy này dùng bộ SDK trong `.local`.

```powershell
if (Test-Path .\.local\activate.ps1) { . .\.local\activate.ps1 }
.\scripts\run-local.ps1 -Mode Dev -LowMemory
```

Lệnh mở Auth và Firestore Emulator, nạp dữ liệu mẫu rồi mở Chrome tại `http://127.0.0.1:7357`. Chọn **Fixture owner** để thử workspace chuyến đi, **Fixture member** cho tài khoản `@theo`, **Fixture other** cho tài khoản `@jun` hoặc **Fixture outsider** để kiểm tra màn hình từ chối. Gõ `q` trong terminal Flutter để kết thúc phiên. Dữ liệu tạo trong phiên emulator là tạm thời.

Trong phiên sandbox, mở **Account** để xem hồ sơ, vào **Community profile**, mở **Privacy & Data** hoặc chọn **Sign out and switch**. [Phạm vi và kiểm thử B17](../report/docs/decisions/B17-sandbox-accounts.md)

Nếu thiếu SDK hoặc dependencies, cần chạy Android, hoặc muốn giữ emulator qua nhiều lần mở ứng dụng, xem [hướng dẫn phát triển local](../report/docs/development.md).

## B16 local trên web và iPhone

Bản HTTPS LAN có Explore, Saved, tạo chuyến, sao chép guide, chỉnh hoạt động và Today. Chạy hai lệnh chuẩn bị catalog Singapore bên dưới trước khi build. Giữ địa chỉ và cổng của origin đã dùng để mở lại dữ liệu trên thiết bị.

```powershell
. .\.local\activate.ps1
.\scripts\build-b14.ps1
.\scripts\serve-b14.ps1
```

[Phạm vi B16 và walkthrough](../report/docs/decisions/B16-local-trip-workflow.md) · [Cài chứng chỉ và mở từ Home Screen](../report/docs/decisions/B14-iphone-pwa-local.md)

## Catalog Singapore

Nạp SDK cục bộ trước, rồi chạy hai lệnh từ thư mục gốc. Lệnh đầu tải bản GeoJSON chính thức trong giới hạn dung lượng và chỉ lưu các trường đã duyệt. Lệnh thứ hai kiểm tra rồi xuất bản catalog vào staging cục bộ.

```powershell
data_pipeline/.venv/Scripts/python.exe data_pipeline/acquire_b11.py
data_pipeline/.venv/Scripts/python.exe data_pipeline/publish_b11.py
```

Phiên Chrome chọn catalog Singapore khi staging hợp lệ đã có. Khi Emulator chạy riêng, dùng `scripts/seed.ps1 -Catalog Singapore` để kích hoạt hoặc `scripts/seed.ps1 -Catalog Fixture` để chọn bộ giả lập. Tệp có địa điểm thật nằm trong thư mục Git bỏ qua. Trình duyệt chỉ đọc từ Emulator. [Nguồn, phạm vi cấp phép và thu hồi B11](../report/docs/decisions/B11-singapore-catalog.md)

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| [`app/lib/app/`](app/lib/app/) | Điều hướng bốn tab, theme và thành phần giao diện dùng chung. |
| [`app/lib/features/`](app/lib/features/) | `discovery/` chứa Explore, Community và Saved. `trips/` chứa workspace riêng, `sharing/` chứa luồng cấp và xem quyền đọc trực tiếp. |
| [`app/assets/`](app/assets/) và [`app/test/`](app/test/) | Tài nguyên đi kèm và bộ kiểm thử Dart/Flutter. |
| [`firebase/`](firebase/) | Cấu hình Emulator, Firestore Rules và indexes, lệnh seed, worker local xử lý chỉnh sửa, đăng bài và chia sẻ, cùng bộ kiểm thử quyền. |
| [`data/fixtures/`](data/fixtures/) và [`data_pipeline/`](data_pipeline/) | Dữ liệu giả lập, manifest nguồn, kiểm tra và xuất bản bằng Python/DuckDB. |
| [`scripts/`](scripts/) | Kiểm kê máy, cài đặt, chạy local, seed và kiểm thử tổng hợp. |
| [`docs/`](../report/docs/) | Đặc tả gốc, thiết kế, quyết định kỹ thuật và bằng chứng chạy trên máy. |
| [`scaffold/`](scaffold/) | Mẫu khởi tạo cho `setup.ps1`. Sửa ứng dụng hiện tại trong `app/`. |

Git bỏ qua `.local/`, dependencies đã cài, build, dữ liệu staging và bằng chứng chạy trên máy. Giữ các lockfile trong Git để tái lập đúng bộ công cụ.

## Firebase và API

TripMate dùng project giả lập `demo-tripmate-foundation`. Chrome gọi Auth ở `127.0.0.1:9099` và Firestore ở `127.0.0.1:8080`. Android Emulator dùng `10.0.2.2` để tới hai cổng trên máy Windows. [Khởi tạo ứng dụng](app/lib/main.dart) · [Cấu hình Emulator](firebase/firebase.json) · [Firestore Rules](firebase/firestore.rules)

Firebase Cloud, Hosting, Supabase, bản đồ, định tuyến, AI và các API chạy trong ứng dụng đang tắt. Nguồn Singapore được tải riêng bằng lệnh dành cho người vận hành. [Luồng dữ liệu và cấu hình](../report/docs/development.md#firebase-và-api-bên-ngoài)

B13A thêm đồng bộ revision trong phiên Emulator và một cấu hình Web riêng cho Cloud Sandbox đóng theo mặc định. B13B cần chủ dự án phê duyệt và xác minh điều kiện Spark trước khi kết nối. [Cách ly môi trường và điều kiện B13](../report/docs/decisions/B13-cloud-sync-admission.md)

## Kiểm thử

Dừng phiên dev, sau đó chạy từ cùng môi trường PowerShell đã nạp SDK.

```powershell
.\scripts\verify.ps1 -WithWebBuild -WithEmulator
```

Báo cáo sinh trong `docs/evidence/foundation-*/receipt.json` và ghi kết quả từng bước. Đối chiếu phạm vi và các điều kiện còn mở qua ghi chú [B04](../report/docs/decisions/B04-local-discovery.md), [B05](../report/docs/decisions/B05-private-trip-workspace.md), [B06](../report/docs/decisions/B06-planning-workspace.md) và [B07](../report/docs/decisions/B07-today-travel-retrieval.md).

B08 có đường tải chuyến để đọc offline trên Android 11+ có khóa màn hình. Chrome tiếp tục chạy bản online local. Lệnh `.\scripts\verify-prepared.ps1` kiểm tra SQLite giữa các tiến trình riêng trên Windows. [Phạm vi và kiểm chứng B08](../report/docs/decisions/B08-prepared-offline-travel.md)

Trong Community, chọn **New story** để soạn bài. Từ một chuyến đi riêng, **Create travel story** cho phép chọn địa điểm đủ điều kiện, xem bản dành cho thành viên và xác nhận đăng. [Luồng đăng, sao chép và thu hồi B09](../report/docs/decisions/B09-social-publishing.md)

Trong chuyến riêng đang mở, chọn **Share trip**, nhập đúng handle như `theo`, chọn hạn và xác nhận bản xem trước. Người nhận mở **Trips → Shared with me**. Chủ chuyến có thể thu hồi quyền từ cùng bảng quản lý. [Kiến trúc và phạm vi kiểm chứng B10](../report/docs/decisions/B10-controlled-sharing.md)

Mở **Privacy & Data** từ biểu tượng tài khoản để đối chiếu thao tác tạo hoặc sửa Trip sau khi mở lại ứng dụng, xem tiến độ xóa và quản lý bản tải trên thiết bị được hỗ trợ. [Chính sách đề xuất và quy trình sao lưu thử nghiệm B12](../report/docs/decisions/B12-privacy-retention-recovery.md)
