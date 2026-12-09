# Môi trường phát triển local

## Công cụ và dependencies

Dùng PowerShell trên Windows với Git, Flutter, Chrome, Node/npm, JDK và Python có phiên bản tương ứng trong [toolchain lock](../../src/toolchain.lock.json). Android cần thêm SDK và một thiết bị ảo đã cài. Nếu máy dùng bộ SDK dự án, nạp `. .\.local\activate.ps1` trong mỗi terminal mới. Nếu dùng SDK cài ngoài dự án, đưa các công cụ đúng pin vào PATH.

Với checkout đã có `app/`, khôi phục dependencies khi thiếu. Chạy lần lượt từ thư mục gốc.

```powershell
Push-Location app
try { flutter pub get --enforce-lockfile } finally { Pop-Location }

Push-Location firebase
try { npm.cmd ci --no-audit --no-fund } finally { Pop-Location }

python -m venv data_pipeline/.venv
.\data_pipeline\.venv\Scripts\python.exe -m pip install -r data_pipeline/requirements.lock.txt
```

Lần đầu có thể cần mạng để tải các gói, renderer Flutter và phần chạy Firebase Emulator. Web runner chép Firebase JS SDK từ npm đã khóa phiên bản vào tài nguyên web cục bộ. Khi gọi Flutter trực tiếp cho web, chuẩn bị tài nguyên bằng `node firebase/prepare-web.mjs` từ thư mục gốc và truyền `--no-web-resources-cdn`.

`scripts/inventory.ps1` kiểm kê RAM và ổ đĩa, ghi báo cáo local. `scripts/setup.ps1` dành cho bộ khởi tạo ban đầu từ `scaffold/` và từ chối ghi đè `app/`. [Quyết định khởi tạo](decisions/FOUNDATION-ENTRY.md) · [Giới hạn tài nguyên](baseline/TRIP-D09_Zero_Cost_Development_and_Resource_Strategy_v0.1.md)

## Các chế độ chạy

| Chế độ | Khi dùng |
| --- | --- |
| `Dev` | Từ một terminal, khởi động emulator và worker B06, nạp dữ liệu mẫu, mở Chrome. Emulator đóng khi Flutter kết thúc. |
| `Preview` | Xem giao diện Flutter nhanh. Chế độ mặc định, không khởi tạo Firebase. |
| `Emulator` | Giữ emulator và worker chạy trong terminal riêng. Giao diện Emulator Suite ở `http://127.0.0.1:4000`. |
| `Fixture` | Mở Flutter và dùng emulator đang chạy. Thêm `-Seed` để nạp dữ liệu mẫu trước khi mở. |

Giữ dữ liệu trong phiên emulator qua nhiều lần khởi động Flutter bằng hai terminal. Nạp SDK trong cả hai nếu SDK đặt trong `.local`.

```powershell
# Terminal 1
.\scripts\run-local.ps1 -Mode Emulator -LowMemory

# Terminal 2, sau khi Auth và Firestore đã sẵn sàng
.\scripts\run-local.ps1 -Mode Fixture -Seed
```

Ở các lần mở lại cùng phiên, có thể chạy `-Mode Fixture` không kèm `-Seed`. `scripts/seed.ps1` cũng có thể chạy riêng. Dừng emulator bằng Ctrl+C trong terminal 1 khi xong.

Với Android Emulator, chạy `-Mode Emulator -LowMemory` ở terminal 1. Tại terminal 2, dùng ID thiết bị đang chạy từ `flutter devices`. Ưu tiên Chrome. Chỉ mở checkpoint Android khi đủ RAM và chạy lần lượt với các build/kiểm thử nặng khác.

```powershell
.\scripts\run-local.ps1 -Mode Fixture -Seed -Target AndroidEmulator -AndroidDeviceId emulator-5554
```

## Firebase và API bên ngoài

| Thành phần | Tệp cấu hình hoặc mã nguồn |
| --- | --- |
| Project demo, host theo nền tảng, kết nối Auth/Firestore, quyền thành viên | [`app/lib/main.dart`](../../src/app/lib/main.dart) và [`scripts/run-local.ps1`](../../src/scripts/run-local.ps1) |
| Cổng emulator, Rules và indexes | [`firebase/firebase.json`](../../src/firebase/firebase.json), [`firestore.rules`](../../src/firebase/firestore.rules), [`firestore.indexes.json`](../../src/firebase/firestore.indexes.json) |
| Chính sách kết nối và ảnh cho Chrome | [`app/web/index.html`](../../src/app/web/index.html) |
| Nguồn dữ liệu tổng hợp và quy trình seed | [`data/fixtures/`](../../src/data/fixtures/), [`data_pipeline/publish_b04.py`](../../src/data_pipeline/publish_b04.py), [`scripts/seed.ps1`](../../src/scripts/seed.ps1) |
| Xử lý yêu cầu chỉnh sửa chuyến đi B06 | [`firebase/editor-b06.mjs`](../../src/firebase/editor-b06.mjs), worker chỉ truy cập Firestore Emulator. |

Explore và Community đọc dữ liệu đã seed vào Firestore. Quy trình Python/DuckDB kiểm tra dữ liệu nguồn và ghi bản xuất vào `data/staged/b04/`, sau đó seed nạp bản hợp lệ vào emulator. Môi trường này dùng project demo và không cần `firebase login`, cấu hình web từ Firebase Console, service account hoặc khóa API. Giữ provider bên ngoài ở trạng thái tắt. Điều kiện cấp phép, chi phí và lưu trữ dữ liệu API nằm trong đặc tả nguồn. [Đánh giá nguồn và API](baseline/TRIP-D08_Data_Sources_Licensing_and_API_Feasibility_v0.1.md)

## Kiểm tra khi chạy lỗi

- **Cổng đang dùng.** Dừng phiên do mình mở trước khi thử lại. Firebase dùng `8080`, `9099`, `4000`, `4400`, `4500`. Chrome dùng `7357`.
- **Có dấu phiên cũ.** Kiểm tra PID trong `.local/interactive-demo.pid` và các cổng emulator. Chỉ gỡ dấu phiên sau khi đã xác nhận tiến trình cũ và các listener của phiên đó đã dừng.
- **Sai phiên bản hoặc checksum.** Chọn lại SDK đúng pin hoặc dùng lệnh khôi phục dependencies ở trên. Giữ nguyên lockfile khi khắc phục lỗi cài.
- **Lỗi seed hoặc lưu chỉnh sửa B06.** Xem console emulator và `.local/edit-worker.stdout.log`, `.local/edit-worker.stderr.log`. Kiểm tra các log máy trước khi chia sẻ. Dữ liệu phiên emulator là tạm thời và B06 chưa phục hồi được bản nháp qua lần khởi động lại. [Giới hạn B06](decisions/B06-planning-workspace.md)
- **Chạy bộ kiểm thử tổng hợp.** Dừng phiên dev trước. Bộ Rules test chạy trên một phiên emulator riêng và dọn dữ liệu test ở đó. Giữ biên nhận trong `docs/evidence/` và đánh giá từng tiêu chí theo bằng chứng tương ứng. [Quy ước bằng chứng](evidence/README.md)
