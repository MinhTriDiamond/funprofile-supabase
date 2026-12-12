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
