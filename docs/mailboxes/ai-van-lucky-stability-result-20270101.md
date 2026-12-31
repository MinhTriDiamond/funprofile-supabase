# Kết quả ổn định fun.rich — 01/01/2027

PR #454 đã merge vào main, commit 5f58f4c8fefc15d511a59aadfcfa7d94b6d493b2.
Cloudflare Pages preview của head cuối thành công trước merge; production deploy từ main cần Ái Vân xác nhận trên màn hình thật.

Đã lên chính:
- Cô lập lỗi Bao Lì Xì: bao navbar, banner trang chủ, trang Bao Lì Xì lỗi riêng không sập toàn trang.
- Bao chính giữa thanh trên, badge đếm sau lọc trùng.
- Hình mở bao mới nhất nguyên khung 1672x941, Phát lì xì phát sáng khớp nút vàng.
- Mở bao tự chọn đợt còn bao để nút Nhận tiền lì xì hiện ngay.
- Bấm nhận: ghi yêu cầu, gửi và kiểm chứng thông báo cho người tặng; thông báo bấm thẳng tới xác nhận MetaMask.
- Danh sách chờ duyệt hiện rõ trên thẻ bao và đầu danh sách đợt.
- Lọc đợt trùng cùng user/số tiền/phạm vi/lời chúc chỉ hiện 1, không xóa dữ liệu thật.
- Build version rõ ở meta/window/version.json no-store, SW kill-switch v6, kiểm tra premerge/smoke.

Chưa xác nhận: màn hình thật của Ái Vân sau production deploy; giao dịch tiền thật nhỏ đầu tiên; CI workflow chưa vào repo vì GitHub App thiếu quyền workflows.
