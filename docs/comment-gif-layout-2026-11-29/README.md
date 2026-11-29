# Sửa bộ chọn GIF trong bình luận — 29/11/2026

## Nguyên nhân và thay đổi

Lưới GIF nằm trong flex child giới hạn chiều cao nhưng dùng grid auto rows mặc định. Trình duyệt nén hàng xuống thấp trong khi ảnh vẫn vẽ theo aspect ratio, khiến ảnh chồng lên nhau. Giữ hàng max-content, aspect video và vùng cuộn min-height:0 trong khung cao rõ ràng.

Bộ chọn cũ dùng fixed ngay trong cây DOM composer; spotlight desktop có transform, trở thành containing block và cắt bộ chọn. Chuyển GIF/sticker sang Radix Dialog portal, giới hạn kích thước theo viewport và trả focus đúng nút mở. PostCommentSpotlight nhận diện tương tác trong picker portal để giữ bài viết đang mở. Thêm type=button vào nút picker để chọn/đóng không submit form bình luận.

Sticker dùng cùng đường mở nên được sửa khung cuộn và button type tương ứng. Không đổi nguồn GIF curated, upload, backend hoặc quyền dữ liệu. Một số URL GIF từ nhà cung cấp có thể trả ảnh “content unavailable”; đây là tình trạng nguồn nội dung, tách biệt lỗi chồng bố cục.

## Kiểm chứng

- tsgo và production build đạt.
- 117 file test đạt; 793 test đạt, 30 bỏ qua (--maxWorkers=2).
- Test tích hợp: mở GIF trong spotlight, tìm kiếm/chọn, giữ draft, không submit; Escape chỉ đóng picker, X đóng sticker, trả focus.
- Chrome local: desktop và responsive 400×824 — GIF hiện riêng từng hàng, tìm kiếm “happy” và chọn trở về composer giữ bản nháp. Sticker hiện lưới đều, Escape trở về bài viết. Không gửi bình luận hoặc upload kiểm thử.

## Khôi phục

Revert PR sửa giao diện. Không có migration, secret hoặc dữ liệu production cần khôi phục.
