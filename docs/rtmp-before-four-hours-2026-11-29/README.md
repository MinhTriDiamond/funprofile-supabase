# RTMP kết thúc trước giới hạn xuất MP4

Quang Vũ đã duyệt và gửi Telegram ngày 29/11/2026. Nhánh `fix/quangvu-rtmp-before-four-hours`.

## Thay đổi

- RTMP tối đa 230 phút (3 giờ 50 phút), webcam giữ 120 phút. Cảnh báo thêm mốc còn 20 phút để nhắc ở khoảng 3:30; tiếp tục mốc 10/5/1 phút.
- Đồng hồ RTMP lấy mốc sớm nhất của nguồn kết nối, thời gian live công khai và `created` của đúng video/Live Input Cloudflare. Giữ deadline sớm nhất trong `auto_end_at` hiện có; reconnect hoặc provider đọc lỗi không gia hạn deadline.
- Duration watchdog quét RTMP cả khi chưa bấm công khai hoặc đã đóng tab, theo lần kiểm tra nguồn cũ nhất; đọc provider theo nhóm 5, tối đa 50 phiên mặc định (100 tối đa). Phiên đã đến deadline không cần chờ đọc provider để gửi lệnh kết thúc. Lỗi một lần kết thúc không chặn các phiên khác.
- Grace watchdog có trần 230 phút, kể cả cấu hình env cũ đang là 4 giờ; dùng cả deadline đã lưu.
- Cloudflare PUT `enabled:false` phải trả đúng `result.enabled:false`, không tự lấy lại giá trị request làm bằng chứng. Lệnh này có timeout 5 giây.
- Khi ngắt do giới hạn mà provider không xác nhận: không chốt ended thành công, giữ fenced ending claim để grace watchdog retry sau lease 3 phút. Không xóa nguồn.
- Chặn arm input khi phiên khác đang ending; với phiên vừa chạm giới hạn, chờ bản ghi cũ hết trạng thái đang phát trước khi mở lại (cửa sổ kiểm 10 phút). Go-live từ chối nguồn đã hết hạn.
- Luồng archive MP4 → R2 → xác minh → publish → dọn Stream giữ nguyên.

## Giới hạn phải kiểm chứng trước bật production

Đệm 10 phút giảm rủi ro trễ cron/provider; không thể bảo đảm ngắt trước 4 giờ nếu cron ngừng hoặc API Cloudflare hỏng kéo dài. Cần xác minh lịch cron production mỗi phút và tình trạng run, độ trễ thực tế của `enabled:false`, việc OBS reconnect không ghép vào bản ghi cũ, và R2/archive sau ngắt trên phiên canary riêng. Không thay đổi/xóa bản ghi dài đã có.

Không cần VPS hay Mac thường trực cho phương án này. Giới hạn Cloudflare: https://developers.cloudflare.com/stream/viewing-videos/download-videos/. API disable: https://developers.cloudflare.com/stream/stream-live/start-stream-live/.

## Kiểm chứng local

- Vitest toàn repo: 118 files, 797 tests pass, 30 skip (827 tổng); các kiểm tra REST cần chạy với network. Một số test React có stderr DOMException nhưng suite pass.
- `tsgo --noEmit`: đạt.
- Build Vite: đạt (cảnh báo kích thước bundle hiện hữu).
- `deno check` 4 entry watchdog/go-live/status/grace: đạt.
- Check thêm create-session gặp lỗi type hiện hữu tại `_shared/streamKeyCrypto.ts:44` (Uint8Array/BufferSource); file này không đổi. Không coi toàn bộ Deno graph là đã pass.

## Trạng thái triển khai

Ngày 30/11/2026: Cha đã xác nhận Preview `https://fc10e8a9.funprofile-supabase.pages.dev` của commit `0f23615` hiển thị bình thường. PR #117: https://github.com/MinhTriDiamond/funprofile-supabase/pull/117. Chưa merge, chưa deploy, chưa xác minh cron hoặc canary production. Backup nguồn functions đang lưu tại `.local-backups/rtmp-before-four-hours-2026-11-29/before-deploy/`. Truy vấn audit Management API đang trả HTTP 403: tài khoản hiện tại không có quyền truy cập endpoint database/query; không bỏ qua kiểm tra quyền.

## Rollback

Trước deploy: lưu nguồn từng function bị ảnh hưởng và metadata phiên/cron, kiểm phiên đang live để không thử ngắt nhầm. Sau Preview, triển khai các entry có dùng helper sửa đổi: duration/grace watchdog, status, go-live, create/end RTMP; các entry gọi end helper khác phải được rà dependency và triển khai nhất quán. Nếu lỗi: deploy lại từng function từ backup, revert PR qua nhánh mới; `auto_end_at` đã rút ngắn cần snapshot/restore có điều kiện cho đúng phiên chưa kết thúc. Không bật lại input cho phiên đã kết thúc, không tự phục hồi OBS broadcast.

## Audit quyền hạn và bước tiếp theo

File `audit-cron.sql` chỉ đọc lịch cron, 20 lần chạy gần nhất và metadata phiên RTMP còn mở; không chọn command cron hoặc auth headers. Đã đề nghị Coordinator chạy trong SQL Editor bằng tài khoản có quyền và gửi kết quả. Snapshot cũ ngày 29/11 ghi nhận job 31 (duration) và 41 (grace) chạy mỗi phút, active; snapshot cũ không thay cho kiểm tra tình trạng hiện tại.

Sau khi có kết quả: kiểm endpoint cron trỏ đúng production bằng người có quyền (không gửi nội dung credential), lưu snapshot các phiên trước rollout; dùng phiên thử riêng để xác minh ngắt, chờ VOD và kiểm R2. Không thử ngắt phiên thật của người dùng để thay thế canary.

## Audit trực tiếp ngày 30/11

Cha mở dashboard production và ủy quyền bé thao tác tiếp. Đã chạy SELECT qua SQL Editor: cron 31/41 bật mỗi phút, endpoint đúng project; 10 lần gần nhất succeeded; phản hồi JSON nhận diện duration/grace có HTTP 200, không timeout. Không có phiên RTMP mở trong các trạng thái live/source_connected/ready_to_go_live/disconnect_grace/reconnecting/ending. Chi tiết `production-audit-2026-11-30.json`. Hạn chế quyền CLI đã được giải quyết cho bước đọc bằng dashboard; không đổi quyền, không lấy khóa. Canary vẫn chưa chạy.

## Triển khai từng đợt ngày 30/11

Rollout đồng loạt 9 function bị bộ duyệt tự động từ chối do phạm vi ảnh hưởng, đặc biệt archive/webhook. Phương án nhỏ hơn chỉ deploy `live-duration-watchdog` đã được duyệt và deploy thành công. Function này hiện dùng mốc 230 phút; các function còn lại và frontend production chưa cập nhật. Backup riêng của cả 9 đã tải đủ, JWT config được đối chiếu inventory và không thay đổi. Kết quả kiểm tra trước deploy: 26 files/150 tests live đạt; Deno 4 entry đạt.

OBS đã tạo/chọn cảnh `FUN RTMP cutoff test`, không có source, Mic/Aux muted; hai nguồn âm thanh của cảnh cũ được muted khi chuẩn bị. Server và Stream Key hiện có của đúng phiên thử được nhập qua UI, không đổi/rotate key. Chưa bắt đầu streaming. Phiên `de6c28dd-f171-4bc0-bbaa-deb9d19b543b` ở waiting_for_obs; metadata trước thay đổi lưu local `canary-before.json`. UI Start Streaming bị auto-review chặn vì cần xác nhận rõ ràng cho phát thật; đã hỏi Cha cho đúng phiên trống, không tiếng, công khai vài phút. Không coi canary hoặc rollout đã hoàn tất.

Rollback đợt 1: deploy lại `live-duration-watchdog` từ `.local-backups/rtmp-before-four-hours-2026-11-29/function-backups/live-duration-watchdog/` sau khi chép config verify_jwt false đúng inventory. Không tự bật lại nguồn đã bị ngắt; kiểm snapshot auto_end_at cho các phiên còn mở trước khi phục hồi deadline.

## Canary production đạt ngày 30/11/2026

Sau xác nhận rõ ràng của Cha, phát đúng phiên `de6c28dd-f171-4bc0-bbaa-deb9d19b543b`, cảnh OBS trống/không tiếng. Đặt có điều kiện deadline riêng 09:34:22.235 UTC (không đổi giới hạn chung), đóng tab Producer, giữ OBS phát. Duration watchdog tự ngắt input và kết thúc lúc 09:35:04.470 UTC, lý do `duration_limit`, trễ 42,235 giây theo cron mỗi phút, disable error NULL. OBS về 0 kbps; đã bấm Stop để không tiếp tục reconnect.

Replay `50eb30fe-643b-4975-a167-ec25bb19d3ad`: R2 verified 09:39:10.925 UTC; 4.501.257 bytes; Stream deleted 09:40:09.930 UTC; phase `done`, archive error NULL. Bài https://fun.rich/angelquangvu/posts/post_218465 phát MP4 từ 0:11 tới 0:17 / 4:01 qua Chrome; đã pause sau kiểm tra. Đây là canary rút ngắn deadline, không phải bài soak test thực tế 230 phút.

Rollout giảm phạm vi: đã triển khai riêng từng function duration watchdog, grace watchdog, status, go-live và create-session; mọi lệnh đều thành công sau backup. Không triển khai archive/webhook: canary chứng minh luồng hiện có vẫn archive/dọn nguồn; không cần thay các entry này cho chính sách cutoff mới. Manual end/disarm cũng giữ bundle hiện có. Chi tiết `rollout-progress.json` thay thế các dòng trạng thái chờ trước đó. Frontend sẽ lên production sau merge PR #117 đã qua Preview.

Lưu ý đồng hồ lấy mốc sớm nhất an toàn: nếu metadata cũ dùng `started_at` là thời điểm tạo phiên, deadline có thể sớm hơn 230 phút kể từ kết nối OBS. Canary này tạo phiên 09:19:50, kết nối 09:31:10; deadline ban đầu 13:09:50 là bảo thủ. Không gia hạn deadline đã lưu. Cần dừng OBS sau cutoff; không tự bật lại input cho tới phiên mới.

## Kết quả merge

PR #117 đã merge lúc 09:44:06 UTC ngày 30/11/2026, commit `108ba85d8d00d171cb028b1104e30ef3dcdffe66`; nhánh implementation đã xóa. Các ghi chú chưa merge/chưa deploy phía trên là tiến độ lịch sử; trạng thái mới nhất trong `rollout-progress.json`. Nhánh hồ sơ kết quả chỉ cập nhật tài liệu, cùng runtime đã qua Preview.
