# Bản ghi live chưa liên kết — giữ24giờ rồi dọn

Cha đã duyệt và xác nhận gửi Telegram. Nhánh `fix/quangvu-unpublished-recording-retention`.

## Chính sách

Chỉ nhận recording ready của Live Input ánh xạ duy nhất tới config dự án. Không upload R2,không export MP4,không tạo bài/replay. Đợi ít nhất24giờ kể từ lần quan sát ready ổn định đầu tiên (có thể muộn hơn24giờ tính từ lúc kết thúc vì cần bằng chứng chắc chắn). Mục đã tồn tại trước triển khai cũng nhận đủ thời gian này,không xóa ngay theo created_at.

Chỉ xóa khi input chắc chắn offline,bản ghi ready/identity+generation không đổi,config còn đúngchủ,không có canonical/url/metadata references từ session/replay/posts/attachments/comments/profile cover/jobs hoặc creator_library. Session đang hoạt động hoặc phiên đãpublish chồng thời gian cũng chặn. Reference hoặc generation đổi thì reset24giờ. TrướcDELETE cóRPCarm kiểm lại24giờ/control/lease/thamchiếu; advisorylock và trigger chặn thêm UID đãretire vào8bảng liênquan, tránh gắn lại nguồn đangxóa. Thiếu dữ liệu/lỗi API/SQL giữlại. Mọi recording đãcó liênkết kểcả deleted rows vẫn được bảo vệ. RubyR2 đãphục hồi được giữnguyên.

Cloudflare có tùy chọn deleteRecordingAfterDays nhưng không dùng vì không kiểm tra được tham chiếu ứng dụng trước khi xóa. Tài liệu: https://developers.cloudflare.com/api/resources/stream/subresources/live_inputs/ ; recording ready sau kết thúc: https://developers.cloudflare.com/stream/stream-live/watch-live-stream/ .

## Vận hành

Migration thêm2bảng service-only(RLS,không policy cho authenticated),2RPC service-only: claimlease4phút và referenceprobe. Mặc định enabled=false/delete_enabled=false. Function cleanup-unpublished-recordings chỉ chấp nhận tokencron riêng qua SHA256 secret;không nhận anon JWT làm quyềnxóa. Mỗi lần tốiđa2config/2recording mỗi input,ưu tiên chưaquan sát/lâu chưakiểm;cursor quayvòng. Ngân sách90giây trước khi nhận thêm mục. Không đổi cron cũ hoặc archive đãđăng. Nếu có capability archive thủcông chưathu hồi thì dừng retention để tránhđụng nhau.

Chạy quan sát trước, kiểm chứng auth/RLS/reference/lease và inventory. Chỉ sau Preview/merge/deploy và kiểm chứng mới bậtdelete_enabled. Cron riêng mỗi10phút,không truyền token qua response/log/docs. Snapshot durable chỉ allowlist UID/input/timestamp/duration/fingerprint;không lưu streamkey haymetadata tùyý. DELETEreceipt lưuDB. Không sao lưu media lênR2 vì chínhsách người dùng yêu cầu bỏ recording chưađăng;hết24giờ xóa origin là không phục hồi được nếu không có bản riêng của chủ.

## Rollback

UPDATE public.unpublished_recording_retention_control SET enabled=false,delete_enabled=false WHERE id;
Dừng cron mới nếu cần;không sửa cron cũ. Chờlease hết tốiđa4phút;function còn kiểm control ngaytrướcDELETE. Giữ audit/checkpoint,không drop/reset bảng. Revert runtime bằngPR vàdeploy lại. Không thể phục hồi UID đãxóa;không giảvờ dựnglại bài đãđăng. Snapshot trướcđổi vàreceipt nằm localignored `.local-backups/unpublished-retention-2026-11-29/`.

## Kết quả

Chưa bật production; kết quả bổ sung sau cổng Preview và dryrun.
