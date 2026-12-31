# Ái Vân — sửa dữ liệu/hiển thị tài khoản user

### Đang làm 21:13 KL 31/12/2026 — nhiều user lỗi hình ảnh, username sai
- Ái Vân báo nhiều tài khoản user vẫn lỗi, không hiển thị hình ảnh, username sai; yêu cầu kiểm tra và sửa lại, đưa lên chính.
- Phạm vi: rà profiles/public_profiles/auth metadata/username_history/avatar_url/cover; đếm lỗi trước/sau; khôi phục fill-blank an toàn, không ghi đè dữ liệu đúng; sửa fallback hiển thị avatar; không xoá tài khoản.
- Nhánh: fix/aivan-profile-data-display-repair.
- Ghi chú truy cập: Supabase Management API của Muse trả 401 JWT could not be decoded tại thời điểm rà soát, nên migration ghi audit before/after để chạy production và đọc số thật sau khi chạy; không bịa số hiện tại.
