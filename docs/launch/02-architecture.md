# Kiến trúc, phân quyền và chi phí

## Kiến trúc được chọn

React và Vite phục vụ tệp tĩnh trên Firebase Hosting. Hono chạy một ứng dụng Node chia module trên Vercel. API kiểm tra Firebase ID token, trạng thái thành viên và quyền theo từng tài nguyên. Luồng dữ liệu đi qua Hono và Firestore Admin, không có ghi trực tiếp từ SDK Web của Beta 2. OpenAPI 3.1 và Zod là hợp đồng chung. Xem packages/api-contract/openapi.json và services/api/index.ts.

| Quyết định | Lý do và đánh đổi | Khi nào xem lại |
|---|---|---|
| Giữ Hono và TypeScript | 81 thao tác trên 67 đường dẫn đã gắn schema. Tách dịch vụ lúc này tăng số chỗ cần kiểm tra token, log và transaction. Đóng gói workspace riêng để triển khai được tại root của API. | Tách xử lý ảnh khi có số liệu CPU hoặc thời gian chờ vượt ngân sách |
| Giữ Firebase Auth và bearer | Dùng được trên trình duyệt và ứng dụng di động, không phụ thuộc cookie xuyên miền. Admin xác minh cả thu hồi. CSP, không log token và xoá draft khi đổi actor giảm rủi ro XSS. Cookie HttpOnly cần thêm CSRF và quy ước riêng cho mobile. | Đánh giá BFF khi cần session chuyên biệt cho Web |
| Giữ Firestore | Giao dịch theo trip, phiên bản và receipt phù hợp. Fan-out ở feed và Inbox có thể tốn nhiều lượt đọc. Không sao chép dữ liệu thật sang hệ khác. | Đo số lần đọc, tranh chấp và tăng trưởng tài liệu trước khi tính chuyển SQL hoặc lập chỉ mục tìm kiếm riêng |
| Giữ Supabase private | Có sẵn API ký URL và kiểm tra WebP, không phải chuyển kho hoặc bật billing Firebase Storage. Hạn chế là egress qua hai dịch vụ và cần quản lý khóa server. | Khi chi phí hoặc yêu cầu cách ly tăng, tách hẳn project Storage. Hai bucket cùng dự án. Edge Function giữ quyền quản trị tại Supabase, xác thực chữ ký riêng theo bucket. |
| Giữ Resend | DNS hiện hữu, có cơ chế dự trữ quota theo ngày và tháng. Email delivery và sự cố nhà cung cấp còn phải kiểm chứng. | Đổi khi theo dõi bounce và thời gian nhận thư cho thấy nhu cầu |
| Giữ Firebase Hosting và Vercel | Đã có DNS, TLS, SPA, rollback hai bên. Web và API cách origin nên cần CORS chính xác. Vercel Hobby chỉ dùng trong phạm vi cá nhân hoặc phi thương mại mà chủ dự án đã xác nhận. | Nếu chuyển thương mại, ngừng dùng Hobby cho mục đích đó. So sánh Pro với dịch vụ container có tính phí trước khi thay đổi |
| Danh tính ngắn hạn | Staging và production dùng OIDC Vercel gắn team, project ID và subject cụ thể. Google STS cấp token ngắn hạn cho một service account có vai trò tùy chỉnh. Bản Beta 2 không cần tệp khóa Google. | Mỗi môi trường dùng danh tính riêng. Xem 04-operations để quản lý thông tin xác thực cũ trong thời gian cho phép quay lui. |

Tham khảo [Vercel OIDC](https://vercel.com/docs/oidc/gcp), [Firebase ID token](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Firestore IAM](https://firebase.google.com/docs/firestore/security/iam), [RLS của Storage](https://supabase.com/docs/guides/storage/security/access-control). SDK Admin bỏ qua Rules. Mọi đường dẫn Hono phải xác thực độc lập. Không cấp quyền Moderator hoặc Admin ngầm cho thành viên. Story mặc định tắt.

## Mô hình chi phí có thể kiểm tra lại

Nguồn đọc ngày 12/12/2026. Các hạn mức dưới đây là mức công bố. Không suy từ đó ra mức đã tiêu thụ của dự án hoặc tuyên bố còn đủ quota.

- [Firestore](https://firebase.google.com/docs/firestore/pricing) miễn phí cho một database mỗi project, 1 GiB lưu trữ, 50.000 đọc, 20.000 ghi và 20.000 xóa mỗi ngày, 10 GiB outbound mỗi tháng. TTL delete, sao lưu quản lý, phục hồi, clone và PITR yêu cầu billing. Không kích hoạt.
- [Hosting](https://firebase.google.com/docs/hosting/usage-quotas-pricing) 10 GB tệp và 10 GB truyền/tháng. Quá hạn mức trên Spark có thể ngừng phục vụ. Mỗi release cũ cũng dùng dung lượng.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby) 1 triệu lượt gọi, 4 giờ CPU hoạt động, 360 GB-giờ bộ nhớ, 100 GB truyền nhanh và 10 GB từ origin trong kỳ. [Điều khoản](https://vercel.com/legal/terms) và [Pro](https://vercel.com/docs/plans/pro-plan) quy định phạm vi sử dụng và mức nền 20 USD/tháng gồm 20 USD credit, có thể phát sinh thêm. Phương án trước khi trả phí là giới hạn pilot và tối ưu tải. Không thể dùng giới hạn pilot để né quy định thương mại.
- [Supabase Free](https://supabase.com/pricing) 1 GB tệp, 5 GB egress chưa tính cache. Pro từ 25 USD/tháng. Cần kiểm tra tổng mức dùng của tổ chức trước khi triển khai thêm. [Resend Free](https://resend.com/blog/new-free-tier) 100 thư/ngày, 3.000/tháng. Giới hạn cùng tính cho các môi trường dùng chung tài khoản.
- [App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) bổ trợ cho xác thực và giới hạn tần suất. [Google](https://cloud.google.com/security/products/recaptcha) tính chung 10.000 đánh giá miễn phí mỗi tháng theo tổ chức. Bậc có billing từ 10.001 đến 100.000 là 8 USD, sau đó 1 USD/1.000 theo giá niêm yết. Chỉ cho phép miền được đăng ký. Chưa bật billing hay enforcement. Kiểm tra trình duyệt thật, lưu lượng hợp lệ, tốc độ làm mới, metric từ chối và rollback ở staging trước.

Giả định để thử sức chịu tải, không phải dự báo tăng trưởng. Mỗi người hoạt động trong một ngày có 20 yêu cầu, 120 đọc, 8 ghi, 1 xóa, 0,05 thư, 0,1 ảnh mới × 0,3 MB, xem 6 ảnh × 0,25 MB, 0,6 MB Web, 0,12 MB Firestore outbound, 10 KB dữ liệu mới, 12 ms CPU và 0,3 giây × 1 GB bộ nhớ mỗi yêu cầu. Log giới hạn trường, 0,4 KB/lượt, chưa tính trace bên thứ ba. 30 ngày có cùng DAU. Giả định này cần thay bằng số đo từ dashboard, đặc biệt đọc fan-out, thời gian mạng và kích thước ảnh.

| DAU | Đọc / ghi / xóa ngày | Tăng DB / ảnh MB tháng | Egress ảnh / Web / DB GB tháng | Thư ngày / tháng | Gọi API / giờ CPU / GB-giờ tháng | Log MB tháng |
|---:|---|---|---|---|---|---|
| 25 | 3.000 / 200 / 25 | 7,5 / 22,5 | 1,125 / 0,45 / 0,09 | 1,25 / 37,5 | 15.000 / 0,05 / 1,25 | 6 |
| 100 | 12.000 / 800 / 100 | 30 / 90 | 4,5 / 1,8 / 0,36 | 5 / 150 | 60.000 / 0,2 / 5 | 24 |
| 500 | 60.000 / 4.000 / 500 | 150 / 450 | 22,5 / 9 / 1,8 | 25 / 750 | 300.000 / 1 / 25 | 120 |

Ở 100 DAU egress ảnh đã dùng 90% hạn mức giả định. 500 DAU vượt cả đọc và ảnh, không khả thi với cấu hình miễn phí này. Cảnh báo 70% để còn biên cho ngày cao điểm và thử lại, 90% tạm dừng mời mới và giảm tải ảnh, giữ luồng xác thực. Không tự động chuyển sang trả phí. Chi phí trên người hoạt động tháng bằng hóa đơn thực chia số MAU phân biệt, hiện chưa có mẫu số. Nếu toàn bộ hạn mức được giữ và các dịch vụ thực sự ở gói miễn phí thì chi phí tăng thêm cho pilot là 0 USD, chưa gồm tên miền, nhân sự hoặc giám sát ngoài. Riêng một gói Pro Storage 25 USD với 100 MAU tương ứng 0,25 USD/MAU trước phụ phí.
