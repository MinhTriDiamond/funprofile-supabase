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

Chưa merge, chưa deploy, chưa xác minh cron hoặc canary production. Backup nguồn functions đang lưu tại `.local-backups/rtmp-before-four-hours-2026-11-29/before-deploy/`. Truy vấn audit Management API đang trả HTTP 403: tài khoản hiện tại không có quyền truy cập endpoint database/query; không bỏ qua kiểm tra quyền.

## Rollback

Trước deploy: lưu nguồn từng function bị ảnh hưởng và metadata phiên/cron, kiểm phiên đang live để không thử ngắt nhầm. Sau Preview, triển khai các entry có dùng helper sửa đổi: duration/grace watchdog, status, go-live, create/end RTMP; các entry gọi end helper khác phải được rà dependency và triển khai nhất quán. Nếu lỗi: deploy lại từng function từ backup, revert PR qua nhánh mới; `auto_end_at` đã rút ngắn cần snapshot/restore có điều kiện cho đúng phiên chưa kết thúc. Không bật lại input cho phiên đã kết thúc, không tự phục hồi OBS broadcast.
