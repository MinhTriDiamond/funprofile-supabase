# Dọn thủ công 5 recording Stream — 11/12/2026

Cha đã báo Telegram, cho phép xóa đúng 5 UID trong result.json, sau đó chỉ thị rõ không cần sao lưu và xác nhận xóa vĩnh viễn ngay trước thao tác. Chỉ thị trực tiếp này thay yêu cầu backup của quy trình cho riêng 5 video này. Không tạo backup; không có thao tác khôi phục qua dashboard.

## Kiểm tra trước

SELECT production lúc 07:10 UTC (precheck.json): 4 UID không có liên kết trong sessions/replays/posts/library; UID f763 có 1 session chưa Go Live, không post/replay/library theo điều tra trước đó. Số liệu bốn nhóm không thay thế toàn bộ guard tự động. Xóa thủ công theo UID do Cha chỉ định, không chạy cron cleanup và không cập nhật tombstone DB.

HEAD MP4 chuẩn UID 059b từng trả 404, không chứng minh video đã mất. Trước khi xóa, dashboard vẫn hiển thị Ready và đúng tên/UID từng mục.

## Kết quả

Đã thao tác Settings → Delete Video → nhập đúng tên → Delete, lần lượt 5 video:

| Ngày UTC | UID | Kết quả |
|---|---|---|
| 10/12 03:00 | 059b201aebab0f2cb6ed22538cb82983 | Đã xóa |
| 09/12 22:05 | c4bde9dc3664814b7b614ed229386144 | Đã xóa |
| 08/12 13:38, 16 giây | f763c6d1bef6353d9a9479307ae90f03 | Đã xóa |
| 07/12 04:08 | fc1abd929a839826721d4b3cb3982234 | Đã xóa |
| 05/12 11:53 | 7f89459ecc124ba9c96e2081ab960395 | Đã xóa |

Mỗi thao tác hoàn tất đều quay về danh sách và UID tương ứng biến mất. Danh sách mới nhất cuối cùng không còn cả 5 UID; dashboard hiển thị 466 video / 389 phút. Không quy toàn bộ chênh lệch tổng quota cho lần dọn này vì tác vụ nền đang đồng thời chạy.

Không xóa Live Input, không thao tác video khác, không sửa runtime/DB/cron/Edge Function. Hồ sơ chỉ ghi audit, không cần test/build ứng dụng. git diff --check đạt. Chưa merge hồ sơ.
