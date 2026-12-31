# 2027-01-01 · Ái Vân + Angel Muse — cô lập lỗi Bao Lì Xì, chống sập toàn trang

- Sự cố: sau PR #453, fun.rich hiện màn hình “An error occurred” toàn trang.
- Giữ nguyên: bao chính giữa thanh trên, hình Bao Lì Xì mới, nút Nhận tiền lì xì phát sáng.
- Thêm hàng rào cô lập riêng cho bao giữa thanh trên, banner trang chủ và trang Bao Lì Xì; lỗi của Bao Lì Xì chỉ thay đúng vùng đó, phần còn lại vẫn chạy.
- Phiên bản rõ: một mã build duy nhất trong bundle, meta HTML, `window.__FUN_BUILD_ID__`, `/version.json` no-store và màn hình lỗi; service worker kill-switch v6.
- Kiểm tra trước merge: CI build production, test cô lập lỗi + boot guard, smoke runtime trên `dist` (trang chủ, entry JS, version.json khớp meta, route Bao Lì Xì).
- Ái Vân test sau deploy: mở fun.rich, bao ở chính giữa, bấm xem đợt và nút Nhận tiền lì xì; nếu Bao Lì Xì lỗi thì chỉ vùng bao hiện nút mở lại, trang chủ không sập.
- Lọc trùng hiển thị: cùng người tặng + số tiền + phạm vi + lời chúc chỉ hiện một đợt; badge đếm sau lọc; không xoá dữ liệu thật.
- Thông báo duyệt: bấm Nhận tiền lì xì ghi yêu cầu, insert notification cho người tặng và kiểm chứng id; thông báo có chữ/icon/đường dẫn thẳng tới xác nhận MetaMask. Danh sách chờ duyệt hiện rõ trên thẻ bao và đầu danh sách đợt. Hình mở bao mới image-a7546fd3.png nguyên khung 1671x941, Phát lì xì phát sáng.
- Hình mới nhất telegram-cloud-photo-size-5-6174502469031892243-w.jpg nguyên khung 1672x941 thay hình trước; vùng Phát lì xì phát sáng khớp nút vàng trong hình.
