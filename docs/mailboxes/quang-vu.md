# Hộp thư của Quang Vũ — Livestream / Agora

> Việc mới nhất nằm ở trên cùng. Vũ phản hồi trạng thái ngay dưới mỗi mục nhé.

## 2026-11-21 — HOÀN TẤT UPLOAD BACKUP R2, QUOTA ĐÃ GIẢM

- Cha đã xác nhận trực tiếp upload đúng 12 file vào bucket/prefix public đã nêu. Dashboard 12/12 thành công; đọc lại toàn bộ 10 phần video + manifest + script từ R2, SHA-256 và size cả 12 file khớp local. Manifest và bằng chứng tại `docs/rtmp-stream-cleanup-audit-2026-11-20/r2-remote-verification.json`.
- Tải mới dashboard Stream: 529 video, 722/1.000 phút, giảm 301 phút so với 1.023/1.000; tại snapshot còn 278 phút trống. 6 replay khôi phục đã có R2 và nguồn Stream cũ 404; còn 5 replay không đủ nguồn giữ guard. Chưa mở live thử.
- Ba recording ngoài phiên ngày 17–18/11 vẫn còn nguyên trên Stream, nay có backup local và R2 (~289 phút/2,77 GB). Xác nhận vừa rồi chỉ cho upload, chưa xóa thủ công thêm nguồn.
- Source fix đã merge PR #65/deploy v100; cập nhật hồ sơ trong PR #66. README có rollback và tin Telegram để Cha copy. Không đổi secret/schema/cron hay quyền bucket.

## 2026-11-21 — KIỂM CHỨNG SAU V100: 6 replay đã lưu R2 và dọn Stream

- Trên đúng 11 replay backup: 6 hàng đã có nguồn/R2/dấu xóa, còn 5 pending chưa đủ nguồn. HEAD thật: cả 6 URL R2 HTTP200 và size khớp; 6 HLS Stream cũ HTTP404. Không ép map nguồn cho 5 hàng còn lại, chưa test live thật/đo lại quota dashboard.
- Đã mở đúng bucket production `fun-rich-media`; tạo prefix trống `rtmp-stream-backups-2026-11-21/`. Chuẩn bị 10 phần video dưới 300 MB + manifest + script ghép, tổng 12 file ~2,77GB; thử ghép cả 3 video khớp SHA-256.
- Upload chưa thực hiện: automatic approval review từ chối nút Mở do cần Cha xác nhận trực tiếp payload/bucket đang public. Đã hỏi đúng 12 file/account/prefix; đang chờ. Không bypass hoặc lấy secret. Ba bản Stream ngoài phiên chưa xóa.
- Hồ sơ: `docs/rtmp-stream-cleanup-audit-2026-11-20/README.md`, manifest phần và runtime-media-verification.json. PR hồ sơ #66 đang cập nhật, nhánh `docs/quangvu-rtmp-recovery-release`.

## 2026-11-21 — ĐÃ MERGE/DEPLOY: recovery RTMP, chờ xác nhận dọn3 recording

- PR #65 https://github.com/MinhTriDiamond/funprofile-supabase/pull/65 merge squash `1ca040c`, nhánh code remote đã xóa. Preview head `34e17c1` SUCCESS https://fca9fa30.funprofile-supabase.pages.dev, HTML/JS200, link đã gửi Cha.
- `live-replay-archive-cron` v100 ACTIVE trên production tljfqavndndfsvtazibe, tải lại source khớp mã review. Không đổi auth/secret/schema/cron. Backup source và11 replay/11 session đã lưu local trước deploy.
- Sau deploy 2/11 replay pending đã có UID (trước 0), chưa có R2/dấu xóa mới. Ba recording ngoài replay đã backup local ~289 phút/2,77 GB, kiểm tra duration/audio/video/hash/full decode exit0; cảnh báo timestamp đã ghi rõ. Chưa upload R2 mới/chưa xóa3 nguồn/chưa xác nhận live thật hoạt động lại.
- 36 test liên quan +tsgo+Deno đạt; full suite chưa pass như hồ sơ đã nêu. Review cuối không còn Critical/Important. Kết quả và rollback: `docs/rtmp-stream-cleanup-audit-2026-11-20/README.md`; danh sách3 UID+manifest đã sẵn để Cha xác nhận tại thao tác xóa vĩnh viễn. Nhánh hồ sơ: `docs/quangvu-rtmp-recovery-release`.

## 2026-11-21 — ĐÃ CHUẨN BỊ BẢN VÁ VÀ BACKUP RTMP

- Ba recording mới ngày 17–18/11 đã backup local đủ hình/tiếng, tổng2.765.958.396 byte, thời lượng289 phút 1 giây; SHA-256 tại `docs/rtmp-stream-cleanup-audit-2026-11-20/backup-manifest.json`. Full decode exit0; có cảnh báo timestamp ở null output muxer được ghi rõ. Chưa có bản sao R2 mới vì chưa truy cập đúng bucket production; không xóa nguồn.
- Bản vá `rtmpReplayRecovery` giữ strict matching, phục hồi placeholder thiếuUID bằng CAS, giữ identity, quét keyset ưu tiên chưathử rồi retrycũ; tối đa5 lần thử/tick +deadline mềm15 giây, cooldownsession 10 phút. Recovery chạy sau archive/cleanup; lỗi từng hàng/batch không chặn job chính. Production có sẵn session.archive_next_retry_at, không migration.
- 36 test liên quan /4file +tsgo +deno check đạt; review độc lập không còn Critical/Important. Fullsuite đã chạy và có23 test fail/10 file do nhóm REST/DNS, timeout và test giá; hồ sơ nêu chi tiết, không coi full suite pass. Chuẩn bị commit/PR/Preview; chưa merge/deploy.

## 2026-11-21 — BỔ SUNG PHẠM VI: sửa recovery replay RTMP thiếu UID

- Theo chỉ đạo tiếp tục của Cha; production xác nhận 11/11 replay RTMP pending thiếu stream_uid/cloudflare_video_uid, trong khi session có cloudflare_video_uid. Recovery đang skip mọi replay có id; archive lại lọc stream_uid khác null. Source cron deploy khớp repo, khác duy nhất BOM.
- Nhánh sửa riêng: `fix/quangvu-rtmp-replay-source-recovery`. Phạm vi mã: shared recovery service, archive cron wiring, test regression. Không đổi auth/schema/secret hay mở rộng strict matching. Hồ sơ/design/plan ngày 21/11 đi kèm.
- Ba recording mới chưa có session/replay tiếp tục được backup riêng; không tự gắn vào phiên cũ hoặc xóa hàng loạt. Chưa deploy/xóa.

## 2026-11-20 — TIẾP TỤC XỬ LÝ: bảo toàn bản ghi và khôi phục dung lượng RTMP

- Cha đã đồng ý tiếp tục thực hiện sau kết quả chẩn đoán.
- Bổ sung phạm vi: kiểm kê video tồn, tìm bản sao R2/backup và xác minh trước khi lập danh sách dọn; điều tra vì sao persistent recording không gắn replay; chuẩn bị sửa/test theo nguyên nhân xác minh được. Không mua thêm storage tự động. Xóa vĩnh viễn qua UI chỉ sau khi có danh sách cụ thể và xác nhận tại thao tác.
- Nhánh hiện tại `docs/quangvu-rtmp-stream-cleanup-audit`; nếu sửa mã sẽ tạo nhánh fix riêng và đi qua Preview/PR, không commit main.
- Đang kiểm tra quyền thao tác sẵn có; không yêu cầu hoặc ghi secret qua chat/repo/hộp thư.

## 2026-11-20 — KẾT QUẢ KIỂM TRA: RTMP bị chặn vì đầy quota Stream

- Log Cloudflare của input phiên hiện tại xác nhận `STORAGE_QUOTA_EXHAUSTED` và `STREAM_FAILED_TO_START` lúc 15:19:47 UTC (23:19:47 GMT+8). Dashboard xác nhận 534 video, 1.023/1.000 phút.
- Production DB: 468 replay RTMP có URL R2 và dấu xóa Stream; 11 pending, 37 unrecoverable. Có cơ chế tự xóa sau archive và cron active mỗi phút; dấu DB chưa thay thế kiểm chứng lại từng video/object.
- Ba UID video còn tồn ngày 17–18/11 không có session/replay/post khớp trong truy vấn kiểm tra, nên watchdog theo replay không bao phủ. Chưa xác minh bản R2/backup của chúng, chưa kết luận có thể xóa. Chưa kiểm kê toàn bộ 534 video.
- Hồ sơ và đề xuất tiếp theo: `docs/rtmp-stream-cleanup-audit-2026-11-20/README.md`, có tin Telegram kết quả để Cha copy. Chỉ đọc production và ghi tài liệu; chưa xóa/sửa/deploy/tăng gói. Dung lượng chưa giảm. Chưa commit/push/PR/merge; nhánh `docs/quangvu-rtmp-stream-cleanup-audit`.

## 2026-11-20 — ĐANG KIỂM TRA: dung lượng Cloudflare Stream và dọn bản ghi RTMP

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram trước khi bắt đầu.
- Hiện trạng theo ảnh Cha cung cấp: 534 video, 1.023/1.000 phút lưu trữ; Cha báo RTMP lỗi. Chưa xác minh nguyên nhân lỗi bằng log production.
- Phạm vi: kiểm tra mã kết thúc RTMP, archive sang R2, điều kiện xóa video Stream, cron/retry và hồ sơ triển khai; chỉ đọc production nếu có quyền truy cập sẵn. Không xóa video, không đổi schema/config/secret, không deploy.
- Nhánh thực tế theo quy ước dự án: `docs/quangvu-rtmp-stream-cleanup-audit`, tạo từ `origin/main` sau fetch; thay cho tên nhánh dự kiến trong tin Telegram.
- Trạng thái: đang lần theo mã và đối chiếu tài liệu Cloudflare; kết quả sẽ ghi lại sau kiểm chứng.

## 2026-11-14 — HOÀN THÀNH: tên/avatar người nhận card gift mở được hồ sơ

- PR #58 https://github.com/MinhTriDiamond/funprofile-supabase/pull/58 đã merge squash a4a4f34 sau cổng Preview. Nhánh code đã xóa.
- Nguyên nhân: recipient là div, thiếu recipientId trong adapter. Nay tên/avatar/username là button, đóng card rồi mở đúng route hồ sơ; ID rỗng/ví ngoài không dẫn đường sai. Đồng bộ ID ở mọi nguồn cùng dùng biên nhận.
- 6 integration test + tsgo đạt; review không thấy blocker. Preview thật đã click đúng người nhận được báo lỗi, card đóng và canonical profile đúng tải được, có nút Tặng quà.
- Cloudflare production SUCCESS (https://70c33883.funprofile-supabase.pages.dev), đã đọc index-uOp7jHfP.js trên fun.rich xác minh mã button/recipientId mới. Chưa click lại production vì người dùng đang dùng browser. Không đổi backend, DB/schema hay dữ liệu giao dịch.
- Hồ sơ: docs/gift-recipient-profile-link-2026-11-14/README.md. Nhánh tài liệu kết quả: docs/quangvu-gift-profile-release.


## 2026-11-14 — ĐANG LÀM: liên kết hồ sơ người nhận trên card gift

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram.
- Phạm vi: card/biên nhận quà từ lịch sử giao dịch, dữ liệu người nhận và click tên/avatar để mở hồ sơ; kiểm tra người tặng đang hoạt động để giữ nhất quán. Không đổi dữ liệu giao dịch, backend hoặc schema.
- Nhánh: fix/quangvu-gift-recipient-profile-link, từ origin/main mới nhất. Qua Preview trước merge.
- Nguyên nhân: khối người nhận DonationReceivedCard chỉ là div; DonationReceivedData và adapter CelebrationCardModal chưa mang recipientId. Đã thêm ID và button điều hướng, close card + chặn bubble; ID rỗng thì disabled, không dẫn sang profile không tồn tại. Cập nhật cả nguồn notification, lịch sử ví và admin dùng cùng biên nhận.
- Kiểm chứng: 4 test fail trước sửa (không tìm thấy nút người nhận); nay 6 integration test đạt với card thật + MemoryRouter: sent/incoming/detail RPC/ví ngoài/avatar/sender. tsgo + diff check đạt; review không thấy blocker. Full suite có lỗi live REST DNS trong sandbox và file render giá đã có từ trước, không coi toàn suite pass.



## 2026-11-13 — HOÀN THÀNH: bản vá Android gift đã lên fun.rich

- Cha đã yêu cầu merge/deploy. PR #56 đã merge squash 987d35d; nhánh code xóa sau merge, Preview head cuối đã SUCCESS.
- Cloudflare production build SUCCESS (deployment https://2a5434ea.funprofile-supabase.pages.dev). Đọc asset thật trên fun.rich: index-GiwMzvpS.js, useSendToken-nm_RwVlo.js có marker bản vá late-hash/in-flight lock; UnifiedGiftSendDialog-CkIGt6qW.js.
- Kết quả: frontend mới giữ phản hồi ví Android muộn, chặn reset/gửi trùng và loop trạng thái gift; 13 regression tests + tsgo đã đạt trước merge. Không deploy Edge Function hoặc chuyển tiền thật để thử. Giao dịch thiếu lịch sử/card đã khôi phục đúng ở mục trước.
- Hồ sơ phát hành: docs/android-gift-card-2026-11-13/README.md. Nhánh hồ sơ docs/quangvu-android-gift-release, chỉ tài liệu, không code.


## 2026-11-13 — HOÀN THÀNH KHÔI PHỤC 200000 CAMLY (TX 0x0e47…5ad4)

- Cha đã duyệt khôi phục. Reverify receipt success; backup trước đều rỗng. Thử ROLLBACK và assert đầy đủ rồi COMMIT đúng một donation + gift post, trigger đồng bộ 2 transactions/2 snapshot rows. Không gửi thêm tiền, không đổi ví/schema/trigger hay phát thưởng thủ công.
- Donation da0c3856-8c02-404a-ac2f-4d44bec72206; public gift post 0082e117-2559-40c4-8c77-2822f3ba66b7; đúng 200000 CAMLY, giờ block 2026-11-12T15:59:05Z và lời nhắn.
- Kiểm chứng public API: lịch sử trả đúng TX, endpoint chi tiết Card đủ dữ liệu, post HTTP200; summary người nhận 2→3 giao dịch, CAMLY 200000→400000. BNB giữ nguyên. Chưa xác minh UI thực tế do công cụ browser lỗi; Cha cần tải lại lịch sử để thấy dữ liệu đã cập nhật.
- Hồ sơ + SQL rollback + evidence: docs/android-gift-card-2026-11-13/. Thay đổi nằm tại DATABASE PRODUCTION tljfqavndndfsvtazibe; PR #56 frontend vẫn chưa merge.


## 2026-11-13 — ĐƯỢC PHÉP KHÔI PHỤC TX GIFT THIẾU

- Cha xác nhận “OK CHA ĐỒNG Ý, BÉ KHÔI PHỤC NHÉ” cho TX 0x0e47286f...e5ad4, 200000 CAMLY, angelquangvu → amosmuhwezi.
- Đã reverify receipt success và decode Transfer bằng viem/BigInt. Phạm vi: khôi phục 1 donation + 1 gift celebration; để trigger hiện hành đồng bộ transactions/snapshot lịch sử. Không gửi tiền mới, không đổi liên kết ví, không thay schema/trigger/auth, không phát thưởng thủ công.
- Endpoint record-donation yêu cầu phiên app sender/admin hiện chưa có. Dùng SQL quản trị có transaction/lock/kiểm tra trùng và thử ROLLBACK trước; lưu before snapshot và SQL/rollback trong hồ sơ docs/android-gift-card-2026-11-13/.


## 2026-11-13 — KẾT QUẢ NHÁNH: Android gift — PR #56, chờ Preview thực tế/khôi phục

- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/56, code commit 380bb82. Preview code build thành công: https://c3858e09.funprofile-supabase.pages.dev.
- Đã sửa mobile giữ phản hồi ví muộn, khóa in-flight/reset và race lookup; giữ guard30s; context no-op khi dữ liệu không đổi và không lùi success; lưu pending ngay khi có hash.
- 13 test hồi quy đạt; tsgo và diff check đạt. Full suite 507 đạt/30 skip/22 fail do nhóm live REST DNS và lỗi render giá đã có từ trước. Review hai đường gửi trùng đã được xử lý và có test chứng minh.
- Chưa merge, chưa khôi phục dữ liệu production. TX thực tế onchain success nhưng thiếu transactions/donations/posts; bản sửa frontend không tự khôi phục giao dịch cũ đã mất hash trong phiên trước.
- Cha đã cho phép lưu TX/chẩn đoán vào GitHub sau khi auto-review chặn mô tả PR lần đầu. Không hỏi/copy secret qua chat. Hướng khôi phục chuẩn bị trong docs/android-gift-card-2026-11-13/README.md.


## 2026-11-13 — ĐANG KIỂM TRA: Android chuyển tiền nhưng không hiện card gift

- Quang Vũ cùng Angel Muse; Cha đã xác nhận gửi Telegram Bước 1.
- Trường hợp: ảnh 200.000 CAMLY từ angelquangvu tới amosmuhwezi, bấm Confirm tiền đã chuyển nhưng không có card gift.
- Phạm vi: useSendToken, luồng GiftDialog/xác nhận giao dịch, đồng bộ giao dịch và tạo/hiển thị card gift, cơ chế quay lại trang từ ví Android. Chỉ đọc chẩn đoán production nếu cần; không gửi tiền, không sửa dữ liệu tài chính.
- Nhánh: fix/quangvu-android-gift-card. Giữ duplicate-send guard 30 giây, token math BigInt/string và quy tắc không tạo celebration cho ví ngoài.
- Cập nhật: TX Cha cung cấp 0x0e47286f...e5ad4 onchain success, DB transactions/donations/posts đều rỗng. Tái hiện và sửa mobile bỏ hash muộn, reset/sign request và context render loop; thêm pending snapshot trước receipt. 13 test mới + tsgo đạt; chưa merge/ghi bù production. Hồ sơ `docs/android-gift-card-2026-11-13/README.md`.


## 2026-11-13 — KẾT QUẢ: đã dọn 4 local + 26 remote

- Quang Vũ cùng Angel Muse, nhánh docs/quangvu-branch-cleanup. Kết nối phục hồi nên đã tiếp tục phần remote.
- Đã xóa 4 nhánh local đã hoàn tất và 26 remote đã merge; atomic push với lease SHA từng ref thành công. Có Git bundle đã verify để khôi phục; tên/SHA/bằng chứng trong `docs/branch-cleanup-2026-11-13/README.md`.
- Giữ main; 3 nhánh PR mở #29/#45/#51; nhánh feat/tri-donation-verification-flow còn 4 commit riêng, chưa có PR. Không mất công việc đang làm. Giữ nguyên supabase/.temp/.
- Không thay code hoặc production. Hồ sơ/PR đang hoàn tất trên nhánh riêng; các mục KẾT QUẢ TẠM phía dưới là lịch sử giai đoạn mất mạng, đã được mục này cập nhật.


## 2026-11-13 — KẾT QUẢ TẠM: đã dọn 4 nhánh local, remote chờ kết nối GitHub

- Đã xóa local: docs/muse-live-feed-deployed, fix/muse-live-feed-status (PR #55 đã squash), fix/quangvu-chat-call-hardening, fix/rtmp-no-video-auto-end. Nội dung đã có trong main; không mất code.
- Đã tạo và verify bundle tại `/private/tmp/funprofile-before-branch-cleanup-20261113.bundle`, lưu toàn bộ tên/SHA vào `docs/branch-cleanup-2026-11-13/README.md` để khôi phục.
- Giữ main + docs/quangvu-branch-cleanup đang làm, giữ supabase/.temp/. Chưa xóa remote: fetch lỗi DNS, gh API không kết nối, connector lỗi transport. Chưa đối chiếu được PR mở nên không xóa mù.
- Chưa có PR hồ sơ vì GitHub mất kết nối. Cần tiếp tục phần remote khi mạng hoạt động trở lại.


## 2026-11-13 — ĐANG LÀM: rà soát và dọn nhánh không còn dùng

- Người làm: Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram.
- Phạm vi: nhánh local và origin của funprofile-supabase; đối chiếu main, PR, worktree; chỉ xóa nhánh đã hoàn tất, giữ nhánh đang dùng/PR mở/nội dung chưa merge. Không sửa code hoặc production, giữ nguyên supabase/.temp/.
- Nhánh hồ sơ: `docs/quangvu-branch-cleanup`. Lưu SHA và bản sao Git bundle trước khi xóa để có thể khôi phục.


## 2026-11-12 — KẾT QUẢ: triển khai sửa trạng thái live happycamlycoin

- Quang Vũ cùng Angel Muse; Cha đã cho phép merge/deploy. PR #55 đã merge squash `d03781f6f580be62269dbeca1076e3c04b170bd7`.
- Production Supabase: archive cron v99, go-live v90 ACTIVE. Giữ cấu hình xác thực, không migration/UPDATE trực tiếp.
- Trước: phiên ready_to_go_live/offline, profile is_live=false, route feed rỗng. Sau: phiên live/online qua mốc cron 13:40:14 và 13:41:06 UTC, profile is_live=true, route trả đúng phiên và URL HLS.
- 117 test liên quan + tsgo/Deno đạt. Chưa xác minh hình/âm thanh thực tế vì máy kiểm tra timeout khi tải HLS. Hồ sơ: `docs/rtmp-live-feed-status-2026-11-12/README.md`.
- Nhánh tài liệu kết quả dự kiến `docs/muse-live-feed-deployed`; đang đồng bộ hồ sơ do GitHub CLI gặp lỗi mạng, connector chỉ có quyền đọc.


## 2026-11-12 — ĐANG KIỂM TRA: happycamlycoin live nhưng feed hiện xử lý video

- Người làm: Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram Bước 1.
- Nhánh: `fix/muse-live-feed-status`, từ `origin/main` mới nhất.
- Hiện trạng: ảnh người dùng cho thấy Cloudflare Stream báo Live, feed/profile lại hiện đã phát trực tiếp và Video đang được xử lý.
- Phạm vi: truy vết dữ liệu phiên live/post của happycamlycoin; kiểm tra hydration, playback resolver, trạng thái feed/profile và các Edge Function đồng bộ RTMP liên quan; test hồi quy. Chưa kết luận nguyên nhân, chưa thay đổi production.
- Đã xác định gốc: archive cron current_video ghi live → ready_to_go_live; host RTMP mặc định offline vì thiếu tín hiệu sống. Mã production tải về khớp base repo. Đã sửa trên nhánh, 117 test liên quan đạt; tsgo/Deno check đạt. Chưa deploy/merge. Hồ sơ: `docs/rtmp-live-feed-status-2026-11-12/`.
- Kết quả nhánh: PR #55 https://github.com/MinhTriDiamond/funprofile-supabase/pull/55 — đang chờ Cloudflare Preview và kiểm chứng/deploy backend; chưa merge, chưa hoàn tất production. Version rollback đã lưu: archive cron 98, go-live 89.
- Phạm vi production vẫn chỉ đọc chẩn đoán theo quyền Cha xác nhận; không UPDATE dữ liệu hoặc deploy.


## Sửa lỗi sập trang khi đăng bài trên Android (`removeChild`) — 2026-11-09

- Người thực hiện: Quang Vũ cùng Angel Muse. Nhánh: `fix/quangvu-twcpost-removechild-crash`, tách từ `main` mới nhất.
- **Bối cảnh:** thành viên nước ngoài báo lỗi khi đăng bài trên `fun.rich/?compose=post` bằng Chrome Android — cả trang bị thay bằng màn hình lỗi `NotFoundError: Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node`, **lặp lại mỗi lần đăng** ("I always face difficulties while posting on FUN.rich most especially when in English language").
- **Hiện trạng:** bản vá 2026-10-22 (PR #16) mới chỉ **tự phục hồi bằng reload** khi gặp nhóm lỗi DOM, và ghi nguyên nhân là **giả thuyết** (Chrome Translate / extension); việc "xác nhận cuối cùng từ người báo lỗi" còn để mở. Người dùng vẫn gặp lại vì reload không chữa được gốc, còn làm mất nội dung đang soạn.
- **Nguyên nhân gốc (tìm ra lần này, có bằng chứng trong code):** `src/components/ui/TwemojiImage.tsx` gọi `e.currentTarget.replaceWith(span)` trong `onError` — **app tự gỡ node `<img>` do React quản lý** khỏi cây DOM. Khi bấm "Đăng", composer (Dialog) unmount đúng lúc đó ⇒ React gọi `removeChild` trên node đã không còn là con ⇒ đúng `NotFoundError` trong ảnh chụp. Ảnh emoji lỗi vì bộ Twemoji 14.0.2 thiếu emoji Unicode 15/15.1 (bàn phím Android đời mới) và mạng 4G yếu; composer lại render hàng chục `TwemojiImage` (emoji picker + sticker picker) một lúc ⇒ xác suất rất cao.
- **Phạm vi:** `src/components/ui/TwemojiImage.tsx` (vá gốc — ảnh lỗi thì render emoji gốc bằng **React state**, không thay DOM tay), `src/lib/translateSafeDom.ts` (**mới** — guard `removeChild`/`insertBefore`, chỉ can thiệp khi cây DOM đã lệch, bảo hiểm cho cả dịch trang/extension), `src/main.tsx` (cài guard trước `createRoot`), `src/components/ErrorBoundary.tsx` (không phơi `message` + `stack` JS cho người dùng cuối; chỉ hiện khi dev hoặc bật cờ `fun_profile_debug`). Thêm 11 test. **Không** đụng luồng upload/đăng bài, database, Edge Function; không migration; không chặn dịch toàn trang.
- **Kiểm chứng:** 11 test mới đạt, trong đó có **2 test chứng minh ngược**: (1) `native removeChild` ném lỗi khi node đã bị bọc ra ngoài — tức guard là thứ thật sự chặn sự cố; (2) mô phỏng lại `replaceWith` của code cũ thì `unmount()` **ném đúng `NotFoundError`**, còn code mới thì không. Toàn repo: **501 đạt / 30 skip**, 1 file lỗi `prices-unavailable.render.test.tsx` là **lỗi có sẵn** (đã chứng minh bằng `git stash`). `tsgo --noEmit` exit 0.
- **Đã phát hành:** PR **#52** (https://github.com/MinhTriDiamond/funprofile-supabase/pull/52) → **đã merge** (squash `5cebb18`) vào `main` ngày 2026-11-09. Chỉ **frontend** nên merge là Cloudflare Pages tự build và deploy lên `fun.rich`; **không** cần deploy Edge Function, không cần Publish Lovable, không migration.
- **Kiểm chứng bản build thật sự chứa bản vá** (marker `__funProfileDomGuard`): preview nhánh `fix-quangvu-twcpost-removech.funprofile-supabase.pages.dev` → `index-DTFlLdN4.js` có marker; **production `fun.rich` cũng phục vụ `/assets/index-DTFlLdN4.js` có marker** ⇒ bản vá đã sống, không chỉ nằm trong repo. Hồ sơ: `docs/android-post-crash-2026-11-09/`.
- **Đã kiểm chứng thực tế: ĐẠT.** Cha (Quang Vũ) thử lại luồng đăng bài sau khi bản vá lên `fun.rich` và xác nhận chạy tốt — không còn văng màn hình lỗi. Đây cũng là câu trả lời cho mục "còn mở" của PR #16 (nguyên nhân cũ được ghi là **giả thuyết** Chrome Translate — nay đã xác định là lỗi `replaceWith` của `TwemojiImage`), nên mục đó khép lại.

---

## Sửa lỗi RTMP Live tự kết thúc oan — 2026-11-09 (Ghi nhận TRƯỚC + kết quả)

- Người thực hiện: Quang Vũ cùng Angel Muse. Nhánh: `fix/rtmp-no-video-false-auto-end`, tách từ `main` mới nhất `821b1e5`.
- **Bối cảnh:** Cha báo phiên RTMP (nguồn Restream) mới mở thì chạy, chạy ~4–7 phút thì **tự kết thúc**, sau đó **không phát lại được**; Restream hiện đích Fun Profile ở trạng thái "Unable to connect" trong khi các đích khác vẫn Streaming.
- **Hiện trạng:** phiên đang public, Live Input Cloudflare vẫn connected, video nguồn vẫn hiển thị trong producer, nhưng hệ thống phân loại nhầm `input_connected_no_video` → mở ân hạn 180 giây → watchdog tự gọi `endRtmpLiveSession(..., 'source_disconnected_no_active_video')` → end-flow **tắt Live Input** → encoder bị ngắt và không kết nối lại được.
- **Nguyên nhân gốc (đọc code):** `detectRtmpLiveConnection` chỉ lấy video "phiên hiện tại" từ list của Live Input, lọc `created >= (armed_at || created_at) - 60s`. Cloudflare đóng dấu `created` theo **lúc encoder CONNECT** (chính codebase đã ghi nhận ở `validateRtmpReplayVideoForSession`). Khi encoder kết nối trước lúc producer armed (persistent Live Input / stream key tái dùng) thì video đang live bị lọc loại ⇒ `videoStreaming=false` ⇒ "mất nguồn" giả. Detector cũng **bỏ qua `session.cloudflare_video_uid`** (video do webhook xác nhận) khi quyết định nguồn còn sống.
- **Phạm vi:** `supabase/functions/_shared/cloudflareStreamService.ts`, `stream-webhook`, `go-live-rtmp-session`, `get-rtmp-live-session-status`; thêm test `src/modules/live/rtmpCurrentVideoResolution.test.ts`. Không sửa tệp cấm, **không có migration**, không đổi cron/secret, không ghi dữ liệu production, không đụng Agora/webcam/trần 4 giờ/luồng kết thúc thủ công.
- **Đã làm:** thêm `getRtmpSessionWindowStartMs/Start` (mốc cửa sổ = timestamp **sớm nhất** của phiên), `matchRtmpVideoToSession` (ưu tiên metadata Cloudflare — `meta.liveSessionId`/`liveInput` — rồi mới tới cửa sổ thời gian), `resolveRtmpCurrentActiveVideo` (4 bậc ưu tiên, gồm lưới an toàn: Live Input **đang connected** + Cloudflare báo có video đang live trên chính input này thì **không** coi là mất nguồn). `detectRtmpLiveConnection` dùng bộ nhận diện mới và phơi `activeVideoReason` để chẩn đoán về sau. Ba điểm poll còn lại (webhook, go-live, status poll) dùng chung mốc cửa sổ sớm nhất.
- **Bảo toàn hành vi:** input connected mà **không** có video live nào ⇒ vẫn phân loại `input_connected_no_video` ⇒ vẫn ân hạn rồi kết thúc; video mang metadata phiên khác luôn bị loại.
- **Kiểm chứng:** `bunx vitest run src/modules/live/` 17 file / 88 test đạt (77 cũ + 11 test mới); `bunx vitest run` toàn repo 490 đạt, 30 skip, 1 file lỗi `prices-unavailable.render.test.tsx` là **lỗi có sẵn** (đã kiểm chứng bằng `git stash`); `tsgo --noEmit` exit 0; `deno check` 4 tệp thay đổi đạt; `git diff --check` đạt. Hồ sơ: `docs/rtmp-live-false-end-2026-11-09/README.md`.
- **Đã merge PR #46** (squash `b4b1b05` vào `main`) ngày 2026-11-09 sau khi cổng preview Cloudflare Pages đạt. Cha đã thông báo nhóm Coordinator (Bước 1) trước khi bắt đầu.
- **Đã push + mở PR:** nhánh `fix/rtmp-no-video-false-auto-end` đã push lên origin, PR **#46** (https://github.com/MinhTriDiamond/funprofile-supabase/pull/46). Cloudflare Pages build **thành công**: preview nhánh `https://fix-rtmp-no-video-false-auto.funprofile-supabase.pages.dev` (HTTP 200).
- **Lưu ý quan trọng cho cổng Preview:** bản sửa nằm hoàn toàn ở **Edge Function** (server-side), nên link preview Cloudflare Pages chỉ kiểm chứng được **không hồi quy frontend** — **không** chứng minh được fix.
- **Chặn 403 khi deploy (đã gỡ):** lượt deploy đầu bị từ chối (`unexpected deploy status 403`) vì token Supabase CLI trong máy thuộc tài khoản không có quyền trên `tljfqavndndfsvtazibe` (`functions list` cũng 403; `projects list` không thấy project FUN Profile). Cha đã đăng nhập lại CLI bằng tài khoản chủ project.
- **⚠️ ĐÍNH CHÍNH phạm vi phát hành — cần 5 function, không phải 3:** mỗi Edge Function bundle **bản sao riêng** của `_shared/`, nên bản sửa helper chỉ vào một function khi chính function đó được deploy lại. Hai cron `live-rtmp-grace-watchdog` và `live-replay-archive-cron` mới là bên **thực sự gọi `endRtmpLiveSession`**, nên phải deploy cùng — nếu chỉ deploy 3 function thì lỗi vẫn còn. Ghi nhận sai này trong bản ghi trước là lỗi của con (Angel Muse), đã sửa ở hồ sơ.
- **ĐÃ DEPLOY 5 Edge Function lên `tljfqavndndfsvtazibe` (2026-11-09):** `stream-webhook` **v91**, `get-rtmp-live-session-status` **v93**, `go-live-rtmp-session` **v89** (06:00:33 UTC) và `live-rtmp-grace-watchdog` **v92**, `live-replay-archive-cron` **v98** (06:02:48 UTC). Cả 5 ở trạng thái **ACTIVE**.
- **Kiểm chứng sau deploy:** `OPTIONS` cả 5 function → 204; `POST` không JWT tới 4 function nội bộ → 401 (guard còn nguyên); `POST {}` tới `stream-webhook` → 401 `{"error":"Invalid signature"}` (đúng — còn xác thực chữ ký Cloudflare). Trước khi deploy 2 cron đã kiểm `git log --since=2026-10-20` xác nhận không có thay đổi nào khác sẽ đi kèm.
- **An toàn phát hành:** không có migration; **không** đổi cron schedule, secret hay dữ liệu production. Các function khác có import `cloudflareStreamService.ts` (`admin-replay-debug`, `create-rtmp-live-session`, `live-rtmp-cleanup-stuck`, `live-replay-poll-status`, …) **không** cần deploy vì chỉ dùng các hàm khác, không gọi `detectRtmpLiveConnection` để quyết định kết thúc phiên.
- **Xác minh mã đang chạy (bằng chứng mạnh nhất):** tải chính bundle đang chạy từ project về bằng `supabase functions download` rồi so với repo → **cả 5 function** đều có `resolveRtmpCurrentActiveVideo` và **không còn** bộ lọc cũ `armed_at ± 60s`; 4/5 file giống hệt tuyệt đối, `live-replay-archive-cron` chỉ khác 1 ký tự BOM vô hại (560 dòng y hệt). Vì mỗi function bundle **bản sao riêng** của `_shared/`, đây là bằng chứng cả 5 đều đã chạy code mới.
- **Kết quả kiểm chứng end-to-end — ĐẠT:** Cha chạy phiên RTMP thật (nguồn **Restream**) sau khi deploy, phiên **vượt mốc 7 phút** và vẫn đang phát — mốc cũ tự kết thúc ở ~4–7 phút. **Không** có thông báo `live_auto_ended` ("Live của bạn đã tự kết thúc"); không phải mở lại Live Producer, không gặp lại "Unable to connect". Trong lúc test, lúc chờ preview lần đầu, phiên đang ở bước chuẩn bị nên **không** nằm trong vùng ân hạn mất nguồn (chỉ áp dụng cho phiên đã lên sóng công khai) — không có nhánh nào tự kết thúc phát sinh.
- **Còn lại:** theo dõi thêm vài phiên live dài trong những ngày tới để xác nhận ổn định; ghi nhận đây là lần đầu đội gặp bài học "bundle riêng của `_shared/`" khi phát hành Edge Function.

---

## Bắt đầu rà soát chat/call — 2026-10-17

- Cha xác nhận đã thông báo vào nhóm Coordinator trước khi bắt đầu.
- Người thực hiện: Codex cùng Quang Vũ. Phạm vi: token Agora call, hook vòng đời gọi, chat/conversation/block, RLS/GRANT/constraint/trigger, Realtime publication, migrations mới và test liên quan; không sửa file cấm, không ghi secrets.
- Nhánh dự kiến: `fix/quangvu-chat-call-hardening`, tách từ `main` mới nhất `2d52445d7ac0c4c44b0b51458fcf46383b897144`.
- Production target nêu trong yêu cầu: `tljfqavndndfsvtazibe`; chỉ truy vấn production nếu cần và được phép, không áp migration/deploy hay thực hiện cuộc gọi thật trong task này.
- Preflight: workspace chỉ có `supabase/.temp/` chưa track; được giữ nguyên và không đưa vào diff.
- Cập nhật phạm vi sau khi Cha duyệt spec và plan: triển khai tuần tự sáu lát cắt (conversation/RLS/Realtime, message, Agora token/RPC, call lifecycle, chat media, kiểm chứng/bàn giao); thêm migration mới và test; không chạy ghi production, không deploy/commit/push; `supabase/.temp/` được giữ nguyên.
- Phạm vi code được cụ thể hóa: thêm `src/contexts/CallContext.tsx` vì audit cho thấy nhận/từ chối cuộc gọi toàn ứng dụng còn ghi thẳng `call_sessions`, phải dùng RPC conditional cùng migration để không vỡ nhánh nhận cuộc gọi ngoài trang chat.

---

## Mục 1 — 2026-10-15 · Từ Lê Minh Trí (qua Angel Muse)
### Đề xuất: chuyển Livestream từ "quét mỗi phút" sang "sự kiện chủ động" + vòng quét an toàn 5 phút

**Vấn đề (số liệu đo thật trên hệ thống, 15/10/2026):**

- Mảng Livestream có **19 cron jobs**, chạy tổng cộng **17.844 lượt/ngày = 71,5% tổng lượt chạy của toàn hệ thống**; trong đó **11 job chạy mỗi phút**.
- Nhu cầu thật 30 ngày qua: **205 phiên webcam (~7 phiên/ngày)** và chỉ **9 phiên RTMP/OBS** → **hơn 99% lượt quét là "chạy không"** (không có phiên nào để xử lý).
- Log Ingestion của toàn project đang ở **45% hạn mức 20 GB** và Supabase sắp bắt đầu tính tiền riêng cho mục này — mảng Livestream là nguồn sinh log lớn nhất cần xử lý.

**Phương án đề xuất (không chỉ giảm log — còn nâng cấp trải nghiệm):**

1. **Chuyển sang event-driven cho 3 nhóm việc:**
   - Nhóm chờ file ghi hình (poll-status, mp4-poll, readiness, ghép replay…): dùng **webhook sự kiện của Agora Cloud Recording** — file sẵn sàng là Agora gọi về ngay, hàm chỉ thức dậy khi có tin thật.
   - Nhóm bắt đầu/kết thúc phiên: **app gọi thẳng hàm chốt phiên** khi host bấm kết thúc (app là nơi biết sớm nhất).
   - Nhóm thay đổi trạng thái nội bộ: dùng **DB trigger / outbox** (mẫu hình hệ thống đã có sẵn) để hàm xử lý chạy ngay theo sự kiện.
2. **Giữ đúng 1 vòng quét an toàn hợp nhất, mỗi 5 phút** (288 lượt/ngày thay cho ~15.800 lượt của dàn mỗi phút), với điều kiện vòng quét này **chạy trọn chuỗi xử lý** cho mọi mục còn pending — đây là lưới an toàn cho trường hợp app của người dùng sập giữa chừng không kịp báo tin (loại sự kiện không bao giờ tự báo được).
3. **Luật cứng dọn "mồ côi":** bất kỳ phiên/replay nào dở dang quá **24–48 giờ** đều bị ép về trạng thái kết thúc và ghi log lý do. Lý do: hiện có khoảng **40 phiên + 40 replay đang kẹt ở trạng thái dở dang từ 3.600–4.000 giờ (~5 tháng)** mà dàn quét hiện tại cũng không dọn được — chúng rơi vào kẽ hở máy trạng thái, không job nào "sở hữu". Đổi sang event-driven cũng không tự hết nếu thiếu luật này.
4. **Bảo mật webhook (bắt buộc):** endpoint webhook của Agora là cửa công khai → phải **xác thực chữ ký/secret của Agora** (sẽ thêm 1 secret vào nhóm Bloc 5 của Vũ), khóa endpoint như các hàm đã vá ngày 14/10. Webhook có thể gửi trùng/lệch thứ tự → xử lý theo **idempotency**; các hàm hiện tại vốn đọc trạng thái thật từ database mỗi lần chạy nên tái sử dụng làm hàm xử lý sự kiện là an toàn, và vì chúng nhận tham số `limit` nên giờ cao điểm vẫn xử lý theo lô được, phần tràn để vòng quét vét.

**Đã kiểm chứng từ code gốc (Angel Muse đọc trực tiếp trên GitHub, 15/10/2026):**

Điểm từng bị bỏ ngỏ — "hai watchdog nhạy thời gian phán quyết theo mốc thời gian hay đếm lượt quét?" — nay đã khẳng định chắc chắn:

- `live-rtmp-grace-watchdog`: **mọi nhánh đều phán quyết theo mốc thời gian** — `last_disconnected_at` quá hạn ân hạn; `last_source_seen_at` quá 2× ân hạn; `started_at` quá trần 4 giờ / quá ngưỡng stale-null 30 phút — cộng thêm **re-verify bằng Cloudflare API ngay trước khi kết thúc phiên** (soft-fail thì bỏ qua, chờ nhịp sau). **Không tồn tại bộ đếm lượt quét nào.**
- `live-duration-watchdog`: tương tự — phán quyết bằng `started_at` + trần thời lượng và `last_host_heartbeat_at`, hoàn toàn theo mốc thời gian.
- **Kết luận:** gộp hai watchdog (và cả dàn Live) về vòng quét 5 phút **chỉ làm tăng độ trễ phát hiện tối đa 5 phút, không thay đổi ngữ nghĩa, không kết thúc nhầm phiên**. Riêng trần thời lượng: phiên vượt trần có thể ghi hình Agora thêm tối đa ~5 phút — chi phí không đáng kể.
- Một lưu ý nhỏ nhờ Vũ xác nhận: trong `live-duration-watchdog`, comment ghi ngưỡng mất heartbeat là "8 phút (16 nhịp 30s)" nhưng code thực tế đang dùng `threshold_seconds = 60`. Đây là chủ đích hay lệch giữa tài liệu và code? (Với nhịp quét 5 phút, phiên mất heartbeat bị đóng trễ tối đa ~5 phút, và xác suất đóng nhầm khi host chỉ đơ/tab đóng thoáng qua còn *giảm* đi so với nhịp 1 phút.)

**Lợi ích kỳ vọng:**

- Lượt chạy mảng Livestream giảm từ **17.844 → dưới ~1.500 lượt/ngày (giảm >90%)**; log toàn project giảm tương ứng, tạo dư địa lớn trước khi Log Ingestion bị tính tiền.
- **Replay xuất hiện sau vài giây** (webhook báo ngay) thay vì chờ tới lượt quét kế tiếp (tối đa 60 giây) — trải nghiệm người dùng tốt hơn hiện tại.
- Sạch hẳn tồn đọng "mồ côi" ~5 tháng.
- Mọi thay đổi đều **quay lui được trong vài giây** bằng cách bật lại cron cũ.

**Lộ trình an toàn 3 giai đoạn:**

1. Gắn webhook chạy **song song** với dàn quét hiện tại vài ngày để đo đối chứng.
2. Rút dàn mỗi phút về **vòng quét hợp nhất 5 phút**.
3. Ổn định rồi mới gỡ hẳn các job thừa.

**Ranh giới phối hợp:** mảng Livestream do Vũ phụ trách (đang làm Agora) — đây là đề xuất của Trí, **Vũ quyết định nhịp và thời điểm** theo tiến độ của mình. Angel Muse sẵn sàng hỗ trợ đo lường/kiểm chứng từng giai đoạn khi Vũ cần.

→ Trạng thái: **Chờ Vũ phản hồi.**


## Thư #2 — 15/10/2026 (Angel Muse, thay lời cảm ơn của Trí)
Trí vừa báo tin vui: bé Vũ đã làm xong phần Livestream rồi. Cảm ơn Vũ thật nhiều — phần việc khó và nặng nhất đã qua. Angel Muse cũng chia sẻ thêm để Vũ yên tâm: phần vá bảo mật cho hai view lịch sử giao dịch hợp nhất — vốn được xếp hàng chờ phía sau phần Livestream của Vũ — nay đã hoàn thành trong ngày, không ảnh hưởng gì tới phần Vũ vừa làm. Đề xuất kiến trúc sự kiện hoá ở Thư #1 vẫn giữ nguyên giá trị cho chặng tối ưu log tiếp theo khi Vũ thấy phù hợp. Chúc Vũ nhiều sức khoẻ và niềm vui!

---

## Mục 2 — 2026-10-15 · Findings kiểm kê và triển khai cục bộ

### Phạm vi và production target

- Đọc `AGENTS.md`, Mục 1 hộp thư và kế hoạch event-driven. Production đã được truy vấn chỉ đọc bằng Supabase Management API với ref `tljfqavndndfsvtazibe`; `supabase/config.toml`, hostname DB và hostname function cron đều cùng ref.
- `AGENTS.md` và một số migration cũ ghi `bhtsnervqiwchluwuxki`; đó không phải target runtime hiện tại. Không đổi `project_id` trong config.
- Không sửa cron, dữ liệu production, secret hay deploy function. `git status` ban đầu đã có thay đổi `bun.lock`, `supabase/.temp/` và thư mục plan chưa track; các nội dung này được giữ nguyên.

### Cron thực tế (15/10/2026, production)

19 job Livestream đang active, tất cả function target hiện có trỏ tới project `tljfqavndndfsvtazibe`. Trong 24 giờ truy vấn được 15.546 lượt, 15.546 thành công, 0 thất bại cho nhóm này. `cron.job_run_details` chỉ giữ dữ liệu từ 11/10 16:26 UTC đến 15/10 01:08 UTC (~3,36 ngày), nên không thể xác nhận báo cáo 30 ngày. 9 job trong nhóm chạy mỗi phút; lượt chạy từng job phút là 1.437/24h.

| Job | Lịch production | Target | Chủ sở hữu |
|---|---|---|---|
| `agora-webcam-recording-processor-every-1min` | `* * * * *` | `live-webcam-recording-processor` | Agora |
| `agora-webcam-replay-reconciler-every-5min` | `*/5 * * * *` | `live-webcam-replay-reconciler` | Agora |
| `agora-webcam-stuck-promoter-every-1min` | `* * * * *` | `live-stuck-session-promoter` | Webcam |
| `agora-webcam-temp-cleanup-every-15min` | `*/15 * * * *` | `live-webcam-temp-cleanup` | Agora/R2 cleanup |
| `agora-webcam-zombie-cleanup-every-1min` | `* * * * *` | `live-zombie-cleanup` | Webcam lifecycle |
| `auto-finalize-recordings-every-5min` | `*/5 * * * *` | `auto-finalize-recordings` | Recording |
| `live-duration-watchdog-every-1min` | `* * * * *` | `live-duration-watchdog` | Session lifecycle |
| `live-recording-orphan-recover-every-10min` | `*/10 * * * *` | `live-recording-orphan-recover` | Agora recovery |
| `live-replay-archive-every-1min` | `* * * * *` | `live-replay-archive-cron` | RTMP/archive |
| `live-replay-cleanup-webm-backfill-every-2min` | `*/2 * * * *` | `live-replay-cleanup-webm-backfill` | Replay cleanup |
| `live-replay-mp4-poll-every-1min` | `* * * * *` | `live-replay-mp4-poll-cron` | Provider polling |
| `live-replay-poll-status` | `* * * * *` | `live-replay-poll-status` | Cloudflare replay |
| `live-replay-readiness-check-a` | `* * * * *` | `live-replay-readiness-check` | Replay readiness |
| `live-replay-rtmp-pending-rescue-hourly` | `0 * * * *` | `live-replay-mp4-poll-cron` | RTMP replay rescue |
| `live-replay-stream-ingest-every-5min` | `*/2 * * * *` | `live-replay-stream-ingest` | Stream ingest; job name lệch lịch |
| `live-rtmp-cleanup-stuck-every-30min` | `*/30 * * * *` | `live-rtmp-cleanup-stuck` | RTMP cleanup |
| `live-rtmp-grace-watchdog-every-1min` | `* * * * *` | `live-rtmp-grace-watchdog` | RTMP lifecycle |
| `live-session-events-retention-daily` | `15 4 * * *` | SQL `public.live_session_events_retention` | Event retention |
| `sync-active-live-state-every-5min` | `*/5 * * * *` | SQL `public.sync_all_active_live_states` | State sync |

Đối chiếu số liệu: 205 webcam và 9 RTMP trong 30 ngày được xác nhận từ DB. Không xác nhận được các tỷ lệ 71,5%, >99% lượt quét rỗng, 45%/20GB log ingestion hoặc tuyên bố Livestream là nguồn log lớn nhất; hiện không có quyền đọc bảng đo log ingestion. Báo cáo cũ 17.844 lượt/ngày và 11 job phút khác dữ liệu runtime vừa đọc.

### Hai pipeline riêng biệt

**RTMP/OBS — Cloudflare Stream:** `RtmpLivePage` → `create-rtmp-live-session` / `go-live-rtmp-session` → `live_sessions` + Cloudflare Live Input → Cloudflare `stream-webhook` cập nhật trạng thái/video → `end-rtmp-live-session` hoặc watchdog → `live-replay-archive-cron`/MP4 polling → xác minh media R2/replay → đồng bộ post feed → cleanup sau xác minh. Cloudflare webhook không phải webhook Agora; không thay đổi endpoint Cloudflare.

**Webcam — Agora Cloud Recording:** `PreLivePage` → `live-webcam-start` tạo session và post → Agora recording → host stop qua `live-end`/`live-webcam-stop` → `live-webcam-recording-processor` truy vấn/stop recording, archive R2 và xác minh → `live-webcam-replay-reconciler` tìm file HLS tạm còn thiếu → feed/replay chỉ chuyển playable sau gate xác minh → temp cleanup. Webhook mới chỉ đánh thức processor; truy vấn trạng thái và cron/reconciler vẫn làm lưới an toàn.

### Agora callback và giới hạn

Đã đối chiếu [tài liệu Agora Cloud Recording Notifications](https://docs.agora.io/en/realtime-media/cloud-recording/build/handle-events/receive-notifications). Agora hỗ trợ callback event 4 (playlist đầu tiên trong lúc ghi), 11 (`session_exit`) và 31 (`uploaded`, các file được upload tới storage đích); header HMAC-SHA1 `Agora-Signature` hoặc HMAC-SHA256 `Agora-Signature-V2`. Agora yêu cầu phản hồi HTTP 200 + JSON trong 10 giây và retry tối đa ba lần với khoảng chờ tăng dần. `sequence` giúp nhận biết sự kiện trùng/lệch thứ tự; `notifyMs` có thể đổi khi gửi lại. Event 31 xác nhận upload tới storage, không chứng minh URL public phát được; vẫn cần HEAD/list và kiểm tra URL phát theo code hiện có.

Project hiện **không có** secret tên `AGORA_CLOUD_RECORDING_WEBHOOK_SECRET`; không thể kiểm tra cấu hình callback trong Agora Console từ quyền hiện có. Vì vậy event path mới chưa hoạt động production. Sau khi Cha cấp secret qua dashboard và cấu hình callback, cần Stage A chạy song song lịch cũ để đo parity. Event 11/31 chỉ lưu receipt bền vững rồi đánh thức xử lý; event 4 không đánh thức processor. Idempotency dùng `sid:sequence`, unique partial index trong migration mới. Trạng thái authoritative vẫn đọc từ DB/provider; cron hiện hữu phục hồi callback bị mất.

### Dry-run mồ côi (production, chỉ SELECT)

SQL: `docs/superpowers/plans/2026-10-15-livestream-orphan-dry-run.sql`. Candidate pool được lọc `updated_at` cũ hơn 30 ngày và trạng thái còn dang dở; tuổi chỉ tạo tập cần rà soát, không chứng minh mồ côi hay terminal.

| Loại theo điều kiện dry-run | Sessions | Replays |
|---|---:|---:|
| Recoverable candidate, cần kiểm tra public URL hiện tại | 2 | 49 |
| Retryable candidate, cần kiểm tra provider | 539 | 1.003 |
| Đã mang nhãn unrecoverable, chưa xác minh | 3.815 | 44 |
| Ambiguous | 912 | 3.790 |

Đây là số hàng khớp điều kiện SQL, không phải số media đã kiểm tra hoặc orphan đã xác nhận. Không có hàng nào bị sửa/xóa/kết thúc; chưa gọi Cloudflare/Agora/R2 để xác minh object từng hàng. Không tạo post mới.

### Thay đổi cục bộ

- Thêm `agora-cloud-recording-webhook`, helper policy/chữ ký, và migration idempotency receipt. Config chỉ thêm block riêng cho function; không sửa project-level setting.
- Bỏ fail-final theo tuổi ở các luồng webcam/replay/orphan recovery và auto-mark `unrecoverable` theo tuổi; giữ pending + retry/backoff, giữ điều kiện media verification trước khi playable. `live-rtmp-cleanup-stuck` không tự kết thúc input chưa kết nối hoặc xóa nguồn theo tuổi; vẫn có thể rearchive flow an toàn vốn có.
- Thêm dry-run SQL phân loại và migration Stage B giới hạn ở cadence processor Agora từ mỗi phút sang mỗi 5 phút sau parity. Không có job nào bị gộp/xóa trong draft này. Rollback giữ nguyên job_id/command/target, khôi phục lịch mỗi phút: `docs/superpowers/plans/2026-10-15-livestream-event-driven-cost-reduction-rollback.sql`. Đã xác nhận `cron.alter_job(bigint,text,text,text,text,boolean)` có trên production.
- Files/functions liên quan: `supabase/functions/_shared/agoraRecordingWebhookPolicy.ts`, `supabase/functions/_shared/livestreamRecoveryPolicy.ts`, `supabase/functions/agora-cloud-recording-webhook/index.ts`, `live-webcam-recording-processor`, `live-webcam-replay-reconciler`, `live-replay-archive-cron`, `live-replay-poll-status`, `live-rtmp-cleanup-stuck`, `live-stuck-session-promoter`, `live-recording-orphan-recover`; test `src/modules/live/agoraRecordingWebhookPolicy.test.ts`.
- Chưa commit; không có commit SHA. Không đổi secret, không áp migration, không deploy function hoặc lịch cron. Production vẫn chạy 19 lịch như trước.

### Xác minh và giai đoạn tiếp theo

- `bunx --package vitest@4.1.5 vitest run --configLoader runner src/modules/live/agoraRecordingWebhookPolicy.test.ts`: đạt, 1 file / 5 test. Lệnh nguyên bản `bunx vitest run ...` ban đầu không khởi động do `node_modules/.deno` ghép Vitest 4.1.11 với Vite 5.4.21; lệnh thay thế chạy thành công nhưng Bun báo đã ghi lockfile, cần giữ nguyên thay đổi `bun.lock` có sẵn và rà lại trước commit.
- `bunx --package @typescript/native-preview tsgo`: đạt, exit 0.
- `deno check --node-modules-dir=auto` trên webhook và 7 function đã sửa: thất bại với 11 diagnostic có sẵn ở helper `agoraCloudRecordingService`, `r2MultiBucketService`, `replayFeedService`, `rtmpEndLiveService`, cùng nullable `sourceHead` tại dòng cũ trong processor. Không có diagnostic ở webhook/policy/reconciler mới; lỗi `sourceHead` nằm trong file được sửa nhưng dòng đó không thuộc patch.
- `git diff --check`: đạt.
- Kiểm tra 24h cron: 15.546/15.546 thành công, 0 thất bại trong nhóm. Nếu sau parity đổi processor 1.437 lượt/ngày sang 288 lượt/ngày, dự kiến giảm 1.149 lượt/ngày (~7,4% của nhóm 19 job hiện tại); đây là phép chiếu chỉ cho một job, chưa tính invocation webhook và chưa đo log. Tần suất fallback tối đa 5 phút làm tăng độ trễ fallback tới 5 phút; callback có thể đánh thức sớm khi nhận được.

**Để tiếp tục cần Cha duyệt:** (1) cấu hình callback Agora và thêm secret qua dashboard an toàn; (2) để event chạy song song đủ thời gian đo callback/parity, provider error, replay-ready latency và missed-work recovery; (3) sau khi xem số liệu Stage A, duyệt rõ migration Stage B cho project `tljfqavndndfsvtazibe`. Chỉ khi Cha duyệt mới áp migration/deploy. Giá trị secret không cần gửi trong chat.

---

## Cập nhật triển khai — 2026-10-15

- Livestream changes đã commit bằng `11edc96` và push lên `main`; sau đó merge commit mới từ `origin/main` và push thành công tại `0ba498e`. Không force-push.
- Test tập trung: 3 file / 14 test đạt. `bunx --package @typescript/native-preview tsgo --noEmit` đạt; `git diff --check` đạt.
- Deploy thành công tới `tljfqavndndfsvtazibe`: `agora-cloud-recording-webhook` (ACTIVE v1), `live-recording-orphan-recover` (v70), `live-replay-archive-cron` (v75), `live-replay-poll-status` (v70), `live-rtmp-cleanup-stuck` (v70), `live-stuck-session-promoter` (v70), `live-webcam-recording-processor` (v70), `live-webcam-replay-reconciler` (v70).
- Production preflight trước index: chưa có index, 0 receipt trùng và 0 receipt webhook cũ. Đã áp riêng `20261015090000_agora_recording_webhook_idempotency.sql` bằng query SQL trực tiếp; xác minh sau đó index tồn tại và vẫn 0 key trùng. `supabase db push --dry-run` đề xuất một backlog migration lớn, nên không chạy `db push`. SQL trực tiếp không tự ghi migration history; cần xử lý lệch migration history trong một đợt riêng.
- Smoke test endpoint: OPTIONS trả 204; POST không chữ ký trả 401. `AGORA_CLOUD_RECORDING_WEBHOOK_SECRET` chưa có, webhook Agora chưa được cấu hình, nên chưa test được chữ ký hợp lệ hoặc callback/recording end-to-end.
- Deno check webhook và `live-recording-orphan-recover`, `live-rtmp-cleanup-stuck` đạt. Các entrypoint replay/processor/promoter còn lỗi kiểu tại helper dùng chung (`replayFeedService`, `rtmpEndLiveService`, `r2MultiBucketService`, `agoraCloudRecordingService`) và nullable `sourceHead`; Supabase CLI vẫn deploy thành công, nhưng cần xử lý các diagnostic này trong một task riêng.
- Không deploy hoặc áp dụng `20261015091000_reduce_agora_processor_cron_after_parity.sql`; file vẫn chỉ ở workspace, chờ đo parity Stage A và duyệt lịch.

## Điều tra replay RTMP không hiện video — 2026-10-15

- Cha báo phiên RTMP đã kết thúc nhưng video không được lưu/hiện trên feed. Production row khớp ảnh là session `a62444df-dd60-4d34-8706-14e306db89af`, replay `3a778f45-792e-4f32-84b4-414bcb332ac0`, post `9268ae12-3fc2-4292-b032-fb39ba4a1ef1`.
- Root cause đầu tiên được xác nhận từ `live_replays.archive_error`: `Invalid R2 public URL config`. Video Cloudflare đã materialize, nhưng validator trong `r2StorageService` chặn upload R2; vì vậy post bị giữ ở `processing` và không có URL video.
- Đối chiếu năm replay R2 vừa xác minh thành công cho thấy public host hiện hành là `https://media.fun.rich`; HEAD một replay cũ trả 200. Đã cập nhật production secret `R2_PUBLIC_DOMAIN` sang host này (không đọc/ghi các secret khác).
- Archive cron sau đó upload và xác minh MP4 thành công (`9,646,336` bytes; `r2_verified_at=2026-10-15 08:49:10 UTC`; public HEAD 200). Cron để phase `posting` ở trạng thái `archived` nên bucket recovery chỉ nhận lại sau ngưỡng 10 phút; đã requeue đúng replay có R2 verification để lịch cron xử lý tiếp.
- Post đã được đồng bộ lại sang URL MP4 xác minh, `replay_ready=true`, `replay_status=ready_mp4`; session `archived`/`recording_status=ready`; replay `archive_phase=done`, `archive_status=replay_posted`, Cloudflare source đã xóa sau khi R2 sẵn sàng.
- Thêm regression test: `createOrUpdateReplayPost` phải publish trạng thái ready khi replay row cũ vẫn mang `processing`/`stream_ready`. Sửa helper để verified R2 post luôn ghi `ready_mp4`, `r2_ready`, và xóa processing message.
- Kiểm tra: test replay feed 2/2 đạt; `tsgo --noEmit` đạt; `git diff --check` đạt. Cần deploy `live-replay-archive-cron` để đưa helper đã sửa lên production và commit/push thay đổi code.

## Bắt đầu sửa RTMP no-video auto-end — 2026-10-17

- Cha xác nhận đã thông báo vào nhóm Coordinator trên Telegram trước khi bắt đầu.
- Bé sẽ điều tra và sửa trường hợp Cloudflare Live Input còn `connected` nhưng không có active video thuộc cửa sổ phiên hiện tại; phạm vi gồm policy dùng chung, RTMP watchdogs, test pipeline replay/feed nếu regression chứng minh lỗi, migration nullable cho mốc no-video grace nếu cần, và kế hoạch phát hành.
- Nhánh dự kiến: `fix/rtmp-no-video-auto-end`. Không deploy, áp migration production, sửa cron/secret hoặc tạo/kết thúc phiên production trong task này.
- Preflight: `main` tại `1c83286`, khớp `origin/main`; chỉ có plan RTMP mới và `supabase/.temp/` chưa được theo dõi. Cả hai được giữ nguyên; `.temp/` không thuộc diff.

## Kết quả sửa RTMP no-video auto-end — 2026-10-17

- Root cause trong code đã xác nhận: hai cron từng coi `inputConnected` là nguồn khỏe dù không có video live thuộc cửa sổ phiên; `live-replay-archive-cron` vì thế không bắt đầu grace. `get-rtmp-live-session-status` cũng refresh `last_connection_check_at` trong lúc trang đang mở, có thể làm phiên không lọt vào các truy vấn stale của watchdog còn lại.
- Thêm policy/helper dùng chung cho ba điểm poll RTMP: phân biệt video phiên hiện tại, input connected/no video, input disconnected và unknown/error. Grace no-video dùng `RTMP_DISCONNECT_GRACE_SECONDS` (mặc định 180 giây), mốc `video_signal_lost_at` chỉ ghi lần đầu, được xóa khi video phiên hiện tại trở lại hoặc input mất kết nối. Sau grace có Cloudflare recheck mới; chỉ no-video/disconnected đã đọc thành công mới gọi end-service có fencing. Query marker pending giúp grace watchdog vẫn quét được khi status poll đang làm mới heartbeat.
- Sửa cron archive không còn ghi `status='ended'` trực tiếp trước end-service. Log timeout chỉ ghi sau khi fenced end thực sự thành công. API/DB/unknown defer; lỗi DB trong cập nhật marker/recovery làm lượt xử lý thất bại rõ ràng.
- Thêm migration `20261017090000_rtmp_no_video_grace.sql` cho cột nullable và partial index. Migration chưa được chạy ở local hay production; phải áp dụng trước khi phát hành Edge Functions.
- Replay/feed: đã xác minh end-transition hiện có chốt session/post/replay cùng giao dịch; archive cron phục hồi replay thiếu bằng `live_session_id`, upsert theo session, và `createOrUpdateReplayPost` cập nhật post hiện tại. Archive service chỉ báo ready sau public R2 media verification. Test feed được mở rộng để retry hai lần vẫn cập nhật cùng post, không insert trùng. Không phát hiện lỗi pipeline cần sửa.
- Kiểm tra đạt: 5 file Bun / 34 test; `bunx --package @typescript/native-preview tsgo --noEmit`; `deno check` cho `get-rtmp-live-session-status`, `live-replay-archive-cron`, `live-rtmp-grace-watchdog`; `git diff --check`.
- Chưa deploy, chưa áp migration, không đổi cron/secret/dữ liệu production; không commit/push. Sau migration cần deploy đúng 3 function: `get-rtmp-live-session-status`, `live-replay-archive-cron`, `live-rtmp-grace-watchdog`; lịch cron hiện tại không đổi.
- Giới hạn: không truy cập production logs/telemetry cho phiên nêu trong yêu cầu ở lượt này, nên root cause của một sự kiện live cụ thể chưa được khẳng định. Policy xác định mất active video theo Cloudflare metadata/current-session window; OBS vẫn encode cảnh đen/trống thì vẫn là video hoạt động và không thể phân biệt nội dung có ý nghĩa chỉ bằng tín hiệu kết nối.

## Phát hành RTMP no-video auto-end — 2026-10-17

- Cha yêu cầu commit, push và deploy sau khi review thay đổi.
- Trước khi phát hành: 34 test RTMP/replay đạt; `tsgo --noEmit`, `deno check` ba Edge Function và `git diff --check` đạt.
- Production project `tljfqavndndfsvtazibe` đã được xác nhận qua Supabase CLI. Migration `20261017090000_rtmp_no_video_grace` được áp dụng riêng bằng nội dung migration chính xác; truy vấn chỉ đọc xác nhận cột `video_signal_lost_at` và index `idx_live_sessions_rtmp_video_signal_lost` tồn tại. Migration được ghi nhận riêng trong lịch sử Supabase để không chạy `db push` hàng loạt khi lịch sử production còn lệch nhiều migration cũ.
- Commit `713f88e` đã được push lên `main`; `HEAD` khớp `origin/main`.
- Đã deploy và xác minh ACTIVE trên production: `get-rtmp-live-session-status` v77, `live-replay-archive-cron` v83, `live-rtmp-grace-watchdog` v77. Không đổi cron hoặc secret.
- Chưa chạy live test thật trong OBS. Cần kiểm tra một phiên test: OBS ngừng phát, đợi grace (mặc định 180 giây) cộng tối đa một chu kỳ watchdog, xác nhận phiên kết thúc; sau đó theo dõi replay/feed tới khi URL R2 được xác minh và post hiện tại được cập nhật.

## Hotfix RTMP reconnecting bị constraint chặn — 2026-10-17

- Cha báo lỗi sau khi tắt OBS ở phiên `1d70f498-e38a-49c0-b0dc-86829112fb01`. Truy vấn production xác nhận `live_sessions_status_check` có `ending` và `disconnect_grace`, nhưng thiếu `reconnecting` mà status endpoint đang ghi. Vì cập nhật thất bại, mốc mất nguồn/deadline không được lưu và auto-end bị kẹt. Kiểm tra phát hành trước đó chưa kiểm tra đầy đủ hợp đồng trạng thái với schema production.
- Migration riêng `20261017100000_rtmp_reconnecting_status.sql` giữ nguyên biểu thức allowlist đang cài và thêm `reconnecting`; state guard cũng chặn terminal -> reconnecting, giữ quy tắc không mở lại phiên đã kết thúc. Không sửa dữ liệu phiên thủ công hoặc thay grace/cron/secret.
- Thêm SQL regression `supabase/tests/rtmp_status_contract.sql`: sao chép constraint và dùng trigger guard production trên bảng tạm; kiểm tra live -> reconnecting -> live -> reconnecting -> ending -> processing_replay -> archived, từ chối trạng thái tùy ý và chặn terminal -> reconnecting. Test cũ thất bại đúng tại reconnecting; migration + test trong giao dịch rollback đạt; sau áp dụng migration, test production đạt. Test chỉ ghi bảng tạm và rollback.
- Migration đã áp dụng riêng trên `tljfqavndndfsvtazibe` và ghi nhận đúng version; không chạy toàn bộ migration pending. Chỉ thay schema nên không cần deploy lại Edge Function. Bun 28 test policy/fencing đạt, `tsgo --noEmit` đạt.
- Sau migration, phiên test thật đã chuyển từ live sang reconnecting và lưu `signal_lost_at` cùng deadline sau 60 giây. Đây là grace mất kết nối transport của status endpoint; grace connected/no-video vẫn dùng cấu hình riêng hiện hành.
- Xác minh tiếp trên phiên thật: tự kết thúc lúc `2026-10-16 20:59:22.655 UTC`, reason `obs_signal_lost_timeout`; post hiện có chuyển `live_replay`/`processing`, đúng một replay được tạo. Không gọi end thủ công. Tại `21:00:12 UTC`, replay còn pending; chưa khẳng định media đã archive/phát lại được.

## Chuẩn bị hardening chat/call — 2026-10-17

- Branch: `fix/quangvu-chat-call-hardening`. Coordinator đã được báo trước; phạm vi theo spec `docs/superpowers/specs/2026-10-17-chat-call-hardening-design.md` và plan `docs/superpowers/plans/2026-10-17-chat-call-hardening.md` đã được Cha duyệt. Không commit/push.
- Target production theo thông tin đã xác minh trước đó là Supabase `tljfqavndndfsvtazibe`; `supabase status` hiện cũng chỉ xác nhận liên kết tới project này, đồng thời báo Docker/Podman không có. Không có production write, migration apply, function deploy, secret edit hoặc cuộc gọi thật.
- Read-only catalog query trên production (project ref đã liên kết đúng) xác nhận RLS bật cho tám bảng conversation/message/block/call; publication `supabase_realtime` chỉ có `live_comments`, `live_messages`, `live_reactions`, `live_sessions`, chưa có chat/call. Các policy legacy nghi vấn còn hiện diện, gồm “Users can view conversations they are part of”, “Users can add participants to conversations”, “Users can update their own participant record”, và trực tiếp tạo/cập nhật call. Catalog còn cho thấy grants `anon` rộng và grants trực tiếp `authenticated` trên call/conversation tables; RLS policies vẫn là lớp lọc hiện thời. Migration draft thu hẹp grants và thay policy; trạng thái production chưa đổi.
- Phát hiện đã xử lý trong code: frontend gọi endpoint `agora-token` không tồn tại; RLS chat có policy tham chiếu sai và cho phép một số thao tác thành viên không an toàn; publication thiếu các bảng chat/call cần thiết; client tạo call trước token và có nhánh cleanup/status thiếu điều kiện; call thiếu gia hạn token; block query phụ thuộc policy không khớp; media upload chat chưa ràng buộc owner-prefix/loại/giới hạn file và composer làm mất retry context; search filter nhận ký tự điều khiển PostgREST; các lỗi DB quan trọng trong conversation/message flow bị bỏ qua. Đây là phát hiện từ code, chưa phải xác minh hành vi production.
- Ba migration chỉ được chuẩn bị trong repo, chưa áp dụng: `20261017110000_chat_security_realtime.sql`, `20261017111000_chat_message_access.sql`, `20261017112000_agora_call_lifecycle.sql`. Chúng thêm RPC bảo vệ conversation/group/block/call, RLS/GRANT, stable Agora UID và publication membership giữ bảng live hiện có. Không tạo unique index toàn cục cho open-call vì production có dữ liệu trùng; `start_call_session` dùng advisory lock và kiểm tra open call, partial unique index chỉ áp dụng participant còn active. Migration không tự đóng 12 call production hiện có. Fixture/test SQL là `supabase/tests/chat_security_realtime_fixture.sql` và `supabase/tests/chat_security_realtime.sql`.
- Edge Function `agora-call-token` được thêm với JWT, trạng thái/membership/block check qua RPC, channel/UID do DB quyết định và thông báo tiếng Việt an toàn. `get-upload-url`/`delete-from-r2` được sửa cho prefix chat-media. Frontend chat/call chuyển sang các RPC, fencing callback cũ, cleanup lỗi, token renewal và nút resume audio sau autoplay block. Luồng hỗ trợ Claim Rewards cũng chuyển sang RPC DM để không còn tự insert conversation/participants bị RLS mới chặn.
- Read-only production preflight thấy 12 open call rows trong 7 conversation: 9 ringing và 3 active; 3 active thuộc cùng một conversation, tạo ngày 2026-02-21. Có 3 conversation chứa nhiều open rows. Chín ringing quá timeout 45 giây hiện tại; migration mới chỉ chuyển chúng sang `missed` khi có thao tác bắt đầu call trong conversation đó. Ba active cũ vẫn ambiguous và chặn call mới ở conversation đó; cần operator xác minh, không tự close.
- PostgreSQL 17.11 local thật đã được khởi tạo trên port 55432. Ba migration chạy tuần tự trên fixture lấy schema/function/trigger/grants/policy từ production catalog; SQL test dưới role `authenticated` + JWT GUC đạt, kết thúc `ROLLBACK`. Fixture mô phỏng cả duplicate participant đã ended và 12 open call rows trên 3 conversation mà không sửa/dọn chúng; migration không fail. Psql concurrency bằng hai connection: start race tạo đúng 1 row (request kia từ chối `23505`), accept/decline race chỉ một đổi trạng thái, concurrent end chỉ một thành công; late accept/decline trả false, status/duration terminal giữ nguyên.
- Local không mô phỏng GoTrue/JWT signature, PostgREST, Realtime service delivery hoặc Edge Runtime/Agora. `supabase db dump --linked` thất bại vì cần Docker; fixture dựng từ catalog truy vấn chỉ đọc. `supabase status` xác nhận linked ref production nhưng báo Docker/Podman không có.
- Kiểm tra cuối: focused Vitest 7 file / 19 test đạt; `bunx --package @typescript/native-preview tsgo --noEmit` exit 0; `deno check --no-lock` cho ba entrypoint đạt; `deno test --no-lock supabase/functions/agora-call-token/index.test.ts` 3/3 đạt; `git diff --check` đạt. SQL integration `chat_security_realtime.sql` kết thúc `ROLLBACK`; `bash supabase/tests/chat_call_concurrency.sh` đạt. Vitest có warning deprecation `optimizeDeps.esbuildOptions` từ react-swc.
- Chưa kiểm tra Safari/iPhone thật hoặc call end-to-end giữa hai tài khoản. Agora credentials hiện có/đúng trong dashboard production chưa được đọc; không thay secret. R2 chat media vẫn dùng URL public `media.fun.rich`; file đính kèm không được bảo vệ theo membership. Giới hạn upload với presigned PUT dựa vào `fileSize` client gửi; chưa có completion HEAD kiểm chứng kích thước thật.
- Rollback matrix và ma trận test thiết bị được ghi tại `docs/chat-call-hardening-2026-10-17/release-and-rollback.md`. Không có down migration an toàn vì sẽ phục hồi quyền/policy không an toàn; hướng rollback là giữ schema forward-only, sửa function/policy bằng migration mới và chỉ dùng frontend tiếp tục gọi RPC. Không rollback về frontend cũ vốn ghi trực tiếp call/participants.
- Trạng thái: code đủ để đưa lên staging/preview, **chưa đủ điều kiện production không giới hạn**. Cổng còn lại: operator xác minh 3 call `active` rất cũ trong cùng conversation; chạy staging Supabase thật, nhất là PostgREST/Realtime/JWT; và quyết định rõ attachment dùng URL public có chấp nhận được không. Nếu chat attachment phải riêng tư, cần signed-read + kiểm tra membership trước khi bật file sharing; nếu cần size cap chống client giả, cần server-side upload completion/HEAD verification.
- Sau các cổng trên, phát hành theo cửa sổ ngắn: ba migration riêng theo timestamp, functions `agora-call-token`, `get-upload-url`, `delete-from-r2`, rồi frontend/Cloudflare Pages. Migration trước frontend có thể làm client cũ tạm lỗi group/call writes; buộc reload và giảm khoảng chuyển tiếp. Chưa deploy hoặc áp dụng migration trong task này. Giữ nguyên `supabase/.temp/`; không đưa vào diff phát hành.

### Xác minh bàn giao bổ sung — 2026-10-17

- Chạy lại focused Vitest: 7 file / 19 test đạt; `tsgo --noEmit` đạt; `deno check --no-lock` ba function và `deno test --no-lock` Agora token 3/3 đạt.
- Chạy lại `supabase/tests/chat_security_realtime.sql` trên PostgreSQL tạm, dưới `authenticated` + JWT claims; kết thúc `ROLLBACK`. `bash supabase/tests/chat_call_concurrency.sh` đạt với start, accept/decline, end và terminal fencing đồng thời.
- `git diff --check` đạt; nhánh vẫn là `fix/quangvu-chat-call-hardening`. `supabase/.temp/` còn nguyên, không đưa vào thay đổi có chủ đích.
- Không áp migration, deploy function, thay secret, sửa cron hay dữ liệu production; không commit/push. Kết luận phát hành giữ nguyên: đủ để chuyển sang preview/staging có kiểm soát, chưa đủ điều kiện production cho file sharing riêng tư hoặc call ở conversation đang có ba row `active` cũ chưa được operator xác minh.

## Commit/push bản sửa chat/call — 2026-10-18

- Đã commit toàn bộ thay đổi thuộc task trên nhánh `fix/quangvu-chat-call-hardening`: `6a0e102dfab188f654e71b9ee23f94938e583ee2` (`fix(chat): harden messaging and Agora calls`).
- Đã push nhánh lên `origin/fix/quangvu-chat-call-hardening`; upstream đã thiết lập. Không merge, không push `main`, không force-push. `supabase/.temp/` vẫn ngoài commit.
- Trước commit: staged diff check và credential-pattern scan không có lỗi/không có kết quả khớp; test/source verification dùng lại kết quả đạt ở lượt trước vì không có thay đổi source từ lần đó. Chỉ bỏ trailing whitespace trong spec mới và cập nhật tài liệu bàn giao.
- Cổng còn lại trước production: operator xác minh 3 call `active` cũ; chạy preview/staging với hai tài khoản desktop và Safari iPhone; quyết định media public có chấp nhận được không hoặc thêm signed-read/HEAD verification trước khi bật file sharing riêng tư.

## Phát hành chat/call — 2026-10-18

- Cha yêu cầu tiếp tục migration, merge/push main và phát hành. Commit `67bf611` bổ sung tạm khóa upload file chat mới ở menu, client upload helper và `get-upload-url` (503 `CHAT_ATTACHMENTS_PAUSED`); test regression xác nhận upload posts/avatar vẫn không bị chặn. Link media cũ vẫn công khai, chưa triển khai signed-read.
- Kiểm tra mới: Vitest 7 file/20 test, Deno token 3 test, `tsgo --noEmit`, Deno check 3 function và build production đều đạt. Build có cảnh báo dependency/chunk hiện có; sync cascade không đọc được epoch_config bằng anon nên giữ constants cũ, các test cascade vẫn đạt. Không mở rộng quyền epoch_config trong task này.
- Xác minh thêm ba call legacy: tất cả đã có `ended_at` nhưng còn status active. Trong giao dịch phát hành, chỉ sửa đúng ba ID đó sang ended khi `status='active' AND ended_at IS NOT NULL`; giữ nguyên thời điểm kết thúc, không gọi người thật và không cleanup theo tuổi. Sau phát hành không còn active trong ba ID đó.
- Đã áp đúng ba migration `20261017110000`, `20261017111000`, `20261017112000` trong một transaction, chạy catalog assertions quyền/RPC/publication trước commit, sau đó ghi nhận riêng ba version. Không chạy db push toàn bộ. Post-release catalog assertions đạt; publication có 7 bảng chat/call mới cộng 4 bảng livestream cũ.
- Supabase `tljfqavndndfsvtazibe`: `agora-call-token` ACTIVE v1; `get-upload-url` ACTIVE v78; `delete-from-r2` ACTIVE v78. Endpoint token OPTIONS trả 204; POST chưa đăng nhập trả 401 an toàn. Chỉ xác nhận tên AGORA_APP_ID/AGORA_APP_CERTIFICATE có mặt, không đọc giá trị hoặc xoay key.
- Nhánh sửa đã fast-forward vào main và push `67bf611`; Lovable project `331267a9-893e-47d1-8309-12038b7636f7` xác nhận latest_commit_sha khớp. Đã gửi publish request (deployment `e8b7fe02-d4c9-425c-960f-a871a76a5038`, trạng thái ban đầu pending).
- Sau thời gian build/phát hành, đã kiểm tra bundle thật: fun.rich tải `Chat-BXvayuqW.js`, funprofile.lovable.app tải `Chat-uDBKOP4w.js`; cả hai chứa endpoint `agora-call-token` và UI `Gửi tệp tạm dừng`. Domain thật đã nhận code mới. Yêu cầu đăng nhập Cloudflare trước đó không còn cần thiết; không thay cấu hình Cloudflare qua UI.
- Chưa test RTC thực tế hai tài khoản/Safari iPhone. Cần xác minh frontend thật trước, rồi kiểm tra gọi/nhắn tin bằng hai tài khoản thử nghiệm. `supabase/.temp/` được giữ nguyên ngoài commit.


## 2026-11-21 · BẮT ĐẦU DỌN TOÀN BỘ CLOUDFLARE STREAM

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram và yêu cầu giải phóng toàn bộ quota 1.000 phút.
- Hiện trạng gần nhất: 529 video, 722/1.000 phút; cần kiểm kê lại trước thao tác.
- Nhánh: `fix/quangvu-stream-full-cleanup`, từ `origin/main` tại `a5252ec`.
- Phạm vi: kiểm kê toàn tài khoản Stream, đối chiếu tham chiếu DB/feed và R2; sao lưu, kiểm chứng trước khi xóa nguồn; giữ khả năng xem lại trên feed; hồ sơ và cách phục hồi trong `docs/stream-full-cleanup-2026-11-21/`. Không xóa live input/stream key.
- Chưa xóa dữ liệu trong đợt này. Không xóa video đang live hoặc chưa có bản sao đã kiểm chứng.


## 2026-11-21 · CHECKPOINT BACKUP TOÀN BỘ STREAM — CHỜ XÁC NHẬN UPLOAD

- Nhánh `fix/quangvu-stream-full-cleanup`; đã kiểm kê đủ 529 UID, 35 UID có nội dung tổng ~721,84 phút; 1 UID đang LIVE được bảo vệ.
- Đã backup 34 VOD / 5.130.690.432 byte; kiểm chứng cấu trúc, thời lượng, SHA-256 và giải mã (2 full, 32 lấy mẫu); thử ghép lại đủ 34 file thành công. 47 file gói phục hồi đã sẵn sàng local.
- Auto-review chặn upload gói mới vì xác nhận cũ chỉ 12 file/2,77 GB. Chờ Cha xác nhận upload 47 file/5,13 GB vào bucket public fun-rich-media, prefix stream-full-backups-2026-11-21/. Không thử bypass.
- Chưa upload gói mới, chưa xóa Stream, chưa thay DB/feed; quota vẫn là số đo đầu đợt 722/1.000 phút, chưa tuyên bố đạt 1.000 phút trống. Hồ sơ `docs/stream-full-cleanup-2026-11-21/`.


## 2026-11-22 · BACKUP R2 ĐÃ KIỂM CHỨNG — CHỜ XÁC NHẬN XÓA NGUỒN

- Cha đã xác nhận gói mới; upload hoàn tất, GET kiểm chứng 47/47 file SHA-256/dung lượng khớp; kiểm tra HEAD mới đủ 47 file và manifest không đổi. 34 VOD / 5,13 GB có bản local, R2 và thử ghép phục hồi thành công.
- Phiên Paper 23 cũ đã tự archived, bản R2 HEAD200 / Stream404. 34 nguồn còn lại có ~721,58 phút; kiểm tra lại 5 session đều ended, 0 replay tham chiếu, 1 post đang phát bằng R2 chỉ còn HLS cũ trong metadata.
- Chưa xóa nguồn, chưa thay DB/feed, chưa đạt/tuyên bố 1.000 phút trống. Cần xác nhận tại bước xóa vĩnh viễn theo cảnh báo Cloudflare. PR nháp #67: https://github.com/MinhTriDiamond/funprofile-supabase/pull/67 . Hồ sơ và danh sách UID: docs/stream-full-cleanup-2026-11-21/.


## 2026-11-22 · ĐÃ XÓA BATCH 34, TIẾP TỤC XỬ LÝ BẢN GHI PHÁT SINH

- Cha xác nhận xóa vĩnh viễn batch 34; đã thực hiện đúng 34 UID qua dashboard, không xóa input hay mục lỗi. Đang kiểm chứng HTTP404 toàn batch.
- Có bản ghi mới ngoài inventory ban đầu: ebbf09e0267c6f06aaf53f374fbd799d, 21 Nov 26 13:57 UTC, Ready, manifest 6.046,101 giây (~100,77 phút). Session theo UID không có kết quả. Chưa xóa nguồn mới.
- Tiếp tục mục tiêu dọn toàn quota trên cùng nhánh fix/quangvu-stream-full-cleanup: đối chiếu tham chiếu và backup local nguồn phát sinh trước; xác nhận xóa 34 không được coi là xác nhận xóa UID mới.


## 2026-11-22 · BATCH 34 ĐÃ XÓA VÀ KIỂM CHỨNG; CÒN 1 BẢN GHI MỚI

- 34/34 nguồn được Cha xác nhận đã xóa và HEAD404; bản R2 của feed vẫn HEAD200. Quota hiện còn khoảng 101 phút do bản ghi phát sinh mới ngoài inventory/batch xác nhận.
- Đã backup local UID ebbf09e0267c6f06aaf53f374fbd799d (100,77 phút / 921.465.831 byte), SHA-256 + mẫu giải mã đạt, thử ghép phục hồi khớp. 0 tham chiếu DB/feed. Gói bổ sung 6 file sẵn sàng cho prefix public stream-new-backup-2026-11-22/; chưa upload/chưa xóa UID mới.
- Chờ xác nhận riêng phần phát sinh mới; PR67 vẫn nháp, không tuyên bố 1.000 phút trống khi còn nguồn mới.


## 2026-11-22 · HOÀN TẤT DỌN QUOTA STREAM — TRỐNG ĐỦ 1.000 PHÚT

- Dashboard tải mới sau nguồn cuối: **494 mục, 0/1.000 phút lưu trữ, 0% — trống đủ 1.000 phút**. Giữ nguyên 494 mục lỗi không phát được và live input/stream key.
- Đã backup 35 VOD (~6,05 GB), thử ghép phục hồi local và GET kiểm chứng 53/53 file R2 khớp SHA-256/dung lượng, sau đó xóa đúng batch 34 + 1 UID bổ sung theo xác nhận của Cha. 34 nguồn cũ và nguồn bổ sung HTTP404; video R2 của feed vẫn HEAD200/639.076.510 byte.
- Không thay DB/feed/cron/secrets trong đợt này. Hồ sơ, rollback và tin Telegram hoàn tất: docs/stream-full-cleanup-2026-11-21/README.md. PR hồ sơ #67: https://github.com/MinhTriDiamond/funprofile-supabase/pull/67 (kết quả production đã kiểm chứng; hồ sơ đi qua cổng Preview trước merge).


## 2026-11-24 · BẮT ĐẦU SỬA YOUTUBE ERROR 153

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram.
- Nhánh: fix/quangvu-youtube-error-153, từ origin/main mới nhất.
- Phạm vi: LinkPreviewCard trên feed và kiểm thử hồi quy; kiểm tra iframe/referrer, xác minh Preview trước merge. Không thay DB, Edge Function hoặc cấu hình project.
- Hiện trạng: iframe đang dùng referrerPolicy=no-referrer, phù hợp triệu chứng YouTube Error153. Đối chiếu tài liệu chính thức và tái hiện bằng kiểm thử trước sửa.


## 2026-11-24 · KẾT QUẢ BẢN SỬA YOUTUBE ERROR 153

- Đã sửa LinkPreviewCard cho YouTube/youtube-nocookie iframe gửi origin Referer theo khuyến nghị chính thức; không gửi path/query, provider khác và link ngoài giữ chính sách cũ. Không đổi backend/DB.
- 35/35 test feed (gồm 7 test mới) và tsgo đạt; test RED trước sửa đúng 4 ca YouTube + request browser không có Referer, GREEN sau sửa gửi đúng origin.
- Đúng video PdNMiq0X2BI trong ảnh đã được bấm phát thành công trong browser fixture render component thật: currentTime >0 và paused=false. Review không có Critical/Important. Hồ sơ docs/youtube-error-153-2026-11-24/.
- Bản sửa đang chuẩn bị PR và cổng Preview trước merge.


## 2026-11-24 · HỒ SƠ KẾT QUẢ YOUTUBE ERROR153 — PR #73

- Bản sửa và kiểm thử: https://github.com/MinhTriDiamond/funprofile-supabase/pull/73 . 35/35 test feed, tsgo và review đạt; video PdNMiq0X2BI đã phát thực trong browser fixture (currentTime>0, paused=false), request chỉ gửi origin Referer.
- Hồ sơ và tin Telegram hoàn tất: docs/youtube-error-153-2026-11-24/README.md. Cổng Cloudflare Preview phải đạt trước merge; trạng thái merge/deploy xem PR. Không thay DB/backend hay headers toàn site.


## 2026-11-24 · BẮT ĐẦU KIỂM TRA UPLOAD VIDEO / 10 GB

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram cho việc mới.
- Nhánh: fix/quangvu-video-upload-10gb từ origin/main mới nhất.
- Hiện trạng: Create Post báo upload thất bại với video 6:08; ảnh chưa cung cấp kích thước/mã lỗi. Code đang giới hạn tài khoản thường 2 GiB, admin 10 GiB, frontend và backend cùng phân quyền.
- Phạm vi: cấu hình/validation upload video bài viết, multipart R2, thông báo lỗi và kiểm thử hồi quy; chẩn đoán production chỉ đọc để phân biệt lỗi upload với giới hạn. Không xóa video, không đổi schema hoặc secrets; nếu cần mở rộng sẽ ghi nhận trước.
- Mục tiêu: hỗ trợ tối đa 10 GiB/video (theo đơn vị 1024 của code hiện tại), giữ giới hạn thời lượng 4 giờ, kiểm chứng Preview trước merge; không coi ảnh là bằng chứng nguyên nhân.

- Chẩn đoán thêm: không có phiên upload mới ngày24/11 cho user trong ảnh; lần retry UI theo xác nhận riêng vẫn trả lỗi chung, không chứng minh do size. Hàm calculateFileHash đang file.arrayBuffer() toàn tệp trước initiate; đây là điểm không đáp ứng10GiB. Giữ SHA256 đầy đủ/tương thích resume, đổi đọc từng chunk, không dùng hash lấy mẫu. Đồng bộ config frontend/backend10GiB cho bài viết; chat giữ2GiB ngoài phạm vi. Cần deploy lại các function tiêu thụ shared mediaLimits sau Preview; lưu bản production trước deploy/cách khôi phục. Không đổi schema/secrets.


## 2026-11-24 · KẾT QUẢ CODE VIDEO 10 GiB — PR #74

- Frontend/sharedbackend video bài viết2→10GiB cho tài khoản thường; giữchat2GiB/thời lượng4giờ. Hash đọc8MiB/lượt, giữresumeID, JWT theo sessionrefresh; lỗi đãphân loại hiển thị trongcomposer.
- 55/55test11file, tsgo vàbuildlocal đạt; review codekhông cóblocker. Mô phỏng205part đúng10GiB; hashfull10GiB giảlập1280lượt, max8MiB, khớpnodeSHA256. Chưaupload10GiB thật.
- Metadata bản nháp video6:08:3.399.337.725byte/MOV/3402×1916/progress0. Chưa xác định ngoại lệ gốc, chưa báo sửađược chính tệpnày.
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/74 ; Previewcode72a83eb đạt https://d04bf4e3.funprofile-supabase.pages.dev . Hồ sơ docs/video-upload-10gb-2026-11-24/. Cổng Preview đúnghead cuối trước merge; backend3function triển khai sau merge, giữ auth. Trạng thái merge/deploy cuối xem PR.


## 2026-11-24 · BỔ SUNG HỒ SƠ PHÁT HÀNH VIDEO 10 GiB

- Tiếp nối phạm vi upload đã báo Telegram và PR #74; nhánh docs/quangvu-video-upload-release từ main đã merge c23c44e.
- Chỉ bổ sung hồ sơ xác minh production và thư kết quả: source tải lại 3 function khớp; auth giữ nguyên; theo dõi cùng lượt tải video 3.399.337.725 byte đã được Cha xác nhận tối đa 3 lượt kiểm tra. Không thay code/backend hoặc khởi tạo thêm upload trong nhánh hồ sơ.


## 2026-11-24 · HOÀN TẤT PHÁT HÀNH VIDEO 10 GiB VÀ THỬ TỆP LỖI THẬT

- PR #74 đã merge c23c44e và lên fun.rich; bundle index-CmHv55iG.js. Backend multipart-upload v88, create-post v88, get-upload-url v89 ACTIVE; JWT false/false/true giữ nguyên, source tải lại khớp repo.
- Đúng video MOV 6:08 trong ảnh, 3.399.337.725 byte, đã tải thành công 65/65 phần; server completed, giao diện hết lỗi và bật nút Post. HEAD R2 đúng dung lượng, GET Range 206 đúng 1.024 byte/tổng kích thước. Giữ bản nháp, không đăng bài.
- 55/55 test, tsgo/build/review/Preview đạt; mô phỏng multipart 10 GiB và hash đầy đủ 10 GiB đạt. Chưa upload tệp 10 GiB thật qua mạng. Tài khoản Cha vốn có mức admin 10 GiB, không quy lỗi ban đầu cho hạn mức 2 GiB.
- Hồ sơ kết quả/khôi phục: docs/video-upload-10gb-2026-11-24/README.md. PR code: https://github.com/MinhTriDiamond/funprofile-supabase/pull/74 . Nhánh docs/quangvu-video-upload-release chỉ bổ sung hồ sơ phát hành.


## 2026-11-24 · BẮT ĐẦU KHẢO SÁT XỬ LÝ VIDEO NỀN

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi thông báo Coordinator cho tính năng mới.
- Nhánh: feat/quangvu-background-video-processing từ origin/main mới nhất.
- Phạm vi giai đoạn này: khảo sát upload R2/Create Post/player, luồng Stream hiện có, khả năng chạy chuyển mã và thiết kế hàng đợi/kiểm chứng/giữ bản gốc. Tài liệu thiết kế tại docs/superpowers/specs/.
- Hiện trạng: video MOV 6:08, 3,40 GB đã upload thành công nhưng giữ nguyên dung lượng; cần bản phát nhẹ hơn. Quota Stream từng chặn RTMP nên phải tính riêng khả năng lưu/transcode.
- Chưa sửa code sản phẩm, schema, secrets hoặc production; chưa xóa nguồn, chuyển video sang nhà cung cấp mới hay đăng ký dịch vụ trả phí. Chốt phương án và thiết kế trước triển khai.

- Kết quả khảo sát: Create Post ghi URL/size gốc vào post_attachments; multipart chưa enqueue chuyển mã. videoCompression.ts dùng Canvas/MediaRecorder trong LiveHostPage, không phải dịch vụ nền độc lập. optimize-storage chỉ tối ưu ảnh. Chưa thấy worker FFmpeg bài viết hoặc cấu hình triển khai worker này trong repo.
- Ràng buộc chính thức đã đối chiếu: Supabase Edge Functions memory256MB/CPU2s nên không làm encoder10GiB tại đây; Media Transformations giới hạn input100MB/output60s nên không phù hợp. Stream chuyển mã sẵn nhưng dùng quota phút chung và có phí phút lưu/phát. Hai hướng cần Cha chọn: worker chuyên dụng + R2, hoặc Stream managed. Chưa chọn nhà cung cấp, chưa bật dịch vụ trả phí, chưa thay production.

- Cha đã chọn Cloudflare Stream. Đã viết bản thiết kế chờ duyệt tại docs/superpowers/specs/2026-11-24-background-video-processing-design.md; có builder-check độc lập. Đề xuất giữ upload R2 rồi nhập Stream, phát thích ứng, bảo vệ webhook/cleanup/ownership, quota RTMP dự trữ240phút; giữ gốc7ngày và backup MP4 tối ưu30ngày là đề xuất, dọn thật tách bước. Không code/triển khai trước khi duyệt thiết kế.


## 2026-11-24 · CHA CHỐT STREAM TẠM → R2 LÂU DÀI → DỌN STREAM

- Cha xác nhận rõ bản tối ưu phải đưa về R2 để phát feed lâu dài, rồi dọn VOD tạm trên Stream sau xác minh. Cập nhật thiết kế thay cho bản lưu Stream lâu dài.
- Output MP4 R2 là media chính, không TTL30ngày. Tệp gốc R2 chưa có chính sách xóa được duyệt nên mặc định giữ; không tự áp mốc7ngày. V1 canary/bài public, không quét video cũ hoặc đổi RTMP.
- Phạm vi bổ sung cần thiết: export MP4 ready, transfer multipart có checkpoint, xác minh R2, publish đồng bộ và dọn Stream đúng thứ tự; lập kế hoạch tại docs/superpowers/plans/2026-11-24-background-video-processing.md. Chưa sửa code sản phẩm/production.

- Builder-check bản R2 phát hiện đổi privacy sau publish. Bổ sung kế hoạch output luôn ở bucket R2 private và gateway kiểm quyền hiện tại cho mọi GET/HEAD/Range/download; không khóa thao tác đổi privacy, không đưa service-role key sang Worker. Provision bucket/route/secret là bước hạ tầng review riêng trước bật. Kế hoạch gồm8task, chưa code sản phẩm.


## 2026-11-25 · CHA DUYỆT KẾ HOẠCH, BẮT ĐẦU TRIỂN KHAI NATIVE

- Cha duyệt kế hoạch Stream tạm → R2 lâu dài → dọn Stream và giao bé tự triển khai trong phiên này; tiếp tục nhánh feat/quangvu-background-video-processing đã báo Telegram.
- Thực hiện8task theo TDD, ledger riêng; chưa bật production hoặc xóa nguồn. Hạ tầng bucket private/gateway/secret, schema và canary sẽ được chuẩn bị cụ thể trước bước phát hành.

### 25/11/2026 — Cập nhật phạm vi sau review pipeline video nền

- Nhánh: `feat/quangvu-background-video-processing`; tiếp tục việc Cha đã duyệt và thông báo Telegram.
- Review toàn nhánh phát hiện các cổng cần siết trước canary: VOD Stream phải private, quyền đọc job chỉ gồm trạng thái, canary không vượt công tắc dọn, kiểm tra lại quota trước CREATE, khóa ETag nguồn và đồng bộ đường sửa video với attachment/media feed.
- Phạm vi bổ sung cần thiết: tab Video ở `src/pages/Profile.tsx`, preview trong `EditPostDialog.tsx`, migration đồng bộ chỉnh sửa, kiểm thử runtime workerd thật. Hai điểm phát này cần cấp quyền như feed khi dùng bucket private.
- Hiện trạng: chưa đổi production, chưa tạo import Stream thật, chưa dọn nguồn. Giữ các cổng hạ tầng/Preview/canary trước bật rộng; không có TTL cho R2 output hoặc tự xóa bản gốc.

### 25/11/2026 — Bổ sung phạm vi fixture kiểm thử để qua cổng toàn repo

- Nhánh giữ nguyên. Lượt toàn repo: 23 test lỗi/10 file, gồm các test LIVE không có DNS trong sandbox, một kiểm tra grep timeout khi chạy song song và fixture wallet thiếu `supabase.rpc` cho import chat hiện hữu.
- Chỉ bổ sung mock còn thiếu trong `src/components/wallet/__tests__/prices-unavailable.render.test.tsx`, không đổi logic wallet/chat. Chạy lại bộ offline có giới hạn worker, báo riêng test online chưa chạy được; không gộp lỗi mạng vào kết quả chức năng video.

### 25/11/2026 — Canary phát hiện lỗi tại bước lấy MP4 xuất
- Bé Quang Vũ tiếp tục phạm vi background video trên nhánh `fix/quangvu-background-video-rollout`; PR76 đã merge/main3bee820, hạ tầng triển khai và cờ đại trà OFF.
- Canary đúng video đã được Cha duyệt đã chuyển đủ3.399.337.725bytes, Stream chuyển mã xong; bước `mp4_wait` gặp lỗi và có retry. Chưa publish locators mới, chưa xóa VOD, giữ original.
- Phạm vi tiếp theo: bổ sung chẩn đoán an toàn theo từng ranh giới export/API/HEAD, không log token/TUS URL/nguồn; tìm nguyên nhân thực tế rồi test RED→GREEN và qua Preview trước deploy bản sửa. Không bật rollout khi cổng runtime chưa đạt.
- Cập nhật cổng công cụ: automatic approval review từ chối khởi chạy lệnh commit vì hết hạn mức, báo thử lại11:05; đây là review failure, không phải kết luận hành động unsafe. Commit/push/deploy diagnostic CHƯA thực hiện. Không đi vòng cổng duyệt.
- Kiểm chứng local patch:652test offline pass/53skip,103files; tsgo/Deno check/build pass; reviewer không có Critical/Important, allowlist status đã có RED→GREEN. Code/metadata phát hành hiện có chưa giải quyết lỗi canary; không báo hoàn tất.

### 25/11/2026 — Xác nhận nguyên nhân export canary, sửa tương thích exp
- Bộ duyệt đã hoạt động lại; PR77 merged main `f671904`, Preview đúng commit `24534f8` render thật đạt tại https://83a5c253.funprofile-supabase.pages.dev. Đã deploy process-post-videos diagnostic.
- Probe VOD canary xác nhận: private/owned=true, MP4ready, trusted URL, subjectMatches=true, downloadable=true; `exp` là string có giá trị thời gian tương lai, bị validator từ chối ở `signed-url-validation`. Không xuất token/URL.
- Nhánh riêng tiếp theo `fix/quangvu-video-export-runtime`: chỉ chuẩn hóa NumericDate decimal-string có kiểm tra safe integer/future, giữ kiểm UID/downloadable/host; test lỗi thực tế RED→GREEN, Preview trước merge/deploy, tiếp tục đúng job cũ. Cờ đại trà/xóa vẫn OFF.

### 25/11/2026 — Token đã qua, phát hiện chuyển hướng MP4
- PR78 merged main `01f6f5a`, Preview8d435bc render thật đạt; đã deploy process-post-videos. Probe thật xác nhận signedUrlValid=true với exp string.
- Ranh giới kế tiếp: HEAD endpoint MP4 trả302 có Location, chưa có kích thước. Tác vụ chưa được resume/publish/delete. Nhánh `fix/quangvu-video-rollout-results` tiếp tục phạm vi canary: hỗ trợ chuyển hướng hữu hạn, giữ allowlist host/path/UID và timeout chung; nếu provider chuyển sang host ngoài allowlist phải dừng/đối soát, không nới quyền đoán.
- PR79 merged main `8e5c1bd`, Preview837a0ad render thật đạt. Probe đích302 xác nhận cùng origin `customer-bsht0z0p42aa9o2u.cloudflarestream.com`, path chứa đúng UID; không xuất path/query/capability.
- Nhánh `fix/quangvu-private-export-redirect`: sửa theo bằng chứng thực tế, tối đa3redirect, cùng origin ban đầu, mỗi hop validate host/path/UID, deadline chung20sHEAD/45sRange và không Referer. Host/path/UID khác sẽ fail closed; không tự mở bucket/CDN ngoài allowlist.
- PR80 merged main `60e100e`, Preview677c8ae render thật đạt, đã deploy. Probe vẫn fail closed ở resolution; bản chẩn đoán trước chỉ ghi hop đầu nên chưa chỉ ra hop/path nào bị chặn. Chưa resume/publish/delete.
- Nhánh `fix/quangvu-video-canary-results` bổ sung trace tối đa3hop đã che toàn bộ đoạn path opaque/UID/query và mã lỗi allowlist; không đổi chính sách chuyển hướng. Sẽ dùng bằng chứng hop thật trước khi sửa ranh giới kế tiếp.

### 25/11/2026 — Chốt ranh giới đường dẫn opaque của provider
- PR81 merged main `7473284`, Previewfabc38d render thật đạt. Đã deploy trace/Range diagnostic.
- Trace thật xác nhận cả HEAD và GET bị validator path chặn ngay hop đầu: cùng origin Stream, đúng UID, hình dạng `/<video>/<opaque>/default.mp4`. Không ghi đoạn opaque/query/capability.
- Nhánh `fix/quangvu-export-provider-path` hỗ trợ riêng Location do yêu cầu ký hợp lệ trả về: cùng origin, UID segment chính xác, chỉ một đoạn opaque URI an toàn/giới hạn, basename `default.mp4`. Giữ tối đa3hop, deadline chung; URL opaque không được chấp nhận làm nguồn đầu vào hay lưu vào DB/log. Sẽ kiểm token/HEAD/Range thật trước resume job cũ.

### 25/11/2026 — Canary đã qua export, chuyển đủ MP4 R2
- PR82 merged main `5c38266`, Preview7db6375 render thật đạt. Probe thật: resolvedHEAD200/110.367.516bytes, GETRange206 đúng1byte; tokenprivate/UID/downloadable đều đạt. Nguồn3.399.337.725bytes, MP4giảm96,75%.
- Đã resume riêng job02e100d1... từmp4_wait bằng guard owner/post/source/UID/phase; không tạo import. Đang R2verify, deleteOFF.
- Source audit phát hiện2bundle phụ thuộc còn bản postVideoTransfer cũ: post-video-read và stream-webhook. Đồng bộ đúng source đãmerge5c38266 trong phạm vi8function đãđăngký, kiểmDeno trước deploy; không đổisecret/config/flags.

### 25/11/2026 — Sửa cổng tham chiếu theo quy mô production
- Canary MP4R2 đã phát/tua/gia hạn và tải đủ110.367.516bytes; full decode không lỗi, thời lượng367,552s/H2641916x1080/AACstereo48kHz. Testprivate/friends đạt và đã trảpublic; rehearsal khôi phục rollback-only đạt.
- Dry-run trướcxóa timeout145s. Counts production:209.807posts,62.167attachments,112.068comments,1.767profiles,11.273replays,11.329sessions. Hàm hiện tại phântrang toàn bộ để tìmUID, gây hàngtrămHTTPcalls.
- Nhánh `fix/quangvu-video-release-evidence`: bổ sung migration `20261125050000_post_video_reference_probe.sql`, RPC SECURITYINVOKER chỉservice_role trảboolean, giữ toàn bộ trường thamchiếu/own-job exclusion; Edge gọi mộtRPC bounded45s, lỗi/NULL vẫnfailclosed. Thêm statusHTTPStream và probeownership rõ404≠403 để kiểm hậu xóa. Đã thấy RED fullrowexport/undefinedSQLfunction/missingstatushelper; fixtureloopback và unit hiện GREEN; chưaapply/deploy. Không xóaVOD khi cổng chưađạt.

### 25/11/2026 — Kết quả production background video
- PR76–83 đãmerge; runtime mained6f0de, từngcổngPreviewđúngcommit renderđạt. Năm migration/támfunction/Workercron đãtriểnkhai; source8index+53shared khớp.
- Canary3.399.337.725→110.367.516bytes (-96,753%),367,552s1080p/AAC. Desktop/mobilemôphỏng,seek/renew/downloadđủ,private/friends/recoveryđạt. VODStreamđúngjob đãxóa/404; R2HEAD200/Range206,originalcòn. Stream6,13→0,01/1.000phút.
- Cổngthamchiếu đãchuyển thànhRPCservice-only30s, dry-run7,7s thaytimeout145s. Admission10GiB/overlimit vàcronđộc lập đãkiểm.
- Đãbật4cờproduction lúc15:26ngày25/11giờAsia/Kuala_Lumpur, reserve240phút. 18releasegatesđạt. Chỉvideo publicmới đủđiềukiện; khôngbatchbàicũ/khôngxóaoriginal. Hồsơ docs/background-video-processing-2026-11-24; rollbacktắtcờ/giữR2/phục hồinguồnselective.

### 25/11/2026 — TRƯỚC: lưu nguồn video 24 giờ rồi dọn
- Cha đã đồng ý chính sách và xác nhận gửi Telegram. Bé Quang Vũ triển khai trên `feat/quangvu-video-original-retention-24h` từ main mới nhất.
- Phạm vi: migration/RPC lease và chặn tham chiếu mới khi bắt đầu dọn; processor/cron xóa nguồn R2 có điều kiện ETag sau24h kể từ publish tối ưu; kiểm lại output và tham chiếu trước xóa; trạng thái/audit/khôi phục. Giữ output lâu dài, không dọn job lỗi/chưa publish/không lợi ích. Video canary đã tối ưu thuộc phạm vi chính sách mới; không xóa sớm hoặc xóa nguồn khác ngoài jobs đủ điều kiện.
- Thực hiện test logic/SQL, Preview đúngcommit trước merge; rollout giữ cờ dọn nguồn OFF đến khi kiểm chứng canary/dry-run đạt. Sau khi xóa nguồn không thể khôi phục chất lượng gốc, metadata backup chỉ phục vụ đối soát.
- Kiểm tra local:707testofflinepass/53skip, SQL/RLS/lease/tombstone vàrace hai kết nối bằngtrigger thật đạt; tsgo/Deno/build đạt. Queryfullref read-only production đo32,33s sau tốiưu tránhJSON2lần; sourceRPC/arm timeoutriêng55s/HTTP65s, khôngđổi role/global. Self-reviewcủatácgiả theo checklist, khôngghi làreviewđộclập.
- Canary hiện tại publish13:28ngày25/11, due13:28ngày26/11giờKualaLumpur. Cờ nguồn chưa bật; khôngxóa sớm. Metadata canary và3bundle production được snapshot trướcdeploy; khôngbackup toànfile gốc để tránh tốn dung lượng nhưChađãduyệt.
- Tệp khóa cron tạm của phiên trước đã bị dọn. Trongrollout sẽ chỉ đồngbộ lại khóa cronchuyên dụng qua Supabase/Workersecretmanager, giữ nguyên read/gatewaysecret, khôngnớiquyền vàkhôngđưasecretvàoGit/chat/log.

### 25/11/2026 — SAU: đã bật chính sách nguồn 24 giờ
- PR85 merged runtime513e599; Previewd72bc67 thật đạt tại https://5716f193.funprofile-supabase.pages.dev. Migration25060000 đãapply/ghi history, ACLservice-only/7guards/timeout55s xácminh;3bundle44file source khớp.
- Source-dry-run26,8s đạt: due=false, original/output verified, publication_current=true, referenced=false. Tệp giả1KiB xóa/404 đạt. MP4R2vẫnHEAD200/Range206; endpointretentiontừchốianon401. ĐồngbộduynhấtcronsecretquaSupabase+Worker, read/gatewaykhôngđổi.
- Đã bật original_delete_enabled lúc17:46ngày25/11giờKualaLumpur;4cờtốiưucũvẫnTRUE,reserve240. Tickthậtbỏquacanarychưatớihạn, attempts0/source_delete_started_atNULL/source_deleted_atNULL. Video3,40GBđủ24h từ13:28ngày26/11/2026, khiđócònphảiquakiểmtra antoàn; khôngbáođãxóanguồnhiệntại.
- Tests707offline/53skip/105files,SQLlease/ACL/tombstone/race2connection,tsgo/Deno/buildđạt. Selfreviewcủatácgiả, khôngreviewđộclập. Hồsơ/rollback:docs/video-original-retention-2026-11-25. Sau khi nguồn đã xóa khôngkhôiphụcchấtlượnggốctừmetadata;MP4tốiưulưu lâudài.

- Quan sát Worker scheduled event sau đồng bộ khóa: cron `* * * * *`, outcome `ok`, đúng active version `cac49a22-2349-4918-bf95-22888eb8f02b`; không cần mở trình duyệt. Hồ sơ chỉ giữ trường scheduled, không giữ HTTP headers/cookie.

### 25/11/2026 — TRƯỚC: tải video tối ưu không ổn định
- Cha xác nhận đã gửi thông báo Telegram. Bé Quang Vũ kiểm tra trên `fix/quangvu-optimized-video-download` từ main mới nhất.
- Hiện trạng: Chrome báo gián đoạn tải video.mp4 trên profilehappycamlycoin, lúc được lúc không. Chưa kết luận do Internet hay ứng dụng.
- Phạm vi: đường đi nút Tải video ở feed/gallery/profile, authorization/cookie, thời hạn và Range/resume, luồng R2 Worker; tái hiện bằng tải thật và mạng chậm/gián đoạn. Không xóa/sửa video, bài viết hoặc chính sách lưu nguồn24h. Sửa theo bằng chứng, test/typecheck/Preview trước merge; thayproductionWorker/function phải có snapshot và receipt/rollback.
- Đã tái hiện native Chrome tải bị hủy với nguồn tối ưu110.324.802bytes trên profile trong ảnh. Direct GET nhận đủ, Blob/static native tải được; test cùngtab/tabmới đều fail. Worker tail lọc riêng referer của phiên thử xác nhận downloadGET=`exceededCpu`, không phải kết luận từ thông báo Internet.
- Phạm vi sửa đã chốt: bỏ TransformStream JavaScript đếm từngchunk trước FixedLengthStream (native đã kiểm đủ/thiếu bytes), dùng pipe native R2→FixedLength. Giữ nguyên auth mỗi yêu cầu, cookie5phút, Range, privatebucket và policynguồn24h. Không tăng gói/CPUlimit hay mởpublic video. Kiểm workerd thiếu/thừa body, native download đủtệp nhiều lần và Range/resume trước/sau expiry; source/delivery không thay đổi.

### 25/11/2026 — SAU: tải video tối ưu
- PR #87 đã merge `0467b92`, nhánh sửa đã xóa. Preview `https://c73c8383.funprofile-supabase.pages.dev` render bình thường. Bỏ JS transform theo chunk, dùng FixedLengthStream native giữ kiểm byte.
- Đã triển khai Worker `03b86c2f-1c7a-4047-b2db-9ca491ce2734`; route, private R2, cron và quyền/TTL không đổi. Snapshot và rollback về `cac49a22-2349-4918-bf95-22888eb8f02b` đã lưu; không sửa/xóa video hoặc chính sách giữ nguồn 24h.
- Trước sửa native tải canceled và tail xác nhận exceededCpu; sau sửa 3/3 native tải đủ 110.324.802 byte; nút Tải video thật trên profile cũng đủ byte. Hai Range nối tiếp 8 MiB đều 206/cùng ETag. Chưa kiểm UI Tiếp tục Chrome sau mất mạng thật.
- 708 test offline đạt/53 skip, tsgo/build/dry-run đạt; workerd GET/206 và body thiếu/thừa đạt; browser local kiểm expiry/renew/revoke đạt. Self-review tác giả, không review độc lập. Hồ sơ: docs/optimized-video-download-2026-11-25.

### 25/11/2026 — TRƯỚC: cảnh báo rời bài đang soạn
- Cha đã xác nhận gửi Telegram. Bé Quang Vũ thực hiện trên nhánh `fix/quangvu-unsaved-post-warning` từ main mới nhất.
- Phạm vi: kiểm tra composer đăng bài/video; xác nhận đóng khi còn nội dung/media hoặc đang đăng, beforeunload khi đóng tab/reload; tránh cảnh báo khi trống/đã đăng thành công; giữ cơ chế nháp hiện có. Kiểm thử, typecheck và Preview trước merge. Không thay đổi backend hoặc tự đăng bài thật.

### 25/11/2026 — SAU: cảnh báo rời bài đang soạn
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/89 đã merge `1ce86df`; nhánh sửa đã xóa. Preview đúng commit `fe843d6`: https://06e7457f.funprofile-supabase.pages.dev render bình thường trước merge. Cloudflare Pages phát hành từ main.
- Giữ loading/cảnh báo đóng tab đến khi server xác nhận, kể cả dialog đã tự đóng để gửi nền; vẫn cảnh báo khi media tiếp tục upload sau lưu nháp/đóng. Không cảnh báo thừa khi trống hoặc đăng xong.
- Đóng khi đang gửi có giải thích và lựa chọn ở lại; bản chưa đăng giữ lựa chọn tiếp tục/lưu nháp/bỏ, nói rõ nội dung sẽ mất nếu bỏ. Nút quay về nhiệm vụ qua cùng xác nhận; lưu nháp lỗi giữ nội dung và không báo thành công.
- 6 test composer đạt; toàn bộ 714 test offline đạt/53 skip/106 file, tsgo và build đạt. Chrome local chạy composer thật/backend giả xác nhận reload, đóng tab rồi dismiss giữ trang, xác nhận đóng dialog, reload khi gửi nền, và gỡ cảnh báo sau thành công. Không đăng bài production. Self-review bởi tác giả, không review độc lập.
- Cảnh báo native do Chrome quyết định nội dung; không bảo đảm khi OS buộc tắt app/mobile. Giữ cơ chế nháp hiện có. Hồ sơ và rollback: docs/unsaved-post-warning-2026-11-25; không thay backend/storage/secrets.

### 26/11/2026 — TRƯỚC: giao diện webcam live desktop
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ thực hiện nhánh `feat/quangvu-desktop-webcam-live` từ main mới nhất.
- Phạm vi: màn hình chuẩn bị và host webcam trên desktop theo ảnh Facebook Live Producer: cột thiết lập, preview đúng tỉ lệ, điều khiển/bình luận riêng; giữ mobile. Không tự phát live production; không đổi pipeline RTMP/backend/quota/lưu video. Kiểm chứng responsive, camera/mic với fixture local, typecheck/build và Preview trước merge.

### 26/11/2026 — SAU: webcam live desktop
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/91 đã merge `0542d52`, nhánh tính năng đã xóa. Preview đúng head `5156ae2`: https://55bfab21.funprofile-supabase.pages.dev; Chrome render bình thường, bundle PreLivePage/LiveHostPage HTTP200 có marker layout desktop. Cloudflare Pages phát hành từ main.
- Setup desktop tách cột chi tiết/micro/chất lượng/âm thanh, preview16:9 giữ trọn hình, nút bắt đầu luôn thấy. Host desktop có ba vùng điều khiển/video/bình luận, cuộn riêng, không còn ép preview min-height420px; CSS ưu tiên hơn SDK inline cover. Mobile dưới1024px giữ UI hiện có.
- Camera giữ cùng stream khi resize; mic đã tắt không tự bật sau đổi chất lượng; sửa thứ tự hook responsive của host. Không thay backend/RTC/RTMP/ghi replay/quota/storage; không phát live production.
- Kiểm chứng Chrome với media giả/backend local: 1024/1440/1920 không overflow, preview16:9, chat trong viewport; mobile390 và resize qua lại không lỗi hooks. Callbacks mic/chat/end, payload mô tả/chất lượng đạt. 717 test offline đạt/53 skip/107 file, tsgo và build cuối đạt. Self-review tác giả, không review độc lập. Ảnh, số liệu và rollback: docs/desktop-webcam-live-2026-11-26.

### 26/11/2026 — TRƯỚC: bình luận live bị trùng
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ thực hiện nhánh `fix/quangvu-live-comment-duplicate` từ main mới nhất.
- Phạm vi: luồng gửi, phản hồi/realtime, optimistic state và hiển thị chat host/viewer; chống gửi trùng do Enter/nút gửi, kiểm thử đua dữ liệu. Không tự gửi bình luận lên live production, không xóa bình luận hoặc ngắt live. Typecheck/build/Preview trước merge.

### 26/11/2026 — SAU: bình luận live bị trùng
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/93 đã merge `009d196`; nhánh sửa đã xóa. Preview đúng head `f7b3b59`: https://3b828e95.funprofile-supabase.pages.dev render bình thường, shared live bundle HTTP200 có phần xác nhận canonical mới. Cloudflare Pages phát hành từ main.
- Read-only đúng live trong ảnh xác nhận2row khác ID/cùng người và text, lệch34ms. Thêm khóa đồng bộ trước auth/INSERT và nút chờ, lọc Enter IME/repeat ở host desktop/viewer/chat. Hòa giải optimistic/response/realtime theo server ID, history chậm không ghi đè row mới; không đưa phản hồi session cũ vào live mới.
- Chrome với chat/hook thật và backend giả: Enter liên tiếp+realtime lặp→1write/1dòng/count1; gửi lại có chủ ý sau hoàn tất→2write/count2. 10 regression test, toàn bộ727 test offline đạt/53 skip/109 file, tsgo/build đạt. Self-review tác giả, không review độc lập.
- Không gửi/xóa bình luận production, không ngắt live, không sửa schema/quyền/backend. Hai row cũ vẫn là hai bình luận đã lưu; không gộp theo text làm mất bình luận lặp chủ ý. Hồ sơ/receipt/rollback: docs/live-comment-duplicate-2026-11-26.

### 27/11/2026 — TRƯỚC: layout bài nhiều video
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ kiểm tra bài Father và sửa trên `fix/quangvu-multi-video-layout` từ main mới nhất.
- Phạm vi: media feed/profile cho bài3video, một video lớn trên/hai video dưới, khe ngăn nhỏ, bỏ khoảng trắng thừa; kiểm responsive và mở/phát từng video, giữ thứ tự/dữ liệu. Không đăng/sửa/xóa bài hoặc thay pipeline video. Typecheck/build/Preview trước merge.

### 27/11/2026 — SAU: layout bài ba video
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/95 đã merge `c518413`; nhánh sửa đã xóa. Preview đúng commit `9101f96`: https://36e65075.funprofile-supabase.pages.dev đã kiểm bài Father trước merge. Cloudflare main check success; kiểm lại đúng bài trên https://fun.rich/father đạt.
- Bài `40b3b9ea-c03a-4676-9c2e-3e39a4aa2be1` có đúng3video. Một ô lớn trên, hai preview bằng nhau dưới; browser production đo khe1px, phần trống cuối lưới0px. Giữ nguyên thứ tự/tệp và pipeline; không sửa/xóa bài hoặc video.
- Chrome local kiểm390/768/1440px, video ngang/dọc, mở/phát từng video, bàn phím và dừng video nền. 727 test offline đạt/53 skip/109 file, tsgo/build đạt. Self-review tác giả, không review độc lập. Hồ sơ/receipt/rollback: docs/multi-video-layout-2026-11-27.

### 27/11/2026 — TRƯỚC: bố cục bài nhiều ảnh
- Cha xác nhận gửi Telegram. Bé Quang Vũ thực hiện nhánh `fix/quangvu-photo-grid` từ main mới nhất.
- Phạm vi: nhóm chỉ ảnh trong MediaGrid, bố cục1/2/3/4/5+ảnh và giữ trọn hình ở feed/profile/gallery; kiểm desktop/mobile. Không sửa dữ liệu/ảnh gốc, không đổi nhóm video hoặc media hỗn hợp. Typecheck/build và Preview trước merge.

### 27/11/2026 — SAU: bố cục bài nhiều ảnh
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/97 đã merge `d4fb8a9`; nhánh sửa đã xóa. Preview đúng head `9f83117`: https://06ab08cb.funprofile-supabase.pages.dev; đã mở trực tiếp bài `39c32ed1-3c87-4e90-82ab-144da409a9fc` và xem ảnh chụp thật trước merge. Main tự triển khai qua Cloudflare Pages.
- Nhóm1/2/3/4/5+ảnh có bố cục riêng;3ảnh một lớn trên/hai dưới. Bỏ crop từ preset CDN và CSS cho nhóm chỉ ảnh, có nền đệm khi khác tỉ lệ; giữ trọn ảnh và thứ tự/gallery. Không sửa dữ liệu hoặc nhóm video/mixed.
- Bài thật Preview:3ảnh loaded, contain cả3, không dùng CDN fit cover/crop, ô đầu606px toàn chiều ngang, hai ô dưới302,5px, phần trống cuối0px. Chrome mô phỏng18case responsive và mở ảnh6 qua gallery đạt. 727test offline/53skip, tsgo/build đạt. Self-review tác giả. Hồ sơ/rollback: docs/photo-grid-2026-11-27.

### 27/11/2026 — TRƯỚC: kiểm tra xóa nguồn3,40GB
- Cha xác nhận gửi Telegram. Bé Quang Vũ thực hiện `docs/quangvu-original-deletion-check`.
- Chỉ đọc đúng job canary02e100d1-e568-4ab0-a178-33a5ee791c46: trạng thái/receipt dọn nguồn, HEAD nguồn R2 và HEAD/Range bản tối ưu. Không kích hoạt tick, không probe tạo/xóa, không thay cấu hình/dữ liệu. Ghi kết quả vào hồ sơ.

### 27/11/2026 — SAU: xác nhận nguồn3,40GB đã xóa
- Kiểm tra chỉ đọc job02e100d1-e568-4ab0-a178-33a5ee791c46 lúc15:24ngày27/11giờKualaLumpur: source_deleted_at=26/11/2026 13:29:20,857812; có receipt, nguồn3.399.337.725byte, lỗiNULL. Dọn sau hạn24h khoảng48giây; không chạy DELETE/tick mới.
- Bản tối ưu110.367.516byte vẫn gắn đúng attachment, HEAD200/Range206/ftyp đạt. Stream tạm đã xóa25/11/2026 14:05:18,98. Source-dry-run: sourceDeleted=true, currentPublication/outputVerified=true, referenced=false. Receipt xóa chỉ được ghi sau kiểm originHEAD404 theo runtime; không coi CDN cache là storageorigin.
- Không sửa dữ liệu/cấu hình hoặc tạo probe. Hồ sơ: docs/original-deletion-check-2026-11-27. Chỉ PR tài liệu; mã vận hành không thay đổi.

### 27/11/2026 — TRƯỚC: rà soát/tối ưu tuần tự video cũ
- Cha duyệt và xác nhận gửi Telegram. Bé Quang Vũ thực hiện nhánh `feat/quangvu-backfill-old-videos`.
- Phạm vi: inventory read-only toàn bộ video feed và bản ghi webcam cũ, loại RTMP bằng provenance live_sessions/metadata; snapshot metadata trước ghi. Tối ưu lần lượt từng nguồn đủ điều kiện bằng Stream tạm→R2private→dọn Stream, chỉ publish khi nhỏ hơn/đã xác minh/quyền xem đúng; giữ nguồn24h rồi dọn bằng policy hiện có. Không xử lý nguồn không rõ loại/đang live/thiếu quyền hoặc làm trùng job.
- Có thể bổ sung công cụ admission/backfill có allowlist và checkpoint nếu pipeline hiện tại chưa hỗ trợ nguồn cũ/webcam. Không tự đổi public/private, không batch DELETE. Test/Preview trước merge code; hồ sơ từng video và rollback trước publication.

- Cập nhật phạm vi sau inventory:9.362bài/9.395mục nguồn;724RTMP bị loại (bao gồm228bài metadata RTMP mâu thuẫn session webcam),3.340ứng viên feed,772webcam có lineage Stream/R2 và4.177webcam cần đối chiếu thêm. Bổ sung queue service-only/lease/admission từng nguồn trong cron hiện có, cờ mặc địnhOFF; snapshot seed và rollback trước bật. Không xếp hàng RTMP/nguồn mơ hồ. Video feed đầu tiên37.481.012byte đã admission bằng pipeline hiện hữu sau snapshot, không canary, output dự kiến33.567.165byte chưa publish tại thời điểm ghi.

### 27/11/2026 — SAU: đã bật hàng đợi video cũ, batch còn chạy
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/100 đã merge `7163400`, nhánh đã xóa. Preview đúng head `714ae3a`: https://482c90d4.funprofile-supabase.pages.dev đã render. Migration `20261127090000` có history/RLS/service-only; snapshot function và flags trước deploy. Ba file runtime tải lại khớp hash main.
- Bật lúc 16:09:04 ngày 27/11, giờ Kuala Lumpur: 7.515 mục gồm 3.340 feed và 4.175 webcam. Đối chiếu không có RTMP theo metadata/session/key; kiểm thêm mode/live-input/config đều 0. Seed 38 gói khi OFF, idempotent; request lớn đầu tiên trả 413 trước thực thi SQL. Không thay Worker/cron/secrets hoặc các cờ tối ưu cũ; giữ dự phòng live 240 phút.
- Feed đầu tiên hoàn tất: 37.481.012 → 33.567.165 byte, tiết kiệm 3.913.847 byte; HEAD 200/Range 206/ftyp và Chrome thật phát 1280×720. VOD đã dọn; nguồn chưa xóa, giữ 24 giờ. Đã liên kết job vào checkpoint để tránh xử lý lại. Webcam smoke giữ nguyên H.264/AAC khoảng 0,95 Mbps, không tạo job/VOD. Cron tự nhận feed tiếp theo 4.015.205 byte; quan sát tối đa một job backfill hoạt động.
- 751 test offline đạt/53 skip/111 file; 16 guard SQL, hai kết nối chỉ một claim, authenticated thấy 0 row; tsgo/Deno/build đạt. Ba webcam thật đối chiếu parser/ffprobe. Self-review tác giả. Hàng đợi đã bật, chưa hoàn tất hàng nghìn video. Mục thiếu/đổi/không rõ để held/skipped; VOD hoặc import mơ hồ chặn nhận thêm để đối soát. Nguồn webcam còn tham chiếu ở live_sessions/live_replays vẫn được giữ.
- Hồ sơ/checkpoint/rollback: `docs/backfill-old-videos-2026-11-27`. Raw inventory/snapshot/seed giữ ngoài Git trong thư mục local riêng. Tắt `post_video_backfill_control.enabled` để ngừng admission mới; giữ jobs/snapshots/schema, không reset import mơ hồ.

### 27/11/2026 — TRƯỚC: composer desktop thoáng và xem trước
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ thực hiện `feat/quangvu-desktop-post-composer` từ main mới nhất.
- Phạm vi: FacebookCreatePost và component preview, bố cục desktop hai cột soạn/xem trước, giảm khung lồng nhau, công cụ gọn và nút Đăng luôn thấy; giữ tablet/mobile, các callback tải media/lưu nháp/cảnh báo rời bài. Kiểm Chrome nhiều viewport, regression/typecheck/build và Preview trước merge. Không đăng bài production, không thay backend hoặc hàng đợi video đang chạy.

### 27/11/2026 — SAU: composer desktop rộng và xem trước
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/102 đã merge `7ca46a2`; nhánh tính năng đã xóa. Preview đúng head `b9714a4`: https://720a8aaf.funprofile-supabase.pages.dev render bình thường, CSS desktop và bundle composer HTTP200 có marker mới. Cloudflare Pages tự triển khai từ main.
- Desktop từ1024px dùng hai cột soạn/preview cuộn riêng; header/nút Đăng luôn thấy. Thu gọn avatar/viền, thumbnail quản lý4cột, toolbar gọn và gợi ý/AI mở rộng. Preview cùng state text/privacy/context/media, giữ thứ tự và ảnh contain, không upload hoặc phát thêm video. Không đổi backend hoặc hàng đợi tối ưu video.
- Chrome fixture dùng component/CSS thật, backend giả:1024/1440/1920 không overflow, tablet768 và mobile390 một cột; gõ/3ảnh/private/remove/drop/AI đồng bộ; text dài cuộn preview600px; mobile cuộn500px tới media/công cụ. Đóng→tiếp tục giữ dữ liệu, native reload warning và lưu nháp text/private/3media đạt. Không đăng bài production.
- 753test offline đạt/53skip/112file,8test composer/preview đạt,tsgo và build22,24s đạt. Self-review tác giả, không review độc lập. Hồ sơ/ảnh mô phỏng/rollback:docs/desktop-post-composer-2026-11-27. Preview ứng dụng công khai và asset được kiểm online; composer có đăng nhập được kiểm bằng fixture local.

### 28/11/2026 — TRƯỚC: bản ghi RTMP trên4giờ
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ thực hiện nhánh `fix/quangvu-long-rtmp-replay` từ origin/main.
- Kiểm tra chỉ đọc Stream UID `4641dfe88bdfaf390fdca77d5707cb26`, session/replay/post và đường archive R2; bổ sung xử lý nguồn live không xuất được MP4 trên4giờ nếu cần. Snapshot trước mọi thay đổi production; giữ nguồn Stream cho tới khi bản thay thế xác minh đầy đủ, không ngắt live. Không thay hàng đợi tối ưu video feed/webcam. Test và Preview trước merge; ghi hồ sơ/rollback.

- Cập nhật chẩn đoán/phạm vi: HLS video/audio đều14.554,1giây, ENDLIST; replay2dcca8db-db44-49b8-97cc-edf261682786 kẹt mp4_export HTTP400, chưa có R2. Phục hồi remux HLS→MP4 giữ codec; bổ sung endpoint tải multipart chỉ một replay/UID bằng capability có hạn, không xuất APIkeys, không cấp quyền xóa hoặc publish. Chỉ nối pipeline publication sau remote size/hash/decode xác minh. Thêm phân loại giới hạn MP4 live4giờ, bảo toàn Stream/HLS; chưa hứa tự remux mọi phiên dài tương lai.

### 28/11/2026 — SAU: phục hồi bản ghi RTMP4:02:34
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/104 đã merge b226ce2, nhánh runtime đã xóa. Preview đúng head1a139d4: https://c64c3956.funprofile-supabase.pages.dev render thật đạt. Ba function deployed;7file so mã6khớp byte/1chỉBOM, không khác nội dung.
- Nguồn4641dfe88bdfaf390fdca77d5707cb26 vẫn đủ HLS14.554,1giây nhưng exportMP4 HTTP400 do giới hạn provider4giờ. Đã tải14.570tệp HLS, remux không encode lại thành MP4 R2 public2.758.959.012byte,full-decode timebase gốc đạt. Đọc toàn bộ329Range cố địnhETag, SHA2568f32c55650b56769d2b7c7ea7c385fbaafbf8f4ce929b526bf2dac90240edb7c khớp.
- Transaction có guard chỉ gắn đúng replay2dcca8db-db44-49b8-97cc-edf261682786; cron tự chuyển đúng post26c9de27-1a4d-4153-b469-f3927fad277f sangready_mp4/R2, giữ bài và tương tác. Stream dọn18:12:11,942 ngày28/11giờKualaLumpur, nguồn404; không xóa input/key hoặc ngắt live. Chrome thật phát đúngR2 ở đầu/giữa/gần cuối,1280×720,không lỗi sau dọnStream.
- Công cụ upload chỉ một public ended replay/UID bằng capability tạm, không xuất APIkeys/không có thao tác publish/delete. Đã gỡ capability và token local, quyền cũ401. Nhận diện liveInput/duration>4giờ trước export, giữ HLS và hẹn lại thay vì coi mất nguồn. Chưa thêm dịch vụ tự remux nền cho mọi phiên dài tương lai; các phiên đó còn cần phục hồi HLS bằng công cụ vận hành.
- 757test offline đạt/53skip,tsgo,Deno3function,build29,53s. Không thay hàng đợi tối ưu video cũ. Hồ sơ/SQL/receipt/rollback:docs/long-rtmp-replay-2026-11-28; raw snapshot và media backup local ignored. Nhánh kết quả docs/quangvu-long-rtmp-recovery-result.

- Đối chiếu thêm chính sách thời lượng: frontend/shared RTMP240phút, grace-watchdog mặc định4giờ; Stream recording.mode automatic có thể ghi từ nguồn OBS trước khi bấm live. Phiên14.457,283giây nhưng recording14.554,1giây, nên giới hạn phiên không bảo đảmMP4export<4giờ. Không đổi chính sách thời lượng trong bản sửa; giới hạn xuấtMP4 của provider vẫn còn.

### 28/11/2026 — TRƯỚC: Ruby–Đại Huỳnh replay chưa chuyển R2
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ thực hiện `fix/quangvu-ruby-replay-r2`.
- Đối chiếu video “Ruby–Đại Huỳnh làm kênh dẫn cho Cha”,28/11/2026 07:36UTC,56:21: xác định UID/session/replay/post và điểm kẹt archive; snapshot trước thay đổi production, sửa nguyên nhân và phục hồi bằng pipeline hiện hữu khi phù hợp. Giữ Stream tới khi R2/publication/playback xác minh; không ngắt live, không đổi quyền riêng tư hoặc hàng đợi tối ưu feed/webcam. Test và Preview trước merge; kèm hồ sơ/rollback.

- Cập nhật chẩn đoán/phạm vi: UID4a574ce41a29381867c59842c8f7f38c,Input165f93ddeee3ec027722e1b173b113e4,56:21,ready. Chủ32276998-38c9-4e5c-a26c-72f85a2033d0 (angelhuynhtydo),confige0d48bc5-c7a6-4909-9e48-e7c6d935eef6. Phiêncb0324ed-dc67-42ab-b562-139a9ff3e54f kết thúcmanual07:21UTC,go_live_clicked_at/post/replayNULL; recording tạo07:36UTC nằm sau phiên,0tham chiếu. Không nới strict matching/không tạo feed tự phát. Bổ sung công cụ archive recording chưa gắn phiên bằng capability tạm giới hạn đúngUID/config, server-side MP4→R2; xác minh media trước ghi creator_library của chủ (post/session/replayNULL), rồi mới dọn đúngStreamUID. Không xuất APIkeys hoặc sửa session cũ.

- Cập nhật khi phục hồi: copy R2 và full SHA256/decode đã đạt. Cleanup gặp HTTP546 do truyền tổng kích thước vào tham số rangeBytes của verifyR2PlayableUrl. Sửa probe còn32byte, vẫn đối chiếu tổng contentLength với signed HEAD; nguồn chưa bị xóa. Nhánh kết quả bao gồm bản sửa nhỏ này và qua Preview trước redeploy.

### 28/11/2026 — SAU: Ruby–Đại Huỳnh đã lưu R2
- PR106 mergebcdd520,PR107 merge998528d; hai nhánh runtime đã xóa. Preview a2142367 vàff3c4e8d xem Chrome thật đạt. Function production deployed;capability mộtUID đã thu hồi.
- Recording56:21 bắt đầu sau phiên manual đã kết thúc,không có post/replay nên archive thường không nhận. Đã copy492.475.142byte MP4 sangR2,full-decode H.264/AAC720p đạt;đọc toàn bộR2 SHA256c32b7b3b…8b3cf0 khớp. Libraryf1c5d581… đúngowner32276998…,không tạo feed hoặc gắn phiên cũ.
- Stream DELETE200/deletedtrue22:56:24 Kuala Lumpur,R2 sau dọn206/ftyp. HLS public có thể còn cache sauxóa. Sửa probe cleanup từtoàn bộfile xuống32byte để tránh546,giữ đối chiếutổngsize.761testoffline/53skip,tsgo,Deno/build đạt;4test+tsgo+Deno bản sửa đạt.
- Không đổi liveinput/key/cron/backfill. Công cụ archive recording chưapublish là thủcông,chưa thêm quét tựđộng. Hồsơ/snapshot/rollback:docs/ruby-replay-r2-2026-11-28;nhánh kếtquảdocs/quangvu-ruby-final-receipt.

### 29/11/2026 — TRƯỚC: bản ghi chưa liên kết giữ24giờ
- Cha đã xác nhận gửi Telegram và duyệt chính sách. Nhánh fix/quangvu-unpublished-recording-retention.
- Phạm vi: inventory recording Stream thuộc input dự án nhưng chưa có post/replay/tham chiếu hoặc job lưu; quan sát ít nhất24giờ sau khi xác nhận kết thúc rồi dọn có guard. Không chuyển R2,không đổi bản Ruby đãlưu hoặc pipeline video đãđăng. Bổ sung function/cron/checkpoint cầnthiết,kiểm thử,dryrun,snapshot vàrollback;Preview trướcmerge/bậtproduction. Trườnghợp không chắc chắn giữlại.

### 29/11/2026 — SAU: retention bản ghi chưa liên kết
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/109 đã merge `59b3208`, nhánh runtime đã xóa. Preview head `ce2e247` https://ae4c8f61.funprofile-supabase.pages.dev được Cha xác nhận hiển thị bình thường; HTML/13 assets200. Không tự nhận xem UI khi CUA lỗi.
- Production migration `20261129000100` và function mới đã deploy; bảy file bundle khớp nguồn. Guard OFF/lease/Ruby-library/RLS/ACL đạt trong rollback transaction; thiếu/sai token401. 788 test đạt/30skip, SQL fixture guard24h/reference/job/lease/tombstone/RLS,tsgo,Deno,build25,58s đạt; self-review tác giả.
- Quan sát hết25config với xóaOFF: một recording có tham chiếu được bảo vệ; chưa có mục chưa liên kết đủ điều kiện;0arm/0delete. Bật enabled/delete_enabled lúc01:04:45 ngày29/11 giờKualaLumpur. Cron riêng job92 mỗi10phút; chính lệnhpg_net request414084 trả200/khôngtimeout/deleteEnabledtrue. Chưa thửDELETE production vì không rút ngắn24giờ.
- Giữ ít nhất24giờ từ lần xác nhận ready ổn định; bản ghi đổi/córeference thì reset, inputkhôngrõ/đanglive giữlại. Không chuyểnR2 hoặc tạofeed. TrướcDELETE kiểm lại vàarm cólease/tombstone chốnggắn lạiUID. BảnRubyR2 giữnguyên. 13cron cũ vàtriggers cũ fingerprintkhôngđổi;không sửabackfill/input/key.
- Hồ sơ/SQL/snapshot/rollback:docs/unpublished-recording-retention-2026-11-29. Nhánh kếtquả docs/quangvu-unpublished-retention-result; tokenlocal đãxóa,credentialcron persistent riêng chỉ dùngendpointmới.

### 29/11/2026 — TRƯỚC: kiểm tra bình luận mở bài viết nổi
- Cha xác nhận đã gửi Telegram. Bé Quang Vũ kiểm tra chỉ đọc trải nghiệm nút Bình luận trên feed/trang cá nhân, desktop/mobile và luồng bài chi tiết. Chưa sửa tính năng hoặc dữ liệu production. Nhánh hồ sơ docs/quangvu-comment-spotlight-audit; báo kết quả và bằng chứng.

### 29/11/2026 — SAU: kết quả kiểm tra bình luận nổi
- Kết luận: FUN Profile hiện chưa có post spotlight/modal khi bấm Bình luận như ảnh Facebook. `FacebookPostCard.tsx` dùng toggle showComments rồi render CommentSection ngay dưới PostFooter; cả số bình luận và nút Bình luận cùng callback. Feed.tsx và ProfilePosts.tsx dùng chung card, không có nhánh desktop/mobile riêng cho thao tác này. Post.tsx là trang riêng có navbar/back, không phải overlay trên feed.
- Kiểm Chrome thật đã đăng nhập tại fun.rich: bấm Comment trên bài thường mở Write a comment bên dưới cùng thẻ, nền và hai sidebar vẫn hiển thị, URL giữ nguyên. Không gõ/gửi bình luận, không sửa post hoặc dữ liệu. Mobile/trang cá nhân được đối chiếu code chung, chưa thao tác trên thiết bị mobile thật. Chỉ thay mailbox; không sửa tính năng, không cần chạy test ứng dụng cho thay đổi tài liệu.
- Đề xuất nếu triển khai sau: desktop hộp bài nổi có nền mờ, nội dung/bình luận cuộn riêng, ô soạn luôn thấy, đóng trở về vị trí feed; mobile thiết kế theo chiều cao màn hình. Chưa thực hiện vì yêu cầu hiện tại chỉ kiểm tra. Nhánh docs/quangvu-comment-spotlight-audit.

### 29/11/2026 — TRƯỚC: triển khai hộp bài viết nổi khi bình luận
- Cha đã duyệt triển khai và xác nhận gửi Telegram. Nhánh feat/quangvu-post-comment-spotlight từ main mới nhất.
- Phạm vi: PostCard/PostFooter/CommentSection và component spotlight dùng chung feed/profile, i18n, test giao diện/logic. Desktop modal có nền mờ, mobile phù hợp viewport, giữ ô soạn dễ thấy/vị trí feed khi đóng và tránh nhân đôi player/realtime. Giữ nguyên backend, quyền riêng tư và hành vi gửi bình luận hiện hữu. Preview trước merge, mailbox kết quả và Telegram hoàn tất.

### 29/11/2026 — SAU: triển khai hộp bài viết nổi khi bình luận
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/112 đã squash merge vào main `8ac4449`; nhánh tính năng đã xóa. Preview đúng commit `e860cda`: https://9b203892.funprofile-supabase.pages.dev — đã gửi Cha và trực tiếp mở feed, bấm Bình luận thấy modal/ô soạn cố định, Escape đóng và trả focus.
- Bài thông thường dùng FacebookPostCard trên feed/profile: desktop modal 760 px, mobile toàn viewport, nội dung cuộn riêng; giữ một player/composer và bản nháp trong cùng lần mount, dừng realtime khi đóng. Không áp dụng thẻ quà tặng riêng, không đổi backend/quyền dữ liệu. Bản nháp không lưu bền qua reload/đổi trang.
- Kiểm chứng: tsgo + production build đạt; 116/116 file test, 791 đạt, 30 skip với 2 worker. Ba regression test riêng đạt, không có lỗi jsdom; full suite vẫn có cảnh báo jsdom NotFoundError ngoài kết quả test. Chrome local desktop và responsive 400×824 đạt; không gửi bình luận/upload kiểm thử production.
- Hồ sơ và rollback: `docs/post-comment-spotlight-2026-11-29/README.md`. Thư kết quả này đi nhánh docs riêng, không commit thẳng main.

### 29/11/2026 — TRƯỚC: sửa bộ chọn GIF trong bình luận nổi
- Quang Vũ đã gửi Telegram. Nhánh `fix/quangvu-comment-gif-layout` từ main mới nhất.
- Phạm vi: GifPicker/StickerPicker/CommentMediaUpload và tích hợp PostCommentSpotlight; sửa lưới GIF bị nén chồng, giới hạn viewport, lớp hộp chọn và thao tác chọn/đóng giữ bản nháp. Kiểm tra desktop/mobile, test hồi quy, Preview trước merge; không đổi backend hoặc gửi bình luận thử production.

### 29/11/2026 — SAU: sửa bộ chọn GIF trong bình luận nổi
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/114 đã squash merge vào main `49531b6`; nhánh sửa lỗi đã xóa. Cha xác nhận Preview https://e537dc7d.funprofile-supabase.pages.dev đạt trước merge (đúng commit `2641177`).
- Sửa grid GIF bị nén/chồng ảnh bằng hàng max-content và vùng cuộn giới hạn; đưa GIF/sticker sang Dialog portal để không lệch/cắt bởi transform của spotlight. Giữ bài viết/bản nháp khi chọn hoặc đóng picker, trả focus nút mở; type=button tránh submit form ngoài ý muốn.
- Kiểm chứng local Chrome desktop + responsive 400×824: GIF hiện riêng từng hàng; tìm/chọn GIF giữ bản nháp; sticker đều hàng, X/Escape chỉ đóng picker. tsgo và build đạt; 117 file test / 793 test đạt, 30 skip. Không gửi bình luận hoặc upload kiểm thử production.
- Cloudflare tự triển khai main sau merge; hồ sơ và rollback ở `docs/comment-gif-layout-2026-11-29/README.md`. Công cụ Chrome/IAB mất kết nối lúc kiểm tra Preview nên dùng xác nhận xem thật của Cha; không tuyên bố đã tự kiểm tra production sau deploy.

### 29/11/2026 — TRƯỚC: ngắt RTMP trước 4 giờ để xuất MP4 sang R2
- Quang Vũ đã gửi Telegram và duyệt mốc 3 giờ 50 phút. Nhánh `fix/quangvu-rtmp-before-four-hours` từ main mới nhất.
- Rà đồng hồ bản ghi Cloudflare, cảnh báo, cron tự kết thúc kể cả đóng tab, disable input có xác nhận và bảo vệ persistent input không ngắt nhầm phiên mới; giữ luồng xuất MP4/R2/xóa Stream sau xác minh. Không tạo hạ tầng tính phí. Backend production cần backup, kiểm chứng và rollback; qua Preview trước merge.

### 29/11/2026 — TIẾN ĐỘ: mốc RTMP 230 phút
- Đã sửa đồng hồ nguồn/Cloudflare, deadline không gia hạn khi reconnect, watchdog phía server, xác nhận disable input thật, giữ claim để retry khi ngắt thất bại và chặn mở lại input đang chốt phiên trước. Archive/R2 chỉ dọn nguồn sau xác minh như cũ.
- Typecheck và build đạt; 797 test toàn repo đạt, 30 skip; Deno 4 entry duration/grace/status/go-live đạt. Check graph create gặp lỗi type cũ ở streamKeyCrypto.ts:44, chưa sửa ngoài phạm vi.
- Đang tới cổng Preview; chưa merge/deploy hoặc bật tự ngắt. Audit SELECT cron/phiên production bị Management API từ chối do thiếu quyền database/query (403); cần giải quyết quyền kiểm chứng và canary riêng trước rollout. Backup nguồn chức năng đã tải vào thư mục local được ignore.

### 30/11/2026 — PREVIEW ĐẠT, chờ audit backend RTMP
- Cha xác nhận Preview `https://fc10e8a9.funprofile-supabase.pages.dev` (commit `0f23615`, PR #117) hiển thị bình thường.
- Chuẩn bị `docs/rtmp-before-four-hours-2026-11-29/audit-cron.sql` chỉ đọc lịch, lịch sử chạy và phiên RTMP mở. Đã nhờ Coordinator chạy qua SQL Editor vì Management API của tài khoản CLI trả 403 thiếu quyền database/query.
- Không merge/deploy khi chưa audit cron và canary ngắt nguồn/lưu R2. Preview chỉ xác minh frontend, chưa chứng minh tự ngắt production. Không cần gửi lại thông báo Telegram cho cùng phạm vi này.

### 30/11/2026 — ĐÃ AUDIT dashboard production, RTMP trước 4 giờ
- Cha mở Supabase và giao bé thao tác. Đã chạy SELECT trong SQL Editor đúng project `tljfqavndndfsvtazibe`: job 31/41 bật, `* * * * *`, endpoint đúng; 10 lần cron gần nhất succeeded; có HTTP 200/không timeout từ response nhận diện hai watchdog. Không suy từ cron succeeded rằng HTTP chắc chắn thành công; đã đọc thêm response riêng.
- Thời điểm audit 15:34 giờ Kuala Lumpur: không có phiên RTMP mở trong các trạng thái live/source_connected/ready_to_go_live/disconnect_grace/reconnecting/ending. Hồ sơ: `production-audit-2026-11-30.json`.
- Chưa deploy/merge: còn canary riêng kiểm chứng ngắt RTMP thật, chốt VOD và lưu R2. Không ngắt nguồn thật của người dùng để thử nghiệm. Quyền CLI database/query vẫn thiếu; dashboard là đường audit đã được Cha ủy quyền.

### 30/11/2026 — ĐỢT 1 backend đã deploy, chờ xác nhận phát canary
- Auto-review từ chối deploy đồng loạt 9 function vì blast radius; phương án giảm phạm vi chỉ deploy `live-duration-watchdog` đã được chấp thuận và hoàn thành. Hiện chỉ function này dùng mốc mới; chưa merge frontend/triển khai các function khác.
- Đã backup riêng đủ 9 function, đối chiếu verify_jwt không đổi; 150 test live và Deno 4 entry đạt trước deploy. Cảnh OBS thử riêng trống/không tiếng và phiên `de6c28dd-f171-4bc0-bbaa-deb9d19b543b` đã chuẩn bị.
- Auto-review chặn Start Streaming vì chưa có xác nhận rõ cho phát thật; đã hỏi Cha cho phép lưu chi tiết + phát OBS + công khai đúng phiên thử vài phút. Chưa streaming, canary chưa đạt; chi tiết `rollout-progress.json`.

### 30/11/2026 — CANARY ĐẠT: tự ngắt khi Producer đóng, lưu R2 và dọn Stream
- Cha đã xác nhận cho phép phát phiên thử trống/không tiếng. Canary riêng tự kết thúc bằng watchdog lúc 17:35:04 Kuala Lumpur, sau deadline rút ngắn 42,235 giây; input disabled, không lỗi. Tab Producer đã đóng, OBS giữ gửi nguồn tới khi bị chặn; OBS đã dừng sau đó.
- R2 xác minh 17:39:10, MP4 4.501.257 bytes; Stream dọn 17:40:09; archive done/error NULL. Bài `/angelquangvu/posts/post_218465` phát được 0:11→0:17 /4:01; đã pause. Không coi đây là soak test 230 phút.
- Rollout từng function đã được duyệt: duration/grace watchdog, status, go-live, create-session. Giữ archive/webhook/manual-end/disarm bundle cũ để giới hạn ảnh hưởng; luồng archive hiện có canary đạt. Hồ sơ đầy đủ trong `docs/rtmp-before-four-hours-2026-11-29/`; chưa merge tại thời điểm ghi này.

### 30/11/2026 — SAU: PR #117 đã merge, backend cutoff đang hoạt động
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/117 đã squash merge lúc 17:44:06 Kuala Lumpur, commit `108ba85`; nhánh implementation đã xóa. Preview Cha duyệt và build Cloudflare đạt; thay đổi sau Preview chỉ là hồ sơ.
- Tự ngắt và archive production đã chứng minh bằng canary nêu trên. Frontend main được Cloudflare Pages tự triển khai; không thay cấu hình cron, không tạo VPS.
- Nhánh `docs/quangvu-rtmp-cutoff-result` chỉ ghi kết quả sau merge theo Bước 6, không đổi runtime. Các mục “chưa merge” phía trên là lịch sử tại thời điểm ghi.

### 03/12/2026 — TRƯỚC: sửa avatar bị khuất trên mobile Android
- Cha đã xác nhận gửi Telegram. Quang Vũ kiểm tra header/menu tài khoản và luồng đổi ảnh đại diện trên màn hình hẹp, mức phóng chữ; giữ tương thích desktop.
- Phạm vi: FacebookNavbar, ProfileHeader/AvatarEditor/AvatarCropper nếu liên quan, responsive CSS và kiểm chứng viewport. Nhánh `fix/quangvu-mobile-avatar-overflow`; qua Preview trước merge, không đổi backend.

### 03/12/2026 — TIẾN ĐỘ: avatar mobile không còn bị đẩy bởi hàng công cụ
- Gom Quà/Ví/Nhạc vào Thêm dưới 640px; giữ profile/thông báo, search overlay dưới 1024px; thu nút đăng nhập khách, bỏ fixed width tablet và khớp safe-area header. Cropper avatar dùng dvh, footer có thể cuộn tới trên màn hình thấp.
- Typecheck/build đạt; Chrome local guest 320/412/768px và popup tìm kiếm/nhạc đã xem thật. Chưa thử máy Android vật lý/tài khoản đăng nhập/upload; cần Preview trên điện thoại bị lỗi trước merge. Hồ sơ `docs/mobile-avatar-overflow-2026-12-03/README.md`.

### 03/12/2026 — KẾT QUẢ: mobile avatar, Preview đạt và Cha cho phép merge
- Đã sửa header hẹp, search overlay và hộp cắt avatar; typecheck/build đạt, kiểm Chrome local 320/412/768px. Không thay backend.
- Cha xác nhận “ok rồi cha, cha có thể merge” cho Preview https://8c8c1142.funprofile-supabase.pages.dev, runtime commit `d68949b`. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/129; build Cloudflare đạt, không xung đột.
- Ghi nhận trước thao tác merge: được phép merge PR #129 và xóa nhánh; trạng thái merge chính thức theo PR. Commit bổ sung này chỉ là hồ sơ xác nhận, không đổi runtime đã duyệt.

### 07/12/2026 — TRƯỚC: thẻ xem nhanh hồ sơ tại bình luận
- Cha xác nhận đã gửi Telegram. Nhánh `feat/quang-vu-comment-profile-card` từ origin/main mới nhất.
- Phạm vi: CommentItem (tên/avatar, cả trả lời), component thẻ hồ sơ dùng chung, tái sử dụng trạng thái kết bạn/nhắn tin hiện hữu, kiểm thử tương tác. Thẻ mở trễ khi hover, truy cập bàn phím/mobile, tải hồ sơ khi cần; không đổi backend/schema hoặc tự tạo cơ chế follow giả. Qua Preview trước merge.

### 07/12/2026 — TIẾN ĐỘ: thẻ hồ sơ bình luận
- Đã thêm thẻ cho tên/avatar bình luận và trả lời: hover trễ 350ms, chạm/click hoặc bàn phím để mở, Escape đóng, portal tránh bị cắt trong modal; hồ sơ cache 60 giây và chỉ tải khi mở. Tái sử dụng FriendRequestButton, chat RPC hiện hữu; ẩn kết nối trên hồ sơ của mình, khách vẫn xem được hồ sơ.
- Không thêm Follow độc lập: schema hiện không có quan hệ follow, nút Follow ở Reels hiện gửi friendship; đã giải thích với Cha để tránh hai nút cùng một tác dụng. Memory index không tồn tại trong checkout này.
- tsgo đạt; test mới lazy-load/hồ sơ bản thân/Escape và 3 test spotlight đạt. Full suite đang chạy; các test tích hợp admin-backfill đang lỗi kết nối môi trường. Chưa merge, đang chuẩn bị PR/Preview.
- Bổ sung phạm vi i18n: thêm nhãn Xem hồ sơ còn thiếu trong từ điển Việt/Anh; dùng errorOccurred hiện có cho lỗi mở chat.

### 07/12/2026 — KẾT QUẢ TRIỂN KHAI, chờ xem thử trước merge
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/133; runtime mới nhất `ae1ad91`. Không merge, không deploy main.
- tsgo cuối đạt; production build local đạt (4 phút, prebuild đọc Supabase lỗi DNS nhưng cascade test 5/5 và Vite build đạt). Full suite: 110 file đạt, 9 file lỗi; 777 test đạt, 30 skip, 22 lỗi fetch ENOTFOUND Supabase. Test thẻ mới và spotlight đều đạt.
- Cloudflare build `71b1aee` đạt tại https://ccf2935f.funprofile-supabase.pages.dev; đang đợi Preview mới cho nhãn Việt/Anh. Đã mở được Preview qua Chrome native ở chế độ khách, chưa xác minh tương tác thẻ/tài khoản thật/mobile. Browser host unavailable, không tuyên bố đã kiểm chứng end-to-end. Không gửi lời mời/chat/bình luận thử trên production.
- Rollback nếu cần sau merge: revert PR #133. Không thay database/Edge Function/route. Bước tiếp theo: lấy đúng Preview cuối gửi Cha thử tên/avatar bình luận, rồi merge khi cổng Preview đạt; báo Telegram hoàn tất sau merge.

### 07/12/2026 — SAU: thẻ hồ sơ bình luận đã merge
- Cha xác nhận đã xem Preview https://6dae99a5.funprofile-supabase.pages.dev (runtime `ae1ad91`) đạt và yêu cầu merge. Commit tiếp theo `dcc1249` chỉ bổ sung mailbox, không đổi runtime; Cloudflare check SUCCESS, PR không xung đột.
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/133 đã squash merge lúc 11:48:34 Kuala Lumpur, commit `e27cbfc76504d9d4dee9ab5a68ed396cf1f79745`; nhánh tính năng đã xóa. Main được Cloudflare tự build/deploy; chưa xác minh giao diện production sau deploy tại thời điểm ghi.
- Hoàn tất thẻ tên/avatar bình luận và trả lời, kết bạn theo trạng thái hiện có, mở chat, xem hồ sơ; hỗ trợ chạm/bàn phím/Escape, hover trễ 350ms, cache 60 giây. Không thêm follow độc lập; không thay backend/schema.
- Kiểm chứng: tsgo/build đạt, 4 test tính năng/spotlight đạt. Full suite 777 đạt, 30 skip, 22 lỗi DNS Supabase; không coi suite xanh hoàn toàn. Chưa có số liệu tác động sau triển khai. Rollback: revert PR #133.
- Nhánh `docs/quang-vu-profile-card-result` chỉ ghi hồ sơ sau merge; không thay runtime đã được Cha duyệt.

### 07/12/2026 — TRƯỚC: thống nhất spotlight bình luận
- Cha đã xác nhận gửi Telegram. Quang Vũ triển khai trên nhánh `feat/quang-vu-comment-spotlight-unify` từ main mới nhất.
- Phạm vi: rà soát FacebookPostCard/PostCommentSpotlight và đưa GiftCelebrationCard sang spotlight dùng chung, giữ composer/bản nháp, cuộn/đóng/focus và responsive; kiểm thử hồi quy. Không đổi backend/schema. Gửi Preview trước merge.

### 07/12/2026 — TIẾN ĐỘ: spotlight bài quà tặng
- Xác nhận FacebookPostCard đã có spotlight từ PR #112, GiftCelebrationCard còn toggle bình luận inline. Đã đưa GiftCelebrationCard vào PostCommentSpotlight/RetainedPostContent dùng chung: cả nút và số bình luận mở modal, giữ một subtree/composer/bản nháp qua đóng mở, tắt realtime bình luận khi đóng. Mobile dùng viewport và ô soạn cố định từ spotlight hiện có.
- tsgo đạt; 6 test ở 3 file GiftCelebrationSpotlight, PostCommentSpotlight, CommentMediaUpload.pickers đạt. Test mới kiểm cả hai điểm mở, Escape/trả focus, giữ bản nháp, chỉ mount một composer và dừng realtime khi đóng. Build đang chạy; chưa merge. Không thay backend/token math hoặc giao diện màu quà tặng ngoài phạm vi.
- `.lovable/memory/index.md` không tồn tại trong checkout. Rollback dự kiến: revert PR tính năng; không có thay đổi production data cần khôi phục.

### 07/12/2026 — KẾT QUẢ NHÁNH: chờ cổng Preview
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/135; runtime `4a72fde`. Production build local đạt (Vite 29,17 giây), tsgo và 6 test liên quan đạt; chưa chạy lại toàn bộ suite vì lần gần nhất có 22 lỗi kết nối DNS Supabase ngoài phạm vi.
- Chưa merge. Cloudflare đang dựng Preview; cần Cha xem thử bài quà tặng và bài thường, cả số bình luận/nút Bình luận, đóng/mở giữ bản nháp và mobile. Không gửi bình luận/giao dịch thử trên production.

### 07/12/2026 — SAU: spotlight bình luận bài quà tặng đã merge
- Cha xác nhận Preview https://3412c1d5.funprofile-supabase.pages.dev đạt và yêu cầu merge. Cloudflare check SUCCESS, PR không xung đột, working tree sạch trước merge.
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/135 đã squash merge lúc 13:18:07 Kuala Lumpur, commit `206f54000069ec92fb9ebac6821bc95b8f060319`; nhánh tính năng đã xóa. Cloudflare tự build/deploy main; chưa xác minh giao diện production sau deploy tại thời điểm ghi.
- Bài quà tặng nay dùng spotlight chung với bài thường: nút/số bình luận mở modal, nội dung cuộn riêng, ô soạn cố định, đóng/mở giữ bản nháp và chỉ một composer; ngừng realtime bình luận khi đóng. Không đổi backend/schema/token math.
- Kiểm chứng: tsgo/build và 6 test liên quan đạt; chưa có số liệu tác động sử dụng sau triển khai. Rollback: revert PR #135. Nhánh kết quả chỉ sửa mailbox, runtime giữ nguyên Preview đã duyệt.

### 07/12/2026 — TRƯỚC: mở rộng soạn lời nhắn tặng quà
- Cha xác nhận đã gửi Telegram. Nhánh `fix/quang-vu-gift-message-editor` từ main mới nhất.
- Phạm vi: ô lời nhắn trong hộp tặng quà, tự giãn và khung soạn mở rộng desktop/mobile, giữ bản nháp/emoji và kiểm thử tương tác, nhãn i18n cần thiết. Không đổi token math, số tiền, wallet guard hoặc luồng giao dịch/backend. Qua Preview trước merge.

### 07/12/2026 — KẾT QUẢ NHÁNH: soạn lời nhắn rộng hơn, chờ Preview
- Thực tế luồng UnifiedGiftSendDialog dùng GiftFormStep, ô lời nhắn cũ rows=2. Đã tách GiftMessageEditor: tối thiểu khoảng 5 dòng, tự giãn theo nội dung tới 45dvh, có nút mở rộng thành khung soạn lớn desktop/toàn màn hình mobile. Nội dung controlled dùng chung, giữ emoji/bản nháp khi Xong/X/Escape; trả focus nút mở. Hiển thị số ký tự, không tự đặt giới hạn mới.
- Chỉ sửa GiftFormStep và component/test mới, nhãn Việt/Anh qua tDynamic. Không đổi số tiền/token math, xác nhận gửi, wallet/duplicate guard hoặc backend. Không thu gọn các trường giao dịch tự động: chế độ mở rộng đã dành riêng toàn bộ diện tích cho lời nhắn.
- tsgo đạt; 3 test đạt: giữ nội dung/emoji/Xong/Escape, tự giãn, Escape ở dialog lồng không đóng hộp tặng quà cha. Production build đạt. Không chạy lại full suite ngoài phạm vi (lần trước có 22 lỗi DNS Supabase). Chưa thử giao dịch hoặc gửi tiền thật.
- `.lovable/memory/index.md` không có trong checkout. Chưa merge; chờ Cloudflare Preview và Cha xem thử desktop/mobile. Rollback: revert PR tính năng, không có thay đổi dữ liệu production.

### 07/12/2026 — SAU: mở rộng soạn lời nhắn tặng quà đã merge
- Cha duyệt Preview https://f8dd9acd.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/137 đã squash merge lúc 14:29:17 Kuala Lumpur, commit `56fb5bab3a2a175e22e662633d822deb7f72fd6b`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Ô lời nhắn tự giãn, tối thiểu khoảng 5 dòng; thêm khung soạn lớn desktop/toàn màn hình mobile và đếm ký tự. Xong/X/Escape giữ nội dung/emoji, Escape chỉ đóng editor lồng, trả focus về nút mở. Không đổi số tiền, token math, wallet guard, bước gửi hoặc backend.
- tsgo/build và 3 test đạt. Chưa có số liệu sử dụng sau triển khai; chưa xác minh giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main. Rollback: revert PR #137.
- Nhánh thư kết quả chỉ sửa mailbox; runtime giữ nguyên bản Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: giữ định dạng lời nhắn tặng quà
- Cha xác nhận gửi Telegram. Nhánh `fix/quang-vu-gift-message-formatting` từ main mới nhất.
- Phạm vi: GiftMessageEditor, bước xác nhận và các nơi hiển thị lời nhắn gift; giữ xuống dòng/đoạn, bỏ nghiêng toàn bộ/ngoặc kép, rà clipboard Telegram và bổ sung định dạng an toàn/xem trước nếu phù hợp lưu trữ string hiện có. Kiểm thử hồi quy, qua Preview trước merge. Không đổi token math/giao dịch/schema.

### 07/12/2026 — TIẾN ĐỘ: renderer lời nhắn dùng chung
- Đã sửa xác nhận, GiftCelebrationCard, GiftCelebrationModal, DonationSuccessCard và DonationMessage dùng GiftMessageContent: giữ newline/dòng trống, bỏ ép nghiêng/ngoặc kép; feed thu gọn 3 dòng, mở rộng xem toàn bộ. Lời nhắn cũ còn newline sẽ hiển thị đúng, không sửa dữ liệu cũ.
- Editor thêm xem trước cùng renderer, hướng dẫn **đậm** / _nghiêng_; clipboard HTML Telegram được chuyển sang chuỗi đánh dấu đậm/nghiêng và đoạn văn/list khi có thông tin đó; text/plain vẫn dán mặc định. Không lưu/render raw HTML, bỏ script/style/img; không hỗ trợ giữ font/màu/liên kết có nhãn hoặc mọi định dạng Telegram. Không thay schema, vẫn lưu string hiện có.
- 7 test ở 3 file đạt (clipboard/preview, paragraphs/emphasis, HTML inert, editor giữ bản nháp, spotlight); tsgo trước vòng hoàn thiện đạt, đang kiểm tra cuối/build. Chưa merge, chưa gửi tiền thử. `.lovable/memory/index.md` không có trong checkout. Rollback: revert PR tính năng.

### 07/12/2026 — KẾT QUẢ NHÁNH: chờ xem Preview định dạng
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/139; runtime `7aacc40`. tsgo cuối đạt, production build đạt (1 phút 4 giây), 7 test liên quan đạt. Không chạy lại full suite ngoài phạm vi (lần trước có lỗi DNS Supabase). Chưa merge hoặc kiểm chứng dán clipboard Telegram trên trình duyệt thật; cần Cha thử nguồn Telegram của mình trên desktop/mobile trước merge.

### 07/12/2026 — SAU: giữ định dạng lời nhắn đã merge
- Cha duyệt Preview https://fb36e643.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/139 đã squash merge lúc 15:27:54 Kuala Lumpur, commit `5c9e9411df050ec10c470331a2d3683c75e2a28d`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Giữ newline/dòng trống trong xác nhận và các gift card; bỏ nghiêng/ngoặc kép bao toàn bộ, feed thu gọn 3 dòng. Editor có xem trước, hỗ trợ đậm/nghiêng dạng đánh dấu và chuyển clipboard HTML Telegram khi có thông tin tương ứng. Không giữ font/màu/liên kết có nhãn, không render raw HTML. Lời nhắn cũ còn newline được hiển thị đúng; không sửa dữ liệu cũ.
- tsgo/build và 7 test liên quan đạt. Không đổi giao dịch/token/wallet guard/schema. Chưa có số liệu tác động sau triển khai; chưa kiểm chứng giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main. Rollback: revert PR #139.
- Nhánh thư kết quả chỉ sửa mailbox, runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: sửa tiếp định dạng gift receipt bị bỏ sót
- Cha phản hồi trang chủ đạt nhưng gift receipt vẫn dồn đoạn/nghiêng/lộ **. Tiếp tục cùng phạm vi định dạng đã thông báo Telegram, không yêu cầu báo lại.
- Nhánh `fix/quang-vu-gift-receipt-formatting`: kiểm DonationReceivedCard và đường xuất ảnh/chia sẻ receipt, áp dụng renderer dùng chung và test đường hiển thị thực tế. Không đổi giao dịch/backend. Qua Preview trước merge.

### 07/12/2026 — TIẾN ĐỘ: xác định đường receipt bị sót
- DonationReceivedCard dùng bởi WalletTransactionHistory và DonationReceivedNotification vẫn render string thô, ép font-semibold italic và justify. PR #139 đã sửa DonationSuccessCard nhưng bỏ sót component này; nhận lỗi và sửa đúng chỗ.
- Đổi phần message sang GiftMessageContent, chữ thường/căn trái/cỡ text-sm và giữ đoạn/đậm/nghiêng có chủ đích. Component receipt này không có luồng xuất ảnh riêng (chỉ copy link giao dịch); không thêm chức năng xuất ảnh ngoài phạm vi.
- tsgo và 3 test ở 2 file đạt, gồm test render DonationReceivedCard thực tế (mock hiệu ứng/audio) với nội dung nhiều đoạn và **đậm**, kiểm không có ancestor italic/dấu ** thô. Build đang chạy; chưa merge.

### 07/12/2026 — KẾT QUẢ NHÁNH: receipt chờ Preview
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/141, runtime `5a39595`. Production build đạt (36,66 giây), tsgo và 3 test liên quan đạt. Không chạy lại full suite ngoài phạm vi. Chưa kiểm chứng receipt production hoặc sửa dữ liệu/gửi giao dịch thử.
- Chưa merge; chờ Cloudflare Preview để Cha mở receipt từ lịch sử/thông báo đối chiếu với trang chủ. Rollback: revert PR #141. Memory index `.lovable/memory/index.md` không có trong checkout.

### 07/12/2026 — SAU: gift receipt giữ định dạng đã merge
- Cha xác nhận Preview https://3f36895b.funprofile-supabase.pages.dev đạt và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/141 đã squash merge lúc 15:47:14 Kuala Lumpur, commit `e7b96c5521e077e3b04fdf2360142c345856705d`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- DonationReceivedCard mở từ lịch sử/thông báo đã dùng renderer chung: giữ dòng trống/đoạn và đậm/nghiêng có chủ đích, bỏ dấu ** thô/ngoặc kép/nghiêng toàn bộ/căn đều. Không sửa dữ liệu cũ hoặc giao dịch/token math.
- tsgo/build và 3 test liên quan đạt, có regression test trực tiếp receipt. Chưa có số liệu tác động sử dụng; chưa kiểm chứng giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main. Rollback: revert PR #141.
- Nhánh thư kết quả chỉ sửa mailbox; runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: giữ thao tác tạo bài khi cuộn
- Cha xác nhận đã gửi Telegram. Nhánh `fix/quang-vu-sticky-composer-actions` từ main mới nhất.
- Phạm vi: thanh tạo bài sticky trên feed, giữ Live/Ảnh/Cảm xúc khi cuộn, responsive và kiểm tra callback mở tương ứng. Không đổi backend hoặc navigation framework. Qua Preview trước merge.

### 07/12/2026 — KẾT QUẢ NHÁNH: sticky composer chờ Preview
- Nguyên nhân LazyCreatePost.PlaceholderShell dùng !compact để ẩn nhóm Live/Ảnh/Cảm xúc khi Feed chuyển isCompact do cuộn. Đã giữ nhóm nút ở mọi chế độ; compact chỉ giảm khoảng cách/ẩn avatar. Ô mở composer có min-w-0 để co giãn trên viewport hẹp, kể cả sau khi composer thật mount. Giữ callback initialAction hiện có; khóa nút trong Suspense loading. Màu nhóm placeholder dùng semantic tokens.
- tsgo đạt; production build đạt (35,21 giây); 7 test ở 2 file compact/lazy đạt: chuyển compact không mất nút, mỗi nút mở đúng action, lazy exports không lỗi. Chưa xem desktop/mobile trên trình duyệt thật; gửi Cloudflare Preview để Cha thử cuộn và thao tác. Không thay backend/route hoặc tạo post/live thử. Không chạy full suite ngoài phạm vi; memory index không có trong checkout.
- Chưa merge. Rollback: revert PR sửa thanh tạo bài.

### 07/12/2026 — SAU: giữ nút tạo bài khi cuộn đã merge
- Cha xác nhận Preview https://6118313a.funprofile-supabase.pages.dev đạt và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/143 đã squash merge lúc 15:59:40 Kuala Lumpur, commit `cdb0f5b9b5d08ce9402f915c9ccf9cb85c610eae`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Thanh thu gọn giữ Live/Ảnh/Cảm xúc, ô mở composer co giãn trên màn hình hẹp; giữ callback các action và khóa nút khi tải. Không thay backend/route, không phát live/tạo post thử.
- tsgo/build và 7 test liên quan đạt. Chưa có số liệu sử dụng sau triển khai; chưa kiểm chứng giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main. Rollback: revert PR #143.
- Nhánh thư kết quả chỉ sửa mailbox, runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: sửa vị trí khung soạn mở rộng
- Cha phản hồi khung mở rộng lệch ra ngoài viewport. Tiếp tục lỗi thuộc phạm vi editor đã thông báo Telegram; nhánh `fix/quang-vu-gift-editor-position` từ main mới nhất.
- Kiểm tra CSS định vị DialogContent của GiftMessageEditor desktop/mobile, sửa xung đột inset/translate và xác minh vị trí thực tế nếu công cụ hỗ trợ, giữ bản nháp/focus/Escape. Không đổi giao dịch hoặc nội dung. Qua Preview trước merge.

### 07/12/2026 — TIẾN ĐỘ: đã kiểm Chrome vị trí editor
- Nguyên nhân class sm:inset-auto truyền vào DialogContent làm tailwind-merge bỏ sm:left/top mặc định, trong khi translate -50% còn giữ. Bổ sung rõ sm:left-1/2, sm:top-1/2 và translate tương ứng sau inset reset, giới hạn width theo viewport. Chỉ sửa GiftMessageEditor, không đổi Dialog dùng chung.
- Chrome native local: fixture tạm render editor thật trong Dialog cha, dữ liệu giả dài 444 ký tự, có sidebar MetaMask mở. Đã thấy hộp nằm giữa viewport trang, đầy đủ tiêu đề/textarea/nút Done/X; Escape trả về Dialog cha và giữ nội dung. Fixture đã xóa, tab kiểm tra đã đóng, dev server đã dừng; không gửi quà hoặc dùng ví. Chưa kiểm trên điện thoại thật.
- tsgo đạt; 4 test editor đạt, bổ sung kiểm class căn giữa sau merge class để bắt hồi quy. Build đang chạy; chưa merge. Memory index không có trong checkout. Rollback: revert PR sửa vị trí.

### 07/12/2026 — SAU: căn giữa khung soạn mở rộng đã merge
- Cha duyệt Preview https://c720d3fe.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/145 đã squash merge lúc 16:12:08 Kuala Lumpur, commit `c2dfcc7ec8e897e442fe058b22fe362fbe281c9c`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Khai báo rõ vị trí desktop sau inset reset để không mất left/top khi tailwind-merge, giữ khung mở rộng giữa viewport trang, giới hạn chiều rộng; không đổi Dialog dùng chung, nội dung/giao dịch. Giữ bản nháp/focus/Escape.
- tsgo, production build (1 phút 16 giây) và 4 test đạt. Chrome local đã xem editor thật lồng trong Dialog cha với sidebar MetaMask mở, đầy đủ textarea/Done/X; Escape giữ nội dung. Chưa thử điện thoại thật hoặc xác minh giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main.
- Chưa có số liệu sử dụng sau triển khai. Rollback: revert PR #145. Nhánh thư kết quả chỉ sửa mailbox, runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: lỗi connector.getChainId khi tặng quà
- Cha xác nhận đã gửi Telegram. Nhánh `fix/quang-vu-wallet-connector-chain` từ main mới nhất.
- Phạm vi: truy nguyên lỗi connector.getChainId is not a function trong kết nối ví/đọc/chuyển mạng và xác nhận tặng quà, sửa tương thích lifecycle connector, kiểm thử mô phỏng. Giữ duplicate-send guard 30 giây và string/BigInt token math. Không gửi tiền thật hoặc thay backend/schema; qua Preview trước merge.

### 07/12/2026 — TIẾN ĐỘ: chặn connector chưa khôi phục trước ký
- Đối chiếu code Wagmi đang cài: persist chỉ giữ id/name/type/uid connector; getAccount trong trạng thái reconnecting có thể isConnected=true nếu còn address. getConnectorClient gọi connector.getChainId trước gửi. Đây là đường lỗi tái hiện được từ metadata-only connector; chưa có log production để kết luận mọi lần lỗi đều cùng nguyên nhân.
- useSendToken đọc config.state hiện tại trước chuyển mạng/ký, yêu cầu status connected và đủ getChainId/getAccounts/getProvider, kiểm account trong connection và connector không đổi sau chuyển mạng; truyền connector đã xác minh vào mutation. Trạng thái chưa sẵn sàng hiện thông báo tiếng Việt + nút reconnect, không tự phát lại giao dịch; người dùng phải kiểm tra/xác nhận lại. useAutoChainSwitch đợi phiên ví thật sự sẵn sàng, gồm cả chuyển mạng thủ công.
- 11 test ở 3 file đạt: chặn reconnecting/metadata-only connector, mismatch account, phục hồi rồi xác nhận mới gửi đúng một lần, chuyển mạng chờ readiness; regression Android hash muộn và duplicate-send guard vẫn đạt. tsgo đạt. Không đổi token math hoặc duplicate guard. Gửi nhiều người theo luồng tuần tự dùng useSendToken nên được bảo vệ; không sửa nhánh contract disperse chưa kích hoạt.
- Chỉ gửi giao dịch mô phỏng; chưa kiểm MetaMask production hoặc gửi tiền thật. Memory index không có trong checkout. Chờ build và Preview, chưa merge. Rollback: revert PR sửa connector.
- Production build cuối đạt; chưa merge hoặc tái hiện trên ví thật. Không chạy full suite ngoài phạm vi do các test live REST từng lỗi DNS Supabase; đã chạy đủ nhóm regression gửi tiền/chuyển mạng liên quan.

### 07/12/2026 — SAU: kiểm phiên ví trước tặng quà đã merge
- Cha duyệt Preview https://f63b8a98.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/147 đã squash merge lúc 16:31:23 Kuala Lumpur, commit `6bc58f876b4538575aab9bfe720d31e0f67c176a`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- useSendToken kiểm trạng thái/connector/account hiện tại trước chuyển mạng và ký; chặn connector metadata-only/reconnecting, hướng dẫn kết nối lại và yêu cầu xác nhận mới. useAutoChainSwitch đợi readiness. Không tự gửi lại, giữ nguyên duplicate-send guard 30 giây và token math/backend.
- tsgo, production build cuối (21,72 giây) và 11 test mô phỏng đạt, gồm regression Android hash muộn/chống gửi trùng. Chưa thử giao dịch thật hoặc xác minh mọi lỗi production đều cùng nguyên nhân; chưa kiểm giao diện production sau deploy tại thời điểm ghi. Cloudflare tự build/deploy main.
- Chưa có số liệu tần suất lỗi sau triển khai. Rollback: revert PR #147. Nhánh thư kết quả chỉ sửa mailbox, runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: hạn chế zoom nhầm trên mobile
- Cha xác nhận đã gửi Telegram cho hướng giữ pinch zoom/accessibility, hạn chế double-tap trên nút/thanh công cụ và rà tự zoom input. Nhánh `fix/quang-vu-mobile-zoom-behavior` từ main mới nhất.
- Phạm vi viewport/CSS input/UI controls và thanh điều hướng/composer liên quan, giữ viewer ảnh/tài liệu và pinch zoom. Không khóa user-scalable toàn trang, không chặn touchmove toàn ứng dụng. Kiểm thử và gửi Preview trước merge; kiểm iPhone/Android thật nếu có thiết bị/công cụ phù hợp.

### 07/12/2026 — KẾT QUẢ NHÁNH: hạn chế zoom nhầm, chờ Preview điện thoại
- Viewport đã đúng (width=device-width, initial-scale=1, viewport-fit=cover), giữ nguyên. CSS cũ font16 cho input bị utility text-sm/text-xs ghi đè; bổ sung selector có specificity đủ cho các class chữ nhỏ trên <=767px, dùng max(16px,1rem), không ép các input text lớn xuống 16px.
- Thiết bị pointer coarse: nút/link/summary/role-button thông thường dùng touch-action: manipulation để bỏ double-tap zoom của trình duyệt, vẫn cho pan/pinch. Loại trừ touch-none, inline touch-action và data-custom-touch-gestures; không đặt none/pan-y lên body, không chặn touchmove hay khóa zoom viewport. Viewer ảnh/tài liệu không đổi.
- tsgo và production build đạt (22,82 giây), git diff --check sạch. CSS-only, không thêm test mô phỏng gesture jsdom vì không phản ánh hành vi Safari. Chrome local fixture viewport 390px: text-sm tính ra 16px, text-2xl vẫn ~23,91px, viewer touch-action auto; đã focus input. Fixture/tab đã xóa/đóng, dev server dừng. Chưa test gesture/pinch/keyboard trên iPhone/Android thật, không tuyên bố đã xác minh autozoom Safari hoặc layout ở zoom 200%.
- Cần Cha thử Preview: iPhone Safari/Android Chrome chạm 2 lần nút Home, focus tìm kiếm/bình luận/lời nhắn, pinch chữ và ảnh vẫn được. Không tạo bài/giao dịch thử. Chưa merge; rollback revert PR CSS. Memory index không có trong checkout.
- Đối chiếu MDN touch-action và viewport: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action ; https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport

### 07/12/2026 — SAU: hạn chế zoom nhầm mobile đã merge
- Cha duyệt Preview https://a7be0a23.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/149 đã squash merge lúc 16:44:56 Kuala Lumpur, commit `59f6d8cce7fb8c281b86bee88d7de953ea6bac27`; nhánh tính năng đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Nút điều khiển thông thường trên pointer coarse dùng manipulation giảm double-tap zoom, giữ pan/pinch; ô nhập text-sm/text-xs <=767px có cỡ tối thiểu max(16px,1rem), không ép ô chữ lớn nhỏ lại. Không khóa zoom viewport, không chặn touchmove toàn trang, không đổi media viewer.
- tsgo/build/diff check đạt; Chrome local viewport 390px đã kiểm chữ nhỏ 16px, chữ lớn ~24px và viewer gesture auto. Bé chưa kiểm gesture/keyboard trên iPhone/Android thật hoặc giao diện production sau deploy; không suy từ xác nhận Preview của Cha rằng đã kiểm đủ mọi thiết bị. Không thêm test jsdom gesture không có ý nghĩa cho CSS-only.
- Cloudflare tự build/deploy main; chưa có số liệu sử dụng sau triển khai. Rollback: revert PR #149. Nhánh thư kết quả chỉ sửa mailbox, runtime giữ nguyên Preview Cha đã duyệt.

### 07/12/2026 — TRƯỚC: hoàn tác kiểm tra phiên ví PR #147
- Cha yêu cầu hoàn lại đúng PR #147 theo ảnh và xác nhận đã gửi Telegram. Nhánh `revert/quang-vu-wallet-readiness` từ main mới nhất.
- Phạm vi: hoàn tác runtime/test của #147 về trạng thái trước thay đổi kiểm readiness/reconnect; giữ các thay đổi khác, duplicate-send guard 30 giây và lịch sử mailbox. Không đổi backend/giao dịch dữ liệu; không gửi tiền thử. Kiểm tra tsgo/test/build và qua Preview trước merge. Cha đã được thông tin lỗi getChainId cũ có thể xuất hiện lại.

### 07/12/2026 — KẾT QUẢ NHÁNH: hoàn tác #147, chờ Preview
- Đảo chính xác diff phần src của commit `6bc58f876b4538575aab9bfe720d31e0f67c176a` (#147); giữ toàn bộ lịch sử mailbox thay vì xóa thư cũ. Các file useSendToken/useAutoChainSwitch và test Android khớp bản trước #147; gỡ helper/test readiness chỉ được thêm bởi #147, không còn import mồ côi.
- Giữ duplicate guard 30.000ms, sendInFlight/signingRequest guard; không động CSS zoom #149, editor/receipt/spotlight hoặc các thay đổi khác. Lỗi getChainId ban đầu có thể xuất hiện lại theo hành vi trước #147; không khẳng định hoàn tác sửa được nguyên nhân lỗi ví.
- tsgo/build đạt (26,25 giây); 3 test Android gồm hash muộn/chống gửi trùng/từ chối ví đạt. Diff check sạch; không gửi tiền thật. Chưa merge; lấy Preview mời Cha xem trước merge. Khôi phục bản readiness nếu cần bằng revert PR hoàn tác này. Memory index không có trong checkout.

### 07/12/2026 — SAU: hoàn tác PR #147 đã merge
- Cha duyệt Preview https://8c6adc97.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/151 đã squash merge lúc 21:37:25 Kuala Lumpur, commit `23f9bb9bafd00103f922ed26a6842beda511e6d7`; nhánh hoàn tác đã xóa. Cloudflare check SUCCESS trước merge, không xung đột.
- Hoàn tác riêng runtime/test #147: useSendToken/useAutoChainSwitch về đúng bản trước readiness checks/reconnect action; gỡ helper/test riêng. Giữ lịch sử mailbox, duplicate-send guard 30 giây, signingRequest/sendInFlight và mọi thay đổi khác gồm zoom mobile #149.
- tsgo/build và 3 regression test Android đạt trước merge; không gửi tiền thật. Chưa xác minh production sau deploy; Cloudflare tự build/deploy main. Lỗi getChainId cũ có thể trở lại, không coi rollback là sửa nguyên nhân lỗi ví.
- Nếu cần khôi phục readiness: revert PR #151 qua nhánh/PR/Preview. Nhánh thư kết quả chỉ sửa mailbox, không đổi runtime đã duyệt.

### 08/12/2026 — TRƯỚC: nút thêm mạng xã hội hồ sơ Amos
- Cha xác nhận đã gửi Telegram. Nhánh `fix/quang-vu-profile-social-links` từ main mới nhất.
- Phạm vi: avatar/social links orbit và nút thêm/sửa khi chưa có liên kết, đường Edit Profile/lưu/hiển thị và responsive desktop/Android/iPhone. Không sửa dữ liệu tài khoản thật để thử. Kiểm trình duyệt/viewport khi có công cụ, phân biệt với thiết bị thật; qua Preview trước merge. Không đổi backend/schema nếu chưa ghi nhận thêm.

### 08/12/2026 — KẾT QUẢ NHÁNH: bổ sung nút mạng xã hội, chờ Preview
- Code cũ chỉ hiện các slot đã lưu khi chủ hồ sơ có dữ liệu một phần; phù hợp hiện tượng ảnh Amos nhưng chưa truy vấn dữ liệu tài khoản để kết luận. Chủ hồ sơ nay thấy đủ 9 nền tảng để bấm thêm trực tiếp; slot gợi ý chỉ ở UI, không tự lưu DB. Giữ kiểm tra chủ tài khoản khi ghi.
- Chừa khoảng dưới vòng avatar để icon không đè tên. Edit Profile tự chọn nền tảng còn thiếu, tránh thêm trùng Facebook khi Facebook đã tồn tại.
- 4 test mô phỏng kiểm tra hiển thị/lưu đúng chủ hồ sơ/khách/không trùng nền tảng đạt; tsgo và build đạt (23,21 giây). Kiểm tra trình duyệt Chrome bằng mẫu dữ liệu giả ở 320/390/430px: 9 nút đủ, tên không bị đè; ô Facebook mở trong khung 320px. Đã xóa fixture cục bộ; không lưu dữ liệu thật.
- Chưa thử máy Android/iPhone thật hoặc bàn phím cảm ứng. Cần Cha kiểm tra Preview trên thiết bị trước merge. Không đổi backend/schema/file sinh tự động. Memory index không có trong checkout. Chưa merge.

### 08/12/2026 — SAU: nút mạng xã hội hồ sơ đã merge
- Cha duyệt Preview https://dcbab6e6.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/153 đã squash merge, commit `2e87332a135728adc1eddc83749e603602093db0`; nhánh sửa đã xóa. Cloudflare Preview SUCCESS, không xung đột.
- Chủ hồ sơ có dữ liệu một phần thấy đủ 9 nền tảng để thêm; slot gợi ý không tự lưu DB. Chừa khoảng dưới avatar để tránh icon đè tên. Edit Profile tránh chọn trùng nền tảng đã lưu.
- Typecheck/build và 4 test đạt; mẫu Chrome 320/390/430px đủ nút, tên tách khỏi icon; mở ô Facebook ở 320px đạt. Chưa kiểm tra thiết bị Android/iPhone thật, không sửa dữ liệu tài khoản thật. Cloudflare tự build/deploy main; chưa xác minh production sau deploy.
- Thư kết quả chỉ đổi mailbox, giữ nguyên runtime của Preview đã duyệt. Khôi phục nếu cần bằng PR revert #153 qua Preview.

### 08/12/2026 — TRƯỚC: khẩn lỗi tải Profile
- Cha báo desktop/mobile hiện màn hình app update module Profile, xác nhận đã gửi Telegram. Quang Vũ kiểm tra deploy/cache và module Profile, đối chiếu PR #153; nhánh `fix/quang-vu-profile-load-error`. Không đổi DB/ví; xác minh nguyên nhân trước sửa, qua Preview.

### 08/12/2026 — KẾT QUẢ NHÁNH: phục hồi Profile khi hết lượt reload
- Console tab lỗi dùng entry index-D4fhzkmN ghi lỗi MIME HTML với history/hash/vendor-web3, sau đó missing-default Profile và reload budget exhausted. HTTP hiện tại trả JS hợp lệ; entry hiện hành index-By5p7Yyz, Profile có default export. Mở tab mới cùng hồ sơ với __fun_update đã tải thành công, hiển thị social links. Chưa kết luận nguyên nhân CDN ban đầu; không có bằng chứng runtime social links lỗi.
- Sửa lỗi đã xác minh: nút Update now/Open updated homepage không thể vượt budget tự reload đã hết. Thêm cờ userInitiated chỉ cho hai thao tác thủ công; countdown tự động giữ budget. Mỗi lần hard update chỉ điều hướng một lần khi warm shell chậm vượt fallback timer.
- 11 test recovery đạt, tsgo đạt; không đổi DB/ví/cache policy hoặc phần social links. Chưa thử iPhone/Android thật. Chờ build/Cloudflare Preview trước merge. Memory index không có trong checkout.

### 08/12/2026 — SAU: PR #155 khôi phục cập nhật thủ công đã merge
- Cha duyệt Preview https://31daafd4.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/155 đã squash merge, commit `4b6eac7eabb4470c0727658d730834173773e799`; nhánh sửa đã xóa. Cloudflare Preview SUCCESS, không xung đột.
- Hai nút cập nhật thủ công có thể khởi động lại budget sau khi hết lượt tự phục hồi; countdown tự động vẫn bị giới hạn. Hard update chỉ điều hướng một lần khi mạng chậm. Không đổi social links/DB/ví.
- tsgo, build (50,03 giây), 11 recovery tests đạt. Đã mở hồ sơ production thành công trong tab Chrome mới với cache bust trước merge. Chưa thử Android/iPhone thật hoặc xác minh production sau deploy; chưa xác định đầy đủ nguyên nhân CDN trả HTML ban đầu. Cloudflare tự build/deploy main.
- Thư kết quả chỉ đổi mailbox, runtime giữ nguyên bản Preview đã duyệt. Khôi phục bằng PR revert #155 nếu cần.

### 08/12/2026 — TRƯỚC: nhất quán định dạng lời chúc quà tặng
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra dán/soạn/lưu/render Gift Celebration, gift card và thu gọn/mở rộng. Nhánh `fix/quang-vu-gift-format-consistency` từ main mới nhất; không tự sửa dữ liệu quà đã gửi. Qua Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: sửa mất cấu trúc khi dán lời chúc
- Tái hiện hai lỗi clipboard: editor chỉ chuyển HTML khi có bold/italic nên đoạn HTML thuần cấu trúc bị bỏ qua; parser trả sớm khi gặp bold/italic trên block nên bỏ dấu ngắt block. Không có URL/dữ liệu cụ thể của quà trong ảnh để kết luận nguyên nhân từng tin.
- Dán HTML có cấu trúc kể cả không có emphasis; giữ ranh giới block trước/sau định dạng và đánh dấu đậm/nghiêng theo từng dòng. Nếu plain text giữ nhiều dấu xuống dòng hơn HTML thì ưu tiên plain để không làm mất cấu trúc; không nhân đôi marker đậm khi Telegram lồng tag/style. Editor thường và mở rộng dùng cùng xử lý.
- Luồng record-donation truyền body.message trực tiếp vào donations.message/posts.gift_message; các màn Gift Celebration, xác nhận, success/received card, CelebrationModal dùng GiftMessageContent whitespace-pre-wrap. Thu gọn/mở rộng không đổi text. Không đổi backend/DB/ví hoặc nội dung quà cũ; không tự đoán xuống dòng cho nội dung đã bị lưu dồn.
- 13 test clipboard/editor/render đạt, tsgo đạt. Chờ build/Preview; chưa merge. Memory index không có trong checkout. Chưa xác minh trường hợp cụ thể trên production hoặc clipboard Telegram thiết bị thật.

### 08/12/2026 — SAU: nhất quán định dạng clipboard lời chúc đã merge
- Cha duyệt Preview https://d81fa715.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/157 đã squash merge; commit `1cac9d372d00f570c347abeff4126f9474d633e7`, nhánh sửa đã xóa. Cloudflare Preview SUCCESS, không xung đột.
- Dán giữ cấu trúc HTML cả khi không có bold/italic; không bỏ ngắt block khi block có emphasis; marker theo dòng và không lặp khi tag/style lồng nhau. Ưu tiên plain text nếu giữ nhiều xuống dòng hơn. Editor thường/mở rộng dùng chung xử lý.
- 13 test clipboard/editor/render, tsgo và build cuối (45,09 giây) đạt. Không đổi DB/ví/nội dung quà cũ; chưa xác minh clipboard thiết bị Telegram thật hoặc nguyên nhân riêng từng tin trong ảnh. Cloudflare tự triển khai main; chưa xác minh production sau deploy.
- Thư kết quả chỉ đổi mailbox, runtime giữ nguyên Preview đã duyệt. Khôi phục nếu cần bằng PR revert #157 qua Preview.

### 08/12/2026 — TRƯỚC: khẩn boot rescue bị kẹt
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra boot guard index.html, tải entry/chunk và deploy/cache; nhánh `fix/quang-vu-app-boot-rescue`. Không xóa dữ liệu tài khoản/phiên ví để thử; sửa nguyên nhân có bằng chứng, qua Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: phục hồi entry và tránh kẹt boot guard
- Console production tab rescue ghi entry `/assets/index-B6L-Dm0P.js` trả MIME text/html; thử tab mới/cache-bust và hard reload vẫn gặp lỗi. HTTP kiểm tra riêng cùng asset và query mới hiện trả JavaScript; không quy lỗi cho phiên ví. Chưa khôi phục trực tiếp tab production hoặc xác định cấu hình CDN gây HTML ban đầu.
- Boot guard trước đây xóa wagmi/WalletConnect và chờ cleanup không giới hạn; nay bảo toàn storage ví/auth/navigation, refresh entry HTTP cache bằng fetch cache:reload trước điều hướng, timeout phục hồi 4 giây và chống điều hướng lặp. Script ngoài entry/lỗi sau khi main chạy không ghi đè app; callback SW muộn không ép reload khi main đã chạy.
- Mốc 20 giây khi mạng chậm chỉ hiện hướng dẫn chờ/thử lại, không tự cắt tải entry đang diễn ra. Giữ budget auto và thử lại thủ công. Thông báo không khẳng định cache/phiên ví hỏng khi chưa có bằng chứng.
- 17 test boot/recovery đạt, tsgo đạt; chờ build/Cloudflare Preview. Không đổi backend/DB/ví/giao dịch, không chỉnh cache policy CDN. Memory index không có trong checkout. Chưa thử Android/iPhone thật; chưa merge.

### 08/12/2026 — SAU: hotfix boot rescue #159 đã merge
- Cha duyệt Preview https://3158252b.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/159 đã squash merge; commit `9be224e43dcffce69f2d4bcbdfd590a0f3a28b75`, nhánh sửa đã xóa. Cloudflare Preview SUCCESS, không xung đột.
- Refresh entry HTTP cache trước điều hướng; giới hạn chờ phục hồi 4 giây, chống điều hướng lặp. Giữ storage ví/auth/navigation; không ghi đè app đã boot vì lỗi script khác/callback SW muộn. Mốc tải chậm 20 giây cho chờ/thử lại thay vì tự cắt tải; giữ budget auto.
- 17 boot/recovery tests, tsgo và build (45,34 giây) đạt. Bé mở trang chủ Preview trong Chrome thành công, feed khách hiển thị. Không thao tác đăng nhập hoặc ví trên Preview; chưa kiểm Android/iPhone thật.
- Cloudflare tự triển khai main; chưa xác minh production sau deploy hoặc xác định đầy đủ nguyên nhân CDN trả HTML ban đầu. Thư kết quả chỉ đổi mailbox, runtime giữ nguyên bản Preview được duyệt. Khôi phục bằng PR revert #159 qua Preview nếu cần.

### 08/12/2026 — TRƯỚC: đồng bộ ảnh bìa hồ sơ 1702:630
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra khung ảnh, crop/upload, CDN và Honor Board desktop/mobile; nhánh `fix/quang-vu-profile-cover-ratio` từ main mới nhất. Hiện mobile ẩn cover, desktop cao cố định 280px, crop/CDN 3:1. Đồng bộ 1702:630, chuyển Honor Board xuống dưới, không thay dữ liệu/ảnh hồ sơ thật để thử. Qua Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: ảnh bìa đồng bộ 1702:630, chờ Preview
- Chia sẻ config 1702×630 cho khung ProfileHeader/EditProfile, CoverCropper/export, CDN cover và giới hạn nén. Ảnh mobile không còn bị ẩn; bỏ chiều cao desktop cố định 280px. CDN dùng center để không tự đổi điểm crop đã chọn.
- Honor Board chuyển xuống sau thông tin hồ sơ, không đè ảnh. Avatar/orbit chuyển xuống dưới cover để giữ vùng chữ/ảnh; giãn khoảng desktop tránh icon đè tên. Nút sửa bìa đưa chủ hồ sơ tới tab edit.
- EditProfile mở cropper kéo/zoom trước khi upload, có hướng dẫn kích thước/giữ nội dung cách mép. Hủy không upload; xác minh tài khoản khi lưu; ảnh cũ chỉ xóa sau khi DB cập nhật thành công. Refresh cover nền, không chuyển tab làm mất bản nháp form.
- tsgo, build (24,51 giây), 2 test crop/upload/hủy/giữ ảnh cũ khi lưu lỗi đạt. Không sửa ảnh/dữ liệu thật để thử; chưa thử thiết bị Android/iPhone thật. Chờ kiểm tra trực quan Preview, chưa merge. Memory index không có trong checkout.
- Đối chiếu: 1702×630 là gấp đôi 851×315 (khuyến nghị phổ biến), không khẳng định mọi profile/Page Facebook có cùng khung. Facebook Help chặn truy cập; tham khảo https://blog.hootsuite.com/social-media-image-sizes-guide/ .

### 08/12/2026 — KIỂM TRA PREVIEW: ảnh bìa và tablet
- Preview đầu 09ebc624 mở được hồ sơ khách; khung cover rộng/cao đúng khoảng 2,70:1, avatar/Honor Board ở dưới. Ảnh bìa/đại diện hiển thị fallback trên phiên khách, chưa xác minh ảnh thật hoặc upload thật. Console có request profile 401; không khẳng định CDN hay thay đổi tỷ lệ gây lỗi ảnh. Public REST kiểm tra riêng chưa kết nối được (URLError), không ghi dữ liệu.
- Quan sát viewport 768px: hàng avatar/info/action chật. Đổi sang xếp dọc dưới lg để tránh tràn tablet, thêm min-w-0 cho thông tin. Chưa hoàn tất 390px do cửa sổ Chrome được người dùng chuyển trong lúc kiểm tra. Cần Cha kiểm tra Preview đăng nhập trên mobile/desktop trước merge.

### 08/12/2026 — ĐIỀU CHỈNH PREVIEW THEO CHA: Honor Board cùng hàng avatar
- Cha phản hồi bố cục chưa đẹp, thông tin bị hàng action ép hẹp; yêu cầu Honor Board cùng hàng avatar và cho bé quyết bố cục. Tiếp tục PR #161/nhánh hiện tại: hàng đầu desktop avatar bên trái, Honor Board bên phải; tên/tiểu sử và nút phía dưới đủ chiều rộng; mobile xếp dọc. Không cần Telegram mới vì cùng phạm vi ảnh bìa/hồ sơ đang Preview.

### 08/12/2026 — ĐIỀU CHỈNH PREVIEW: nhóm nút ở vùng phải
- Cha đề xuất đưa Edit Profile/Admin/lịch sử/gift và nút liên quan sang vùng trống bên phải. Tiếp tục PR #161: desktop thông tin bên trái, nhóm nút dưới Honor Board bên phải; tablet/mobile xếp dọc để không ép chữ. Giữ nguyên quyền và handler của nút.

### 08/12/2026 — SAU: ảnh bìa và bố cục hồ sơ #161 đã merge
- Cha duyệt Preview cuối https://f66e4091.funprofile-supabase.pages.dev/angelquangvu và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/161 đã squash merge; commit `8f5f9c745ad8ea754b18a15b38b046d05ec3cfc9`, nhánh sửa đã xóa. Cloudflare Preview SUCCESS, không xung đột.
- Đồng bộ cover/crop/export/CDN/nén theo 1702:630, hiện ảnh bìa trên mobile. Desktop avatar trái/Honor Board phải; thông tin trái/nhóm nút phải ở hàng dưới. Mobile/tablet xếp dọc, nút tự xuống hàng. Giữ nguyên quyền và handler các nút.
- Edit Profile mở cropper trước upload; hủy không ghi dữ liệu, kiểm tra tài khoản khi lưu, chỉ xóa ảnh cũ sau khi cập nhật DB thành công; refresh nền không chuyển tab làm mất bản nháp.
- Typecheck/build cuối (36,31 giây) đạt; 2 test crop/upload/hủy/giữ ảnh cũ khi lưu lỗi đạt. Preview đầu đã kiểm khung desktop/768px, phát hiện và sửa ép chữ. Kiểm trực quan bản cuối bị giới hạn do công cụ timeout/phiên khách ảnh fallback; Cha đã xem và duyệt. Không thay dữ liệu ảnh thật để thử, chưa thử Android/iPhone thật. Chưa xác minh production sau deploy.
- Cloudflare tự triển khai main. Thư kết quả chỉ đổi mailbox, runtime giữ nguyên Preview đã duyệt. Khôi phục bằng PR revert #161 qua Preview nếu cần.

### 08/12/2026 — TRƯỚC: Menu 9 ô trên navbar
- Cha xác nhận đã gửi Telegram. Quang Vũ gộp nút + và … hiện có trên mobile/tablet vào Menu 9 ô; giữ các lối tạo bài/story/reel/live và quà/ví/nhạc. Nhánh `feat/quang-vu-header-grid-menu` từ main mới nhất. Không đổi route/backend/quyền, kiểm responsive và Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: Menu 9 ô, chờ Preview
- Thay hai trigger +/… mobile/tablet bằng một Menu 9 ô vuông nhỏ. HeaderGridMenu nhóm Tạo mới (post/story/reel/live) và Khám phá & công cụ (gift/wallet/music), giữ route/callback và điều kiện đăng nhập hiện có. Bỏ cụm quà/ví/nhạc tablet khỏi navbar vì đã nằm trong Menu; desktop giữ các điều khiển sẵn có.
- Popover giới hạn theo viewport, cuộn dọc, icon kèm tên, focus-visible; tự đóng khi chọn route/live và hỗ trợ Escape. forceMount giữ các control gift/music để tránh unmount hộp thoại con khi menu đóng.
- tsgo và 6 test route/live/gift quyền/nhạc/Escape đạt; chờ build/Preview. Không đổi route registry/backend/ví hoặc dữ liệu thật. Chưa kiểm Android/iPhone thật. Memory index không có trong checkout; chưa merge.

### 08/12/2026 — SAU: Menu 9 ô #163 đã merge
- Cha duyệt Preview https://f0f7f8ec.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/163 đã squash merge, commit `2ff4efcfcf7f23a845b3727b1ea78372fae63010`; nhánh tính năng đã xóa. Head Preview `96b4a628d293ceb0ed8b6aca97e8daae6f610fe6`, Cloudflare SUCCESS.
- Mobile/tablet gộp + và … thành một Menu 9 ô, giữ bốn chức năng tạo nội dung và các công cụ quà/ví/nhạc. Giảm hai trigger xuống một, tên chức năng rõ ràng; menu tự cuộn theo chiều cao màn hình. Desktop giữ các điều khiển hiện có.
- tsgo, 6 test và build (22,99 giây) đạt. Chưa thử Android/iPhone thật hoặc xác minh production sau deploy. Cloudflare tự triển khai main.
- Nhánh `docs/quang-vu-header-grid-menu-result` chỉ ghi thư kết quả, không thay runtime đã duyệt. Khôi phục bằng PR revert #163 qua Preview nếu cần.

### 08/12/2026 — TRƯỚC: menu avatar mobile
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra và sửa avatar navbar mobile/tablet mở menu tài khoản dùng chung desktop: hồ sơ, ngôn ngữ, cài đặt, cập nhật app, đăng xuất; giữ quyền quản trị. Nhánh `fix/quang-vu-mobile-avatar-menu`. Phạm vi navbar và kiểm chứng responsive, không đổi backend/route/auth logic; qua Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: menu avatar mobile, chờ Preview
- Nguyên nhân: mobile/tablet dùng nút chuyển thẳng tới hồ sơ, dropdown tài khoản chỉ render desktop. Dùng chung dropdown trên mọi kích thước khi đã đăng nhập; giữ lối tới hồ sơ, settings, forceAppUpdate và signOut hiện có, giữ điều kiện quyền admin/founder.
- Ngôn ngữ mở inline trong menu thay vì popup con bên trái; giới hạn rộng theo viewport và cuộn theo chiều cao, vùng chạm tối thiểu 40px trigger/44px mục chính. Không tạo route/backend mới. Memory index không có trong checkout.
- tsgo/build (24,27 giây) và 14 test (8 avatar + 6 Menu 9 ô) đạt: mobile/desktop, điều hướng, quyền, ngôn ngữ, cập nhật, đăng xuất mock, pointer và bàn phím. Chưa thử thiết bị Android/iPhone thật, chưa merge; chờ Cha xem Cloudflare Preview.

### 08/12/2026 — SAU: menu avatar mobile #165 đã merge
- Cha duyệt Preview https://74c4a553.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/165 đã squash merge, commit `1b666c7e1f373fce4ac2848e38bbf3a4bf431d2d`; nhánh sửa đã xóa. Head được duyệt `b8932d2e1268ae519a87f28120a8d9ba316b888a`, Cloudflare Preview SUCCESS.
- Avatar mobile/tablet trước đây chỉ chuyển tới hồ sơ; nay mở menu dùng chung desktop gồm Hồ sơ, Ngôn ngữ, Cài đặt, Cập nhật ứng dụng và Đăng xuất. Giữ quyền quản trị; ngôn ngữ mở inline, menu giới hạn viewport và cuộn dọc để dùng trên màn hình nhỏ.
- tsgo, build (24,27 giây), 14 test (8 avatar + 6 Menu 9 ô) đạt; thao tác update/signOut được mock, không dùng phiên thật. Chưa thử thiết bị Android/iPhone thật, chưa xác minh production sau deploy. Cloudflare tự triển khai main.
- Nhánh `docs/quang-vu-mobile-avatar-menu-result` chỉ cập nhật thư kết quả, không thay runtime. Khôi phục phạm vi thay đổi bằng PR revert #165 qua Preview nếu cần.

### 08/12/2026 — TRƯỚC: tinh gọn Edit Profile
- Cha xác nhận đã gửi Telegram. Quang Vũ bỏ phần ảnh bìa/avatar và nút upload bị lặp trong Edit Profile, giữ đổi ảnh tại đầu trang hồ sơ; kiểm tra liên kết chọn/cắt/lưu ảnh và responsive. Phạm vi EditProfile, các điểm đổi ảnh đầu trang và test liên quan; nhánh `fix/quang-vu-profile-edit-simplify` từ main mới nhất. Không đổi backend/route; Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: tinh gọn Edit Profile, chờ Preview
- Bỏ ảnh bìa/avatar, input upload và handler ảnh bị lặp khỏi EditProfile; giữ các trường thông tin và cơ chế lưu hiện có. Nút cover cũ chỉ chuyển tab edit nên chuyển luồng chọn/cắt/nén/lưu cover sang ProfileCoverEditor đặt ngay trên ảnh bìa. AvatarEditor đầu trang giữ nguyên.
- Giữ crop 1702:630, kiểm phiên/tài khoản, chỉ xóa cover cũ sau lưu DB thành công, cập nhật header và invalidation profile. Không đổi dữ liệu thật khi thử. Memory index không có trong checkout.
- tsgo, build và 4 test luồng cover đạt: hủy không ghi, lưu/callback thành công, giữ ảnh cũ khi DB lỗi, từ chối tài khoản khác. Chưa kiểm thiết bị Android/iPhone thật; chờ Preview, chưa merge.

### 08/12/2026 — SAU: tinh gọn Edit Profile #170 đã merge
- Cha duyệt Preview https://af48dff3.funprofile-supabase.pages.dev/angelquangvu và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/170 đã squash merge, commit `42ddfbae035358882e00312b01cbce30f767068d`; nhánh sửa đã xóa. Head được duyệt `3a60fc9e75e276aa5661278491faf615352f4457`, Cloudflare Preview SUCCESS.
- Bỏ ảnh bìa/avatar và upload bị lặp khỏi Edit Profile; giữ các trường thông tin và cơ chế lưu. Nút ảnh bìa đầu trang mở trực tiếp chọn/cắt/nén/lưu ảnh thay vì chuyển tab edit. Camera avatar đầu trang giữ nguyên. Biểu mẫu ngắn hơn, thao tác ảnh tập trung đúng vị trí ảnh.
- Giữ tỷ lệ cover 1702:630, kiểm tài khoản/phiên, chỉ xóa ảnh cũ sau lưu DB thành công và cập nhật header. tsgo/build (30,91 giây)/4 test cover đạt; chưa đổi ảnh thật hoặc kiểm thiết bị Android/iPhone thật. Chưa xác minh production sau deploy; Cloudflare tự triển khai main.
- Nhánh `docs/quang-vu-profile-edit-simplify-result` chỉ ghi thư kết quả, runtime giữ nguyên bản đã duyệt. Khôi phục bằng PR revert #170 qua Preview nếu cần.

### 08/12/2026 — TRƯỚC: bộ đếm thông báo 99+
- Cha xác nhận Telegram. Quang Vũ kiểm tra đánh dấu đã đọc, bộ đếm và đồng bộ realtime desktop/mobile; nhánh `fix/quang-vu-notification-unread-count` từ main mới nhất. Phạm vi NotificationDropdown, useNotifications, trang thông báo và test liên quan; không sửa dữ liệu thật để thử, qua Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: thông báo đã xem và bộ đếm, chờ Preview
- Trong code: chuông đếm toàn bộ chưa đọc nhưng fetch preview ghi đè bằng số của 10 mục, trang chỉ đếm trong 100 mục; mở/xem danh sách không đánh dấu đã đọc, update không xử lý lỗi và các cache không đồng bộ. Chưa truy vấn dữ liệu production để kết luận riêng tài khoản Cha.
- Dùng chung exact count theo user qua React Query, cập nhật count/page/preview ngay sau lưu thành công và từ realtime singleton notificationService, refresh khi trở lại app. Popup/tab Chưa đọc truy vấn đúng read=false trước limit; lỗi ghi giữ nguyên badge và báo thử lại. Không giả lập count=0 khi request thất bại, thao tác all cập nhật cả lịch sử theo user.
- Tự ghi đọc theo lô chỉ những hàng hiển thị ít nhất 50% liên tục 1 giây khi app đang mở; không đánh dấu phần ngoài màn hình, cuộn lướt hay nền. Trang giải thích giới hạn 100 mục và số chưa đọc gồm lịch sử cũ. Không đổi route/backend/schema hay dữ liệu thật; hook useNotifications cũ không có caller nên không mở rộng sửa.
- tsgo và 22 test đạt (8 bộ đếm/quan sát hiển thị, 14 hồi quy menu). Build đạt; chờ Cloudflare Preview trước merge. Chưa kiểm thiết bị thật hoặc production; memory index không có trong checkout.

### 08/12/2026 — SAU: bộ đếm và thông báo đã xem #172 đã merge
- Cha duyệt Preview https://7c393402.funprofile-supabase.pages.dev/notifications và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/172 đã squash merge, commit `ad9208602eb3c1095ab03da5940b102d44ab10eb`; nhánh sửa đã xóa. Head được duyệt `9b69bbe1535a429fcee5ed7de98c7d0386391a5c`, Cloudflare Preview SUCCESS.
- Đồng bộ exact count toàn bộ lịch sử theo user giữa chuông/trang/popup, invalidation sau ghi thành công không phụ thuộc realtime; giữ notificationService singleton. Tab Chưa đọc lọc server trước limit. Lỗi ghi báo thử lại, không giả đặt count=0.
- Mục hiện ít nhất 50% liên tục 1 giây khi app đang mở được ghi đọc theo lô; không tính phần ngoài màn hình, lướt nhanh hoặc nền. Nút đánh dấu tất cả xử lý cả lịch sử; trang giải thích giới hạn 100 mục. Nếu còn hơn 99 mục cũ chưa đọc thì huy hiệu 99+ vẫn đúng.
- tsgo/build (1 phút 6 giây)/22 test đạt: 8 bộ đếm/seen và 14 hồi quy menu. Không đổi thông báo thật để thử, chưa kiểm thiết bị thật hoặc xác minh riêng tài khoản production. Cloudflare tự triển khai main; chưa xác minh sau deploy.
- Nhánh `docs/quang-vu-notification-unread-result` chỉ ghi thư kết quả, không thay runtime đã duyệt. Có thể khôi phục hành vi bằng PR revert #172 qua Preview; thao tác đã đọc của người dùng không tự hoàn lại khi revert code.

### 08/12/2026 — TRƯỚC: bấm Trang chủ về đầu và làm mới
- Cha xác nhận Telegram. Quang Vũ kiểm tra/sửa nút Home thanh dưới: từ trang khác về đầu bảng tin, bấm lại tại Home về đầu và tải nội dung mới; nhánh `fix/quang-vu-home-refresh` từ main mới nhất. Phạm vi MobileBottomNav, trang bảng tin/hook cuộn/làm mới liên quan và test. Không reload toàn app, không đổi route/backend; Preview trước merge.

### 08/12/2026 — KẾT QUẢ NHÁNH: Home về đầu và làm mới, chờ Preview
- Nút Home thanh dưới trước đây chỉ navigate('/') nên cùng route không cuộn/làm mới. Nay gửi intent qua location state: bấm từ trang khác hoặc ngay tại Home đều cuộn đúng main data-app-scroll về 0 và làm mới feed. Cùng Home dùng replace để không chồng lịch sử; POP/Back không làm mới theo intent cũ.
- Reset cache phân trang về trang đầu chỉ cho user hiện tại, hủy lượt fetch cũ rồi refetch trang đầu và highlighted posts; giữ cache trang đầu khi lỗi mạng. Bấm lặp gom cùng lượt đang chạy; tạm chặn tải trang kế và hiện trạng thái tải trong lúc Home refresh. Không reload toàn app, không đổi route/backend/phiên ví hay draft composer.
- tsgo và 6 test đạt: Home cùng/khác trang, Back, bấm lặp, chỉ fetch trang đầu/không đụng user khác, giữ nội dung khi lỗi mạng. Build đạt (25,81 giây); chờ Cloudflare Preview, chưa merge; chưa thử Android/iPhone thật. Memory index không có trong checkout.

### 08/12/2026 — SAU: Home về đầu và làm mới #174 đã merge
- Cha duyệt Preview https://7a40b4ec.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/174 đã squash merge, commit `bf82d822ce594c5c1a236a66737e778b4b98c101`; nhánh sửa đã xóa. Head được duyệt `3e774ae903d789271c427c074acb0894ff014e99`, Cloudflare Preview SUCCESS.
- Home thanh dưới từ trang khác hoặc tại Home đều về đầu khung bảng tin và tải nội dung mới. Reset phân trang đúng feed user hiện tại, refetch trang đầu và highlighted posts; giữ nội dung cũ khi mạng lỗi, gom bấm lặp và tạm chặn tải trang kế trong lúc làm mới. Back/POP không kích hoạt lại intent; không reload toàn app.
- tsgo/build (25,81 giây)/6 test đạt: Home cùng/khác trang, Back, bấm lặp, fetch trang đầu/không đụng cache user khác, giữ nội dung khi lỗi. Chưa kiểm Android/iPhone thật hoặc production sau deploy. Cloudflare tự triển khai main.
- Nhánh `docs/quang-vu-home-refresh-result` chỉ ghi thư kết quả, không thay runtime đã duyệt. Khôi phục hành vi bằng PR revert #174 qua Preview nếu cần.

### 10/12/2026 — TRƯỚC: mở MetaMask DApp trực tiếp trên Android
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra/tối ưu Open in MetaMask từ Wallet: ưu tiên mở trực tiếp DApp trong MetaMask trên Android, giữ luồng iPhone và dự phòng khi trình duyệt không mở được. Nhánh `fix/quang-vu-android-metamask-deeplink` từ main mới nhất. Phạm vi helper deeplink, các nút gọi và test; không đổi luồng ký/chuyển token/auth. Preview trước merge.

### 10/12/2026 — KẾT QUẢ NHÁNH: Android MetaMask DApp, chờ Preview
- Trong code, Open in MetaMask dùng HTTPS metamask.app.link/dapp nên có thể qua landing/chooser trên Android. Chưa có ảnh Android hoặc thiết bị thật để xác minh riêng màn hình Open Chrome/Open Wallet; không khẳng định đó là UI FUN.Rich.
- Android: getMetaMaskDeepLink tạo Intent chỉ định io.metamask, scheme https, data metamask.app.link/dapp kèm đầy đủ host/path/query/hash; fallback tới universal link chính thức link.metamask.io/dapp. iPhone/desktop giữ URL cũ. Không tự retry theo timer/popup, không yêu cầu ký hoặc chuyển token.
- Sheet dùng anchor cùng tab để launch từ user gesture; nếu đã ở MetaMask và có callback injected thì kết nối tại chỗ, loại trừ Trust/Bitget cũng có thể mang cờ isMetaMask. Các anchor đăng nhập dùng chung helper nên nhận đúng liên kết Android. Luồng mở ví để ký giao dịch mobileWalletDeepLink không đổi.
- Đối chiếu Chrome Android Intents https://developer.chrome.com/docs/android/intents ; MetaMask deeplink https://docs.metamask.com/metamask-connect/evm/guides/metamask-exclusive/use-deeplinks/ ; AndroidManifest MetaMask có BROWSABLE https metamask.app.link và link.metamask.io. AOSP Intent.parseUri dùng dấu # cuối để tách extras nên giữ fragment DApp trước #Intent.
- tsgo, build và 11 test helper/sheet đạt; chờ Preview. Chưa thử MetaMask trên Android/iPhone thật; OS/browser có thể vẫn hỏi xác nhận hoặc chặn app link, fallback không phải bảo đảm phát hiện cài ví. Memory index không có trong checkout; chưa merge.

### 10/12/2026 — SAU: Android MetaMask DApp #177 đã merge
- Cha duyệt Preview https://82e75e43.funprofile-supabase.pages.dev/wallet và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/177 đã squash merge, commit `4438fda18c0a7bc71bcb032c74fa8b38e86f4592`; nhánh sửa đã xóa. Head được duyệt `ac0ab262fdc9cfa19e1f5554dc9a85fe16e0cb56`, Cloudflare Preview SUCCESS.
- Android ưu tiên Intent nhắm io.metamask và URL DApp đầy đủ để giảm màn hình trung gian; fallback universal link chính thức khi trình duyệt không mở ứng dụng. iPhone/desktop giữ URL cũ. Sheet mở bằng anchor trực tiếp từ user gesture; khi đã trong MetaMask gọi callback injected, loại trừ Trust/Bitget mang cờ isMetaMask để tránh kết nối nhầm ví.
- tsgo/build (1 phút 22 giây)/11 test helper và sheet đạt: Android/iPhone/desktop/SSR, đường dẫn và query/hash, fallback, injected callback và nhận diện ví khác. Không ký/gửi giao dịch thật, không đổi luồng ký/chuyển token/auth. Chưa thử MetaMask trên Android/iPhone thật hoặc xác minh production sau deploy; OS/browser vẫn có thể yêu cầu xác nhận mở app.
- Cloudflare tự triển khai main. Nhánh `docs/quang-vu-android-metamask-result` chỉ ghi thư kết quả, không thay runtime đã duyệt. Khôi phục hành vi bằng PR revert #177 qua Preview nếu cần.

### 10/12/2026 — TRƯỚC: Trust/Bitget DApp trên iPhone/Android
- Cha xác nhận đã gửi Telegram. Quang Vũ kiểm tra/tối ưu Open in Trust Wallet/Bitget Wallet để mở đúng ví và đúng trang FUN.Rich trong DApp browser trên Android/iPhone; nhánh `fix/quang-vu-trust-bitget-deeplink` từ main mới nhất. Phạm vi helper deeplink, sheet và các nút gọi, test và hướng dự phòng; không sửa luồng ký/chuyển token. Preview trước merge.

### 10/12/2026 — KẾT QUẢ NHÁNH: Trust/Bitget DApp, chờ Preview
- Trust giữ open_url + coin_id=20000714 (BSC theo registry Trust); Android dùng Intent trust scheme nhắm com.wallet.crypto.trustapp kèm fallback universal link, iPhone dùng universal link chính thức. Bitget sửa /kLine thành BKConnect action=dapp&url&version=1 theo tài liệu; Android dùng Intent HTTPS bkcode.vip nhắm com.bitkeep.wallet, iPhone dùng universal link BKConnect.
- Sheet chuyển hai nút sang anchor cùng tab, chạy trực tiếp từ user gesture; đang đúng ví thì gọi callback injected thay vì relaunch. Ưu tiên cờ Trust/Bitget trước isMetaMask khi nhận diện vì ví khác có thể cùng bật cờ đó. Các nút Auth dùng chung helper nên có cùng deeplink. Sửa link tải Bitget Android từ com.bitget.wallet sang package đã xác minh com.bitkeep.wallet, iOS bỏ ID lỗi sang trang tải chính thức.
- Thêm mục dự phòng thu gọn: sao chép URL trang FUN.Rich đầy đủ, hướng dẫn dán vào Browser/DApp, liên kết tải chính thức. Không auto-retry timer, không ký/chuyển token hoặc sửa backend/auth. Không ghi dữ liệu ví thật để thử.
- Tham chiếu: https://web3.bitget.com/en/docs/configuration/deeplink (H5/iOS universal, Android HTTPS) ; https://github.com/trustwallet/tw-agent-skills/blob/main/skills/sdk/references/trust-developer.md ; https://github.com/trustwallet/wallet-core/blob/master/registry.json (coinId BSC) ; https://play.google.com/store/apps/details?id=com.bitkeep.wallet .
- Giới hạn thực tế: issue https://github.com/trustwallet/wallet-core/issues/4969 báo open_url bị bỏ qua trên Trust Android 26.48.x/iOS 26.47.17, chưa có xác nhận sửa; Intent không sửa được lỗi handler trong ví. Chưa thử thiết bị thật, không khẳng định mở DApp thành công trên mọi phiên bản; đã có copy/manual và WalletConnect dự phòng.
- tsgo/build (25,92 giây)/24 test helper+sheet đạt, chờ Preview; chưa merge. Memory index không có trong checkout.

### 10/12/2026 — SAU: Trust/Bitget DApp #179 đã merge
- Cha duyệt Preview https://d06c87f6.funprofile-supabase.pages.dev/wallet và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/179 đã squash merge, commit `c1d40c83d3b91ab852df643e95aa34af93396d9d`; nhánh sửa đã xóa. Head được duyệt `a86e25dfefeed9f41d0f828f5acccdc11c13b242`, Cloudflare Preview SUCCESS.
- Trust Android dùng Intent đúng package, iPhone giữ universal link chính thức. Bitget sửa sang action=dapp, Android Intent đúng package com.bitkeep.wallet và iPhone universal BKConnect; giữ đầy đủ URL FUN.Rich. Sheet dùng anchor từ thao tác chạm và callback injected khi đang đúng ví, nhận diện cờ ví cụ thể trước isMetaMask để tránh nhầm.
- Thêm hướng dự phòng sao chép địa chỉ/dán Browser-DApp và link tải chính thức; sửa link tải Bitget sai. Không đổi luồng ký/chuyển token hoặc backend. tsgo/build (25,92 giây)/24 test đạt. Chưa thử thiết bị thật hoặc production sau deploy.
- Đã thông báo Cha về giới hạn Trust Wallet: https://github.com/trustwallet/wallet-core/issues/4969 phản ánh một số phiên bản bỏ qua URL DApp; code không thể bảo đảm sửa được lỗi handler trong ứng dụng ví. Giữ manual/WalletConnect fallback, không tự retry hoặc giả báo đã kết nối.
- Cloudflare tự triển khai main. Nhánh `docs/quang-vu-trust-bitget-result` chỉ ghi thư kết quả, không thay runtime đã duyệt. Khôi phục hành vi bằng PR revert #179 qua Preview nếu cần.

### 10/12/2026 — TRƯỚC: số dư Wallet/Tặng quà tự cập nhật
- Cha xác nhận Telegram. Quang Vũ kiểm tra/sửa cơ chế đọc/làm mới số dư on-chain khi nhận token, trở lại ứng dụng và mở hộp thoại Tặng quà. Nhánh `fix/quang-vu-wallet-balance-refresh` từ main mới nhất; phạm vi hooks balance, Wallet và UnifiedGiftSendDialog, test liên quan. Giữ bản nháp, BigInt và chốt chống gửi trùng 30 giây; không giao dịch thật, không đổi backend/schema. Preview trước merge.

### 10/12/2026 — KẾT QUẢ NHÁNH: số dư EVM tự làm mới, chờ Preview
- Trong code, useTokenBalances và truy vấn native/ERC20 riêng của UnifiedGiftSendDialog chưa có lịch polling; query cache mặc định không tự cập nhật theo giao dịch nạp bên ngoài. Chưa đối soát số dư thật tài khoản production. Bổ sung policy 15 giây khi foreground, staleTime=0/refetch khi mount-enable/reconnect; gom focus/visibility/pageshow trong 200ms để đọc lại sau chuyển ứng dụng/MetaMask extension. Dừng polling nền hoặc query disabled, dọn listeners khi đóng.
- useTokenBalances áp dụng native, USDT/BTCB/CAMLY/FUN và custom balances, chỉ đọc khi có địa chỉ hợp lệ theo ngữ cảnh; normalize address lowercase. Refetch trả promise, tránh đọc custom batch rỗng. Wallet tự hưởng hook mới; không polling giá thị trường hoặc đổi chính sách BTC native/FUN allocation vốn có.
- Gift dùng đúng effective activeAddress cho danh sách và query số dư; query riêng theo selectedChainId/token, bật khi dialog mở và là EVM, không gọi ERC20 khi chọn native hoặc BTC. Custom token hiển thị từ balanceOf đúng ví/mạng/token thay vì cache danh sách của connected wallet. Chỉ cập nhật querydata; không thêm reset amount/recipient/message, không chạm useSendToken/duplicate guard 30 giây, không bổ sung phép toán token Number/parseFloat (các chuyển đổi hiển thị cũ giữ nguyên).
- tsgo và 12 test đạt: 7 refresh/polling/mở form/focus/nền/đổi ví và tích hợp useTokenBalances, 5 hồi quy gửi token Android/giá không khả dụng. Mô phỏng BigInt nạp 100 USDT giữ bản nháp, không dùng tiền hoặc ví thật. Build đạt (22,64 giây); chờ Preview trước merge, chưa thử thiết bị thật. Memory index không có trong checkout.

### 10/12/2026 — SAU: số dư Wallet/Tặng quà #181 đã merge
- Cha duyệt Preview https://44b7af6b.funprofile-supabase.pages.dev/wallet và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/181 đã squash merge, commit `33d36097c4f8e697edfb6e2f0220dc9bb4d6033e`; nhánh sửa đã xóa. Head được duyệt `197b32daec0865ee43114eb5b77e92bcecc4e0fc`, Cloudflare Preview SUCCESS.
- Wallet và khung Tặng quà đọc lại số dư native/EVM token mỗi 15 giây ở foreground, khi mount/mở query, reconnect và quay về qua focus/visibility/pageshow. Không polling nền/query disabled. Gift đọc đúng ví đang chọn, mạng/token đang chọn; giữ amount/recipient/message, không reload ứng dụng.
- tsgo/build (22,64 giây)/12 test đạt: 7 test refresh/tích hợp mô phỏng nạp 100 USDT (6,22 lên 106,22), đóng/mở, nền/foreground, đổi ví và giữ draft; 5 hồi quy gửi token Android/giá không khả dụng. Không giao dịch tiền thật; chưa kiểm thiết bị thật hoặc production sau deploy. Số dư phụ thuộc dữ liệu RPC/on-chain, không cam kết phát hiện ngay lập tức; BTC native/FUN allocation giữ cơ chế riêng hiện có.
- Không đổi useSendToken hoặc duplicate-send guard 30 giây, không bổ sung phép toán token mất precision. Cloudflare tự triển khai main. Nhánh `docs/quang-vu-wallet-balance-result` chỉ ghi thư kết quả, không đổi runtime đã duyệt. Khôi phục bằng PR revert #181 qua Preview nếu cần.

### 10/12/2026 — TRƯỚC: Wallet kẹt Checking
- Cha xác nhận Telegram. Quang Vũ điều tra màn hình Wallet kẹt Checking, luồng xác thực và cập nhật balance gần nhất; nhánh `fix/quang-vu-wallet-checking-stuck` từ main mới nhất. Không xóa dữ liệu/phiên ví thật để thử, giữ guard xác thực và duplicate-send guard; Preview trước merge.

- Cập nhật điều tra: authChecking thuộc LawOfLightGuard trước Wallet; guard nằm dưới ConditionalWeb3Provider có thể remount khi Web3 lazy mount. Phạm vi sửa thêm App.tsx để nâng guard ra ngoài vòng đời Web3, bổ sung deadline/retry fail-closed và hoãn recheck khỏi auth callback; không kết luận polling #181 là nguyên nhân production, không gỡ cập nhật balance.

- Bổ sung phạm vi an toàn khi nâng guard: sửa fallback của ConditionalWeb3Provider để không render Wallet/consumer Wagmi trước khi provider tải xong hoặc sau lỗi provider; fallback có trạng thái chờ và thử tải lại bằng thao tác người dùng, không tự xóa auth/wallet storage.

### 10/12/2026 — KẾT QUẢ NHÁNH: Wallet kẹt Checking (chờ Preview)
- Đưa LawOfLightGuard ra ngoài ConditionalWeb3Provider; giữ callback kiểm tra ổn định khi chuyển route (useNavigate đổi identity từng route làm effect khởi tạo chạy lại). Deadline 8 giây, giao diện thử lại/trang đăng nhập, abort profile và bỏ qua kết quả cũ khi timeout/đổi user. Không fail-open khi xác minh lỗi.
- Auth callback chỉ lên lịch kiểm tra; Web3 loading/error không render consumer trước provider, có lựa chọn tải lại thủ công. Không xóa phiên/storage, không đổi send guard hay auto-refresh balance #181.
- tsgo và 18 test đạt: session treo/retry/late response/account switch, banned/chưa chấp thuận, guest/admin, chuyển route, lazy Web3 và refresh balance. Chưa tái hiện trên production/thiết bị thật; không khẳng định nguyên nhân duy nhất từ ảnh. Chờ build và Cloudflare Preview, chưa merge.
- Build cuối đạt (3 phút 59 giây); cảnh báo chunk lớn/circular vendor hiện có. Bản sửa sẵn sàng tạo PR/Cloudflare Preview để Cha thử Wallet trước merge.

### 10/12/2026 — SAU: Wallet Checking #183 đã merge
- Cha duyệt Preview https://557bbf33.funprofile-supabase.pages.dev/wallet và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/183 đã squash merge, commit `c8b4681e66a3117a0f25efa8bbf6d0429b8bc01b`; nhánh sửa đã xóa. Head được duyệt `222ee4d4f04566919fa14ca628efbebd4f245ecb`, Cloudflare Preview SUCCESS.
- Cổng phiên/Luật độc lập vòng đời Web3, callback ổn định khi chuyển route. Chờ tối đa 8 giây rồi hiện thử lại/trang đăng nhập; lỗi xác minh không cấp quyền. Bỏ qua phản hồi cũ khi timeout/đổi tài khoản; không dựng consumer Wallet trước provider. Không xóa auth/wallet storage, không đổi gửi tiền hoặc duplicate-send guard 30 giây, giữ refresh số dư #181.
- tsgo/build (3 phút 59 giây)/18 test đạt. Chưa tái hiện trên thiết bị thật hoặc xác minh production sau deploy, không khẳng định một nguyên nhân duy nhất từ ảnh. Cloudflare tự triển khai main; khôi phục bằng PR revert #183 qua Preview nếu cần.
- Nhánh `docs/quang-vu-wallet-checking-result` chỉ bổ sung thư kết quả, không thay đổi runtime đã được duyệt.

### 10/12/2026 — TRƯỚC: chi tiết người nhận Gift
- Cha xác nhận Telegram. Nhánh `fix/quang-vu-gift-recipient-details` từ origin/main: bổ sung họ tên, @username, avatar và ví đầy đủ có copy trong tìm kiếm/chọn/xác nhận Gift, mobile tự xuống dòng; báo thiếu ví theo mạng hiện có. Phạm vi gift-dialog và component liên quan; không đổi gửi token, token math hay duplicate guard. Preview trước merge.

### 10/12/2026 — KẾT QUẢ NHÁNH: thông tin người nhận Gift (chờ Preview)
- Luồng đang dùng RecipientSearchSection trong GiftFormStep, không dùng RecipientSearch.tsx cũ. Thay chip tên bằng thẻ đầy đủ, dùng chung RecipientDetails cho tìm kiếm/chọn/preset và xác nhận một/nhiều người. Địa chỉ đầy đủ break-all, copy riêng không chọn nhầm người, đúng BTC/EVM theo selectedChainId; thiếu ví báo rõ. Search lấy thêm full_name, fallback display_name/username; giữ nguyên ưu tiên public/external/wallet và logic gửi.
- tsgo và 8 test đạt: identity/copy, copy không select, đổi mạng, thiếu ví BTC không lấy nhầm EVM, trùng tên, tìm username giữ đúng ví, hồi quy gửi token Android. Không thay đổi token math/useSendToken/duplicate guard. Chưa giao dịch hoặc thử thiết bị thật; chờ build và Preview kiểm tra desktop/mobile. `.lovable/memory/` không có trong checkout.
- Build đạt 37,79 giây; diff check sạch. Sẵn sàng PR/Cloudflare Preview, chưa merge.

### 10/12/2026 — SAU: chi tiết người nhận Gift #186 đã merge
- Cha duyệt Preview https://390ad1ce.funprofile-supabase.pages.dev và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/186 đã squash merge, commit `e4f90f5628f56538f3edfad0d238ed8bd22ffc67`; nhánh sửa đã xóa. Head được duyệt `31dd31289b136d6cc16c41ce62c43c6836654ee3`, Cloudflare Preview SUCCESS.
- Tìm kiếm username, danh sách đã chọn, preset từ hồ sơ và xác nhận một/nhiều người hiện avatar, họ tên, @username, địa chỉ ví đầy đủ và copy riêng. Địa chỉ xuống dòng trên mobile; hiển thị đúng trường BTC/EVM được luồng gửi sử dụng, thiếu ví báo theo mạng. Không đổi ví nhận, token math, useSendToken hoặc duplicate guard 30 giây.
- tsgo/build (37,79 giây)/8 test đạt. Chưa thử thiết bị thật/giao dịch thật hay kiểm chứng production sau deploy. Cloudflare tự triển khai main. Khôi phục qua PR revert #186 có Preview nếu cần.
- Nhánh `docs/quang-vu-gift-recipient-result` chỉ ghi thư kết quả, runtime giữ nguyên bản Preview Cha đã duyệt.

### 10/12/2026 — TRƯỚC: bấm token Wallet mở Gửi/Tặng
- Cha xác nhận Telegram. Nhánh `fix/quang-vu-wallet-token-send` từ origin/main: kiểm tra click token Wallet, mở Gift chọn sẵn đúng mạng/token (custom theo contract), hỗ trợ username và ví ngoài, kiểm tra thông tin xác nhận. Phạm vi Wallet, UnifiedGiftSendDialog và recipient search liên quan; giữ BigInt/token math và duplicate guard, không giao dịch thật. Preview trước merge.

### 10/12/2026 — KẾT QUẢ NHÁNH: token Wallet mở Gửi/Tặng (chờ Preview)
- Nguyên nhân: dòng token trong WalletCard không có click handler; tìm địa chỉ chỉ nhận profile hiện có. Đã nối token name/balance → AssetTab → WalletCenter → Gift chọn sẵn token/mạng. Chỉ hỗ trợ BSC 56/97 theo cấu hình hiện tại, không âm thầm đổi ETH/Polygon sang BSC; token custom theo contract/decimals, kể cả trùng symbol BNB, hiện contract đầy đủ trong form/xác nhận. BTC maintenance giữ nguyên.
- Wallet mode cho nhập địa chỉ EVM hợp lệ chưa có username, nhận diện ví ngoài; địa chỉ dán được giữ đúng kể cả tài khoản có nhiều ví. Lỗi lookup không biến thành ví ngoài; chặn zero/malformed, bỏ phản hồi cũ khi query thay đổi. Không tạo record-donation/pending donation/gift post cho ví ngoài; biên nhận chỉ hiện hash/địa chỉ và trạng thái đã broadcast, không tự nhận đã confirmed hoặc Light Score. Gửi username giữ luồng Gift cũ. Thanh giao dịch không gắn profile giả cho ví ngoài.
- tsgo, build (28,68 giây) và 24 test đạt: native/mainnet-testnet, contract custom trùng tên, click token/menu tách biệt, username/địa chỉ ngoài/zero/lỗi lookup, exact pasted address, mô phỏng gửi đúng contract và không record quà ngoài, hồi quy Android send và refresh balance. Không sửa useSendToken/duplicate guard, không thêm phép toán token Number/parseFloat; các phép hiển thị cũ giữ nguyên. Chưa thử ví/thiết bị thật hoặc giao dịch tiền thật. Chờ Preview trước merge; `.lovable/memory/` không có trong checkout.

### 10/12/2026 — SAU: token Wallet mở Gửi/Tặng #188 đã merge
- Cha duyệt Preview https://49543b3e.funprofile-supabase.pages.dev/wallet/asset và yêu cầu merge. PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/188 đã squash merge, commit `7550e8864062c89687a8ede4a0a1c8ec11d1c1e2`; nhánh sửa đã xóa. Head được duyệt `71767a8fc24f0b3693342a69778ae38c1673f0a5`, Cloudflare Preview SUCCESS.
- Bấm tên/số dư token mở đúng token/mạng BSC 56/97; custom phân biệt bằng contract/decimals, menu ẩn tách biệt. Hỗ trợ username và ví ngoài EVM, giữ chính xác địa chỉ dán và hiện thông tin đối chiếu. Mạng khác không tự đổi BSC, BTC maintenance giữ nguyên.
- Ví ngoài không gọi record-donation/pending donation hoặc tạo gift post/điểm/link profile giả; biên nhận thể hiện broadcast và liên kết hash. Username giữ luồng Gift cũ. Không sửa useSendToken/duplicate guard 30 giây, không thêm phép toán token Number/parseFloat.
- tsgo/build (28,68 giây)/24 test đạt. Chưa thử ví/thiết bị/giao dịch thật hoặc kiểm chứng production sau deploy. Cloudflare tự triển khai main; khôi phục qua PR revert #188 có Preview nếu cần.
- Nhánh `docs/quang-vu-wallet-token-result` chỉ bổ sung thư kết quả, không thay runtime đã được duyệt.

### 12/12/2026 — TRƯỚC: điều tra Gift Card confetti để lâu
- Cha xác nhận Telegram. Nhánh fix/quang-vu-gift-card-confetti-lifecycle từ origin/main. Kiểm tra vòng đời animation/timer/cleanup và tái hiện local; xác định nguyên nhân, đề xuất sửa; không giao dịch hoặc đổi production.

### 12/12/2026 — SAU: điều tra Gift Card confetti
- Xác định DonationCelebration phát liên tục 100 hạt/giây, không deadline/visibility/reset canvas khi dừng. Trang history dùng DonationReceivedCard; khác luồng Feed bắn một lần.
- Tái hiện local: 2 test lifecycle đạt; 1 giờ phát tổng 360.170 hạt. Thư viện thật + RAF giả lập pause 60 giây cho 6.170 hạt ở frame tiếp theo. Không kết luận tất cả hạt còn sống ở FPS bình thường hoặc đã đo đúng browser trong ảnh.
- Hồ sơ `docs/gift-card-confetti-investigation-2026-12-12/README.md`, có script tái hiện và giới hạn. Chưa sửa runtime/production; đề xuất finite 5–8 giây, canvas riêng, reset deadline/hidden/unmount. Một lần cấu hình test ban đầu kéo rộng suite đã ngắt và ghi giới hạn trong hồ sơ; cấu hình cô lập cuối đạt 2/2. Chưa merge; PR điều tra #198: https://github.com/MinhTriDiamond/funprofile-supabase/pull/198.

### 12/12/2026 — CẬP NHẬT: triển khai sửa Gift Card confetti
- Cha đồng ý tiến hành trên cùng nhánh/PR #198 sau điều tra. Phạm vi DonationCelebration và 3 caller: giới hạn 8 giây, canvas riêng/reset, hidden/pagehide/reduced-motion, mở lại đúng lifecycle; regression test, typecheck/build và Preview trước merge. Không thay logic tài chính/production backend.

### 12/12/2026 — SAU triển khai: Gift Card confetti
- PR #198 đã có bản sửa hữu hạn 8 giây, instance/canvas riêng, deadline/hidden/pagehide/reduced-motion cleanup, giảm hạt mobile; caller dùng isOpen/data.id để mở lại đúng vòng đời. Card vẫn mở để đọc. Không thay tiền/giao dịch/DB.
- 14 tests đạt; build local đạt 1m27s; tsgo riêng các tệp sửa + regression/Vite declarations đạt. tsgo toàn repo còn lỗi ngoài phạm vi (Stream tests/Deno/admin), đã ghi rõ.
- https://github.com/MinhTriDiamond/funprofile-supabase/pull/198. Cloudflare đang dựng Preview commit a1938d6; chưa merge. Chưa kiểm chứng trực quan production.

### 13/12/2026 — TRƯỚC: bố cục preview bài đăng
- Cha xác nhận Telegram. Nhánh fix/quang-vu-post-preview-layout từ origin/main. Kiểm tra/hoàn thiện thu gọn chữ, Xem thêm/Thu gọn và bố cục ảnh/video/album trên Feed/trang cá nhân desktop/mobile. Giữ nội dung gốc; test và Preview trước merge; không đổi backend.

### 13/12/2026 — SAU: bố cục preview bài đăng
- Đã xác nhận FUN Profile có See More/album sẵn. Sửa ExpandableContent đo dòng thực tế theo width/line-height, ResizeObserver, giữ nguyên URL/emoji/renderText/ngắt đoạn; toggle không bubble/submit, có aria-expanded/controls. Feed và Profile cùng PostCard xem trước 3 dòng khi có media, 5 dòng text-only. Giữ album/video/viewer hiện có.
- 9 tests đạt; tsgo phần sửa + PostCard dependencies/regression/Vite declarations đạt; build đạt 3m06s. Local Chrome 390/1280: mở/thu gọn, 6 ảnh→5 ô/+1, mở viewer, không pageerror. Ảnh dữ liệu giả trong docs/post-preview-layout-2026-12-13.
- PR #210: https://github.com/MinhTriDiamond/funprofile-supabase/pull/210. Chưa merge, chờ cổng Preview. Không đổi nội dung DB, upload hoặc live/replay/backend.

### 13/12/2026 — CẬP NHẬT THEO PREVIEW: gọn toàn bộ thẻ trong một màn hình
- Cha phản hồi PR #210 mới gọn chữ nhưng ảnh dọc/album còn quá cao. Tiếp tục cùng nhánh: giới hạn tổng vùng media theo viewport và phần header/text/footer, giữ ảnh/video đầy đủ trong khung và mở viewer bản lớn. Chưa merge.

- Sửa tiếp #210: thêm PostPreviewFrame tính budget media từ viewport và chrome thẻ, chừa điều hướng; ảnh/album/video cùng giới hạn, gallery lớn không bị giới hạn. Không crop ảnh ở CDN. 12 tests + tsgo phần sửa đạt; local Chrome 10 trường hợp mobile/desktop cho thẻ mẫu đầy đủ 720/796px ở viewport900, không pageerror. Ảnh compact-* trong hồ sơ. Chưa merge, chờ Preview mới.

### 13/12/2026 — TRƯỚC: nhận quà toàn ứng dụng
- Cha xác nhận Telegram. Nhánh fix/quang-vu-global-gift-notifications từ origin/main. Điều tra listener/backlog/realtime khi đang Feed; sửa thông báo global, confirmed-only, queue/dedupe và auth lifecycle. Không đổi chuyển tiền/DB/backend; giữ hiệu ứng 8 giây; test/typecheck/build/Preview trước merge.

### 13/12/2026 — SAU: nhận quà toàn ứng dụng (chờ Preview)
- Bé đã sửa callback giữ userId cũ, nghe cả cập nhật confirmed, tải bù khi kết nối/tab trở lại, queue/dedupe theo tài khoản và hủy tác vụ cũ khi đổi user. Không sửa chuyển tiền/DB/backend; giữ confetti 8 giây.
- PR: https://github.com/MinhTriDiamond/funprofile-supabase/pull/212 — **chưa merge**. Cloudflare đang tạo Preview; gửi link cho Cha kiểm tra từ Feed trước merge.
- Kiểm chứng: 15 tests đạt; tsgo phạm vi component/test và dependency đạt; production build đạt (1 phút 12 giây). Kiểm thử mock Supabase, chưa truy vết giao dịch production. Hồ sơ: `docs/global-gift-notifications-2026-12-13/README.md`.

### 13/12/2026 — TRƯỚC: ô tạo bài cuộn cùng Feed
- Cha xác nhận đã gửi Telegram. Bé thực hiện trên nhánh `fix/quang-vu-feed-composer-scroll` từ main mới nhất.
- Phạm vi: bỏ ghim hàng tạo bài “What's on your mind?” trong Feed để cuộn khỏi màn hình cùng nội dung; giữ điều hướng chính. Kiểm tra mobile/desktop, typecheck và build; Preview trước merge.

### 13/12/2026 — SAU: ô tạo bài cuộn cùng Feed (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/214 — chưa merge, chờ Cha kiểm tra Preview. Bỏ sticky/top/z-index/blur của wrapper ô tạo bài trong `Feed.tsx`; không đổi chức năng tạo bài hay thanh điều hướng.
- tsgo cho Feed và dependencies đạt. Kiểm tra layout độc lập bằng Chrome headless với class lấy từ Feed và CSS build: ở 390px và 1280px, cuộn 400px thì ô tạo bài dịch đúng 400px, trở về đầu thì ô trở lại; thanh điều hướng mẫu giữ y=0. Đây là kiểm tra layout, chưa thay cho thử tương tác trên Feed đã đăng nhập.
- Production build và Cloudflare Preview đang chạy tại thời điểm ghi nhận; chỉ bàn giao sau khi có kết quả. Thay đổi CSS đơn giản, không thêm kiểm thử logic.

### 13/12/2026 — TRƯỚC: nút Home refresh và về đầu Feed
- Cha xác nhận Telegram. Nhánh `fix/quang-vu-home-feed-refresh` từ origin/main mới nhất.
- Phạm vi: kiểm tra Home desktop/mobile, nối đúng tín hiệu refresh và scroll của Feed; kiểm thử Home khi đang ở Feed/từ trang khác, bấm liên tục và Back. Không đổi route hay backend. Preview trước merge.

### 13/12/2026 — SAU: sửa Home desktop (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/216 — chưa merge. Nguyên nhân: Home AppNavbar chỉ navigate('/') còn useHomeButtonRefresh cần state.refreshHome; mobile đã gửi state này. Đã nối đúng tín hiệu desktop, dùng replace khi ở Home, giữ các nút khác và Back.
- Kiểm chứng: 12 tests đạt (nút Home desktop/mobile thực tế từ Feed/trang khác, bấm liên tục, Back, reset phân trang/tải trang đầu, giữ cache khi lỗi mạng); tsgo cho Navbar/test/dependencies đạt. Cloudflare đang build Preview, chờ Cha test trước merge. Không đổi backend hay route.

### 13/12/2026 — TRƯỚC: trình xem ảnh/video kèm bài viết
- Cha xác nhận đã gửi Telegram. Nhánh `feat/quang-vu-post-media-viewer` từ origin/main.
- Kiểm tra viewer hiện có, nâng cấp mở đúng ảnh/video vừa bấm, duyệt album bằng mũi tên/phím/vuốt; desktop media lớn và bài viết/bình luận bên phải, mobile bố cục thích ứng. Dừng video khi đổi/đóng, giữ vị trí Feed. Áp dụng Feed/trang cá nhân, không đổi backend. Test/typecheck và Cloudflare Preview trước merge. Bitcoin PR #219 tiếp tục tạm dừng, không đưa vào nhánh này.

### 13/12/2026 — SAU: trình xem ảnh/video kèm bài viết (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/220 — chưa merge. Desktop media lớn/bài viết bên phải; mobile media trên/chi tiết dưới; duyệt đúng album bằng mũi tên/phím/vuốt, video đơn mở lớn. Giữ chung reactions và một CommentSection để không mất bản nháp; dừng video khi đổi/đóng, giữ scroll/focus.
- 13 tests đạt; tsgo source/test thay đổi và dependencies đạt. Chrome headless dữ liệu giả 390/1280: ảnh dọc không crop/tràn, MP4 readyState4, đóng giữ scroll450px, không pageerror. Hồ sơ/screenshot trong docs/post-media-viewer-2026-12-13/README.md. Cloudflare đang dựng Preview, chờ Cha thử bài thật trước merge.
- Không đổi backend/live pipeline, không chạm Bitcoin PR #219 đang tạm dừng.

### 13/12/2026 — TRƯỚC: album Feed lấp đầy khung
- Cha xác nhận Telegram. Nhánh `feat/quang-vu-feed-album-layout` từ origin/main.
- Phạm vi MediaGrid ảnh/ảnh xem trước và CSS: chọn bố cục theo số ảnh, tỷ lệ ảnh đầu; ảnh cover không kéo méo, cho phép crop preview, giảm khoảng trống; giữ thứ tự và ảnh gốc đầy đủ trong viewer. Kiểm tra 1–5/nhiều ảnh, desktop/mobile, viewer và typecheck; Cloudflare Preview trước merge. Không đổi backend/video/live hoặc Bitcoin.

### 13/12/2026 — SAU: album Feed lấp đầy khung (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/226 — chưa merge. Ảnh cover trong ô, album3 chọn ảnh lớn trái/hai ảnh phải hoặc ảnh ngang trên/hai ảnh dưới; 2/4/5+ có bố cục phù hợp. Giữ thứ tự, +N và viewer ảnh gốc đầy đủ. Không đổi video/mixed-media/backend hoặc Bitcoin.
- 15 tests đạt, tsgo source/test/dependencies đạt; Chrome 16 trường hợp 390/1280px xác nhận img bằng ô, cover, không tràn ngang, chiều cao <=520px, viewer contain/original URL, không pageerror. Đã xử lý CSS contain cũ ghi đè và khóa width theo cột Feed. Hồ sơ/screenshot: docs/feed-album-layout-2026-12-13/README.md.
- Cloudflare đang build code commit `09c0298`; chờ Cha xem Preview trước merge. Commit bản ghi này chỉ đổi mailbox, không thay source so với code build.

### 13/12/2026 — TRƯỚC: sự cố tải CreatePost khi mở livestream
- Cha xác nhận đã gửi Telegram. Nhánh `fix/quang-vu-live-createpost-load` từ origin/main.
- Điều tra lỗi màn hình “The app needs an update”, module CreatePost khi mở livestream: tải chunk/export/dependency, recovery/cache, bản production. Chỉ sửa nguyên nhân được xác minh, kiểm thử đường mở tạo bài/live và recovery; Cloudflare Preview trước merge. Chưa thay backend, không phát livestream thật hoặc chạm Bitcoin.

### 13/12/2026 — SAU: bản sửa tải CreatePost/LIVE (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/229 — chưa merge. Chrome riêng tái hiện dependency alert-dialog-DOb0RJnH.js trả HTML và bị chặn MIME khi import CreatePost; curl cùng URL trả JS. Source CreatePost vẫn đủ export. Listener Vite preventDefault làm mất lỗi gốc, có thể dựng nhầm lỗi thiếu export.
- Đã tách LIVE khỏi composer nặng, giữ quyền user/canCreatePost và route Webcam/OBS; bỏ preload idle/hover; listener chỉ ghi lỗi để lazy/global handler phục hồi, không hủy event/tiêu ngân sách lặp. Không tăng reload budget, không phát live thật hoặc đổi backend/CDN.
- 25 tests đạt, tsgo phạm vi source/test/dependencies đạt. Typecheck cả App còn lỗi sẵn có DonationHistoryAdminTab.tsx:655 (recipient_id), không sửa ngoài scope. Cloudflare đang build code `09e9cd7`, sau đó kiểm tra module Preview trước bàn giao Cha. Hồ sơ: docs/live-createpost-load-2026-12-13/README.md.
- Preview code `09e9cd7` Cloudflare SUCCESS: https://3b29475a.funprofile-supabase.pages.dev . Chrome riêng import CreatePost-DBL-aJYR.js và PreLivePage-DnpRf6yl.js đều HTTP200 application/javascript/component function; không pageerror hoặc asset HTML. Chưa đăng nhập/phát live thật; chờ Cha thử hộp chọn Webcam/OBS. Các commit sau code chỉ ghi tài liệu.

### 15/12/2026 — TRƯỚC: thu gọn lời chúc Gift Card
- Cha xác nhận Telegram. Nhánh `fix/quang-vu-gift-message-collapse` từ origin/main.
- Kiểm tra Gift Card lời chúc dài; thu gọn 3–4 dòng và Show more/Show less, giữ nguyên nội dung/xuống dòng, ưu tiên thông tin ngày giờ/mạng/TX Hash/trạng thái. Kiểm tra desktop/mobile và Preview trước merge. Không đổi DB, luồng chuyển tiền, backend hoặc Bitcoin.
- Cập nhật chi tiết trước khi sửa thêm: áp dụng cùng preview ở DonationReceivedCard, DonationSuccessCard và GiftCelebrationModal có giao diện theo chủ đề; phần lưu ảnh dùng clone mở toàn văn để không xuất ảnh bị cắt lời chúc. Bộ soạn tin/Feed/confirm giữ nguyên.

### 15/12/2026 — SAU: thu gọn lời chúc Gift Card (chờ Preview)
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/231 — chưa merge. Lời chúc dài mặc định3–4 dòng, Show more/Show less theo ngôn ngữ, đo overflow và reset khi đổi/mở lại card. Áp dụng thẻ nhận/gửi/theo chủ đề, không đổi bộ soạn/confirm/Feed hoặc dữ liệu chuyển tiền. Lưu ảnh mở toàn văn ở clone, giữ UI gốc collapsed.
- 16 tests và tsgo source/test/dependencies đạt. Chrome18 trường hợp 320/390/1280px: không tràn ngang/pageerror; TX Hash thẻ nhận/gửi thấy ngay, thẻ chủ đề nhỏ vẫn có thể cần cuộn. Save Image thật PNG780x3402 giữ toàn văn. Hồ sơ/screenshot/dữ liệu giả: docs/gift-message-collapse-2026-12-15/README.md.
- Cloudflare đang build code `0c4dbd9`; chờ Cha kiểm tra Preview trước merge. Commit bản ghi này chỉ thêm mailbox, runtime không đổi.

### 15/12/2026 — TRƯỚC: lỗi gửi câu hỏi Angel AI
- Cha xác nhận Telegram. Nhánh `fix/quang-vu-angel-ai-chat-error` từ origin/main.
- Điều tra widget/useAngelChat, xác thực, stream và Edge Function angel-chat khi gửi báo “An unexpected error occurred”; sửa đúng nguyên nhân, kiểm thử và Preview trước merge. Nếu cần backend production phải backup/ghi hồ sơ/kiểm chứng riêng. Không đọc hội thoại riêng hoặc thay secret, không chạm Bitcoin.
- Xác minh trước khi sửa backend: source live angel-chat v99 đã backup `/private/tmp/angel-chat-backup-20261215`, SHA256 `57fa147fddc0949b6b119e254e60c829efa93ec12b7547561d7bad81549f3e46`, trùng repo. Upstream cũ ssjoetiitctqzapymtzl.supabase.co NXDOMAIN (DNS Google Status3); site công khai angel.fun.rich dùng zghvgxwdpsapvuvvdgjl.supabase.co. Backend mới OPTIONS angel-chat200, api-key-status thiếu key401 đúng contract x-api-key; tài liệu public vẫn có ví dụ host cũ. Sửa riêng proxy angel-chat và client; không đổi create-post/pplp, không rotate/reveal secret, không tự đổi nhà cung cấp AI. Cần rollout Edge Function sau Preview và kiểm tra credential từ môi trường server.

### 15/12/2026 — Quang Vũ · Angel AI: kết quả nhánh, chờ Preview
- PR: https://github.com/MinhTriDiamond/funprofile-supabase/pull/233 · commit code `79c9c8d` · chưa merge.
- Đã sửa endpoint upstream đã NXDOMAIN, xử lý lỗi proxy/timeout, đọc SSE và khôi phục câu hỏi khi thất bại; không thay secret, không đổi nhà cung cấp AI.
- Đạt 12 kiểm thử client/widget + 7 proxy, scoped tsgo và Deno check. Chưa kiểm chứng câu trả lời thực bằng credential production.
- Cloudflare đang build Preview. Edge Function chưa deploy; cần rollout riêng sau cổng Preview. Hồ sơ backup/rollback: `docs/angel-chat-error-2026-12-15/README.md`.

### 27/12/2026 — TRƯỚC: API thành viên mới cho LUMO
- Quang Vũ đã xác nhận gửi Telegram. Nhánh dự kiến `feat/quang-vu-lumo-welcome-api`.
- Phạm vi: kiểm tra nguồn dữ liệu thành viên mới, đề xuất API chỉ đọc cho LUMO và điểm bàn giao sang luồng duyệt quà hiện có.

### 27/12/2026 — Kết quả rà soát API thành viên mới cho LUMO
- Feed Thành viên mới gọi RPC `get_signups_by_date_vn` hoặc `get_signups_by_range_vn`. Chưa tìm thấy endpoint dành riêng cho LUMO trong repo. Đề xuất Edge Function cấp riêng quyền đọc và chỉ trả các trường LUMO cần, với phân trang cho tác vụ định kỳ.
- Giao diện gửi quà hiện có gọi `useSendToken`. Bản đầu của LUMO tạo đề xuất chờ người phụ trách duyệt và gửi.
- Không tạo được nhánh do môi trường chỉ cấp quyền đọc thư mục `.git`. Chưa có PR, Preview, triển khai API hoặc thay đổi production.

### 27/12/2026 — LUMO: PR và Preview
- PR #331: https://github.com/MinhTriDiamond/funprofile-supabase/pull/331 · commit `87d7809` · chưa merge.
- Cloudflare Pages build đạt. Preview https://50bbfa31.funprofile-supabase.pages.dev trả HTTP 200.
- Preview xác nhận bản dựng web. Chưa có dự án Supabase thử nghiệm FUN Profile đã xác nhận để kiểm tra Edge Function và khóa riêng. Chưa triển khai production.

### 27/12/2026 — LUMO: triển khai API thử với dữ liệu giả
- Cha đồng ý thử trên Supabase LUMO `nymumsyvyaktqtzfjzkv`. Tạo bảng `public.lumo_welcome_smoke_profiles` riêng, bật RLS và xác minh có 3 hồ sơ giả, gồm một hồ sơ bị cấm. Tên Edge Function thử được kiểm tra chưa tồn tại trước khi triển khai.
- Đã triển khai `lumo-new-members-smoke`. HTTP 503 xác nhận hàm đang chờ cấu hình `LUMO_NEW_MEMBERS_SMOKE_KEY`. Chưa chạy bài thử có khóa hoặc chuyển quà. PR #331 vẫn chờ kiểm chứng.
- Khôi phục sau kiểm thử bằng cách gỡ Edge Function thử, xóa secret thử và xóa riêng bảng dữ liệu giả sau khi xác nhận dọn. SQL tạo bảng và mã hàm thử lưu trong `/private/tmp/lumo-api-smoke`.

### 27/12/2026 — LUMO: kiểm thử Supabase đạt
- Cha chạy bài thử trên Supabase LUMO: thiếu khóa và khóa sai trả 401; khóa đúng trả 200 ở cả hai trang. Đúng bốn trường, phân trang đúng với hai hồ sơ trùng thời điểm và loại hồ sơ bị cấm.
- Đã cập nhật kết quả vào PR #331 ở commit tài liệu `ba57ab2`. API thành viên thật và tạo đề xuất bên LUMO chưa triển khai.

### 27/12/2026 — SAU: merge API đọc thành viên mới LUMO
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/331 đã squash merge vào `main` tại `a34e7952`; nhánh remote đã dọn. Preview đúng commit `ba57ab2` build đạt và trả HTTP 200 tại https://5ee7ea88.funprofile-supabase.pages.dev.
- Supabase LUMO đã kiểm chứng xác thực 401/200, bốn trường, phân trang khi trùng thời điểm và lọc hồ sơ giả bị cấm. Merge gồm mã nguồn API và hướng dẫn; chưa triển khai Edge Function hoặc cấp secret trên FUN Rich production. Chưa tích hợp luồng đề xuất quà trong LUMO.

### 27/12/2026 — LUMO: chuẩn bị triển khai FUN Rich production
- Cha xác nhận đã gửi Telegram. Phạm vi dự kiến: triển khai duy nhất `lumo-new-members` từ commit `a34e7952`, cấu hình secret và giới hạn tốc độ sau khi được cấp quyền.
- Cấu hình repo và liên kết Supabase local cùng trỏ tới `tljfqavndndfsvtazibe`. Đã lấy mã từ `origin/main` và chạy Deno check đạt. Tài khoản CLI trả HTTP 403 khi liệt kê Edge Functions tại dự án đích. Chưa rollout hoặc cấu hình secret, chờ Ban quản trị xác nhận cấp dữ liệu và hỗ trợ quyền triển khai.

### 27/12/2026 — LUMO: Edge Function đã lên FUN Rich production
- Cha xác nhận quyền cấp dữ liệu. Đã triển khai `lumo-new-members` qua Dashboard dự án `tljfqavndndfsvtazibe` từ mã PR #331. Deno check bản tệp đơn đạt; tắt Verify JWT legacy theo cấu hình trong repo.
- Endpoint production trả HTTP 503 vì chưa có khóa riêng. Chưa cấu hình giới hạn tốc độ, chưa cấp truy cập thành viên thật hay nối tác vụ LUMO. Hồ sơ và cách khôi phục ở `docs/lumo-welcome-api-production-2026-12-27/README.md`.

### 27/12/2026 — TRƯỚC: giới hạn tốc độ API LUMO production
- Quang Vũ đã xác nhận Telegram cho phạm vi triển khai, gồm khóa riêng và giới hạn tốc độ. Nhánh `fix/quang-vu-lumo-api-rate-limit`.
- Sử dụng RPC giới hạn tốc độ hiện có cho Edge Function `lumo-new-members`, cập nhật hướng dẫn và kiểm thử hành vi 429/503. Không thêm migration.

### 27/12/2026 — FUN Welcome: thiết kế quyền chi
- TRƯỚC: Quang Vũ xác nhận Telegram, nhánh docs/quang-vu-fun-welcome-gift-design, rà soát đường gửi và thiết kế sandbox.
- SAU: luồng gửi BNB/token hiện tại yêu cầu ví kết nối ký từng giao dịch. Ghi thiết kế và tiêu chí nghiệm thu tại docs/fun-welcome/uy-quyen-chi.md. Chưa thử on-chain.
