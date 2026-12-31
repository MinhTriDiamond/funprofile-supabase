# Rà soát hoàn thiện Bao Lì Xì + ảnh/username — 31/12/2026 21:34 KL

Ái Vân dặn kiểm tra chỗ chưa hoàn thiện và làm luôn, đưa lên chính, không đợi duyệt. LoveHUB giữ treo bao để thành viên tự mở nhận.

Phạm vi đợt này, tránh trùng sửa mờ mobile và xoá đợt mẫu đang chạy:
- LoveHUB tối đa 35 bao theo đúng 35 thành viên.
- Avatar người nhận và người tặng có no-referrer + dự phòng khi ảnh lỗi.
- Danh sách bao hiện hạn nhận.
- Không ghi status cancelled không có trong schema escrow khi xoá ô của người tạo; xoá ô không huỷ tiền đang giữ.
- Khóa bảng audit khôi phục hồ sơ bằng RLS + revoke anon/authenticated.

Blocker thật còn lại:
- Escrow Trang chủ/LoveHUB chưa deploy/cấu hình/test nhỏ nên tiền thật chưa bật.
- Migration khôi phục username/ảnh chưa chạy production; kết nối Supabase của Muse trả 401 JWT could not be decoded.
