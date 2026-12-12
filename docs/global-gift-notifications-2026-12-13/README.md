# Nhận Gift Card toàn ứng dụng

## Nguyên nhân từ mã nguồn

`App.tsx` đã mount `DonationReceivedNotification` ở cấp toàn ứng dụng. Tuy nhiên callback enqueue cũ giữ phiên bản `tryShowNext` từ render đầu, khi userId có thể chưa tải xong. Vì vậy quà có thể bị lấy khỏi hàng đợi nhưng không được mở. Listener cũ chỉ nghe INSERT, bỏ sót cập nhật pending → confirmed. Tải bù chỉ chạy khi mount/đăng nhập.

Đây là kết luận từ mã nguồn và kiểm thử tái hiện; chưa truy vết dữ liệu production của giao dịch trong ảnh.

## Thay đổi

- Queue, callback và tác vụ bất đồng bộ thuộc từng phiên userId; hủy kết quả cũ khi đổi tài khoản/đăng xuất.
- Nghe INSERT/UPDATE; chỉ nhận quà confirmed, đúng người nhận, chưa xem, có sender nội bộ.
- Tải bù lúc đăng nhập, realtime SUBSCRIBED, focus, online, quay lại tab và mỗi 30 giây khi tab hiện.
- Tải tối đa 100 quà mới nhất trong 7 ngày; xếp theo thời gian trong đợt tải. Không tự mở toàn bộ lịch sử cũ.
- Chống lặp giữa realtime/tải bù bằng ID; lưu các ID đã đóng theo tài khoản, tiếp tục đọc khóa cũ.
- Chuyển sang quà kế tiếp sau khi đóng, không chờ request đánh dấu đã xem. Không hiển thị modal mới khi tab ẩn.
- Giữ hiệu ứng tối đa 8 giây. Không đổi logic chuyển token, schema hay backend.

## Kiểm chứng

15 kiểm thử: đăng nhập tải chậm, pending → confirmed, queue/dedupe, reconnect/visibility/focus/online, đổi tài khoản khi profile đang tải, lọc quà không hợp lệ, lưu đã xem và dọn timer; kèm lifecycle confetti và định dạng số tiền hiện có.

Typecheck bằng tsgo cho component/test và các dependency; production build. Kết quả và URL Preview được ghi trong hộp thư Quang Vũ.

Preview thủ công: đăng nhập ở Feed, nhận quà nội bộ đã xác nhận; card xuất hiện mà không mở Wallet. Đóng card, chuyển trang/reload không lặp; kiểm tra hai quà liên tiếp và đổi tài khoản. Không tạo chuyển tiền thật chỉ để kiểm thử tự động.

Giới hạn: kiểm thử tự động mock Supabase, chưa xác nhận delivery realtime trên tài khoản production; không bảo đảm exactly-once giữa nhiều thiết bị đồng thời. Nếu cần khôi phục, revert PR frontend này; không có migration để rollback.
