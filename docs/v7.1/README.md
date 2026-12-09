# TripMate V7.1

Bản thử nghiệm cục bộ để kiểm chứng trải nghiệm và nghiệp vụ. Owner UI Approval đang chờ chủ dự án.

## Chạy bản cục bộ

Bản chính lấy UI 4311 làm mốc và dùng module tài khoản mới. Từ thư mục gốc, chạy Firebase Emulator trong một terminal.

```powershell
. .\.local\activate.ps1
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:start --config firebase/firebase.json --project demo-tripmate-v71-accounts --only auth,firestore
```

Trong terminal khác, chạy `pwsh -File scripts/run-v7.ps1 -Port 4312` và mở [TripMate với tài khoản local](http://127.0.0.1:4312/). Liên kết xác minh và đặt lại mật khẩu của tài khoản test xuất hiện trong terminal Emulator. Đăng nhập lại sau khi xác minh để hoàn tất hồ sơ. Bản chạy này dùng dữ liệu trong Emulator.

`scripts/run-v7.ps1 -Review` chạy prototype với dữ liệu mẫu. `-Qa` bật thêm tài khoản thử trong menu. Nhánh bàn giao là `Tripmate_beta1`, với baseline giao diện commit `bd80bf0`.

Khi bản tài khoản chạy trên cổng 4312, dùng `node firebase/tests/browser/v71-accounts.mjs` để kiểm đăng ký, xác minh, hoàn tất hồ sơ, khôi phục phiên và đặt lại mật khẩu trên Chrome. Ca này tạo một tài khoản giả lập riêng trong Emulator.

Bản dùng để xem lại giao diện ở [cổng 4311](http://127.0.0.1:4311/#/community). Gói báo cáo hiện hành có bốn báo cáo và 305 ảnh UI ở 10 kích thước. [ZIP báo cáo và ảnh](../../TripMate-V7.1-4311-Bao-cao-va-Anh-UI.zip) · [Manifest bản dựng](evidence/build-manifest.json) · [Fingerprint nguồn](evidence/source.sha256).

Để tái dựng bundle dùng trong hồ sơ, chạy từ `app` với Flutter 3.50.1.

```powershell
flutter build web --wasm --no-pub --no-tree-shake-icons --no-web-resources-cdn --dart-define=TRIPMATE_V71_QA=true --output build/web_v71_post_modal_guide_reveal
```

Điểm vào chung là `lib/main.dart`. Để mở lại đúng bundle đã duyệt, chạy `node scripts/v7-serve.mjs app/build/web_v71_post_modal_guide_reveal 4311` từ thư mục gốc.

Để chạy kiểm thử browser, đặt `TRIPMATE_PLAYWRIGHT_MODULE` tới thư mục `playwright-core` cục bộ và chạy `node scripts/test-v71-browser.mjs http://127.0.0.1:4311 review-candidate`. Đặt `TRIPMATE_LOCAL_ONLY=1` để cấm kết nối ngoài localhost. Đặt `TRIPMATE_RECORD=1` và chỉ định cache Playwright có FFmpeg qua `PLAYWRIGHT_BROWSERS_PATH` để lưu video. Đặt `TRIPMATE_WEB_RUNTIME=wasm` để kiểm đúng tệp WebAssembly trình duyệt tải. Với `TRIPMATE_FORCE_WEB_FALLBACK=1` và `TRIPMATE_WEB_RUNTIME=js`, bộ kiểm thử xác minh đường dự phòng của trình nạp Flutter trên cùng bản dựng. Có thể lọc tên kiểm tra bằng `TRIPMATE_CHECKS` và buộc đúng bundle bằng `TRIPMATE_BUNDLE_SHA256`.

Benchmark Chrome có giao diện dùng `node scripts/benchmark-v71-web.mjs http://127.0.0.1:4177 .local/v71-benchmark full`. Ba lượt lặp mặc định, mỗi lượt có một lần mở context mới và một lần quay lại trong cùng context. Đặt `TRIPMATE_SERVE_CACHE=benchmark` trước khi mở server đo để kiểm đường đọc từ HTTP cache.

## Hồ sơ hiện hành

- [Báo cáo chốt 4311](review-report.md)
- [ZIP báo cáo và ảnh UI](../../TripMate-V7.1-4311-Bao-cao-va-Anh-UI.zip)
- [Hồi quy Chrome WebAssembly](evidence/review-integrated-4311/receipt.json) · [CanvasKit](evidence/review-js-fallback-4311/receipt.json)
- [Ma trận ảnh giao diện](evidence/review-visual-matrix-4311/receipt.json)
- [So sánh hiệu năng giữa 4311 và 4306](evidence/post-modal-guide-reveal-60hz/summary.txt)
- [Quyền sử dụng ảnh](../../app/assets/v71/CREDITS.txt)
