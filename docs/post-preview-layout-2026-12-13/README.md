# Bản xem trước bài đăng — 13/12/2026

Cha đã báo Telegram. Nhánh `fix/quang-vu-post-preview-layout`, từ origin/main 82cf9fb. Không thay DB/backend, nội dung lưu, upload hoặc logic video/live/replay.

## Đã có và phần được sửa

- Feed và ProfilePosts cùng dùng FacebookPostCard → ExpandableContent, PostMedia → MediaGrid.
- Đã có album tối đa 5 ô cho ảnh, chỉ báo +N, viewer toàn bộ ảnh; video và mixed media có layout/player sẵn. Giữ nguyên để tránh tác động playback.
- Trước sửa, thu gọn chủ yếu đếm 300 ký tự/5 dòng newline, cắt substring và giới hạn thêm 200px; chưa đo dòng thật theo chiều rộng. Link/emoji/renderText có thể bị cắt giữa nguồn; nút toggle có thể bubble lên cha.
- Sau sửa: đo chiều cao đoạn đầy đủ theo line-height và số dòng, ResizeObserver đo lại khi đổi chiều rộng/hiện tab. Bài có media xem trước 3 dòng, text-only 5 dòng. Không cắt source; links, emoji, đoạn văn và renderText được giữ đầy đủ. Nút Xem thêm/Thu gọn có type=button, aria-expanded/controls, stopPropagation và semantic colors. Nội dung mới bắt đầu collapsed.
- maxLength chỉ là fallback khi layout chưa có (hidden/no DOM measurement), không phải giới hạn nội dung lưu. Component được dùng ở comments/details nên cùng hưởng đo dòng thật theo maxLines riêng của caller.

## Kiểm chứng

- 9 tests đạt: 6 ExpandableContent và 3 PostCommentSpotlight. Bao phủ overflow dưới 300 ký tự, expand/collapse, giữ URL/emoji/ngắt đoạn, nội dung ngắn không cần nút, resize/hidden→visible, đổi content, không bubble/submit, renderText không cắt.
- Browser local headless Chrome riêng, không dùng profile của Cha; chặn request ngoài localhost, dữ liệu ảnh SVG giả. Chiều rộng 390 và 1280: expand tăng chiều cao (486→876px, 641→909px trong harness), collapse trở lại; album 6 ảnh hiện 5 tile và +1; mở dialog viewer, Escape đóng; không pageerror.
- Ảnh local [mobile](local-390.png), [desktop](local-1280.png). Harness tạm đã dọn, không tạo route production. Đây là kiểm chứng component thật + CSS thật, chưa phải phiên đăng nhập feed production.
- tsgo riêng ExpandableContent + FacebookPostCard/dependencies + regression/Vite declarations đạt; build local thành công 3m06s (có cảnh báo chunk/circular chunk sẵn trong build, không lỗi build). Không tuyên bố đã chạy toàn bộ suite hoặc typecheck toàn repo.
- git diff --check đạt. Chờ Preview Cloudflare, chưa merge.

PR: https://github.com/MinhTriDiamond/funprofile-supabase/pull/210. Chưa merge; chờ Cha xem Preview.

## Sửa tiếp theo phản hồi Preview: toàn bộ thẻ trong một tầm nhìn

Cha xác nhận bản đầu mới gọn chữ nhưng ảnh dọc/album còn kéo dài quá màn hình. Bổ sung PostPreviewFrame đo chiều cao phần ngoài media của chính thẻ, trừ chỗ điều hướng (180px mobile/100px desktop) và giới hạn vùng media tối đa 520px. ResizeObserver/viewport resize đo lại. Khi cố ý mở rộng chữ/bình luận, giữ vùng media thay vì co nó để bù nội dung; bài có thể dài hơn sau thao tác này. Màn hình cực thấp/keyboard mở có mức media tối thiểu 96px nên không hứa mọi card luôn vừa mọi viewport.

CSS chỉ áp dụng gallery/player bên trong post preview, không áp dụng dialog ảnh/video portalled. Album có số hàng hữu hạn, tile bỏ aspect ratio ép chiều cao; ảnh giữ object-contain. Mixed-image dùng transform post để CDN không crop mất nguồn trước khi contain. Single/portrait/video group cùng chia một budget, controls vẫn có trong khung. Không sửa source/player/auth/live/replay.

Kiểm chứng: 12 unit/integration tests đạt (3 budget, 6 text, 3 spotlight); tsgo phần sửa + PostCard/MediaGrid/dependencies đạt. Local Chrome hồ sơ tạm, request chỉ localhost, 10 trường hợp 390/1280 × ảnh dọc đơn, 3/6 ảnh dọc, video dọc, 3 video. Trên viewport cao 900px, card fixture đầy đủ header/text/stats/actions: 719,58px mobile và 796,13px desktop; ảnh mở viewer được, không pageerror. Đây là fixture dùng component/CSS thật, không phải phiên đăng nhập production. Ảnh: compact-390-three.png, compact-390-video.png, compact-1280-three.png, compact-1280-video.png. Harness đã dọn.

Build sau chỉnh toàn thẻ: đạt 1m56s; git diff --check đạt. PR #210 vẫn chưa merge, không dùng Preview cũ để đánh giá bản media này.

## Merge theo xác nhận Preview

PR #210 đã squash merge lúc 01:51:22 UTC+8 ngày 13/12/2026 theo yêu cầu Cha, commit `e494e9e81a3b2bc5a9138c38b78a847d7eed44ef`; nhánh tính năng đã xóa. Preview head 8ea6d13 https://7616e634.funprofile-supabase.pages.dev đã Cloudflare SUCCESS/HTTP200, Cha kiểm tra và đồng ý. 12 tests/tsgo phần sửa/build đạt. Cloudflare tự build main; chưa tuyên bố production đã hoàn tất hoặc kiểm chứng phiên đăng nhập production.
