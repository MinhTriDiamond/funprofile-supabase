# Bản ghi live chưa liên kết — giữ 24 giờ rồi dọn

Cha đã duyệt chính sách, xác nhận gửi Telegram và xác nhận Preview hiển thị bình thường.

## Chính sách

Chỉ nhận recording `ready` của Live Input ánh xạ duy nhất tới config dự án. Không upload R2, không export MP4, không tạo bài/replay. Đợi ít nhất 24 giờ kể từ lần quan sát `ready` ổn định đầu tiên. Việc xác minh và quét luân phiên có thể khiến thời điểm xóa muộn hơn 24 giờ từ lúc kết thúc. Bản ghi có sẵn trước triển khai cũng nhận đủ thời gian này.

Chỉ xóa khi input chắc chắn offline; bản ghi giữ nguyên identity/generation; config còn đúng chủ; không có tham chiếu từ session, replay, posts, attachments, comments, profile cover, processing jobs hoặc creator_library. Phiên đang hoạt động hoặc phiên đã publish chồng thời gian cũng chặn. Reference hoặc generation đổi thì tính lại 24 giờ. Thiếu dữ liệu hoặc lỗi API/SQL thì giữ lại. Các liên kết ở hàng đã soft-delete cũng được bảo vệ. Ruby đã phục hồi trên R2 được giữ nguyên.

Trước DELETE có RPC kiểm lại thời gian, control, lease và tham chiếu. Advisory lock cùng trigger chặn gắn UID đã bắt đầu retire vào tám bảng liên quan. Thao tác DELETE mơ hồ, chưa có receipt, được giữ cho operator đối soát; không tự thử lại.

Cloudflare có `deleteRecordingAfterDays` nhưng không dùng vì tùy chọn này không kiểm tra tham chiếu ứng dụng. Nguồn tham khảo: [Live Inputs API](https://developers.cloudflare.com/api/resources/stream/subresources/live_inputs/) và [trạng thái recording sau khi live kết thúc](https://developers.cloudflare.com/stream/stream-live/watch-live-stream/).

## Triển khai và kiểm chứng

- PR [#109](https://github.com/MinhTriDiamond/funprofile-supabase/pull/109) merge `59b3208`; nhánh runtime đã xóa. Preview đúng head `ce2e247`: https://ae4c8f61.funprofile-supabase.pages.dev . Cha xác nhận hiển thị bình thường; HTTP HTML và 13 JS/CSS đều 200. Công cụ Chrome lỗi `cgWindowNotFound`, IAB host unavailable; không nhận đã tự xem giao diện.
- 788 test offline đạt, 30 skip; bốn test policy, PostgreSQL fixture OFF/24h/reference/job/lease/tombstone/RLS đạt. Typecheck `tsgo`, Deno check và build 25,58 giây đạt. Self-review tác giả, không có review độc lập.
- Migration duy nhất `20261129000100` được áp dụng trong transaction và ghi history. Hai bảng service-only với RLS, không policy cho authenticated; ba RPC service-only và một trigger function. Control khởi tạo OFF/OFF. Guard production trong transaction rollback xác nhận OFF, lease độc quyền, Ruby có tham chiếu thư viện, RLS và ACL đạt.
- Function `cleanup-unpublished-recordings` triển khai từ main. Tải lại bundle: cả bảy file khớp nguồn. Token cron riêng được xác minh SHA256; request thiếu/sai token trả 401; token đúng khi OFF trả `disabled_or_busy`. Không nhận anon JWT thay cho quyền dọn.
- Bật quan sát với `delete_enabled=false`, chạy hết vòng 25 config. Một recording được nhận diện `referenced`; không có recording chưa liên kết đủ điều kiện. Input không chắc chắn offline được bỏ qua. Không arm hoặc xóa video.
- Đã bật `enabled=true`, `delete_enabled=true` lúc **01:04:45 ngày 29/11/2026, giờ Kuala Lumpur**. Cron mới job 92, `unpublished-recording-retention-every-10min`, lịch `*/10 * * * *`, active. Chạy chính lệnh cron qua pg_net: request 414084 trả 200, không timeout, `deleteEnabled=true`. Chưa có thao tác DELETE production vì chưa có mục đủ điều kiện; không rút ngắn thời gian để thử xóa.
- Mỗi lượt tối đa hai config, hai recording mỗi input; cursor quay vòng, ưu tiên mục chưa quan sát/lâu chưa kiểm. Không nhận thêm mục khi đã dùng 90 giây; lease bốn phút. Nếu capability archive thủ công còn tồn tại thì retention tạm dừng.
- Đối chiếu 13 cron cũ: lịch, active và command fingerprint giữ nguyên; trigger cũ giữ nguyên, chỉ thêm tám guard mới. Ruby library còn nguyên. Không sửa hàng đợi tối ưu feed/webcam, input/key hoặc archive đã đăng.
- Snapshot trước DELETE chỉ giữ allowlist UID/input/timestamp/duration/fingerprint và receipt, không giữ stream key hoặc metadata tùy ý. Không sao lưu media sang R2 theo chính sách đã duyệt: xóa origin sau thời gian giữ là không phục hồi được nếu chủ không có bản riêng.

Token thô chỉ ở cấu hình cron mới; hash ở secret function. Không đưa token vào response/log/docs/Git. Các file token, env và SQL schedule tạm ở local đã xóa sau khi xác minh cron.

## Snapshot và rollback

Raw snapshot/logs/SQL/receipts nằm ngoài Git trong `.local-backups/unpublished-retention-2026-11-29/`: `pre-rollout.json`, `inventory.json`, `apply.json`, `production-guards.json`, `source-audit.json`, `smoke.json`, `cycle.json`, `enable.json`, `cron-dispatch.json`, `cron-response.json`, `final-audit.json`, `final-status.json`.

Để dừng admission và xóa mới:

```sql
UPDATE public.unpublished_recording_retention_control
SET enabled=false, delete_enabled=false WHERE id;
SELECT cron.unschedule('unpublished-recording-retention-every-10min');
```

Không sửa cron cũ. Function kiểm control ngay trước arm/DELETE; thao tác đã gửi tới provider không thể thu hồi. Giữ audit/checkpoint/tombstone, không reset hoặc drop bảng. Revert runtime bằng PR và deploy lại nếu cần. Không thể phục hồi UID đã xóa; không tự dựng bài mới thay thế. Muốn xử lý receipt mơ hồ phải đối chiếu provider trước; không bỏ tombstone để cho phép gắn lại UID mất nguồn.
