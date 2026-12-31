# 2027-01-01 · Ái Vân + Angel Muse — cô lập lỗi Bao Lì Xì, chống sập toàn trang

- Sự cố: sau PR #453, fun.rich hiện màn hình “An error occurred” toàn trang.
- Giữ nguyên: bao chính giữa thanh trên, hình Bao Lì Xì mới, nút Nhận tiền lì xì phát sáng.
- Thêm hàng rào cô lập riêng cho bao giữa thanh trên, banner trang chủ và trang Bao Lì Xì; lỗi của Bao Lì Xì chỉ thay đúng vùng đó, phần còn lại vẫn chạy.
- Phiên bản rõ: một mã build duy nhất trong bundle, meta HTML, `window.__FUN_BUILD_ID__`, `/version.json` no-store và màn hình lỗi; service worker kill-switch v6.
- Kiểm tra trước merge: CI build production, test cô lập lỗi + boot guard, smoke runtime trên `dist` (trang chủ, entry JS, version.json khớp meta, route Bao Lì Xì).
- Ái Vân test sau deploy: mở fun.rich, bao ở chính giữa, bấm xem đợt và nút Nhận tiền lì xì; nếu Bao Lì Xì lỗi thì chỉ vùng bao hiện nút mở lại, trang chủ không sập.
- Lọc trùng hiển thị: cùng người tặng + số tiền + phạm vi + lời chúc chỉ hiện một đợt; badge đếm sau lọc; không xoá dữ liệu thật.
