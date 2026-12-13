# Sự cố CreatePost khi mở LIVE — 13/12/2026

Nhánh `fix/quang-vu-live-createpost-load`, base main `d1a7167`. Không thay backend, camera, pipeline ghi hình hoặc Bitcoin.

## Bằng chứng và nguyên nhân xác minh được

- Cha báo màn hình update-required, module CreatePost khi bấm LIVE trên fun.rich.
- HTML production khi kiểm tra trỏ `index-DQ6X_pM9.js`; CreatePost trỏ `FacebookCreatePost-BvkvO8fD.js`. Source chunk tải qua curl có đủ CreatePost/default/FacebookCreatePost: không phải thiếu export trong source.
- Chrome headless riêng, không đăng nhập, import CreatePost thất bại. Dependency `https://fun.rich/assets/alert-dialog-DOb0RJnH.js` trả `text/html; charset=utf-8`, fromServiceWorker=false; console từ chối module vì MIME HTML. Cùng URL qua curl trả application/javascript: phản hồi không nhất quán giữa request/đường cache. Chưa có đủ dữ liệu để quy lỗi cho cấu hình cache cụ thể hoặc xác nhận cache trên máy Cha.
- App listener `vite:preloadError` gọi preventDefault. Theo contract Vite, hủy event nuốt rejection và có thể trả undefined cho lazy factory; lazyNamed sau đó dựng lỗi thiếu export CreatePost. Đồng thời listener và lazy/boundary có thể cùng tiêu lượt phục hồi. Đây là lỗi được chứng minh bằng source và test, không suy luận rằng CreatePost thiếu export.
- LIVE ở placeholder buộc tải cả composer ảnh/video. Preload chạy idle/hover dù người dùng không mở composer, tăng khả năng gặp chunk cũ trước khi chọn LIVE.

## Bản sửa

- LIVE mở StartLiveDialog nhẹ độc lập ngay từ LazyCreatePost, giữ kiểm tra đăng nhập/canCreatePost/loading. Webcam/OBS dùng route sẵn có /live/setup và /live/obs; không thêm route hoặc bật camera/phát live tự động.
- Bỏ preload composer idle/hover; chỉ tải composer khi user chủ động chọn viết bài/ảnh/cảm xúc. Cold composer có thể phải chờ lần tải đầu, đổi lại LIVE không phụ thuộc bộ đăng bài.
- Vite preload event chỉ ghi lỗi gốc, không cancel event hoặc tiêu ngân sách recovery ở listener đó. Lazy loader/global rejection và boundary tiếp tục xử lý bằng cơ chế có giới hạn hiện có. Không tăng số lần reload, không xóa dữ liệu user hoặc sửa export đang đúng.

## Kiểm chứng

- 25 tests/6 files đạt: Webcam/OBS route, không gọi import composer khi LIVE/idle, đóng quay lại Feed, guest/limited/loading, photo intent vẫn mở composer; export thật của CreatePost; recovery và DOM/manual update regression.
- tsgo phạm vi LazyCreatePost/helper/tests và dependencies đạt. Typecheck cả App phát hiện lỗi có sẵn ở `src/components/admin/DonationHistoryAdminTab.tsx:655` (DonationRecord thiếu recipient_id); file này không thay đổi trong nhánh, không sửa ngoài phạm vi sự cố.
- Không phát live thật, không gọi create-session/ghi nhận DB, không purge CDN hoặc thay secrets/service worker. Chrome production chỉ đọc tài nguyên công khai trong context riêng.
- Sau build Preview cần kiểm tra import CreatePost/dependencies trả JavaScript và Cha mở chọn Webcam/OBS. Chưa coi là đã khôi phục production trước merge/deploy.

## Khôi phục và triển khai

Cloudflare Preview trước merge, sau đó main tự deploy. Tab cũ đang kẹt cần tải lại bản mới. Rollback bằng PR revert frontend, không có migration/Edge Function. Không thay tài khoản hoặc bản ghi livestream.

## Preview đã kiểm chứng

Cloudflare code `09e9cd7` SUCCESS: https://3b29475a.funprofile-supabase.pages.dev . Chrome riêng import `FacebookCreatePost-DBL-aJYR.js` và `PreLivePage-DnpRf6yl.js`: HTTP200/application/javascript, exports component function; không pageerror hoặc asset trả HTML. Đây là kiểm tra tải module, chưa phải test đăng nhập/camera/phát live thực tế. PR #229 chờ Cha thử hộp chọn Webcam/OBS trước merge. Commit hồ sơ sau code không thay runtime.

## Kết quả sau merge

Cha duyệt, PR #229 đã merge vào main `05e85ec`, nhánh sửa đã xóa. Cloudflare production SUCCESS: https://34804bca.funprofile-supabase.pages.dev . HTML fun.rich cùng entry `/assets/index-xQ3lH_tc.js` với deployment. Chrome riêng trên fun.rich import CreatePost/PreLivePage đều HTTP200 application/javascript và component function; không pageerror/asset HTML. Chưa kiểm thử phát sóng/camera bằng tài khoản production. Tab cũ đang kẹt cần tải lại bản mới. Các mục “chờ merge” ở trên mô tả giai đoạn Preview.
