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

Bổ sung khẩn 21:38-21:41 KL:
- Ô Số người nhận nhập được rõ ràng trên điện thoại; nhập số rồi chọn ngẫu nhiên đủ user có ví, hoặc tick tay tự đồng bộ số.
- Lời chúc tối đa 500 ký tự, chuẩn hóa giống backend trước metadata hash.
- Chia ngẫu nhiên mọi bao trong khoảng 50%-150% trung bình, bao cuối không lệch.
- Chặn ô tiền nhập sai và bao 0 khi tặng trực tiếp.

Bổ sung khẩn 21:42 KL:
- Chọn đủ 5 người nhưng form phủ tối, Xác nhận mờ: cho token còn lại bằng 0, nút Xác nhận luôn sáng/bấm được và báo lỗi rõ nếu thiếu.
- Hộp MetaMask không kẹt: cuộn trong thẻ, bấm nền tối để đóng khi chưa ký, z-index cao và safe-area mobile.

Bổ sung rà soát 3 luồng ưu tiên:
- Claim allocated chưa nhận vẫn hiện để tiếp tục mở; chỉ claimed/recorded mới ẩn.
- LoveHUB kiểm tra cả username và username_normalized; danh sách tự làm mới 30 giây, lấy 150 đợt.
- Trước khi xin voucher kiểm tra MetaMask, ví liên kết và BNB để không giữ bao oan.
- Giao dịch claim cũ phải kiểm tra receipt + sự kiện Claimed trước khi ghi biên nhận/báo thành công.
- Bao của chính người tặng nút mở bị khóa.
