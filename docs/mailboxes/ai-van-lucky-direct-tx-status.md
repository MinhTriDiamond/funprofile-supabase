# FUN Lucky Envelope — trạng thái giao dịch trực tiếp

- 31/12/2026 21:55 KL: Ái Vân duyệt giao dịch 1/5 trị giá 2.000 CAMLY, giao dịch đầu thành công nhưng trang đơ/timeout, không hiện mã và không tự tiếp tục 4 giao dịch còn lại.
- Phạm vi sửa: lưu mã giao dịch ngay khi phát; MetaMask chưa trả mã thì tự tìm Transfer trên BSC; timeout vẫn kiểm tra receipt theo mã cũ; hiện Đang xác nhận/Xem giao dịch; khóa gửi lại tới khi rõ thành công/thất bại; tự tiếp tục các giao dịch sau; ghi biên nhận sau receipt thành công.
- Nhánh: `fix/aivan-lucky-direct-tx-status`, từ `main` mới nhất. Ái Vân đã cho đưa lên chính ngay trong đợt hoàn thiện này.
- Bổ sung làm mượt: ghi biên nhận chạy nền, không chặn ký giao dịch sau; khoản đã ghi biên nhận không ghi lại; cuối luồng chờ đủ biên nhận mới báo hoàn tất.
- Cứu khoản đầu ở bản cũ: trước khi ký, quét Transfer gần đây trên BSC khớp ví tặng/người nhận/số tiền để nhận diện giao dịch đã thành công và không gửi lại.
