# Trang cá nhân nhấp nháy liên tục — preview

- Telegram Coordinator: Ái Vân xác nhận đã gửi lúc 19:45 KL 01/01/2027.
- Phạm vi: ổn định hiển thị trang cá nhân, phiên đăng nhập, công cụ ví/Web3, dữ liệu hồ sơ/Honor/bài đăng và cơ chế tự cập nhật bản mới.
- Nhánh: `fix/aivan-profile-flicker-20270101` từ `main` mới nhất.
- Quy tắc: làm trên preview trước; không merge/lên chính, không SQL production, không xoá user, không ký/gửi tiền khi Ái Vân chưa duyệt preview.
- Nguyên nhân kiểm tra: Web3 wrapper tháo/dựng lại khi chunk sẵn sàng hoặc đổi route; phiên đầu tiên đến muộn bị coi là đổi user; tự cập nhật có thể tải lại nhiều lần khi buildId/CDN chưa đồng bộ; quay lại profile xoá dữ liệu cũ rồi hiện skeleton.
