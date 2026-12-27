# Tích hợp LUMO với API thành viên mới

Edge Function `lumo-new-members` đọc hồ sơ đang hoạt động, loại tài khoản bị cấm, bị hạn chế và tài khoản thử nghiệm. API trả bốn trường `user_id`, `username`, `display_name` và `registered_at`. Thời điểm lấy từ `profiles.created_at`. Hàm dùng khóa riêng để xác thực trước khi truy vấn.

## Gọi từ backend LUMO

Đặt cùng một giá trị bí mật trong Supabase Edge Function Secrets và kho bí mật của backend LUMO, với tên `LUMO_NEW_MEMBERS_KEY`. Dùng URL của dự án Supabase mà quản trị viên xác nhận.

```sh
curl --get "${FUN_RICH_SUPABASE_URL}/functions/v1/lumo-new-members" \
  -H "Authorization: Bearer ${LUMO_NEW_MEMBERS_KEY}" \
  --data-urlencode 'since=2026-12-27T00:00:00Z' \
  --data-urlencode 'until=2026-12-28T00:00:00Z' \
  --data-urlencode 'limit=50'
```

Khoảng thời gian gồm `since` và loại `until`, tối đa 7 ngày. API trả `members` và `next_cursor`. Nếu có con trỏ, giữ nguyên khoảng thời gian và gửi thêm hai tham số `after_time`, `after_id` từ con trỏ. Dùng mã hóa URL cho cả hai trường và giữ nguyên chuỗi thời gian do API trả về.

LUMO có thể đọc mỗi 15 phút và đọc chồng một phần khoảng trước để nhận hồ sơ xuất hiện muộn. Lưu đề xuất với khóa duy nhất `(campaign_id, user_id)`. Chỉ lưu tiến độ sau khi ghi xong đề xuất của trang. Người phụ trách duyệt và gửi trong FUN Rich, sau đó ghi mã giao dịch vào đề xuất. Trạng thái hồ sơ có thể thay đổi sau khi đọc, nên kiểm tra lại người nhận tại lúc duyệt.

## Kiểm chứng và triển khai

Đã chạy Deno typecheck và kiểm thử với PostgREST giả lập, gồm xác thực, tham số lỗi, danh sách trường và phân trang khi hai hồ sơ trùng thời điểm. Đã kiểm thử trên Supabase LUMO bằng Edge Function riêng và bảng ba hồ sơ giả. Thiếu khóa và khóa sai đều trả HTTP 401. Khóa đúng trả HTTP 200 cho cả hai trang, chỉ trả bốn trường, giữ thứ tự qua hai hồ sơ trùng thời điểm và loại hồ sơ bị cấm. Bài thử chưa bao gồm backend LUMO tạo đề xuất hoặc gửi quà.

Trước khi triển khai production, xác nhận quyền truy cập với Ban quản trị, kiểm thử endpoint trên Supabase thử nghiệm và xác minh giới hạn tốc độ. Endpoint giới hạn 100 bản ghi mỗi trang và chia sẻ hạn mức 30 yêu cầu hợp lệ mỗi phút cho khóa LUMO. Khi nhận HTTP 429, LUMO đợi theo Retry-After rồi thử lại với cùng con trỏ. Sau triển khai, kiểm tra khóa sai trả 401 và khóa đúng chỉ trả bốn trường được duyệt. Để ngừng tích hợp, xóa secret tương ứng và gỡ Edge Function nếu cần.
