# FUN Welcome — thiết kế thử nghiệm quyền chi

## Kết quả rà soát

Ở main b95846d, UnifiedGiftSendDialog dùng useSendToken. Trong src/hooks/useSendToken.ts, cả BNB (value) và token (calldata transfer) đều đi qua sendTransactionAsync của ví kết nối. Lớp chống gửi trùng 30 giây bảo vệ thao tác giao diện. Luồng này chưa có bộ thực thi quyền chi theo chiến dịch. API lumo-new-members chỉ đọc hồ sơ. Mã nguồn không xác định được loại tài khoản và khả năng ủy quyền của ví thực tế của Coordinator.

## Thiết kế sandbox đề xuất

Giữ ví hiện tại làm chủ quản. Thử một ví quỹ có chính sách chi có thể thu hồi, hỗ trợ BNB gốc và hai token. Chỉ chọn triển khai sau khi kiểm tra tài liệu, địa chỉ hợp đồng, chain ID và decimals. Người quản trị duyệt bộ dữ liệu cố định gồm campaign_id, user_id, ví nhận đã xác minh, chain ID, ba tài sản, số lượng, hạn dùng và mã đề xuất. Thay đổi bất kỳ trường nào phải duyệt lại. Backend xác minh quyền Admin và lưu bằng chứng duyệt. Tại điểm thực thi phải kiểm tra quyền còn hiệu lực, ràng buộc người nhận, các tài sản được phép, số lượng và ngân sách. Khóa thực thi chỉ có quyền giới hạn; chủ quỹ giữ quyền tạm dừng và thu hồi.

Khóa duy nhất theo chiến dịch và user_id cho mọi agent. Giữ chỗ hạn mức nguyên tử trước khi gửi, tính theo ngày UTC, tối đa 10 người. Gói dự kiến gồm 4 USDT, 200.000 Happy Camly Coin và 0,001 BNB. Kiểm tra đủ số dư và phí trước khi bắt đầu. Theo dõi từng tài sản bằng mã riêng, lưu hash và xác minh kết quả. Khi chưa biết kết quả, đối soát trước khi thử lại.

## Điều kiện nghiệm thu với tài sản thử

1. Không có phê duyệt hoặc thay ví nhận sau duyệt: từ chối.
2. Một phê duyệt hợp lệ: đúng ba tài sản tới đúng ví, đối soát từng khoản.
3. Hai agent gửi đồng thời cho cùng người: chỉ một gói. Hai yêu cầu tranh suất thứ mười: chỉ một yêu cầu được giữ suất.
4. Mất phản hồi sau khi phát giao dịch hoặc một khoản thất bại: chỉ xử lý phần còn thiếu sau đối soát.
5. Hết ngân sách, sai mạng, sai token hoặc thu hồi quyền trước khi phát giao dịch: chặn gửi mới. Kiểm tra cả đường gọi trực tiếp vào bộ thực thi.
6. Chỉ xem xét nạp ngân sách thật sau khi chứng minh các điều kiện trên bằng giao dịch testnet. Chưa chọn sản phẩm ví hoặc triển khai hợp đồng.
