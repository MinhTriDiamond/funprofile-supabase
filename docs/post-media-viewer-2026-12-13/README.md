# Trình xem ảnh/video kèm bài viết — 13/12/2026

Nhánh `feat/quang-vu-post-media-viewer`, từ main `57d4d55`. Không bao gồm Bitcoin PR #219 đang tạm dừng.

## Thay đổi

- Tách MediaGalleryViewer từ MediaGrid, tái sử dụng player MP4/optimized/HLS/chunked và đường tải hiện có. Không đổi pipeline live/replay hoặc backend.
- Desktop từ 1024px: media bên trái và bài viết/tương tác/bình luận bên phải. Mobile/tablet: media phía trên, chi tiết cuộn riêng phía dưới. Media object-contain, không crop ảnh gốc.
- Mở đúng tile được bấm, kể cả video đơn (nút mở lớn và bấm vùng video). Album trộn ảnh/video, mũi tên trước/sau, thumbnail với album >4, phím trái/phải và vuốt ảnh. Không chiếm phím khi gõ bình luận/điều khiển video; không dùng vuốt để can thiệp thanh seek.
- Video được pause trước khi chuyển/đóng. Chặn video nền tự phát trong lúc viewer đang mở. Đóng bằng X/Escape, trả focus về nút mở và giữ scroll.
- PostCard cung cấp đúng nội dung và cùng trạng thái reactions/counts. Một CommentSection được chuyển DOM sang sidebar bằng RetainedPostContent, giữ bản nháp và không tạo thêm subscription bình luận. Feed/trang cá nhân và bài chia sẻ dùng cùng PostCard. MediaGrid độc lập vẫn mở viewer không có sidebar nếu không có ngữ cảnh bài viết.
- Giữ chính sách iOS Safari đối với replay chunked đang xử lý. Active live vẫn mở LivePostEmbed theo luồng sẵn có.

## Kiểm chứng

- 13 tests /4 file đạt: gallery trộn media, đúng index/video đơn, phím và vùng nhập liệu, swipe/seek, pause/đóng, chặn phát nền, giữ nguyên node và nội dung bản nháp ở PostCard, regression spotlight và preview frame.
- tsgo phạm vi source/test thay đổi + dependencies đạt; git diff --check đạt.
- Chrome headless riêng, chặn toàn bộ request ngoài localhost, ảnh SVG/video MP4 giả. 390x900: media390x495, chi tiết390x405; 1280x900: media860x900, chi tiết420x900. Ảnh dọc fit đầy đủ, không tràn ngang, MP4 readyState4; chuyển media bỏ video cũ, Escape đóng và scroll450px giữ nguyên. Không pageerror. Hai screenshot trong thư mục này là dữ liệu giả, không chứa thông tin tài khoản.
- Kiểm tra browser là harness của gallery + sidebar mẫu; PostCard giữ bình luận được xác minh bằng test mock dependencies. Chưa thay cho thử Feed đã đăng nhập, bình luận/like thật và video HLS/chunked thật trên Preview.
- Cloudflare Preview code commit `327a8be` đạt: https://757dfcd1.funprofile-supabase.pages.dev . Cha duyệt và yêu cầu merge; PR #220 đã merge vào main tại `2ac56b5`. Commit hồ sơ trước merge chỉ bổ sung mailbox, không đổi runtime. Production build theo dõi tại check-run của commit merge.

## Cha kiểm tra Preview

1. Vào Feed hoặc trang cá nhân, mở ảnh thứ hai trong bài nhiều ảnh; kiểm tra ảnh đang chọn và bài bên cạnh đúng bài.
2. Duyệt bằng mũi tên/phím trái-phải; thử bài có cả ảnh và video, video đơn và ảnh dọc dài.
3. Gõ bản nháp bình luận, mở/đóng viewer; kiểm tra nội dung vẫn còn. Phím trái/phải trong ô gõ không chuyển ảnh.
4. Đóng viewer, kiểm tra video dừng và Feed giữ vị trí. Trên điện thoại thử vuốt ảnh và cuộn phần bài viết/bình luận.

Rollback bằng PR revert thay đổi frontend. Không có migration, secret hoặc Edge Function phải triển khai.

Sau merge: Cloudflare build `2ac56b5` SUCCESS, deployment https://28f7a142.funprofile-supabase.pages.dev . Đã đối chiếu HTML fun.rich cùng entry JS với deployment; chưa kiểm thử tương tác tài khoản production. Bản ghi sau merge tại PR #225.
