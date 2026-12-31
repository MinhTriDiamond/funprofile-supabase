# Fun.rich vẫn báo lỗi sau PR #467 — 01/01/2027

Ái Vân báo máy tính và điện thoại vẫn hiện An error occurred. Production version.json lúc kiểm tra là build 20261231190419, tức PR #467 đã deploy; tab cũ vẫn có thể giữ bundle trước đó.

- Cô lập lỗi từng vùng trang chủ: navbar, hai sidebar, composer, LoveHub, live, stories, banner nhắc, từng bài đăng, bottom nav, toast và hộp hướng dẫn.
- Cô lập kiểm tra bản mới, overlay đăng nhập và khôi phục giao dịch chờ; một vùng lỗi không kéo sập toàn bộ fun.rich.
- Đọc/ghi localStorage ở Feed có dự phòng khi trình duyệt chặn lưu trữ.
- Số tiền raw Bao Lì Xì dùng bộ chuyển BigInt an toàn; dữ liệu thiếu/sai định dạng không làm sập màn chờ duyệt.
- Giữ nguyên luồng tiền, quyền mở bao, badge/danh sách và các sửa Bao Lì Xì trước đó.
