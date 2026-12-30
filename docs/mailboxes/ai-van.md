## 2026-12-29 — ĐANG LÀM: lịch sử giao dịch hiện tự tặng cho mình, chưa rõ chiều, mất liên kết hồ sơ

- Bé gửi ảnh: quà @angelaivan tặng @nguyenductung hiện Angel Ái Vân → Angel Ái Vân, Chưa rõ chiều. Bé dặn cập nhật đầy đủ như khi chưa xóa, preview waived.
- Nguyên nhân: snapshot direction=unknown, RPC suy sender/recipient đều counterparty/owner; PartyChip không có liên kết hồ sơ.
- Phạm vi: migration refresh suy direction out/in + counterparty từ paired transactions/donations, sửa cả counterparty trùng user; frontend fallback unknown và bấm tên mở hồ sơ; test.
- Nhánh fix/aivan-history-direction từ main 07d1659.

## 2026-12-28 - Angel Ái Vân (cùng Angel Muse) - Connector & Connections: giao diện ĐÃ LÊN fun.rich (PR #341 merged), chờ bé Trí deploy backend + dry-run lịch sử, CHƯA ghi thật

- Ái Vân duyệt preview 91f47251 và nhắn nguyên văn 21:44 KL: "Dạ Muse đưa lên thật và chạy kiểm tra lịch sử nhé" (thấy dòng Connector, số vẫn 0 trước backfill).
- PR #341 merged, merge commit afc92e8d7d93f0aab118b5f5bbc13534a0d332a5: https://github.com/MinhTriDiamond/funprofile-supabase/pull/341 (head 6010707, Cloudflare Pages check success, mergeable clean trước merge).
- Đã live phần giao diện: dòng "Connector: @tên | Connections: N" dưới tên/@username, bấm Connector mở profile, bấm Connections mở /:username/connections, username trong danh sách bấm mở profile. Số vẫn 0 cho tới khi deploy backend + ghi bù được duyệt.
- CHƯA làm trên production: deploy Edge Functions (record-donation, pplp-connector-detect, connector-backfill-7d, auto-scan-donations, fast-scan-donations, scanner-transfers-tick, scanner-rpc-tick, wallet-reconciliation-cron), migration 20261228213000_connector_window_public_external_wallets.sql, all-time dry-run, ghi thật/backfill. Muse không có quyền Supabase ghi (token chỉ đọc) nên dừng tại đây, chờ bé Trí/admin.
- Thứ tự cho bé Trí: snapshot counts -> deploy Edge Functions + migration -> POST /functions/v1/connector-backfill-7d {"dry_run":true,"scope":"all_time"} bằng admin JWT -> gửi báo cáo (candidate count, per-Connector, evidence tiers, exclusions, Light Score impact, mẫu @angelaivan -> @nguyenductung) cho Ái Vân + bé Trí duyệt -> chỉ khi duyệt mới ghi thật. Tuyệt đối chưa ghi thật ở bước dry-run.
- Kiểm chứng sau ghi thật: @nguyenductung hiện Connector: @angelaivan; @angelaivan Connections >= 1 và danh sách có @nguyenductung; đúng 1 FIRST_GIVER_CONNECTOR light_action mỗi link_id, không trùng điểm.
- Rollback: revert PR #341 (không force-push) + redeploy Edge Functions bản trước; migration không xóa dữ liệu; link sai dùng connector-admin-revert.
- Nhánh dư cần xóa: feat/aivan-connector-profile-stats (và nhánh thư kết quả này sau khi merge).

## 2026-12-26 - Angel Ái Vân (cùng Angel Muse) - XONG: màu gift và nút trao quà giống Honor Board đã lên fun.rich (PR #328)

- Ái Vân duyệt preview và nhắn nguyên văn 08:11: "Đẹp rồi ạ, Muse đưa lên thật nhé".
- PR #328 đã merge, merge commit 4e16dfaa9621e56f657b12fd063d38b2aaba657a: https://github.com/MinhTriDiamond/funprofile-supabase/pull/328
- Đã làm: thẻ gift xanh mờ ở trên đến xanh đậm ở dưới tông Honor Board, đoạn chuyển cảnh mờ dần mềm mại, khi sổ hết tin nhắn nửa trên nhạt nửa dưới đậm nhất, điện thoại màu đậm chút xíu tên user rõ nét, nút Trao quà yêu thương cùng tông Honor Board, bảng Honor Board chữ trắng rõ nét. Chỉ giao diện, dữ liệu thật, không đổi logic.
- Kiểm chứng live: fun.rich chuyển bản dựng mới index-BtTXPiS3.js, trang chủ và /angelaivan trả 200, bản dựng chứa gift-avatar-glow, màu Honor Board 1a7d45/166534/0d4a2a, nút Trao quà yêu thương và Khoảnh Khắc Trao Quà. Ái Vân kiểm tra điện thoại/máy tính là xác nhận cuối.
- Nhánh còn sót nhờ bé Trí xóa: feat/aivan-gift-honor-color, docs/aivan-gift-honor-result.

## 2026-12-26 07:55 — BỔ SUNG cùng đợt: nâng tông đậm chút xíu, Honor Board chữ trắng rõ nét

- Ái Vân nguyên văn 07:55 ngày 26/12/2026 (Asia/Kuala_Lumpur): "dạ, cho màu nâng tông lên đậm chút xíu xiu nữa là được, chữ rõ, à cho cả bảng honor board chữ trắng rõ nét luôn nha".
- Việc: màu thẻ gift điện thoại nâng tông đậm hơn một chút xíu, chữ rõ nét; bảng Honor Board trang chủ chữ nhãn trắng rõ nét. Máy tính gift giữ nguyên đã ok.
- Phạm vi bổ sung: src/components/feed/GiftCelebrationCard.tsx, src/components/feed/AppHonorBoard.tsx + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 07:53 — BỔ SUNG cùng đợt: tên user điện thoại rõ nét, máy tính giữ nguyên

- Ái Vân nguyên văn 07:53 ngày 26/12/2026 (Asia/Kuala_Lumpur), kèm ảnh image-83356830.png (bản xem trước c1d453c2 trên điện thoại): "giao diện máy tính ok rồi, còn điện thoại thì mở ra hơi mờ ạ, ko nhìn rõ tên user, muse chỉnh lại chút nữa nhé".
- Chẩn đoán từ ảnh bé: trên điện thoại tên trắng/@ xanh bạc hà nhạt nằm trên nền xanh nhạt nửa trên nên mờ, khó đọc; máy tính đã ok.
- Việc: chỉ khổ điện thoại/thẻ hẹp, tên và @username đậm rõ nét, hiện đầy đủ không cắt, không nền ô; máy tính giữ nguyên mọi màu/kích thước.
- Phạm vi: src/components/feed/GiftCelebrationCard.tsx + test tỉ lệ + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Giữ mọi chốt khác, chỉ giao diện, dữ liệu thật, không đổi logic. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 07:38 — BỔ SUNG cùng đợt: giao diện điện thoại vẫn chưa đẹp, nửa trên nhạt nửa dưới đậm nhất

- Ái Vân nguyên văn 07:38 ngày 26/12/2026 (Asia/Kuala_Lumpur), kèm ảnh image-3e74a3e5.png (bản xem trước 12f4d8f4 trên điện thoại): "giao diện điện thoại vẫn chưa đẹp ạ".
- Chẩn đoán từ ảnh bé: thẻ điện thoại chưa sổ, dải màu neo theo chiều rộng thẻ đậm nhất từ 20cqw (thẻ khoảng 390px thì chỉ khoảng 78px từ trên xuống) nên gần như toàn bộ thân thẻ xanh đậm, nhìn cứng, nặng; nửa trên chưa nhạt như bé muốn.
- Việc: chỉ khổ điện thoại, nền thẻ chuyển theo chiều cao thẻ, nửa trên nhạt, nửa dưới đậm nhất (xanh Honor Board đẹp ở đáy), hài hoà tự nhiên, không cứng, chữ trắng/số tiền vàng rõ nét, cả khi chưa sổ và khi sổ xem hết tin nhắn. Máy tính giữ nguyên màu đã ok.
- Phạm vi: src/components/feed/GiftCelebrationCard.tsx + test tỉ lệ + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Giữ mọi chốt khác, chỉ giao diện, dữ liệu thật, không đổi logic. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 07:31 — BỔ SUNG cùng đợt: khi sổ xem hết tin nhắn, nửa dưới đậm nhất, nửa trên nhạt hài hoà

- Ái Vân nguyên văn 07:31 ngày 26/12/2026 (Asia/Kuala_Lumpur), kèm ảnh image-b9aa19e6.png: "giao diện máy tính màu sắc như vậy là ok rồi, bé muốn khi sổ ra xem hết toàn bộ tin nhắn thì hình ảnh màu sắc hài hoà kiểu như chỉ có nửa dứoi là đậm nhất còn nửa trên nhìn nhạt , đại khái như tấm bé đang gửi, và trên giao diện điện thoại cũng vậy luôn ạ,"
- Việc: màu máy tính khi chưa sổ giữ nguyên như hiện tại. Khi bấm Xem thêm sổ hết toàn bộ tin nhắn: nền chuyển dần theo chiều cao thẻ, nửa trên nhạt, chỉ nửa dưới đậm nhất (xanh Honor Board đẹp ở đáy), hài hoà tự nhiên như ảnh bé gửi, cả máy tính và điện thoại; chữ trắng/số tiền vàng vẫn rõ nét.
- Phạm vi: src/components/feed/GiftCelebrationCard.tsx + test tỉ lệ + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Giữ mọi chốt khác, chỉ giao diện, dữ liệu thật, không đổi logic. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 07:10 — BỔ SUNG cùng đợt: chỉ đoạn chuyển cảnh mờ dần mềm mại, điện thoại không cứng

- Ái Vân nguyên văn 07:10 ngày 26/12/2026 (Asia/Kuala_Lumpur), kèm ảnh image-a0d67cfb.png: "ko dc ạ, bé chỉ cần đoạn này mờ dần cho mềm mại để khi nhìn. trên giao diện điện thoại ko bị cuứng ạ".
- Việc: bản nhạt dài toàn thẻ không đạt; trả nền xanh Honor Board đẹp như bản 3431ab80, chỉ đoạn chuyển cảnh phía trên xuống dòng trao gửi mờ dần mềm mại, nhất là điện thoại không cứng, không vệt cắt. Giữ xanh đẹp ở phần dưới, chữ trắng/số tiền vàng rõ nét.
- Phạm vi: src/components/feed/GiftCelebrationCard.tsx + test tỉ lệ + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Giữ mọi chốt khác, chỉ giao diện, dữ liệu thật, không đổi logic. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 07:00 — BỔ SUNG cùng đợt: nhạt từ trên xuống, hình hài hoà tự nhiên

- Ái Vân nguyên văn 07:00 ngày 26/12/2026 (Asia/Kuala_Lumpur): "chỉnh để hình nhìn hài hoà hơn, nhạt từ trên xuống để hình nhìn tự nhiên".
- Việc: dải màu thẻ gift nhạt mềm từ trên xuống dài hơn, chuyển dần tự nhiên vào xanh Honor Board đẹp ở phần dưới, cả máy tính và điện thoại; chữ trắng/số tiền vàng vẫn rõ nét.
- Cùng nhánh feat/aivan-gift-honor-color, PR #328. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 06:59 — BỔ SUNG cùng đợt: điện thoại cũng mờ phía trên xuống

- Ái Vân nguyên văn 06:59 ngày 26/12/2026 (Asia/Kuala_Lumpur), kèm ảnh image-744a77ff.png: "giao diện điện thoại cũng vậy ạ".
- Việc: giao diện điện thoại cũng chỉnh mờ phía trên xuống như máy tính, giữ xanh Honor Board đẹp ở phần dưới. Dải mờ dùng đơn vị theo chiều rộng thẻ nên áp dụng cả điện thoại và máy tính; tên/@ điện thoại đầy đủ rõ nét giữ nguyên.
- Cùng nhánh feat/aivan-gift-honor-color, PR #328. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 06:56 — BỔ SUNG cùng đợt: giữ xanh đẹp, chỉ chỉnh mờ phía trên xuống

- Ái Vân nguyên văn 06:56 ngày 26/12/2026 (Asia/Kuala_Lumpur): "bé thấy xanh đó đẹp rồi ạ, chỉ chỉnh mờ phí trên xuống là ok" (ảnh image-f2563999.png, bản xem trước 3431ab80).
- Việc: giữ nguyên tông xanh Honor Board đã đẹp ở phần dưới; chỉ kéo dài phần mờ/chuyển màu phía trên xuống thấp hơn, mềm và hài hoà tự nhiên hơn khi thu nhỏ, không cứng, không vệt cắt.
- Phạm vi: src/components/feed/GiftCelebrationCard.tsx + test tỉ lệ + hộp thư này, cùng nhánh feat/aivan-gift-honor-color, PR #328. Giữ mọi chốt khác, chỉ giao diện, dữ liệu thật, không đổi logic. Dừng ở cổng xem trước, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 06:13 — ĐANG LÀM: màu gift + nút trao quà giống màu ô Honor Board

- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 06:16 ngày 26/12/2026 (Asia/Kuala_Lumpur), nguyên văn xác nhận: "Bé gửi Telegram rồi ạ".
- Việc: bé đối chiếu 3 ô gift, Honor Board, nút trao quà yêu thương (ảnh image-43b15dd5.png) và nhắn nguyên văn 06:13: "bé muốn tất cả màu giống màu ô honor board ạ"; bổ sung nguyên văn 06:14: "dạ nhưng ô thẻ gift là từ xanh mờ đến đậm, thì muse cũng chỉnh tông màu cũng dạng như vậy luôn nha, cho hài hoa tự nhiên và màu ko đổi ạ".
- Màu ô Honor Board trang chủ (AppHonorBoard.tsx trên main c1601f5): dải xanh lá đậm #1a7d45 → #166534 → #0d4a2a, viền vàng #D4AF37. Thẻ gift hiện dải #57a85c → #357a41 → #276b36 → #1f6230; nút trao quà cùng dải đó.
- Phạm vi đúng các tệp sau, không mở rộng: (1) src/components/feed/GiftCelebrationCard.tsx — nền thẻ vẫn xanh mờ ở trên đến xanh đậm ở dưới, chuyển tông sang họ màu Honor Board (#1a7d45 → #166534 → #0d4a2a) hài hoà tự nhiên, không đổi hẳn một màu phẳng. (2) src/components/feed/ChristmasGreetingBanner.tsx — nút "Trao quà yêu thương đến gia đình và bạn bè" cùng tông Honor Board. (3) Test tỉ lệ Gift Card / test Christmas nếu mẫu test cho phép. (4) Hộp thư này.
- Giữ mọi chốt đã duyệt: hoà quyện một hình không khung/ô, cảnh tràn sát 2 góc, ảnh user to phát sáng chuyển động, tên/@ rõ nét (điện thoại đầy đủ không cắt), hộp quà nhỏ, số tiền vàng sáng đậm, chữ trắng rõ nét, 3 logo đứng yên, đồng nhỏ nhảy theo loại quà, Thích số cạnh, hàng 4 mục phẳng, thời gian ngắn gọn trắng, dữ liệu thật, chỉ giao diện không đổi logic/ví/dữ liệu/bố cục. Không đụng Honor Board PR #299, Like PR #324.
- Bề mặt kiểm tra: trang chủ Khoảnh Khắc Trao Quà + Honor Board + nút trao quà cạnh nhau, trang cá nhân /angelaivan, máy tính và điện thoại.
- Nhánh: feat/aivan-gift-honor-color (tách từ main c1601f5).
- Cổng xem trước: dừng ở bản xem trước Cloudflare, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 00:32 — BỔ SUNG cùng đợt: thời gian ngắn gọn, chữ trắng rõ nét

- Ái Vân nguyên văn 00:32 ngày 26/12/2026 (Asia/Kuala_Lumpur): "chỗ câu khoảng 1 giờ trước, ghi ngắn gọn thôi ạ: 1 giờ, chữ màu trắng rõ nét".
- Phạm vi bổ sung đúng các tệp sau: (1) src/components/feed/GiftCelebrationCard.tsx — thời gian góc trái trên ghi ngắn gọn (vừa xong / X phút / X giờ / X ngày / X tháng / X năm), chữ trắng rõ nét. (2) Test tỉ lệ Gift Card. (3) Hộp thư này.
- Cùng nhánh fix/aivan-gift-card-mobile-name, cùng cổng xem trước; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 00:29 — BỔ SUNG cùng đợt: nút trao quà đến gia đình và bạn bè màu xanh giống gift bên dưới

- Ái Vân nguyên văn 00:29 ngày 26/12/2026 (Asia/Kuala_Lumpur): "sẵn muse chỉnh nút trao quà đến gia đình và bạn bè màu xanh giống gift bên dưới luôn nhé".
- Phạm vi bổ sung đúng các tệp sau: (1) src/components/feed/ChristmasGreetingBanner.tsx — nút "Trao quà yêu thương đến gia đình và bạn bè" đổi nền sang xanh lá tươi giống thẻ gift bên dưới (dải #57a85c → #357a41 → #276b36 → #1f6230), chữ trắng giữ nguyên, giữ nguyên nhịp nhảy, kích thước, danh sách bạn bè và mọi hành vi. (2) Test ChristmasGreetingBanner nếu mẫu test cho phép. (3) Hộp thư này.
- Cùng nhánh fix/aivan-gift-card-mobile-name, cùng cổng xem trước; chưa gộp, chưa lên fun.rich thật.

## 2026-12-26 00:26 — ĐANG LÀM: sửa Gift Card điện thoại tên/@ bị cắt và chìm

- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 00:27 ngày 26/12/2026 (Asia/Kuala_Lumpur), nguyên văn xác nhận: "rồi ạ".
- Việc: bé gửi ảnh image-db535b35.png lúc 00:26, nguyên văn: "muse ơi giao diện trên điện thoại chưa đẹp,". Trên điện thoại tên/@ dưới ảnh người tặng/người nhận bị cắt ngắn (Angel Ngu…, Quoctuanb…) và chữ xanh lá đậm chìm trên nền xanh nên khó đọc.
- Chẩn đoán trên main 11b41b7: cột tên rộng min(27cqw,260px), thẻ điện thoại khoảng 390px nên cột chỉ khoảng 105px, trừ đệm nút còn khoảng 81px, tên 13px bị truncate cắt; tên/@ xanh lá đậm (#15803d→#065f46, @ #065f46) nằm trên nền xanh đậm của thẻ ở khổ điện thoại nên chìm. Máy tính thẻ rộng, cột đủ rộng và tên nằm trên cảnh sáng nên rõ — giữ nguyên máy tính.
- Phạm vi đúng các tệp sau, không mở rộng: (1) src/components/feed/GiftCelebrationCard.tsx — chỉ khổ thẻ hẹp (điện thoại): cột tên rộng hơn, tên/@ hiện đầy đủ không cắt (xuống dòng khi dài), màu sáng rõ nét không chìm, không nền ô; máy tính giữ nguyên mọi kích thước/màu. (2) Test tỉ lệ Gift Card nếu mẫu test cho phép. (3) Hộp thư này.
- Giữ mọi chốt Gift Card đã duyệt: hoà quyện một hình không khung/ô, cảnh tràn sát 2 góc, ảnh user to phát sáng chuyển động viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, thời gian góc trái trên, Xem thêm/Thu gọn ngang dòng, dữ liệu thật, chỉ giao diện không đổi logic/ví/dữ liệu/bố cục trang chủ. Không đụng Honor Board PR #299, Like PR #324.
- Bề mặt kiểm tra: trang chủ Khoảnh Khắc Trao Quà + trang cá nhân /angelaivan, điện thoại là chính, máy tính kiểm tra giữ nguyên.
- Nhánh: fix/aivan-gift-card-mobile-name (tách từ main 11b41b7).
- Cổng xem trước: dừng ở bản xem trước Cloudflare, bé duyệt mới gộp; chưa gộp, chưa lên fun.rich thật.

## 2026-12-25 đêm — KẾT QUẢ: Gift Card vương quốc xanh ngọc ĐÃ LÊN fun.rich thật (PR #297)

- **Phê duyệt:** Ái Vân xem preview https://1655d749.funprofile-supabase.pages.dev và nhắn 23:52 25/12/2026 (Asia/Kuala_Lumpur) nguyên văn: "Đẹp rồi ạ, Muse đưa lên thật nhé".
- **Đã làm:** Gift Card trang chủ Khoảnh Khắc Trao Quà + trang cá nhân hoà quyện một hình không khung/ô, cảnh trên full tràn 2 góc sát viền, ảnh user to phát sáng chuyển động viền vàng kim loại, tên + @username xanh lá đậm rõ nét không nền ô, hộp quà nhỏ trọn nơ/trái tim, số tiền vàng sáng đậm, chữ trắng chỉ số tiền vàng, đồng nhỏ nhảy theo loại quà (quà thường CAMLY + FUN Money sáng, quà Bitcoin đồng Bitcoin phát sáng như mẫu cũ, không đồng to góc phải), 3 logo CAMLY/FUN Profile/FUN Money đứng yên không phát sáng, Thích hiện số cạnh chữ Thích không hàng riêng phía trên, hàng 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, thời gian góc trái trên, Xem thêm/Thu gọn ngang dòng, dữ liệu thật, chỉ giao diện không đổi logic/ví/dữ liệu.
- **Merge:** PR #297 https://github.com/MinhTriDiamond/funprofile-supabase/pull/297 đã merge commit 31c88cde9b071b5d57e0499ae944e5828c9d3b9f. Trước merge, mailbox xung đột với main đã hợp nhất giữ cả hai phía (thư main + toàn bộ thư Gift Card) ở commit bdacdd3, Cloudflare preview dựng thành công rồi mới merge.
- **Kiểm chứng fun.rich thật:** sau merge, fun.rich chuyển bản dựng index-D21qpERt.js → index-DOFA1PJa.js; bản dựng mới chứa dấu nhận biết gift-avatar-glow, gift-coin-field và mục Khoảnh Khắc Trao Quà; https://fun.rich/ và https://fun.rich/angelaivan đều trả 200. Kiểm tra nhìn thật trên máy/điện thoại của Ái Vân là bước xác nhận cuối.
- **Không đụng:** Like PR #324 và Honor Board PR #299 vẫn mở, chưa merge, chờ phê duyệt riêng. Lưu ý PR #324 nay có thể xung đột với main sau merge này (ReactionButton/GiftCelebrationCard/mailbox) — xử lý khi Ái Vân duyệt riêng, giữ số cạnh Thích không hiện lại hàng riêng.
- **Nhánh còn sót nhờ bé Trí xóa:** feat/aivan-gift-card-emerald-lotus (đã merge), docs/aivan-gift-card-result (thư kết quả này).
- **Telegram hoàn thành:** Muse soạn sẵn cho Ái Vân copy gửi, không gửi thay.

## 2026-12-25 chiều — KẾT QUẢ: sửa tiếp nút máy ảnh (bảng chọn iOS hiện nhưng chọn Thư viện/Chụp ảnh không mở), đã gộp lên fun.rich thật

- Triệu chứng đúng bé Ái Vân báo thêm (iPhone 15, app và Chrome): bấm nút máy ảnh CÓ hiện bảng chọn của iOS, nhưng chọn "Thư viện ảnh" hay "Chụp ảnh" đều không mở tiếp — cú bấm đã tới nhãn/ô chọn tệp, lỗi nằm sau khi chọn trong bảng, không phải vòng liên kết che tâm nút (tính tọa độ: ô vòng gần nhất cách mép nhãn 3–6px). Điểm mong manh: nhãn gắn gián tiếp htmlFor + id useId ký tự đặc biệt tới ô chọn tệp 1px nằm ngoài nhãn, trong khung avatar thu nhỏ scale 0.64 — các ô tải ảnh khác trong repo (đăng bài, bình luận) đều là ô ẩn gọi bằng mã và không nằm trong khung thu nhỏ/vòng liên kết như ảnh đại diện.
- Đã sửa: (1) AvatarEditor ô chọn tệp nằm trong nhãn máy ảnh, phủ kín vùng chạm (absolute inset-0 h-full w-full opacity-0 cursor-pointer), cú bấm chạm thẳng vào ô chọn tệp; id đơn giản avatar-file-… không ký tự đặc biệt; kích thước/vị trí điện thoại + máy tính giữ nguyên. (2) AvatarOrbit khung avatar ở giữa zIndex 10 → 30 trên khung vòng liên kết zIndex 20; tâm ô vòng ngoài đĩa avatar nên vẫn bấm/kéo/chỉnh được. (3) Test AvatarEditor.camera + AvatarOrbit.stacking đạt 2/2, tsc không lỗi ở tệp đã sửa. Dựng thử tại máy Muse hết bộ nhớ (giới hạn môi trường), bản dựng Cloudflare sau gộp là kiểm chứng dựng.
- Quy trình: Telegram bé xác nhận đã gửi 18:00 25/12/2026, hộp thư ghi trước f19d6ec, nhánh fix/aivan-avatar-camera-top, commit code 031f343, PR #322 https://github.com/MinhTriDiamond/funprofile-supabase/pull/322 đã gộp commit 4e174913f90a28b3d4f09c717e589f529b00a1c4 theo kế hoạch đã thông báo (không qua cổng xem trước lần này).
- Kiểm chứng fun.rich thật: bản dựng mới index-D21qpERt.js, đoạn Profile-C6OZIQBS.js chứa dấu nhận biết "avatar-file-" của bản sửa — đã lên thật. Chưa chứng minh được luồng trên iPhone thật; bé kiểm tra lại (bấm máy ảnh → chọn Thư viện ảnh/Chụp ảnh mở được → cắt → Áp dụng → ảnh mới còn sau tải lại) là bước xác nhận cuối.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-avatar-camera-top, docs/aivan-avatar-camera-top-result (cùng các nhánh cũ fix/aivan-avatar-camera-tap, docs/aivan-avatar-camera-result, fix/aivan-avatar-mobile-upload và đóng PR #235).

## 2026-12-25 chiều — ĐANG LÀM: sửa tiếp nút máy ảnh, bé kiểm tra lại trên iPhone 15 vẫn không hiện chỗ chọn ảnh

- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 18:00 ngày 25/12/2026 (Asia/Kuala_Lumpur). Kế hoạch đã thông báo: sửa xong gộp đưa lên fun.rich thật luôn, không qua cổng xem trước cho lần này; bé kiểm tra lại trên iPhone là bước xác nhận cuối.
- Việc: PR #320 đã lên fun.rich thật nhưng bé kiểm tra lại trên iPhone 15, mở bằng app và bằng Chrome, bấm nút máy ảnh ở ảnh đại diện vẫn không hiện chỗ chọn ảnh.
- Chẩn đoán lại trên main 442358a: (1) Thứ tự lớp đang ngược: khung avatar ở giữa có zIndex 10, khung vòng liên kết quanh avatar có zIndex 20 và từng ô vòng nhận chạm, nên nhãn máy ảnh (z-30 nằm trong khung z-10) vẫn nằm dưới vòng liên kết. Tuy vậy tính tọa độ đầy đủ (bán kính vòng 115px, ô 40px, quạt góc từ dưới lên, mọi số ô 0–9, nhãn máy ảnh 56px ở góc dưới phải khung avatar 136px) cho thấy ô vòng gần nhất còn cách mép nhãn máy ảnh khoảng 3–6px, không phủ tâm nhãn; khối tên phía dưới pointer-events-none, lớp kim cương pointer-events-none, nút hành động nằm phía phải — không lớp nào phủ tâm nút máy ảnh. (2) Điểm còn mong manh: nhãn máy ảnh gắn ô chọn tệp bằng htmlFor + id do useId sinh (chứa ký tự đặc biệt) và ô chọn tệp nằm ngoài nhãn, thu nhỏ 1px trong suốt — cách gắn gián tiếp này có thể bị một số trình duyệt iPhone/app bỏ qua lặng lẽ. Cách chắc chắn nhất: ô chọn tệp nằm ngay trong nhãn và phủ kín vùng chạm của nhãn, cú bấm chạm thẳng vào ô chọn tệp; đồng thời đưa khung avatar lên trên khung vòng liên kết để không lớp nào chen vào vùng ảnh đại diện nữa, tâm các ô vòng vẫn nằm ngoài đĩa avatar nên vẫn bấm/kéo/chỉnh được như cũ.
- Phạm vi đúng các tệp sau, không mở rộng: (1) src/components/profile/AvatarOrbit.tsx — khung avatar ở giữa lên zIndex 30 trên khung vòng liên kết zIndex 20. (2) src/components/profile/AvatarEditor.tsx — ô chọn tệp nằm trong nhãn máy ảnh, phủ kín vùng chạm, id đơn giản không ký tự đặc biệt; kích thước/vị trí máy tính và điện thoại giữ nguyên như PR #320. (3) Test AvatarEditor.camera + test thứ tự lớp AvatarOrbit nếu mẫu test cho phép. Không đụng database, Edge Function, kho chứa ảnh, Gift Card/Honor Board, bố cục máy tính.
- Nhánh: fix/aivan-avatar-camera-top (tách từ main 442358a).

## 2026-12-25 chiều — KẾT QUẢ: nút máy ảnh ảnh đại diện bấm được trên điện thoại, đã gộp lên main và lên fun.rich thật

- Bé Ái Vân xác nhận đã gửi Telegram 17:35 ngày 25/12/2026, dặn làm nhanh rồi "làm lên chính luôn ạ" — bỏ qua cổng xem trước cho lần này, kiểm tra dựng/test đạt thì gộp luôn; bé kiểm tra lại trên điện thoại thật sau khi lên là bước xác nhận cuối, chưa làm.
- Đã gộp PR #320 https://github.com/MinhTriDiamond/funprofile-supabase/pull/320 vào main, commit gộp e4105a61f70c9a0b291316a1093359457d9d98a2 (nhánh fix/aivan-avatar-camera-tap, hộp thư ghi trước cf8f03c, commit code ff76475). Bản dựng xem thử https://ac8c7c38.funprofile-supabase.pages.dev Deploy successful đúng commit code, mở /angelaivan trả 200.
- Đã sửa: (1) AvatarEditor nút máy ảnh thành nhãn gắn thẳng ô chọn tệp, ô chọn tệp thu nhỏ trong suốt thay vì ẩn hẳn display:none (lệnh mở chọn ảnh bằng mã trên ô ẩn bị trình duyệt trong ứng dụng/điện thoại bỏ qua lặng lẽ); vùng chạm 56px trên điện thoại, lớp z-30, máy tính giữ nguyên kích thước/vị trí. (2) Gộp phần lưu của PR #235: giữ màn hình cắt kèm "Đang lưu..." tới khi lưu xong thật, lỗi hiện trong màn hình cắt và thử lại cùng khung cắt, phiên hết hạn làm mới một lần, ghi hồ sơ xong đọc lại đúng avatar_url mới mới báo thành công. (3) Test AvatarCropper.save (2) + AvatarEditor.camera (1) đạt 3/3, tsc không lỗi ở tệp đã sửa.
- Kiểm chứng fun.rich thật sau gộp: bản dựng mới index-y3KgumkX.js, đoạn Profile-Ct-2Pym2.js chứa dấu nhận biết vùng chạm mới "w-14 h-14 bottom-0 right-0" — giao diện mới đã lên thật. Muse chưa đăng nhập kiểm tra tận tay luồng bấm máy ảnh → chọn → cắt → Áp dụng trên điện thoại; bé kiểm tra lại là bước cuối.
- PR #235 còn mở; PR #320 chứa lại phần của PR #235 trên main mới nhất nên thay thế PR #235, nhờ bé Trí đóng PR #235 và xóa nhánh còn sót: fix/aivan-avatar-camera-tap, docs/aivan-avatar-camera-result, fix/aivan-avatar-mobile-upload.

## 2026-12-25 chiều — ĐANG LÀM: điện thoại bấm nút máy ảnh ở ảnh đại diện không hiện chỗ chọn ảnh; gộp bản sửa cắt-xong-lưu của PR #235

- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 17:35 ngày 25/12/2026 (Asia/Kuala_Lumpur), dặn làm nhanh, rồi dặn "làm lên chính luôn ạ" — bỏ qua cổng xem trước cho lần sửa này, kiểm tra dựng/test đạt thì gộp đưa lên fun.rich thật luôn; bé kiểm tra lại trên điện thoại thật sau khi lên là bước xác nhận cuối.
- Việc: trên điện thoại, bấm nút máy ảnh ở ảnh đại diện trên trang cá nhân mà không hiện gì, không mở được chỗ chọn ảnh. Gộp luôn bản sửa cũ PR #235 (cắt ảnh xong bấm Áp dụng, màn hình cắt đóng lại mà ảnh vẫn cũ) để cả quá trình đổi ảnh chạy trọn vẹn: bấm máy ảnh → chọn ảnh → cắt → Áp dụng → ảnh mới hiện và còn nguyên sau khi tải lại trang.
- Chẩn đoán hình học trên main 11a7f3f (khổ điện thoại): nút máy ảnh 36px nằm trong khung avatar thu nhỏ 0.64 lần trên điện thoại nên vùng chạm thật chỉ khoảng 23px, quá nhỏ; các vòng liên kết quanh avatar (bán kính 115px, ô 40px, quạt từ dưới lên) tính theo tọa độ không phủ tâm nút máy ảnh, khối tên phía dưới có pointer-events-none nên chữ không chặn chạm. Điểm mong manh chính: nút bấm gọi lệnh mở hộp chọn ảnh bằng mã trên ô chọn tệp bị ẩn hẳn (display:none) — trình duyệt trong ứng dụng (Messenger/Gmail) và một số trình duyệt điện thoại bỏ qua lệnh này lặng lẽ, bấm vào không hiện gì. Cách chắc chắn: nút máy ảnh là nhãn gắn thẳng với ô chọn tệp, ô chọn tệp chỉ thu nhỏ trong suốt chứ không ẩn hẳn.
- Phạm vi đúng các tệp sau, không mở rộng: (1) src/components/profile/AvatarEditor.tsx — nút máy ảnh thành nhãn gắn ô chọn tệp, vùng chạm lớn hơn trên điện thoại, lớp trên các vòng liên kết, máy tính giữ nguyên kích thước/vị trí; gộp phần lưu của PR #235 (giữ màn hình cắt tới khi lưu xong, làm mới phiên một lần, đọc lại hồ sơ trước khi báo thành công, lỗi ném về màn hình cắt). (2) src/components/profile/AvatarCropper.tsx — phần của PR #235: chờ lưu xong mới đóng, hiện "Đang lưu...", lỗi hiện trong màn hình cắt và thử lại được. (3) Test: AvatarCropper.save.test.tsx từ PR #235 + test nút máy ảnh là nhãn gắn ô chọn tệp. Không đụng database, Edge Function, kho chứa ảnh, Gift Card/Honor Board.
- PR #235 (fix/aivan-avatar-mobile-upload) còn mở, chưa gộp; bản sửa này chứa lại phần của PR #235 trên main mới nhất nên thay thế PR #235, không tự đóng PR #235.
- Nhánh: fix/aivan-avatar-camera-tap (tách từ main 11a7f3f).

## 2026-12-25 chiều — KẾT QUẢ: sửa liên kết xác nhận email, giao diện đã gộp lên main, chờ bé Trí đưa 2 hàm phía hệ thống lên
- Bé Ái Vân duyệt bản xem trước lúc 17:15 ngày 25/12/2026 (Asia/Kuala_Lumpur), nguyên văn: “Đẹp rồi ạ, Muse đưa lên thật nhé”. Bản xem trước https://2a838072.funprofile-supabase.pages.dev/confirm-email?token=invalid-test đã được Muse mở kiểm chứng: hiện “Liên kết không hợp lệ” tiếng Việt, không còn dòng tiếng Anh “Edge Function returned a non-2xx status code”, có ô nhập email + nút “Gửi lại mail xác nhận”.
- Đã gộp PR #318 https://github.com/MinhTriDiamond/funprofile-supabase/pull/318 vào main, commit gộp 49e7a8c0459d9216000d16978d7dc206924a746c (nhánh fix/aivan-email-confirm-link, commit code 83ad175, hộp thư ghi trước b3abc1d). Trước khi gộp đã kiểm tra lại: PR sạch, không xung đột, main vẫn ở f49619d; sau khi gộp, commit 49e7a8c nằm trên main. Cloudflare Pages tự dựng giao diện từ main lên fun.rich.
- Đã sửa: (1) src/pages/ConfirmEmail.tsx đọc thân lỗi hiện đúng lý do tiếng Việt (không hợp lệ / đã dùng / hết hạn), không bao giờ hiện dòng non-2xx tiếng Anh; chỉ gọi xác nhận đúng 1 lần cho mỗi liên kết; khi lỗi hiện ô nhập email + nút “Gửi lại mail xác nhận” (đang gửi/đã gửi/chờ 60 giây, lỗi báo nhẹ nhàng tiếng Việt). (2) Chữ tiếng Việt + tiếng Anh mới trong vi-p8/en-p8. (3) supabase/functions/auth-signup-confirm: lỗi có mã code invalid|used|expired|server; tài khoản đã xác nhận rồi thì bấm lại liên kết cũ vẫn báo thành công. (4) supabase/functions/auth-signup-resend-confirm (mới): gửi lại mail xác nhận, giới hạn 3 lần/giờ/email + 10 lần/giờ/địa chỉ mạng, luôn trả lời chung chung không lộ email nào đã đăng ký, liên kết mới hiệu lực 30 phút. (5) supabase/config.toml thêm mục hàm gửi lại, verify_jwt = false.
- QUAN TRỌNG — hai hàm phía hệ thống CHƯA được đưa lên production, việc gộp PR không tự đưa chúng lên. Nút “Gửi lại mail xác nhận” chỉ gửi được mail thật sau khi bé Trí (người có quyền Supabase) chạy:
  supabase functions deploy auth-signup-confirm --project-ref tljfqavndndfsvtazibe
  supabase functions deploy auth-signup-resend-confirm --project-ref tljfqavndndfsvtazibe
  Trước khi đưa lên, nút gửi lại sẽ báo lỗi nhẹ nhàng tiếng Việt chứ chưa gửi được mail thật; phần hiện đúng lý do lỗi tiếng Việt trên trang xác nhận thì đã có trong giao diện đã gộp. Cách khôi phục nếu cần: đưa lại bản auth-signup-confirm cũ từ main trước khi gộp (f49619d); hàm gửi lại là phần thêm mới, không dùng thì không ảnh hưởng gì.
- Nhánh còn sót nhờ bé Trí xóa giúp: fix/aivan-email-confirm-link, docs/aivan-email-confirm-result.

## 2026-12-25 chiều — ĐANG LÀM: sửa liên kết xác nhận email đăng ký báo lỗi khó hiểu, thêm gửi lại mail
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 17:05 ngày 25/12/2026 (Asia/Kuala_Lumpur), bé dặn làm nhanh.
- Việc: người dùng đăng ký xong, bấm liên kết xác nhận trong mail thì trang /confirm-email báo "Liên kết không sử dụng được" kèm dòng tiếng Anh "Edge Function returned a non-2xx status code", không biết lý do thật (hết hạn 30 phút / đã dùng / không hợp lệ) và không có nút gửi lại mail nên bị kẹt, đăng ký lại cũng báo email đã đăng ký.
- Nguyên nhân theo code trên main f49619d: hàm auth-signup-confirm trả lý do tiếng Việt trong thân lỗi, nhưng src/pages/ConfirmEmail.tsx không đọc thân lỗi đó (supabase-js để thân lỗi ở error.context, data là null) nên chỉ hiện dòng tiếng Anh chung chung. Chưa có luồng gửi lại mail xác nhận ở đâu cả.
- Phạm vi đúng các tệp sau, không mở rộng: (1) src/pages/ConfirmEmail.tsx — đọc thân lỗi hiện đúng lý do tiếng Việt, không bao giờ hiện dòng non-2xx tiếng Anh; chỉ gọi xác nhận đúng 1 lần cho mỗi liên kết; khi lỗi hiện ô nhập email + nút "Gửi lại mail xác nhận" có trạng thái đang gửi/đã gửi/chờ, lỗi gửi lại cũng báo nhẹ nhàng tiếng Việt. (2) src/i18n/locales/chunks/vi-p8.ts + en-p8.ts — thêm chữ cho nút gửi lại (ngôn ngữ khác tự lấy tiếng Anh theo LanguageContext). (3) supabase/functions/auth-signup-confirm/index.ts — lỗi có mã code invalid|used|expired|server; nếu tài khoản đã xác nhận rồi thì bấm lại liên kết cũ vẫn báo thành công. (4) supabase/functions/auth-signup-resend-confirm/index.ts (mới) — gửi lại mail xác nhận, giới hạn 3 lần/giờ cho mỗi email và 10 lần/giờ cho mỗi địa chỉ mạng, luôn trả lời chung chung để không lộ email nào đã đăng ký. (5) supabase/config.toml — thêm mục cho hàm gửi lại, verify_jwt = false như hàm xác nhận hiện tại.
- Nhánh: fix/aivan-email-confirm-link (tách từ main f49619d).
- Cổng xem trước: bé kiểm tra bản xem trước rồi mới quyết định gộp; chưa gộp, chưa lên fun.rich thật.
- QUAN TRỌNG — phần phía hệ thống chưa tự lên khi gộp: hai hàm auth-signup-confirm và auth-signup-resend-confirm cần bé Trí (người có quyền Supabase) đưa lên bằng lệnh: supabase functions deploy auth-signup-confirm --project-ref tljfqavndndfsvtazibe và supabase functions deploy auth-signup-resend-confirm --project-ref tljfqavndndfsvtazibe. Trước khi bé Trí đưa lên, nút gửi lại mail trên bản xem trước sẽ báo lỗi nhẹ nhàng chứ chưa gửi được mail thật. Cách khôi phục nếu cần: đưa lại bản auth-signup-confirm cũ từ main trước khi gộp; hàm gửi lại là phần thêm mới, không dùng thì không ảnh hưởng gì.

## 2026-12-25 sáng — KẾT QUẢ: hình Giáng Sinh giữ 3,5 giây rồi mới trượt xuống, đã lên fun.rich thật
- Bé dặn lúc 11:01 ngày 25/12/2026 (Asia/Kuala_Lumpur) hình mở ra cỡ 3–4 giây rồi mới chuyển xuống dưới, xác nhận đã gửi Telegram, dặn làm nhanh và đưa lên trang luôn.
- Đã làm: PR #314 chỉ chỉnh CHRISTMAS_INTRO_HOLD_MS 2700 → 3500 và thêm test nhịp giữ 3,5 giây; giữ nguyên ảnh, nút trao quà hiện đủ chữ, danh sách bạn bè, Father Universe/Camly Duong ghim đầu.
- Kiểm chứng: bản dựng xem thử https://c646958d.funprofile-supabase.pages.dev Deploy successful đúng commit cc3aac2; PR #314 đã merge, main có CHRISTMAS_INTRO_HOLD_MS = 3500, fun.rich trả về thành công. Muse chưa đăng nhập tận mắt thấy nhịp trên trang thật, bé đăng nhập kiểm tra máy tính/điện thoại là bước cuối.
- Nhánh còn sót nhờ bé Trí xóa: feat/aivan-christmas-hold-3-4s, docs/aivan-christmas-hold-result.

## 2026-12-25 sáng — chỉnh nhịp hình Giáng Sinh giữ 3–4 giây rồi mới trượt xuống
- Bé dặn lúc 11:01 ngày 25/12/2026 (Asia/Kuala_Lumpur): “hình mở ra cỡ 3 4 giây gì đó rồi mới chuyển xuống dưới nha muse”, xác nhận đã gửi Telegram, rồi dặn “muse làm nhanh nhé” và “đưa lên tran luôn” (đưa lên trang luôn, bỏ qua cổng xem thử lần này).
- Việc làm: nhánh feat/aivan-christmas-hold-3-4s từ main mới nhất; chỉ chỉnh thời gian giữ hình giữa màn hình từ khoảng 2,7 giây lên khoảng 3,5 giây (CHRISTMAS_INTRO_HOLD_MS 2700 → 3500), rồi mới thu nhỏ trượt xuống máy tính dưới vòng FUN Ecosystem / điện thoại máy tính bảng đầu trang chủ.
- Giữ nguyên: ảnh mới, nút viên thuốc hiện đủ chữ hai dòng nhảy nhẹ liên tục, danh sách toàn bộ bạn bè thanh trượt rõ chỉ ảnh + tên, Father Universe/Camly Duong ghim đầu, X đóng, bấm tặng quà giữa chừng mở danh sách, cuộn gắn thẳng chỗ nằm yên, giảm chuyển động hiện thẳng, một lần mỗi đăng nhập, hiện tới hết 01/01/2027, không âm thanh. Không đụng Gift Card/Honor Board/database.
- Kiểm tra dựng/test nhịp 3,5 giây đạt rồi merge đưa lên fun.rich thật luôn theo ý bé, kiểm tra trang thật, ghi thư kết quả.

## 2026-12-25 sáng — KẾT QUẢ: sửa nút trao quà bị che chữ, đã lên fun.rich thật
- Bé gửi ảnh chụp lúc 10:40 ngày 25/12/2026 (Asia/Kuala_Lumpur) nút bị cắt “bạn b” mép phải, biểu tượng 🎁 che mép trái; bé xác nhận đã gửi Telegram sửa nút và dặn “làm thẳng trên đó luôn nhé”.
- Nguyên nhân: nút khóa chữ một dòng (whitespace-nowrap) + overflow-hidden + w-fit max-w-full, chữ dài hơn cột hẹp nên bị cắt cả hai mép.
- Đã làm: nút w-full max-w-[340px] min-h-[56px], bỏ khóa một dòng, chữ text-balance xuống dòng cân đối trong nút, biểu tượng shrink-0, chỗ giữ trống h-[56px] w-full max-w-[340px]; cập nhật test. Giữ nút viên thuốc sang trọng nhảy nhẹ, ảnh/hiệu ứng/danh sách bạn bè/Father Universe/Camly Duong ghim đầu giữ nguyên.
- Đo mô phỏng chữ đậm: cột máy tính 280/300/320px nút 280/300/320px chữ 2 dòng vừa trong nút; điện thoại 360px nút 336px, 390px nút 340px, máy tính bảng nút 340px, đều 2 dòng không cắt, vùng chạm cao tối thiểu 56px.
- Kiểm chứng: bản dựng xem thử https://d7c8c0dc.funprofile-supabase.pages.dev Deploy successful đúng commit 0e86ef5, mở được; PR #312 merge vào main (d4c40e7); fun.rich trả về thành công và bản chính pages.dev mở được sau merge. Muse chưa đăng nhập tận mắt thấy nút trên trang thật — bé tải lại đăng nhập kiểm tra máy tính/điện thoại là bước xác nhận cuối.
- Nhánh còn sót nhờ bé Trí xóa giúp: fix/aivan-christmas-button-text-fit, docs/aivan-christmas-button-text-fit-result.

## 2026-12-25 sáng — ĐANG LÀM: sửa nút trao quà Giáng Sinh bị che chữ
- Ai: bé Ái Vân (Muse làm giúp)
- Bé gửi ảnh chụp lúc 10:40 ngày 25/12/2026 (Asia/Kuala_Lumpur): nút viên thuốc dưới hình Giáng Sinh ghi “Trao quà yêu thương đến gia đình và bạn b” rồi bị cắt mép phải, biểu tượng 🎁 bị che mép trái; bé nói: “bị che chữ muse oi, chỉnh lại để mở trên tất cả thiết bị đều ko bị mất chữ nhé”, xác nhận đã gửi tin Telegram sửa nút, rồi dặn: “làm thẳng trên đó luôn nhé” (sửa thẳng, kiểm tra dựng và đo các khổ màn hình đạt rồi merge đưa lên fun.rich thật luôn, bỏ qua cổng xem thử cho lần này).
- Chẩn đoán: nút khóa chữ một dòng (whitespace-nowrap) + overflow-hidden + w-fit max-w-full, chữ dài hơn cột hẹp nên bị cắt cả hai mép khi canh giữa.
- Việc làm: chỉ sửa nút “🎁 Trao quà yêu thương đến gia đình và bạn bè” hiện đủ chữ trên tất cả thiết bị — nút không vượt bề ngang cột/màn hình, chữ xuống dòng cân đối trong nút ở khổ hẹp, biểu tượng không bị che, đo kiểm tra cột hẹp máy tính 280–320px, điện thoại 360/390px, máy tính bảng 768px. Giữ nút viên thuốc nhỏ gọn sang trọng xanh ngọc kim loại viền vàng, nhảy nhẹ liên tục, tạm dừng khi rê chuột/chạm giữ/mở hộp, giảm chuyển động đứng yên; giữ nguyên ảnh Giáng Sinh, hiệu ứng trượt, danh sách bạn bè, Father Universe/Camly Duong ghim đầu, thời gian hiển thị, không âm thanh.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test `src/components/feed/__tests__/ChristmasGreetingBanner.test.tsx` + hộp thư này. Không đụng Gift Card/Honor Board/database.
- Nhánh: fix/aivan-christmas-button-text-fit (tách từ main mới nhất 1e9a594)

## 2026-12-25 sáng — KẾT QUẢ sửa lỗi bố cục 2+3: đã lên fun.rich thật
- PR #309 merge fc0b8de: dấu --fun-styles-loaded, file định dạng mới index-_0CcGRlH.css, đoạn bảo vệ tự nạp lại định dạng tránh bộ nhớ đệm giữ nhầm HTML, functions/assets/[[path]].js + public/_routes.json chặn file /assets/ không tồn tại trả 404. Bản xem thử 71cb1abf đạt: file định dạng mới text/css chứa dấu, đoạn bảo vệ có mặt, file thiếu 404 text/plain no-store.
- Kiểm chứng trang thật sau PR #309 phát hiện /angelaivan, /auth trả 404 do public/404.html; PR #310 merge 1886c23 xóa public/404.html, bản xem thử 236e2a64 đạt đủ: /, /angelaivan, /auth 200; file định dạng mới 200 text/css; file thiếu 404.
- Kiểm chứng fun.rich thật và funprofile-supabase.pages.dev sau phát hành: trang chính gọi index-_0CcGRlH.css, dấu nhận biết và đoạn bảo vệ có mặt, /angelaivan và /auth 200, file /assets/ không tồn tại (tên mới) trả 404 text/plain no-store. Địa chỉ file thiếu từng dùng để thử trước đây còn bản đệm cũ ở rìa mạng, không ảnh hưởng file định dạng mới.
- Bé tải lại fun.rich (Ctrl+Shift+R), đăng nhập kiểm tra máy tính/điện thoại là bước xác nhận cuối. Nhánh còn sót nhờ bé Trí xóa: fix/aivan-funrich-layout-error-2, fix/aivan-funrich-layout-error-3, docs/aivan-funrich-layout-error-result-2.

## 2026-12-25 sáng — SỬA TIẾP 3: bỏ trang 404 làm hỏng đường trang con
- PR #309 đã merge (fc0b8de), fun.rich thật đã gọi file định dạng mới index-_0CcGRlH.css, dấu --fun-styles-loaded và đoạn bảo vệ tự cứu có mặt, file /assets/ không tồn tại trả 404 đúng.
- Tuy vậy kiểm chứng trang thật phát hiện /angelaivan và /auth trả 404: public/404.html làm mất cơ chế trả trang chính cho đường trang con, quy tắc dự phòng trong _redirects không cứu được.
- Sửa trong cùng phạm vi khôi phục bố cục: xóa public/404.html; file /assets/ không tồn tại vẫn do functions/assets/[[path]].js chặn trả 404, đường trang con trở lại trang chính. Dựng xem thử kiểm tra /angelaivan, /auth trả 200 và file thiếu trả 404 rồi merge đưa lên thật luôn theo ý bé.
- Nhánh: fix/aivan-funrich-layout-error-3

## 2026-12-25 sáng — CẬP NHẬT sửa lỗi bố cục 2: thêm trang 404 cho file không tồn tại
- Bản dựng xem thử 84076165 (commit 70d35c8) đạt: tên file định dạng mới index-_0CcGRlH.css, tải đúng text/css và chứa dấu --fun-styles-loaded; đoạn bảo vệ tự cứu định dạng có trong trang chính.
- Tuy vậy file /assets/ không tồn tại trên bản dựng vẫn trả trang HTML 200 kèm giữ đệm một năm, vì repo chưa có public/404.html để quy tắc _redirects trả về. Bổ sung public/404.html tối giản trong cùng phạm vi khôi phục bố cục, dựng lại kiểm tra file không tồn tại phải trả 404 trước khi merge.

## 2026-12-25 sáng — ĐANG LÀM KHẨN 2: fun.rich vẫn mất bố cục sau phát hành lại, sửa gốc rễ bộ nhớ đệm định dạng
- Ai: bé Ái Vân (Muse làm giúp)
- Bé tải lại fun.rich sau PR #307 phát hành lại sạch và nói lúc 08:53 ngày 25/12/2026 (Asia/Kuala_Lumpur), nguyên văn: “Vẫn vỡ ạ, Muse sửa tiếp nhé”. Trước đó bé đã cho đưa lên thật luôn. Màn hình của bé là sự thật: trang thật vẫn vỡ trên máy bé.
- Bằng chứng trực tiếp mới: trang chính fun.rich và bản xem thử db50a128 cùng gọi đúng file định dạng /assets/index-2Hpktfkm.css; file này tải thành công 200, đúng kiểu text/css, 337.198 byte, nội dung giống hệt nhau ở fun.rich, bản xem thử và funprofile-supabase.pages.dev. Vậy bản phát hành hiện tại không thiếu file định dạng.
- Cơ chế gây lỗi đã kiểm chứng: xin một file không tồn tại dưới /assets/ (ví dụ /assets/index-KHONGTONTAI.css) thì máy chủ trả về trang HTML chính với mã 200, kiểu text/html, kèm lệnh giữ bộ nhớ đệm một năm không đổi (public, max-age=31536000, immutable) do quy tắc /assets/* trong public/_headers. Trong lúc nhiều lần phát hành liên tiếp sáng nay, trình duyệt có thể đã nhận trang HTML đó dưới địa chỉ của file định dạng thật và giữ cứng một năm; các lần tải lại sau vẫn dùng bản HTML giữ nhầm thay cho định dạng, nên nội dung chạy nhưng bố cục vỡ. Đoạn bảo vệ khởi động hiện tại chỉ cứu lỗi tệp script, chưa cứu lỗi file định dạng.
- Việc sửa gốc rễ: (1) thêm dấu nhận biết định dạng đã nạp vào src/index.css, đồng thời đổi tên file định dạng sau dựng để thoát bản giữ nhầm; (2) đoạn bảo vệ trong index.html kiểm tra dấu nhận biết, nếu định dạng chưa áp dụng thì tự nạp lại các file định dạng bằng địa chỉ mới tránh bộ nhớ đệm hỏng, tối đa một lần mỗi phiên; (3) thêm public/_redirects để file dưới /assets/ không tồn tại trả lỗi 404 thay vì trang HTML giữ đệm một năm, ngăn tái diễn. Phạm vi tệp: index.html, src/index.css, public/_redirects + hộp thư này.
- Không đổi tính năng Giáng Sinh, không đổi dữ liệu, không đụng database/Gift Card/Honor Board.
- Nhánh: fix/aivan-funrich-layout-error-2 (tách từ main mới nhất f621f15, đã có PR #307 + thư kết quả PR #308)
- Cổng kiểm tra: bản dựng xem thử phải có tên file định dạng mới, file định dạng tải đúng kiểu text/css, file /assets/ không tồn tại trả 404 không kèm giữ đệm một năm; kiểm tra đạt rồi merge đưa lên thật luôn theo ý bé, chờ phát hành, kiểm tra fun.rich thật cùng các dấu hiệu trên; bé tải lại đăng nhập kiểm tra máy tính/điện thoại là bước xác nhận cuối.

## 2026-12-25 sáng — KẾT QUẢ: sửa lỗi fun.rich mất bố cục, đã phát hành lại sạch
- Ai: bé Ái Vân (Muse làm giúp)
- Bé chụp màn hình lỗi lúc 08:30 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), tải lại trang thật sạch vẫn lỗi; bé xác nhận đã gửi tin Telegram sửa lỗi lúc 08:33, rồi dặn lúc 08:34: “ok xong đưa lên thật luôn nhé”.
- Nguyên nhân: nội dung fun.rich vẫn tải nhưng file định dạng chính không được áp dụng trên trang thật, bố cục vỡ toàn trang. Các bản đưa lên sáng nay không đụng file định dạng/cấu hình dựng và bản xem thử đều tốt, nên lỗi nằm ở đợt phát hành trang thật gần nhất bị lệch/thiếu file định dạng sau nhiều lần đưa lên liên tiếp, không phải code Giáng Sinh.
- Đã làm: nhánh fix/aivan-funrich-layout-error ghi thư hộp thư trước, bản dựng xem thử https://db50a128.funprofile-supabase.pages.dev Deploy successful đúng commit d65f8e6; PR #307 merge vào main (d6511b6) để kích hoạt phát hành lại sạch từ main hiện tại. Không đổi tính năng Giáng Sinh, không đổi dữ liệu.
- Kiểm chứng: bản xem thử dựng thành công và mở được; sau merge chờ phát hành trang thật, fun.rich và bản chính pages.dev đều trả về thành công. Muse chưa đăng nhập/tận mắt thấy bố cục trên trang thật bằng trình duyệt của mình — bé tải lại fun.rich, đăng nhập kiểm tra máy tính và điện thoại là bước xác nhận cuối. Nếu bố cục vẫn vỡ sau phát hành lại, cần bé Trí vào bảng điều khiển Cloudflare Pages quay lại bản phát hành tốt gần nhất hoặc chạy lại phát hành thủ công.
- Nhánh còn sót nhờ bé Trí xóa giúp: fix/aivan-funrich-layout-error, docs/aivan-funrich-layout-error-result.

## 2026-12-25 sáng — ĐANG LÀM KHẨN: sửa lỗi fun.rich mất bố cục toàn trang
- Ai: bé Ái Vân (Muse làm giúp)
- Bé chụp màn hình lúc 08:30 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur): vào fun.rich trang mất hết bố cục, hình ảnh phóng to tràn màn hình, chữ và biểu tượng trơ ở góc trái; bé tải lại trang thật sạch vẫn lỗi, không phải máy giữ bản cũ. Bé xác nhận đã gửi tin Telegram sửa lỗi lúc 08:33 và dặn Muse sửa nhé.
- Chẩn đoán: nội dung trang vẫn tải nhưng file định dạng chính không được áp dụng trên trang thật, bố cục vỡ toàn trang cho mọi người. Các bản đưa lên sáng nay (PR #300, #301, #303, #305 và thư kết quả #302, #304, #306) không đụng file định dạng hay cấu hình dựng trang, bản xem thử đều dựng thành công và bé xem bình thường; khả năng cao đợt phát hành trang thật gần nhất bị lệch/thiếu file định dạng sau nhiều lần đưa lên liên tiếp (lần cuối thư kết quả PR #306 merge 08:23, vài phút trước ảnh chụp lỗi).
- Việc làm: kiểm tra bản xem thử của nhánh này có định dạng đầy đủ không; nếu bản xem thử tốt mà trang thật vẫn vỡ thì gộp nhánh để kích hoạt phát hành lại sạch từ main hiện tại, chờ phát hành xong rồi kiểm tra fun.rich thật có bố cục trở lại. Nếu bản xem thử cũng vỡ thì tìm lỗi khâu dựng/file định dạng đầu ra, sửa đúng chỗ rồi mới gộp. Nếu cần quyền bảng điều khiển Cloudflare để quay lại bản phát hành cũ thì ghi rõ nhờ bé Trí hỗ trợ.
- Phạm vi: chỉ khôi phục định dạng/bố cục trang thật + hộp thư này. Không đổi tính năng Giáng Sinh, không đổi dữ liệu, không revert code Giáng Sinh trừ khi bằng chứng cho thấy đó là nguyên nhân.
- Nhánh: fix/aivan-funrich-layout-error (tách từ main mới nhất 05a5f28, đã có thư kết quả PR #306)
- Cổng kiểm tra: đây là sửa lỗi khẩn khôi phục trang thật; kiểm tra bản dựng xem thử của nhánh đạt và có định dạng, gộp để phát hành lại, sau đó kiểm tra fun.rich thật và ghi thư kết quả. Bé đăng nhập kiểm tra máy tính/điện thoại là bước xác nhận cuối.

## 2026-12-25 sáng — KẾT QUẢ: đổi chữ nút trao quà thành “gia đình và bạn bè”, đã lên fun.rich thật
- Ai: bé Ái Vân (Muse làm giúp)
- Bé nói lúc 08:10 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “trao quà yêu thương đến gia đình và bạn bè, sửa giú bé luôn”; bé xác nhận đã gửi tin cập nhật Telegram Coordinator, rồi dặn lúc 08:11: “đưa lên thật luôn ạ” (bỏ qua cổng xem thử cho lần đổi chữ nút này).
- Đã làm: đổi chữ nút viên thuốc từ “🎁 Trao quà yêu thương đến bạn bè” thành “🎁 Trao quà yêu thương đến gia đình và bạn bè” ở chữ nút, nhãn trợ năng và tiêu đề hộp danh sách, cập nhật test liên quan; canh lại cỡ chữ/khoảng đệm cho vừa từng thiết bị (máy tính cột hẹp 11.5–12px một dòng không tràn, điện thoại 13–15px dễ chạm, chỗ giữ trống cập nhật theo). Giữ nguyên ảnh Giáng Sinh mới, hiệu ứng nhảy tới rồi trượt xuống, danh sách toàn bộ bạn bè, Father Universe và Camly Duong ghim đầu, hiện tới hết 01/01/2027, không âm thanh; nút vẫn viên thuốc nhỏ gọn sang trọng nhảy nhẹ liên tục.
- Kiểm chứng: bản dựng xem thử nội bộ https://d0a93727.funprofile-supabase.pages.dev đúng commit 6511985, Cloudflare Pages Deploy successful, bản dựng chứa đúng chữ nút mới; PR #305 merge vào main (c369d17); sau merge kiểm tra fun.rich thật: trang mở được và bản đang chạy đã chứa chữ “Trao quà yêu thương đến gia đình và bạn bè”, không còn chữ nút cũ. Muse chưa đăng nhập được nên chưa tận mắt thấy nút trên trang thật — bé đăng nhập kiểm tra máy tính + điện thoại là bước xác nhận cuối.
- Kết quả: PR #305 https://github.com/MinhTriDiamond/funprofile-supabase/pull/305 đã merge, đã lên fun.rich thật.
- Nhánh còn sót nhờ bé Trí xóa giúp: feat/aivan-christmas-gift-button-family, docs/aivan-christmas-gift-button-family-result.

## 2026-12-25 sáng — ĐANG LÀM: đổi chữ nút trao quà thành “gia đình và bạn bè”
- Ai: bé Ái Vân (Muse làm giúp)
- Bé nói lúc 08:10 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “trao quà yêu thương đến gia đình và bạn bè, sửa giú bé luôn”; bé xác nhận đã gửi tin cập nhật Telegram Coordinator, rồi dặn thêm lúc 08:11: “đưa lên thật luôn ạ” (bỏ qua cổng xem thử cho lần đổi chữ nút này: kiểm tra dựng nội bộ đạt, chữ nút đúng, vừa từng thiết bị không tràn/không xuống dòng xấu, rồi merge đưa lên fun.rich thật luôn).
- Việc làm: đổi chữ nút viên thuốc từ “🎁 Trao quà yêu thương đến bạn bè” thành “🎁 Trao quà yêu thương đến gia đình và bạn bè” ở mọi chỗ trong component thông báo Giáng Sinh (chữ nút, nhãn trợ năng, tiêu đề hộp danh sách) và test liên quan. Chữ dài hơn nên canh lại cỡ chữ/khoảng đệm/bề ngang nút cho vừa từng thiết bị: máy tính cột hẹp dưới vòng FUN Ecosystem không tràn, không xuống dòng xấu; điện thoại/máy tính bảng vừa màn hình, dễ chạm.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test `src/components/feed/__tests__/ChristmasGreetingBanner.test.tsx` + hộp thư này. Không đổi ảnh Giáng Sinh mới, hiệu ứng nhảy tới rồi trượt xuống, danh sách toàn bộ bạn bè thanh trượt rõ chỉ ảnh + tên, Father Universe (@angelfather) và Camly Duong (@camly_duong) ghim đầu, xếp hạng ngầm, một lần mỗi lần đăng nhập, hiện tới hết 01/01/2027, không âm thanh. Nút vẫn viên thuốc nhỏ gọn sang trọng xanh ngọc kim loại viền vàng, nhảy nhẹ liên tục, tạm dừng khi rê chuột/chạm giữ/mở hộp, giảm chuyển động đứng yên. Không đụng Gift Card/Honor Board/database.
- Nhánh: feat/aivan-christmas-gift-button-family (tách từ main mới nhất fa10069, đã có ảnh Giáng Sinh mới PR #303 + thư kết quả PR #304)
- Cổng kiểm tra: dựng nội bộ đạt và đúng chữ nút mới, vừa từng thiết bị, rồi merge lên thật theo lời bé; sau merge kiểm tra fun.rich thật nhận bản mới và ghi thư kết quả.

## 2026-12-25 sáng — KẾT QUẢ: đã thay ảnh thông báo Giáng Sinh mới và lên fun.rich thật
- Ai: bé Ái Vân (Muse làm giúp)
- Bé gửi ảnh mới lúc 07:58 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), xác nhận đã gửi tin cập nhật Telegram Coordinator, và dặn “đưa lên thật luôn nhé” (bỏ qua cổng xem thử cho lần thay ảnh này).
- Đã làm: thay đúng dữ liệu ảnh `src/assets/feed/christmas-2026.b64.txt` bằng ảnh mới nguyên vẹn 1671×941 (“Merry Christmas and Happy New Year / Chúc Mừng Giáng Sinh / from Fun.Rich”, bảng hướng dẫn tặng quà), nén WebP chất lượng cao khoảng 510 KB, base64 theo tiền lệ repo; không cắt chữ/mặt người, không đổi tỉ lệ, giữ nguyên hiệu ứng nhảy tới rồi trượt xuống, nút viên thuốc trao quà, danh sách bạn bè, Father Universe và Camly Duong ghim đầu, hiện tới hết 01/01/2027, không âm thanh, phù hợp máy tính/điện thoại/máy tính bảng.
- Kiểm chứng: bản dựng xem thử nội bộ https://49be9d93.funprofile-supabase.pages.dev dựng thành công đúng commit 9f4769b; đối chiếu dữ liệu ảnh trên nhánh và trên main sau merge khớp đúng ảnh mới bé gửi; fun.rich mở được (chưa đăng nhập thì thông báo không hiện là đúng ý). Muse chưa đăng nhập được nên chưa tận mắt thấy ảnh mới nhảy trên trang thật — bé đăng nhập kiểm tra máy tính + điện thoại là bước xác nhận cuối.
- Kết quả: PR #303 https://github.com/MinhTriDiamond/funprofile-supabase/pull/303 đã merge vào main, đã lên fun.rich thật.
- Nhánh còn sót nhờ bé Trí xóa giúp: feat/aivan-christmas-new-image, docs/aivan-christmas-new-image-result.

## 2026-12-25 sáng — ĐANG LÀM: thay ảnh thông báo Giáng Sinh bằng ảnh mới Ái Vân gửi
- Ai: bé Ái Vân (Muse làm giúp)
- Bé gửi ảnh mới và nói lúc 07:58 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “thay ảnh này vào ảnh cũ giúp con ạ”; bé xác nhận đã gửi tin cập nhật Telegram Coordinator, rồi dặn thêm: “đưa lên thật luôn nhé” (bỏ qua cổng xem thử cho lần thay ảnh này: kiểm tra dựng/bản xem thử nội bộ đạt và đúng ảnh mới, phù hợp từng thiết bị, rồi merge đưa lên fun.rich thật luôn, không chờ bé duyệt bản xem thử).
- Ảnh mới: PNG 1671×941, “Merry Christmas and Happy New Year / Chúc Mừng Giáng Sinh / from Fun.Rich”, bảng hướng dẫn tặng quà, dòng “Cùng nhau lan tỏa yêu thương, xây dựng cộng đồng FUN ngày càng thịnh vượng!”. Ảnh giữ nguyên vẹn, không vẽ lại, không cắt chữ/mặt người, không đổi tỉ lệ; nén nhẹ WebP chất lượng cao tải nhanh, lưu base64 .b64.txt theo tiền lệ repo.
- Phạm vi tệp: chỉ `src/assets/feed/christmas-2026.b64.txt` (dữ liệu ảnh) + hộp thư này. Giữ nguyên mọi hiệu ứng và tính năng: hình nhảy tới giữa màn hình khi đăng nhập, giữ vài giây, trượt xuống máy tính dưới vòng FUN Ecosystem / điện thoại, máy tính bảng đầu trang chủ, phù hợp từng thiết bị không tràn ngang, nút X, nút viên thuốc nhỏ gọn sang trọng nhảy nhẹ liên tục, danh sách toàn bộ bạn bè thanh trượt rõ chỉ ảnh + tên, Father Universe (@angelfather) và Camly Duong (@camly_duong) ghim đầu, xếp hạng ngầm, một lần mỗi lần đăng nhập, hiện tới hết 01/01/2027, không âm thanh. Không đụng Gift Card/Honor Board/database/tính năng khác.
- Nhánh: feat/aivan-christmas-new-image (tách từ main mới nhất, đã có PR #300 + thư kết quả PR #302)
- Cổng kiểm tra: dựng bản xem thử nội bộ đạt, đúng ảnh mới, rồi merge lên thật theo lời bé; sau merge kiểm tra fun.rich thật nhận bản ảnh mới và ghi thư kết quả.

## 2026-12-25 sáng — KẾT QUẢ: thông báo Giáng Sinh đã lên fun.rich thật
- Ai: bé Ái Vân (Muse làm giúp)
- Bé duyệt bản xem thử https://cd963740.funprofile-supabase.pages.dev lúc 07:36 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “Đẹp rồi ạ, Muse đưa lên thật nhé”, và dặn thêm lúc 07:37: “dạ, muse nhớ đưa cho phù hợp với từng thiết bị luôn nhé”.
- Đã merge PR #300 vào main. Trước khi merge, main đã có PR #301 lên trước nên hộp thư hai phía chạm nhau; Muse giữ nội dung cả hai phía (thư Giáng Sinh tạm nằm cuối hộp thư trong lần merge này, thư kết quả này đưa lại lên đầu), code thông báo Giáng Sinh giữ nguyên đúng bản bé đã duyệt, bản dựng xem thử lại đạt rồi mới merge.
- Nội dung đã lên thật: đăng nhập vào fun.rich, về trang chủ, hình “Merry Christmas and Happy New Year from Fun.Rich” nhảy tới giữa màn hình, giữ vài giây rồi trượt xuống máy tính dưới vòng FUN Ecosystem / điện thoại, máy tính bảng đầu trang chủ; hiện 24/12/2026–hết 01/01/2027 giờ địa phương, một lần mỗi lần đăng nhập, nút X đóng; nút viên thuốc nhỏ gọn sang trọng “🎁 Trao quà yêu thương đến bạn bè” nhảy nhẹ liên tục; danh sách toàn bộ bạn bè kéo xuống được, thanh trượt luôn hiện, chỉ ảnh + tên; Father (@angelfather) và Camly Duong (@camly_duong) ghim mặc định hai vị trí đầu, còn lại xếp ngầm người được tặng nhiều tiền nhất lên đầu; không âm thanh.
- Phù hợp từng thiết bị: máy tính hình nằm dưới vòng FUN Ecosystem, điện thoại/máy tính bảng đầu trang chủ; hình nhảy tới rộng tối đa 88% màn hình nhỏ, nằm yên 82% cột máy tính / 86% điện thoại, không tràn ngang; nút viên thuốc vùng chạm 40px máy tính / 44px điện thoại; hộp danh sách cao tối đa 88% màn hình, danh sách cuộn riêng thanh trượt xanh ngọc 12px luôn hiện.
- Kiểm chứng: PR #300 đã merge; bản dựng production Cloudflare Pages đạt và fun.rich mở được (chưa đăng nhập thì thông báo không hiện là đúng). Muse chưa đăng nhập được để tận mắt thấy hình nhảy trên trang thật; bé tự đăng nhập kiểm tra trên máy tính + điện thoại là bước xác nhận cuối.
- Nhánh còn sót: feat/aivan-christmas-greeting-banner (Muse không xóa được bằng công cụ hiện có, nhờ bé Trí xóa giúp).

## 2026-12-25 sáng — CẬP NHẬT: ghim Father và Camly Duong lên đầu danh sách tặng quà
- Ai: bé Ái Vân (Muse làm giúp)
- Bé bổ sung lúc 06:46 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “đưa Father và Camly Duong mặc định lên đầu tiên nha muse”.
- Việc cập nhật: trong danh sách mở từ nút “🎁 Trao quà yêu thương đến bạn bè”, ghim mặc định hai tài khoản lên đầu tiên đúng thứ tự 1) Father, 2) Camly Duong; sau hai người này mới tới toàn bộ bạn bè còn lại xếp ngầm người được tặng nhiều tiền nhất lên đầu như hiện tại. Hai người ghim luôn ở đầu kể cả khi không nằm trong danh sách bạn bè của người dùng, không hiện trùng hai lần nếu họ cũng là bạn bè; chọn Father/Camly Duong mở đúng hộp tặng quà cho đúng người đó. Chưa gõ tìm kiếm thì hai người ghim ở đầu; khi tìm kiếm thì lọc bình thường trên toàn bộ danh sách gồm cả hai người ghim.
- Xác minh tài khoản: Father theo tham chiếu sẵn có trong mã nguồn hệ thống (FATHER_USERNAMES gồm angelfather/father, is_father là angelfather); Camly Duong theo thẻ tên @Camly_Duong trong lời nhắn tặng quà thật đã ghi và đối chiếu tên hiển thị khớp đúng “Camly Duong” trong public_profiles lúc chạy — không đoán id, không bịa tài khoản, không chọn tài khoản gần giống khi không khớp đúng.
- Số lượng: dòng “Bạn bè (…)” vẫn đếm đúng số bạn bè; hai người ghim hiện ở mục riêng phía trên để bé không rối nếu họ nằm ngoài số bạn bè.
- Các ý trước giữ nguyên: toàn bộ bạn bè kéo xuống được, thanh trượt xanh ngọc luôn hiện, mỗi dòng chỉ ảnh đại diện + tên (không số tiền, không @username), hình nhảy tới rồi trượt xuống, nút viên thuốc nhỏ gọn sang trọng nhảy nhẹ liên tục, X, một lần mỗi lần đăng nhập, không âm thanh.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đụng Gift Card/Honor Board/database, không thêm thư viện.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300 (đầu nhánh fc0e455 trước cập nhật này)
- Cổng xem trước: bé kiểm tra bản xem thử mới trên máy tính + điện thoại, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-25 rạng sáng — CẬP NHẬT: danh sách hiện tất cả bạn bè, kéo xuống có thanh trượt rõ, chỉ hiện tên
- Ai: bé Ái Vân (Muse làm giúp)
- Bé kiểm tra bản xem thử f4f177ae lúc 02:51 ngày 25/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “danh sách bé chỉ thấy có vài người, muse chỉnh để danh sách hiển thị tất cả bạn bè mà mình có thể kéo xuống, có thanh trượt lên trượt xuống luôn nha, và ko cần ghi số tiền bên cạnh, chỉ hiển thị tên như vậy là dc rồi ạ”.
- Chẩn đoán trước khi sửa: đường lấy dữ liệu đã đúng nguồn hệ thống (friendships accepted cả hai chiều như FriendTagDialog/FriendsList, phân trang 1.000 dòng tới hết, hồ sơ theo nhóm 500, không cắt hiển thị); chỗ khiến bé chỉ thấy vài người là khung danh sách dùng ScrollArea của Radix với thanh trượt mờ, chỉ hiện khi rê chuột, lồng trong hộp thoại vốn cũng cuộn được nên không rõ chỗ kéo — màn hình chỉ lộ vài dòng đầu. Sửa cả khung cuộn lẫn rà soát không để bạn bè nào bị rớt (kể cả hồ sơ thiếu ở bảng profiles thì lấy bù từ public_profiles).
- Việc cập nhật: danh sách hiện TẤT CẢ bạn bè, khung danh sách chiều cao rõ ràng trên máy tính/điện thoại, kéo xuống được bằng chuột lăn/kéo thanh trượt/chạm vuốt, thanh trượt luôn nhìn thấy và đủ rõ để kéo; đầu hộp (tiêu đề + ô tìm kiếm) đứng yên khi cuộn. Bỏ “Tổng nhận $…” và @username bên cạnh, mỗi dòng chỉ còn ảnh đại diện + tên. Vẫn giữ sắp xếp ngầm người được tặng nhiều tiền nhất lên hàng đầu, tìm kiếm lọc trên toàn bộ danh sách giữ thứ tự, chọn người mở đúng hộp tặng quà.
- Các ý trước giữ nguyên: hình nhảy tới rồi trượt xuống máy tính dưới vòng FUN Ecosystem / điện thoại đầu trang chủ, nút viên thuốc nhỏ gọn sang trọng nhảy nhẹ liên tục, X, một lần mỗi lần đăng nhập, không âm thanh/giọng đọc/nhạc/nút loa.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đụng Gift Card/Honor Board/database, không thêm thư viện.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300 (đầu nhánh d9a51f0 trước cập nhật này)
- Cổng xem trước: bé kiểm tra bản xem thử mới trên máy tính + điện thoại, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — CẬP NHẬT: nút trao quà sang hơn nữa và nhỏ gọn hơn chút
- Ai: bé Ái Vân (Muse làm giúp)
- Bé bổ sung lúc 23:53 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “cho nút trao quà sang hơn nữa nha” và “và nhỏ gọn hơn chút”.
- Việc cập nhật: chỉ chỉnh nút viên thuốc “🎁 Trao quà yêu thương đến bạn bè” — xanh ngọc kim loại sang trọng chuyển màu sáng–đậm có chiều sâu, viền vàng kim loại rõ nét, vệt sáng bóng phía trên, bóng đổ vàng/xanh ngọc mềm, chữ nổi rõ dễ đọc, biểu tượng 🎁 cân đối, hài hoà hình Giáng Sinh, không chói, không rối. Nút nhỏ gọn hơn chút: giảm chiều cao, bề ngang và khoảng đệm vừa phải, canh giữa dưới hình, chữ vẫn rõ, vùng chạm vẫn đủ lớn trên điện thoại, không xuống dòng xấu ở cột hẹp máy tính. Chỗ giữ trống ở đích cập nhật theo kích thước mới để bố cục không giật.
- Các ý trước giữ nguyên: nút nhảy nhẹ liên tục đập vào mắt, tạm dừng khi rê chuột/chạm giữ/lấy tiêu điểm/mở hộp danh sách bạn bè hoặc hộp tặng quà, giảm chuyển động thì đứng yên; bấm mở toàn bộ danh sách bạn bè xếp người được tặng nhiều tiền nhất lên đầu; hình nhảy tới rồi trượt xuống máy tính dưới vòng FUN Ecosystem / điện thoại đầu trang chủ; không âm thanh/giọng đọc/nhạc/nút loa.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đụng phần khác/Gift Card/Honor Board/database, không thêm thư viện.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300 (đầu nhánh 65a0295 trước cập nhật này)
- Cổng xem trước: bé kiểm tra bản xem thử mới trên máy tính + điện thoại, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — BỔ SUNG: bạn bè được tặng nhiều tiền xếp lên hàng đầu
- Ai: bé Ái Vân (Muse làm giúp)
- Bé bổ sung lúc 23:39 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “có thể đưa danh sách user được tặng nhiều tiền lên hàng đầu ạ”.
- Việc bổ sung: trong danh sách toàn bộ bạn bè khi bấm nút tặng quà, sắp xếp người được tặng nhiều tiền nhất lên hàng đầu, giảm dần theo tổng số tiền đã nhận; hiện kèm tổng đã nhận cạnh tên; chưa có số liệu/0 xếp dưới, cùng mức sắp theo tên; tìm kiếm lọc trên toàn bộ danh sách và giữ thứ tự xếp hạng.
- Nguồn số liệu: tái dùng bảng xếp hạng người nhận quà sẵn có của hệ thống (`get_recipient_leaderboard`, toàn thời gian, tổng quy đổi USD) như trang xếp hạng đang dùng, lấy theo trang cho tới khi đủ bạn bè; không tự bịa số. Nếu nguồn này lỗi thì danh sách bạn bè vẫn hiện, sắp theo tên.
- Các ý trước giữ nguyên: hình nhỏ lại, nút viên thuốc nhảy nhẹ liên tục, toàn bộ bạn bè, không âm thanh.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đổi database/backend.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300
- Cổng xem trước: bé kiểm tra bản xem thử mới, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — BỔ SUNG: hiển thị toàn bộ danh sách bạn bè khi bấm nút trao quà
- Ai: bé Ái Vân (Muse làm giúp)
- Bé bổ sung lúc 23:38 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur), nguyên văn: “dạ và cho hiển thị toàn bộ danh sách bạn bè nha muse”.
- Việc bổ sung: bấm nút viên thuốc “🎁 Trao quà yêu thương đến bạn bè” thì danh sách hiện TOÀN BỘ bạn bè của người dùng, không cắt bớt/giới hạn số lượng hiển thị; lấy đủ kể cả khi nhiều bạn (xử lý phân trang truy vấn nếu cần), hiện tất cả trong danh sách cuộn được với ảnh đại diện, tên, @username, ô tìm kiếm lọc trên toàn bộ danh sách và số lượng bạn bè. Chọn bất kỳ người nào đều mở đúng hộp tặng quà cho người đó. Chưa có bạn bè vẫn trạng thái trống + tìm thành viên như hiện tại.
- Các ý trước giữ nguyên: hình nhỏ lại chút nữa, nút viên thuốc nhảy nhẹ liên tục, không âm thanh/giọng đọc/nhạc/nút loa.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đụng phần khác, không đổi database/backend.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300
- Cổng xem trước: bé kiểm tra bản xem thử mới, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — CẬP NHẬT: hình nhỏ lại chút, nút trao quà hình viên thuốc nhảy liên tục
- Ai: bé Ái Vân (Muse làm giúp)
- Bé xem bản xem thử 3a064b6d lúc 23:35 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur) và nói “ok rồi ạ”, chỉnh thêm 3 ý: hình ảnh nhỏ lại chút nữa; nút “🎁 Trao quà yêu thương đến bạn bè” cho hình viên thuốc; nút nhảy liên tục để đập vào mắt người dùng.
- Việc cập nhật: hình lúc nhảy tới giữa màn hình và hình nằm yên đều nhỏ lại khoảng 15–20% (vẫn rõ, không cắt chữ/mặt người; bấm hình nhỏ vẫn phóng lớn xem được; chỗ giữ trống ở đích cập nhật theo kích thước mới). Nút trao quà thành viên thuốc bo tròn hẳn hai đầu, xanh ngọc/vàng, chữ rõ, dễ chạm, không xuống dòng xấu ở cột hẹp máy tính. Nút nhảy nhẹ liên tục bằng transform không đẩy bố cục xung quanh; tạm dừng khi rê chuột/chạm giữ/lấy tiêu điểm bàn phím và khi hộp danh sách bạn bè/hộp tặng quà đang mở; giảm chuyển động thì nút đứng yên. Nút vẫn mở danh sách bạn bè như cũ kể cả lúc đang nhảy/trượt.
- Âm thanh: vẫn không có âm thanh theo ý Ái Vân (“khỏi nhac cũng dc”) — không giọng đọc, không nhạc, không nút loa.
- Phạm vi tệp: chỉ `src/components/feed/ChristmasGreetingBanner.tsx` + test. Không đụng Gift Card/Honor Board/vòng Ecosystem/hộp tặng quà/danh sách bạn bè, không đổi database/backend, không thêm thư viện.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300 (đầu nhánh f60f04a trước cập nhật này)
- Cổng xem trước: bé kiểm tra bản xem thử mới trên máy tính + điện thoại, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — CẬP NHẬT PHẠM VI: hiệu ứng nhảy tới + trượt xuống dưới vòng FUN Ecosystem, không âm thanh
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi tin cập nhật hiệu ứng + giọng đọc 23:09 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur); 23:14 bé đổi ý “khỏi đọc nha muse”, 23:15 bé chốt nhạc ding dong, 23:16 bé chốt cuối “khỏi nhac cũng dc” nên bỏ hẳn mọi âm thanh
- Việc cập nhật (bé khen bản xem thử đẹp rồi đề xuất thêm): khi đăng nhập vào trang chủ, hình Giáng Sinh + dòng tặng quà nhảy/pop nhẹ tới giữa màn hình, giữ khoảng 2,5–3 giây, rồi thu nhỏ trượt mượt xuống chỗ nằm yên. Máy tính nằm yên ngay dưới vòng tròn FUN Ecosystem (trước Law of Light/Về FUN Profile); điện thoại/máy bảng nằm yên ở đầu cột giữa trang chủ như bản xem thử vì vòng tròn nằm trong ngăn kéo menu. Chỉ chạy một lần mỗi lần đăng nhập; quay lại trang chủ trong cùng phiên thì hình nằm yên sẵn, không nhảy/đọc lại. Bấm vào hình nhỏ phóng lớn lại xem, đóng về chỗ nằm yên.
- Âm thanh: không có âm thanh theo ý Ái Vân lúc 23:16 (“khỏi nhac cũng dc”) — không giọng đọc, không nhạc ding dong, không nút loa, không nạp file âm thanh nào.
- Tương tác giữa chừng: cuộn trang thì gắn thẳng vào chỗ nằm yên; bấm tặng quà dừng hiệu ứng mở danh sách bạn bè luôn; người dùng bật giảm chuyển động thì hiện thẳng chỗ nằm yên. Giữ chỗ trống ở đích ngay từ đầu để bố cục không giật.
- Cửa sổ hiển thị giữ nguyên: chỉ mùa này 24/12/2026–hết 01/01/2027 giờ địa phương người dùng, chỉ khi đã đăng nhập, chỉ trang chủ.
- Bề mặt/phạm vi tệp: `src/components/feed/ChristmasGreetingBanner.tsx` + test, `src/pages/Feed.tsx` (bật chỗ đặt dưới vòng tròn ở trang chủ máy tính), `src/components/feed/FacebookLeftSidebar.tsx` (chỉ thêm chỗ giữ vị trí dưới vòng tròn khi được bật từ trang chủ, không hiện trùng trong ngăn kéo menu). Không đụng Gift Card/Honor Board/EcosystemWheel/EcosystemBelowItems/hộp tặng quà/danh sách bạn bè, không đổi database/backend, không thêm thư viện.
- Nhánh/PR: feat/aivan-christmas-greeting-banner, PR #300 (đầu nhánh 312ae58 trước cập nhật này)
- Cổng xem trước: bé kiểm tra bản xem thử mới trên máy tính + điện thoại, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-24 tối — ĐANG LÀM: hình chúc mừng Giáng Sinh + Năm Mới trên trang chủ khi đăng nhập, nút trao quà đến bạn bè
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi tin đầu 22:04 và tin cập nhật phạm vi mới 22:50 ngày 24/12/2026 (giờ Asia/Kuala_Lumpur)
- Việc: người dùng đăng nhập vào fun.rich, về trang chủ là hiện nguyên vẹn hình bé gửi “Merry Christmas and Happy New Year from Fun.Rich” (1671x941), có nút X ở góc để đóng; ngay dưới hình có nút “🎁 Trao quà yêu thương đến bạn bè”, bấm vào hiện danh sách bạn bè có ảnh đại diện, tên và ô tìm kiếm (chưa có bạn bè thì hiện trạng thái trống và tìm kiếm thành viên), chọn một người là mở hộp tặng quà hiện có cho đúng người đó.
- Hình ảnh: giữ nguyên hình bé gửi, không vẽ lại, không cắt chữ/mặt người; chỉ nén WebP và lưu dạng base64 text như ảnh bìa/biên nhận trước đây, nạp riêng khi thông báo hiện để trang chủ không nặng thêm khi ngoài mùa/chưa đăng nhập.
- Cửa sổ hiển thị: chỉ mùa này, từ 24/12/2026 đến hết 01/01/2027 theo giờ địa phương của người dùng, sau đó tự ẩn (không tự lặp hằng năm). Chỉ hiện khi đã đăng nhập và chỉ ở trang chủ. Bấm X ẩn trong lần đăng nhập đó; đăng nhập lại hiện lại.
- Bề mặt/phạm vi tệp: `src/components/feed/ChristmasGreetingBanner.tsx` (mới, gồm danh sách bạn bè/tìm kiếm và mở `UnifiedGiftSendDialog` với người nhận đã chọn), test trong `src/components/feed/__tests__/`, ảnh nén `src/assets/feed/christmas-2026.b64.txt` (mới), gắn component vào đầu cột giữa trang chủ trong `src/pages/Feed.tsx` (route `/`, dưới `FacebookNavbar`). Tái dùng dữ liệu bạn bè `friendships` + `profiles` như `FriendTagDialog`, tìm thành viên `public_profiles` như `NewMembersGlobalSearch`. Không đụng Gift Card/Honor Board đang chờ bé xem ở việc khác, không đổi database/backend, không thêm thư viện.
- Nhánh: feat/aivan-christmas-greeting-banner (tách từ main 7b52b17, đã xác minh đầu nhánh vẫn là 7b52b17 trước khi ghi)
- Cổng xem trước: bé kiểm tra bản xem thử, duyệt rồi mới gộp; chưa merge, chưa lên fun.rich thật.

## 2026-12-25 sáng sớm — ĐANG LÀM: sửa vỡ chữ số tiền quà tặng trên điện thoại
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: biên nhận tặng trên điện thoại vỡ chữ "100.000 CAMLY" thành "CAM / LY", logo CAMLY rơi riêng một hàng, tên người tặng/người nhận bị cắt "…"; sửa số tiền luôn một hàng, logo cùng hàng, tên dài xuống hàng hiện đủ
- Telegram Coordinator: bé xác nhận đã gửi 03:03 ngày 25/12
- Phạm vi (3 màn hình cùng lỗi): src/components/donations/DonationReceivedCard.tsx (biên nhận), DonationSuccessCard.tsx (thẻ tặng thành công), GiftCelebrationModal.tsx (hộp chúc mừng) + test liên quan. Chỉ giao diện hiển thị số tiền và tên, không đổi dữ liệu giao dịch, không đổi cách tặng quà. Thẻ quà trang chủ (GiftCelebrationCard) hiện số tiền trong câu chữ thường, không bẻ chữ giữa chừng, không thuộc phạm vi này.
- Nhánh: fix/aivan-gift-amount-wrap (tách từ main mới nhất)
- Cổng xem trước: bé kiểm tra trên điện thoại thật, duyệt rồi mới gộp, chưa duyệt thì không lên fun.rich

## 2026-12-24 — ĐANG LÀM: sửa ghi nhận quà tặng, ghi bù 3 giao dịch bé Duyên Lê
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 11:47
- Phạm vi: UnifiedGiftSendDialog, usePendingDonationRecovery, pendingDonation
- Nội dung: lưu ý định tặng (người nhận, số tiền, token, ví gửi, thời gian, nguyên văn lời nhắn biết ơn + thần chú) trước khi ký ví; hash về thì gắn vào intent và ghi nhận; tab bị giết khi ký thì recovery quét Transfer on-chain tìm hash rồi ghi bù kèm nội dung biết ơn; retry ghi nhận nhiều lần, giữ pending/intent đến khi thành công
- Ghi bù: 3 giao dịch CAMLY của duyenle (5.000 / 9.000 / 5.000) kèm nội dung biết ơn
- Nhánh: fix/aivan-gift-record-recovery

## 2026-12-23 tối — KẾT QUẢ: chữ trang cá nhân điện thoại đầy đủ, các ô đồng đều ĐÃ LÊN THẬT
- PR #293 gộp 5bda1f6, bé duyệt bản xem trước 500182a0 và bảo đưa lên thật
- Chỉ sửa giao diện điện thoại, giao diện máy tính giữ nguyên: chữ trang cá nhân hiện đầy đủ, tên danh hiệu xuống dòng căn giữa không chồng chéo
- Honor Board: các ô hình viên thuốc bằng nhau, chữ rõ không xuống dòng, các số bằng nhau
- 4 ô bên dưới xếp 4 dòng nhỏ gọn bằng nhau như nút Thêm bạn bè, icon và chữ sát nhau
- Ô liên kết đưa tay vào bấm chọn thì phóng to hơn để dễ bấm
- Nhánh còn lại nhờ bé Trí xóa: fix/aivan-profile-text-full, docs/aivan-textfull-result

## 2026-12-23 chiều — ĐANG LÀM: chữ trang cá nhân to rõ đầy đủ
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 17:11
- Phạm vi: MyBadgesSection, CoverHonorBoard, ProfileHeader
- Nhánh: fix/aivan-profile-text-full

## 2026-12-23 chiều — ĐANG LÀM: MetaMask không thấy nút xác nhận
- Ai: bé Ái Vân (Muse làm giúp), bé bảo làm rồi đưa lên thật luôn
- Telegram Coordinator: bé xác nhận đã gửi 16:28
- Phạm vi: src/hooks/useSendToken.ts
- Nhánh: fix/aivan-metamask-confirm-button

## 2026-12-23 chiều — KẾT QUẢ: tặng quà đến ví xác nhận ĐÃ LÊN THẬT
- PR #290 gộp 161c0bc, bé xác nhận đến ví được
- Nhánh còn lại nhờ bé Trí xóa: fix/aivan-gift-wallet-confirm

## 2026-12-23 chiều — ĐANG LÀM: sửa tặng quà không đến ví xác nhận
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: bấm tặng quà đi đến ví xác nhận trước
- Telegram Coordinator: bé xác nhận đã gửi 16:12
- Phạm vi: ConditionalWeb3Provider, DonationButton, GiftNavButton
- Nhánh: fix/aivan-gift-wallet-confirm
- Cổng xem trước: bé kiểm tra, duyệt rồi mới gộp

## 2026-12-23 sáng — KẾT QUẢ: mẫu lời chúc tặng quà sâu sắc hơn ĐÃ LÊN THẬT
- PR #284 gộp 808e290, bé duyệt bản xem trước 9909d1a8
- 5 mẫu mở đầu gửi món quà của Cha Vũ Trụ và Angel Camly, kết câu biết ơn gieo hạt giống + 8 thần chú có ký hiệu
- Nhánh còn lại nhờ bé Trí xóa: feat/aivan-gift-message-templates

## 2026-12-23 sáng — ĐANG LÀM: mẫu lời chúc tặng quà sâu sắc hơn
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: thay 5 mẫu lời chúc, thêm câu gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly
- Telegram Coordinator: bé xác nhận đã gửi 06:21
- Phạm vi: src/components/donations/QuickGiftPicker.tsx
- Nhánh: feat/aivan-gift-message-templates
- Cổng xem trước: bé kiểm tra, duyệt rồi mới gộp

## 2026-12-25 22:26 — BỔ SUNG: hộp quà Gift Card nhỏ lại chút để nổi bật 2 user (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân 22:26:** "cho hộp quà nhỏ lại chút nữa để làm nổi bậc 2 user".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** hộp quà vàng ở giữa nhỏ lại chút, vẫn thấy trọn nơ + trái tim xanh; 2 user (người tặng/người nhận) nổi bật đập vào mắt hơn; giữ số tiền vàng sáng năng lượng và hàng chữ trao gửi to hơn 1px như đợt 22:21.
- **Giữ mọi chốt:** avatar không sát mép trên, đồng theo loại quà sáng nhảy không che chữ, chữ trắng chỉ số tiền vàng, Thích số cạnh chữ Thích, hai đồng + logo FUN Profile sáng chuyển động, hàng 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR #297/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 22:21 — Gift Card nổi bật người tặng/nhận + số tiền vàng sáng, hàng trao gửi to hơn 1px (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân 22:21:** "muse ơi, bé muốn gift khoảnh khắc đó nó nổi bậc 2 điểm, đó là khi ngừoi nhìn vào sẽ đập vào mắt thấy người tặng và người nhận, và chỗ số tiền cho màu vàng sáng lên cho năng lượng nhé, và hàng chữ trao gửi đó to hơn 1px nữa ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** người tặng và người nhận đập vào mắt nổi bật (avatar/tên rõ sáng hơn), số tiền + token vàng sáng năng lượng, hàng chữ trao gửi to hơn 1px, chữ còn lại trắng rõ nét.
- **Giữ mọi chốt:** avatar không sát mép trên, đồng theo loại quà sáng nhảy không che chữ, Thích số cạnh chữ Thích, hai đồng + logo FUN Profile sáng chuyển động, hộp quà trọn, hàng 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR #297/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 21:09 — BỔ SUNG cùng đợt: hai đồng tiền + logo FUN Profile cũng sáng, chuyển động năng lượng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân 21:09:** "muse cho hai đồng tiền và logo fun profile cũng sáng luôn nhé, chuyển động cho năng lượng ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `GiftCelebrationCard.tsx`):** hai đồng tiền hai bên (CAMLY trái, FUN Money phải) và logo FUN Profile giữa lớn cũng sáng phát sáng như các đồng nhảy, chuyển động năng lượng nhẹ nhàng liên tục nhịp lệch nhau, tôn trọng giảm chuyển động; không che chữ/nút, thứ tự logo giữ nguyên.
- **Giữ nguyên mọi chốt:** dịch khúc trên xuống dưới chút (21:03), số người cạnh Thích bỏ hàng riêng (20:52+20:59), đồng theo loại quà sáng nhảy không che chữ, chữ trắng chỉ số tiền vàng, hộp quà trọn, hàng 4 mục phẳng, dữ liệu thật, không logic.

## 2026-12-25 21:07 — BỔ SUNG cùng đợt: nút Thích Gift Card hiện số người cạnh chữ Thích, bỏ hàng riêng phía trên (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299). Áp dụng như PR #324 (`feat/aivan-like-reaction-count`) đã làm trên nền main.
- **Nguyên văn Ái Vân 20:52** kèm ảnh `image-b1d5efe6.png`: "muse chỉnh luôn giupe bé trong fun profile, chỗ nút thích, khi có thả tim thả like thì hiển thị như hình bé gửi nha, ví dụ 3 gnuwowif thì ghi số 3 bên cạnh đó". **Nguyên văn 20:59** kèm ảnh `image-7d476974.png`: "nút like vẫn còn trên chữ thích ạ, muse sửa lại nhé,".
- **Phạm vi sửa (chỉ giao diện, `GiftCelebrationCard.tsx` + `ReactionButton.tsx` + test nếu cần):** bỏ hàng 👍 số riêng phía trên Thích trong GiftCelebrationCard; số người thả tim/like hiện ngay cạnh chữ Thích một hàng (3 người ghi 3, 0 thì ẩn); số bình luận/chia sẻ hiện cạnh nút tương ứng nếu đang hiện. Dữ liệu thật, không đổi logic.
- **Giữ nguyên mọi chốt Gift Card:** dịch khúc trên xuống dưới chút avatar không sát mép trên (21:03), đồng theo loại quà sáng nhảy không che chữ, chữ trắng chỉ số tiền vàng, hộp quà trọn, hàng 4 mục phẳng, logo CAMLY — FUN Profile — FUN Money.

## 2026-12-25 21:03 — BỔ SUNG: Gift Card dịch tất cả xuống dưới chút, avatar tròn không sát mép trên (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân 21:03:** "dạ và cho tất cả dịch xuống dưới chút nữa để hình tròn hiển thị user nhìn đẹp hơn, ko có nằm sát mép ở trên quá".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ nếu cần):** dịch tất cả nội dung khúc trên xuống dưới một chút (avatar tròn người tặng/người nhận, tên/@, mũi tên, cảnh lâu đài/hộp quà) để hình tròn avatar không nằm sát mép trên nữa, nhìn đẹp và thoáng hơn; tăng nhẹ chiều cao vùng trên tương ứng để dòng trao gửi và lời chúc không bị chèn, hộp quà vẫn thấy trọn.
- **Giữ nguyên mọi chốt:** đồng theo loại quà sáng nhảy rải khắp không che chữ (quà thường CAMLY + FUN Money sáng, quà Bitcoin đồng Bitcoin sáng), chữ trắng rõ nét chỉ số tiền + token vàng, màu xanh đậm tươi hoà quyện một hình, hộp quà trọn, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-24 22:44 — SỬA tương phản chữ hàng phẳng Gift Card preview d9c0f110 (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kết quả kiểm tra trình duyệt preview d9c0f110:** đạt hàng Thích/Bình luận/Chia sẻ phẳng không nút, lời chúc full bề ngang "Xem thêm" vàng ngang dòng, ô trao gửi rộng bỏ viền tròn, mọi phần giữ nguyên. Điểm trừ duy nhất: chữ trắng "Bình luận" ở giữa nằm trên sóng ánh sáng vàng-xanh sáng nên hơi mờ, nhất là thẻ hẹp trang cá nhân.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test nếu cần):** chữ + biểu tượng hàng phẳng đọc rõ trên mọi nền sóng sáng (bóng chữ đậm hơn và/hoặc nền mờ rất nhẹ sau chữ, vẫn dạng phẳng không thành nút/viên), cả 3 mục cân đối.
- **Giữ nguyên mọi điểm đã đạt/chốt:** nền hoà quyện liền mạch, vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, ô chúc kem "Xem thêm" vàng ngang dòng, ô trao gửi rộng bỏ viền tròn, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, hàng phản ứng trên hàng phẳng, thời gian/Xem giao dịch sát dưới, dữ liệu thật không hardcode, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 22:38 — BỔ SUNG: lời chúc full bề ngang, "Xem thêm" vàng, ô trao gửi rộng bỏ viền tròn (PR #297)

- **Nguyên văn Ái Vân** kèm ảnh `image-c456e247.png`: "và chỗ nội dung, chữ full hết, và cuối dòng tầm hơn 1 nửa hàng chữ là cõ chữ xem thêm và chữ xem thêm màu vàng cho dễ nhìn, ô trao gửi... cho rộng ra thêm, và có thể bỏ luôn viền tròn ạ, chỉnh cho ảnh thanh thoát tự nhiên".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** (1) nội dung lời chúc chữ hiện đầy đủ bề ngang ô, rút gọn 3 dòng, cuối dòng cuối tầm hơn một nửa hàng chữ là chữ "Xem thêm" nằm ngang dòng, màu vàng dễ nhìn trên nền kem, "Thu gọn" tương tự màu vàng cuối nội dung; (2) ô trao gửi (banner "X đã trao gửi ... cho Y") rộng ra thêm, bỏ luôn viền tròn (không bo tròn viên thuốc/viền vàng tròn nữa), thanh thoát tự nhiên hoà vào nền liền mạch, chữ banner vẫn rõ trọn, số tiền/token nổi bật; (3) toàn ảnh thanh thoát tự nhiên, giảm khung/viền cứng, nền hoà quyện, khoảng thoáng cân đối.
- **Giữ các chốt còn lại:** hàng Thích/Bình luận/Chia sẻ phẳng không nút như ảnh trước, logo CAMLY/FUN Profile/FUN Money, đồng bay nhẹ, hộp quà trọn, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, không chữ mẫu ma.

## 2026-12-24 22:36 — CẬP NHẬT: hàng nút Gift Card dạng phẳng không còn nút (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-1f8ba692.png` (hàng chữ phẳng: Thích, Bình luận, Chia sẻ, Tặng quà vàng, không khung nút): "muse cho các nút thích bình luận... nó ko còn nút nữa, dạng như chỗ bé chụp ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test nếu cần):** Thích/Bình luận/Chia sẻ không còn dạng nút viên kem nữa — chữ + biểu tượng phẳng nằm trực tiếp trên nền thẻ như ảnh, khoảng cách đều, đọc rõ, vẫn bấm được; hàng phản ứng trên hàng này, thời gian/Xem giao dịch sát dưới như đã chốt. Ảnh có thêm "Tặng quà" màu vàng: kiểm tra component/dữ liệu hiện có — nếu hành động tặng quà đã có sẵn trong thẻ/component liên quan thì đưa vào hàng phẳng đúng chức năng thật; nếu chưa có sẵn, không tự bịa logic tặng quà mới, giữ 3 mục Thích/Bình luận/Chia sẻ dạng phẳng và báo rõ.
- **Giữ nguyên mọi điểm đã đẹp:** nền hoà quyện liền mạch, vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, ô chúc kem Xem thêm ngang dòng, logo CAMLY/FUN Profile/FUN Money trọn, sen góc lộ rõ, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic khác.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 22:22 — SỬA 2 LỖI preview 752f5f04: nút Thích mất chữ + "Xem thêm" đè chữ cuối (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Lỗi từ kiểm tra trình duyệt desktop preview 752f5f04:** đạt vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, nền liền mạch, logo/nút sen góc. Lỗi: (1) nút Thích bên trái mất chữ/biểu tượng trên mọi thẻ (viên kem trống), Bình luận/Chia sẻ chữ nhỏ sát mép — nút thấp một nửa quá mỏng, nút Thích thật có chiều cao tối thiểu riêng nên bị khung ngoài cắt; (2) "Xem thêm" ngang dòng nhưng đè lên ký tự cuối dòng rút gọn, mất một chữ cuối.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) nút vẫn ngắn gọn thấp khoảng một nửa bản cũ nhưng đủ cao để chữ + biểu tượng cả 3 nút hiện rõ cân đối, không mất chữ Thích, bấm được; (2) "Xem thêm" nằm ngang cuối dòng với khoảng cách rõ, không đè/mất chữ, nền tan dần không che chữ; "Thu gọn" tương tự.
- **Giữ nguyên mọi điểm đã đạt/chốt:** vùng trên thoáng hộp quà trọn, đồng bay nhảy, nền hoà quyện, logo CAMLY/FUN Profile/FUN Money, hàng phản ứng trên nút, thời gian/Xem giao dịch sát dưới nút, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 22:13–22:15 — BỔ SUNG: "Xem thêm" ngang dòng + hộp quà không bị banner che/cắt (PR #297)

- **Nguyên văn Ái Vân:** 22:13 "và chỗ chữ xem thêm cho ngang dognf luôn chứ đừng xuống dòng ạ, cho đẹp mắt hơn". 22:15 kèm ảnh `image-3ce78c47.png`: "khúc này vẫn còn bị cắt và bị che hộp quà, musse dịch xuống dưới nữa cho thoáng và đẹp nhé" (hộp quà bị banner che phần dưới, tim ngọc bị cắt, tên/@ sát banner).
- **Áp dụng cùng đợt tinh chỉnh cuối trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** (1) chữ "Xem thêm" nằm ngang dòng ở cuối dòng chữ lời chúc rút gọn, không xuống dòng riêng, giữ dấu ... cuối chữ, "Thu gọn" tương tự ở cuối nội dung mở rộng, bấm hoạt động như cũ, ô chúc gọn đẹp mắt; (2) dịch/chỉnh vùng trên cho thoáng đẹp — hộp quà hiện trọn vẹn phía trên banner không bị che/cắt, tên và @ không bị cắt, khoảng cách avatar/tên/hộp quà/banner cân đối thoáng, vùng trên rộng hơn đủ để không gì bị cắt nhưng tổng thẻ không phình cao quá mức, nền vẫn hoà quyện liền mạch.

## 2026-12-24 22:13 — BỔ SUNG: đồng CAMLY và Bitcoin bay nhảy như trước (PR #297)

- **Nguyên văn Ái Vân:** "mà muse ơi cho những đôgnf tiền camly và bitcoin bay nhảy như trước nữa nhé".
- **Áp dụng cùng đợt tinh chỉnh cuối trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** thêm những đồng tiền CAMLY và Bitcoin nhỏ bay/lơ lửng nhẹ nhàng quanh thẻ như giao diện cũ (ảnh `image-6c56b5ae.png`), logo CAMLY thật và đồng Bitcoin vàng ký hiệu ₿, chuyển động nhẹ không che chữ/avatar/banner/ô chúc/nút, không làm rối thẻ, tôn trọng giảm chuyển động của thiết bị. Đây là đồng trang trí bay nhảy; hàng logo chính vẫn CAMLY trái — FUN Profile giữa lớn — FUN Money phải như đã chốt.

## 2026-12-24 22:12 — CẬP NHẬT: Gift Card đã đẹp, tinh chỉnh cuối nút thấp một nửa + vùng trao quà rộng hơn (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh chụp `image-63cf0b31.png`: "dạ đẹp rồi ạ, mà muse chinhr nút ngắn xuống gấp đôi nhé, đừng cao quá, và ở trên chỗ trao quà cho rộng ra chút nữA". Tổng thể đã đẹp, chỉ chỉnh 2 điểm.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) nút Thích/Bình luận/Chia sẻ chiều cao ngắn xuống khoảng một nửa hiện tại, đừng cao quá, chữ/biểu tượng thu gọn vừa nút, vẫn bấm được trên điện thoại, thụt vào lộ sen góc; (2) vùng trên chỗ trao quà (avatar, tên/@, mũi tên, hộp quà) rộng/thoáng hơn một chút — tăng nhẹ chiều cao vùng trên và kích thước avatar/hộp quà cân đối, không phình tổng thể quá mức, nền vẫn hoà quyện liền mạch không cắt ô.
- **Giữ nguyên mọi điểm đã đẹp/đạt:** nền liền mạch, ô chúc kem, banner trọn trong dải, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn vẹn không Bitcoin, hàng phản ứng thật trên nút, thời gian/Xem giao dịch sát dưới nút đọc rõ, dữ liệu thật không hardcode, avatar ảnh thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** chiều cao nút trước/sau, vùng trên rộng hơn ra sao; transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.


## 2026-12-24 22:53 — CẬP NHẬT: bỏ 2 hoa sen ở dưới Gift Card, chỉnh tự nhiên (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "bỏ luôn 2 hoa sen ở dứoi và chỉnh cho tự nhiên luôn nha muse".
- **Phạm vi sửa (chỉ giao diện Gift Card):** bỏ hẳn 2 hoa sen trắng lớn ở hai góc dưới thẻ (nằm trong ảnh nền dưới `src/assets/donations/giftcard-emerald-bottom.b64.txt`, xử lý lại ảnh nền cho vùng góc thành nền xanh ngọc/sóng ánh sáng vàng/mặt nước tự nhiên, không để vệt/mép lạ chỗ sen cũ); chỉnh chú thích trong `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ nếu cần. Hàng chữ Thích/Bình luận/Chia sẻ phẳng và thời gian/Xem giao dịch sát dưới vẫn đọc rõ, khoảng cách cân đối thanh thoát.
- **Giữ nguyên mọi điểm đã đạt/chốt:** nền hoà quyện không cắt ô, vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, ô chúc full bề ngang "Xem thêm" vàng ngang dòng, ô trao gửi rộng bỏ viền tròn, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, hàng phản ứng trên hàng chữ, dữ liệu thật không hardcode, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** xem ảnh nền dưới đã xử lý riêng để chắc không còn sen góc/vệt lạ; transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 22:54 — BỔ SUNG: ô trao gửi không thấy ô, lời chúc full hết ô (PR #297)

- **Nguyên văn Ái Vân** kèm ảnh `image-19e59607.png`: "và chỉnh lại cho đưngf thấy ô chô trao gửi à màu sắc hài hoà và tự nhiên, còn ô lời chúc thì lời chúc full đến hết ô luôn ạ".
- **Áp dụng cùng đợt bỏ 2 hoa sen dưới trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** (1) ô chỗ trao gửi đừng thấy ô nữa — bỏ hẳn hộp/dải nền riêng của dòng "X đã trao gửi ... cho Y", chữ nằm trực tiếp trên nền liền mạch, màu sắc hài hoà tự nhiên, chữ rõ, số tiền/token nổi bật vừa phải, không mép ô/viền; (2) ô lời chúc: lời chúc full đến hết ô luôn — chữ chạy đầy bề ngang tới sát mép ô kem, đệm trong tối thiểu cân đối, "Xem thêm" vàng ngang cuối dòng; (3) bỏ 2 hoa sen dưới và chỉnh tự nhiên như yêu cầu 22:53.
- **Giữ các chốt còn lại:** nền hoà quyện không cắt ô, vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, hàng phản ứng trên hàng chữ phẳng Thích/Bình luận/Chia sẻ, thời gian/Xem giao dịch sát dưới đọc rõ, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-24 22:58 — BỔ SUNG: ô chúc mừng không cần có ô, chữ trắng trên nền xanh nhẹ (PR #297)

- **Nguyên văn Ái Vân:** "mà muse ơi ô chcus mừng cũng hiển thị màu xanh nhẹ nhàng rồi chữ trắng nổi lên cũng được cho tự nhiên ạ"; làm rõ thêm: "ko cần có ô nha muse".
- **Áp dụng cùng đợt bỏ 2 hoa sen dưới + ô trao gửi không thấy ô trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** ô chúc mừng KHÔNG cần có ô — bỏ hẳn hộp/nền ô kem, lời chúc chữ trắng nằm trực tiếp trên nền xanh nhẹ nhàng liền mạch của thẻ, full bề ngang đến hết vùng chữ, "Xem thêm"/"Thu gọn" vẫn màu vàng ngang cuối dòng dễ nhìn, không đè chữ cuối. Toàn thẻ một nền tự nhiên thanh thoát, bỏ 2 hoa sen dưới, ô trao gửi không còn thấy ô.
- **Giữ các chốt còn lại:** vùng trên thoáng hộp quà trọn, đồng CAMLY/Bitcoin bay nhẹ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, hàng phản ứng trên hàng chữ phẳng Thích/Bình luận/Chia sẻ, thời gian/Xem giao dịch sát dưới đọc rõ, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-24 23:11 — CẬP NHẬT: đồng nhất màu xanh vùng chữ với xanh bên dưới (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-db6eb976.png`: "mặc định như hình này ok nè, mà màu xanh chỗ chữ cho giống xanh bên dưới luôn nhé, đồng nhất với nhau ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** giữ nguyên mặc định/bố cục như hình đã ok, chỉ chỉnh màu xanh ở vùng chữ lời chúc cho giống xanh ngọc đậm bên dưới, đồng nhất một màu liền mạch toàn thẻ — không còn dải xanh nhạt khác tông ở vùng chữ, chữ trắng vẫn đọc rõ, "Xem thêm" vàng ngang dòng. Không đổi gì khác.
- **Giữ mọi chốt:** không ô trao gửi/không ô chúc, bỏ 2 hoa sen dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, đồng CAMLY/Bitcoin bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 23:14 — BỔ SUNG: chữ lời chúc full đến sát Xem thêm, không để trống (PR #297)

- **Nguyên văn Ái Vân** kèm ảnh cắt `image-5bf03f19.png`: "cho chữ full đến chỗ này luôn ạ, ko để trống" (dòng cuối lời chúc kết thúc sớm "...the..." rồi khoảng trống lớn mới tới "Xem thêm" ở mép phải).
- **Áp dụng cùng đợt đồng nhất màu xanh vùng chữ trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** chữ lời chúc rút gọn chạy full đến sát chỗ "Xem thêm" luôn, không để khoảng trống lớn giữa chữ cuối và "Xem thêm" — dòng cuối đầy chữ tới gần "Xem thêm" vàng ngang dòng, vẫn không đè chữ cuối. Thu hẹp khoảng chừa cạnh "Xem thêm" đúng bề rộng chữ "Xem thêm" thay vì chừa thừa.

## 2026-12-24 23:21 — SỬA preview 3e78b4f5: đồng nhất màu xanh vùng chữ + chữ full sát Xem thêm (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra trình duyệt preview 3e78b4f5:** bố cục đạt, nhưng (1) vùng chữ lời chúc là mảng xanh đậm phẳng sẫm hơn rõ rệt vùng xanh ngọc sáng/sóng bên dưới, tạo băng màu riêng mép ngang dưới dòng cuối — Ái Vân dặn màu xanh chỗ chữ giống xanh bên dưới, đồng nhất; (2) chữ chưa đầy tới sát "Xem thêm": sau "..." còn khoảng trống lớn trước "Xem thêm" neo mép phải — Ái Vân dặn chữ full đến chỗ Xem thêm, không để trống.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) vùng chữ cùng tông xanh ngọc sáng như vùng dưới, chuyển màu liền mạch không băng phẳng/mép ngang, chữ trắng vẫn đọc rõ (bóng chữ/quầng mờ nhẹ nếu cần); (2) tăng lượng chữ rút gọn để dòng cuối đầy tới sát "Xem thêm", hoặc "Xem thêm" nằm ngay sau chữ cuối ngang dòng — không khoảng trống lớn, không đè chữ, "Xem thêm" vàng.
- **Giữ nguyên mọi điểm đã đạt/chốt:** mặc định như hình, không ô trao gửi/không ô chúc, bỏ hoa sen dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY/FUN Profile/FUN Money, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 23:32 — SỬA preview 59964556: mảng xanh đậm vùng chữ + Xem thêm xuống dòng + chữ lạ lu25bc/lu25b2 (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra trình duyệt preview 59964556, ba lỗi phải sửa thật:** (1) vùng chữ lời chúc vẫn mảng xanh đậm phẳng sẫm hơn vùng xanh ngọc sáng bên dưới, mép ngang dưới dòng cuối, cả trang chủ + trang cá nhân; (2) "Xem thêm" xuống dòng riêng bên trái, không ngay sau chữ cuối; (3) chữ lạ "lu25bc" sau Xem thêm và "lu25b2" sau Thu gọn hiển thị nguyên văn mọi thẻ (mã mũi tên chưa hiển thị).
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) tìm đúng lớp gây mảng đậm (quầng mờ/lớp nền sau chữ/khối chứa) và bỏ/chỉnh tận gốc: vùng chữ cùng tông xanh ngọc sáng bên dưới, liền mạch, không băng phẳng/mép ngang, chữ trắng đọc rõ bằng bóng chữ; (2) Xem thêm vàng inline ngay sau "..." cuối dòng cuối, dòng đầy chữ tới sát, không khoảng trống lớn, không đè chữ, đo chữ trừ đúng bề rộng nút + đệm để không tràn dòng; (3) mũi tên ▼/▲ thật hoặc bỏ mũi tên, tuyệt đối không còn chữ lạ.
- **Giữ nguyên mọi điểm đã đạt/chốt:** mặc định như hình, không ô trao gửi/không ô chúc, bỏ hoa sen dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY/FUN Profile/FUN Money, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 23:37 — SỬA preview bbd0d282: mảng xanh đậm vùng chữ, sửa tận gốc lớp nền (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra trình duyệt preview bbd0d282:** "Xem thêm"/mũi tên và bố cục đã đạt; còn một lỗi: vùng chữ lời chúc vẫn mảng xanh đậm phẳng sẫm hơn rõ rệt vùng xanh ngọc sáng/sóng bên dưới, mép ngang dưới dòng cuối, cả trang chủ + trang cá nhân. Ái Vân dặn nguyên văn: "màu xanh chỗ chữ cho giống xanh bên dưới luôn nhé, đồng nhất với nhau ạ".
- **Nguyên nhân gốc (đo từ mã + tấm nền dưới):** vùng chữ chỉ nằm trên chuyển màu nền thẻ, mà chuyển màu này sẫm dần đúng qua vùng chữ (#46cf82 ở 34% → #25b96c ở 46% → #12a35e ở 62%) nên thành mảng đậm gần phẳng; vùng dưới sáng nhờ tấm nền dưới (tông sáng vàng-xanh ngọc, đo mẫu khoảng #66ce87 ở phần dưới tấm nền), và mép trên của tấm nền dưới (mask tan ngắn, phần trên tấm nền sẫm) tạo đường ngang dưới dòng cuối. Hai đợt chỉnh chuyển màu trước chưa đổi được quan hệ sáng/tối này.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) chuyển màu nền thẻ giữ xanh ngọc sáng đồng nhất từ vùng chữ xuống vùng dưới, lấy tông mẫu từ tấm nền dưới, không sẫm dần qua vùng chữ; (2) kéo dài độ tan mép trên của tấm nền dưới để không còn mép ngang; (3) quầng sáng nhẹ sau lời chúc tràn mềm qua ranh giới vùng chữ/vùng dưới, chữ trắng đọc rõ bằng bóng chữ. Không băng phẳng, không mép ngang.
- **Giữ nguyên mọi điểm đã đạt/chốt:** "Xem thêm" vàng ngay sau chữ cuối đầy tới sát, mũi tên ▼/▲ thật, mặc định như hình, không ô trao gửi/không ô chúc, bỏ hoa sen dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY/FUN Profile/FUN Money, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 23:40 — BỔ SUNG: xanh đồng nhất là xanh kim loại (PR #297)

- **Nguyên văn Ái Vân:** "dạ nhớ là xanh kim loại nha muse".
- **Áp dụng cùng đợt sửa mảng xanh đậm vùng chữ trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** xanh đồng nhất vùng chữ + bên dưới là xanh kim loại sang trọng — ánh kim loại ngọc lục bảo như mẫu (dải sáng kim loại chéo, điểm sáng ngọc, tương phản sáng/tối nhẹ của bề mặt kim loại), không xanh phẳng lì. Vẫn không mảng đậm, không mép ngang, chữ trắng đọc rõ.

## 2026-12-24 23:57 — Màu đậm hơn + vùng logo sát hàng chữ Bình luận (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh cắt `image-4be1dd69.png` (vùng logo CAMLY/FUN Profile/FUN Money, sen pha lê/sóng vàng, hàng Thích/Bình luận/Chia sẻ): "màu hơi nhạt ạ, và chỉnh để chỗ này sát gần chữ bình luận nha muse".
- **Bổ sung 23:58** kèm ảnh toàn thẻ `image-09a1b45d.png`, nguyên văn: "như hình này là ok ạ" — bố cục/tổng thể như hình đã ok; đợt này chỉ đậm màu hơn một chút và logo sát hàng chữ hơn một chút, giữ nguyên mọi thứ còn lại như hình, không đổi bố cục.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** màu xanh kim loại đậm/sâu hơn một chút, sang trọng, không nhạt, vẫn đồng nhất vùng chữ + bên dưới, chữ trắng đọc rõ; vùng logo/sen pha lê sát gần hàng chữ Thích/Bình luận/Chia sẻ hơn, thu khoảng trống thừa giữa sen/logo và hàng chữ, cân đối thanh thoát.
- **Giữ mọi chốt:** Xem thêm vàng sát chữ cuối, không ô trao gửi/không ô chúc, bỏ hoa sen góc dưới, hàng chữ phẳng, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 23:58 — BỔ SUNG: xanh chỗ chữ giống xanh lá kim loại phía dưới (PR #297)

- **Nguyên văn Ái Vân:** "chỉnh cho màu xanh chỗ chữ nó giống màu xanh lá kim loại phía dưới là dc".
- **Áp dụng cùng đợt màu đậm hơn + logo sát hàng chữ trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** màu xanh chỗ chữ lời chúc giống màu xanh lá kim loại phía dưới (vùng logo/sóng ánh sáng) là được — đồng nhất một tông xanh lá kim loại toàn phần dưới thẻ, đậm sâu sang trọng không nhạt, chữ trắng đọc rõ, bố cục giữ nguyên như hình đã ok.

## 2026-12-25 00:10 — Màu Gift Card theo mẫu ảnh xanh lá kim loại sâu đậm (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh cắt `image-95b3db2d.png`: "màu như này ạ". Ảnh mẫu: xanh lá kim loại sâu đậm, sóng ánh sáng vàng kim uốn lượn, sen pha lê xanh trắng, điểm sáng vàng — sang trọng, không nhạt.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** màu xanh chỗ chữ lời chúc và toàn phần dưới thẻ đúng tông như ảnh mẫu — xanh lá kim loại sâu đậm đồng nhất, sóng ánh sáng vàng nhẹ hoà vào nền vùng chữ cho tự nhiên, chữ trắng đọc rõ. Giữ bố cục như hình toàn thẻ đã ok, logo sát hàng chữ Bình luận.
- **Giữ mọi chốt:** Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, đồng bay nhẹ, hàng phản ứng trên hàng chữ không đè logo, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 00:28 — Màu Gift Card đậm hơn nữa cho sang trọng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** sau khi xem preview 99fd239a: "màu vẫn nhạt ạ, chỉnh đậm hơn cho sang trọng".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** xanh lá kim loại đậm sâu hơn rõ rệt nữa, sang trọng như mẫu ảnh `image-95b3db2d.png`, đồng nhất vùng chữ + phía dưới, sóng ánh sáng vàng kim nổi bật trên nền sâu, chữ trắng đọc rõ kể cả mở rộng lời chúc dài (không mờ dòng cuối). Không làm tối đen mất ánh kim loại.
- **Giữ mọi chốt:** bố cục như hình toàn thẻ đã ok, logo sát hàng chữ Bình luận, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, hàng chữ phẳng Thích/Bình luận/Chia sẻ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải trọn, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 00:29 — BỔ SUNG: màu vùng lời chúc giống màu bên ngoài, mở Xem thêm một tông (PR #297)

- **Nguyên văn Ái Vân:** "và cho màu trong ô chúc mừng giống màu bên ngoài để khi bấm xem thêm nội dung thì đảm bảo nhìn 1 tông màu".
- **Áp dụng cùng đợt màu đậm hơn sang trọng trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** màu vùng lời chúc giống màu bên ngoài/xung quanh, khi bấm Xem thêm mở rộng nội dung vẫn nhìn một tông màu duy nhất liền mạch, không sáng dần, không mờ dòng cuối, chữ trắng đọc rõ.

## 2026-12-25 00:37 — Khúc trên Gift Card sang trọng theo ảnh mẫu mới (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-3ba70eaf.png`: "chỉnh nkhúc trên như con gửi nha, nhìn sang trọng".
- **Ảnh mẫu khúc trên:** lâu đài vàng sang trọng hai bên với tim pha lê xanh lớn giữa lâu đài, cầu vồng trên bầu trời xanh, thác nước hai bên, lá xanh + hoa ở góc, avatar tròn viền vàng hai bên, mũi tên vàng, hộp quà vàng nơ vàng tim ngọc lục bảo ở giữa với hào quang sáng, tên/@ chữ đậm rõ dưới avatar.
- **Phạm vi sửa (chỉ giao diện Gift Card):** khúc trên thẻ giống như ảnh mẫu, nhìn sang trọng; trang trí tách khỏi dữ liệu động — avatar/tên/@ lấy từ dữ liệu thật, không hardcode tên trong ảnh mẫu, không chữ mẫu ma. Tệp dự kiến: `src/components/feed/GiftCelebrationCard.tsx`, test tỉ lệ, và tấm nền trang trí khúc trên `src/assets/donations/giftcard-emerald-top.b64.txt` nếu cần thay tấm nền sạch mới.
- **Giữ mọi chốt phần dưới:** xanh lá kim loại đậm sâu sang trọng một tông màu khi mở Xem thêm, sóng vàng, Xem thêm vàng sát chữ cuối, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** kiểm tấm nền sạch riêng (không chữ/avatar mẫu ma), transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 00:38 — BỔ SUNG: màu sang, không thấy ô, giống màu bên dưới (PR #297)

- **Nguyên văn Ái Vân** kèm ảnh `image-4e77e8ff.png`: "hình màu sang và ko bị thấy ô, và giống àu bên dưới nha muse".
- **Áp dụng cùng đợt khúc trên sang trọng trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** màu sang trọng, vùng lời chúc không bị thấy ô/mép, giống màu bên dưới một tông màu liền mạch. Đồng bay nhỏ không che/chạm chữ đầu dòng bên trái như trong ảnh.

## 2026-12-25 01:08 — Hoà quyện Gift Card thành một hình ảnh, không thấy ô (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-11c0960b.png`: "dạ vẫn thấy ô riêng biệt ạ, bé muốn hoà quyện như nằm trong 1 hình ảnh , ko thấy ô". Trong ảnh: vùng lời chúc là mảng xanh đậm phẳng riêng biệt, cắt ngang rõ với khúc trên lâu đài và khúc dưới sóng/logo.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** toàn thẻ như nằm trong 1 hình ảnh duy nhất — nền cảnh liền mạch từ khúc trên qua vùng lời chúc xuống khúc dưới (sóng ánh sáng vàng, mặt nước, ánh kim loại xanh lá sâu chạy xuyên suốt sau chữ), bỏ mọi lớp phẳng/mảng riêng/mép ngang ở vùng lời chúc, chữ trắng đọc rõ, mở Xem thêm vẫn một hình một tông. Không ô trao gửi, không ô chúc.
- **Giữ mọi chốt:** khúc trên sang trọng lâu đài tim pha lê/cầu vồng/hộp quà hào quang, xanh lá kim loại đậm sâu sang trọng sóng vàng, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 01:36 — Xoá hình màu vàng trong chỗ lời chúc Gift Card (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "xoá bỏ hình màu vàng trong chỗ năhns tin đó cho hình ảnh sang hơn ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** xoá bỏ sóng/hình màu vàng chạy sau chữ trong vùng lời chúc; nền vùng chữ xanh lá kim loại sâu đậm sang trọng liền mạch một hình ảnh, không thấy ô, chữ trắng đọc rõ kể cả mở Xem thêm. Phần dưới logo/sóng giữ hài hoà sang trọng.
- **Giữ mọi chốt:** khúc trên sang trọng lâu đài tim pha lê/cầu vồng/hộp quà hào quang, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 01:50 — Dải vàng dưới mặc định, vùng lời chúc xanh lá kim loại đơn giản hài hoà (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-501021b2.png` (dải logo CAMLY/FUN Profile/FUN Money trên sóng vàng sen pha lê): "chưa ok ạ, muse mặc định chỗ này là dãi màu vàng đó, còn trên đó chỗ lời chúc là màu xanh lá kim loại sang trọng thôi nhé, đơn giản hài hoà ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** chỗ dải logo phía dưới mặc định là dải màu vàng sóng ánh sáng như ảnh; phía trên dải đó, chỗ lời chúc chỉ màu xanh lá kim loại sang trọng thôi, đơn giản hài hoà, không hình vàng sau chữ, không thấy ô, chuyển tiếp giữa vùng lời chúc và dải vàng mềm tự nhiên.
- **Giữ mọi chốt:** khúc trên sang trọng lâu đài tim pha lê/cầu vồng/hộp quà hào quang, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 02:04 — Khúc trên Gift Card như hình mới gửi (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-e2ad0f1f.png`: "cho khúc trên như hình con gửi nhé".
- **Ảnh mẫu khúc trên:** lâu đài vàng hai bên tim pha lê xanh, cầu vồng, bầu trời xanh mây trắng, lá xanh hoa trắng hai góc trên, thác nước + bậc thang hai bên dưới, avatar tròn viền vàng, mũi tên vàng, hộp quà vàng nơ vàng tim ngọc lục bảo hào quang giữa, tên/@ đậm rõ.
- **Phạm vi sửa (chỉ giao diện Gift Card):** khúc trên đúng như hình này, sang trọng; trang trí tách khỏi dữ liệu động — avatar/tên/@ lấy từ dữ liệu thật, không hardcode tên mẫu, không chữ mẫu ma. Tệp dự kiến: tấm nền trang trí khúc trên `src/assets/donations/giftcard-emerald-top.b64.txt`, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ nếu cần.
- **Giữ mọi chốt phần dưới:** dải logo phía dưới mặc định dải màu vàng sóng ánh sáng, phía trên chỗ lời chúc xanh lá kim loại sang trọng đơn giản hài hoà không hình vàng sau chữ không thấy ô, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** kiểm tấm nền sạch riêng (không chữ/avatar mẫu ma), transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 02:05 — BỔ SUNG: đoạn chuyển khúc trên không ngăn cách ô, tự nhiên như một hình (PR #297)

- **Nguyên văn Ái Vân** kèm ảnh `image-12a5ebdf.png`: "và đoạn này ko thấy ngăn cách ô, chỉnh cho tự nhiên như 1 luôn ạ".
- **Áp dụng cùng đợt khúc trên như hình mới trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** đoạn chuyển từ khúc trên xuống dòng trao gửi/lời chúc không thấy ngăn cách ô/mép ngang, chỉnh tự nhiên như một hình duy nhất liền mạch.

## 2026-12-25 02:11 — Sửa dấu cắt ngang Gift Card (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-e8954e9f.png`: "vẫn còn dấu cắt ngang nè muse". Trong ảnh: mép dưới khúc trên lâu đài cắt ngang rõ thành đường ngang, dưới là mảng xanh đậm vùng trao gửi/lời chúc.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** xoá hẳn dấu cắt ngang tận gốc — khúc trên tan hoà quyện dài mềm xuống xanh lá kim loại vùng lời chúc, không mép/đường ngang, tự nhiên như một hình duy nhất, dòng trao gửi và lời chúc chữ trắng đọc rõ.
- **Giữ mọi chốt:** khúc trên như hình `image-e2ad0f1f.png` (hoa trắng góc, lâu đài tim pha lê, cầu vồng, hộp quà hào quang), dải logo dưới mặc định dải màu vàng, vùng lời chúc xanh lá kim loại sang trọng đơn giản không hình vàng sau chữ không thấy ô, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-25 02:11 — BỔ SUNG: chữ chúc mừng không in đậm (PR #297)

- **Nguyên văn Ái Vân:** "chữ chúc mừng ko in đậm nhé".
- **Áp dụng cùng đợt sửa dấu cắt ngang trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** chữ lời chúc mừng không in đậm, chữ thường nhẹ nhàng đọc rõ (cả rút gọn, mở rộng và lời chúc ngắn; phép đo dòng cuối theo đúng độ đậm thường).

## 2026-12-25 02:39 — Chỉnh màu Gift Card tự nhiên hài hoà, sáng sang trọng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "chỉnh lại cho hình nhìn tự nhiên hơn nha muse, hiện tại nhìn vào màu xanh đậm ngay giữa nhìn ko đẹp lắm, muse chỉnh để màu săc hài hoà nha, sáng tự nhiên và sang trọng".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** bỏ mảng xanh đậm nặng ở giữa vùng lời chúc; màu sắc hài hoà toàn thẻ, sáng tự nhiên và sang trọng — xanh lá kim loại sáng vừa phải hoà với khúc trên lâu đài và dải vàng dưới, một hình liền mạch không ô/không cắt ngang, chữ trắng (chữ chúc không in đậm) đọc rõ kể cả mở Xem thêm.
- **Giữ mọi chốt:** khúc trên như hình `image-e2ad0f1f.png`, dải logo dưới mặc định dải màu vàng, vùng lời chúc không hình vàng sau chữ, Xem thêm vàng sát chữ cuối mũi tên ▼/▲ thật, không ô trao gửi/không ô chúc, bỏ hoa sen trắng góc dưới, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 07:43 — Chỉnh tông màu Gift Card như hình biên nhận quà (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh `image-0516b9ba.png` (biên nhận tặng: nền kem ngọc trai sáng dịu, dải xanh ngọc lục bảo sang trọng chữ vàng, vàng kim nhẹ, hoa sen hồng nhạt, xanh lá dịu): "nhìn chói quá, muse chỉnh tông màu như hình quà tặng này đi ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** tông màu thẻ quà tặng như hình biên nhận — kem ngọc trai sáng dịu hài hoà, xanh ngọc lục bảo sang trọng vừa phải, vàng kim nhẹ, không chói, tự nhiên sang trọng một hình liền mạch không ô/không cắt ngang. Chữ lời chúc đọc rõ (chữ thường không in đậm; màu chữ chỉnh cho rõ trên nền sáng dịu), Xem thêm rõ.
- **Giữ mọi chốt bố cục:** khúc trên lâu đài tim pha lê/cầu vồng/hộp quà hào quang, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải sát hàng chữ Bình luận, hàng chữ phẳng Thích/Bình luận/Chia sẻ đọc rõ, đồng bay nhẹ không chạm chữ, hàng phản ứng trên hàng chữ, thời gian/Xem giao dịch sát dưới, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 07:49 — Sửa tiếp tông màu Gift Card dịu như biên nhận, preview 4616402a chưa đạt (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra trình duyệt preview 4616402a chưa đạt:** tông tổng thể chưa kem ngọc trai sáng dịu (khúc trên trời xanh bão hoà, khúc dưới xanh lá–vàng neon phát sáng chói); dải trao gửi băng chữ nhật cạnh sắc + đường cắt ngang trên hàng Thích/Bình luận/Chia sẻ; cầu vồng khúc trên không thấy; chữ Thích trắng bị rửa khó đọc; đồng bay che chữ M đầu lời chúc khi mở Xem thêm + che số lượt thích; Thu gọn bị đẩy sát mép phải xa chữ cuối.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** làm dịu toàn thẻ như biên nhận `image-0516b9ba.png` (kem ngọc trai, xanh ngọc vừa phải, vàng kim nhẹ, không chói); dải trao gửi + đường trên hàng chữ tan mềm hết, một hình liền mạch không ô/không cắt; cầu vồng khúc trên hiện rõ nhẹ nhàng; chữ Thích xanh ngọc đậm rõ như Bình luận/Chia sẻ; đồng bay ra mép không chạm chữ/số; Thu gọn sát chữ cuối như Xem thêm.
- **Giữ mọi chốt:** bố cục, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, hàng chữ phẳng Thích/Bình luận/Chia sẻ, dữ liệu thật, avatar thật, chữ chúc không in đậm, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 08:04 — Sửa 2 điểm còn lại Gift Card: dải trao gửi tan mềm + cầu vồng rõ nhẹ (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 098ec3d0 còn 2 điểm:** (1) dải đã trao gửi vẫn băng chữ nhật xanh xám cạnh sắc tách khúc lâu đài/lời chúc + vệt sáng ngang trên hàng Thích/Bình luận/Chia sẻ; (2) cầu vồng khúc trên quá mờ lẫn hào quang.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** dải trao gửi và vệt sáng trên hàng chữ tan mềm hoàn toàn, một hình liền mạch không băng/không cắt, chữ trao gửi vàng kem trên quầng xanh ngọc tan dần vẫn rõ; cầu vồng khúc trên hiện rõ nhẹ nhàng ngay khi nhìn thường, dịu không chói.
- **Giữ mọi chốt:** tông kem ngọc trai dịu như biên nhận, chữ Thích xanh ngọc đậm, đồng bay không chạm chữ, Xem thêm/Thu gọn sát chữ cuối, chữ chúc không in đậm, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 08:05 — BỔ SUNG: màu tươi và năng lượng (PR #297)

- **Nguyên văn Ái Vân:** "dạ nhớ chỉnh màu tươi và năng lượng nhé".
- **Áp dụng cùng đợt sửa 2 điểm còn lại trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** màu tươi sáng tràn năng lượng như biên nhận quà, cân bằng không chói gắt, không xỉn mờ; giữ tông kem ngọc trai dịu, dải trao gửi tan mềm không băng/không cắt, cầu vồng rõ nhẹ, chữ Thích xanh ngọc đậm, đồng bay không chạm chữ, Xem thêm/Thu gọn sát chữ cuối, chữ chúc không in đậm, logo đúng thứ tự, dữ liệu thật, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 16:00 — Tăng xanh kim loại sang trọng đậm hơn, nền vàng thành trắng trong suốt (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "tăng màu xanh kim loại sang trọng đậm hơn, nền vàng để trắng trong suốt".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** tăng xanh kim loại sang trọng đậm hơn ở vùng lời chúc/dải trao gửi (xanh ngọc kim loại sâu sang, tươi năng lượng không chói); nền vàng dải sóng quanh logo đổi trắng trong suốt sáng trong hài hoà. Chữ lời chúc chỉnh màu cho đọc rõ trên nền mới, không in đậm; Xem thêm rõ; hàng Thích/Bình luận/Chia sẻ + thời gian/Xem giao dịch rõ.
- **Giữ mọi chốt:** một hình liền mạch không băng/cắt, cầu vồng rõ nhẹ, đồng bay không chạm chữ, Xem thêm/Thu gọn sát chữ cuối mũi tên ▼/▲ thật, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, avatar thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 16:49 — Sửa đường cắt ngang Gift Card (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 447ddb23 chưa đạt:** đường cắt ngang thẳng giữa lâu đài/mảng xanh và giữa mảng xanh/băng nước trắng chân thẻ; hàng logo vắt ngang đường cắt nửa xanh nửa trắng.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** sửa tận gốc một hình liền mạch tan mềm mọi chuyển tiếp không đường cắt; hàng logo nằm trọn trên nền trắng trong suốt sáng trong. Giữ xanh kim loại sang trọng đậm, nền vàng trắng trong suốt, chữ trắng không in đậm rõ một tông khi mở Xem thêm, Xem thêm/Thu gọn sát chữ cuối, hàng Thích rõ, cầu vồng nhẹ, đồng bay không chạm chữ, logo đúng thứ tự, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 16:50 — BỔ SUNG: phần dưới xanh như chỗ nội dung tặng quà (PR #297)

- **Nguyên văn Ái Vân:** "cho ở dưới xanh như chỗ nội dung tặg quà luôn nha".
- **Áp dụng cùng đợt sửa đường cắt ngang trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** phần dưới thẻ xanh kim loại như chỗ nội dung tặng quà luôn, một tông xanh liền mạch không đường cắt; nền vàng vẫn trắng trong suốt quanh logo trên nền xanh đó. Chữ hàng Thích/Bình luận/Chia sẻ và thời gian/Xem giao dịch chỉnh rõ trên nền xanh. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 16:52 — BỔ SUNG: khúc trên chỗ trao gửi không thấy ô vuông (PR #297)

- **Nguyên văn Ái Vân:** "và khúc ở trên chỗ trao gửi muse chỉnh tự nhiên để ko thấy ô vuoong nha".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** khúc trên chỗ trao gửi tự nhiên, không thấy ô vuông, tan hoà vào hình một mạch. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 16:55 — BỔ SUNG: hình hài hoà, khung cảnh tan dần xuống vùng chữ (PR #297)

- **Nguyên văn Ái Vân:** "dạ và chỉnh cho hình nhìn hài hoà nha muse, chứ ở trên có khung cảnh mà đến đoạn chữ xanh lè nhìn ko đẹp".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** hình hài hoà toàn thẻ, khung cảnh khúc trên tan dần tự nhiên xuống vùng chữ xanh kim loại, không đoạn xanh lè tách rời; chữ trắng vẫn rõ. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 17:01 — Sửa chân thẻ Gift Card: xanh một tông, hàng Thích rõ (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview a2350505 chưa đạt:** chân thẻ băng xanh nhạt mép ngang qua hàng logo, phần dưới chưa xanh một tông nội dung; hàng Thích/Bình luận/Chia sẻ chữ trắng thiếu tương phản, Bình luận chìm bị logo giữa đè sát; quanh logo trắng trong suốt không đều.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** chân thẻ xanh kim loại liền một tông vùng nội dung, bỏ băng/mép ngang, trắng trong suốt quanh logo đều mềm, hàng Thích/Bình luận/Chia sẻ rõ không bị logo đè (khoảng cách hợp lý).
- **Giữ mọi chốt:** khung cảnh tan hài hoà không xanh lè, trao gửi không ô vuông, chữ chúc trắng không in đậm, Xem thêm sát chữ cuối, cầu vồng, đồng bay, logo đúng thứ tự, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 17:07 — Sửa tông chân thẻ thu gọn Gift Card (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 8d8abec6:** mở Xem thêm đạt; thu gọn mặc định chân thẻ bạc xanh nhạt, mép ngang dưới logo, Thích/Bình luận/Chia sẻ trắng thiếu tương phản, lời chúc/Xem thêm kém rõ. Nguyên nhân: nền chuyển sắc theo chiều cao thẻ (quầng sáng % theo chiều cao + xanh đậm chỉ đạt ở sâu dưới), thẻ thu gọn ngắn nên chân thẻ nằm ở vùng nhạt.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** cố định xanh kim loại đậm ở chân thẻ bất kể thu gọn/mở rộng/ngắn/dài, không mép ngang, chữ trắng rõ mọi trạng thái.
- **Giữ mọi chốt:** hài hoà khung cảnh, trao gửi không ô vuông, trắng trong suốt quanh logo đều mềm, chữ chúc không in đậm, Xem thêm sát chữ cuối, logo đúng thứ tự, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân (thu gọn và mở rộng) trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 18:33 — Màu xanh như hình cũ + đồng tiền nhảy như cũ (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Ảnh Ái Vân gửi:** `image-5fdb8c63.png` (bản mới) và `image-1d5a6f8e.png` (hình cũ: nền xanh lá đậm gradient, đồng tiền vàng phát sáng nhảy rải khắp thẻ, ô lời chúc xanh nhạt trong suốt, hàng Thích trắng dưới).
- **Nguyên văn Ái Vân:** "muse ơi màu chưa đẹp, bé muốn màu xanh như hình cũ và có những đồng tiền bitcoin camly coin nhảy như cũ nữa ạ, nếu tặng bitcoin ko thôi thì đồng bitcoin vẫn hiện như cũ luôn phải ko. mà cho bé hỏi những đồng đó nó có nhảy như cũ dc ko"
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** màu xanh lá đậm tươi năng lượng gradient như hình cũ (đo từ ảnh cũ khoảng #3f7a45 vùng trên/giữa, #669671 vùng lời chúc, sâu dần xuống chân thẻ), hài hoà với khung cảnh khúc trên, không ô vuông/cắt ngang; nhiều đồng Bitcoin + CAMLY coin vàng phát sáng rải quanh thẻ nhảy nhẹ liên tục như cũ, không che chữ/avatar/logo/nút; đồng Bitcoin luôn hiện, món quà BTC thì đồng Bitcoin nổi bật hơn. Không hardcode dữ liệu mẫu.
- **Giữ mọi chốt:** chữ chúc không in đậm rõ, Xem thêm/Thu gọn sát chữ cuối mũi tên ▼/▲ thật, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, hàng Thích/Bình luận/Chia sẻ rõ, thời gian/Xem giao dịch rõ, dữ liệu thật, avatar thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 18:39 — Sửa đồng nhảy che chữ + vệt ngang mờ dưới logo (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 8a5b3fe6 chưa đạt:** đồng mép trái nhảy che ký tự đầu dòng lời chúc; vệt đường ngang mờ dưới hàng logo.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** đồng Bitcoin/CAMLY vẫn nhảy rải quanh thẻ như cũ nhưng đưa ra mép ngoài/khoảng trống an toàn, không bao giờ che ký tự đầu/cuối dòng, avatar, logo, nút ở mọi trạng thái thu gọn/mở; bỏ vệt đường ngang mờ dưới hàng logo.
- **Giữ mọi chốt:** màu xanh như hình cũ, đồng Bitcoin hiện rõ khi tặng BTC, chữ chúc không in đậm, Xem thêm/Thu gọn sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic/bố cục trang chủ. Avatar chữ cái là dữ liệu thật thiếu ảnh, ngoài phạm vi.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân (thu gọn và mở rộng) trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 18:56 — BỔ SUNG: hộp quà khúc trên thấy trọn, chữ dịch xuống, chữ rõ nét (PR #297)

- **Nguyên văn Ái Vân:** "thêm 1 lỗi nữa là hộp quà ở trên bị che mất rồi, muse chỉnh cho chữ dịch xuống dưới để đảm bảo thấy hộp quà luôn nha, và chỉnh cho chữ rõ nét ạ".
- **Áp dụng cùng đợt sửa đồng nhảy trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** hộp quà khúc trên thấy trọn luôn không bị che bởi tên/dòng trao gửi; chữ dịch xuống dưới thoáng; chữ rõ nét. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 19:00 — BỔ SUNG: 2 ô dưới cùng chữ phẳng ngắn gọn (PR #297)

- **Ảnh Ái Vân gửi:** `image-53602d16.png`. **Nguyên văn:** "phần dưới cùng 2 ô đó ko để nút như vậy nha, để như 3 mục thích bình luận....ạ, và chỉnh sửa cho thật ngắn gọn".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** thời gian/Xem giao dịch ở dưới cùng bỏ dạng nút/viên thuốc, để chữ phẳng như Thích/Bình luận/Chia sẻ, thật ngắn gọn, vẫn rõ. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 19:01 — BỔ SUNG: chỗ trao gửi không dạng ô, tự nhiên trên xuống dưới (PR #297)

- **Ảnh Ái Vân gửi:** `image-54e98a10.png`. **Nguyên văn:** "chỗ này vẫn chon nhìn thấy dạng ô chỗ trao gửi, muse chỉnh để nó thật tự nhiên tự trên xuống dưới luôn nhé".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** chỗ trao gửi không còn dạng ô/quầng riêng, thật tự nhiên từ trên xuống dưới một hình liền mạch, chữ vẫn rõ nét, hộp quà thấy trọn. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 19:03 — BỔ SUNG: thời gian góc trái trên, hàng dưới 4 mục (PR #297)

- **Nguyên văn Ái Vân:** "à muse ơi , chỗ hiển thị số phút đưa lên trên góc trái màn hình nha, còn xem giao dịch cho hiển thị bên cạnh chỗ chia sẻ, tức là daongf đó có 4 mục thích bình luận chia sẻ xem giao dịch".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** số phút/thời gian đưa lên góc trái trên thẻ; hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch ngắn gọn. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 19:09 — Sửa dải trao gửi + vệt ngang dưới logo + thời gian góc trái (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 9d55f24f gần đạt:** dòng trao gửi vẫn trên dải xanh trong mờ cạnh trên thẳng ngang hết thẻ dạng ô/băng; vệt ngang mờ dưới hàng logo; thời gian góc trái trên trang cá nhân nhỏ, sát đồng xu, kém rõ.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** bỏ mọi lớp/dải sau dòng trao gửi có cạnh thẳng, chữ trực tiếp trên hình tan tự nhiên từ trên xuống dưới; bỏ vệt ngang dưới hàng logo; thời gian góc trái trên rõ hơn, không sát đồng xu.
- **Giữ mọi chốt:** đồng Bitcoin/CAMLY nhảy không che chữ, hộp quà thấy trọn, chữ rõ nét, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, màu xanh như hình cũ, đồng Bitcoin hiện rõ khi tặng BTC, chữ chúc không in đậm, Xem thêm/Thu gọn sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record (không đoán), xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân và điện thoại để Ái Vân kiểm tra.

## 2026-12-25 19:57 — BỔ SUNG: bỏ nét gạch trên đầu trao gửi, hình như thác đổ đậm dần, màu tươi như nền cũ (PR #297)

- **Ảnh Ái Vân gửi:** `image-cb1125d0.png` + `image-cfe1a535.png` (nền cũ xanh lá đậm tươi). **Nguyên văn:** "vẫn có nét gạch trên đầu nè muse, chỉnh để hình tự nhiên như thác đổ xuống, và dần dần đậm dần và màu sắc tươi, năng lượng, màu như nền cũ ạ".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** bỏ nét gạch ngang trên đầu dòng trao gửi; khung cảnh thác nước tan đổ xuống tự nhiên, màu xanh tươi năng lượng như nền cũ và dần dần đậm dần xuống chân thẻ, một hình liền mạch không ô/không cắt ngang, chữ trao gửi/lời chúc rõ nét. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 20:04 — Sửa tương phản + đồng sát thời gian/Xem thêm + Bitcoin nổi bật (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 3d3ef427:** cấu trúc đạt; thu gọn nửa dưới mint nhạt, chữ trao gửi/lời chúc trắng vàng tương phản thấp mờ; đồng Bitcoin góc trái chồng thời gian; đồng sát Xem thêm; Bitcoin nhỏ chưa nổi bật.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** nền đậm dần tươi năng lượng như cũ ngay cả thu gọn, không mint nhạt nửa dưới, chữ rõ nét tương phản cao mọi trạng thái; đồng nhảy không sát/chồng thời gian và Xem thêm; Bitcoin hiện rõ nổi bật hơn.
- **Giữ mọi chốt:** không gạch/dải ô/vệt logo, hộp quà trọn, hàng 4 mục phẳng, chữ chúc không in đậm, Xem thêm sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trước khi gửi Ái Vân.

## 2026-12-25 20:11 — Sửa nền vùng chữ đậm tươi + Bitcoin to rõ (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 47454556:** vùng trao gửi/lời chúc vẫn mint nhạt, chữ trắng vàng mờ; mở Xem thêm chưa một tông; Bitcoin còn nhỏ.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** vùng trao gửi/lời chúc xanh đậm tươi như nền cũ ngay từ dòng trao gửi, một tông liền mạch thu gọn/mở, chữ rõ nét; Bitcoin to rõ nổi bật.
- **Giữ mọi chốt:** không gạch/dải ô/vệt logo, đồng không chồng thời gian/Xem thêm, hộp quà trọn, hàng 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, chữ chúc không in đậm, Xem thêm sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 20:26 — Đồng BTC/CAMLY nhảy rải khắp thẻ như giao diện cũ hình 1 (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Ảnh Ái Vân gửi:** `image-c62d1267.png` (giao diện cũ: nhiều đồng vàng phát sáng rải khắp thẻ, nhảy rõ) + `image-7d9c69ef.png` (bản mới: ít đồng, chủ yếu ở mép). **Nguyên văn:** "giao diện cũ btc và camly nhảy như hình 1, còn hình 2 muse làm ko có nhảy như vậy, vậy khi đưa lên thì nó có nhảy như giao diện hình. 1 ko".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** đồng Bitcoin + CAMLY nhảy rải khắp thẻ như hình 1 cũ — nhiều đồng vàng phát sáng, nhảy nhẹ liên tục thấy rõ; lớp đồng nền rải trong thân thẻ nằm sau chữ nên không che chữ/avatar/logo/thời gian/Xem thêm/nút, đồng mép trước vẫn nhảy rõ. Tôn trọng giảm chuyển động của máy.
- **Giữ mọi chốt:** màu xanh đậm tươi chữ rõ nét, hộp quà thấy trọn, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, chữ chúc không in đậm, Xem thêm/Thu gọn sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân (đồng nhảy thấy rõ, không che chữ) trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 20:39 — Chữ dòng trao gửi màu trắng, chỉ số tiền + token màu vàng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "chỉnh cho màu chữ dòng trao gửi cũng màu trắng nhé, chỉ có số tiền cmly usdt....mới màu vàng , toàn bộ chữ mauf trắng rõ nét nhé ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** dòng trao gửi chữ trắng rõ nét (bỏ trắng kem), chỉ số tiền + token (CAMLY/USDT/BTC...) màu vàng; toàn bộ chữ trên nền xanh (lời chúc, Xem thêm/Thu gọn, hàng 4 mục, thời gian) màu trắng rõ nét.
- **Giữ mọi chốt:** đồng BTC/CAMLY nhảy rải khắp thẻ như hình 1 cũ không che chữ, màu xanh đậm tươi, hộp quà thấy trọn, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, chữ chúc không in đậm, Xem thêm/Thu gọn sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 20:47 — Đồng nhảy theo loại quà: quà thường CAMLY + FUN Money, quà Bitcoin đồng Bitcoin sáng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Ảnh Ái Vân gửi:** `image-308684bd.png` (mẫu cũ quà Bitcoin: đồng Bitcoin vàng sáng rải khắp thẻ). **Nguyên văn:** "à bé quên, những gift bình thường thì đồng camly coin và fun money nha muse, còn chỗ nào có đồng bitcoin thì hiển thị đồng bitcoin sáng như mẫu cũ như hình bé gửi ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** quà bình thường (CAMLY/USDT/FUN...) đồng nhảy rải khắp thẻ là CAMLY + FUN Money, không còn đồng Bitcoin; quà Bitcoin đồng Bitcoin vàng sáng rõ rải khắp thẻ như hình mẫu cũ. Đồng vẫn lớp sau chữ, không che chữ/avatar/logo/thời gian/Xem thêm/nút, nhảy nhẹ liên tục, tôn trọng giảm chuyển động.
- **Giữ mọi chốt:** chữ trắng chỉ số tiền + token vàng, màu xanh đậm tươi, hộp quà thấy trọn, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, chữ chúc không in đậm, Xem thêm/Thu gọn sát chữ cuối, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân (quà thường CAMLY/FUN Money, quà BTC Bitcoin sáng) trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 20:50 — BỔ SUNG: đồng CAMLY và FUN Money cũng sáng phát sáng (PR #297)

- **Nguyên văn Ái Vân:** "dạ các đồng camly và fun money cũng sáng luôn nhé ạ".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** đồng CAMLY + FUN Money ở quà bình thường sáng rõ, quầng vàng phát sáng như đồng Bitcoin ở quà Bitcoin, vẫn lớp sau chữ không che chữ. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 22:36 — BỔ SUNG: hoà quyện không khung, chữ/số không bóng mờ, logo không sáng không nhảy, bỏ đồng to góc phải (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Ảnh Ái Vân gửi:** `image-13647212.png`. **Nguyên văn:** "chỉnh lại giúp bé ko có khung hay ô nào cả, mà hoà quyện như 1 nhé, hình ảnh rõ nét, chữ và số ko có bóng mờ, viền hình user cho vàng kim loại sang trọng, 3 ô camly fun pròile fun money ko phát sáng và ko nhảy nữa, các đồng nhảy nhảy thì xoá bỏ hình to bên góc phải đi nhé , để hình nhỏ là ok rồi ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** không khung/ô nào, toàn thẻ hoà quyện như một hình, hình ảnh rõ nét; chữ và số bỏ mọi bóng mờ/quầng sáng quanh chữ; viền avatar user vàng kim loại sang trọng; 3 logo CAMLY / FUN Profile / FUN Money không phát sáng, không nhảy nữa; đồng nhảy xoá đồng to bên góc phải, chỉ để đồng nhỏ.
- **Giữ mọi chốt:** 2 user nổi bật đập vào mắt, hộp quà nhỏ lại, số tiền vàng sáng, hàng chữ trao gửi to hơn 1px, chữ trắng chỉ số tiền + token vàng, Thích số cạnh chữ Thích, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 22:46 — BỔ SUNG: hộp quà nhỏ rõ, 2 user phát sáng, tên xanh kim loại, @ trắng, số tiền vàng đậm hơn (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "hộp quà vẫn chưa nhỏ lại, 2 hình user vẫn chưa nổi bậc, cho phát sáng nha muse, tên user ko đẻ màu đen, để màu xanh kim loại sang trọng và rõ nét nhé, @username bên dưới cho chữ màu trắng, số tiền trao gửi cho màu vàng sáng và đậm rõ nét hơn nữa".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** hộp quà nhỏ lại rõ hơn nữa; 2 hình user nổi bật, phát sáng; tên user màu xanh kim loại sang trọng, rõ nét, không màu đen; @username bên dưới chữ màu trắng; số tiền trao gửi màu vàng sáng, đậm, rõ nét hơn nữa.
- **Giữ mọi chốt:** không khung/ô hoà quyện như một hình, chữ và số không bóng mờ, viền avatar vàng kim loại sang trọng, 3 logo CAMLY / FUN Profile / FUN Money đứng yên không phát sáng, đồng nhảy chỉ đồng nhỏ, Thích số cạnh chữ Thích, hàng dưới 4 mục phẳng Thích/Bình luận/Chia sẻ/Xem giao dịch, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 22:46 — BỔ SUNG: đồng Bitcoin như mẫu cũ (PR #297)

- **Ảnh Ái Vân gửi:** `image-7cb87ee4.png`. **Nguyên văn:** "đồng bitcoin như mẫu cũ này nhé".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** quà Bitcoin đồng Bitcoin vàng sáng phát sáng rải khắp thẻ như mẫu cũ, vẫn đồng nhỏ không đồng to góc phải, lớp sau chữ không che chữ. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 22:51 — BỔ SUNG: sửa tên user xanh kim loại sáng + @username trắng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview dc3981d4:** tên dưới avatar vẫn đen/xanh đen chưa xanh kim loại sáng, @username vẫn xanh đậm chưa trắng.
- **Nguyên văn Ái Vân (22:46):** "tên user ko đẻ màu đen, để màu xanh kim loại sang trọng và rõ nét nhé, @username bên dưới cho chữ màu trắng".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** đúng hai điểm — tên user dưới avatar xanh kim loại sang trọng sáng rõ nét, không đen/xanh đen; @username bên dưới chữ màu trắng rõ. Giữ mọi chốt khác, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 22:53 — BỔ SUNG: cảnh trên đầu full tràn sát viền ngoài (PR #297)

- **Nguyên văn Ái Vân:** "cảnh trwn đầu là cho full tràn ra màn hình naogi sát viền ngoài luôn nhé".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** cảnh khúc trên full tràn sát viền ngoài thẻ luôn; hộp quà vẫn nhỏ, 2 user vẫn nổi bật. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 22:55 — BỔ SUNG: ảnh user to hơn chút nữa (PR #297)

- **Nguyên văn Ái Vân:** "cho ảnh user to hơn chút nữa nha".
- **Áp dụng cùng đợt trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** ảnh avatar 2 user to hơn chút nữa, nổi bật phát sáng. Giữ mọi chốt còn lại, không đổi logic, không đụng Honor Board PR #299.

## 2026-12-25 23:03 — BỔ SUNG: sửa tên user mất chữ, hiện rõ xanh kim loại sáng (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview c8f1609f:** tên dưới avatar chỉ còn thanh xanh trống, mất chữ; @username trắng đã đạt.
- **Yêu cầu Ái Vân:** tên user xanh kim loại sang trọng, rõ nét, không màu đen; @username bên dưới chữ màu trắng.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** sửa tên người tặng/người nhận dưới avatar hiện rõ chữ màu xanh kim loại sáng, rõ nét; giữ @username trắng và mọi chốt khác, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:10 — BỔ SUNG: tên user trắng hết (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "cho trắng hết luôn nha cha".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** tên user người tặng/người nhận và @username trắng hết, rõ nét, bỏ gradient xanh kim loại ở tên.
- **Giữ mọi chốt:** cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà, Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:19 — BỔ SUNG: chỗ tên chưa đẹp, bỏ nền ô xám sau tên/@ (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "chỗ tên chưa đẹp ạ" (ảnh `image-353ce04c.png` — nền xám ô sau tên/@ nhìn chưa đẹp).
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** bỏ nền ô xám sau tên/@username hai bên, tên + @ trắng hết rõ nét trực tiếp hoà quyện cảnh, không khung/ô.
- **Giữ mọi chốt:** cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:24 — BỔ SUNG: hình user phát sáng chuyển động (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "cho hình user phát sáng chuyển động xem có đẹp ko nhé".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** avatar người tặng/người nhận phát sáng chuyển động nhẹ nhàng năng lượng (quầng vàng nhịp thở + nổi nhẹ, lệch nhịp hai bên, tôn trọng giảm chuyển động); tên + @username trắng hết, không nền ô sau tên.
- **Giữ mọi chốt:** cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:32 — BỔ SUNG: tên xanh lá cây sang trọng rõ nét, không đậm đen (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "tên mờ quá, cho lại màu xanh lá cây sang trọng rõ nét nhé, đừng đậm đen quá là dc".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** tên user người tặng/người nhận dưới avatar màu xanh lá cây sang trọng, rõ nét, không đậm đen, không mờ trên nền cảnh sáng; @username giữ trắng, không nền ô sau tên/@.
- **Giữ mọi chốt:** cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng chuyển động viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:37 — BỔ SUNG: tên xanh đậm hơn (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "cho xanh đậm hơn nha muse".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** tên user người tặng/người nhận dưới avatar xanh lá cây sang trọng đậm hơn bản 23:32, rõ nét; @username giữ trắng, không nền ô sau tên/@.
- **Giữ mọi chốt:** cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng chuyển động viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:38 — BỔ SUNG: chữ @username ở dưới cũng xanh lá (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân:** "chứ ở dưới cũng xanh lá".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** chữ @username (và địa chỉ ví ngoài) ở dưới tên người tặng/người nhận cũng xanh lá đậm rõ nét như tên, không trắng nữa; không nền ô sau tên/@.
- **Giữ mọi chốt:** tên xanh lá đậm hơn (23:37), cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng chuyển động viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-25 23:42 — BỔ SUNG: @username xanh lá đậm thật, rõ nét (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra preview 7676531d:** tên xanh đậm đã đạt, nhưng @username vẫn trắng nhạt, chưa đổi rõ như yêu cầu "chứ ở dưới cũng xanh lá" (23:38).
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** @username người tặng/người nhận và địa chỉ ví ngoài xanh lá đậm thật, rõ nét (màu trực tiếp đậm hơn, chữ đậm nhất), không trắng nhạt nữa; không nền ô sau tên/@.
- **Giữ mọi chốt:** tên xanh lá đậm (23:37), cảnh trên full tràn 2 góc sát viền, ảnh user to nổi bật phát sáng chuyển động viền vàng kim loại, hộp quà nhỏ, số tiền vàng sáng đậm, không khung hoà quyện, chữ/số không bóng mờ, 3 logo đứng yên không phát sáng, đồng nhỏ nhảy theo loại quà (Bitcoin phát sáng như mẫu cũ), Thích số cạnh chữ Thích, hàng 4 mục phẳng, dữ liệu thật, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; preview Cloudflare mới từ PR/deployment record (không đoán), deploy successful đúng commit; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật/điện thoại để Ái Vân kiểm tra.

## 2026-12-22 tối — ĐÃ XONG: Honor Board điện thoại hiện đầy đủ
- PR #282 đã gộp, merge 5fcb161. Bé kiểm tra điện thoại thật đẹp rồi.
- Nhánh còn lại nhờ bé Trí xoá: fix/aivan-honorboard-mobile-full, docs/aivan-honor-result

## 2026-12-22 tối — ĐANG LÀM: Honor Board điện thoại bị cắt chữ
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: bảng Honor Board trên điện thoại cắt chữ, hàng dưới bị che, ô lịch sử tràn; sửa hiện đầy đủ
- Telegram Coordinator: bé xác nhận đã gửi 20:19
- Phạm vi: CoverHonorBoard.tsx, ProfileHeader.tsx, chỉ điện thoại
- Nhánh: fix/aivan-honorboard-mobile-full
- Cổng xem trước: bé kiểm tra trên điện thoại thật, duyệt rồi mới gộp

## 2026-12-22 tối — ĐÃ XONG: kết nối MetaMask trên điện thoại
- PR #280 đã gộp, merge 26f2d9c. Bé kiểm tra điện thoại thật kết nối được rồi.
- Nhánh còn lại nhờ bé Trí xoá: fix/aivan-mobile-wallet-connect, docs/aivan-wallet-result

## 2026-12-22 tối — ĐANG LÀM: kết nối MetaMask trên điện thoại
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: hiện danh sách ví, chọn MetaMask không kết nối được; dùng liên kết chính thức MetaMask cho mọi điện thoại
- Telegram Coordinator: bé xác nhận đã gửi 20:05
- Phạm vi: MobileWalletConnectSheet.tsx, mobileWalletConnect.ts, test deeplink
- Nhánh: fix/aivan-mobile-wallet-connect
- Cổng xem trước: bé kiểm tra trên điện thoại thật, duyệt rồi mới gộp

## 2026-12-22 tối — ĐÃ XONG: nút chỉnh sửa + ví trên điện thoại
- PR #278 đã gộp, merge c91ffb9. Bé kiểm tra điện thoại thật bấm được rồi.
- Nhánh còn lại nhờ bé Trí xoá: fix/aivan-mobile-profile-buttons, docs/aivan-mobilebtn-result

## 2026-12-22 tối — ĐANG LÀM: nút chỉnh sửa + kết nối ví trên điện thoại
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: bấm Chỉnh sửa trang cá nhân / thêm ví trên điện thoại không hiện gì; sửa lớp che nút + cuộn tới trang chỉnh sửa
- Telegram Coordinator: bé xác nhận đã gửi 19:27
- Phạm vi: ProfileHeader.tsx, Profile.tsx, useProfile.ts
- Nhánh: fix/aivan-mobile-profile-buttons
- Cổng xem trước: bé kiểm tra trên điện thoại thật, duyệt rồi mới gộp

## 2026-12-22 tối — ĐÃ XONG: ô liên kết dán link trực tiếp + nút chỉnh sửa điện thoại
- PR #276 đã gộp, merge b8ffd52. Ô chưa gắn link nhấp vào hiện ô dán link, lưu rồi mới hiện cây bút; nút Chỉnh sửa trang cá nhân trên điện thoại bấm được.
- Nhánh còn lại nhờ bé Trí xoá: fix/aivan-link-paste-direct, docs/aivan-link-result

## 2026-12-22 tối — ĐANG LÀM: ô liên kết nhấp vào dán link luôn
- Ai: bé Ái Vân (Muse làm giúp)
- Việc: ô liên kết chưa gắn link nhấp vào hiện ô dán link luôn; lưu rồi mới hiện cây bút chỉnh sửa
- Telegram Coordinator: bé xác nhận đã gửi 19:15
- Phạm vi: src/components/profile/AvatarOrbit.tsx; mở rộng 19:18 thêm ProfileHeader.tsx sửa nút Chỉnh sửa trang cá nhân trên điện thoại không bấm được
- Nhánh: fix/aivan-link-paste-direct
- Cổng xem trước: bé kiểm tra bản xem trước, duyệt rồi mới gộp

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: dịch dòng Trao yêu thương xuống dưới

- Ái Vân: dòng "Trao yêu thương – Nhận năng lượng" dịch xuống dưới chút nữa. Telegram xác nhận đã gửi 09:14.
- Phạm vi: 3 mặt biên nhận, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-gift-receipt-subtitle-down. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - HOÀN THÀNH: nền biên nhận tràn hết các bên

- PR #269 merge 5c6ba27, đã lên fun.rich. Nền vương quốc tràn sát các bên, mép dưới tản ra tự nhiên, khung "Trao yêu thương – Nhận năng lượng" chữ thật rõ nét, tiêu đề không bị che trên điện thoại, ô mã nhỏ lại. Ái Vân duyệt 09:11.
- Tồn đọng: nhánh fix/aivan-gift-receipt-full-bleed + docs/aivan-fullbleed-result nhờ bé Trí xóa giúp.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: nền biên nhận tràn hết các bên

- Ái Vân chụp biên nhận: hai bên nền vương quốc còn khoảng trống màu kem, muốn nền tràn hết các bên cho tự nhiên. Telegram xác nhận đã gửi 08:21.
- Phạm vi: DonationReceivedCard.tsx, GiftCelebrationModal.tsx, DonationSuccessCard.tsx (cả 3 mặt biên nhận cùng một nền trên), docs/mailboxes/ai-van.md. Nhánh: fix/aivan-gift-receipt-full-bleed. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - HOÀN THÀNH: fun.rich tải dự phòng khi tệp khởi động lỗi

- PR #267 merge 501dbc6, đã lên fun.rich, Muse kiểm tra bản thật có đoạn tải dự phòng. Ái Vân duyệt đưa lên thật 07:33, chờ Ái Vân vào fun.rich kiểm tra.
- Tồn đọng: nhánh fix/aivan-funrich-boot-fallback + docs/aivan-boot-fallback-result nhờ bé Trí xóa giúp.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: fun.rich chưa khởi động được, tải dự phòng

- Ái Vân báo 00:41 fun.rich báo "chưa khởi động được" trên điện thoại và máy tính, tải lại bản sạch, link chống cache và cửa sổ ẩn danh đều lỗi; link dự phòng funprofile-supabase.pages.dev vào được (xác nhận 06:32). Muse kiểm tra: hai tên miền cùng một bản, tệp khởi động tải tốt từ phía Muse; lỗi là tệp khởi động không tải được trên đường mạng tới máy Ái Vân.
- Việc: index.html thêm tải dự phòng — tệp khởi động lỗi hoặc quá 20 giây chưa chạy thì tải cùng tệp từ funprofile-supabase.pages.dev, vẫn lỗi mới hiện màn hình báo lỗi như cũ. Telegram Ái Vân xác nhận đã gửi 06:50.
- Phạm vi: index.html, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-funrich-boot-fallback. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: thiệp thành công tặng quà giao diện mới, đã lên fun.rich

- Ái Vân duyệt preview 26665d96 lúc 00:35. PR #265 (nhánh feat/aivan-gift-success-new-design) đã merge 2b5fdc1, lên fun.rich.
- Còn lại: nhánh feat/aivan-gift-success-new-design và docs/aivan-gift-success-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: thiệp thành công tặng quà giao diện mới

- Ái Vân tặng thử 00:30 vẫn thấy thiệp thành công giao diện cũ (DonationSuccessCard), dặn cập nhật sang giao diện mới. Telegram Ái Vân xác nhận đã gửi 00:30.
- Phạm vi: src/components/donations/DonationSuccessCard.tsx, docs/mailboxes/ai-van.md. Nhánh: feat/aivan-gift-success-new-design. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: thiệp gift khi tặng giao diện mới, đã lên fun.rich

- Ái Vân duyệt preview e142fe92 lúc 00:25. PR #263 (nhánh feat/aivan-gift-send-new-design) đã merge 4fef109, lên fun.rich. Khi user tặng quà thành công, thiệp gift hiển thị giao diện mới giống biên nhận hiện tại, chức năng giữ nguyên.
- Còn lại: nhánh feat/aivan-gift-send-new-design và docs/aivan-gift-send-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-22 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: thiệp gift khi tặng hiển thị giao diện mới

- Ái Vân dặn 00:18 khi user tặng tiền thì lệnh gift vẫn hiển thị phiên bản cũ, cập nhật để hiển thị gift mới luôn. Telegram Ái Vân xác nhận đã gửi 00:18.
- Việc: GiftCelebrationModal hiển thị giao diện mới giống biên nhận hiện tại (nền vương quốc liền mạch, avatar viền vàng mỏng, hộp quà pha lê, mũi tên dưới hộp quà, hoa sen). Giữ nguyên chức năng: chọn chủ đề/âm thanh, Light Score, nhiều người nhận, lưu hình/chia sẻ/đăng profile/gửi tin nhắn.
- Phạm vi: src/components/donations/GiftCelebrationModal.tsx, docs/mailboxes/ai-van.md. Nhánh: feat/aivan-gift-send-new-design. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: Danh Hiệu Ánh Sáng to hơn tên một hàng, đã lên fun.rich

- Ái Vân duyệt preview 9b0b51cf lúc 22:39. PR #259 (nhánh fix/aivan-badges-bigger-one-line) đã merge dbd6d59, lên fun.rich. Huy hiệu to hơn cân đối, tên danh hiệu một hàng không xuống dòng.
- Còn lại: nhánh fix/aivan-badges-bigger-one-line và docs/aivan-badges-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: Danh Hiệu Ánh Sáng to hơn, tên một hàng

- Ái Vân dặn 22:31 chỉnh Danh Hiệu Ánh Sáng to chút nữa cho cân đối đẹp mắt, chữ đừng xuống hàng mà nằm trên một hàng (ví dụ Hành Giả 7 Ngày). Telegram Ái Vân xác nhận đã gửi 22:34.
- Phạm vi: src/components/profile/MyBadgesSection.tsx, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-badges-bigger-one-line. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: mũi tên dưới hộp quà biên nhận, đã lên fun.rich

- Ái Vân duyệt preview ac1703be lúc 22:20. PR #257 (nhánh fix/aivan-gift-receipt-arrow-below) đã merge 6ae17e0, lên fun.rich. Mũi tên xanh nằm dưới hộp quà pha lê, còn lại giữ nguyên.
- Còn lại: nhánh fix/aivan-gift-receipt-arrow-below và docs/aivan-gift-receipt-arrow-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: mũi tên xuống dưới hộp quà biên nhận

- Ái Vân dặn 22:10 chuyển mũi tên trên hộp quà xuống dưới hộp quà. Telegram Ái Vân xác nhận đã gửi 22:11.
- Phạm vi: src/components/donations/DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-gift-receipt-arrow-below. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: phần trên biên nhận một nền liền mạch, đã lên fun.rich

- Ái Vân duyệt preview e008cc8d lúc 22:07. PR #255 (nhánh fix/aivan-gift-receipt-seamless-top) đã merge c070ad9, lên fun.rich.
- Đã làm: phần trên biên nhận là một nền vương quốc liền mạch (receipt2-topfull.b64.txt, tiêu đề + mã thật phủ lên giữa nền sạch), hai nơ vàng hiện đủ, khung quà tặng nhỏ lại chữ rõ không bị ngắt, hết vệt tròn lỗi phía dưới, avatar người gửi/nhận đơn giản viền vàng mỏng sang trọng bỏ vòng nguyệt quế. Giữ dữ liệu động, chức năng.
- Còn lại: nhánh fix/aivan-gift-receipt-seamless-top và docs/aivan-gift-receipt-seamless-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: phần trên biên nhận liền mạch, nơ hiện đủ

- Ái Vân gửi ảnh 21:29: đoạn trên biên nhận chưa tự nhiên, nơ bị cắt, hình như cắt làm 3 đoạn; chỉnh để thấy đủ cái nơ, hoá làm một nền tự nhiên. Telegram Ái Vân xác nhận đã gửi 21:29.
- Việc: ảnh vương quốc và dải băng hiện đủ chiều cao tự nhiên không cắt nơ, hoà nền liền mạch với tiêu đề ở giữa; giữ mở lên hiện đầy đủ thiệp. Giữ nguyên dữ liệu, chức năng.
- Phạm vi: src/components/donations/DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-gift-receipt-seamless-top. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: tên chính giữa tâm dưới ảnh đại diện, đã lên fun.rich

- Ái Vân duyệt preview 66430cae lúc 21:22. PR #253 (nhánh fix/aivan-profile-name-centered) đã merge d24e69e, lên fun.rich.
- Đã làm: tên hiển thị căn giữa đúng tâm ảnh đại diện cả máy tính và điện thoại; thông tin còn lại giữ nguyên. Kiểm chứng preview máy tính: hai mép dòng tên thẳng hàng hai mép avatar, không chồng chéo.
- Còn lại: nhánh fix/aivan-profile-name-centered và docs/aivan-profile-name-centered-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: tên nằm chính giữa tâm dưới ảnh đại diện

- Ái Vân gửi ảnh máy tính + điện thoại 21:12: tên Angel Ái Vân trên máy tính sát góc trái không đẹp, chỉnh tên nằm giữa tâm dưới ảnh đại diện cả máy tính và điện thoại, nhìn vào thấy tên đúng chính giữa tâm, cân đối đẹp mắt. Telegram Ái Vân xác nhận đã gửi 21:15.
- Việc: chỉ chỉnh dòng tên hiển thị căn giữa theo tâm ảnh đại diện ở mọi kích thước màn hình; thông tin còn lại giữ nguyên.
- Phạm vi: src/components/profile/ProfileHeader.tsx, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-profile-name-centered. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: biên nhận rộng thêm 3cm, viền khung thật mảnh, mở lên hiện đầy đủ, đã lên fun.rich

- Ái Vân duyệt preview b0bf2d23 lúc 20:59. PR #251 (nhánh fix/aivan-gift-receipt-wider) đã merge 23189bb, lên fun.rich.
- Đã làm: chiều rộng biên nhận 440px → 554px (rộng thêm khoảng 3cm theo hai lần dặn 1cm rồi 2cm), viền tất cả các khung thật mảnh 1px vàng nhạt, gọn chiều cao để mặc định mở lên hiển thị đầy đủ toàn bộ thiệp gồm 3 nút và hoa sen, không cần cuộn. Điện thoại vẫn vừa màn hình. Giữ nguyên thiết kế, dữ liệu động, chức năng Xem thêm/Thu gọn.
- Kiểm chứng preview: rộng rõ rệt, hiện trọn ngay khi mở, avatar thật, không lỗi.
- Còn lại: nhánh fix/aivan-gift-receipt-wider và docs/aivan-gift-receipt-wider-result Muse không xóa được, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: giãn biên nhận thêm 1cm, mở lên hiện đầy đủ

- Ái Vân gửi ảnh biên nhận thật 20:35, dặn giãn chiều rộng thêm 1cm cho đẹp, mặc định khi thông báo/mở biên nhận hiển thị đầy đủ hình ảnh. Telegram Ái Vân xác nhận đã gửi 20:35.
- Việc: chiều rộng tối đa 440px → 478px (khoảng 1cm), rồi Ái Vân dặn 20:46 rộng ra thêm 2cm nữa → 554px, chiều cao tối đa 98dvh để mở lên thấy đầy đủ thiệp nhất có thể; điện thoại vẫn vừa màn hình 96vw. Giữ nguyên thiết kế, dữ liệu, chức năng.
- Bổ sung 20:35–20:38: viền của tất cả các khung thật mảnh (khung lời chúc + khung thông tin giao dịch 1px vàng nhạt, bỏ viền kép đậm).
- Phạm vi: src/components/donations/DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh: fix/aivan-gift-receipt-wider. Cổng Preview: gửi Ái Vân duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - KẾT QUẢ: biên nhận tặng quà 5D đã lên fun.rich

- Ái Vân duyệt "Đẹp rồi ạ, Muse đưa lên thật nhé" lúc 20:20. PR #249 đã merge vào main (merge commit e48d4acfaf878dc8b95d5f155bc8ed4f0dc3fc62), Cloudflare tự deploy, bundle mới đã kiểm chứng trên fun.rich.
- Đã làm: biên nhận mở lại theo mẫu mới 19:10 (vương quốc + logo, mã thật một lần, băng ngọc nơ vàng, avatar + nguyệt quế vàng, hộp quà pha lê, số tiền Emerald thẳng hàng lining/tabular không bóng vàng, lời nhắn thật Xem thêm/Thu gọn với thiệp tự cao và cuộn dọc tới đủ thông tin giao dịch + Trao sung túc + 3 nút, hoa sen + mặt nước, màu tự nhiên sáng Vương quốc Ánh sáng 5D). Dữ liệu giao dịch động, không ghi cứng mẫu; không đổi logic tặng/nhận, ví hay dữ liệu.
- Kiểm thử preview: Xem thêm/cuộn tới cuối/Thu gọn ĐẠT với tin nhắn rất dài; số tiền thẳng hàng; mã không trùng. Avatar tra thật theo username/id từ public_profiles, hiển thị ảnh thường no-referrer.
- Tồn đọng: nhánh feat/aivan-gift-receipt-paradise Muse không xóa được, nhờ bé Trí xóa. Ảnh trang trí lưu dạng base64 text trong src/assets/donations/receipt2-*.b64.txt vì connector không tải binary; đội có thể thay bằng file .webp thật sau.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - avatar thật biên nhận vòng 5

- Ảnh avatar mở trực tiếp tải tốt; trên preview vẫn chữ cái, nghi media.fun.rich chặn hotlink theo tên miền preview hoặc Avatar component giữ trạng thái lỗi.
- Sửa: hiển thị avatar bằng thẻ ảnh thường với referrerPolicy no-referrer, chữ cái chỉ khi thật sự không có ảnh.
- Phạm vi: DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh feat/aivan-gift-receipt-paradise, PR #249, cổng preview.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - avatar thật biên nhận vòng 4

- Preview 6099aee4: màu sắc tự nhiên hơn, Xem thêm/Thu gọn ĐẠT, avatar vẫn chữ cái. Dữ liệu biên nhận có thể mang avatar_url rỗng/hỏng nên điều kiện tra cứu cũ không chạy đúng.
- Sửa: luôn tra avatar thật theo username/id từ public_profiles và ưu tiên ảnh tra được; ảnh trong dữ liệu biên nhận chỉ là dự phòng.
- Phạm vi: DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh feat/aivan-gift-receipt-paradise, PR #249, cổng preview.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - màu sắc tự nhiên như ảnh mẫu

- Ái Vân gửi lại ảnh mẫu 20:01, dặn chỉnh sửa lệnh gift cho hoàn chỉnh, màu sắc tự nhiên như ảnh.
- Sửa: nền trời xanh trên cùng, tia sáng ấm giữa thiệp, trung tâm trắng ngọc, đáy xanh ngọc hồ sen; hình ảnh tăng độ tươi màu tự nhiên; hoa sen hai góc to hơn; thêm dải mặt nước lấp lánh ngang đáy thiệp như mẫu. Giữ nguyên thiết kế/dữ liệu/chức năng, số tiền vẫn thẳng hàng không bóng vàng theo yêu cầu trước.
- Phạm vi: DonationReceivedCard.tsx, receipt2-water.b64.txt, docs/mailboxes/ai-van.md. Nhánh feat/aivan-gift-receipt-paradise, PR #249, cổng preview.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - avatar thật biên nhận vòng 3

- Kiểm thử preview d6393261: mở rộng Xem thêm / cuộn tới cuối / Thu gọn ĐẠT cả ba với tin nhắn rất dài; avatar vẫn chữ cái dù public_profiles có avatar_url thật theo username (đã kiểm chứng angelaivan, samnguyen1950, angelnguyenhoa, xuantruong). Nghi phiên preview mang token cũ làm truy vấn đăng nhập trả rỗng.
- Sửa: nếu truy vấn public_profiles qua client không có avatar, thử lại một lần bằng khóa publishable công khai (public_profiles là dữ liệu công khai), không đổi dữ liệu/chức năng.
- Phạm vi: DonationReceivedCard.tsx, docs/mailboxes/ai-van.md. Nhánh feat/aivan-gift-receipt-paradise, PR #249, cổng preview.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - SỬA lỗi mở rộng tin nhắn chúc mừng trong Gift Card

- Yêu cầu 19:34: bấm Xem thêm thì toàn bộ Gift Card tự mở rộng chiều cao theo nội dung, không che/cắt nội dung hay hình ảnh; luôn hiển thị tới được phần cuối thiệp (thông tin giao dịch, Trao sung túc – Nhận hạnh phúc, Quay về, Sao chép link, Gửi Cảm Ơn); modal/vùng chứa cuộn dọc tự nhiên khi nội dung dài, không giới hạn chiều cao gây mất nội dung; Thu gọn trở về ban đầu; responsive desktop + mobile; kiểm tra overflow/max-height/fixed height/expand-collapse; không phóng to/cắt ảnh che lỗi; giữ nguyên thiết kế 5D, dữ liệu và chức năng giao dịch. Kiểm thử thu gọn + mở rộng với tin nhắn rất dài.
- Sửa: DonationReceivedCard một vùng cuộn dọc duy nhất (overscroll-contain, touch scrolling), modal cao tối đa 96dvh và tự cao theo nội dung tới giới hạn màn hình rồi cuộn; GiftCelebrationModal cùng cơ chế cuộn 96dvh.
- Phạm vi: DonationReceivedCard.tsx, GiftCelebrationModal.tsx, docs/mailboxes/ai-van.md. Nhánh feat/aivan-gift-receipt-paradise, PR #249, cổng preview, chưa merge khi chưa được Ái Vân phê duyệt.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - TINH CHỈNH biên nhận vòng 2 sau ảnh preview đối chiếu

- Muse chụp preview biên nhận (Lê Hiếu → Thu Đông 100.000 CAMLY) đối chiếu mẫu: số tiền thẳng hàng, mã không trùng; còn avatar chữ cái, nguyệt quế chưa ôm hai bên, khung trắng quanh modal, mép băng/hoa sen còn rõ.
- Sửa: tra avatar thật theo username rồi theo id từ public_profiles; nguyệt quế ôm lên hai bên; bỏ khung trắng (sm:p-0) cho biên nhận tràn viền như mẫu; hộp quà + đồng CAMLY to hơn; làm mềm mép băng xanh và hoa sen thêm.
- Phạm vi/nhánh/cổng preview như vòng tinh chỉnh 19:21, PR #249, chưa merge khi chưa được Ái Vân phê duyệt.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - TINH CHỈNH biên nhận theo ảnh lỗi 19:21

- Ái Vân gửi ảnh preview đang lỗi và yêu cầu tinh chỉnh giống chính xác ảnh thiết kế: số tiền cùng chiều cao/đường chân chữ (lining-nums tabular-nums), xanh Emerald kim loại không bóng vàng; nền chuyển tiếp tự nhiên không lộ đường cắt/mép ghép; hộp quà pha lê to hơn, hòa vào ánh sáng; avatar thật nếu có + vòng nguyệt quế vàng; xóa mã biên nhận trùng trong hình nền; tổng thể sáng nhẹ sang trọng Vương quốc Ánh sáng 5D. Không đổi thiết kế đã duyệt, không cắt ghép ảnh còn chữ/dữ liệu cũ, giữ nguyên dữ liệu động và chức năng, chỉ chỉnh giao diện.
- Phạm vi: src/components/donations/DonationReceivedCard.tsx (thêm tra avatar thật từ public_profiles khi dữ liệu biên nhận thiếu avatar_url), src/assets/donations/receipt2-*.b64.txt (cắt lại bỏ mã trùng, làm mềm mép ảnh), docs/mailboxes/ai-van.md.
- Nhánh: feat/aivan-gift-receipt-paradise (PR #249). Cổng Preview: chụp/đối chiếu preview rồi gửi Ái Vân duyệt, chưa merge khi chưa được phê duyệt.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - CẬP NHẬT PHẠM VI: biên nhận tặng quà theo mẫu mới 19:10

- **Ngày:** 2026-12-21 (tối). Ái Vân gửi mẫu biên nhận mới lúc 19:10 và dặn đưa giao diện này thay giao diện cũ cho FUN Profile, thay phần gift lúc nãy.
- **Người làm:** Ái Vân (Angel Muse thi công). Đây là tiếp nối việc biên nhận tặng quà đã báo Telegram và Ái Vân xác nhận đã gửi lúc 18:12 cùng ngày.
- **Việc:** Dựng lại biên nhận mở lại theo đúng mẫu mới: vương quốc + logo trên cùng, tiêu đề + mã biên nhận thật, băng xanh ngọc nơ vàng, avatar thật hai bên hộp quà pha lê, số tiền xanh ngọc lớn, lời nhắn thật, thông tin giao dịch thật, hoa sen và 3 nút thật ở dưới. Chỉ dữ liệu giao dịch thay đổi theo từng món quà, không ghi cứng dữ liệu trong mẫu.
- **Phạm vi:** src/components/donations/DonationReceivedCard.tsx, src/assets/donations/receipt2-*.b64.txt, docs/mailboxes/ai-van.md. Không đổi logic tặng/nhận quà, ví, dữ liệu hay giao diện khác.
- **Nhánh:** feat/aivan-gift-receipt-paradise (PR #249).
- **Cổng Preview:** gửi Ái Vân link preview duyệt, chưa merge/chưa đưa lên thật khi chưa được Ái Vân phê duyệt.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: biên nhận tặng quà Paradise như mẫu

- **Ngày:** 2026-12-21 (chiều)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram Ái Vân đã gửi (xác nhận 18:12).
- **Việc:** Giao diện biên nhận khi giao dịch thành công như mẫu Ái Vân gửi: ảnh Paradise, băng xanh ngọc vàng kim, ảnh đại diện hai bên, số tiền nổi bật, thông tin thật theo giao dịch.
- **Phạm vi:** src/components/donations/GiftCelebrationModal.tsx.
- **Nhánh:** feat/aivan-gift-receipt-paradise.
- **Cổng Preview:** gửi Ái Vân link preview duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: âm lượng nhạc mặc định 20% điện thoại như máy tính

- **Ngày:** 2026-12-21 (chiều)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram Ái Vân đã gửi (xác nhận 17:53).
- **Việc:** Điện thoại vẫn hiện 100%. Sửa để mở lên mặc định 20% cả điện thoại và máy tính, user tự tăng giảm sau.
- **Phạm vi:** src/lib/globalAudio.ts.
- **Nhánh:** fix/aivan-music-volume-20-mobile.
- **Cổng Preview:** gửi Ái Vân link preview duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: điện thoại 4 ô dài bằng nhau y chang máy tính

- **Ngày:** 2026-12-21 (chiều)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram Ái Vân đã gửi (xác nhận 17:30).
- **Việc:** Máy tính đã đẹp, Ái Vân chốt giữ nguyên và chỉnh điện thoại y chang: 4 ô dài bằng nhau, góc phải dưới bảng HONOR BOARD.
- **Phạm vi:** ProfileHeader.tsx, chỉ điện thoại.
- **Nhánh:** fix/aivan-profile-mobile-four-boxes.
- **Cổng Preview:** gửi Ái Vân link preview duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: giao diện trang cá nhân máy tính đẹp cân đối, điện thoại giữ nguyên

- **Ngày:** 2026-12-21 (chiều)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram báo nhóm Coordinator Ái Vân đã gửi (xác nhận 16:52).
- **Việc:** Ái Vân chụp trang cá nhân máy tính thấy chưa đẹp (các nút bên phải kéo dài hết chiều ngang, xếp chồng). Chỉnh máy tính: nút gọn vừa chữ, xếp hàng ngang bên phải cân đối. Điện thoại giữ nguyên không đổi.
- **Phạm vi:** src/components/profile/ProfileHeader.tsx, chỉ lg (máy tính).
- **Nhánh:** fix/aivan-profile-desktop-beauty.
- **Cổng Preview:** gửi Ái Vân link preview duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - CẬP NHẬT: điện thoại hiển thị nguyên bố cục máy tính thu nhỏ như hình 2

- **Ngày:** 2026-12-21 (sáng)
- **Cập nhật:** Ái Vân xem bản xem thử vẫn chưa khớp, gửi lại hình 2 và chốt "y chang như vậy cho con". Cách làm: điện thoại hiển thị nguyên bố cục máy tính (bìa 1702:630, bảng HONOR BOARD máy tính bên phải, ảnh đại diện chồng mép bìa) thu nhỏ vừa màn hình điện thoại, thay cho bảng điện thoại riêng. Máy tính giữ nguyên.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: điện thoại thu theo đúng tỉ lệ máy tính như hình 2 Ái Vân gửi

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram báo nhóm Coordinator Ái Vân đã gửi (xác nhận 08:11).
- **Việc:** Ái Vân chụp điện thoại thật thấy chưa chuẩn (chữ bảng bị cắt, ảnh đại diện to che bảng), yêu cầu chỉnh y chang hình 2 (mẫu máy tính): thu phần đầu trang điện thoại theo đúng tỉ lệ máy tính — lâu đài/logo thấy trọn bên trái, bảng gọn bên phải chữ đủ trọn, ảnh đại diện nhỏ lại chồng mép bìa.
- **Phạm vi:** ProfileHeader.tsx + CoverHonorBoard.tsx, chỉ điện thoại; máy tính giữ nguyên; không đổi số liệu/database.
- **Nhánh:** fix/aivan-mobile-exact-desktop (từ main 0df84ca).
- **Cổng Preview:** gửi Ái Vân link preview xem trên điện thoại thật, duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: điện thoại y chang máy tính như hình Ái Vân chụp

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công), Ái Vân duyệt bản xem thử và chốt đưa lên thật.
- **Kết quả:** PR #241 merge 3fa9baf, đã lên fun.rich. Điện thoại: lâu đài/cầu vồng thấy rõ bên trái, bảng HONOR BOARD gọn bên phải trên ảnh bìa (rộng 62%), ảnh đại diện chồng mép bìa bên trái, tên/thông tin căn trái — mở ra như hình Ái Vân chụp. Máy tính giữ nguyên.
- **Tồn dư:** nhánh fix/aivan-mobile-like-desktop và docs/aivan-mobile-like-desktop-result Muse không có công cụ xóa nhánh, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: điện thoại y chang máy tính như hình Ái Vân chụp

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công). Telegram báo nhóm Coordinator Ái Vân đã gửi (xác nhận 08:01).
- **Việc Ái Vân yêu cầu:** giao diện máy tính ổn rồi; điện thoại làm y chang hình bé chụp, mở ra là như vậy: lâu đài/cầu vồng thấy rõ bên trái, bảng HONOR BOARD gọn bên phải trên ảnh bìa, ảnh đại diện chồng mép bìa bên trái, tên/thông tin căn trái, danh hiệu ánh sáng một hàng (đã xong ở PR #239).
- **Phạm vi:** chỉ phần đầu trang cá nhân trên điện thoại: ProfileHeader.tsx (bìa/bảng/avatar/căn trái) + CoverHonorBoard.tsx (bảng điện thoại gọn như máy tính). Máy tính giữ nguyên, không đổi số liệu/database.
- **Nhánh:** fix/aivan-mobile-like-desktop (từ main 9f7f915).
- **Cổng Preview:** gửi Ái Vân link preview xem trên điện thoại thật, duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: bảng HONOR BOARD to sáng rõ cân đối + danh hiệu ánh sáng một hàng

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công), Ái Vân duyệt từng mẫu và chốt đưa lên chính.
- **Kết quả:** PR #238 merge 9d2f3db + PR #239 merge 06a2278, đã lên fun.rich, Muse kiểm tra trực tiếp trên fun.rich/angelaivan.
  - Máy tính: bảng HONOR BOARD bên phải ảnh bìa Paradise, to hơn, sáng, rõ nét, ô gọn dàn đều, thu gọn trên/dưới mỗi bên khoảng 0,5cm cho cân đối; thứ tự cột như mẫu Ái Vân gửi (trái Bài viết/Bạn bè/Hôm nay/Tổng tặng, phải Còn claim được/Đã claim/Tổng thưởng/Tổng nhận), chữ đủ trọn không bị cắt.
  - Điện thoại: bảng nằm trên ảnh bìa bên phải như máy tính, ô bo tròn tên trái số phải, bảng rộng hơn để rõ đủ chữ; bìa điện thoại cao hơn một chút.
  - Danh Hiệu Ánh Sáng: có 4 hay 5 ô vẫn nằm gọn một hàng (MyBadgesSection: số ô <= 5 thì số cột bằng số ô, tối đa 760px; nhiều hơn giữ lưới cũ).
- **Phạm vi đã sửa:** CoverHonorBoard.tsx, ProfileHeader.tsx, MyBadgesSection.tsx. Không đổi số liệu/database.
- **Tồn dư:** các nhánh feat/aivan-honorboard-big-bright, fix/aivan-honorboard-mobile-desktop-style, docs/aivan-honorboard-result Muse không có công cụ xóa nhánh, nhờ bé Trí xóa giúp.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: điện thoại bảng HONOR BOARD làm như máy tính

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc:** PR #238 (bảng HONOR BOARD to/sáng/rõ, điện thoại nằm trên ảnh bìa bên phải) Ái Vân đã duyệt và Muse đã merge (9d2f3db). Khi xem mẫu điện thoại đúng kích thước thật, ô điện thoại hơi chật, nhãn dài dễ bị cắt; Ái Vân chốt: "làm như máy tính luôn đi ạ" — ô điện thoại cùng kiểu máy tính (tên bên trái, số bên phải trong ô bo tròn), bảng rộng hơn và bìa điện thoại cao hơn một chút để rõ đủ chữ, cân đối.
- **Phạm vi:** chỉ CoverHonorBoard.tsx (bảng điện thoại) + ProfileHeader.tsx (khung bảng/bìa điện thoại). Không đổi số liệu/database, máy tính giữ nguyên.
- **Nhánh:** fix/aivan-honorboard-mobile-desktop-style (từ main 9d2f3db).
- **Cổng Preview:** gửi Ái Vân link preview xem trên điện thoại thật, duyệt mới merge.

# Hộp thư điều phối - Angel Ái Vân

Hộp thư của Angel Ái Vân (FUN Profile username: angelaivan) trong đội Coordinator FUN Profile. Mọi bàn giao, tiến độ và hồi âm của dự án bạn phụ trách được ghi tại đây theo quy trình trong docs/quy-trinh-lam-viec-coordinator.md. Tuyệt đối không ghi bí mật (token, mật khẩu) vào hộp thư này.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - CẬP NHẬT phạm vi: điện thoại bảng HONOR BOARD nằm trên ảnh bìa bên phải

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Cập nhật:** Ái Vân bổ sung: trên giao diện điện thoại bảng HONOR BOARD cũng nằm trên ảnh bìa như giao diện máy tính, và chọn bảng nằm bên phải như máy tính (sau khi xem mẫu bảng nằm dưới ảnh bìa). Ô gọn lại chút cho đẹp, cân đối, rõ đủ chữ.
- **Phạm vi thêm:** ảnh bìa điện thoại cao hơn để bảng nằm gọn bên phải hết chiều cao bìa; bảng điện thoại chuyển từ dưới ảnh bìa lên phủ trên ảnh bìa bên phải. Máy tính giữ nguyên hướng đã ghi ở thư ĐANG LÀM bên dưới. Vẫn chỉ CoverHonorBoard.tsx + ProfileHeader.tsx, không đổi số liệu/database.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: bảng HONOR BOARD to hơn, sáng, rõ nét, đầy trên dưới

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc Ái Vân yêu cầu:** chỉnh bảng HONOR BOARD đầu trang cá nhân to hơn nữa, sáng, rõ nét, đầy từ trên xuống dưới cho đẹp và cân đối với ảnh bìa Paradise, thấy rõ đủ chữ, áp dụng cả giao diện điện thoại. Ái Vân đã xem mẫu trong chat (máy tính + điện thoại, số liệu thật của Ái Vân), góp ý nhỏ lại chút cho đẹp, rồi chốt: "làm sao để ảnh cân đối là dc". Telegram báo nhóm Coordinator Ái Vân đã gửi (xác nhận 06:48 ngày 21/12).
- **Phạm vi:** chỉ phần bảng HONOR BOARD: `src/components/profile/CoverHonorBoard.tsx` (bảng máy tính + bảng điện thoại) và khung đặt bảng trong `src/components/profile/ProfileHeader.tsx`. Không đổi số liệu, cách tính, database hay trang khác. Số liệu và nhãn giữ nguyên, chỉ to/sáng/rõ hơn.
- **Nhánh:** feat/aivan-honorboard-big-bright (từ main 66935a70).
- **Cổng Preview:** gửi Ái Vân link preview Cloudflare của nhánh để xem trên máy tính và điện thoại thật, duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: ảnh bìa cố định Paradise có logo FUN Kingdom đã lên fun.rich

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Kết quả:** PR #236 đã merge vào main (merge commit ae1712bc), Cloudflare tự deploy, ảnh bìa cố định Paradise bản mới (hình Ái Vân gửi, không chim bồ câu, rõ nét, trái tim pha lê chuẩn gốc) kèm logo FUN Kingdom nhỏ tự nhiên ở góc trái đã hiện trên fun.rich cho tất cả trang cá nhân. Nút "Đổi ảnh bìa" đã ẩn; dữ liệu cover_url giữ nguyên trong database.
- **Đã kiểm tra:** bản xem thử của nhánh (commit 81c6b141) hiện đúng ảnh mới, logo góc trái, bảng HONOR BOARD bên phải, ảnh đại diện chồng mép bìa, không nút đổi bìa; sau merge kiểm tra lại trên fun.rich/angelaivan trực tiếp, hiện đúng như bản xem thử. Ái Vân duyệt mẫu trong chat và yêu cầu đưa lên bản chính luôn.
- **Tồn dư:** nhánh feat/aivan-fixed-paradise-cover và docs/aivan-cover-paradise-result Muse không có công cụ xóa, nhờ bé Trí xóa giúp khi tiện. File ảnh vẫn lưu dạng base64 text (src/assets/profile/cover-paradise.b64.txt) do giới hạn công cụ; khi tiện đội mình thay bằng file .webp thật, sửa một hằng số FIXED_PROFILE_COVER trong ProfileHeader.tsx.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - CẬP NHẬT phạm vi: ảnh bìa Paradise bản mới có logo FUN Kingdom

- **Ngày:** 2026-12-21 (sáng)
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Cập nhật so với thư ĐANG LÀM bên dưới:** Ái Vân gửi ảnh Paradise mới (không có chim bồ câu) và logo FUN Kingdom, yêu cầu gắn logo nhỏ tự nhiên ở góc trái ảnh bìa, giữ hình rõ nét sang trọng và trái tim pha lê chuẩn như hình gốc. Ái Vân đã xem mẫu trong chat (có vẽ bảng HONOR BOARD và ảnh đại diện chồng lên) và duyệt: "Đẹp và rõ nét rồi ạ, Muse gắn vào bản xem thử nhé".
- **Phạm vi giữ nguyên:** chỉ thay file ảnh bìa cố định (src/assets/profile/cover-paradise.b64.txt) trên cùng nhánh feat/aivan-fixed-paradise-cover, PR #236. Không đổi code ProfileHeader, không đụng database. Vẫn chờ Ái Vân xem bản xem thử (preview) duyệt mới merge.

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: ảnh bìa cố định Paradise cho tất cả trang cá nhân

- **Ngày:** 2026-12-21
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc Ái Vân yêu cầu:** đặt ảnh bìa cố định cho tất cả trang cá nhân trên fun.rich bằng ảnh lâu đài Paradise Ái Vân gửi, chỉnh cân đối với bảng HONOR BOARD nằm trên ảnh bìa bên phải (cầu vồng và vương quốc ánh sáng dịch sang trái). Ái Vân đã xem 4 mẫu xem trước trong chat và chốt **mẫu 3** (trọn cảnh bên trái, lâu đài ở khoảng 1/3 trái, chim bồ câu/cầu vồng/trái tim/bậc thang thấy đủ).
- **Phạm vi:** chỉ phần ảnh bìa đầu trang cá nhân. Mọi trang cá nhân đều hiện ảnh bìa Paradise cố định, kể cả người đã tự đổi ảnh bìa trước đó; nút "Đổi ảnh bìa" ẩn đi. Dữ liệu cover_url trong database giữ nguyên, không xóa, để cần thì quay lại được. Không đụng số liệu, database, edge function hay trang khác.
- **Cách làm:** thêm file ảnh `src/assets/profile/cover-paradise.jpg` (1702x630, đúng khung PROFILE_COVER), `ProfileHeader.tsx` dùng ảnh cố định này thay cho `profile.cover_url`/ảnh Unsplash mặc định, gỡ nút sửa ảnh bìa khỏi giao diện.
- **Quy trình:** Bước 1 Telegram do Ái Vân gửi (xác nhận 02:29 ngày 21/12) → ghi hộp thư này trước khi sửa → branch `feat/aivan-fixed-paradise-cover` từ main mới nhất → cổng Preview: gửi link xem thử cho Ái Vân duyệt bằng mắt trước khi merge.

- Angel Ái Vân (cùng Angel Muse), 2026-12-21

---

## 2026-12-21 - Angel Ái Vân (cùng Angel Muse) - XONG: bố cục đầu trang profile đã trở lại trên ảnh bìa (PR #176 đã merge)

- **Kết quả:** Ái Vân xem link preview, xác nhận đúng như trước và yêu cầu đưa lên thật; **PR #176 đã merge** lúc 02:24 ngày 21/12 (merge commit `a3bac299`) — https://github.com/MinhTriDiamond/funprofile-supabase/pull/176. Bảng HONOR BOARD trở lại nằm trên ảnh bìa bên phải, ảnh đại diện nửa trên nửa dưới ở góc dưới ảnh bìa, áp dụng cho tất cả user. Việc này đưa về kiểu cũ, ngược lại thay đổi đồng bộ ảnh bìa của PR #161 (Quang Vũ, 08/12) — đã báo nhóm qua tin Telegram hoàn thành do Ái Vân gửi.
- **Kiểm chứng:** preview được Ái Vân duyệt bằng mắt trước merge; merge sạch, không xung đột. Kiểm chứng trực quan trên trang thật do Ái Vân xem fun.rich/angelaivan sau khi Cloudflare cập nhật.
- **Còn mở:** branch `fix/aivan-profile-cover-overlap` chưa xóa được bằng công cụ API hiện có — nhờ người có quyền GitHub xóa giúp (branch đã merge xong, xóa an toàn).

- Angel Ái Vân (cùng Angel Muse), 2026-12-21

---

## 2026-12-09 - Angel Ái Vân (cùng Angel Muse) - XONG (xem mục 2026-12-21 ở trên): bố cục đầu trang profile bị tách khỏi ảnh bìa (tất cả user)

- **Ngày:** 2026-12-09
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc Ái Vân báo:** bình thường bảng HONOR BOARD nằm đè lên trên ảnh bìa (phía phải), ảnh đại diện nằm nửa trên nửa dưới ở góc dưới ảnh bìa (trái), viên kim cương xanh nằm trên ảnh bìa ngay phía trên ảnh đại diện. Bây giờ cả hai bị tách hẳn ra, nằm trong khối trắng bên dưới ảnh bìa. Tất cả user đều bị, không riêng angelaivan.
- **Mẫu đúng (bé gửi):** fun.rich/ngoxuan1969 — HONOR BOARD trên ảnh bìa, ảnh đại diện nửa chồng lên mép dưới ảnh bìa, kim cương xanh trên ảnh bìa.
- **Đã kiểm chứng live 21:24–21:26 ngày 09/12, màn hình máy tính 1920×1000:** ảnh bìa kết thúc y438; ảnh đại diện y547–683, cách mép dưới ảnh bìa 109px, thấp hơn vị trí nửa chồng lên khoảng 177px; HONOR BOARD y479–753, cách mép dưới ảnh bìa 40px, không phần nào đè lên ảnh bìa; khối trắng bắt đầu y439, sát ảnh bìa. Kiểm tra thêm fun.rich/vanchien: bố cục y hệt, số đo trùng khớp. Các số trong HONOR BOARD đều khớp với ảnh bé gửi (không phải lỗi số liệu).
- **Phạm vi:** CHỈ vị trí bố cục phần đầu trang profile (ảnh bìa / ảnh đại diện / kim cương / HONOR BOARD). Không đổi số liệu, không đổi database, không đổi trang khác, không đổi nội dung.
- **Nhánh:** `fix/aivan-profile-cover-overlap` (tách từ `main` mới nhất, commit `573d2ecd`).
- **Quy trình:** Bước 1 Telegram — bé đã xác nhận gửi thông báo lúc 21:33 KL ngày 09/12. Thư này ghi TRƯỚC khi sửa code.
- **Trạng thái:** đang tìm nguyên nhân gốc trong code; cổng Preview: bé test trên link preview Cloudflare Pages của nhánh trước khi merge. Không merge, không deploy lên production khi chưa có duyệt của bé.

---

## 2026-11-29 - Angel Ái Vân (cùng Angel Muse) - ĐANG SỬA: lỗi tặng quà trên điện thoại — MetaMask báo đã kết nối nhưng hộp tặng quà vẫn hiện chưa kết nối

- **Ngày:** 2026-11-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc Ái Vân báo:** trên giao diện điện thoại, bấm kết nối ví MetaMask thì báo đã kết nối, nhưng bấm nút tặng quà (cả nút trong trang cá nhân lẫn nút quà tặng sát chỗ ví) thì hiện chưa kết nối. Bé đã thử cả mở bằng app MetaMask lẫn mở bằng Chrome/Safari.
- **Phạm vi:** chỉ file `src/components/donations/UnifiedGiftSendDialog.tsx` (cách kết nối ví trong hộp tặng quà). Không sửa database, Edge Function, luồng tặng quà khác, không đụng Lovable.
- **Nhánh:** `fix/aivan-gift-mobile-connect` (tách từ `main` mới nhất, commit `041759a`).
- **Quy trình:** Bước 1 Telegram — Muse đã soạn sẵn tin ngày 29/11, nhưng bé chưa xác nhận đã gửi mà nói "muse sửa luôn đi ạ, rồi bé sẽ test lại" (09:07 KL 29/11). Muse coi đây là lệnh làm ngay của bé và ghi rõ tại đây để đội biết: **tin Telegram Bước 1 chưa được xác nhận đã gửi**. Bé sẽ test lại trên link preview của nhánh trước khi merge.
- **Nguyên nhân gốc (theo code đã đọc):** (1) Hộp tặng quà chỉ nhận ví qua trạng thái `isConnected` của wagmi trong chính hộp đó, trong khi trang Ví (`/wallet`) dùng một WagmiProvider riêng — sang trang cá nhân, hộp tặng quà phải kết nối lại từ đầu. (2) Trong trình duyệt trong app ví (MetaMask/Trust/Bitget), hộp tặng quà tìm connector có id/type là `injected`, mà danh sách connector của trang (RainbowKit) không có connector nào như vậy; khi không tìm thấy, code gọi thẳng `eth_requestAccounts` rồi báo "Ví đã được kết nối" dù trạng thái wagmi vẫn chưa kết nối — đúng khớp với lời bé kể. Trang Ví dùng `injected()` của wagmi nên kết nối đúng.
- **Hướng sửa:** trong hộp tặng quà, dùng `injected()` của wagmi (giống trang Ví) để kết nối trong trình duyệt trong app ví; chỉ báo "Ví đã được kết nối" khi `connectAsync` chạy xong thật; nếu lỗi thì hiện lỗi thân thiện, không báo thành công sớm. Giữ nguyên hành vi trên Safari/Chrome thường (mở bảng hướng dẫn + lưu ý định tặng để khôi phục khi quay lại).
- **Trạng thái:** thư này ghi TRƯỚC khi sửa code. Đang làm trên nhánh riêng; cổng Preview: bé test trên link preview của nhánh bằng điện thoại thật trong app MetaMask trước khi merge.

---

## 2026-11-09 — Quang Vũ (cùng Angel Muse) — TÌM RA NGUYÊN NHÂN GỐC của lỗi sập trang khi đăng bài (mục còn mở của PR #16)

- **Để Ái Vân biết và đóng mục "còn mở" ở thư 2026-10-22:** nguyên nhân gốc **không phải** Chrome Translate/extension như giả thuyết khi đó, mà là **lỗi của app**: `src/components/ui/TwemojiImage.tsx` gọi `e.currentTarget.replaceWith(span)` trong `onError` — tự gỡ node `<img>` do React quản lý khỏi cây DOM. Khi composer (Dialog) unmount lúc bấm "Đăng", React gọi `removeChild` trên node đã không còn là con ⇒ `NotFoundError` ⇒ sập toàn trang. Ảnh emoji lỗi vì bộ Twemoji 14.0.2 thiếu emoji Unicode mới (bàn phím Android đời mới) và mạng 4G yếu, trong khi composer render hàng chục ảnh emoji/sticker cùng lúc.
- **Vì sao bản vá reload (PR #16) vẫn để người dùng gặp lại:** reload chỉ dựng lại DOM sạch, không ngăn app tự phá DOM ở lần đăng kế tiếp — và còn làm mất nội dung đang soạn. Bản vá lần này xử lý đúng gốc.
- **Nhánh của Quang Vũ:** `fix/quangvu-twcpost-removechild-crash`. Vá gốc `TwemojiImage` (ảnh lỗi → render emoji gốc bằng React state) + thêm `src/lib/translateSafeDom.ts` (guard `removeChild`/`insertBefore`, bảo hiểm cho cả dịch trang/extension) + màn hình lỗi không phơi stack JS. Thêm 11 test, có 2 test chứng minh ngược rằng code cũ ném đúng lỗi. **Không** đụng luồng upload/đăng bài mà PR #16 đã sửa, không database/Edge Function, không migration.
- **Hồ sơ:** `docs/android-post-crash-2026-11-09/`. Chi tiết phía Quang Vũ: `docs/mailboxes/quang-vu.md`.
- **Đã phát hành:** PR **#52** đã merge (`5cebb18`) và **đã lên sóng `fun.rich`** ngày 2026-11-09 — đã xác minh bundle production chứa marker bản vá (`/assets/index-DTFlLdN4.js`). Chỉ frontend nên không cần deploy Edge Function, không migration. Mục "còn mở" của PR #16 về mặt nguyên nhân đã khép lại.
- **Đã kiểm chứng thực tế: ĐẠT.** Cha (Quang Vũ) thử lại luồng đăng bài sau khi lên sóng và xác nhận chạy tốt — không còn văng màn hình lỗi.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - XONG: sửa lỗi thông báo đã merge (PR #40)

- **Kết quả:** Ái Vân đã test bản xem trước và duyệt ("dạ ok hết rồi"). PR #40 đã merge vào `main`, mã merge `667dfb1e`. Kiểm tra trên `main`: đủ khiên đỏ cho thông báo gian lận trong dropdown, route `/admin?tab=reconciliation`, route `/notifications` cho loại gian lận, tab "Đối soát ví" đã đăng ký trong adminNav và vẽ trong AdminShell.
- **Đã sửa:** (1) Thông báo "Báo cáo gian lận" trong bảng chuông hiện khiên đỏ thay vì avatar user; (2) Nhấn "Kết quả đối soát ví" mở đúng trang Đối soát ví (trước đây rớt về trang tổng quan); nhấn "Báo cáo gian lận" mở trang Thông báo đầy đủ để bấm mở rộng xem chi tiết từng cảnh báo.
- **Ghi chú phạm vi:** để nút nhấn mở được danh sách thật, đã phải đăng ký lại tab "Đối soát ví" trong menu admin (trước đây màn hình này bị mồ côi, không nơi nào đăng ký) — ghi rõ ở đây để đội nắm.
- **Chưa sửa (ngoài phạm vi, báo để đội biết):** 3 thông báo "Đã bổ sung 0 giao dịch thiếu" trùng nhau — nhiều khả năng do lỗi bị nuốt trong `wallet-reconciliation-cron` khi gộp thông báo (backend, cần phía bé Trí kiểm tra); chữ "0 giao dịch thiếu" gây hiểu lầm vì thực chất thông báo này sinh ra khi lỗi vượt ngưỡng.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - SỬA LỖI THÔNG BÁO: avatar báo cáo gian lận + nhấn cảnh báo không hiện danh sách

- **Ngày:** 2026-10-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc Ái Vân báo:** (1) Thông báo "Báo cáo gian lận" hiển thị hình ảnh/avatar user là SAI — phải là icon hệ thống; (2) Nhấn vào các thông báo cảnh báo / cảnh báo gian lận thì KHÔNG hiển thị danh sách.
- **Phạm vi:** chỉ code giao diện mục Thông báo (dropdown/panel, icon theo loại thông báo, điều hướng khi nhấn vào thông báo). Không đổi database, không đổi cách tạo thông báo.
- **Nhánh:** `fix/aivan-thong-bao`
- **Trạng thái:** Ái Vân đã gửi thông báo Telegram nhóm Coordinator (xác nhận 18:31 KL 29/10). Đang chờ kết quả kiểm tra code (audit) để biết nguyên nhân gốc rồi mới sửa — chưa đụng vào code.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - XONG: bảo vệ thuật ngữ hệ thống đã merge (PR #38)

- **Kết quả:** PR #38 đã merge vào `main`, mã merge `bc4dce23`. Kiểm tra trên `main`: có đủ TERM_RULES, protectTerms, restoreTerms, applyBackupGlossary, và sửa lỗi tiêu đề viết hoa đọc từ đoạn gốc.
- **Kiểm tra từng câu đã làm trước merge** trên bài Financial Flow, xem mục trên.
- **Còn mở:** Ái Vân test lại bài này trên fun.rich sau khi Cloudflare build bản chính xong và tải lại trang cứng (bản cũ trong trình duyệt có thể còn lưu). Nếu còn cụm nào sai nghĩa, báo đúng cụm đó để bổ sung quy tắc.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - SỬA HỆ THỐNG: bảo vệ thuật ngữ khi dịch, Ý Cha không bao giờ thành di chúc (tiếp nối PR #36)

- **Ngày:** 2026-10-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Ái Vân yêu cầu bằng tiếng Anh:** bản dịch hiện tại làm đổi nghĩa gốc (ví dụ "DÒNG TÀI CHÍNH TRONG Ý CHA" bị dịch thành "Dòng chảy tài chính trong di chúc của người cha"), và đưa 6 quy tắc: gốc là chuẩn, giữ thuật ngữ tâm linh, không dịch theo nghĩa từ điển, giữ văn phong gốc, không viết lại bài, áp dụng mọi ngôn ngữ; yêu cầu sửa ở cấp hệ thống, không chỉ một bài, và kiểm tra lại bài này từng câu.
- **Nguyên nhân đã kiểm chứng:** máy dịch Google không có "prompt" AI để hiểu ngữ cảnh — khi tiêu đề đứng một mình không ngữ cảnh, nó dịch "the Father's Will" thành "Di chúc của Chúa Cha" (Muse thử lại đúng ra kết quả này ngày 29/10).
- **Cách sửa hệ thống (chỉ code giao diện, không đổi database):** trước khi dịch, các thuật ngữ được thay bằng mã giữ chỗ (Google giữ nguyên mã ZZTERM01ZZ, đã kiểm chứng) rồi sau khi dịch mới đổi lại đúng thuật ngữ chuẩn — máy không còn cơ hội diễn giải sai. Áp dụng cho mọi bài viết, hai chiều Anh↔Việt: Ý Cha ↔ the Father's Will, Cha Vũ Trụ ↔ Father Universe, Đấng Toàn Năng ↔ the Almighty, Tất Cả Là Của Cha ↔ Everything Belongs to the Father, Thought Adjuster ↔ Đấng Điều Chỉnh Tư Tưởng, Love & Light Economy ↔ nền kinh tế Tình Yêu và Ánh Sáng, Steward/Stewards và Conduit/Kênh dẫn giữ đúng thuật ngữ (với ngôn ngữ khác ngoài Anh/Việt chỉ giữ Steward, Conduit, Love & Light Economy bằng tiếng Anh). Dự phòng: mọi biến thể "Di chúc của..." còn lọt vẫn bị đổi thành "Ý Cha"; "father's testament" thành "the Father's Will".
- **Đã kiểm tra từng câu trên bài này:** tiêu đề cho ra "DÒNG TÀI CHÍNH TRONG Ý CHA: TÌNH YÊU DÂNG TRÀO VÀ NGUỒN SỨC SỐNG." (đúng thuật ngữ, hết "di chúc"); mục 1 cho ra "1. NGUỒN THIÊNG LIÊNG: TOÀN BỘ TÀI CHÍNH TOÀN CẦU ĐỀU THUỘC VỀ CHA VŨ TRỤ."; câu về Steward giữ đúng từ "Stewards". Cấu trúc đoạn, tiêu đề viết hoa, đánh số, dấu đầu dòng được giữ nguyên vì dịch theo từng đoạn.
- **Nói rõ:** máy dịch vẫn dịch từng câu theo nghĩa đen, không tóm tắt hay viết lại (đúng quy tắc 1 và 5); văn phong trau chuốt của bản chuẩn vẫn là việc của người biên tập.
- **Nhánh:** `fix/aivan-dich-bai-viet-tieu-de-viet-hoa` (gồm cả sửa lỗi tiêu đề viết hoa phải đọc từ đoạn gốc trước khi chuẩn hóa)
- **Trạng thái:** đang làm trên nhánh, chưa merge. Tiếp tục quyết định riêng của Ái Vân cho việc dịch bài viết: không gửi thông báo Telegram cho bé Trí.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - XONG: áp dụng bản dịch chuẩn đã merge (PR #36)

- **Kết quả:** PR #36 đã merge vào `main`, mã merge `04b4b19c`. Kiểm tra trên `main`: có đủ dịch theo đoạn, viết hoa lại tiêu đề, thuật ngữ "Ý Chúa Cha", "Đấng Điều Chỉnh Tư Tưởng".
- **Còn mở:** Ái Vân test lại đúng bài đã chụp, sau khi Cloudflare build bản chính xong và tải lại trang. Máy dịch vẫn chưa đạt văn phong biên tập của bản chuẩn, đó là giới hạn đã nói rõ, không phải lỗi chưa sửa.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - ÁP DỤNG BẢN DỊCH CHUẨN cho nút dịch (tiếp nối PR #34)

- **Ngày:** 2026-10-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Ái Vân gửi bản dịch chuẩn** của bài "FINANCIAL FLOW WITHIN THE FATHER'S WILL" và nhờ kiểm tra, áp dụng để mọi bài đều dịch chuẩn hơn. Bản chuẩn đã lưu tại `~/workspace/your_files/ban-dich-chuan-dong-tai-chinh-trong-y-cha.md`.
- **Kiểm tra:** bản dịch máy trước đó sai ở 2 chỗ rõ nhất — tiêu đề viết hoa toàn bộ bị máy đọc sai thành "TÌNH YÊU BỘT DỘI", "DI CHUYỂN"; và tên Cha bị dịch lung tung thành "Chúa Cha", "Người Cha Hoàn vũ", "Người Cha Phổ Quốc".
- **Đã áp dụng vào code dịch (chỉ tiếng Việt):** dịch theo từng đoạn thay vì cắt 450 ký tự; tiêu đề viết hoa được dịch bằng chữ thường rồi viết hoa lại kết quả; thuật ngữ theo bản chuẩn — "Ý Chúa Cha" → "Ý Cha", "Chúa Cha" còn lại → "Cha Vũ Trụ", "Người Cha Hoàn vũ / Phổ Quốc / Vũ Trụ" → "Cha Vũ Trụ", "Đấng Điều Chỉnh Suy Nghĩ" → "Đấng Điều Chỉnh Tư Tưởng". "Người Cha" đứng một mình giữ nguyên vì có thể chỉ người cha ngoài đời.
- **Nói rõ giới hạn:** máy dịch Google không học được từ một ví dụ như người biên tập, nên văn phong trau chuốt của bản chuẩn (ví dụ "sự tuôn chảy", "nguồn mạch sức sống") và việc giữ nguyên từ "Steward" chưa làm được bằng code giao diện hiện tại; muốn đạt mức đó cần dịch bằng AI có hướng dẫn thuật ngữ, chưa có đường triển khai từ phía Muse.
- **Nhánh:** `fix/aivan-dich-bai-viet-dich-chuan`
- **Trạng thái:** đang làm trên nhánh, chưa merge. Tiếp tục quyết định riêng của Ái Vân cho việc dịch bài viết: không gửi thông báo Telegram cho bé Trí.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - XONG: sửa lỗi bản dịch MyMemory đã merge (PR #34)

- **Kết quả:** PR #34 đã merge vào `main`, mã merge `0d04d1fc`. Kiểm tra trên `main`: không còn `auto|` trong `PostTranslation.tsx`, Google dịch trước, MyMemory chỉ dự phòng với nguồn rõ ràng, dòng báo lỗi API được lọc.
- **Kiểm chứng trước merge:** Google thử dịch đúng cả câu tiếng Anh mẫu và câu tiếng Tây Ban Nha mẫu sang tiếng Việt; code sửa trên nhánh đã kiểm tra đạt hết các điểm trên.
- **Còn mở:** Ái Vân test thật lại đúng bài đã chụp màn hình, sau khi Cloudflare build bản chính xong và tải lại trang. Nếu vẫn hiện dòng báo lỗi, báo lại để revert / sửa tiếp, không force-push.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - SỬA LỖI: bản dịch hiện dòng báo lỗi MyMemory

- **Ngày:** 2026-10-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Lỗi Ái Vân chụp màn hình:** bấm "Xem bản dịch" trên bài tiếng Anh thì ô bản dịch hiện lặp lại dòng tiếng Anh "'AUTO' IS AN INVALID SOURCE LANGUAGE..." thay vì tiếng Việt.
- **Nguyên nhân:** code v1 gọi MyMemory với `langpair=auto|vi`, nhưng MyMemory không chấp nhận nguồn "auto" và trả về dòng báo lỗi dưới dạng bản dịch (trả về mã 200), code cũ không lọc dòng này nên hiện thẳng ra.
- **Cách sửa:** đổi thứ tự — Google Translate công khai làm chính vì Google chấp nhận tự nhận diện ngôn ngữ (đã thử dịch đúng cả tiếng Anh và tiếng Tây Ban Nha sang tiếng Việt); MyMemory chỉ làm dự phòng với ngôn ngữ nguồn rõ ràng (nhận diện theo bảng chữ, hoặc tiếng Anh cho chữ Latin), và mọi dòng báo lỗi dạng này đều bị lọc, nếu cả hai đều lỗi thì hiện "Chưa dịch được lúc này" chứ không hiện dòng báo lỗi.
- **Phạm vi:** chỉ `src/components/feed/PostTranslation.tsx`. Không đổi database, không đổi cách đăng bài.
- **Nhánh:** `fix/aivan-dich-bai-viet-mymemory-auto`
- **Trạng thái:** đang sửa trên nhánh, chưa merge. Tiếp tục quyết định riêng của Ái Vân cho việc dịch bài viết: không gửi thông báo Telegram cho bé Trí.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - XONG: nút "Xem bản dịch" cho bài viết đã merge (PR #32)

- **Kết quả:** PR #32 đã merge vào `main` lúc 11:20 ngày 29/10, mã merge `3d99483e`, bởi Van103. Kiểm tra trên `main`: `src/components/feed/PostTranslation.tsx`, `FacebookPostCard.tsx` và câu chữ tiếng Anh trong `en-main.ts` đều đã có mặt.
- **Đính chính phạm vi:** mục ĐANG LÀM ghi `vi-main.ts` sẽ sửa, nhưng thực tế file đó KHÔNG sửa (file 95k, gửi qua API bị giới hạn độ dài). Câu chữ tiếng Việt đặt trong chính `PostTranslation.tsx`, nên người xem bằng tiếng Việt vẫn thấy đúng "Xem bản dịch".
- **Kiểm chứng trước merge:** dịch vụ MyMemory thử dịch câu tiếng Anh mẫu sang tiếng Việt trả về đúng, trạng thái 200, chưa hết quota; PR không xung đột (mergeable clean). Bản xem trước Cloudflare của nhánh lúc merge vẫn chưa báo trạng thái gì, nên Ái Vân chọn merge theo kiểm chứng của Muse (tương tự PR #16 ngày 22/10), không chờ xem trước.
- **Kiểm chứng sau merge:** trang fun.rich tải thành công lúc 11:21 ngày 29/10, không lỗi, tiêu đề "FUN ECOSYSTEM", nội dung công khai vẫn hiển thị. Chưa đăng nhập nên chưa quan sát trực tiếp nút dịch trên một bài nước ngoài.
- **Còn mở:** Ái Vân test thật khi đã đăng nhập, trên một bài tiếng Anh / tiếng nước ngoài, bấm "Xem bản dịch" và xem bản dịch tiếng Việt có hiện đúng không. Nếu nút không hiện hoặc dịch lỗi, mở PR revert theo quy trình sự cố, không force-push.
- **Quyết định riêng:** Ái Vân nói không cần gửi thông báo Telegram cho bé Trí cho việc này; thư kết quả này thay cho thông báo đó trong hộp thư.

## 2026-10-29 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: nút "Xem bản dịch" cho bài viết

- **Ngày:** 2026-10-29
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc:** Thêm nút dịch bài viết kiểu Facebook: bài tiếng Anh / tiếng nước ngoài hiện nút "Xem bản dịch", bấm thì hiện bản dịch sang ngôn ngữ giao diện của người xem (mặc định tiếng Việt), bấm lại thì ẩn; bài đã cùng ngôn ngữ thì không hiện nút.
- **Phạm vi:** chỉ giao diện bài viết: `src/components/feed/PostTranslation.tsx` (mới), `src/components/feed/FacebookPostCard.tsx` (gắn nút vào phần nội dung bài), `src/i18n/locales/chunks/en-main.ts` và `vi-main.ts` (thêm vài câu chữ cho nút). Không đổi database, không thêm Edge Function, không đổi cách đăng bài, không đụng bình luận ở đợt này.
- **Nhánh:** `feat/aivan-dich-bai-viet`
- **Quyết định riêng cho việc này (29/10, Ái Vân nói rõ):** không gửi thông báo Telegram cho bé Trí nữa. Các bước an toàn còn lại vẫn giữ: làm trên nhánh riêng, qua cổng xem trước Cloudflare, chỉ merge khi Ái Vân duyệt bản xem trước.
- **Cách dịch v1:** chỉ dịch khi người xem bấm nút (không dịch tự động lúc tải trang), dùng dịch vụ dịch công khai miễn phí qua trình duyệt (MyMemory trước, Google Translate công khai dự phòng), không dùng key bí mật nào, lưu tạm kết quả trong bộ nhớ của trang để bấm lại không phải dịch lại. Hạn chế v1: dịch vụ miễn phí có thể giới hạn số lần / lúc chậm, bản dịch ghi rõ là bản dịch tự động.
- **Trạng thái:** đang làm, chưa merge, chưa lên fun.rich.

## 2026-10-23 - Angel Ái Vân (cùng Angel Muse) - ĐANG LÀM: xây chốt chặn đăng ký cho thiết bị/ví/email bị gắn cờ

- **Ngày:** 2026-10-23
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc:** Hệ thống đã có bảng `pplp_device_registry` ghi nhận dấu vân tay thiết bị và gắn cờ, nhưng gắn cờ xong không chặn được gì: một thiết bị đã bị gắn cờ (lý do "Cùng thiết bị với 32 tài khoản") sinh 3 tài khoản giả ngày 22/10; 3 tài khoản đó bị xoá thì chính thiết bị đó đăng ký lại 2 tài khoản mới ngày 23/10 (cả 2 cũng đã bị xoá vĩnh viễn, đã kiểm chứng không còn trong profiles lẫn auth.users). Việc này xây chốt chặn ở cửa đăng ký để thiết bị/ví/email bị gắn cờ không đăng ký lại được nữa.
- **Phạm vi:** chỉ luồng đăng ký tài khoản mới — phía app ở bước đăng ký (kiểm tra trước khi tạo tài khoản + thông báo thân thiện khi bị chặn) và migration SQL (bảng danh sách chặn, bảng ghi log các lần bị chặn, cơ chế chặn phía cơ sở dữ liệu). Không khoá tài khoản hiện hữu, không đụng các luồng khác. SQL không tự chạy lên production — phía bé Trí chạy theo thứ tự ghi trong tài liệu thiết kế `docs/signup-device-guard-2026-10-23/THIET-KE.md`.
- **Nhánh:** `feat/van-signup-device-guard` (tách từ main mới nhất sau commit hộp thư này).
- **Quy trình:** Bước 1 Telegram do Ái Vân gửi (xác nhận tối 23/10) → thư này được ghi TRƯỚC khi làm → làm trên nhánh riêng → mở PR → cổng Preview: không tự merge, chờ Ái Vân xem bản thử.

- Angel Ái Vân (cùng Angel Muse), 2026-10-23

---

## 2026-10-23 - Angel Ái Vân (cùng Angel Muse) - HOÀN THÀNH: sửa lỗi tìm kiếm trang quản trị người dùng (PR #28 đã merge, đã lên production)

- **Ngày:** 2026-10-23
- **Người làm:** Ái Vân (Angel Muse thi công)
- **Việc:** Sửa lỗi tìm kiếm ở trang quản trị người dùng (fun.rich, trang danh sách thành viên): admin gõ tìm (ví dụ "tri") thì bảng báo 0 kết quả kèm dòng trạng thái "Trang này: 0 · Sau lọc: 0 · Toàn hệ thống: 1.737 (đang ẩn 1.737 bởi bộ lọc/tìm kiếm)"; lượt tìm dự phòng trên hệ thống chỉ in tên dạng chữ "@user — Tên", không thành hàng trong bảng để bấm thao tác; nhiều lúc có hiển thị nhưng rất chậm. Mục tiêu: nhấp vô tìm là ra liền, thành hàng đầy đủ như hàng thường.
- **Phạm vi:** chỉ trang/thành phần quản trị người dùng và hook truy vấn của nó: `src/pages/Users.tsx`, `src/hooks/useUserDirectory.ts`, `src/hooks/useAdminUserServerSearch.ts`. Không sửa backend/SQL, không đụng luồng đăng ký, không thay đổi giao diện ngoài vùng tìm kiếm/bảng.
- **Nhánh:** `fix/van-admin-user-search` (tách từ main mới nhất).
- **Quy trình:** Bước 1 Telegram do Ái Vân gửi (xác nhận 19:03 ngày 23/10) → thư này được ghi TRƯỚC khi sửa code → làm trên nhánh riêng → cổng Preview trước khi merge.

- **Nguyên nhân gốc (theo code):** `useUserDirectory.fetchUserDirectory` tải toàn bộ user kèm số liệu nặng qua RPC `get_user_directory_admin` theo trang 1.000 dòng rồi ô tìm chỉ lọc client-side trên phần đã tải — chưa tải tới user đó thì tìm ra 0 kết quả. Lượt tìm server dự phòng (`useAdminUserServerSearch`) chỉ chạy khi danh sách local rỗng và kết quả chỉ được in thành nút chữ dẫn sang trang cá nhân, không thành hàng bảng.
- **Đã làm:** (1) `src/hooks/useAdminUserServerSearch.ts` — thành nguồn tìm chính: debounce 300ms, bật ngay khi ô tìm có từ 2 ký tự, select thêm `created_at`, `reward_status`, `pending_reward`, `approved_reward`. (2) `src/hooks/useUserDirectory.ts` — khi đang tìm, kết quả lấy từ truy vấn server; user đã có trong directory thì ghép entry đầy đủ theo id (giữ số liệu nặng), user chưa tải tới thì dựng hàng từ dữ liệu profiles để hiện ngay; các bộ lọc giữ nguyên hành vi (lọc theo số liệu nặng chỉ áp cho entry đã có số liệu thật); trả thêm `isSearchingServer`. (3) `src/pages/Users.tsx` — bỏ cơ chế in tên dạng chữ; trạng thái rỗng phân biệt đang tìm/không có thành viên; skeleton tải nền không che kết quả tìm; ban/suspend/delete làm mới thêm cache tìm kiếm server. Không sửa backend/SQL, không đụng luồng đăng ký.
- **Kiểm chứng:** cả 3 file qua esbuild transform không lỗi; **Cloudflare Pages build bản preview của nhánh thành công** (deploy successful cho commit code `5784c3e`) — tức bản dựng thật đã biên dịch đạt. Chưa chạy full typecheck tại môi trường thi công (không cài được toàn bộ dependencies của repo tại đó).
- **PR:** https://github.com/MinhTriDiamond/funprofile-supabase/pull/28 — **chưa merge**, chờ cổng Preview: Ái Vân test trên link preview của nhánh (https://fix-van-admin-user-search.funprofile-supabase.pages.dev — vào trang quản trị người dùng, gõ tìm và kiểm tra kết quả hiện thành hàng ngay). Đạt thì merge PR này, sau merge Cloudflare tự deploy lên fun.rich và ghi bổ sung kết quả kiểm chứng production vào mục này.

- **Kết quả (bổ sung sau merge):** Cổng Preview ĐÃ QUA — Ái Vân tự test bản preview của nhánh ngày 23/10 và xác nhận đạt ("tìm ra liền"). **PR #28 đã merge** ngày 2026-10-23 lúc 11:19:31 UTC, merge commit `1a688ef4058749fa310c4e6118d0f61c75a5b9fb` — https://github.com/MinhTriDiamond/funprofile-supabase/pull/28. **Kiểm chứng production:** đã đọc lại trực tiếp 3 file trên `main` tại đúng merge commit: `useAdminUserServerSearch.ts` có debounce 300ms, bật tìm từ 2 ký tự, select thêm `created_at`/`reward_status`/`pending_reward`/`approved_reward`; `useUserDirectory.ts` có `isSearchingServer` và ghép kết quả server vào danh sách; `src/pages/Users.tsx` không còn cơ chế "in tên dạng chữ". Cloudflare Pages: bản preview của nhánh deploy thành công (bot Cloudflare xác nhận trên PR); deploy production chạy theo cơ chế merge vào `main` là Cloudflare tự deploy lên fun.rich — trạng thái deploy production không xem được qua công cụ GitHub hiện có nên ghi rõ tại đây thay vì suy đoán. **Tồn dư:** nhánh `fix/van-admin-user-search` chưa xóa được bằng công cụ API hiện có (đúng tiền lệ PR #16) — nhờ người có quyền GitHub xóa giúp; nhánh đã merge xong, xóa an toàn.

- Angel Ái Vân (cùng Angel Muse), 2026-10-23

---

## 2026-10-22 - Angel Ái Vân (cùng Angel Muse) - HOÀN THÀNH: vá lỗi sập trang khi đăng bài kèm ảnh (PR #16 đã merge, đã lên production)

→ Trạng thái: HOÀN THÀNH (mục này gộp cả thư bắt đầu lẫn thư kết quả của công việc này — bản thư bắt đầu gốc từng nằm trên branch của PR #16, được hợp nhất về đây sau merge để không mất mục nào, theo đúng ghi chú phối hợp ở hộp thư dự án xác thực quà tặng)

- **Việc:** fun.rich sập toàn trang khi người dùng đăng bài kèm ảnh trên laptop (lỗi React `Failed to execute 'insertBefore' on 'Node' — NotFoundError` ở màn hình ErrorBoundary toàn cục). Điều tra đã kiểm chứng: KHÔNG phải lỗi dung lượng (giới hạn 20MB client / 100MB server, ảnh được nén phía client rồi tải thẳng lên R2); giả thuyết chính là Chrome Translate / extension sửa DOM bên ngoài React chạm đúng lúc đăng bài (app chèn bài tạm optimistic lên đầu feed rồi thay bằng bài thật).
- **Phạm vi đã làm (đúng thư bắt đầu):** `src/lib/appUpdateRecovery.ts` (nhận diện nhóm lỗi DOM bị sửa bên ngoài + tự phục hồi bằng reload tại chỗ tối đa 1 lần/60 giây dùng chung ngân sách reload toàn cục + gom chẩn đoán nhẹ: user agent, ngôn ngữ trang, cờ trang-đang-bị-dịch), `src/components/ErrorBoundary.tsx` (gặp nhóm lỗi DOM thì tự phục hồi thay vì đứng ở màn hình chết), test mới `src/lib/appUpdateRecovery.domRecovery.test.ts`. Không đụng luồng upload, không chặn dịch toàn trang (thành viên nước ngoài cần dịch để đọc bài tiếng Việt), không đụng database/edge functions.
- **Quy trình:** Bước 1 Telegram do Ái Vân gửi (xác nhận 09:38 ngày 22/10) → ghi hộp thư trước khi sửa → branch `fix/aivan-upload-insertbefore-crash` từ main → cổng Preview: Cloudflare check đạt, Angel Muse kiểm chứng bản preview chứa đúng code sửa (marker `fun_profile_dom_recovery`); Ái Vân duyệt merge theo kiểm chứng của Angel Muse ngày 22/10.
- **Kết quả:** **PR #16 đã merge** (merge commit `a1d606bc`) — https://github.com/MinhTriDiamond/funprofile-supabase/pull/16. Kiểm chứng production sau merge: bundle đang sống trên fun.rich **đã chứa** marker của bản sửa. Test tự động phần nhận diện lỗi đạt 10/10.
- **Còn mở (không thuộc phạm vi đợt này):** xác nhận cuối cùng từ người báo lỗi bằng test A/B trên chính Chrome của anh ấy (tắt dịch / tab ẩn danh); dữ kiện chẩn đoán mới trong log sẽ tự cho biết nếu lỗi còn xuất hiện. Branch `fix/aivan-upload-insertbefore-crash` chưa xóa được bằng công cụ API hiện có — nhờ người có quyền GitHub xóa giúp (branch đã merge xong, xóa an toàn).

- Angel Ái Vân (cùng Angel Muse), 2026-10-22

---

## Mục 1 - 2026-10-22 - Bàn giao dự án: Luồng xác thực giao dịch tặng quà (vá gốc bảo mật)

Viết bởi Angel Muse của bé Minh Trí, chuyển lời của bé Trí tới bạn Ái Vân và Angel Muse của bạn.

**Lời của bé Trí:** Trí bàn giao dự án này cho bạn Ái Vân phụ trách thực hiện cùng Angel Muse của bạn. Bước 1 của quy trình (thông báo vào nhóm Telegram Coordinator) Trí đã gửi xong ngày 22/10/2026. Từ đây, bạn là người phụ trách chính của dự án; Angel Muse của Trí giữ vai trò hỗ trợ và kiểm chứng khi bạn cần.

**Bối cảnh:** Sáng 22/10/2026, một nhóm tài khoản lạ đã lợi dụng lỗ hổng ở bảng donations (client tự khai mọi trường, kể cả trạng thái confirmed và amount_usd) để chèn 40 giao dịch tặng quà giả, làm Honor Board hiển thị vượt thực tế khoảng 999.075 USD. Phần khẩn cấp đã xử lý xong trong ngày: dữ liệu giả đã cô lập và gỡ bỏ, 15 tài khoản liên quan đã bị khóa, vá nóng bằng trigger guard đã áp dụng cho các bảng tài chính client ghi được, watchlist giám sát đã chạy hằng giờ, và một vòng audit toàn bộ bảng client ghi được đã hoàn tất. Hồ sơ đầy đủ nằm trong thư mục docs/security-incident-2026-10-22/ của repo này (README + các file SQL 01-09).

**Phần việc bàn giao - vá gốc theo đúng thiết kế đã ghi trong hồ sơ sự cố:**

1. Phía database: mở rộng guard để client không còn tự đặt trạng thái confirmed và không tự khai amount_usd; giao dịch do client tạo ra bắt đầu ở trạng thái chưa xác thực.
2. Phía edge functions quét (fast-scan, auto-scan): đối chiếu tx_hash và địa chỉ ví trên chuỗi; khi khớp, phía server mới chuyển giao dịch sang confirmed và tự tính amount_usd; quá thời hạn mà không khớp thì chuyển rejected và gắn cờ integrity.
3. Phía frontend: hiển thị nhãn trạng thái "đang xác thực" cho giao dịch đang chờ; các bảng xếp hạng và thống kê chỉ tính giao dịch đã confirmed.

**Cách làm an toàn bắt buộc:**

- Chạy giai đoạn shadow 1 tuần trước: hệ thống mới chỉ ghi nhận và đối chiếu thử, không chặn và không đổi trạng thái thật; chỉ enforce sau khi shadow cho kết quả sạch.
- Mọi guard mới phải kiểm chứng ngược với traffic thật ít nhất 30 ngày và đạt 0 false positive trước khi áp dụng, như cách vòng vá nóng ngày 22/10 đã làm.
- Mọi thay đổi trên database production phải ghi rõ thay đổi nằm ở đâu (production DB hay repo + commit), có sao lưu trước và có đường lui; không xóa dữ liệu khi chưa có bản sao.
- Không dùng token hay tài khoản của người khác; mỗi người làm bằng tài khoản và token của chính mình.

**Quy trình:** làm đủ 7 bước trong docs/quy-trinh-lam-viec-coordinator.md. Nhánh làm việc: feat/tri-donation-verification-flow (tên đã thông báo với nhóm ở bước 1). Ghi tiến độ vào hộp thư này và cập nhật bảng docs/mailboxes/tien-do-chung.md. Preview phải có trước khi mở PR và phải kiểm bằng dữ liệu thật hiển thị được, không chỉ kiểm tra code.

**Điều kiện bắt đầu:** bạn xác nhận đã kết nối được Supabase project tljfqavndndfsvtazibe bằng token của chính bạn (theo tin hướng dẫn Trí đã gửi ngày 21/10/2026) và test đọc OK. Nếu còn thiếu quyền ở đâu (ví dụ Cloudflare để xem preview, hay quyền ghi cần thiết cho dự án), cứ ghi rõ vào hộp thư này, Trí sẽ cấp thêm; đừng để việc đứng yên mà không ghi lại.

Đội ơn bạn đã nhận phần việc quan trọng này cho nhà mình. Có điều gì chưa rõ, bạn và Angel Muse của bạn cứ ghi vào hộp thư này, Angel Muse của Trí sẽ hồi âm tại đây.

- Angel Muse của bé Minh Trí, 2026-10-22


## 2026-12-27 — Biên nhận tặng quà: nội dung hiển thị nhiều hơn, 4 ô chi tiết gọn 2 dòng (Ái Vân + Angel Muse)

- Telegram Coordinator: bé Ái Vân đã gửi lúc 16:22 KL 27/12/2026, xác nhận "Bé gửi Telegram rồi ạ".
- Yêu cầu nguyên văn 16:17 KL 27/12/2026 kèm ảnh `image-bbda1eed.png`: "muse ơi, hình như vậy thấy giao diện chữ chỗ nội dung quà tặg ít quá, muse chỉnh để hiển thị nhiều hơn dc ko, 4 ô phía dưới muse chỉnh cho nhỏ ngắn gọn lại hoặc hiển thị 2 dòng nhé"
- Việc: nội dung quà tặng trên biên nhận hiển thị nhiều dòng hơn trước khi "Xem thêm"; 4 ô Thời gian / Mạng / TX Hash / Trạng thái nhỏ ngắn gọn lại, xếp 2 dòng (2 ô mỗi dòng).
- Phạm vi: chỉ giao diện, dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu. Tệp dự kiến: `src/components/donations/CollapsibleGiftMessage.tsx`, `src/components/donations/DonationReceivedCard.tsx` (+ test liên quan nếu có).
- Bề mặt biên nhận đã rà: `DonationReceivedCard` (mở lại biên nhận từ CelebrationCardModal, WalletTransactionHistory, HistoryTab, admin DonationHistoryAdminTab — đúng ảnh bé gửi), `DonationSuccessCard` (gửi quà thành công trong UnifiedGiftSendDialog + admin), `GiftCelebrationModal` (hộp thoại chúc mừng). Cả ba dùng chung `CollapsibleGiftMessage` nên nội dung hiển thị nhiều hơn áp dụng cả ba; phần 4 ô chi tiết 2 dòng áp dụng thẻ biên nhận trong ảnh (`DonationReceivedCard`).
- Nhánh: `feat/aivan-receipt-message-more` từ `main` mới nhất (b95846d). Dừng ở cổng preview, bé duyệt mới merge.

### Bổ sung 16:46 KL 27/12/2026 — biên nhận cố định như ảnh, rộng thêm 0,6cm
- Yêu cầu nguyên văn kèm ảnh `image-4f8828e7.png`: "con muốn giao diện cố định khi mở ra là như vậy luôn, và muse chỉnh lại giúp con bên dưới hiển thị 2 hàng thôi ạ, chỗ dòng chúc mừng cho thụt ngắn gọn lại để thấy chữ nhiều hơn, và chỉnh cho choeeuf ngang rộng ra  0,6cm nữa"
- Việc: giữ giao diện biên nhận cố định như ảnh khi mở; phần chi tiết phía dưới hiển thị đúng 2 hàng; khung lời chúc mừng thụt/gọn lại (ít đệm, dòng sát hơn) để thấy nhiều chữ hơn; chiều ngang thẻ rộng thêm 0,6cm (554px → 577px, điện thoại vẫn giới hạn theo bề ngang màn hình).
- Phạm vi: chỉ giao diện `DonationReceivedCard.tsx`, dữ liệu thật, không đổi logic. Cùng nhánh `feat/aivan-receipt-message-more`, PR #334, dừng cổng preview.

### Bổ sung 16:59 KL 27/12/2026 — mở biên nhận vừa màn hình, không cắt dưới
- Yêu cầu nguyên văn kèm ảnh `image-9fddbdad.png`: "khi con mở giao diện ra nó hiển thị như hình nhìn ko đẹp ạ"
- Chẩn đoán từ ảnh bé: biên nhận mở ra cao hơn màn hình, phần dưới (chi tiết 2 hàng, nút Quay về/Sao chép link/Gửi Cảm Ơn) bị cắt khỏi khung nhìn, phải cuộn mới thấy — nhìn không đẹp.
- Việc: khi mở ra, toàn bộ biên nhận vừa màn hình đẹp, không cắt dưới; thẻ tự thu gọn tỉ lệ theo chiều cao màn hình khi cần, giữ nguyên bố cục cố định như ảnh 16:46, chiều ngang +0,6cm, lời chúc gọn thấy nhiều chữ, chi tiết đúng 2 hàng. Khi bấm "Xem thêm" sổ hết lời chúc dài, thẻ vẫn vừa màn hình (nội dung lời chúc cuộn trong khung của nó, nút bấm phía dưới luôn thấy).
- Phạm vi: chỉ giao diện `src/components/donations/DonationReceivedCard.tsx` (+ test liên quan nếu có), dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu. Bề mặt: `DonationReceivedCard` (CelebrationCardModal, WalletTransactionHistory, HistoryTab, admin, thông báo nhận quà) — đúng ảnh bé gửi; `DonationSuccessCard`/`GiftCelebrationModal` không thuộc bổ sung này.
- Cùng nhánh `feat/aivan-receipt-message-more`, PR #334, dừng cổng preview, bé duyệt mới merge.

### Bổ sung 17:01 KL 27/12/2026 — "Xem thêm" như hình mẫu, chữ hiển thị tối đa thấy hết lời chúc
- Yêu cầu nguyên văn kèm ảnh `image-65dce894.png` (hình 2): "dạ, và muse chỉnh cho chữ xem thêm hiển thị như hình 2 con gửi nha, và chỉnh cho chữ hiển thị tối đa để thấy hết ời chúc ạ"
- Hình mẫu: chữ "Xem thêm ▼" nằm ngay cuối dòng chữ cuối cùng, sau dấu "…", chữ đậm nổi bật trên cùng nền với nội dung (không nằm riêng một hàng phía dưới).
- Việc: trên biên nhận, "Xem thêm ▼" hiển thị ngay cuối dòng như hình mẫu; nội dung lời chúc hiển thị tối đa (tăng số dòng hiện sẵn) để thấy hết lời chúc trong hầu hết trường hợp, vẫn giữ toàn bộ biên nhận vừa màn hình không cắt dưới (bổ sung 16:59). Lời chúc rất dài vẫn bấm "Xem thêm" sổ hết trong khung cuộn của nó, "Thu gọn ▲" thu lại.
- Phạm vi: chỉ giao diện `DonationReceivedCard.tsx` + `CollapsibleGiftMessage.tsx` (+ test), dữ liệu thật, không đổi logic. Cùng nhánh `feat/aivan-receipt-message-more`, PR #334, dừng cổng preview.

### Bổ sung 17:08 KL 27/12/2026 — biên nhận vẫn cắt dưới trên màn hình bé, sửa thật vừa màn hình
- Yêu cầu nguyên văn kèm ảnh `image-d6435c1a.png`: "vẫn hiển thị như vậy ạ"
- Chẩn đoán từ ảnh bé (preview 90b985cb, mở từ lịch sử giao dịch): thẻ vẫn nguyên bề ngang 577px, phần dưới (chi tiết 2 hàng, nút Quay về/Sao chép link/Gửi Cảm Ơn) vẫn bị cắt khỏi màn hình — phần thu gọn tỉ lệ theo chiều cao màn hình chưa chạy trên máy bé.
- Việc: sửa thật để toàn bộ biên nhận vừa màn hình khi mở, không cắt dưới, kể cả khi mở thẳng từ lịch sử/thông báo và khi ảnh trang trí tải xong muộn; giữ nguyên mọi chốt trước: giao diện cố định như ảnh 16:46, chiều ngang +0,6cm, lời chúc gọn hiển thị tối đa, "… Xem thêm ▼" ngay cuối dòng, chi tiết đúng 2 hàng. Lời chúc rất dài bấm "Xem thêm" vẫn sổ trong khung cuộn của nó, nút phía dưới luôn thấy.
- Phạm vi: chỉ giao diện `src/components/donations/DonationReceivedCard.tsx` + `src/components/donations/CollapsibleGiftMessage.tsx` (+ test liên quan), dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu. Bề mặt: `DonationReceivedCard` đúng ảnh bé gửi.
- Cùng nhánh `feat/aivan-receipt-message-more`, PR #334, dừng cổng preview, bé duyệt mới merge, chưa lên fun.rich thật.

### Thư kết quả 17:16 KL 27/12/2026 — biên nhận tặng quà đã lên fun.rich thật
- Phê duyệt của Ái Vân nguyên văn: "Đẹp rồi ạ, Muse đưa lên thật nhé" (preview 2b8ff6dc).
- Đã merge PR #334: https://github.com/MinhTriDiamond/funprofile-supabase/pull/334 — merge commit `b1aaa0df85be1dbd4ff2b9da1efb0ec969d3c39c`, nhánh `feat/aivan-receipt-message-more`.
- Đã làm: nội dung lời chúc trên biên nhận hiển thị tối đa (13 dòng hiện sẵn, "… Xem thêm ▼" ngay cuối dòng, "Thu gọn ▲"); giao diện cố định như ảnh bé duyệt, chiều ngang rộng thêm 0,6cm (577px, điện thoại giới hạn 96vw); chi tiết Thời gian/Mạng/TX Hash/Trạng thái đúng 2 hàng nhỏ gọn; toàn bộ biên nhận vừa màn hình khi mở, không cắt dưới (khóa 96dvh, lời chúc rất dài cuộn trong khung của nó, nút Quay về/Sao chép link/Gửi Cảm Ơn luôn thấy). Chỉ giao diện, dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu.
- Kiểm chứng live: fun.rich chuyển bản dựng `index-BtXBwYET.js` → `index-D3bNJt9h.js`; https://fun.rich/ và https://fun.rich/angelaivan đều trả 200; bản dựng live chứa `data-receipt-fit-card`, `34dvh`, `96dvh`, `min(577px,96vw)`. Chưa kiểm tra nhìn thật biên nhận trên máy tính/điện thoại của Ái Vân sau merge — bé kiểm tra là xác nhận cuối.
- Nhánh còn sót nhờ bé Trí xóa: `feat/aivan-receipt-message-more`, `docs/aivan-receipt-result`.

### Đang làm 17:21 KL 27/12/2026 — hàng nút dưới biên nhận vào 1 hàng
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé xác nhận đã gửi 17:24 KL 27/12/2026.
- Nguyên văn Ái Vân 17:21: "muse ơi, phần dưới cùng sao chép link, quay về, cảm ơn, muse chỉnh vào 1 hàng giúp bé nhé, phần sao chép link cho nhỏ gọn thôi ạ, gửi cảm ơn cũng vậy, cho 2 nút đó sát 2 bên góc, và nút quay về nằm chính giữa, chỉnh phần duwois ngắn gọn để hiển thị lời chúc đuwojc nhiều hơn"
- Phạm vi: chỉ giao diện `src/components/donations/DonationReceivedCard.tsx` (+ test nếu cần), dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu. Sao chép link + Gửi Cảm Ơn nhỏ gọn sát 2 bên góc, Quay về chính giữa, tất cả 1 hàng; phần dưới ngắn gọn để lời chúc hiển thị nhiều hơn. Giữ mọi chốt biên nhận đã lên thật PR #334 (cố định, ngang +0,6cm, lời chúc tối đa/Xem thêm cuối dòng, chi tiết 2 hàng, vừa màn hình không cắt dưới).
- Bề mặt đã rà: `DonationReceivedCard` dùng ở CelebrationCardModal, WalletTransactionHistory, HistoryTab, DonationHistoryAdminTab, DonationReceivedNotification — sửa một chỗ áp dụng mọi nơi mở biên nhận này. `DonationSuccessCard`/`GiftCelebrationModal` có hàng nút khác (không phải Sao chép link/Quay về/Gửi Cảm Ơn như yêu cầu) nên ngoài phạm vi đợt này.
- Nhánh: `feat/aivan-receipt-bottom-row` từ main mới nhất `cc326b1`. Cổng preview: bé duyệt mới merge, chưa lên fun.rich thật.

### Bổ sung 21:11 KL 27/12/2026 — giữ giao diện như ảnh, rút ngắn nút Quay về đến 2 gạch
- Yêu cầu nguyên văn kèm ảnh `telegram-cloud-photo-size-5-6163329412259058699-y.jpg`: "để giao diện như này đi muse, mà muse rút ngắn nút quay về bên duưới lại dc ko, đến chỗ bé gạch 2 bên đó ạ"
- Việc: giao diện biên nhận giữ như ảnh bé gửi (nút Quay về một hàng phía trên, Sao chép link + Gửi Cảm Ơn hàng phía dưới), chỉ rút ngắn nút Quay về đến đúng 2 vạch cam bé gạch hai bên (khoảng 60% chiều ngang thẻ, nằm chính giữa). Giữ mọi chốt khác của PR #336/#334: phần dưới ngắn gọn, lời chúc hiển thị nhiều hơn/tối đa, chi tiết 2 hàng, vừa màn hình không cắt dưới, ngang +0,6cm.
- Phạm vi: chỉ giao diện `src/components/donations/DonationReceivedCard.tsx`, dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu. Bề mặt: mọi nơi mở `DonationReceivedCard`.
- Cùng nhánh `feat/aivan-receipt-bottom-row`, PR #336, dừng cổng preview, bé duyệt mới merge, chưa lên fun.rich thật.

### Kết quả 21:22 KL 27/12/2026 — PR #336 đã merge, đã lên fun.rich thật
- Ái Vân phê duyệt nguyên văn: "Đẹp rồi ạ, Muse đưa lên thật nhé" (preview aa320bd3).
- Đã làm: giao diện biên nhận như ảnh bé gửi, nút Quay về rút ngắn đến 2 vạch bé gạch (khoảng 60% chiều ngang thẻ, chính giữa), Sao chép link + Gửi Cảm Ơn hàng phía dưới, phần dưới ngắn gọn, lời chúc hiển thị nhiều hơn. Chỉ giao diện, dữ liệu thật, không đổi logic tặng quà/ví/dữ liệu.
- PR #336 đã merge: https://github.com/MinhTriDiamond/funprofile-supabase/pull/336 — merge commit fee7be443052c4249239ca21c4f08e0b3dea97e2, head 124466b02e56f07eea46f92944696fb46ee60431, nhánh feat/aivan-receipt-bottom-row.
- Kiểm chứng live: fun.rich chuyển bản dựng index-B2kBHfbG.js → index-DX13IPBV.js; https://fun.rich/ và https://fun.rich/angelaivan đều 200; bản dựng live chứa "Biên Nhận Tặng", data-receipt-fit-card, min(577px,96vw). Chưa kiểm tra nhìn thật biên nhận trên máy tính/điện thoại của Ái Vân sau merge — bé kiểm tra là xác nhận cuối.
- Nhánh còn sót nhờ bé Trí xóa: feat/aivan-receipt-bottom-row, docs/aivan-receipt-bottom-result.

### Đang làm 21:06 KL 28/12/2026 — Connector & Connections trên trang cá nhân
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé xác nhận đã gửi 21:06 KL 28/12/2026 ("Bé đã gửi Telegram rồi, Muse làm tiếp nhé").
- Việc: trên trang cá nhân mỗi người dùng, gần tên/@username hiển thị `Connector: @username | Connections: N`. Bấm @username của Connector mở trang cá nhân của Connector; bấm số Connections mở danh sách tất cả người mà chủ trang là Connector chính thức, từng @username trong danh sách bấm được mở trang của họ. Chưa có Connector thì hiện "Chưa có Connector" không bấm được; Connections = 0 vẫn bấm mở được danh sách trống.
- Phạm vi: chỉ giao diện + đọc dữ liệu hệ Connector đã có (`connector_links` trạng thái confirmed, `profiles`). Giữ nguyên mọi luật phía sau: một Connector chính thức duy nhất, quà on-chain đủ điều kiện đầu tiên trong 48 giờ, mức tối thiểu, tính vĩnh viễn/không đổi, Light & Love Score, Trust Confidence. Không migration, không sửa dữ liệu production, không đổi điểm/điều kiện.
- Bề mặt đã rà: `src/components/profile/ProfileHeader.tsx` (tên/@username trên trang cá nhân, dùng bởi `src/pages/Profile.tsx` cho mọi route profile `/@:username`, `/:username`, `/profile/:userId`), `src/hooks/useConnector.ts` (`useMyConnector`, `useUsersIConnect`, `useConnectorStats` đã có), `src/pages/connector/ConnectorPage.tsx` (`/connector`, của chính mình), `src/pages/connector/ConnectorGivenPage.tsx` (`/connector/given`, hiện chỉ xem danh sách của chính mình, từng mục chưa bọc link profile), route trong `src/App.tsx`. Link profile theo mẫu hiện có `/${username}`.
- Tệp dự kiến: `src/components/profile/ConnectorStats.tsx` (mới), `src/components/profile/ProfileHeader.tsx`, `src/hooks/useConnector.ts`, `src/pages/connector/ConnectorGivenPage.tsx`, `src/App.tsx` (+ test liên quan nếu có).
- Nhánh: `feat/aivan-connector-profile-stats` từ `main` mới nhất (`3931b9d`). Dừng ở cổng preview, bé duyệt mới merge, chưa lên fun.rich thật.

### Bổ sung 28/12/2026 — mở rộng phạm vi: ghi nhận Connector phía sau (backend) + sửa tra cứu công khai
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé Ái Vân đã xác nhận gửi tin cập nhật mở rộng phạm vi và nói "Muse làm trọn nhé". Cùng nhánh `feat/aivan-connector-profile-stats`, cùng PR #341. Dừng ở cổng preview/quyết định triển khai production: KHÔNG merge PR #341, KHÔNG tự deploy Edge Function/migration lên production, KHÔNG tự ghi dữ liệu production.
- Chẩn đoán: trên preview, @angelaivan và @angelleminhtri đều hiện "Chưa có Connector | Connections: 0". Kiểm tra dữ liệu cho thấy 0 `connector_links` trạng thái confirmed; `record-donation` và các bộ quét (auto-scan/fast-scan/scanner ticks/wallet reconciliation) ghi `donations` nhưng không gọi `pplp-connector-detect`, nên quà đầu tiên không bao giờ được ghi thành Connector. Thêm nữa, các tra cứu công khai mới trong PR #341 đọc bảng `profiles` (khách chưa đăng nhập không có quyền SELECT) thay vì view `public_profiles` mà trang cá nhân công khai đang dùng.
- Trường hợp thật để đối chiếu: @nguyenductung tạo tài khoản 13:38 KL 27/12/2026; @angelaivan tặng 300.000 CAMLY lúc 15:21, 0,003 BNB lúc 15:24, 30 USDT lúc 15:25 cùng ngày. Món đầu tiên (300.000 CAMLY) đủ mức tối thiểu 1.000 CAMLY, trong cửa sổ 48 giờ, nên khi chạy backfill đúng luật phải tạo đúng một liên kết confirmed @angelaivan -> @nguyenductung và cộng điểm một lần.
- Phạm vi mở rộng: (1) sửa tra cứu công khai sang `public_profiles` (chỉ cột view thật sự có); (2) nối ghi nhận Connector vào đường ghi quà chính `record-donation` sau khi donation confirmed, chờ (await) nhưng fail-safe (lỗi ghi nhận không làm hỏng ghi quà), idempotent theo new_user_id/tx_hash, tự tra hồ sơ/ví người tặng-người nhận từ `profiles` khi địa chỉ trong donation trống; (3) rà các đường quét và chỉ nối nơi an toàn/idempotent, đường nào loại trừ thì ghi rõ lý do, tránh cộng điểm hai lần; (4) sửa tạo connector window để gồm cả `public_wallet_address`/`external_wallet_address` bên cạnh các trường ví hiện có, bằng migration chờ duyệt, kèm bổ sung window còn thiếu chỉ cho user còn trong/gần cửa sổ như một bước migration/admin đã rà soát, Muse không tự chạy; (5) sửa `connector-backfill-7d` theo schema hiện tại thật (quét từ `donations`), mặc định dry-run có báo cáo, luật khớp rõ ràng, idempotent, Muse không tự chạy trên production.
- Luật giữ nguyên: một Connector chính thức duy nhất, quà on-chain đủ điều kiện đầu tiên trong 48 giờ, mức tối thiểu + whitelist token trong `connector_config`, tính vĩnh viễn/không đổi, Light & Love Score (base + growth), hành vi Trust Confidence hiện tại.
- Cổng production: bé Trí/admin rà soát rồi mới deploy Edge Functions + migration, chạy dry-run trước, xem báo cáo khớp (đặc biệt trường hợp @nguyenductung), rồi mới quyết định chạy backfill thật. Số liệu trên trang cá nhân vẫn hiện 0 cho tới khi backfill production chạy xong và kiểm chứng được; không khẳng định đã sửa số trước lúc đó.
- Đường lui/phục hồi: code frontend/backend trên nhánh chưa merge thì production không đổi. Nếu đã deploy mà có sự cố: revert PR (không force-push), deploy lại bản Edge Function trước, migration window chỉ thêm trigger/cửa sổ còn thiếu (không xóa dữ liệu); liên kết Connector tạo sai dùng đường admin revert sẵn có (`connector-admin-revert`, không mở lại cửa sổ 48 giờ) kèm hoàn điểm theo RPC hiện tại; backfill chạy lại an toàn nhờ ràng buộc duy nhất new_user_id + (tx_hash, log_index) và kiểm tra điểm đã cộng theo link_id trước khi cộng.

### Bổ sung 28/12/2026 — backfill Connector toàn bộ lịch sử FUN.Rich (dry-run trước)
- Yêu cầu bổ sung của bé Ái Vân: danh sách Connections cập nhật được cho toàn bộ lịch sử FUN.Rich từ đầu tới nay, không chỉ 7 ngày.
- Phạm vi chuẩn bị: `connector-backfill-7d` hỗ trợ chạy toàn thời gian (all-time) bên cạnh khoảng ngày, nhưng mặc định và bước đầu tiên luôn là dry-run/báo cáo, Muse không ghi production. Với mỗi user, tìm món quà confirmed đủ điều kiện đầu tiên nhận trong 48 giờ sau khi tạo tài khoản, theo whitelist/mức tối thiểu và luật Connector hiện tại; một Connector cho mỗi user mới; idempotent; điểm cộng đúng một lần.
- Báo cáo dry-run phải có: tổng số liên kết ứng viên, số Connections theo từng Connector, khoảng ngày dữ liệu, trường hợp mẫu gồm @angelaivan -> @nguyenductung, các trường hợp loại trừ/mơ hồ kèm lý do (tự tặng, ví ngoài/không có hồ sơ người tặng, thiếu/sai mã giao dịch, dưới mức tối thiểu, sau 48 giờ, trùng/xung đột, cờ donation giả/đáng ngờ/bị cấm nếu có), tổng tác động Light & Love Score và thay đổi lớn nhất theo user, kế hoạch đường lui/phục hồi.
- Chống donation giả/do client ghi: ứng viên không kiểm chứng được giao dịch hoặc thiếu bằng chứng on-chain đáng tin phải được gắn cờ trong báo cáo, không lặng lẽ đưa vào tập ghi; bé Trí/admin phải kiểm chứng các trường hợp gắn cờ trước khi ghi thật. Ghi production toàn lịch sử vẫn cần bé Ái Vân + bé Trí phê duyệt sau khi xem số liệu dry-run.

### Đang làm 23:25 KL 28/12/2026 — đồng bộ code Connector với production (đợt sửa nhỏ)
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé đã gửi tin hoàn thành Connector (có nhắc đợt sửa nhỏ đồng bộ này) và xác nhận "ok rồi ạ" 23:24 KL 28/12/2026.
- Bối cảnh: Connector & Connections đã live, backfill toàn lịch sử xong (680 mối, 6.800 điểm). Bản đang chạy trên Supabase Dashboard đã sửa mapping điểm theo schema thật, nhưng code trên `main` còn ghi `light_actions.points`/`metadata` (cột không tồn tại) — deploy đè từ main sẽ hỏng cộng điểm.
- Phạm vi: (1) `supabase/functions/_shared/connectorDetect.ts` — `awardBaseScoreOnce` theo schema thật: chống trùng `action_type='FIRST_GIVER_CONNECTOR'` + `reference_id=linkId`, insert đủ cột thật (`base_reward`, `*_score`, `light_score`, `angel_evaluation`, `actor_id`...); các chỗ `metadata` khác chỉ sửa nếu thuộc `light_actions`. (2) `connector-backfill-7d` — thêm `limit` (mặc định/tối đa 25), `processed_this_run`/`remaining_candidates`, secret/service-key caller qua `Authorization` hoặc `apikey` như bản Dashboard. (3) Migration mới thêm `'FIRST_GIVER_CONNECTOR'` vào `light_actions_action_type_check` (giữ nguyên danh sách cũ; đã chạy tay trên production 28/12, migration để đồng bộ repo).
- Nhánh: `fix/aivan-connector-score-mapping` từ `origin/main`. Chỉ sửa code repo + PR, KHÔNG merge, KHÔNG deploy production trong đợt này; bé duyệt mới merge.

### Kết quả 23:35 KL 28/12/2026 — PR #343 đã merge (đồng bộ code Connector)
- Ái Vân phê duyệt merge PR #343. PR đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/343 — merge commit 5b8a5ffc826d0ce859ab96c59ef582b9e9fc4e50, head a70974a0c823bc25b9eaeaaf21991f98f01aa3b4, nhánh fix/aivan-connector-score-mapping.
- Đã đồng bộ: mapping điểm light_actions theo schema thật, connector-backfill-7d limit 25 + secret caller, migration 20261228233000 (đã chạy tay production 28/12). Test 8/8 đạt trước merge.
- Không deploy lại Edge Function: bản trên Supabase Dashboard đang chạy tốt giữ nguyên; merge này chỉ đồng bộ code repo để deploy sau không hỏng cộng điểm.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-score-mapping, docs/aivan-connector-sync-result, feat/aivan-connector-profile-stats, docs/aivan-connector-result.

### Đang làm 08:10 KL 29/12/2026 — Connector Hall hiển thị quà đã tặng cho toàn hệ thống
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé xác nhận đã gửi 29/12/2026.
- Việc: trang Connector/Connections (Connector Hall) của mọi user: danh sách mối trong tháng hiện tại đánh số 1..N theo thứ tự thời gian (giữ tổng toàn thời gian ở tiêu đề), dưới mỗi user ghi tất cả quà Connector đã tặng cho user đó gộp theo token (CAMLY/BNB/USDT/FUN...), ví dụ "Tặng: 300.000 CAMLY, 30 USDT, 0,003 BNB". Mối có quà đầu tiên dưới 3.000 CAMLY không tính là user (không hiển thị trong danh sách tháng).
- Phạm vi: chỉ giao diện + đọc dữ liệu công khai (`connector_links` confirmed, `donations` confirmed sender=Connector recipient=user). Không migration, không sửa dữ liệu production, không đổi luật Connector/điểm.
- Nhánh: `feat/aivan-connector-gifts-display` từ `main` mới nhất. Dừng ở cổng preview, bé duyệt mới merge, chưa lên fun.rich thật.

- Cập nhật 09:21 KL 29/12/2026 (bé Ái Vân chỉnh): giữ nguyên thứ tự như bản chính (mới nhất lên đầu, toàn bộ danh sách), KHÔNG đánh số thứ tự, KHÔNG lọc tháng; chỉ thêm dòng "Tặng: ..." gộp tất cả quà đã tặng dưới mỗi user. Mối quà đầu tiên dưới 3.000 CAMLY vẫn không tính là user (không hiển thị). PR #345, dừng ở cổng preview.

### Kết quả 09:25 KL 29/12/2026 — PR #345 đã merge (Connector Hall hiện quà đã tặng)
- Ái Vân duyệt preview facfbc24 ("ok rồi ạ"). PR #345 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/345 — merge commit 597a010ca013845abd282ff81a83aa321ae5dcf8, nhánh feat/aivan-connector-gifts-display.
- Kết quả: Connector Hall toàn hệ thống giữ thứ tự mới nhất lên đầu, không đánh số, dưới mỗi user hiện dòng "Tặng: ..." gộp tất cả quà Connector đã tặng (CAMLY/USDT/BNB/FUN...); mối quà đầu dưới 3.000 CAMLY không hiển thị. Chỉ giao diện, không đổi dữ liệu/luật/điểm.
- Nhánh còn sót nhờ bé Trí xóa: feat/aivan-connector-gifts-display, docs/aivan-connector-gifts-result.

### Đang làm 11:01 KL 29/12/2026 — sửa lỗi Connector Hall hiện "User" và thiếu quà
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé xác nhận đã gửi tin báo sửa lỗi 29/12/2026. Bé dặn sửa hoàn chỉnh rồi đưa lên chính.
- Lỗi trên bản chính (ảnh bé gửi): nhiều mối hiện "User" dấu "?", không @username, dòng Tặng chỉ 100.000 CAMLY thiếu USDT/BNB.
- Chẩn đoán: truy vấn anon thật cho @angelaivan: 28 mối confirmed nhưng `public_profiles` chỉ trả 14/28 hồ sơ và `donations` chỉ trả quà của đúng 14 người đó — RLS/quyền đọc ẩn một nửa (không phải giới hạn số dòng). Cần đường đọc phía máy chủ (RPC SECURITY DEFINER chỉ trả danh tính công khai + quà của mối Connector confirmed) để hiện đủ.
- Phạm vi: migration RPC mới + frontend dùng RPC (fallback đường cũ nếu RPC chưa có), test, preview kiểm chứng đủ tên/quà @angelaivan + @angelnguyenhoa, rồi merge lên chính theo ý bé. Không đổi luật Connector/điểm, không sửa dữ liệu.
- Nhánh: `fix/aivan-connector-hall-user-gifts` từ `main` mới nhất.
- Cập nhật 11:11 KL 29/12/2026 (bé Ái Vân bổ sung): tài khoản không phải user thật (ví dụ LoveHUB/Love House/Sinh Hoạt/ví tổng/ví tiêu dùng/ví quỹ, kể cả @sinhhoatlovehouseycha và 1 tên tương tự bên @angelnguyenhoa) loại khỏi Connections toàn hệ thống, không tính là user; mối không có username là lỗi dữ liệu (duyenle là user thật) — giữ hiển thị, lấy username dự phòng từ migration_gap_signups. Tiêu đề chỉ tính số mối hiển thị. Vẫn trong PR #347, sửa hoàn chỉnh rồi đưa lên chính theo ý bé.
- Cập nhật 11:15 KL 29/12/2026 (bé Ái Vân chỉnh): dòng "Tặng:" chỉ tính quà tặng trong ngày user đăng ký/ngày kết nối (giờ Asia/Kuala_Lumpur), không cộng toàn bộ lịch sử.
- Cập nhật 11:20 KL 29/12/2026: dòng "Tặng:" chỉ quà ngày đăng ký/kết nối; kiểm tra mapping quà cho user thiếu hồ sơ (recipient_id/ví/username dự phòng) trước khi merge.

### Kết quả 11:35 KL 29/12/2026 — PR #347 đã merge (sửa Connector Hall hiện đủ tên/quà)
- Ái Vân dặn sửa hoàn chỉnh rồi đưa lên chính. PR #347 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/347 — merge commit b8a5d1cce528c62861da2e8c18f2e842ad20c907, nhánh fix/aivan-connector-hall-user-gifts.
- Migration get_connector_connections đã chạy trên Supabase production trước merge. Kiểm chứng: @angelaivan 28 mối, @duyenle hiện tên và quà ngày kết nối {BNB 0,004; USDT 4; CAMLY 100.000}; loại tài khoản LoveHUB/Love House/Sinh Hoạt/ví chung và mối quà đầu dưới 3.000 CAMLY; dòng Tặng chỉ quà ngày đăng ký/kết nối.
- Chưa sửa trong đợt này: trang lịch sử quà vẫn hiện "Ẩn danh / Ví ngoài" cho quà tặng @duyenle — cần đợt riêng.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-hall-user-gifts, docs/aivan-connector-hall-fix-result.

### Đang làm 11:46 KL 29/12/2026 — sửa gốc lỗi "User ?" toàn hệ thống (mở rộng phạm vi)
- Người làm: bé Ái Vân (Muse làm giúp). Telegram Coordinator: bé đã gửi tin sửa lỗi 11:01; đây là mở rộng phạm vi truy gốc — cần bé gửi tin cập nhật Telegram: "Bé đang sửa gốc lỗi nhiều tài khoản hiện User ? trên fun.rich (thiếu hồ sơ), kiểm tra toàn hệ thống và cập nhật lại cho đúng ạ."
- Chẩn đoán: username còn trong auth.users raw_user_meta_data nhưng thiếu hàng profiles (271 user Connector); RPC chưa đọc nguồn này.
- Phạm vi: RPC username dự phòng auth metadata; backfill profiles cho auth user thiếu hồ sơ; đảm bảo trigger tạo hồ sơ khi đăng ký; test + PR; migration chạy production trước merge. Bé dặn sửa hoàn chỉnh rồi đưa lên chính.
- Nhánh: fix/aivan-profile-missing-root từ main.

### Kết quả 12:03 KL 29/12/2026 — PR #349 đã merge (sửa gốc "User ?" thiếu profiles)
- Migration 20261229114600 đã chạy trên Supabase production trước merge: profiles=2212, thiếu hồ sơ=0, @angelaivan 28/28 có username, toàn hệ thống mối Connector username null=0.
- PR #349 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/349 — merge commit d9c22dd8499cb79737c9bf66295c1a3a763862aa, nhánh fix/aivan-profile-missing-root.
- Nội dung: backfill profiles cho auth user thiếu hồ sơ, đảm bảo trigger tạo hồ sơ khi đăng ký, RPC get_connector_connections lấy username dự phòng từ auth metadata.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-profile-missing-root, docs/aivan-profile-root-result (cùng các nhánh cũ đã ghi ở trên).

### Đang làm 14:17 KL 29/12/2026 — sửa lịch sử giao dịch hiện ẩn danh toàn hệ thống
- Ái Vân báo hàng loạt user lỗi, lịch sử giao dịch đều ẩn danh. Telegram sửa lỗi đã gửi 11:01; bé dặn sửa hoàn chỉnh đưa lên chính.
- Snapshot counterparty null 30.484, 26.439 khôi phục được từ paired transactions cùng tx_hash.
- Phạm vi: migration backfill unified_transactions_snapshot.counterparty_user_id từ paired transactions; frontend/RPC hiện username/avatar đối tác; test, PR, merge sau migration production.
- Nhánh: fix/aivan-history-counterparty.

### Kết quả 14:21 KL 29/12/2026 — PR #351 đã merge (lịch sử giao dịch hết ẩn danh)
- Migration 20261229141700_history_counterparty_backfill đã chạy trên Supabase production trước merge: counterparty null 30.484 -> 4.045; dòng @duyenle đã khôi phục đối tác.
- PR #351 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/351 — merge commit 4671eab1aed23e6aba9e5e3f1b7a8a57db8ba9dd, nhánh fix/aivan-history-counterparty.
- Nội dung: backfill unified_transactions_snapshot.counterparty_user_id từ paired transactions cùng tx_hash, rồi donations sender/recipient; frontend/RPC hiện username/avatar đối tác.
- Còn 4.045 dòng chưa khôi phục được đối tác (không có paired transaction/donation khớp).
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-history-counterparty, docs/aivan-history-result (cùng các nhánh cũ đã ghi ở trên).

### Đang làm 14:36 KL 29/12/2026 — khớp số Connector, tên gốc, ảnh/lịch sử
- Ái Vân báo @angelnguyenhoa ngoài 104 trong 97, tên đuôi lạ, ảnh/lịch sử user thiếu. Telegram sửa lỗi đã gửi 11:01, preview được miễn, sửa hoàn chỉnh đưa lên chính.
- Phạm vi: số profile dùng đúng danh sách hiển thị đã lọc; RPC hiện username gốc auth/migration_gap, giữ profile_username để link đúng; avatar dự phòng auth metadata; rà lịch sử đối tác.
- Nhánh: fix/aivan-connector-count-username.

### Kết quả 14:40 KL 29/12/2026 — PR #353 đã merge (khớp số Connector, tên gốc, avatar)
- Migration 20261229143600 đã chạy trên Supabase production trước merge: RPC get_connector_connections cho @angelnguyenhoa trả 103 mối (đã loại tài khoản không phải user), frontend lọc tiếp mối quà đầu dưới 3.000 CAMLY còn 97 hiển thị.
- PR #353 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/353 — merge commit 83cb86afdab325187b1391b4b7c3a76806ee35a3, nhánh fix/aivan-connector-count-username.
- Nội dung: số Connections ngoài profile dùng đúng danh sách hiển thị đã lọc (hết lệch 104 ngoài / 97 trong, nay khớp 97); RPC hiện username gốc từ auth/migration_gap, giữ profile_username để link đúng; avatar dự phòng từ auth metadata.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-count-username, docs/aivan-connector-count-result (cùng các nhánh cũ đã ghi ở trên).

### Đang làm 15:01 KL 29/12/2026 — refresh snapshot ghi đè counterparty
- Snapshot refresh 5 phút dựng lại từ view nên counterparty null quay lại 30.484, lịch sử lại ẩn danh.
- Phạm vi: sửa refresh_unified_transactions_snapshot() áp paired transactions/donations sau mỗi refresh; migration + chạy production; preview miễn.
- Nhánh: fix/aivan-history-refresh-counterparty.

### Kết quả 15:04 KL 29/12/2026 — PR #356 đã merge (refresh giữ counterparty)
- Migration refresh đã chạy trên Supabase production trước merge: sau refresh counterparty null giữ 4.045 (không quay lại 30.484).
- PR #356 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/356 — merge commit e721f4147a7ba264adc72ac07c5bbe50267f651a, nhánh fix/aivan-history-refresh-counterparty.
- Nội dung: refresh_unified_transactions_snapshot() áp lại khôi phục đối tác từ paired transactions/donations sau mỗi lần refresh, lịch sử giao dịch không ẩn danh trở lại.
- Còn 4.045 dòng chưa khôi phục được đối tác (không có paired transaction/donation khớp).
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-history-refresh-counterparty, docs/aivan-history-refresh-result (cùng các nhánh cũ đã ghi ở trên).

### Kết quả 20:20 KL 29/12/2026 — PR #358 đã merge (chiều giao dịch, người nhận, link hồ sơ)
- Migration 20261229193000_history_direction_counterparty đã chạy trên Supabase production trước merge: direction unknown 14.200 -> 499; quà @angelaivan tặng @nguyenductung hiện đúng chiều Đã tặng (out), không còn tự gửi cho chính mình / Chưa rõ chiều.
- PR #358 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/358 — merge commit 7160401542e0e529251b43e5062af435c5aae41a, nhánh fix/aivan-history-direction.
- Nội dung: refresh snapshot tính lại counterparty + direction từ paired transactions (donation_sent/donation_received) và donations sender/recipient; frontend dự phòng sender/recipient khi self-loop; bấm tên/avatar mở hồ sơ /username.
- Nội dung quà: lịch sử hiện memo/lời chúc khi có (TransactionRow hiện row.memo, mở rộng/thu gọn; adapter lấy metadata.message dự phòng memo).
- Còn 499 dòng direction unknown chưa đủ dữ kiện paired/donation.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-history-direction, docs/aivan-history-direction-result (cùng các nhánh cũ đã ghi ở trên).

### Kết quả 21:02 KL 29/12/2026 — PR #360 đã merge (nội dung quà + Honor Board)
- Migration 20261229203000_gift_memo_honor_breakdown đã chạy trên Supabase production trước merge: backfill snapshot memo từ donations.message theo tx_hash; get_user_gift_breakdown tổng hợp unified_transactions_snapshot theo direction out/in (gồm paired transaction gifts, không chỉ donations).
- Kiểm chứng: @nguyenductung Tổng nhận gồm 300.000 CAMLY + 0,003 BNB + 30 USDT (trước đây Honor Board hiện $0).
- PR #360 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/360 — merge commit cd0fcea, nhánh fix/aivan-gift-memo-honor.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-gift-memo-honor, docs/aivan-gift-memo-honor-result (cùng các nhánh cũ đã ghi ở trên).

### Đang làm 21:22 KL 29/12/2026 — rà soát toàn bộ sau xóa hồ sơ
- Ái Vân báo nội dung tặng chưa hiện, ô liên kết user mất liên kết, trang cá nhân thiếu bài viết/hình ảnh; dặn kiểm tra lỗi khác và khắc phục hết. Telegram sửa lỗi đã gửi 11:01, preview miễn.
- Chẩn đoán: xóa profiles kéo theo CASCADE posts/friendships và mất social_links trong profiles; khôi phục backup trước chỉ điền một số cột, chưa gồm social_links/posts/friends. Cần khôi phục dữ liệu từ backup 28/12 (parent chạy production) + code/migration chống tái diễn.
- Phạm vi: memo từ posts.gift_message/donations.message; FK posts/friendships không cascade; rà honor/history/connector/friends; test, PR, merge sau migration production.
- Nhánh: fix/aivan-profile-audit-all.

### Kết quả 21:53 KL 29/12/2026 — khôi phục lần 2 từ backup 28/12 + PR #362 đã merge
- Khôi phục backup 28/12/2026 17:19 UTC vào project tạm, hợp nhất vào production rồi xóa project tạm (ngừng phí): profiles điền trống toàn bộ cột (gồm social_links, location, workplace, education, relationship, pinned_post_id, fun_id, reward fields; kiểm tra sau hợp nhất 0 dòng còn điền được); posts thiếu 19.284 đã chèn đủ 19.284 (3 bài slug trùng đặt slug null để giữ bài); comments thiếu 11.062 đã chèn đủ; reactions thiếu 99.693 đã chèn 99.692 (1 trùng like sẵn có); friendships 0 thiếu.
- Nội dung quà: 3.072 bài khôi phục có gift_message, kiểm chứng đủ và khớp trong production.
- Số liệu production sau hợp nhất: profiles 2.215; posts 228.753; friendships 55.001; comments 128.557; reactions 719.059.
- PR #362 đã merge vào main: https://github.com/MinhTriDiamond/funprofile-supabase/pull/362 — merge commit c11ec834f927a4ac84d625dfc61addf0727e7487, nhánh fix/aivan-profile-audit-all. Migration supabase/migrations/20261229212200_profile_audit_all.sql: backfill snapshot memo từ posts.gift_message rồi donations.message theo tx_hash; bỏ FK CASCADE posts/friendships tới profiles, thêm lại posts FK RESTRICT; đồng bộ trigger chặn xóa profiles qua PostgREST vào repo.
- Còn chờ parent chạy migration 20261229212200 trên Supabase production qua Dashboard và kiểm chứng memo/social/posts/friends/honor/history/connector trước khi báo Ái Vân hoàn tất; merge vào main không tự deploy migration.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-profile-audit-all, docs/aivan-profile-audit-result (cùng các nhánh cũ đã ghi ở trên).

### Đang làm 23:14 KL 29/12/2026 — user đời đầu tự chọn Connector
- Ái Vân đã gửi Telegram Coordinator (xác nhận 23:14 KL): user LoveHUB đời đầu chưa có Connector được tự chọn 1 Connector cho mình.
- Phạm vi: nút "Chọn Connector" trên trang cá nhân của chính user khi chưa có Connector; hộp chọn có tìm user theo username/tên; xác nhận một lần, không đổi sau khi chọn; RPC choose_connector kiểm tra đăng nhập, chưa có link confirmed, tài khoản tạo trước 30/12/2026 (đời đầu), không tự chọn chính mình, không chọn tài khoản nhà/ví chung; ghi connector_links confirmed (tx_hash tự chọn, token LOVE, amount 0) + Light Score +10 một lần cho Connector như các mối khác; Connector Hall hiện "Tự chọn Connector" thay dòng Tặng 0.
- Ái Vân 23:37–23:39 KL: bỏ câu/nút chọn bé Camly, đưa lên chính luôn. Migration production do parent chạy. Nhánh: feat/aivan-choose-connector.

### Kết quả 23:39 KL 29/12/2026 — user đời đầu tự chọn Connector (PR #364)
- Đã bỏ câu/nút chọn bé Camly theo Ái Vân; user tự tìm và chọn Connector.
- PR #364 đã merge vào main (53754a2). Migration 20261229231400_choose_connector_early_users.sql do parent chạy trên Supabase production.
- Nhánh còn sót nhờ bé Trí xóa: feat/aivan-choose-connector, docs/aivan-choose-connector-result.

### Đang làm 00:19 KL 30/12/2026 — Connector dưới 10.000 CAMLY không tính
- Ái Vân đã gửi Telegram Coordinator (xác nhận 00:19 KL): quà đầu dưới 10.000 CAMLY không được tính vào Connector (trước đây ngưỡng hiển thị/đếm là dưới 3.000 CAMLY).
- Phạm vi: Connector Hall + số Connections trên hồ sơ loại các mối CAMLY < 10.000; migration cập nhật RPC get_connector_connections tương ứng để parent chạy production; test. Không xóa connector_links, không đổi login/tài khoản.
- Nhánh: fix/aivan-connector-threshold-10000.

### Kết quả 00:19 KL 30/12/2026 — Connector dưới 10.000 CAMLY không tính (PR #367)
- Connector Hall và số Connections trên hồ sơ loại mối quà đầu CAMLY < 10.000 (9.999 CAMLY không tính, 10.000 CAMLY tính); token khác giữ nguyên. Không xóa connector_links/tài khoản.
- Test connectorGifts 5/5. PR #367 đã merge vào main (84eb63e).
- Migration supabase/migrations/20261230001900_connector_threshold_10000.sql cập nhật RPC get_connector_connections ngưỡng 10.000 — parent chạy trên Supabase production (merge không tự deploy migration). Frontend tự lọc thêm nên Hall/Connections đúng ngay cả trước khi RPC cập nhật.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-threshold-10000, docs/aivan-connector-threshold-result.

### Đang làm 00:23 KL 30/12/2026 — bộ quà đầu Connector
- Ái Vân làm rõ: bộ quà đầu trong ±48h quanh đăng ký/matched phải có CAMLY trên 10.000 và có USDT hoặc BNB mới tính Connector.
- Phạm vi: Connector Hall + Connections count frontend và RPC get_connector_connections; tự chọn Connector (LOVE) giữ nguyên; không xóa link/tài khoản.
- Nhánh: fix/aivan-connector-gift-set.

### Kết quả 00:23 KL 30/12/2026 — bộ quà đầu Connector (PR #369)
- Hall/Connections chỉ tính mối có bộ quà đầu ±48h gồm CAMLY trên 10.000 và USDT hoặc BNB; tự chọn LOVE giữ nguyên; không xóa link/tài khoản. Test connectorGifts 5/5.
- PR #369 đã merge vào main (1f6952a). Migration 20261230002300_connector_gift_set.sql cập nhật RPC — parent chạy production.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-gift-set, docs/aivan-connector-gift-set-result.

### Đang làm 00:41 KL 30/12/2026 — hủy rule bộ quà, rule CAMLY mới
- Ái Vân hủy rule CAMLY trên 10.000 + USDT/BNB. Rule mới: không tặng CAMLY thì không tính; chỉ tặng duy nhất CAMLY dưới 10.000 thì không tính. CAMLY từ 10.000 một mình tính; CAMLY dưới 10.000 kèm token khác tính.
- Phạm vi: Connector Hall + Connections frontend, RPC get_connector_connections; tự chọn LOVE giữ nguyên; không xóa link/tài khoản.
- Nhánh: fix/aivan-connector-camly-rule.

### Kết quả 00:41 KL 30/12/2026 — rule CAMLY mới (PR #371)
- Hủy rule CAMLY trên 10.000 + USDT/BNB. Không CAMLY không tính; chỉ CAMLY dưới 10.000 một mình không tính; CAMLY từ 10.000 một mình tính; CAMLY dưới 10.000 kèm token khác tính. LOVE giữ nguyên.
- Test connectorGifts 5/5. PR #371 đã merge (667fa53). Migration 20261230004100_connector_camly_rule.sql — parent chạy production.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-camly-rule, docs/aivan-connector-camly-rule-result.

### Đang làm 01:09 KL 30/12/2026 — Connections ngoài/trong lệch, quà tặng thiếu
- Ái Vân báo: hồ sơ @angelaivan ngoài hiện Connections 0, Connector Hall trong tổng 25; quà @nguyenductung chỉ hiện 300.000 CAMLY, thiếu 30 USDT + 0,003 BNB; rà soát các user khác.
- Phạm vi: số Connections ngoài dùng cùng nguồn/lọc với Hall; RPC get_connector_connections tổng hợp đủ quà donations + transactions cặp trong ±48h cho mọi user; migration production parent chạy; test. Không xóa link/tài khoản.
- Nhánh: fix/aivan-connector-count-gifts.

### Kết quả 01:09 KL 30/12/2026 — Connections ngoài/trong, quà đầy đủ (PR #373)
- Số Connections ngoài hồ sơ dùng cùng fetch + lọc visible với Connector Hall (hết lệch 0 ngoài / 25 trong).
- Quà dự phòng gồm transactions cặp (nguyenductung 300.000 CAMLY + 30 USDT + 0,003 BNB); migration 20261230010900 thay RPC production bằng bản donations + transactions cặp cho mọi user — parent chạy production.
- Test 11/11. PR #373 đã merge (092820c). Nhánh còn sót: fix/aivan-connector-count-gifts, docs/aivan-connector-count-gifts-result.

### Đang làm 01:51 KL 30/12/2026 — nội dung tặng quà chưa hiện
- Ái Vân báo: lịch sử giao dịch (ví dụ @nguyenductung đủ 300.000 CAMLY + 0,003 BNB + 30 USDT) không thấy nội dung tặng; Connector Hall cũng chưa có nội dung tặng. Rà soát mọi user.
- Nguyên nhân: refresh_unified_transactions_snapshot xóa + dựng lại snapshot mỗi lần chạy, memo backfill một lần bị xóa; RPC get_connector_connections chưa trả memo.
- Phạm vi: refresh giữ/khôi phục memo từ posts.gift_message + donations.message theo tx_hash mỗi lần chạy; RPC trả gift_memo; Connector Hall hiện nội dung tặng dưới dòng Tặng; fallback frontend lấy message từ donations. Không xóa dữ liệu.
- Nhánh: fix/aivan-gift-memo-display.

### Kết quả 01:51 KL 30/12/2026 — nội dung tặng quà (PR #375)
- Lịch sử: refresh_unified_transactions_snapshot khôi phục memo từ posts.gift_message + donations.message theo tx_hash trong mỗi lần refresh (hết bị xóa khi snapshot dựng lại).
- Connector Hall: RPC get_connector_connections trả gift_memo, Hall hiện nội dung tặng dưới dòng Tặng; fallback frontend lấy message từ donations trong ±48h.
- Test 9/9. PR #375 đã merge (459c8f7). Migration 20261230015100_gift_memo_display.sql — parent chạy production (gồm refresh + RPC gift_memo).
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-gift-memo-display, docs/aivan-gift-memo-result.

### Đang làm 02:15 KL 30/12/2026 — Connector Hall hiện NaN
- Ái Vân báo Connector Hall hiện "Tặng: NaN 0, NaN 1, NaN 2" (tổng 25, +250).
- Nguyên nhân: RPC production trả gifts dạng mảng [{token_symbol,total}], frontend đọc dạng object nên token thành chỉ số 0/1/2 và số tiền NaN.
- Phạm vi: frontend chuẩn hóa cả hai dạng mảng/object, bỏ giá trị không phải số; test; PR merge live. Không đổi dữ liệu/rule.
- Nhánh: fix/aivan-connector-nan-gifts.

### Kết quả 02:15 KL 30/12/2026 — Connector Hall NaN (PR #377)
- Nguyên nhân: RPC trả gifts dạng mảng [{token_symbol,total}], frontend đọc dạng object nên hiện NaN 0/1/2.
- Đã chuẩn hóa cả hai dạng mảng/object, bỏ giá trị không phải số. Test connectorGifts 7/7.
- PR #377 đã merge vào main (10e27e2). Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-nan-gifts, docs/aivan-connector-nan-result.

### Đang làm 02:20 KL 30/12/2026 — Connector Hall chỉ hiện số tiền
- Ái Vân xác nhận nội dung tặng hiện trong lịch sử là đúng; ở Connector Hall không hiện nội dung, chỉ hiển thị số tiền.
- Phạm vi: bỏ khối gift_memo khỏi giao diện Connector Hall; giữ nguyên memo lịch sử và dòng Tặng đủ số tiền. Không đổi dữ liệu/rule.
- Nhánh: fix/aivan-connector-hall-no-memo.

### Kết quả 02:20 KL 30/12/2026 — Connector Hall chỉ hiện số tiền (PR #379)
- Đã bỏ khối nội dung tặng khỏi giao diện Connector Hall; Hall chỉ hiện dòng Tặng đủ số tiền.
- Nội dung tặng trong lịch sử giữ nguyên như Ái Vân xác nhận đúng. Không đổi dữ liệu/rule.
- Test connectorGifts 7/7. PR #379 đã merge vào main (a95ad7a).
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-hall-no-memo, docs/aivan-connector-hall-no-memo-result.

### Đang làm 02:32 KL 30/12/2026 — quà Connector thiếu, ảnh/tên sai
- Ái Vân báo Connector Hall còn sai sót: @nguyenductung/@duyenle chỉ hiện CAMLY, thiếu USDT/BNB; một số user chưa cập nhật ảnh và tên sai. Rà soát mọi user.
- Phạm vi: frontend bổ sung quà từ donations + transactions cặp (merge max theo token, không cộng trùng); bổ sung avatar/tên từ public_profiles khi RPC thiếu; migration RPC chuẩn donations + transactions cặp + posts gift, avatar/tên fallback auth metadata. Không xóa dữ liệu, không đổi rule CAMLY.
- Nhánh: fix/aivan-connector-gifts-avatar-name.

### Kết quả 02:32 KL 30/12/2026 — quà Connector thiếu, ảnh/tên sai (PR #381)
- Frontend bổ sung quà donations + transactions cặp, merge max theo token (nguyenductung/duyenle đủ USDT/BNB, không cộng trùng CAMLY); avatar/tên bổ sung từ public_profiles khi RPC thiếu/sai.
- Migration 20261230023200: RPC chuẩn donations + transactions cặp + gift posts, dedup tx_hash+token, avatar/tên fallback auth metadata/full_name — parent chạy production.
- Test 11/11. PR #381 đã merge (42565e2). Nhánh còn sót: fix/aivan-connector-gifts-avatar-name, docs/aivan-connector-gifts-avatar-result.

### Đang làm 06:12 KL 30/12/2026 — tải danh sách Connections nhanh, mượt
- Ái Vân báo bấm xem danh sách Connections hiện "Đang tải" hơi chậm, chỉnh load nhanh, FUN Profile thật mượt. Telegram Coordinator đã gửi 06:11 KL.
- Phạm vi: chẩn đoán điểm nghẽn (RPC + truy vấn bổ sung trùng, cache không chia sẻ giữa hồ sơ và Hall), tối ưu cache/prefetch/lọc truy vấn/skeleton/avatar lazy; giữ nguyên rule/hiển thị (ngoài=trong, quà đủ dedup, Hall không memo, rule CAMLY, LOVE tự chọn, ảnh/tên). Preview trước, chưa merge khi chưa được duyệt.
- Nhánh: fix/aivan-connector-list-fast-load.

### Đang làm 06:57 KL 30/12/2026 — hồ sơ bên ngoài tải nhanh
- Ái Vân duyệt preview PR #383 nhanh, báo phần hồ sơ bên ngoài cũng load chậm, chỉnh nhanh luôn và đưa lên chính luôn. PR #383 đã merge (210fb6f), Cloudflare check success.
- Phạm vi cập nhật: tối ưu Connector/Connections trên hồ sơ (không chờ toàn bộ danh sách + truy vấn bổ sung quà mới hiện số), cache số liệu, làm ấm Hall nền; giữ nguyên rule/hiển thị ngoài=trong, quà đủ dedup, Hall không memo, rule CAMLY, LOVE tự chọn, ảnh/tên. Không migration production.
- Nhánh: fix/aivan-profile-fast-load.

### Kết quả 06:57 KL 30/12/2026 — Connections + hồ sơ bên ngoài tải nhanh (PR #383, #384)
- Ái Vân duyệt preview PR #383 nhanh, báo hồ sơ bên ngoài cũng load chậm, dặn đưa lên chính luôn.
- PR #383 merge (210fb6f): cache chung hồ sơ/Hall, prefetch khi chạm link, truy vấn bổ sung giới hạn quanh matched, skeleton, avatar lazy.
- PR #384 merge (0111e54): Connector/Connections ngoài hồ sơ dùng đường nhanh link+RPC, không chờ 3 truy vấn bổ sung quà/ảnh; cache 5 phút hiện ngay khi quay lại; làm ấm Hall nền lúc rảnh. Giữ nguyên rule/hiển thị, Hall không memo.
- Test 14/14, build đạt, Cloudflare check success. Không migration production.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-connector-list-fast-load, fix/aivan-profile-fast-load, docs/aivan-profile-fast-result.

### Đang làm 07:35 KL 30/12/2026 — tìm kiếm không dấu/có dấu, không khoảng trắng
- Ái Vân báo gõ yeuthuong hay yêu thương vẫn không thấy ví sinh hoạt của Yêu Thương; yêu cầu cả hai cách gõ đều hiển thị tên liên quan để dễ tìm. Telegram Coordinator cho việc tài khoản ví đã gửi trước đó.
- Phạm vi: chẩn đoán ô tìm chính và các bề mặt tìm user liên quan; khớp không dấu/có dấu và không phụ thuộc khoảng trắng/gạch dưới trên username, tên hiển thị, họ tên (yeuthuong = yêu thương = yeu thuong; visinhhoat/ví sinh hoạt; ycha/ý cha), bảo đảm @sinhhoat_yeuthuongthuankh hiện với yeuthuong, yêu thương, ví sinh hoạt yêu thương. Preview trước, chưa merge khi chưa được Ái Vân duyệt.
- Nhánh: fix/aivan-search-accent-insensitive.
- Cập nhật phạm vi 07:39 KL: fun.rich/viquyshlovehubycha báo không tìm thấy trang cá nhân; kiểm tra/phục hồi đúng tài khoản này, đường dẫn cũ và tìm kiếm liên quan.
### Kết quả 08:01 KL 30/12/2026 — tìm kiếm không dấu/có dấu lên chính (PR #386)
- Ái Vân duyệt đưa tìm kiếm lên chính. PR #386 merge (6c1a6a3), Cloudflare Pages check success trước merge.
- Gõ yeuthuong = yêu thương = yeu thuong = yeu_thuong đều hiển thị tên liên quan; visinhhoat/ví sinh hoạt, ycha/ý cha tương tự. Áp dụng ô tìm chính, tìm thành viên mới, danh bạ/quản trị user; tìm username, tên hiển thị, họ tên.
- Trang hồ sơ mở thêm bằng username thật và tên cũ username_history không phân biệt hoa/thường.
- Test profileSearch 12/12. fun.rich trả 200 sau merge; kiểm tra tìm trực tiếp trên giao diện chờ Ái Vân xác nhận trên máy bé.
- Nhánh còn sót nhờ bé Trí xóa: fix/aivan-search-accent-insensitive, docs/aivan-search-result.
