## 2026-12-24 21:57 — CẬP NHẬT: Gift Card ngắn lại khoảng 3cm, nền hoà quyện liền mạch (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Nguyên văn Ái Vân** kèm ảnh chụp thẻ rộng `image-3f047bf4.png`: "cho chiều cao ngắn lại 3cm nữa ạ, và muse chỉnh để các nền hoà quyện vào nhau chứ ko cắt thành các ô nha muse". Mẫu chuẩn `image-048a2760.png`.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ/phản ứng):** (1) chiều cao thẻ rút gọn ngắn lại khoảng 3cm ở thẻ rộng như ảnh chụp (khoảng 110px ở bề rộng khoảng 1210px), thẻ hẹp/điện thoại giảm tương ứng theo tỉ lệ, giữ chữ/nút đọc-bấm được — thu gọn vùng trên/banner, đệm ô chúc, vùng logo/nút/thời gian sát nhau, không cắt họa tiết quan trọng, không bóp méo/kéo giãn hình; (2) các nền hoà quyện vào nhau, không cắt thành các ô — toàn thẻ một nền vương quốc 5D liền mạch từ trên xuống dưới, vùng trên/quanh ô chúc/vùng dưới chuyển màu và họa tiết tan vào nhau mềm mại, không đường ngang, không băng màu, không mép ô rõ giữa các vùng; banner và ô chúc kem vẫn là viên thuốc nổi trên nền liền mạch như mẫu.
- **Giữ mọi chốt:** logo thật CAMLY trái — FUN Profile giữa lớn — FUN Money phải không Bitcoin, logo trọn vẹn; nút Thích/Bình luận/Chia sẻ ngắn gọn lộ sen góc; hàng phản ứng thật trên nút; thời gian/Xem giao dịch sát dưới nút đọc rõ; dữ liệu thật không hardcode; avatar ảnh thật; không chữ mẫu ma; lời chúc dài Xem thêm giãn theo nội dung, ít chữ co lại; không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** bảng chiều cao thẻ trước/sau ước tính ở bề rộng 400/560/730/1210px; transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 21:49 — CẬP NHẬT: sửa 3 điểm còn lại của Gift Card sau bản xem trước fe54b25a (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật, không đụng Honor Board PR #299).
- **Kiểm tra trình duyệt desktop bản fe54b25a đã đạt:** logo trọn vẹn, nút ngắn gọn lộ sen góc, hàng phản ứng trên nút, thời gian/Xem giao dịch sát dưới nút, tỉ lệ gọn bằng mẫu, vùng trên/banner/ô chúc sát mẫu.
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ):** (1) ngay dưới ô chúc còn băng xanh đậm phẳng chạy ngang sau hàng logo, mép ô chúc → vùng logo là đường ngang cứng (rõ nhất thẻ trang cá nhân) — nền quanh/dưới ô chúc chuyển sáng mềm liền mạch xuống vùng dưới như mẫu 048a2760, không băng phẳng, không đường ngang cứng; (2) cánh pha lê xanh dựng đứng đầu nhọn hai bên logo trông hơi gai — sen pha lê sáng mềm tự nhiên gọn sau logo như mẫu, không cánh nhọn dựng đứng; (3) thời gian/Xem giao dịch sát dưới nút ở trang cá nhân chữ nhỏ, sát mép dưới, nằm trên sen trắng/mặt nước sáng nên mờ — chữ rõ hơn (cỡ/bóng/nền mờ nhẹ hài hoà), đệm dưới đủ, vẫn sát dưới hàng nút như Ái Vân dặn 21:41, không phình cao thẻ.
- **Giữ nguyên mọi điểm đã đạt và chốt:** kích thước/tỉ lệ bằng mẫu thôi, nút Thích/Bình luận/Chia sẻ ngắn gọn, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải không Bitcoin, hàng phản ứng thật trên nút, dữ liệu thật không hardcode, tỉ lệ không kéo dọc, avatar ảnh thật, không chữ mẫu ma, không đổi logic/bố cục trang chủ.
- **Kiểm chứng dự kiến:** transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi Ái Vân; máy thật của Ái Vân, điện thoại và lời chúc ngắn để Ái Vân kiểm tra.

## 2026-12-24 21:41 — BỔ SUNG: nút Thích/Bình luận/Chia sẻ ngắn gọn, thời gian/Xem giao dịch sát dưới nút (PR #297)

- **Nguyên văn Ái Vân:** "cho những nút thích bình luận chia sẻ chiều cao ngắn lại, nhỏ gọn thôi, và thời gian và chỗ xem giao dịch cũng nằm gần sát dứoi các nút đó ạ".
- **Áp dụng trên nhánh `feat/aivan-gift-card-emerald-lotus`, dừng ở cổng preview:** nút Thích/Bình luận/Chia sẻ thấp và nhỏ gọn hơn, chữ/biểu tượng vừa gọn, vẫn bấm được trên điện thoại, thụt vào lộ sen góc như mẫu; hàng thời gian (trái) / Xem giao dịch (phải) dời xuống ngay sát dưới hàng nút, khoảng cách nhỏ, chữ gọn đọc rõ. Hàng logo vẫn ở vùng dưới phía trên hàng phản ứng/nút. Thu gọn khoảng trống khác bù lại để tổng thể thẻ vẫn bằng tỉ lệ mẫu 048a2760, không phình cao thêm.

## 2026-12-24 21:37–21:39 — CẬP NHẬT: Gift Card giống mẫu hơn nữa + kích thước bằng mẫu thôi (PR #297)

- **Người làm:** Ái Vân cùng Angel Muse. **Nhánh:** `feat/aivan-gift-card-emerald-lotus` (PR #297, chưa merge, chưa lên fun.rich thật).
- **Phản hồi nguyên văn:** 21:37 kèm ảnh chụp thẻ rộng `image-884cfec9.png`: "chỉnh lại cho chuẩn giúp bé nhé, vẫn chưa giống ạ". 21:39 kèm ảnh `image-6c56b5ae.png`: "và cho kích thước chiều cao và ngang bằng mẫu này thôi ạ".
- **Phạm vi sửa (chỉ giao diện Gift Card, `src/components/feed/GiftCelebrationCard.tsx` + test tỉ lệ/phản ứng):** bỏ băng xanh phẳng quanh ô chúc, nền quanh ô kem chuyển sáng mềm liền mạch như mẫu 048a2760; làm lại trang trí vùng dưới tự nhiên như mẫu (bỏ cánh sen vẽ dựng đứng và sóng nét nguệch ngoạc, dùng nền sạch sen pha lê/sóng vàng/mặt nước), hàng logo nằm trọn trong vùng dưới cùng hàng thời gian/Xem giao dịch; nút Thích/Bình luận/Chia sẻ gọn thấp thụt vào, hoa sen trắng hai góc lớn lộ rõ; hàng phản ứng gọn trên hàng nút không đè sen góc.
- **Kích thước bằng mẫu thôi:** mẫu 048a2760 là 1637×960, tỉ lệ ngang:cao ≈ 1,705 (cao ≈ 58,6% bề rộng). Thẻ rút gọn giữ quanh tỉ lệ này, không phình cao/to hơn mẫu; các cỡ tối thiểu ở thẻ vừa/hẹp được hạ xuống để không đội chiều cao. Lời chúc dài bấm Xem thêm vẫn giãn theo nội dung thật; điện thoại giữ đọc/bấm được.
- **Chốt giữ nguyên:** logo thật CAMLY trái — FUN Profile giữa lớn — FUN Money phải, không Bitcoin; dữ liệu/phản ứng/bình luận thật, không hardcode, không chữ/logo mẫu ma; tỉ lệ họa tiết không kéo dọc/bóp méo; avatar ảnh thật; không đổi logic/bố cục trang chủ; không đụng Honor Board PR #299. Dừng ở cổng preview, Ái Vân duyệt mới merge.

## 2026-12-24 21:31 — BỔ SUNG ƯU TIÊN CAO NHẤT: chỉnh y chang mẫu 048a2760 (PR #297)
- Bé gửi lại mẫu image-048a2760.png và nói nguyên văn: "chỉnh y chang hình này giups bé nhé". Ưu tiên cao nhất: y chang mẫu về bố cục, tỉ lệ, màu sắc, họa tiết — vùng trên vương quốc/thác/cầu/lá góc, avatar + tên/@ + mũi tên + hộp quà tim ngọc, banner viên thuốc xanh đậm viền vàng, ô chúc kem viên thuốc, vùng dưới xanh ngọc đậm sóng ánh sáng vàng, sen pha lê sau logo, thời gian trái/Xem giao dịch phải, hoa sen trắng lớn hai góc dưới, nút viên kem gọn thụt vào
- Chỉ khác mẫu ở các chốt bé đã xác nhận riêng: logo thật CAMLY coin trái — FUN Profile giữa lớn — FUN Money phải (không Bitcoin/CAMLY/FUN MONEY như mẫu vẽ), dữ liệu thật thay dữ liệu mẫu, hàng phản ứng thật gọn trên hàng nút. Không tự ý đổi phong cách, không làm nhạt màu, không thu nhỏ logo/nút sai tỉ lệ mẫu
- Áp dụng vào cùng bản sửa đang làm trên nhánh feat/aivan-gift-card-emerald-lotus, PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299. Chỉnh thêm tỉ lệ sát mẫu: vùng trên cao hơn, chữ banner/lời chúc lớn như mẫu, logo bên 7,9cqw/giữa 9,8cqw, nút cao khoảng 3,9cqw thụt vào lộ sen góc

## 2026-12-24 21:26 — CẬP NHẬT: sửa Gift Card chuẩn sát mẫu 048 sau bản xem trước c512ab83 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Bé nói nguyên văn: "chưa chuẩn như hình bé gửi ạ, múse sửa lại nhé" và gửi ảnh chụp thẻ rộng trên máy bé (image-1456e199.png: Tú Nguyễn → CamLy Duong 9.999 FUN). Mẫu chuẩn image-048a2760.png (1637×960). Đã mở so trực tiếp hai ảnh và đo tỉ lệ mẫu theo bề rộng thẻ: vùng trên+banner khoảng 25%, avatar khoảng 8,5%, ô chúc cao khoảng 14,7% (3 dòng + Xem thêm), vùng dưới khoảng 17,7%, logo hai bên khoảng 7,9%, logo giữa khoảng 9,8%, nút cao khoảng 4,0% và thụt vào trong để hoa sen trắng lớn lộ rõ hai góc dưới
- Chênh lệch trong ảnh chụp cần sửa, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test): (1) vùng dưới bị rửa xanh nhạt nửa trên (lớp phủ nhạt + mặt nạ mờ mép nền + cuối dải giữa xanh nhạt), logo nhỏ (bên khoảng 6,2%, giữa khoảng 7,9% bề rộng thẻ trong ảnh), cụm pha lê SVG thành hình thoi xanh nhạt trông giả — bỏ lớp rửa nhạt, nền xanh ngọc đậm giàu màu liền mạch như mẫu, phóng logo lớn cân đối (bên khoảng 7,6cqw, giữa khoảng 9,4cqw, FUN Profile giữa lớn nhất), cụm sen pha lê thành cánh sen sáng tự nhiên sau logo, sóng ánh sáng vàng rõ, thời gian trái/Xem giao dịch phải cùng hàng logo chữ rõ; (2) nút Thích/Bình luận/Chia sẻ quá to/cao (khoảng 5,6% bề rộng) và che sen hai góc — thu nút gọn thấp như mẫu (khoảng 3,6cqw), thụt vào trong, sen trắng hai góc lộ rõ, mặt nước phía dưới nút; (3) hàng phản ứng là viên mờ đè sen trái — bỏ viên mờ, giữ biểu tượng + số trái / số bình luận phải ngay trên hàng nút, gọn tự nhiên, chữ đọc rõ bằng bóng chữ, căn thụt như hàng nút; (4) vùng trên/banner/ô chúc sát mẫu: avatar/hộp quà lớn cân đối, tên/@ rõ, banner viên thuốc dày chữ trọn trong dải, ô chúc kem bo tròn viền vàng mỏng chữ đậm vừa, Xem thêm sát, đệm gọn
- Giữ chốt: logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, logo thật, không Bitcoin như mẫu vẽ; dữ liệu/phản ứng/bình luận thật không hardcode; tỉ lệ không kéo dọc/bóp méo (containerType inline-size, nền tỉ lệ gốc); avatar ảnh thật no-referrer; không chữ mẫu ma; không đổi logic/bố cục trang chủ
- Kiểm chứng dự kiến: bảng tỉ lệ vùng/logo/nút so mẫu ở bề rộng 400/730/1210px; transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 — CẬP NHẬT: sửa 4 điểm còn chưa đạt của Gift Card sau bản xem trước ea502ce4 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Kiểm tra trình duyệt máy tính trang chủ + trang cá nhân bản ea502ce4: đã đạt ô chúc kem sáng bo tròn viền vàng mỏng nhẹ như mẫu 048, chữ đọc rõ, Xem thêm/Thu gọn gọn; thẻ ngắn gọn hơn; logo CAMLY/FUN Profile/FUN Money trọn vẹn; hàng phản ứng trên hàng nút; tỉ lệ không kéo dọc; avatar ảnh thật
- Phạm vi sửa, chỉ src/components/feed/GiftCelebrationCard.tsx: (1) trang cá nhân lời chúc rút gọn có dòng "..." riêng một hàng rồi mới tới Xem thêm, đệm dưới ô chúc còn rộng — dấu ... nằm cuối dòng chữ như mẫu, Xem thêm sát dưới, đệm dưới ô chúc gọn cả trang chủ và trang cá nhân; (2) chuyển cảnh sau ô chúc sang vùng logo còn gắt, thấy đường ngang ở mép trên vùng logo — chuyển màu xanh nhạt sang xanh ngọc thật mềm liền mạch, không đường ngang rõ; (3) hai đầu banner vẫn có mẩu vàng nhỏ thò ra ngoài dải xanh ở mọi thẻ — ruy-băng hai đầu nằm gọn trong/bên dưới dải banner như mẫu, không mẩu nào thò ra ngoài mép thẻ/dải; (4) chữ lời chúc đậm vừa như mẫu 048, vẫn nhẹ nhàng đọc rõ trên ô kem
- Giữ nguyên mọi điểm đã đạt và các chốt: logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải không Bitcoin, hàng phản ứng thật trên hàng nút, tỉ lệ không kéo dọc, avatar ảnh thật, dữ liệu thật không hardcode, không chữ mẫu ma, không đổi logic/bố cục trang chủ; nút Thích/Chia sẻ phủ nhẹ cánh sen góc như mẫu là được, miễn sen vẫn lộ đẹp hai góc
- Kiểm chứng dự kiến: transpile nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 21:04 — LÀM RÕ: "mẫu này" là mẫu 048a2760, ô chúc kem sáng như mẫu (PR #297)
- Bé gửi lại mẫu image-048a2760.png và nói "như mẫu này nhé". Vậy ý "chỉnh như mẫu này nhưng ngắn gọn lại, ô chúc mừng nhìn nhẹ nhàng" nghĩa là ô chúc mừng như mẫu 048: ô kem/trắng sáng bo tròn viên thuốc dài, viền vàng mỏng nhẹ, chữ đậm đọc rõ, "Xem thêm" đậm — nhẹ nhàng như mẫu. Hướng này thay cho bỏ khung hoàn toàn trước đó: ô chúc sáng nhẹ như mẫu, nhưng đệm gọn, ít chữ co lại, dài Xem thêm/Thu gọn, không khoảng trống thừa dưới Xem thêm
- Toàn thẻ ngắn gọn hơn mẫu: vùng trên/banner sát, ô chúc gọn, vùng logo/nút gọn, không dải ngăn cách cứng, chuyển cảnh mềm
- Logo giữ thứ tự bé đã xác nhận rõ: CAMLY coin trái, FUN Profile giữa lớn, FUN Money phải, logo thật, không Bitcoin như mẫu vẽ
- Hàng phản ứng dạng đã chốt: biểu tượng + số trái, số bình luận phải, ngay trên hàng nút Thích/Bình luận/Chia sẻ, gọn tự nhiên không đè sen/logo (mẫu không vẽ hàng này nhưng ý trước của bé vẫn giữ)
- Còn lại giữ nguyên: tỉ lệ không kéo dọc, avatar ảnh thật, dữ liệu thật không hardcode, không chữ mẫu ma, không đổi logic, không đụng Honor Board PR #299; cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật

## 2026-12-24 21:03 — CẬP NHẬT: Gift Card ngắn gọn lại, ô chúc mừng nhẹ nhàng (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Bé xem bản xem trước 77ac53c9, nói "Chưa đẹp ạ, Muse sửa tiếp nhé", gửi ảnh thẻ rộng trên máy bé (A_nh_ma_n_hi_nh_2026-12-24_lu_c_21.03.32.png: THU HUYỀN → CamLy Duong 9.999 FUN) và nói nguyên văn: "chỉnh như mẫu này nhưng ngắn gọn lại, ô chúc mừng nhìn nhẹ nhàng"
- Giữ bố cục như ảnh: vương quốc trên, avatar thật, hộp quà, banner viên thuốc, lời chúc không khung cứng, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, hàng phản ứng trên hàng nút Thích/Bình luận/Chia sẻ; nhưng ngắn gọn lại và ô chúc mừng nhẹ nhàng
- Phạm vi sửa, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test): (1) ô chúc mừng nhẹ nhàng — nền xanh ngọc rất nhạt/chuyển màu sáng mềm như sương ngọc, ánh vàng rất nhẹ, chữ xanh đậm đọc rõ trên nền sáng, đệm trên/dưới gọn, khoảng trống dưới Xem thêm thu hẹp, ít chữ co lại, dài thì Xem thêm/Thu gọn, thẻ tự co giãn; (2) bỏ dải xanh đậm ngăn cách cứng giữa ô chúc và vùng logo, chuyển cảnh mềm liền mạch; (3) vùng dưới ngắn gọn — giảm chiều cao trống quanh logo/sóng vàng, logo và cụm sen pha lê sát nhau cân đối, thời gian/Xem giao dịch cùng hàng logo rõ, hàng phản ứng gọn ngay trên hàng nút không đè hoa sen góc dưới, nút sát dưới; (4) tổng thể thẻ ngắn gọn hơn mọi bề rộng (thẻ rộng như ảnh, thẻ hẹp trang chủ, điện thoại), vùng trên/banner sát, không khoảng trống thừa, họa tiết không kéo giãn/bóp méo, avatar/tên/banner đọc rõ; (5) hai đầu banner ruy-băng vàng gọn trong thẻ, không mẩu thò ra
- Giữ: tỉ lệ không kéo dọc (containerType inline-size, nền tỉ lệ gốc), avatar ảnh thật no-referrer, dữ liệu/phản ứng/bình luận thật không hardcode, không chữ mẫu ma, không đổi logic/bố cục trang chủ
- Kiểm chứng dự kiến: chiều cao các vùng trước/sau nếu đo được; transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 — CẬP NHẬT: tinh chỉnh Gift Card theo hình 1 sau bản xem trước 09a9f50c (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Bé gửi 2 ảnh: hình 1 (image-1495cef4.png, bản mới nhất 09a9f50c: lời chúc không khung trên nền xanh, hàng phản ứng 👍 4 trái / 1 Bình luận phải trên dải mờ ngay trên nút) và hình 2 (image-11e5df2b.png, bản trước còn khung trắng), nói nguyên văn: "chưa đẹp muse ơi, làm như hình 1 nhưng chỉnh lại như ý trên". Giữ hướng hình 1: bỏ khung lời chúc, hàng phản ứng dạng 👍 số trái / số bình luận phải ngay trên hàng nút Thích/Bình luận/Chia sẻ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, mẫu 048a2760
- Điểm chưa đẹp trong hình 1 cần tinh chỉnh, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test): (1) hàng phản ứng là dải mờ bo tròn cắt ngang cụm sen/pha lê và che phần dưới 3 logo như thanh lạ chồng lên hình — bỏ dải nền mờ dạng thanh, hàng phản ứng nằm tự nhiên trên nền thẻ, biểu tượng + số trái và số bình luận phải đọc rõ bằng chữ trắng/kem có bóng nhẹ (nền mờ rất nhẹ chỉ sau chữ nếu cần), không che logo/sen, khoảng cách với hàng logo trên và hàng nút dưới cân đối; (2) 3 logo hiện trọn vẹn, cụm sen/pha lê và sóng ánh sáng vàng sau logo rõ như mẫu, hoa sen trắng hai góc dưới không bị nút che quá nhiều; (3) hai đầu dải banner có mẩu cam nâu thò ra hai bên trông lạ — chỉnh thành ruy-băng/ánh vàng gọn hài hoà như mẫu, không mẩu màu lạ thò ra ngoài thẻ; (4) nền lời chúc không khung hiện xanh phẳng hơi tối/đều — chuyển màu tự nhiên hài hoà ảnh mẫu (xanh ngọc sáng dần, ánh sáng nhẹ), chữ kem/trắng đọc rõ, Xem thêm/Thu gọn vàng kem rõ, khoảng cách banner—lời chúc—vùng logo cân đối, ít chữ co lại; (5) thời gian/Xem giao dịch cùng hàng logo đọc rõ, không chồng logo
- Giữ mọi điểm đã đạt: tỉ lệ không kéo dọc (containerType inline-size, nền tỉ lệ gốc), avatar ảnh thật no-referrer, tên/@ rõ, banner chữ trọn trong dải, dữ liệu thật không hardcode, phản ứng/bình luận thật không hardcode số, không chữ mẫu ma, không đổi logic/bố cục trang chủ
- Kiểm chứng dự kiến: transpile/test nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 — CẬP NHẬT: hàng phản ứng Gift Card rõ như ảnh mẫu, không bị nút Thích che (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Hiện trạng bản xem trước 6a4f2b66: bỏ khung trắng lời chúc, banner sát, logo lớn cân đối, tỉ lệ không kéo dọc đều đã đạt; lỗi còn lại từ kiểm tra trình duyệt máy tính là hàng phản ứng quá nhỏ và bị nút Thích che một phần — trang chủ chỉ thấy biểu tượng 👍 nhỏ ở góc trái trên nút Thích, không rõ tổng số phản ứng chồng nhau hay số bình luận bên phải; trang cá nhân thấy 👍 9 và "1 Bình luận" nhưng chữ/số rất nhỏ trên sóng vàng sáng khó đọc, biểu tượng bị mép nút Thích cắt
- Mẫu dạng hiển thị bé gửi (image-8af5bc10.png): hàng phản ứng rõ ràng ngay trên hàng nút, trái biểu tượng phản ứng chồng nhau (👍 🥰) + tổng số, phải số bình luận, chữ đọc rõ
- Nguyên nhân theo code: vùng dưới thẻ cố định chiều cao max(23,8cqw, 166px) trong khi hàng logo + hàng phản ứng + hàng nút cộng khoảng cách/đệm vượt chiều cao đó ở thẻ thường/hẹp, nên hàng phản ứng bị ép và nút Thích che/cắt; cỡ biểu tượng/chữ mặc định của ReactionSummary (vòng 22px, số 13px, bình luận 12px) quá nhỏ trên nền sóng vàng sáng
- Phạm vi sửa, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test): vùng dưới đổi chiều cao cố định thành chiều cao tối thiểu để tự giãn theo nội dung thật, hàng phản ứng có chiều cao riêng tối thiểu 36px nằm trọn ngay trên hàng nút Thích/Bình luận/Chia sẻ, không bị che/cắt/chồng logo; biểu tượng chồng nhau phóng rõ khoảng 24px, tổng số và số bình luận cỡ chữ đọc rõ khoảng 15/14px, chữ trắng có bóng trên nền xanh ngọc đậm mờ hài hoà thẻ; số liệu/biểu tượng/chức năng vẫn thật từ ReactionSummary, không hardcode, thẻ không có phản ứng/bình luận thì hàng ẩn gọn như hiện tại, không khoảng trống thừa lớn
- Giữ nguyên mọi điểm đã đạt: bỏ khung lời chúc, banner sát, logo CAMLY/FUN Profile/FUN Money lớn cân đối, tỉ lệ không kéo dọc (containerType inline-size, nền tỉ lệ gốc), avatar ảnh thật, dữ liệu thật không chữ mẫu ma, không đổi logic/bố cục trang chủ
- Kiểm chứng dự kiến: test render khẳng định vùng dưới không còn chiều cao cố định ép hàng phản ứng và hàng phản ứng có chiều cao/cỡ chữ riêng; transpile/build nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 — BỔ SUNG 14:14: dạng hàng phản ứng như ảnh bé gửi (PR #297)
- Bé gửi ảnh image-8af5bc10.png và nói "dạ, hiển thị dạng như vậy nha": hàng phản ứng nằm ngay TRÊN hàng nút hành động, bên trái biểu tượng phản ứng chồng nhau + số lượt, bên phải số bình luận, dưới là hàng nút Thương thương/Bình luận/Chia sẻ trên nền sáng
- Áp dụng dạng này cho Gift Card, ưu tiên hơn cách hiểu "dời xuống dưới nút Thích" lúc 14:09: biểu tượng phản ứng thật chồng nhau + tổng số bên trái, số bình luận thật bên phải, một hàng gọn ngay trên hàng nút Thích/Bình luận/Chia sẻ, nền xanh ngọc hài hoà thẻ, không dải tách lạ; giữ nguyên chức năng phản ứng/bình luận thật, số liệu thật, không hardcode số trong ảnh
- Các yêu cầu còn lại giữ nguyên: bỏ khung trắng quanh lời chúc, chữ hài hoà nền ảnh đọc rõ, banner sát, logo lớn cân đối, tỉ lệ không kéo dọc, logo CAMLY/FUN Profile/FUN Money; cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật

## 2026-12-24 — BỔ SUNG 14:09: bỏ khung nội dung chúc, dời like xuống dưới nút Thích (PR #297)
- Bé nói nguyên văn: "dạ, mà muse ơi, xoá bỏ cái khung chỗ nội dung chúc luôn nhé, chỉnh cho tự nhiên hài hoà với màu sắc trogn ảnh, còn nút like dưới câu chúc thì muse chỉnh cho nó nằm dưới chỗ nút thích nha"
- Áp dụng vào cùng bản sửa Gift Card đang làm, cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Xoá bỏ khung/ô trắng kem quanh nội dung chúc hoàn toàn: không hộp trắng, không viền khung; lời chúc nằm trực tiếp trên nền xanh ngọc chuyển màu liền mạch hài hoà mẫu 048a2760, chữ tương phản đọc rõ mọi bề rộng; Xem thêm/Thu gọn vẫn hoạt động, linh động ít chữ co lại, thẻ tự co giãn chiều cao
- Hàng like + số lượt thích dời từ dưới câu chúc xuống dưới hàng nút Thích/Bình luận/Chia sẻ, căn dưới nút Thích bên trái; giữ nguyên chức năng/số liệu thật, gọn nhẹ hài hoà nền dưới thẻ
- Các điểm chênh lệch khác vẫn sửa: banner sát tên và nội dung chúc, không khoảng trống xanh nhạt quanh banner; vùng dưới logo lớn hơn, bớt khoảng trống trên logo, cụm sen/pha lê sau logo rõ như mẫu; giữ tỉ lệ không kéo dọc, logo CAMLY/FUN Profile/FUN Money, dữ liệu thật, không chữ mẫu ma

## 2026-12-24 — CẬP NHẬT: sửa tiếp Gift Card khớp mẫu mới sau bản xem trước d0c236ff (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật; không đụng Honor Board PR #299
- Bé xem bản xem trước d0c236ff, nói "Vẫn chưa đúng ạ, Muse sửa tiếp nhé" và gửi ảnh chụp thẻ trên máy bé (image-976862e6.png). Mẫu chuẩn image-048a2760.png. Tỉ lệ kéo dài dọc đã sửa phần lớn, còn chênh lệch: (1) banner viên thuốc tách riêng trên dải xanh nhạt trống trên/dưới, mẫu banner liền mạch trong cảnh, hai đầu ánh/ruy-băng vàng, sát tên/@ và ô chúc; (2) vùng giữa nền xanh nhạt phẳng + hàng 👍 tách riêng, mẫu ô chúc trên nền xanh ngọc chuyển màu liền mạch, không hàng riêng phía dưới; (3) vùng dưới thừa khoảng xanh trên hàng logo, logo và cụm sen/pha lê sau logo còn nhỏ so với mẫu, mẫu logo lớn rõ cùng hàng ngang thời gian/Xem giao dịch, sen trắng lớn hai góc dưới, nút sát dưới
- Phạm vi sửa, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test tỉ lệ): bỏ khoảng trống xanh nhạt quanh banner, banner sát tên và ô chúc, ánh/ruy-băng vàng hai đầu, chữ trọn trong dải; nền giữa xanh ngọc chuyển màu liền mạch trên/dưới, hàng lượt thích giữ chức năng thật, gọn nhẹ sát ô chúc trên nền liền mạch, không dải riêng làm thẻ cao thêm; thu gọn khoảng trống trên logo, phóng to 3 logo thật CAMLY trái — FUN Profile giữa lớn hơn — FUN Money phải (không Bitcoin) và cụm sen/pha lê sau logo, thời gian/Xem giao dịch đọc rõ, sen trắng hai góc dưới rõ, nút sát dưới
- Giữ nguyên: containerType inline-size trên gốc thẻ, nền trang trí tỉ lệ gốc không object-fill/kéo dọc mọi bề rộng, avatar tròn ảnh thật referrerPolicy no-referrer, tên/@ đọc rõ, ô chúc linh động ít chữ co lại + Xem thêm/Thu gọn, dữ liệu thật không hardcode, không chữ mẫu ma, không đổi logic/bố cục trang chủ
- Kiểm chứng dự kiến: bảng tỉ lệ chiều cao từng vùng so bề rộng thẻ ở 390/560/730px đối chiếu mẫu 048a2760; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trước khi gửi bé; máy thật của bé, điện thoại và lời chúc ngắn để bé kiểm tra

## 2026-12-24 — CẬP NHẬT: sửa tỉ lệ Gift Card bị kéo dài xuống dưới sau bản xem trước 20f7c983 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Bé xem bản xem trước 20f7c983 và nói lúc 13:53: "ôi kích thuwocs sai rồi ạ, hình bị kéo dài xuống cưới rồi" (kích thước sai, hình bị kéo dài xuống dưới). Màn hình của bé là sự thật cần chẩn đoán theo
- Chẩn đoán bằng số đo: hai nền sạch đều 1400×350 (tỉ lệ 4:1, chiều cao tự nhiên = 25% bề rộng thẻ) nhưng code ép nền bằng object-fill vào khung trên cao max(24,5cqw, 196px) và khung dưới cao max(20cqw, 184px). Hệ số kéo dọc (cao khung / cao tự nhiên của nền): thẻ 340px trên ×2,31 dưới ×2,16; 360px ×2,18 / ×2,04; 420px ×1,87 / ×1,75; 560px ×1,40 / ×1,31; 700px ×1,12 / ×1,05; 900px ×0,98 / ×0,82; 1180px ×0,98 / ×0,80. Tức thẻ hẹp/điện thoại họa tiết bị kéo dài xuống hơn gấp đôi, thẻ rộng phần dưới bị bóp dọc — đúng phản hồi của bé
- Phạm vi sửa, chỉ src/components/feed/GiftCelebrationCard.tsx (+ test tỉ lệ): bỏ object-fill; nền trang trí luôn hiện ở tỉ lệ gốc 1400×350 (rộng 100%, cao tự nhiên 25cqw, không kéo giãn/bóp méo ở mọi bề rộng); khung trên/dưới chỉ cao hơn nền khi nội dung thật cần chỗ đọc (avatar/tên/banner ở trên, thời gian/logo/nút ở dưới) và phần cao thêm là dải màu chuyển tiếp cùng tông nước/xanh ngọc nối tiếp nền, không phải kéo hình. Chỉ ô chúc mừng ở giữa co giãn theo nội dung Xem thêm/Thu gọn
- Giữ nguyên: dữ liệu thật không hardcode, không chữ mẫu ma, avatar ảnh thật referrerPolicy no-referrer, tên/@ đọc rõ, banner viên thuốc chữ trọn trong dải không tràn, ô chúc linh động ít chữ co lại, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải hiện ngay, nút Thích/Bình luận/Chia sẻ, không đổi logic/bố cục trang chủ, không đụng Honor Board nhánh riêng
- Kiểm chứng dự kiến: bảng số đo tỉ lệ nền ở bề rộng 340/360/420/560/700/900/1180px (hệ số kéo dọc = 1,00 mọi bề rộng), test render khẳng định không còn object-fill, build/transpile, lấy link xem trước Cloudflare mới từ PR #297/deployment record xác nhận deploy successful đúng commit mới; parent kiểm tra trình duyệt trang chủ + trang cá nhân, bé kiểm tra trên máy thật của bé

- Bổ sung chẩn đoán từ ảnh chụp thật của bé (image-47733e49.png, desktop trang chủ, cột giữa thẻ rộng khoảng 390-410px): vùng trên cao khoảng 530px (gấp khoảng 1,3 lần bề rộng thẻ), hộp quà bị kéo thành cột vàng cao hẹp, banner nằm rất xa phía dưới; vùng dưới cao khoảng 405px, logo nhỏ giữa khoảng xanh khổng lồ. Nguyên nhân sâu hơn: đơn vị cqw trong thẻ đang tính theo bề rộng cửa sổ trình duyệt chứ không phải bề rộng thẻ (lớp @container của Tailwind v3 không sinh container-type trong bản dựng này), nên 24,5cqw/20cqw phình theo màn hình desktop trong khi thẻ cột giữa chỉ khoảng 400px; các cỡ chữ/avatar/logo bị chặn bởi clamp tối đa/tối thiểu nên trông nhỏ tương đối. Bản sửa phải đặt container-type: inline-size trực tiếp trên gốc thẻ để mọi cqw tính theo bề rộng thẻ thật, đồng thời bỏ object-fill như trên; kiểm chứng riêng ở bề rộng cột trang chủ desktop khoảng 390-400px, trang cá nhân và điện thoại

## 2026-12-24 — CẬP NHẬT: sửa Gift Card theo mẫu mới nhất 13:44 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Mẫu mới lúc 13:44, bé nói "cho mẫu này nhé muse": lâu đài mái vòm vàng hai bên, thác nước + cầu hai bên, lá xanh góc trên, avatar tròn hai bên hộp quà vàng nơ vàng tim xanh ngọc ở giữa với hào quang sáng, mũi tên vàng giữa avatar người tặng và hộp quà, tên/@ xanh đậm trên nền sáng, dải banner xanh ngọc bo tròn viên thuốc viền vàng chữ trắng lớn (số tiền+token vàng), ô chúc trắng kem bo góc lớn viền vàng sát dưới banner, phần dưới xanh ngọc sóng ánh sáng vàng, cụm sen/pha lê sáng sau hàng logo, thời gian trái + Xem giao dịch phải chữ trắng, hoa sen trắng lớn hai góc dưới trên mặt nước, 3 nút Thích/Bình luận/Chia sẻ viên kem viền vàng; tỉ lệ gọn ngang như mẫu
- Logo: mẫu vẽ Bitcoin trái — CAMLY giữa — FUN Money phải, nhưng bé xác nhận lại lúc 13:44 giữ thứ tự đã chọn trước: trái CAMLY coin thật, giữa lớn hơn logo FUN Profile thật, phải FUN Money thật, không Bitcoin; chỉ đổi phong cách/họa tiết theo mẫu mới
- Phạm vi: chỉ giao diện Gift Card trang chủ Khoảnh khắc trao quà + trang cá nhân (src/components/feed/GiftCelebrationCard.tsx và nền sạch src/assets/donations/giftcard-emerald-top/bottom.b64.txt); không đụng Honor Board (việc song song nhánh riêng), không đổi logic tặng quà/ví/dữ liệu, không đổi bố cục trang chủ; nền trang trí tách riêng dữ liệu động, avatar/tên/số tiền/token/lời chúc/thời gian/xem giao dịch/nút từ dữ liệu thật, tuyệt đối không hardcode mẫu, không dùng nguyên ảnh mẫu làm nền, nền sạch không chữ/avatar/số tiền/lời chúc/thời gian/logo mẫu
- Giữ các điểm đã đạt ở bản xem trước 3f6e0b49: avatar ảnh thật referrerPolicy no-referrer + thử lại URL gốc, tên/@ đọc rõ không viên nền trắng, banner chữ nằm trọn trong dải xanh ở trang chủ + trang cá nhân hẹp (không tràn, trái tim cùng dòng tên người nhận, số tiền+token vàng cùng cỡ), ô chúc linh động ít chữ co lại, nhiều chữ Xem thêm/Thu gọn gọn, thẻ tự co giãn chiều cao họa tiết nguyên vẹn, logo thật hiện ngay, dữ liệu thật không chữ mẫu ma; đẹp desktop/tablet/mobile
- Kiểm chứng dự kiến: kiểm tra nền sạch phóng to không chữ mẫu; render/test/build nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới và gói code chứa bản sửa; parent kiểm tra bằng trình duyệt so mẫu mới trước khi gửi bé; điện thoại thật và lời chúc ngắn trên dữ liệu thật để bé kiểm tra trên máy của bé

## 2026-12-24 — CẬP NHẬT: sửa tràn chữ banner thẻ quà xanh ngọc sau bản xem trước 2201dd05 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Hiện trạng bản xem trước 2201dd05 (commit e4d1c0b): đã đúng mẫu phần lớn và đúng thứ tự logo mới trái CAMLY coin — giữa lớn logo FUN Profile — phải FUN Money, không còn Bitcoin; lỗi chính còn lại là chữ banner tràn dải xanh: trang chủ thẻ rộng banner xuống 2 dòng, dòng 2 sát mép dưới, chân chữ/trái tim đè viền vàng dưới; trang cá nhân /angelaivan thẻ hẹp banner xuống 3 dòng, dòng 3 tràn hẳn ra ngoài dải xanh lên nền sáng, khó đọc
- Nguyên nhân: hộp chữ banner cố định chiều cao 16% vùng trên trong khi chữ 2–3 dòng cao hơn hộp, cộng cỡ chữ tối thiểu 12,5px ép xuống dòng ở thẻ vừa/hẹp
- Phạm vi sửa đợt này, chỉ banner + mũi tên trong src/components/feed/GiftCelebrationCard.tsx (thẻ quà trang chủ Khoảnh khắc trao quà + trang cá nhân): dải xanh banner thành nền riêng chiều cao tự giãn theo số dòng (tối thiểu bằng dải trong nền mẫu, 2 dòng thì dải dày lên phía trên, chữ luôn nằm trọn trong dải, không đè viền vàng, không tràn nền sáng); cỡ chữ banner tính theo độ dài câu và bề rộng thẻ (thẻ rộng chữ lớn 1 dòng như mẫu, tên/số tiền dài hoặc thẻ hẹp giảm nhẹ để tối đa 2 dòng gọn trong dải, số tiền+token vàng cùng cỡ, 🎉 và ❤️ cùng dòng, ❤️ không xuống dòng một mình); mũi tên vàng cạnh avatar người tặng rõ hơn ở thẻ hẹp
- Giữ nguyên mọi điểm đã đạt: thẻ gọn ngang, avatar ảnh thật lớn viền vàng + hộp quà lớn cùng hàng (referrerPolicy no-referrer), tên/@ chữ xanh đậm trên nền sáng không viên nền trắng, bỏ dải xanh đậm giữa, ô chúc trắng kem linh động Xem thêm/Thu gọn, nền dưới cụm pha lê + sen hai góc, thời gian/Xem giao dịch chữ trắng đọc rõ, logo CAMLY trái — FUN Profile giữa lớn — FUN Money phải, nút Thích/Bình luận/Chia sẻ viên kem, dữ liệu thật, không chữ mẫu ma; không đổi logic tặng quà/ví/database
- Kiểm chứng dự kiến: mô phỏng/test biên tên dài (Angel Nguyễn Hoa → Angel Ái Vân), số tiền dài (100.000 CAMLY, 0,004 BNB (BSC Chain)) ở bề rộng thẻ 340–1180px; render/test liên quan + build nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới và gói code chứa bản sửa banner; parent kiểm tra bằng trình duyệt trang chủ + trang cá nhân trước khi gửi bé; điện thoại thật và lời chúc ngắn trên dữ liệu thật để bé kiểm tra trên máy của bé

## 2026-12-24 — CẬP NHẬT: đổi hàng logo dưới thẻ quà xanh ngọc theo yêu cầu mới (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Yêu cầu mới của bé lúc 13:16, nguyên văn: "thay lại hình, chỗ bitcoin thì là đồng camly coin, rồi chỗ đồng camly coin thì để logo funprofile nhé"
- Thứ tự logo mới ở phần dưới thẻ quà: bên trái (chỗ Bitcoin hiện tại) là đồng CAMLY coin thật; ở giữa lớn hơn (chỗ CAMLY coin hiện tại) là logo FUN Profile thật/chính thức sẵn có trong dự án, dùng nguyên logo, không vẽ lại, không tự chế; bên phải FUN Money giữ nguyên. Bitcoin không còn xuất hiện ở hàng này nữa
- Cả 3 logo vẫn tròn, đúng tỉ lệ, không méo/cắt/mờ, hiện ngay không vòng trống lâu; logo giữa lớn hơn hai bên như mẫu
- Phạm vi: chỉ hàng logo trong src/components/feed/GiftCelebrationCard.tsx (thẻ quà trang chủ Khoảnh khắc trao quà + trang cá nhân); giữ nguyên toàn bộ bản sửa tỉ lệ đúng mẫu ở bản xem trước e548c1aa: thẻ gọn ngang, avatar/hộp quà lớn cùng hàng, tên/@ không viên nền trắng, banner dày chữ lớn, bỏ dải xanh đậm giữa, nền dưới cụm pha lê xanh ngọc + sen hai góc, ô chúc linh động ít chữ co lại, avatar ảnh thật referrerPolicy no-referrer, dữ liệu thật, không chữ mẫu ma; không đổi logic tặng quà/ví/database
- Kiểm chứng dự kiến: render/test liên quan + build nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới, gói code chứa thứ tự logo mới và không còn logo Bitcoin trong hàng này; parent kiểm tra bằng trình duyệt so với mẫu trước khi gửi bé; điện thoại thật và lời chúc ngắn trên dữ liệu thật để bé kiểm tra trên máy của bé

## 2026-12-24 — CẬP NHẬT: sửa lại thẻ quà xanh ngọc cho đúng hình mẫu sau bản xem trước 765f2998 (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Bé Ái Vân xem bản xem trước 765f2998 và nói chưa đúng như trong hình, gửi ảnh chụp màn hình của bé; so trực tiếp với hình mẫu gốc thấy các chênh lệch: thẻ quá cao, vùng trên thừa khoảng nước trống lớn giữa tên/@ và dải banner; avatar, hộp quà, mũi tên nhỏ và lệch hàng so với mẫu, lâu đài nhỏ/bị cắt; tên/@ có viên nền trắng mờ mà mẫu không có; banner mỏng, chữ rất nhỏ, ruy-băng vàng hai bên quá to; vùng giữa có dải xanh đậm đặc bao ô chúc và hàng lượt thích mà mẫu không có; nền dưới xanh đậm vệt sáng, pha lê nhỏ, có viên nền đậm sau thời gian/Xem giao dịch mà mẫu không có
- Phạm vi sửa đợt này, chỉ giao diện thẻ quà trang chủ Khoảnh khắc trao quà + trang cá nhân: thu gọn tỉ lệ toàn thẻ ngang gọn như mẫu; avatar tròn viền vàng, hộp quà và mũi tên lớn cùng hàng; bỏ viên nền trắng mờ sau tên/@, chữ xanh đậm trên nền sáng tự nhiên; banner xanh ngọc dày, chữ lớn, số tiền+token vàng cùng cỡ, ruy-băng gọn, trái tim không xuống dòng một mình ở thẻ rộng lẫn thẻ hẹp/điện thoại; bỏ dải xanh đậm vùng giữa, ô chúc trắng kem trên nền sáng liền mạch, hàng lượt thích giữ chức năng thật trình bày nhẹ trên nền sáng; nền dưới dựng lại khớp mẫu với cụm pha lê xanh ngọc lớn ở giữa, hoa sen hai góc, mặt nước ở đáy, bỏ viên nền đậm sau thời gian/Xem giao dịch; nút Thích/Bình luận/Chia sẻ viên kem viền vàng sát vùng dưới như mẫu
- Giữ nguyên: dữ liệu thật cho avatar/tên/@/số tiền/lời chúc/thời gian/nút, không chữ mẫu ma, không dùng nguyên ảnh mẫu làm nền; ô chúc mừng linh động ít chữ co lại, nhiều chữ Xem thêm/Thu gọn; logo Bitcoin/CAMLY coin/FUN Money là logo thật sẵn có (CAMLY giữa lớn hơn); avatar ảnh thật tiếp tục hiện với referrerPolicy no-referrer + thử lại URL gốc; không đổi logic tặng quà/ví/database
- Kiểm chứng dự kiến: render/test liên quan + build nếu được; lấy link xem trước Cloudflare mới từ PR #297/deployment record, xác nhận deploy successful đúng commit mới và gói code chứa bản sửa; parent kiểm tra bằng trình duyệt so với mẫu trước khi gửi bé; điện thoại thật và lời chúc ngắn trên dữ liệu thật để bé kiểm tra trên máy của bé

## 2026-12-24 — CẬP NHẬT: truy vết và sửa avatar thẻ quà xanh ngọc (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Hiện trạng bản xem trước 1302597f: tên/@handle, logo thật, thời gian, banner trang cá nhân và lời chúc dài đã đạt; avatar mọi thẻ vẫn chữ cái đầu dù dữ liệu có ảnh thật
- Truy vết đã chứng minh: trang chủ (useFeedPosts fetchHighlightedPosts + fetchGiftProfiles, useGiftHistory) và trang cá nhân (useProfile) đều select avatar_url từ public_profiles; giá trị thật là URL đầy đủ media.fun.rich (ví dụ angelnguyenhoa, angelaivan đều có ảnh thật); getAvatarUrl biến thành URL cdn-cgi/image trên media.fun.rich đúng dạng, không gắn trùng tiền tố
- Nguyên nhân gốc: media.fun.rich chặn hotlink theo Referer — URL ảnh gốc và URL cdn-cgi đều trả 200 khi không có Referer hoặc Referer fun.rich, nhưng 403 khi Referer là tên miền bản xem trước pages.dev, nên trình duyệt ở bản xem trước tải ảnh lỗi và thẻ rơi về chữ cái; biên nhận/modal quà đã tránh lỗi này bằng referrerPolicy="no-referrer" trên img avatar
- Phạm vi sửa đợt này, cục bộ trong src/components/feed/GiftCelebrationCard.tsx + test render avatar: img avatar thêm referrerPolicy="no-referrer", ảnh biến đổi lỗi thì thử lại URL gốc trước khi rơi về chữ cái; không sửa helper dùng chung getAvatarUrl (tránh lan tỏa toàn site), không thêm truy vấn dữ liệu, không đổi logic tặng quà/ví/database
- Kiểm chứng dự kiến: test render avatar_url URL đầy đủ media.fun.rich và đường dẫn tương đối, khẳng định src cuối + referrerpolicy đúng và không rơi về chữ cái khi ảnh tải được; kiểm tra URL ảnh thật tải 200 không Referer; lấy link xem trước Cloudflare mới từ PR, xác nhận deploy đúng commit và gói code chứa bản sửa; điện thoại thật và lời chúc ngắn trên dữ liệu thật để bé kiểm tra trên máy của bé

## 2026-12-24 — CẬP NHẬT: sửa tiếp thẻ quà xanh ngọc sau kiểm tra bản xem trước 63401b9f (PR #297)
- Ai: bé Ái Vân (Muse làm giúp), cùng nhánh feat/aivan-gift-card-emerald-lotus, cùng PR #297, dừng ở cổng xem trước, chưa gộp, chưa lên fun.rich thật
- Kết quả kiểm tra máy tính bản xem trước: trang chủ và trang cá nhân đều hiện thẻ mới khớp mẫu phần lớn, không chữ mẫu ma, lời chúc dài Xem thêm/Thu gọn không chồng cắt
- Điểm sửa đợt này, chỉ trong src/components/feed/GiftCelebrationCard.tsx: (1) @handle dưới avatar dễ đọc trên hoa sen/mặt nước; (2) avatar hiện ảnh thật khi dữ liệu có avatar_url, chữ cái chỉ khi thật không có ảnh hoặc ảnh lỗi — đã kiểm tra public_profiles của angelnguyenhoa và angelaivan đều có avatar_url thật và URL ảnh tải được, code cũ và mới đều đã dùng avatar_url, nên sửa cách hiện ảnh để không kẹt ở chữ cái chờ tải; không thêm truy vấn dữ liệu, không đổi logic tặng quà/ví/database; (3) 3 logo thật Bitcoin/CAMLY/FUN hiện ngay, không vòng vàng trống lâu; (4) dòng thời gian dễ đọc trên pha lê; (5) thẻ hẹp ở trang cá nhân/điện thoại: banner giữ trái tim cùng dòng tên người nhận, chữ trong dải xanh, trang trí hai bên cân đối hơn, không phá máy tính trang chủ
- Chưa kiểm được ở đợt trước: khổ điện thoại và ô chúc mừng ít chữ (dữ liệu bản xem trước toàn lời chúc dài); đợt này kiểm tra logic ô chúc ngắn bằng render thử nội bộ không ghi dữ liệu giả vào repo, và ưu tiên CSS điện thoại cho banner/handle/logo/nút/ô chúc

## 2026-12-24 — ĐANG LÀM: thẻ quà vương quốc xanh ngọc mới cho trang chủ và trang cá nhân
- Ai: bé Ái Vân (Muse làm giúp)
- Telegram Coordinator: bé xác nhận đã gửi 12:09
- Việc: đưa mẫu thẻ quà mới (lâu đài vàng, thác nước, hoa sen pha lê, hộp quà vàng tim xanh ngọc, dải xanh ngọc, ô chúc mừng trắng kem) vào chỗ Khoảnh khắc trao quà ở trang chủ và trong trang cá nhân
- Phạm vi: chỉ giao diện thẻ quà; tệp dự kiến src/components/feed/GiftCelebrationCard.tsx và ảnh nền sạch trong src/assets/donations/; không đổi logic tặng quà, ví hay dữ liệu
- Bề mặt dùng chung thẻ: trang chủ qua GiftCelebrationGroup (src/pages/Feed.tsx), trang cá nhân qua ProfilePosts (src/components/profile/ProfilePosts.tsx); biên nhận quà và modal tặng thành công là component riêng, không đụng trong việc này
- Dữ liệu thật: ảnh đại diện, tên, username, số tiền và token, lời chúc, thời gian, Xem giao dịch, Thích/Bình luận/Chia sẻ đều lấy từ giao dịch thật; chữ và ảnh mẫu trong hình bé gửi không đưa vào nền
- Ô chúc mừng linh động: ít chữ thì ô co lại vừa nội dung, nhiều chữ thì Xem thêm/Thu gọn, trang trí trên và dưới không bị kéo giãn hay cắt
- Bổ sung 12:12: hàng logo dưới thẻ dùng logo thật sẵn có trong dự án cho Bitcoin, CAMLY coin và FUN Money, không vẽ lại logo
- Nhánh: feat/aivan-gift-card-emerald-lotus
- Cổng xem trước: bé kiểm tra bản xem trước, duyệt rồi mới gộp; chưa đưa lên fun.rich thật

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
