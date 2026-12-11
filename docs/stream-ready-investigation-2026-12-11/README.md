# Điều tra Stream Ready → R2 → Feed → dọn nguồn, 11/12/2026

Quang Vũ; Cha xác nhận Telegram trước điều tra. Nhánh `docs/quang-vu-stream-ready-investigation`. Chỉ đọc production, không kích hoạt/retry job, không xóa video, không đổi DB/function/cron/secrets/Live Input hoặc đăng bài.

## Kết luận

Có nhiều lifecycle khác nhau, không thể dùng nhãn Cloudflare Ready để kết luận ứng dụng đã bỏ sót toàn bộ video. Có một chính sách đang chủ động xóa recording chưa liên kết sau thời gian giữ mà **không lưu R2/đăng Feed**. Đồng thời, video công khai 1:48:04 trong ảnh đã tự hoàn tất archive trong lúc điều tra; không cần can thiệp.

Production được xác minh từ bundle công khai fun.rich: Supabase `tljfqavndndfsvtazibe`; Stream account trong ảnh `c94ab2ffb5381cac3177eec3734467b4`. Browser Supabase ban đầu mở project khác, bị bộ duyệt chặn; không truy vấn project đó. Đã dùng CLI SELECT đúng project để hoàn tất đối chiếu. Không lấy/xuất khóa. Inventory Edge Functions và source archive đang deploy đã đọc bằng CLI.

## Video trong ảnh

| UID | Ghi nhận | Kết quả |
|---|---|---|
| `1589538fc89a1d3fe26dcf9e5fffa28d` | 11/12 04:17 UTC, 1:48:04 | Đã Go Live, có session/post/replay. Hoàn tất tự động trong lúc theo dõi; chi tiết bên dưới. |
| `8c65b890391e191990cff14bbc937e32` | OBS Live 11/12 04:10 UTC | Session ended; `go_live_clicked_at`, post/live_post/replay đều NULL. Không được đưa vào archive replay công khai. |
| `059b201aebab0f2cb6ed22538cb82983` | 10/12 03:00 UTC, 1:19:35 | Không có tham chiếu UID trong session/replay/post/library được đối chiếu. Hai session cùng input lúc 02:59 đã kết thúc trước recording, chưa Go Live. Retention snapshot `referenced` có thể do guard input còn phiên khác; không đồng nghĩa đã có bài. |
| `c4bde9dc3664814b7b614ed229386144` | 09/12 22:05 UTC, 34,26 giây | Không có tham chiếu UID trong bốn nhóm trên; retention `observing`, chưa arm/delete. |
| `f763c6d1bef6353d9a9479307ae90f03` | 08/12 13:38 UTC, 16 giây | Có session ended nhưng chưa Go Live, không post/replay; retention bảo vệ do reference. Tiêu đề video có chữ livestream không chứng minh đã public trong app. |
| `fc1abd929a839826721d4b3cb3982234` | 07/12 04:08 UTC | Không có tham chiếu UID trong bốn nhóm đã kiểm; retention `referenced`, chưa delete. |
| `7f89459ecc124ba9c96e2081ab960395` | 05/12 11:53 UTC | Không có tham chiếu UID trong bốn nhóm đã kiểm; retention `referenced`, chưa delete. |
| `408e2686e666e56faf7eeb4e17dda120` | 11/12 04:32 UTC | Đang live/public tại snapshot 06:30 UTC; không đụng hoặc dọn nguồn. |

Tại snapshot 06:30 UTC, cả 8 UID trên chưa có receipt retention delete. Bảy video Ready cũ trong danh sách vẫn hiện trên dashboard; video mới nhất còn live. Không gán các receipt xóa cũ cho các UID đang hiện trong ảnh.

### Video 1:48:04: pipeline vẫn chạy

Thời gian Kuala Lumpur (UTC+8), ngày 11/12/2026:

- 12:17:53 recording bắt đầu; Cloudflare Ready 14:06:11; Downloads tab đã `Ready to download` khi kiểm tra, không bấm Generate/Disable.
- 14:09:12 session ended; replay tạo 14:09:14, có bài `fe95437f-ada8-4c13-99af-6a0adcfb16fd`.
- 14:30 còn verifying; tới 14:31 checkpoint đủ 51/51 part, **847.324.028 byte**, đã có R2 object. HEAD trả 200 và đúng size; Range 0–31 trả 206, 32 byte, có MP4 `ftyp`. Đây là kiểm tra tồn tại/đọc bytes, không phải full decode media.
- 14:35:12.635 R2 verified; 14:35:13.859 DB ghi Stream deleted; phase done lúc 14:35:14.540. Không có thao tác vận hành của bé tác động lên tiến trình.
- Snapshot 14:37:24: post chưa deleted, `replay_ready=true`, `replay_status=ready_mp4`, `playback_provider=r2`, video_url khớp chính xác R2; có creator_library, delete_stream_error NULL.

Tổng khoảng 26 phút từ kết thúc đến xác minh R2. Worker multipart giới hạn 4 part/tick, part 16 MiB và budget 40 giây; 51 part cần nhiều lượt cron. Ready trên Cloudflare không phải đồng thời hoàn tất R2/Feed. Chưa full-decode hoặc tự xem phát qua browser, không đo SLA/hiệu suất toàn hệ thống từ một mẫu. Việc Stream bị xóa ở mẫu này xảy ra **sau** R2/Feed sẵn sàng, không phải mất nguồn trước archive.

## Vì sao Ready nhưng không có R2/Feed?

1. `rtmpEndLiveService.ts`: chỉ archive public live khi status live hoặc có post/live_post (và một trường hợp tiếp tục ending). OBS kết nối/ghi hình trước khi bấm Go Live không tự tạo bài.
2. `rtmpReplayRecovery.ts`: tìm các session đã có post/live_post; không quét mọi video Ready để tự gắn vào phiên cũ hay tự public nội dung.
3. `live-replay-archive-cron`: xử lý các live_replays đủ điều kiện, không biến mọi recording Cloudflare thành replay.
4. `cleanup-unpublished-recordings`: nhánh riêng cho recording không có tham chiếu, không export/upload R2/create post. Đợi ít nhất 24 giờ từ quan sát Ready ổn định, input phải offline, kiểm lại owner/control/lease/reference rồi mới delete.
5. Guard reference còn bảo vệ input đang có phiên mở, UID được tham chiếu và phiên public chồng thời gian. Vì vậy video không có post trực tiếp vẫn có thể được giữ lâu, không xóa đúng mốc 24 giờ.

Đây là chính sách đã triển khai trong PR #109, hồ sơ `docs/unpublished-recording-retention-2026-11-29/README.md`, không phải chính sách mới do điều tra này thêm.

### Bằng chứng xóa không archive ở nhánh chưa đăng

Control production enabled/delete_enabled đều true. Bảng retention có 38 bản ghi: 32 referenced, 1 observing, **5 deleted** (snapshot 14:31). Cả 5 có delete_http_status 200; thời gian từ first_ready_at đến delete đều lớn hơn 24 giờ, xem `evidence-summary.json`.

Đây là bằng chứng tác vụ retention đã thực sự xóa; không suy ra 5 video này chính là video Cha vừa chụp, cũng không suy ra đã kiểm kê mọi lần xóa Cloudflare bằng tất cả cơ chế.

### Cơ chế xóa khác: bài đã bị xóa

Trong đối chiếu phiên gần đây, UID `14cccf46893603352715851a13f124be` (không nằm trong ảnh) có post soft-deleted 08/12 22:11:05 UTC và metadata cleanup xác nhận xóa cloudflare_stream. Replay sau đó báo 404/unrecoverable, chưa có R2. Hàm `delete-post-archive` có đường dọn nguồn khi xóa bài. Dữ liệu này chứng minh cleanup đi cùng xóa bài; không có audit actor đủ để kết luận ai thao tác hoặc thao tác đó có chủ đích hay không. Không nhầm trường hợp này với retention xóa video mồ côi.

## Cron và giới hạn kiểm chứng

Archive job 33 mỗi phút, retention job 92 mỗi 10 phút đều active, năm lần dispatch gần nhất succeeded. Đây chỉ là trạng thái dispatch, không tự chứng minh mọi HTTP worker thành công. Tiến độ/receipt replay mới, retention last_checked và các replay hoàn tất là bằng chứng xử lý thực tế bổ sung. Ba replay hoàn tất gần đây có R2 HEAD200 sau timestamp dọn Stream.

Mẫu net._http_response gần đây có cả timeout và lỗi nhưng không có ánh xạ chắc chắn từng request về job; không dùng tổng số này để quy lỗi archive. Source function archive tải từ production được so sánh với repo trong `deployed-source-comparison.json`: ba shared helper giống byte-for-byte; entrypoint chỉ khác BOM đầu tệp, không khác logic. Không xuất raw log, user content, cron command, token, stream key hoặc signed URL vào hồ sơ.

## Đề xuất tiếp theo, chưa triển khai

- Sửa thông tin Producer/Library cho rõ “OBS đang ghi hình” khác “Đã công khai”; hiện các trạng thái Stream Ready → đang lưu R2 → đã xác minh → Feed sẵn sàng.
- Nếu mong muốn giữ mọi recording có giá trị: đổi chính sách **lưu R2 vào thư viện riêng của chủ trước khi cho dọn Stream**. Bản chưa public chỉ vào Library, không tự đăng Feed. Cần thiết kế hàng đợi/retry/dung lượng/owner mapping trước khi đổi retention.
- Cho chủ chọn Lưu/Đăng/Xóa bản ghi chưa public và thấy hạn giữ; cân nhắc thông báo trước xóa. Không tự gắn recording sau khi kết thúc vào bài cũ.
- Review riêng việc xóa bài có đồng thời xóa media gốc, xử lý archive đang chạy và UID dùng chung. Chưa sửa luồng này trong điều tra.

Không sửa runtime nên không chạy lại build/test ứng dụng. SQL chỉ SELECT và HEAD/Range chỉ đọc; không gọi các RPC claim/arm/delete hoặc endpoint xử lý archive. Nhánh này chỉ lưu kết quả điều tra, chưa merge.

Nguồn: [Cloudflare recordings](https://developers.cloudflare.com/stream/stream-live/replay-recordings/), [MP4 download cần trạng thái riêng](https://developers.cloudflare.com/stream/viewing-videos/download-videos/).
