# Ái Vân — hiệu năng fun.rich 01/01/2027

Ái Vân duyệt “lên chính luôn nhé” cho bản sửa hiệu năng lần này.

- Bao Lì Xì: polling dự phòng 15 giây → 60 giây; realtime/treo bao/nhận bao vẫn cập nhật ngay; cache ngắn cho escrow/tặng thẳng; không đặt trần số đợt, không đổi badge/list/pending/Bao của bé.
- Bundle: không preload Web3/Agora/HLS/charts/effects/Excel ở trang đầu; Web3 không-critical tải khi trình duyệt rảnh hoặc người dùng tương tác, route ví/admin vẫn tải ngay.
- Chọn người nhận ngẫu nhiên: lọc đủ điều kiện phía máy chủ, chỉ lấy đủ ứng viên; LoveHUB vẫn được cộng riêng.
- Database: migration `20270101110000_fun_rich_performance_indexes.sql` cần chạy Supabase production để index và `gift_eligible` trực tiếp có hiệu lực.
- Không đổi giao diện, eligibility, money flow, receipt/Honor; automatic escrow vẫn khóa; không ký/gửi tiền.
