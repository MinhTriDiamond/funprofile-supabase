# Hộp bài viết nổi khi bình luận — 29/11/2026

## Thay đổi

Nút Bình luận và số bình luận của FacebookPostCard mở hộp bài viết nổi: desktop tối đa 760 px, mobile toàn viewport, nội dung cuộn riêng và ô soạn cố định bên dưới. Feed và profile dùng cùng component. Thẻ quà tặng riêng giữ hành vi hiện có.

Di chuyển một cây React/DOM hiện hữu thay vì dựng thêm bản bài viết: giữ player, ô soạn và bản nháp trong lần mở/đóng khi thẻ vẫn được mount. Bản nháp không được lưu bền qua reload hoặc đổi trang. Đóng bằng X/Escape hoặc nền ngoài; focus quay về nút mở. Realtime bình luận dừng khi đóng. Backend và quyền đọc/gửi bình luận hiện hữu không đổi.

## Kiểm chứng

- Typecheck tsgo và Vite production build đạt.
- Ba kiểm thử riêng: giữ một player/composer, giữ bản nháp/focus, tên modal/Escape, thao tác ô soạn không đóng ngoài ý muốn và Tab wrap.
- Chrome local: desktop mở/đóng, nhập bản nháp không gửi, Escape và mở lại giữ nội dung; mobile responsive 400 × 824 hiển thị bài ảnh, tiêu đề và ô soạn trong viewport.
- Không gửi bình luận, upload media hoặc thay đổi dữ liệu production trong kiểm tra giao diện.
- Lần chạy toàn bộ mặc định bị timeout ở các bài kiểm thử khác; chạy lại ba file liên quan timeout với một worker hết timeout, còn kiểm thử REST Supabase bị DNS trong sandbox. Kết quả cuối và Preview ghi tại hộp thư Quang Vũ/PR.

## Khôi phục

Revert PR giao diện nếu có sự cố. Không có migration, cron, secret hoặc tài nguyên lưu trữ cần khôi phục.
- Chạy toàn bộ với `--maxWorkers=2` và network: **116/116 file đạt; 791 test đạt, 30 bỏ qua**. Log toàn suite còn cảnh báo jsdom NotFoundError; riêng ba test Spotlight chạy verbose không có lỗi này. Không sửa ngoài phạm vi để che cảnh báo.
