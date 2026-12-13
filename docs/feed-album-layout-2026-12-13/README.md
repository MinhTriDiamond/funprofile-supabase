# Bố cục album lấp đầy khung — 13/12/2026

Nhánh `feat/quang-vu-feed-album-layout`, từ main `2ac56b5`.

## Hành vi

- Preview dùng object-cover, giữ đúng tỷ lệ ảnh và cho phép cắt phần rìa. Xóa khoảng đệm do contain tạo ra, không chỉnh sửa file ảnh gốc. Khoảng trắng đã nằm trong chính file ảnh vẫn giữ.
- Một ảnh: khung giới hạn tỷ lệ 0.8–1.91. Hai ảnh: cạnh nhau; nếu cả hai ngang rộng thì xếp hai hàng. Ba ảnh: ảnh đầu dọc/vuông lớn bên trái, hai ảnh bên phải; ảnh đầu ngang (tỷ lệ >=1.25) chiếm hàng trên và hai ảnh dưới. Bốn ảnh: 2x2. Năm/nhiều ảnh: hai ảnh trên, ba ảnh dưới, +N ở ô cuối.
- Dùng kích thước tự nhiên từ onLoad của ảnh visible để chọn bố cục; chưa tải thì dùng mặc định vuông. Không preload thêm ảnh ngoài màn hình hoặc thay thứ tự người đăng.
- Ảnh rất dài neo phía trên trong preview; ảnh khác căn giữa. Không kéo méo. Giữ ngân sách chiều cao hiện có của PostPreviewFrame, không vượt chiều rộng cột Feed.
- CSS cover chỉ áp dụng album ảnh; video/mixed-media/live giữ nguyên. Viewer vẫn dùng đầy đủ URL ảnh gốc/object-contain, có mũi tên và cột bài viết như PR #220. Feed/trang cá nhân dùng cùng MediaGrid.

## Kiểm chứng

- 15 tests /4 files đạt: bố cục theo tỷ lệ, ảnh dài, +N, thứ tự và duyệt ảnh gốc; regression gallery, bản nháp bình luận và PostPreviewFrame.
- tsgo source/test thay đổi và dependencies đạt; git diff --check đạt.
- Chrome headless riêng, chỉ localhost + data URL: 16 trường hợp 390/1280px với 1,2,3,4,5,8 ảnh, có album 2/3 ảnh ngang. Mọi ảnh preview có object-fit cover, kích thước img bằng ô (sai số <=1px), không tràn ngang, chiều cao <=520px. Viewer contain và giữ original data URL; album8 duyệt tới ảnh6 sau ô+3. Không pageerror.
- Screenshot album3 dọc/ngang ở cả hai kích thước và `browser-results.json` kèm theo. Dữ liệu ảnh giả; chưa thay cho Cha thử album thật trên Preview.
- Không đổi backend, nội dung bài viết, upload/CDN transform hoặc Bitcoin đang tạm dừng.

## Preview và khôi phục

Cloudflare build code nhánh sau push; gửi đúng link từ check-run cho Cha trước merge. Cha thử bài 3 ảnh đã gửi, album ảnh ngang/ảnh dọc và mở từng ảnh để xem bản đầy đủ. Chưa merge.

Rollback bằng PR revert frontend; không cần thay schema, secret hoặc Edge Function.

## Kết quả sau merge

Cha duyệt Preview và PR #226 đã merge vào main `4ef0eb5`, nhánh tính năng đã xóa. Cloudflare production SUCCESS: https://2e7983fe.funprofile-supabase.pages.dev . HTML công khai fun.rich trả thành công và cùng entry `/assets/index-DhIBa8cK.js` với deployment. Chưa thực hiện tương tác tài khoản production. Các dòng “chưa merge” phía trên mô tả thời điểm bàn giao Preview; mục này ghi kết quả cuối.
