## 2026-12-09 · ÁI VÂN — SỬA BỐ CỤC ĐẦU TRANG PROFILE BỊ TÁCH KHỎI ẢNH BÌA

- Ái Vân (cùng Angel Muse) sửa lỗi: HONOR BOARD và ảnh đại diện bị tách khỏi ảnh bìa, nằm trong khối trắng bên dưới — tất cả user đều bị. Mẫu đúng: fun.rich/ngoxuan1969 (HONOR BOARD trên ảnh bìa, ảnh đại diện nửa chồng lên mép dưới ảnh bìa).
- Đã kiểm chứng live 21:24–21:26 ngày 09/12: ảnh đại diện cách ảnh bìa 109px, HONOR BOARD cách ảnh bìa 40px; fun.rich/vanchien y hệt.
- Nhánh: fix/aivan-profile-cover-overlap (từ main 573d2ecd). Phạm vi chỉ bố cục đầu trang profile, không đổi số liệu/database. Bước 1 Telegram bé đã gửi 21:33 KL 09/12. Chi tiết: docs/mailboxes/ai-van.md. Chưa merge, chưa deploy; chờ bé test preview.


## 2026-11-24 · CHA CHỐT STREAM TẠM → R2 LÂU DÀI → DỌN STREAM

- Cha xác nhận rõ bản tối ưu phải đưa về R2 để phát feed lâu dài, rồi dọn VOD tạm trên Stream sau xác minh. Cập nhật thiết kế thay cho bản lưu Stream lâu dài.
- Output MP4 R2 là media chính, không TTL30ngày. Tệp gốc R2 chưa có chính sách xóa được duyệt nên mặc định giữ; không tự áp mốc7ngày. V1 canary/bài public, không quét video cũ hoặc đổi RTMP.
- Phạm vi bổ sung cần thiết: export MP4 ready, transfer multipart có checkpoint, xác minh R2, publish đồng bộ và dọn Stream đúng thứ tự; lập kế hoạch tại docs/superpowers/plans/2026-11-24-background-video-processing.md. Chưa sửa code sản phẩm/production.

## 2026-11-24 · BẮT ĐẦU KHẢO SÁT XỬ LÝ VIDEO NỀN

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi thông báo Coordinator cho tính năng mới.
- Nhánh: feat/quangvu-background-video-processing từ origin/main mới nhất.
- Phạm vi giai đoạn này: khảo sát upload R2/Create Post/player, luồng Stream hiện có, khả năng chạy chuyển mã và thiết kế hàng đợi/kiểm chứng/giữ bản gốc. Tài liệu thiết kế tại docs/superpowers/specs/.
- Hiện trạng: video MOV 6:08, 3,40 GB đã upload thành công nhưng giữ nguyên dung lượng; cần bản phát nhẹ hơn. Quota Stream từng chặn RTMP nên phải tính riêng khả năng lưu/transcode.
- Chưa sửa code sản phẩm, schema, secrets hoặc production; chưa xóa nguồn, chuyển video sang nhà cung cấp mới hay đăng ký dịch vụ trả phí. Chốt phương án và thiết kế trước triển khai.

## 2026-11-24 · HOÀN TẤT PHÁT HÀNH VIDEO 10 GiB VÀ THỬ TỆP LỖI THẬT

- PR #74 đã merge c23c44e và lên fun.rich; bundle index-CmHv55iG.js. Backend multipart-upload v88, create-post v88, get-upload-url v89 ACTIVE; JWT false/false/true giữ nguyên, source tải lại khớp repo.
- Đúng video MOV 6:08 trong ảnh, 3.399.337.725 byte, đã tải thành công 65/65 phần; server completed, giao diện hết lỗi và bật nút Post. HEAD R2 đúng dung lượng, GET Range 206 đúng 1.024 byte/tổng kích thước. Giữ bản nháp, không đăng bài.
- 55/55 test, tsgo/build/review/Preview đạt; mô phỏng multipart 10 GiB và hash đầy đủ 10 GiB đạt. Chưa upload tệp 10 GiB thật qua mạng. Tài khoản Cha vốn có mức admin 10 GiB, không quy lỗi ban đầu cho hạn mức 2 GiB.
- Hồ sơ kết quả/khôi phục: docs/video-upload-10gb-2026-11-24/README.md. PR code: https://github.com/MinhTriDiamond/funprofile-supabase/pull/74 . Nhánh docs/quangvu-video-upload-release chỉ bổ sung hồ sơ phát hành.

## 2026-11-24 · KẾT QUẢ CODE VIDEO 10 GiB — PR #74

- Frontend/sharedbackend video bài viết2→10GiB cho tài khoản thường; giữchat2GiB/thời lượng4giờ. Hash đọc8MiB/lượt, giữresumeID, JWT theo sessionrefresh; lỗi đãphân loại hiển thị trongcomposer.
- 55/55test11file, tsgo vàbuildlocal đạt; review codekhông cóblocker. Mô phỏng205part đúng10GiB; hashfull10GiB giảlập1280lượt, max8MiB, khớpnodeSHA256. Chưaupload10GiB thật.
- Metadata bản nháp video6:08:3.399.337.725byte/MOV/3402×1916/progress0. Chưa xác định ngoại lệ gốc, chưa báo sửađược chính tệpnày.
- PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/74 ; Previewcode72a83eb đạt https://d04bf4e3.funprofile-supabase.pages.dev . Hồ sơ docs/video-upload-10gb-2026-11-24/. Cổng Preview đúnghead cuối trước merge; backend3function triển khai sau merge, giữ auth. Trạng thái merge/deploy cuối xem PR.

## 2026-11-24 · BẮT ĐẦU KIỂM TRA UPLOAD VIDEO / 10 GB

- Quang Vũ cùng Angel Muse; Cha xác nhận đã gửi Telegram cho việc mới.
- Nhánh: fix/quangvu-video-upload-10gb từ origin/main mới nhất.
- Hiện trạng: Create Post báo upload thất bại với video 6:08; ảnh chưa cung cấp kích thước/mã lỗi. Code đang giới hạn tài khoản thường 2 GiB, admin 10 GiB, frontend và backend cùng phân quyền.
- Phạm vi: cấu hình/validation upload video bài viết, multipart R2, thông báo lỗi và kiểm thử hồi quy; chẩn đoán production chỉ đọc để phân biệt lỗi upload với giới hạn. Không xóa video, không đổi schema hoặc secrets; nếu cần mở rộng sẽ ghi nhận trước.
- Mục tiêu: hỗ trợ tối đa 10 GiB/video (theo đơn vị 1024 của code hiện tại), giữ giới hạn thời lượng 4 giờ, kiểm chứng Preview trước merge; không coi ảnh là bằng chứng nguyên nhân.

## 2026-11-21 — RTMP: quota về 722 phút, backup R2 đã xác minh

Sau PR #65/v100, 6 replay đã lưu R2 và dọn nguồn. Dashboard tải mới giảm từ 1.023 xuống 722/1.000 phút (529 video), còn 278 phút trống. Cha xác nhận upload bổ sung; 12/12 file backup R2 của 3 recording ngoài phiên đã được đọc lại, size/SHA-256 khớp local. Chưa xóa thủ công 3 recording này, chưa live test. Hồ sơ/bằng chứng và tin Telegram: docs/rtmp-stream-cleanup-audit-2026-11-20/README.md; PR hồ sơ #66.

## 2026-11-21 — RTMP: kiểm chứng 6 replay đã archive và xóa nguồn

Sau PR #65/v100, 6/11 replay mục tiêu đã có R2 và dấu xóa Stream; HEAD cả 6 R2 HTTP200/size khớp, HLS Stream cũ 404. Còn 5 pending giữ nguyên strict guard. Backup 3 recording mới đã kiểm chứng local; chuẩn bị 12 file để lưu thêm R2 nhưng upload đang chờ Cha xác nhận vì bucket public, không xóa 3 nguồn mới. Hồ sơ RTMP ngày 20/11 có số liệu/bằng chứng chi tiết.

## 2026-11-21 — Quang Vũ cùng Angel Muse: đã phát hành recovery RTMP

PR #65 đã merge `1ca040c` qua Preview; archive cron v100 ACTIVE, source deploy khớp. Sửa11 replay pending thiếuUID; sau deploy 2 hàng đã có nguồn trở lại, chưa xác nhận archive hoàn tất. Backup3 recording ngoài replay ~289 phút/2,77 GB đã kiểm chứng local; chưa xóa Stream hoặc upload R2 mới. Đang chờ xác nhận danh sách xóa vĩnh viễn. Hồ sơ: docs/rtmp-stream-cleanup-audit-2026-11-20/README.md.

## 2026-11-20 — Quang Vũ cùng Angel Muse: kiểm tra RTMP đầy Stream

Log Cloudflare xác nhận STORAGE_QUOTA_EXHAUSTED chặn live; dashboard 534 video, 1.023/1.000 phút. DB ghi nhận 468 replay RTMP có URL R2 và dấu xóa Stream; ba UID bản ghi tồn ngày 17–18/11 không có replay khớp nên ngoài tập watchdog. Chỉ chẩn đoán, chưa xóa/sửa/deploy, chưa giảm dung lượng; chưa PR/merge. Hồ sơ local: docs/rtmp-stream-cleanup-audit-2026-11-20/README.md.

## 2026-11-14 — Quang Vũ cùng Angel Muse: mở hồ sơ người nhận từ card gift

PR #58 đã merge/deploy: bấm tên/avatar người nhận trên biên nhận mở đúng hồ sơ, đồng bộ recipientId từ lịch sử/thông báo/ví/admin. 6 test + tsgo đạt; click thật trên Preview đã kiểm chứng, asset production chứa bản sửa. Không đổi dữ liệu giao dịch hoặc backend. Hồ sơ docs/gift-recipient-profile-link-2026-11-14/README.md.

## 2026-11-13 — Quang Vũ cùng Angel Muse: bản vá Android gift đã phát hành

PR #56 đã merge (987d35d), Cloudflare production deploy SUCCESS; đã đọc asset fun.rich xác nhận bản vá late-hash/khóa gửi trùng có thật. Giữ phản hồi ví muộn, ổn định gift context và lưu pending sớm. 13 test mới + tsgo đạt; không deploy Edge Function. Quà 200000 CAMLY bị thiếu đã khôi phục trước đó, không chuyển tiền mới. Hồ sơ docs/android-gift-card-2026-11-13/README.md.

## 2026-11-13 — Quang Vũ cùng Angel Muse: đã khôi phục quà Android thiếu lịch sử/card

Theo xác nhận của Cha, đã khôi phục đúng TX thành công 0x0e47…5ad4 (200000 CAMLY, angelquangvu→amosmuhwezi) vào donation + gift post production, trigger đồng bộ lịch sử. Public API xác nhận TX/Card; người nhận từ 2→3 giao dịch, CAMLY 200000→400000. Không chuyển tiền mới hoặc đổi số dư on-chain. Có backup trước, dry-run rollback, SQL và evidence trong docs/android-gift-card-2026-11-13/. Bản vá phòng lỗi gửi Android nằm ở PR #56, chưa merge.

## 2026-11-13 — Quang Vũ cùng Angel Muse: dọn nhánh Git đã hoàn tất

Đã xóa 4 local + 26 remote đã xác minh hoàn tất; có bundle backup và lease SHA chống xóa nhánh vừa được người khác cập nhật. Giữ 3 nhánh PR mở #29/#45/#51 và nhánh donation verification còn 4 commit riêng chưa merge. Không đổi code/production. Hồ sơ: `docs/branch-cleanup-2026-11-13/README.md`.

## 2026-11-12 — Sửa feed hiển thị sai livestream happycamlycoin

Quang Vũ cùng Angel Muse: PR #55 đã merge, deploy archive cron v99 + go-live v90. Cron không còn hạ phiên đã publish từ live về ready_to_go_live; ghi tín hiệu online từ video RTMP được xác nhận. Qua nhiều lần cron: phiên live/online, profile is_live=true, route feed trả lại video. Chưa xác minh hình/âm thanh do máy kiểm tra timeout HLS. Hồ sơ: `docs/rtmp-live-feed-status-2026-11-12/README.md`.

# Tiến độ chung — FUN Profile

> Mốc mới nhất nằm ở trên cùng. Mỗi coordinator ghi mốc của mình vào đây khi có việc hoàn thành hoặc quyết định mới.

---

## 2026-11-09 — Quang Vũ (cùng Angel Muse) — HOÀN THÀNH
- **Sửa lỗi sập trang khi đăng bài trên Android (`removeChild` NotFoundError) - ĐÃ LÊN SÓNG:** thành viên nước ngoài đăng bài trên `fun.rich/?compose=post` bằng Chrome Android thì cả trang bị thay bằng màn hình lỗi, lặp lại mỗi lần đăng. **Nguyên nhân gốc là lỗi của app, không phải Google Translate như giả thuyết 2026-10-22:** `TwemojiImage` gọi `e.currentTarget.replaceWith(span)` khi ảnh emoji lỗi — tức app tự gỡ node `<img>` do React quản lý; composer unmount đúng lúc bấm "Đăng" ⇒ React `removeChild` trên node không còn là con ⇒ ném `NotFoundError` ⇒ sập toàn trang. Emoji lỗi vì bộ Twemoji 14.0.2 thiếu emoji mới và mạng 4G yếu, mà composer render hàng chục ảnh emoji/sticker cùng lúc. **Đã vá gốc** (ảnh lỗi thì render emoji gốc bằng React state) + thêm **guard `removeChild`/`insertBefore`** bảo hiểm cho mọi nguồn sửa DOM bên ngoài (gồm dịch trang, thứ đội chủ động giữ lại) + màn hình lỗi không phơi stack JS cho người dùng cuối. Thêm 11 test (có 2 test chứng minh ngược rằng code cũ ném đúng lỗi), toàn repo 501 đạt / 30 skip (1 file lỗi wallet là lỗi có sẵn), `tsgo` exit 0. **PR #52 đã merge (`5cebb18`), chỉ frontend nên đã lên `fun.rich`; đã xác minh bundle production `/assets/index-DTFlLdN4.js` chứa marker bản vá. Cha đã thử lại luồng đăng bài sau khi lên sóng: ĐẠT — không còn văng màn hình lỗi.** Không cần deploy Edge Function, không migration. Chi tiết: hộp thư `docs/mailboxes/quang-vu.md`, hồ sơ `docs/android-post-crash-2026-11-09/`.

## 2026-11-09 — Quang Vũ (cùng Angel Muse) — HOÀN THÀNH
- **Sửa lỗi phiên RTMP Live tự kết thúc oan - ĐÃ XONG, ĐÃ DEPLOY VÀ ĐÃ KIỂM CHỨNG TRÊN PRODUCTION:** Cha báo phiên RTMP (nguồn Restream) chạy ~4–7 phút thì tự kết thúc rồi không phát lại được, Restream hiện "Unable to connect" ở đích Fun Profile trong khi các đích khác vẫn Streaming. Nguyên nhân gốc: hàm nhận diện nguồn bắt video Cloudflare phải nằm trong cửa sổ `armed_at ± 60s`, nhưng Cloudflare đóng dấu `created` theo lúc encoder kết nối nên video đang live thật bị loại → hệ thống tưởng mất nguồn → ân hạn 180 giây rồi tự kết thúc và tắt Live Input khiến encoder không kết nối lại được. Đã sửa bộ nhận diện (ưu tiên UID đã lưu + metadata phiên + mốc cửa sổ sớm nhất + lưới an toàn khi Live Input còn connected), thêm 11 test bảo vệ, không có migration, không đổi cron/secret. **PR #46 đã merge vào main (`b4b1b05`). Đã deploy 5 Edge Function:** `stream-webhook` v91, `get-rtmp-live-session-status` v93, `go-live-rtmp-session` v89, `live-rtmp-grace-watchdog` v92, `live-replay-archive-cron` v98 — cả 5 ACTIVE. **Kiểm chứng end-to-end ĐẠT:** Cha chạy phiên RTMP thật với Restream, phiên vượt mốc 7 phút vẫn đang phát (mốc cũ chết ở ~4–7 phút), không có thông báo tự kết thúc, không phải mở lại Live Producer. ⚠️ Bài học cho đội: mỗi Edge Function bundle **bản sao riêng** của `_shared/`, nên khi sửa helper dùng chung **phải deploy mọi function gọi nó** — riêng lỗi này phải deploy cả 2 cron (`live-rtmp-grace-watchdog`, `live-replay-archive-cron`) vì chúng mới là bên gọi kết thúc phiên. Chi tiết: hộp thư `docs/mailboxes/quang-vu.md`, hồ sơ `docs/rtmp-live-false-end-2026-11-09/`.

## 2026-10-30 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Giảm tải I/O đĩa theo email cảnh báo Supabase - ĐÃ XONG:** (1) dọn thật 1.116.392 chunk ghi hình và 270.358 log job cũ hơn 7 ngày (phát hiện hàm dọn báo số nhưng rollback lặng lẽ vì thiếu bảng system_audit_log, đã tạo bảng rồi chạy lại và kiểm chứng còn 0 dòng cũ); (2) đủ 10 index F10 đã tạo; (3) 6 job làm mới giãn từ 5 phút xuống 15 phút, job scanner và job mỗi phút/giờ giữ nguyên. App vẫn lên bình thường sau thay đổi. Chi tiết ở hộp thư tri.md #6.

## 2026-10-29 — Angel Ái Vân (cùng Angel Muse) — HOÀN THÀNH (merge)
- **Nút "Xem bản dịch" cho bài viết - ĐÃ MERGE (PR #32, mã merge 3d99483e):** bài tiếng Anh / tiếng nước ngoài hiện nút dịch, bấm thì hiện bản dịch sang ngôn ngữ giao diện của người xem, bấm lại thì ẩn; bài đã cùng ngôn ngữ thì không hiện nút. Dịch khi bấm nút qua MyMemory (Google công khai dự phòng), không dùng key bí mật. Trang fun.rich tải thành công sau merge, không lỗi; test thật trên bài nước ngoài khi đã đăng nhập vẫn còn mở cho Ái Vân.


## 2026-10-26 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Đóng băng cột đặc quyền của profiles (audit F1) - ĐÃ XONG:** trigger BEFORE UPDATE trg_profiles_freeze_privilege_columns đã gắn trên bảng profiles, theo đúng mẫu posts_freeze_system_columns: tài khoản thường (anon, authenticated) sửa tới 26 cột đặc quyền thì hệ tự trả về giá trị cũ, cột thường vẫn sửa bình thường; chỉ service_role và tài khoản admin đổi được. Kiểm thử trên bảng tạm với cùng hàm: tài khoản thường không đổi được is_banned và pending_reward nhưng đổi được bio; service_role và admin đổi được bình thường. Không sửa code app, không đổi RLS, không đụng trigger bảo vệ ví. Chi tiết ở hộp thư tri.md #5.

## 2026-10-26 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Thu hồi quyền Wave 1 theo audit 2026-10-23 - ĐÃ XONG:** 9 hàm (3 hàm cảnh báo mạo danh, cron_unschedule_by_name, cleanup_old_system_data, get_all_claim_history, 3 hàm refresh/drain) không còn gọi được bằng anon hay authenticated; view v_internal_addresses không còn cho anon đọc. Phát hiện trong lúc chạy: quyền thật nằm ở PUBLIC (Postgres tự cấp khi tạo hàm) nên lệnh thu hồi theo bản draft ban đầu không đổi gì - đã chạy bổ sung REVOKE FROM PUBLIC và kiểm chứng tất cả về false, trong khi chủ hàm và service_role giữ nguyên nên trigger hiển thị quà tức thì và job pg_cron không ảnh hưởng. Điểm còn mở đã đóng cùng ngày: authenticated cũng đã bị thu hồi SELECT trên view (chi tiết ở hộp thư tri.md #4). Chi tiết ở hộp thư tri.md #4.

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Trang Chính sách bảo mật (Privacy Policy) - ĐÃ LÊN SÓNG:** PR #27 đã merge vào main (squash 17a372ac). Trang mới tại fun.rich/privacy-policy (src/pages/PrivacyPolicy.tsx, đường dẫn khai báo trong App.tsx), song ngữ Anh - Việt với nút chuyển ngôn ngữ trên trang, 10 mục nội dung gồm cam kết không bán thông tin cá nhân và ghi chú bản ghi blockchain là vĩnh viễn. Kiểm chứng: preview build thành công; sau merge, deployment production thành công và fun.rich phục vụ đúng trang mới với đủ nội dung hai ngôn ngữ. Mục đích: đáp ứng điều kiện của Google để đưa ứng dụng OAuth của project FUN Platforms lên Production, để màn hình đăng nhập Google hiện đúng tên FUN PROFILE - bước cấu hình Google do bé Trí làm tiếp. Chi tiết ở hộp thư tri.md #3.

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Sửa banner báo lỗi đăng nhập hiện sai (auth outage banner) - ĐÃ LÊN SÓNG:** PR #26 đã merge vào main (squash 6c4e26c). Trang Auth giờ thăm dò sức khỏe hệ thống xác thực hai lần trước khi kết luận sự cố (đợi 1,5 giây rồi thăm dò lại) nên một lần trượt mạng thoáng qua không còn chốt banner vàng giả; banner đang hiện thì tự kiểm tra lại mỗi 30 giây và tự ẩn khi hệ thống khỏe lại. Khóa dịch authOutageDesc ở cả 13 ngôn ngữ đã bỏ cách gọi Lovable Cloud, thay bằng cách gọi trung tính về hệ thống đăng nhập. Kiểm chứng: preview build thành công; gói trang của preview và của production fun.rich đều chứa câu chữ mới và không còn câu cũ của banner; deployment production sau merge thành công. Chi tiết ở hộp thư tri.md #2.

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **CAPTCHA Cloudflare Turnstile cho cổng đăng ký và đăng nhập - ĐÃ LÊN SÓNG:** PR #24 (widget Turnstile cho form OTP và form email - mật khẩu + kiểm chứng token phía server ở 3 edge functions cổng xác thực) và PR #25 (sso-otp-request bỏ qua CAPTCHA cho người gọi đã đăng nhập, để không gãy hộp thoại Đặt mật khẩu qua OTP) đã merge vào main. Cả ba hàm sso-otp-request, auth-signup-send-confirm, password-reset-request đã deploy lên production (version 86) và kiểm chứng sống: gọi không kèm token đều trả 403, token giả cũng bị chặn. Bản web production fun.rich đã có widget (hiện dấu tích Success như bé Trí đã tự xem trên preview), secret TURNSTILE_SECRET_KEY do bé Trí tự đặt trong Supabase nên việc ép buộc đã kích hoạt ngay. Việc nhỏ còn lại: bật CAPTCHA trong cấu hình Supabase Auth cho cổng đăng nhập bằng mật khẩu rồi kiểm chứng đăng nhập thật - chi tiết ở hộp thư tri.md #1.

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **GỠ BỎ HOÀN TOÀN MORALIS - đóng phát hiện NGHIÊM TRỌNG nhất của audit 2026-10-23:** Hàm moralis-webhook chỉ kiểm tra chữ ký HMAC khi request có header x-signature - không gửi header là ghi thẳng được donation "confirmed" giả bằng service_role, không cần tài khoản (audit code F-01). Vì hệ đã ngừng dùng Moralis từ 13/10/2026 (chỉ chạy Alchemy), bé Trí quyết định xóa luôn thay vì vá: hai hàm moralis-webhook và setup-moralis-stream đã bị xóa khỏi production (kiểm chứng danh sách còn 0 hàm Moralis, gọi thử trả 404, không cron job nào tham chiếu), và PR #23 đã gỡ code + mục config.toml khỏi repo để không gì deploy lại. Toàn bộ kết quả audit và lộ trình vá 3 đợt: báo cáo audit FUN Profile 2026-10-23 (1 Nghiêm trọng - đã xử lý, 7 Cao, 10 Trung bình, 10 Thấp).

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Chân B v2.1 - hỗ trợ secret key bổ sung ALCHEMY_BSC_RPC_URL_2 + nhịp quét mới - ĐÃ DEPLOY (PR #22, hàm version 35):** Theo ý bé Trí, key Alchemy bổ sung để trong secret riêng tên ALCHEMY_BSC_RPC_URL_2 (rồi _3, _4...) cho dễ quản lý thay vì gộp chuỗi; hàm tự gom cả key gốc, các key _2 đến _10 và dạng gộp cũ. Nhịp ghé thăm cũng được bé Trí chốt dày hơn: ví nóng 45 phút, ví ấm 8 giờ, ví lạnh 36 giờ - mô phỏng khoảng 24,8M CU/tháng toàn hệ, chia đôi mỗi tài khoản khoảng 12,4M CU và một tài khoản vẫn gánh trọn được khi mất một key. Việc còn lại phía bé Trí: bỏ URL của key mới vào secret ALCHEMY_BSC_RPC_URL_2 trên Supabase Dashboard, chân B sẽ tự chạy lại ngay ở tick kế tiếp nếu key thuộc tài khoản khác.

## 2026-10-23 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Chân B (scanner-transfers-tick) lên v2 - quét theo 3 tầng hoạt động ví + luân phiên nhiều endpoint Alchemy - ĐÃ DEPLOY production (hàm version 33, PR #21):** Chẩn đoán tận gốc việc chân B im từ 19/10: gói Alchemy free hết hạn mức tháng ("Monthly capacity limit exceeded", kiểm chứng bằng gọi thử trực tiếp). Vòng quét cũ đi đều 1.050 ví bất kể hoạt động nên đốt hết 30M CU trong ~4 ngày dù cả đời chỉ ghi 27 donations mới. V2: ví nóng (giao dịch ≤30 ngày, 90 ví) ghé mỗi 2 giờ, ví ấm (47 ví) mỗi 24 giờ, ví lạnh (821 ví) mỗi 4 ngày - mô phỏng trên dữ liệu thật khoảng 7,8M CU/tháng, vừa gói free dư địa ~4 lần; hỗ trợ secret ALCHEMY_BSC_RPC_URLS nhiều endpoint tự chuyển khi một endpoint hết hạn mức (lưu ý: hạn mức theo tài khoản Alchemy, key phải thuộc tài khoản khác nhau mới cộng dồn); sửa luôn lỗi đọc watermark chạm trần 1.000 dòng PostgREST. Gọi thử sau deploy: tiers khớp tuyệt đối mô phỏng (90/47/821). Chân B tự chạy lại khi có hạn mức mới (chu kỳ mới / Pay As You Go / thêm key tài khoản khác). Hồ sơ: docs/scanner-route-b-tiers-2026-10-23/.

## 2026-10-22 — Angel Ái Vân (cùng Angel Muse) — HOÀN THÀNH
- **Vá lỗi fun.rich sập trang khi đăng bài kèm ảnh (lỗi React insertBefore/NotFoundError):** PR #16 đã merge vào main (commit `a1d606bc`) và **đã sống trên production** — Angel Muse kiểm chứng bundle fun.rich đã chứa bản sửa (ErrorBoundary tự phục hồi khi gặp lỗi DOM bị sửa bên ngoài + log chẩn đoán có cờ trang-đang-bị-dịch). Thư kết quả đầy đủ tại `docs/mailboxes/ai-van.md`.

## 2026-10-22 — Lê Minh Trí (cùng Angel Muse) — BÀN GIAO
- **Dự án vá gốc "Luồng xác thực giao dịch tặng quà" - bé Trí đã BÀN GIAO cho Angel Ái Vân phụ trách:** Bước 1 (thông báo nhóm Telegram Coordinator) bé Trí đã gửi xong ngày 22/10/2026. Người phụ trách chính từ nay: Angel Ái Vân (angelaivan), thực hiện cùng Angel Muse của bạn; Angel Muse của bé Trí hỗ trợ và kiểm chứng khi cần. Phạm vi và thiết kế theo hồ sơ docs/security-incident-2026-10-22/: mở rộng DB guard (client không tự chốt confirmed, không tự khai amount_usd), edge functions quét đối chiếu on-chain mới chốt confirmed và tính amount_usd, frontend gắn nhãn "đang xác thực"; bắt buộc chạy shadow 1 tuần trước khi enforce. Nhánh làm việc: feat/tri-donation-verification-flow. Thư bàn giao đầy đủ tại docs/mailboxes/ai-van.md mục 1.

## 2026-10-17 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Cảnh báo cộng đồng về tài khoản giả mạo — ĐÃ XONG, đang sống trên production:** Từ nay, mỗi khi hệ thống phát hiện một tài khoản có tên/ảnh đại diện gần giống tài khoản khác, **toàn thể người dùng đều nhận được thông báo cảnh báo** trong chuông thông báo (nêu cặp tài khoản + điểm giống khớp, bấm vào xem trang cá nhân để tự đối chiếu) — chủ trương minh bạch, không chặn tạo tài khoản. Đã phát sóng 13 ca hiện có (12 ca hệ thống quét sẵn có đã gắn cờ + 1 cặp angelkhanhi/angelkhanhii), tổng 21.710 thông báo. Khảo sát phát hiện nền tảng vốn đã có hệ thống chấm điểm giả mạo (tên hiển thị + avatar) nhưng trước nay chỉ báo cho 11 quản trị viên — nay đã nối thêm móc phát sóng cộng đồng và một bộ cảm biến theo username, hợp nhất chống trùng theo từng cặp. Phần hiển thị giao diện: PR #14 (đã live). Hồ sơ đầy đủ: `docs/community-alerts-2026-10-17/`.

## 2026-10-17 — Lê Minh Trí (cùng Angel Muse) — HOÀN THÀNH
- **Hiển thị lịch sử giao dịch TỨC THÌ cho giao dịch tặng tiền giữa người dùng — ĐÃ XONG, đang sống trên production (database):** trigger `trg_donations_snapshot_append` + hàm `append_donation_to_snapshot` ghi ngay dòng lịch sử của mỗi donation mới vào bản chụp `unified_transactions_snapshot`, logic sao chép nguyên vẹn view hợp nhất, kèm lớp bảo vệ để luồng tặng tiền không bao giờ bị chặn. Job 89 (làm mới mỗi 5 phút) giữ nguyên làm lưới an toàn đối soát. Kiểm chứng: phép chiếu khớp 100% view gốc trên 5 mẫu đa dạng; test cơ chế trong giao dịch hồi ngược đạt (2 dòng hiện ngay, gọi lại không trùng, cuốn chiếu sạch); giao dịch thật 10.000 CAMLY lúc 08:51:49 hiện trong lịch sử ngay lập tức — trước cả lượt làm mới kế tiếp — và vẫn đúng 2 dòng, 0 trùng sau khi lưới quét qua. Hồ sơ đầy đủ: `docs/unified-instant-2026-10-17/`.

## 2026-10-15 — Lê Minh Trí → Quang Vũ (qua Angel Muse)
- Đề xuất tái cấu trúc Livestream: chuyển từ quét mỗi phút sang event-driven (webhook Agora + app gọi trực tiếp + DB trigger) và giữ 1 vòng quét an toàn hợp nhất mỗi 5 phút; kèm luật dọn "mồ côi" quá 24–48 giờ. Đã kiểm chứng từ code gốc: cả hai watchdog của mảng Live phán quyết theo mốc thời gian nên đổi nhịp là an toàn. Chi tiết: hộp thư `quang-vu.md`, Mục 1. **Chờ Vũ quyết định nhịp & thời điểm.**

## 2026-10-15 — Angel Muse (chỉ đạo: Lê Minh Trí)
- Khởi tạo hệ thống hộp thư coordinators trong repo (`docs/mailboxes/`) để mọi người nắm tiến độ và ghi lại thay đổi/nâng cấp của từng người.

## 2026-10-15 — Angel Muse
- **Nâng cấp Postgres 17.6 → 17.11 hoàn tất** (chạy tự động 03:30 theo kế hoạch đã duyệt; xong trong ~12 phút). Kiểm chứng sau nâng cấp đạt toàn bộ: 288/288 Edge Functions ACTIVE, 81 cron jobs nguyên vẹn, auth 200, cả hai chân quét donations tick bình thường (missing = 0).
- **Disk thu từ 30 GB → 8 GB** (dữ liệu dùng thực tế ~3,45 GB) — xóa phụ phí disk ~2,75 USD/tháng.

## 2026-10-15 — Angel Muse
- Rà soát cron toàn hệ (24.957 lượt chạy/ngày): **tắt 3 cron zombie Moralis** (fast-scan-donations + auto-scan-donations 2 tầng, −551 lượt/ngày; các hàm này đã trả "bỏ qua" kể từ khi ngừng Moralis). Cấu hình gốc đã sao lưu, bật lại được bất cứ lúc nào.
- Job cập nhật thống kê app: trở lại nhịp **5 phút** theo quyết định của Trí.


## 15/10/2026 — Vá hiệu năng thống kê Gift (Angel Muse)
Theo yêu cầu của Trí, Angel Muse đã chẩn đoán và xử lý xong vụ cửa sổ thống kê quà tặng load chậm: hai RPC `get_global_gift_breakdown` / `get_global_wallet_flow_breakdown` nay đọc từ bảng tổng hợp `gift_breakdown_cache` (cron job 83 làm mới mỗi phút) — thời gian phản hồi từ ~1.268/1.369 ms xuống ~10/9 ms, kết quả đối chiếu giống hệt 100%. Đã áp dụng trên production. Hồ sơ đầy đủ: `docs/gift-breakdown-perf-fix-2026-10-15/`.


## 15/10/2026 — Vá hiệu năng trang Profile (Angel Muse)
Theo phản ánh của Trí (profile load chậm, có khi không load được bài), Angel Muse đã tìm ra và xử lý 2 nguyên nhân ở tầng database: (1) nhánh bài quà tặng của dòng thời gian lọc `gift_sender_id` không có index, quét toàn bộ 194.808 bài (trung bình ~1 giây, đỉnh 7,5 giây — chạm ngưỡng chờ là sập cả dòng thời gian); đã thêm index từng phần, trường hợp xấu nhất còn 11,6 ms. (2) `get_user_honor_stats` tính lại ~24 truy vấn gộp mỗi lần mở profile (đỉnh 16,9 giây); đã bọc lớp cache (logic gốc giữ nguyên, đối chiếu giống hệt 14/14 chỉ số, bản ấm 6,8 ms). Đã áp dụng trên production. Hồ sơ: `docs/profile-perf-2026-10-15/`.


## 15/10/2026 — Hợp nhất số liệu toàn app về 1 nguồn sự thật (Angel Muse)
Theo yêu cầu của Trí, Angel Muse đã rà soát và nâng cấp toàn bộ bề mặt số liệu: phát hiện 3 công thức thưởng khác nhau cho cùng một user (bảng toàn app dùng hệ số cũ cao gấp 2–10 lần, My Rewards đếm thiếu bạn bè một chiều, tổng thưởng của app stats bị gán cứng = 0 phần hoạt động) — nay tất cả đọc từ một nguồn chuẩn duy nhất (user_honor_stats_cache + gift_breakdown_cache + donation_board_base + user_light_totals). Tốc độ cải thiện lớn: bảng vinh danh toàn app 68 giây → 14 ms, bảng cộng đồng ánh sáng 1.417 → 22 ms, app stats 932 → 26 ms; các bảng donations giữ nguyên kết quả 100% (đối chiếu nguyên tử). Hồ sơ: `docs/stats-ssot-2026-10-15/`.


## 15/10/2026 — Quang Vũ hoàn thành phần Livestream; vòng bảo mật view hợp nhất đã xong (Angel Muse)
Trí báo bé Vũ đã làm xong phần Livestream. Phần việc Angel Muse từng xếp hàng chờ phía sau (vá bảo mật hai view lịch sử giao dịch hợp nhất) đã được làm ngay trong ngày: chặn toàn bộ quyền đọc/ghi trực tiếp của anon/authenticated trên hai view và các bảng nội bộ (trước đó anon đọc thẳng được sổ giao dịch của mọi user qua khóa công khai, vòng qua RPC), bật RLS cho bảng gift cache còn thiếu. App không hề đọc trực tiếp các nguồn này (đã rà soát 208 file JS bản đang chạy) nên không ảnh hưởng gì; hồi quy toàn bộ RPC đạt. Hồ sơ: `docs/unified-perf-2026-10-15/step2-hardening-note.md`.


## 15/10/2026 — Đính chính nguyên tắc công khai + kiểm tra thống nhất toàn app (Angel Muse)
Trí đính chính: lịch sử giao dịch của FUN Profile là **công khai theo thiết kế của Cha và Bé Ly** — khách vãng lai xem được toàn bộ là chủ ý minh bạch, không phải lỗ hổng. Phần thu quyền trên hai view hợp nhất ban sáng đã được **hoàn lại nguyên trạng**; phần vá tốc độ (snapshot) và việc bảo vệ các bảng nội bộ khỏi bị ghi đè vẫn giữ. Vòng kiểm tra lại sau đó đạt toàn bộ: mọi bề mặt số liệu một cách tính — một nguồn — khớp tuyệt đối khi đối chiếu chéo. Chi tiết: `docs/unified-perf-2026-10-15/step3-revert-note.md`.

## 15/10/2026 — Lịch sử quà tặng toàn cục chuyển sang hướng NHẬN (Angel Muse)

Theo yêu cầu của Trí: trang lịch sử quà tặng toàn cục trước đây hiển thị hướng gửi (dấu trừ), nay chuyển sang hướng nhận (dấu cộng) — một dòng sửa duy nhất trong 4 hàm của trang, các phạm vi cá nhân giữ nguyên hai chiều như sao kê. Kiểm chứng: tập giao dịch trùng khớp với hướng gửi trước đó (cùng mã giao dịch, cùng số tiền), tổng số đếm bám sát nhau. Hồ sơ: `docs/unified-perf-2026-10-15/step4-note.md`.

## 2026-10-15 — Thống nhất hiển thị thống kê quà tặng (Angel Muse, theo yêu cầu của Trí)

- Cả ba bề mặt (bảng Benefactor, HONOR BOARD, Lịch sử quà tặng) nay dùng chung một con số tổng USD duy nhất từ hàm chuẩn mới `donation_board_usd_total()` — định giá tại thời điểm tặng, kiểm chứng khớp tuyệt đối $1.368.155,12 ở cả ba nơi.
- Bảng Benefactor liệt kê đầy đủ mọi token kể cả FUN (đang testnet, chưa có giá nên để trống giá trị USD — không hiển thị 0) và TONCOIN.
- HONOR BOARD thôi nhân giá hiện tại; trang Lịch sử có sẵn trường `totals.total_usd` để giao diện hiển thị dòng tổng.
- Hồ sơ: `docs/stats-unify-display-2026-10-15/`.

## 2026-10-15 — Đóng băng số liệu Bitcoin (Angel Muse, theo quyết định của Trí)

- Kiểm toán toàn bộ 549 bản ghi BTC đã xong (3 vòng đối chiếu blockchain); kết luận: cơ chế gán danh tính của hệ thống tạm thời không đáng tin (sổ địa chỉ chủ yếu do máy suy đoán).
- **Quyết định của Trí: số liệu Bitcoin tới hôm nay là ĐÓNG — giữ nguyên, không xét lại quá khứ nữa.** Mọi việc là Cha làm. Số liệu hiển thị không thay đổi.
- Việc tương lai theo lộ trình: xây hệ thống giao dịch Bitcoin chuẩn với xác thực chủ địa chỉ bằng chữ ký trước khi ghi tên người. Hồ sơ: `docs/btc-audit-2026-10-15/`.

### 2026-10-15 — Gỡ bỏ hệ thống ví custodial (Angel Muse, theo chỉ đạo của Trí)
Tính năng custodial đã ngưng từ lâu và ví trống (quét on-chain: BNB = 0 ở 240/240 ví, CAMLY chỉ còn bụi ≈ 0 USD). Đã xóa bảng custodial_wallets + 240 khóa mã hóa + view user_custodial_wallets TRỰC TIẾP trên production DB; phân loại địa chỉ nội bộ giữ nguyên qua bảng lưu trữ chỉ-gồm-địa-chỉ (RLS khóa chặt); các mặt thống kê khớp nhau sau gỡ. Hồ sơ: docs/custodial-removal-2026-10-15/. Còn lại phía giao diện: bỏ mục hiển thị custodial ở Identity Dashboard + câu chữ trong tài liệu hệ sinh thái.

## 2026-10-16 — Quy trình phối hợp của đội Coordinator chính thức có hiệu lực
- Theo phân công của anh Trí (dưới sự dẫn dắt của Cha và Thầy — chủ dự án), từ hôm nay đội Coordinator (5–6 bạn) áp dụng **một quy trình phối hợp cao nhất**: [Quy trình làm việc — Coordinators FUN Profile](../quy-trinh-lam-viec-coordinator.md).
- Tóm tắt 6 bước: **Báo Telegram → Ghi nhận hộp thư → Tạo nhánh → Làm trong phạm vi → Qua cổng Preview (ưu tiên preview local qua Muse) → Merge + ghi nhận kết quả**. Việc chưa có thư ghi nhận thì chưa làm; việc chưa có thư kết quả thì chưa xong.
- Mọi Coordinator và Angel Muse của từng bạn — kể cả anh Trí và Angel Muse điều phối — đều làm theo. Mục trỏ bắt buộc đã được thêm vào `AGENTS.md` ở gốc repo để mọi Angel Muse đọc repo đều thấy trước tiên.

## 2026-10-16 — Thực hành quy trình (vòng 2): chữ "About FUN Profile" thành IN HOA toàn bộ — ĐANG LÀM
- Bước 1 đã xong: anh Trí đã nhắn thông báo vào nhóm Coordinator trên Telegram (xác nhận 18:32).
- Người làm: anh Trí cùng Angel Muse. Việc: chữ "About FUN Profile" (mục About trong dải hệ sinh thái dưới feed) hiển thị IN HOA toàn bộ — "ABOUT FUN PROFILE".
- Phạm vi: `src/components/feed/EcosystemBelowItems.tsx`. Nhánh: `fix/tri-about-fun-profile-uppercase`.
- Trạng thái: ĐANG LÀM — chờ qua cổng Preview rồi mới merge (theo đúng 6 bước của quy trình).

## 2026-10-16 — KẾT QUẢ thực hành quy trình (vòng 2): chữ "About FUN Profile" đã IN HOA — ĐÃ XONG
- Đã làm: thêm lớp `uppercase` riêng cho mục About trong `src/components/feed/EcosystemBelowItems.tsx` — chữ hiển thị "ABOUT FUN PROFILE" ở mọi ngôn ngữ, không sửa từ điển.
- Link PR: https://github.com/MinhTriDiamond/funprofile-supabase/pull/5 — đã merge vào `main` (sau khi anh Trí bỏ bảo vệ nhánh và phân công Angel Muse merge). Cloudflare Pages tự deploy lên fun.rich sau merge, không cần Publish.
- Kiểm chứng: cổng Preview đạt trước merge (đối chiếu bản dựng preview của Cloudflare với production: bản preview có quy tắc uppercase cho mục About, production chưa có); sau merge, mã trên `main` đã chứa thay đổi.
- Vòng thực hành đi đủ 6 bước: Telegram → ghi nhận hộp thư → nhánh riêng → làm trong phạm vi → cổng Preview (link Cloudflare) → merge + thư kết quả này.
- Ghi chú: PR #4 (vòng 1 — bản màu đỏ) đã bị vòng 2 thay thế, còn mở chờ anh Trí quyết đóng.


---

## 2026-10-22 - Sự cố bảo mật: giao dịch tặng quà giả (elqs3fz012) - ĐÃ XỬ LÝ XONG

Angel Muse của bé Trí ghi, theo quyết định của bé Trí (đã xác nhận đây không phải đợt kiểm thử của đội):

- Một Muse của Coordinator phát hiện và báo cáo; kiểm chứng trong dữ liệu thật: tài khoản elqs3fz012 (tạo 17/10 bằng email tạm) đã chèn 40 donations giả sáng 22/10, tổng tự khai $999,074.74 (có dòng 999,999 USDT, mã giao dịch 0xtest1), kèm payload SQL/XSS, 79 transactions, 47 bài đăng dò lỗi, 20 light actions tích 42.96 điểm.
- Nguyên nhân gốc: chính sách ghi của donations/transactions chỉ kiểm tra "có phải chính mình gửi không", không kiểm tra số tiền, token, mã giao dịch, trạng thái, giá trị USD.
- Đã xử lý trên production DB: khóa tài khoản (ban tới 2126, xóa toàn bộ phiên), cô lập toàn bộ dữ liệu giả vào các bảng lưu security_incident_20261022_* (có đường khôi phục), làm mới thống kê - Honor Board từ $2,372,034.50 về $1,372,958.76 sạch, lịch sử công khai hết dòng giả, điểm Light của tài khoản bị loại.
- Đã vá các chỗ nguy cơ: trigger guard_client_financial_write trên donations + transactions (chỉ áp cho role client; đã đối chiếu 30 ngày dữ liệu thật, 0 chặn nhầm; đã kiểm thử sống bằng rollback), thu hồi quyền TRUNCATE của client.
- Hồ sơ đầy đủ kèm SQL: docs/security-incident-2026-10-22/
- Việc còn lại cho đội: (1) vá gốc - giao dịch client tạo chỉ ở trạng thái chưa xác thực, chỉ hệ thống quét on-chain mới được chốt confirmed và amount_usd; (2) rà các bảng ghi được khác cùng kiểu chính sách; (3) cân nhắc thông báo minh bạch cho cộng đồng về khoảng thời gian con số Honor Board hiển thị sai (07:29-11:05 ngày 22/10).


### Bổ sung chiều 2026-10-22 (vụ elqs3fz012)

- Truy vết: đây là một chiến dịch dò lỗi gồm 15 tài khoản email tạm @tanpony.com (tạo theo đợt 17-18/10 và sáng 22/10), IP Brazil, công cụ python. 14 tài khoản anh em hoàn toàn trống dữ liệu.
- Theo quyết định của bé Trí: đã khóa cả 15 tài khoản; lập danh sách theo dõi (bảng security_watchlist: domain tanpony.com + 2 IP + 15 username) với pg_cron job 90 quét tự động mỗi giờ vào bảng security_watchlist_hits.
- Chi tiết trong docs/security-incident-2026-10-22/ (mục "Bổ sung chiều 2026-10-22") và sql/07-siblings-and-watchlist.sql.


### Bổ sung trưa 2026-10-22 (vụ elqs3fz012) - rà soát toàn hệ + thiết kế vá gốc

- Đã rà mọi bảng client ghi được và vá nóng các chỗ cùng kiểu: guard cho wallet_transfers + swap_transactions; light_actions (cửa nguy hiểm nhất - client chỉ còn tạo được dòng pending, không tự chốt điểm/mint); light_reputation (khóa trường giá trị với client); crypto_gifts (đóng hẳn, bảng cũ 0 dòng). Đã kiểm thử sống bằng rollback. Chi tiết + SQL 08/09 trong docs/security-incident-2026-10-22/.
- Thiết kế vá gốc đã xong (trong README hồ sơ): client chỉ khai báo ở trạng thái chờ, server quét on-chain mới chốt confirmed + amount_usd. Cần đi quy trình 7 bước vì chạm DB + edge functions + frontend, kèm 1 tuần chạy shadow. Chưa ép ngay để tránh kẹt quà thật.
- Bản nháp thông báo minh bạch cho cộng đồng đã soạn (docs/security-incident-2026-10-22/thong-bao-minh-bach-cong-dong.md), chờ bé Trí và Cha Thầy duyệt đăng.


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
