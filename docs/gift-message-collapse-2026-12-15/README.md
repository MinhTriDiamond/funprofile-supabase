# Thu gọn lời chúc Gift Card — 15/12/2026

Nhánh `fix/quang-vu-gift-message-collapse`, từ main `05e85ec`.

## Thay đổi

- Biên nhận nhận quà, gửi quà và GiftCelebrationModal dùng CollapsibleGiftMessage. Mặc định 4 dòng, 3 dòng khi viewport thấp hơn720px; đo line-height/chiều cao nội dung thực tế, cập nhật khi resize.
- Chỉ hiện Show more…/Show less (VI: Xem thêm…/Thu gọn) khi lời chúc vượt số dòng. Giữ nguyên toàn bộ text, xuống dòng, chữ đậm/nghiêng; HTML vẫn được escape bởi GiftMessageContent hiện có. Không cắt chuỗi hoặc sửa DB.
- Toggle dùng button có aria-expanded/controls và không bubble. Đổi nội dung/biên nhận hoặc mở lại card sẽ thu gọn. Nội dung ngắn không có nút thừa.
- Card vẫn cuộn được trên màn hình thấp. Mở rộng là chủ động xem toàn văn, có thể cần cuộn xuống để thấy thông tin phía dưới; thẻ theo chủ đề có thêm vùng tùy chỉnh nên không cam kết tất cả nằm trong một viewport.
- Khi lưu ảnh ở thẻ gửi/theo chủ đề, chỉ mở toàn văn ở clone html2canvas và ẩn nút toggle. Ảnh xuất có cả lời chúc và thông tin, không làm thay đổi trạng thái thẻ đang xem.
- Không đổi bộ soạn lời chúc, Feed, bước confirm, số tiền, địa chỉ ví, ngày giờ, TX Hash, trạng thái, chuyển tiền hoặc backend.

## Kiểm chứng

- 16 tests/4 files đạt: đo dòng/resize, toggle, short message, reset, formatting/XSS, ngày giờ/TX Hash của thẻ nhận/gửi, reopen, clone toàn văn và thao tác Save Image.
- tsgo cho source/test thay đổi + ba loại Gift Card/dependencies đạt; git diff --check đạt.
- Chrome headless riêng, muted audio, chặn request ngoài localhost. 18 trường hợp: received/sent/theme × short/long × 320x667,390x844,1280x900. Không tràn ngang/pageerror. Text mở rộng giữ nguyên; hash truy cập được bằng cuộn. Lời dài thu từ998–1886px xuống khoảng66–91px. TX Hash thẻ nhận/gửi hiển thị ngay ở tất cả các viewport đã thử; thẻ chủ đề ở viewport nhỏ có trường hợp vẫn cần cuộn (cả short và long).
- Save Image thật ở390px xuất PNG780x3402, gồm toàn văn; thẻ gốc vẫn collapsed. Dữ liệu giả, không chuyển tiền hoặc đọc tài khoản thật. `browser-results.json` và screenshots kèm theo. Screenshot lấy sau thao tác mở/thu gọn và cuộn tới hash nên vị trí scroll có thể khác lúc mở lần đầu.
- Cloudflare Preview từ check-run sau push; chưa merge. Cần Cha thử gift card thật với lời chúc dài và bấm Xem thêm/Thu gọn trước merge.

## Khôi phục

PR revert frontend. Không có migration/secrets/Edge Function cần khôi phục; nội dung gốc trong DB không thay đổi.

## Kết quả sau merge

Cha duyệt, PR #231 đã merge vào main `b49f38f`; nhánh tính năng đã xóa. Cloudflare production SUCCESS: https://46a36064.funprofile-supabase.pages.dev . HTML công khai fun.rich có cùng entry `/assets/index-D5WK2Rrd.js` với deployment. Chưa thử tương tác biên nhận/tài khoản thật trên production. Các mục “chưa merge” ở trên ghi thời điểm bàn giao Preview.
