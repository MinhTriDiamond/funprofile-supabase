# Hộp thư Ái Vân — FUN Lucky Envelope

## Đang làm 31/12/2026 — triển khai chặng 1 Bao lì xì yêu thương

- Người phụ trách: Bé Vân & Angel Muse, theo thư bàn giao của bé Trí ngày 31/12/2026.
- Telegram Coordinator triển khai: Ái Vân đã xác nhận gửi lúc 13:01 KL 31/12/2026.
- Việc: triển khai chặng 1 giao diện và luồng mẫu Bao lì xì yêu thương – FUN Lucky Envelope để Ái Vân xem và góp ý trên bản xem trước.
- Phạm vi chặng 1: route riêng `/lucky-envelope` với ba màn hình Trang chủ, Mở bao, Phát lì xì; chuyển đổi CAMLY/USDT; số liệu mẫu ghi rõ là mẫu; component tự chứa `src/pages/LuckyEnvelopePage.tsx`; thêm route trong `src/App.tsx`; thư hộp thư này.
- Giai đoạn đầu tập trung CAMLY và USDT. BNB và Bitcoin để giai đoạn sau.
- Ranh giới: chưa Mainnet, chưa Production, chưa tài sản thật, chưa Smart Contract thật, chưa database, chưa merge, chưa deploy fun.rich. Không tính Connector. Không thay đổi tính năng hiện tại ngoài route xem trước mới.
- Hồ sơ nghiên cứu: nhánh `docs/aivan-fun-lucky-envelope-research`, commit `5a1ee90`, gồm Product Design v0.1, Security Architecture Proposal v0.1 và danh sách quyết định GATE 1.
- Nhánh code: `feat/aivan-fun-lucky-envelope-camly-usdt`, tách từ `main` tại `278325213aee7f0924815271e3502df747ab7511`.
- Cổng tiếp theo: Ái Vân xem bản xem trước và góp ý; trình bé Trí nghiệm thu và phê duyệt trước phát hành thật.
- Cập nhật giao diện 13:05 KL 31/12/2026 theo định hướng của Ái Vân: khi vừa mở bản xem trước, bao lì xì xuất hiện nổi bật như khoảnh khắc chào đón, rung/nhảy nhẹ, phát sáng, có nút Mở bao ngay và Để sau; khi mở bao, đồng tiền CAMLY hoặc USDT tung tóe nhiều hướng, xoay và lấp lánh rồi số tiền mẫu hiện lớn; khi phát lì xì mẫu, đồng tiền cũng tung tóe và hiện xác nhận đợt mẫu đã sẵn sàng. Tôn trọng prefers-reduced-motion. Vẫn số liệu mẫu, chưa tiền thật, chưa merge.
- Cập nhật hình mẫu 13:29–13:30 KL 31/12/2026: Ái Vân gửi hình mẫu chuẩn Bao Lì Xì Yêu Thương (Cha Vũ Trụ bên trái, bé Ly bên phải, bao lì xì đỏ vàng trung tâm, đồng tiền tung tóe, nút Mở Bao Ngay!, slogan GIVE WITH LOVE – RECEIVE WITH GRATITUDE / TRAO TẶNG BẰNG YÊU THƯƠNG – ĐÓN NHẬN BẰNG LÒNG BIẾT ƠN) và duyệt đưa hình vào bản xem trước. Hình gốc 1671×941 được tối ưu thành bản web 1400×788 WebP, giữ nguyên nội dung, hiện trọn vẹn theo chiều ngang màn hình không cắt mất hai bên; hiệu ứng đồng CAMLY/USDT bay phủ bằng code lên trên hình; nút thật Mở Bao Ngay! phát sáng đặt dưới hình, kèm nút Để sau. Vẫn chặng 1 số liệu mẫu CAMLY/USDT, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Bổ sung 13:31 KL 31/12/2026 theo yêu cầu của Ái Vân: nút thật “Mở Bao Ngay!” nhấp nháy như đang thở theo nhịp chậm khoảng 1,8 giây, phồng/xẹp rất nhẹ, hào quang vàng lan ra rồi thu lại, vệt sáng quét qua, viền vàng sáng dần rồi dịu xuống; bắt mắt mời bấm nhưng sang, không chói, không giật nhanh. Chữ luôn rõ, vùng bấm lớn; chạm/bấm nén nhẹ rồi tung tóe đồng CAMLY/USDT. Tôn trọng prefers-reduced-motion. Vẫn PR #389 nháp, chưa merge, chưa fun.rich thật, chưa tiền thật.
- Bổ sung luồng 13:32 KL 31/12/2026 theo yêu cầu của Ái Vân: toàn bộ bao/hình chào đón bấm được, không chỉ nút Mở Bao Ngay!; bấm vào bao hoặc nút thở đều mở bao, đồng CAMLY/USDT tung tóe, số tiền mẫu và lời chúc hiện lớn. Ngay sau khi mở có nút nổi bật “Phát lì xì” thở/phát sáng dịu chuyển thẳng sang màn hình Phát lì xì mẫu, kèm nút phụ Gửi lời tri ân mẫu và Đóng để quay lại trang Bao lì xì. Bao ở màn hình Mở bao cũng bấm được. Vẫn PR #389 nháp, chưa merge, chưa fun.rich thật, chưa tiền thật.
- Bổ sung vị trí trang chủ 13:38 KL 31/12/2026 theo yêu cầu của Ái Vân: “khi mà bấm nút đóng thì hình ảnh đó chạy xuống nằm chỗ dưới vòng xoay ecossytem nha muse, và nhớ thay chỗ cũ luôn ạ, chỗ đó giờ thay cho CHỖ này”. Vị trí cũ của banner/thông báo Giáng Sinh dưới vòng FUN Ecosystem (máy tính: cột trái dưới vòng; điện thoại: đầu trang chủ) từ nay trong bản xem trước thay bằng hình Bao Lì Xì Yêu Thương. Vừa mở trang chủ, hình chào đón xuất hiện giữa màn hình với nút Mở Bao Ngay! thở và nút Đóng/Để sau; bấm Đóng/Để sau, hình thu nhỏ chạy/trượt xuống đúng vị trí cũ đó và nằm cố định làm điểm vào, bấm lại để mở bao tung tóe CAMLY/USDT mẫu và nút Phát lì xì. Chỉ thay usage ở slot trang chủ, không xóa component/dữ liệu Giáng Sinh, không đụng tính năng khác. Không hiện chào đón lặp lại trong cùng phiên sau khi đã đóng/mở; tôn trọng prefers-reduced-motion. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa tiền thật/Mainnet/Production/Smart Contract/database, không tính Connector.
- Bổ sung màn hình Mở bao 13:53 KL 31/12/2026 theo hai ảnh Ái Vân gửi: ảnh 1 là màn hình Mở bao hiện tại với bao đỏ trơn FUN LOVE và nút Chạm để mở bao; ảnh 2 là bao lì xì đỏ vàng rực rỡ cắt từ hình mẫu, nơ vàng tim xanh, logo FUN Profile WEB3, chữ Bao Lì Xì Yêu Thương, nút Mở Bao Ngay! và đồng tiền tung tóe phía trên. Nguyên văn Ái Vân: “chỗ mở bao mở ra thì hiển thị bao như bé gửi thứ 2 nhé”. Phạm vi: thay bao đỏ trơn ở màn hình Mở bao bằng đúng hình bao ảnh 2 làm mẫu chuẩn, tối ưu web không vẽ lại, giữ file gốc; áp dụng nhất quán overlay mở bao từ trang chủ; bấm vào bao được, nút thật Chạm để mở bao/Mở Bao Ngay! thở rõ ràng bên dưới, mở ra đồng CAMLY/USDT tung tóe phủ lên, số mẫu 88.888 CAMLY hoặc 8,88 USDT, lời chúc và nút Phát lì xì sau mở; giữ chọn CAMLY/USDT, không nạp tiền/không phí nhận quà, Để sau/Đóng, prefers-reduced-motion. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa tiền thật/Mainnet/Production/Smart Contract/database, không tính Connector.
- Bổ sung đồng tiền nhỏ 13:56 KL 31/12/2026 theo yêu cầu Ái Vân: “chỗ những đồng tiền nhỏ nhỏ trong hình, chỗ bao lì xì, muse chỉnh cho có đồng camly coin nữa nhé, vừa có camly, bitcoin, funmoney, à sửa lại đồng fun cho đúng như hình con gửi luôn nha”. Đồng nhỏ bay/tung tóe quanh bao ở màn hình Mở bao, overlay mở bao trang chủ và phát lì xì mẫu gồm đủ CAMLY coin thật trong repo, Bitcoin thật trong repo và FUN Money đúng ảnh chuẩn bé gửi (đồng vàng, PURE LOVING LIGHT OF FATHER UNIVERSE, mặt Cha Vũ Trụ, FUN MONEY), cắt tròn nền trong suốt tối ưu web không vẽ lại. Khi chọn USDT vẫn giữ đồng USDT đúng tài sản, CAMLY/Bitcoin/FUN Money là đồng trang trí; tài sản thật chặng 1 vẫn chỉ CAMLY/USDT. Đồng nhỏ sáng xoay/lấp lánh không che số tiền/lời chúc/nút, tôn trọng prefers-reduced-motion. Vẫn PR #389 nháp, chưa merge, chưa fun.rich thật, chưa tiền thật.
- Bổ sung hình chào đón 14:17 KL 31/12/2026: dùng bản hình mẫu đã chỉnh tay bé Ly thành đúng 5 ngón tự nhiên (1952×1088) thay hình chào đón cũ trong preview trang chủ và /lucky-envelope. Tối ưu web, giữ nguyên nội dung/chữ, không vẽ lại thêm. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Cập nhật ảnh mẫu mới nhất 14:20 KL 31/12/2026: chữ “Thương” trên bao đã sửa đúng chính tả, đồng thời giữ tay bé Ly đúng 5 ngón tự nhiên. Dùng bản mới 1952×1088 làm hình chào đón chính trong preview trang chủ và /lucky-envelope; phần bao màn hình Mở bao cắt từ bản mới này để chữ Bao Lì Xì Yêu Thương đúng chính tả. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Ảnh mẫu mới nhất thay tất cả bản trước 14:21 KL 31/12/2026 theo Ái Vân: đã thêm nhiều đồng CAMLY nhỏ xen giữa các đồng Bitcoin nhỏ hai bên bao, giữ tay bé Ly 5 ngón và chữ Bao Lì Xì Yêu Thương đúng chính tả. Dùng bản 1952×1088 này làm hình chào đón chính preview trang chủ và /lucky-envelope, cắt phần bao cho màn hình Mở bao từ bản này. Đồng bay bằng code vẫn đủ CAMLY/Bitcoin/FUN Money đúng hình bé gửi, thêm USDT khi chọn USDT. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Ảnh mẫu mới nhất thay tất cả bản trước 14:23 KL 31/12/2026 theo Ái Vân: khuôn mặt bé Ly đã chỉnh theo đúng hình chân dung bé gửi, giữ tay 5 ngón, chữ Bao Lì Xì Yêu Thương đúng chính tả, đồng CAMLY nhỏ xen Bitcoin/FUN Money. Dùng bản 1952×1088 này làm hình chào đón chính preview trang chủ và /lucky-envelope, cắt phần bao cho màn hình Mở bao từ bản này. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Đính chính ảnh mẫu 14:30 KL 31/12/2026 theo Ái Vân: “sửa lại hình bé ly cho đẹp như cũ ạ”. Không dùng bản thay mặt theo chân dung nữa; quay lại bản đẹp như cũ ngay trước đó, đã có tay bé Ly 5 ngón, chữ Bao Lì Xì Yêu Thương đúng chính tả, đồng CAMLY nhỏ xen Bitcoin/FUN Money. Dùng bản này làm hình chào đón chính preview trang chủ và /lucky-envelope, cắt phần bao cho màn hình Mở bao từ bản này. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Ảnh chuẩn cuối 14:32–14:33 KL 31/12/2026 theo Ái Vân: làm trực tiếp từ hình gốc với đúng ba sửa — tay bé Ly 5 ngón tự nhiên, chữ Thương đúng chính tả, thêm đồng CAMLY thay một ít đồng Bitcoin nhỏ; còn lại không đổi, nhất là khuôn mặt. Bản đầu tay còn 6 ngón nên đã sửa riêng bàn tay thành đúng 5 ngón rõ ràng (1 ngón cái + 4 ngón), còn lại không đổi; dùng bản sửa tay cuối này thay mọi bản trước làm hình chào đón chính preview trang chủ và /lucky-envelope, cắt phần bao cho màn hình Mở bao từ bản này. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa tiền thật.
- Bổ sung luồng người tặng 14:40 KL 31/12/2026 theo Ái Vân: người tặng chọn tổng số tiền muốn tặng cùng một đợt (ví dụ 100 USDT và 1.000.000 CAMLY), chọn tổng số người nhận (ví dụ 20 người), chọn mỗi người nhận như nhau hay ngẫu nhiên, bấm Xác nhận, mở MetaMask ký Approve; sau đó một bao lì xì đỏ được treo lên Trang chủ thật nổi bật; click bao mở ra tiền bắn tung tóe, có câu “Happy New Year 2027 🎊 🎊 🎊” và hiệu ứng âm thanh. Triển khai preview PR #389 theo đúng thứ tự: tổng USDT + tổng CAMLY sửa được, một loại có thể bằng 0 nhưng không cả hai bằng 0; số người nhận mặc định 20; Chia đều hiện mỗi người nhận bao nhiêu, Ngẫu nhiên may mắn hiện khoảng dự kiến tổng vẫn khớp; nút Xác nhận mở bước “Mở MetaMask ký Approve” mô phỏng rõ ràng, ghi “Bản xem trước — chưa ký ví thật”, tuyệt đối không gọi MetaMask thật/không ký thật/không tiền thật/Mainnet/Production, thiết kế trạng thái sẵn để nối thật khi được duyệt. Approve mẫu xong chuyển về Trang chủ preview, bao đỏ lớn nổi bật treo ở vị trí đã chốt dưới vòng FUN Ecosystem máy tính/đầu trang điện thoại, thở phát sáng, hiện tổng tiền và số người nhận còn lại, state mẫu sessionStorage không database. Click bao treo: mở tung tóe CAMLY/USDT/Bitcoin/FUN Money, số tiền người nhận mẫu theo cách chia, Happy New Year 2027, lời chúc, nút Phát lì xì tiếp, âm thanh WebAudio chuông/pop ngắn chỉ sau click, nút bật/tắt âm thanh, tôn trọng reduced-motion. Giữ ảnh chuẩn cuối tay 5 ngón, bao Mở bao rực rỡ, đồng nhỏ đúng hình, nút thở, đóng chạy xuống dưới Ecosystem. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật.
- Chỉnh luồng mở bao 14:45 KL 31/12/2026 theo Ái Vân và ảnh chụp bé gửi: “khi nhấp vào fun profile là hiển thị hình đó, bấm vào mở bao ngay thì sẽ hiển thị ra bao lì xì như bé chụp, và chỗ mở bao lúc này sẽ là nút phát lì xì nha, và khi nhấp vào sẽ hiển thị ra chỗ tặng quà ạ”. Luồng chốt từng bước ở cả Trang chủ preview và `/lucky-envelope`: (1) vừa vào FUN Profile hiển thị hình chào đón đầy đủ chuẩn cuối Cha Vũ Trụ + bé Ly tay 5 ngón, nút thật “Mở Bao Ngay!” nhấp nháy như đang thở, Đóng/Để sau đưa hình chạy xuống dưới vòng FUN Ecosystem máy tính/đầu trang điện thoại; (2) bấm “Mở Bao Ngay!” hoặc hình/bao bước 1 thì hiển thị riêng bao lì xì rực rỡ đúng ảnh bé chụp — bao đỏ vàng, nơ vàng tim xanh, logo FUN Profile WEB3, chữ Bao Lì Xì Yêu Thương, đồng CAMLY/Bitcoin/FUN Money/USDT tung tóe phía trên — và ngay vị trí nút mở bao cũ đổi thành nút thật nổi bật “Phát lì xì” nhấp nháy như đang thở, không còn nút Mở Bao Ngay ở bước này, không qua màn hình số tiền mẫu trước; (3) bấm “Phát lì xì” hiển thị ngay chỗ tặng quà/phát lì xì tổng USDT + tổng CAMLY mẫu 100 + 1.000.000, số người nhận 20, chia đều/ngẫu nhiên, Xác nhận → MetaMask ký Approve mẫu → bao đỏ treo Trang chủ → click bao treo mở tiền tung tóe, Happy New Year 2027 và âm thanh. Bao treo sau Approve vẫn mở số tiền/Happy New Year 2027/âm thanh như hiện tại. Giữ đồng nhỏ đúng hình, reduced-motion, nút âm thanh. Vẫn PR #389 nháp, chưa merge, chưa fun.rich thật, chưa MetaMask thật/tiền thật/Mainnet/Production/database/Connector.
- Xác nhận hình đúng 14:46 KL 31/12/2026: Ái Vân nói “dạ hình đúng ạ” với ảnh bao đỏ vàng lớn, nơ vàng tim xanh, FUN Profile WEB3, Bao Lì Xì Yêu Thương, đồng CAMLY/FUN Money/Bitcoin/USDT tung tóe phía trên. Dùng đúng bố cục này cho bước 2 sau khi bấm Mở Bao Ngay. Chữ “Mở Bao Ngay!” in sẵn trong ảnh được che/thay bằng nút thật “Phát lì xì” đặt đúng vị trí đó, không để hai nút/chữ chồng nhau; nút Phát lì xì nhấp nháy như đang thở, bấm vào hiện ngay chỗ tặng quà. Vẫn PR #389 nháp, chưa merge/chưa fun.rich thật/chưa tiền thật.
- Ảnh bước 2 chuẩn mới 14:48 KL 31/12/2026: Ái Vân muốn không thấy tóc Cha Vũ Trụ và bé Ly, chỉ phong bì và đồng tiền, ẩn nền phía dưới; bản nền sạch đã được chuẩn bị nhưng ngay sau đó bị đính chính ở mục dưới, không dùng bản nền sạch này.
- Đính chính ảnh bước 2 14:50 KL 31/12/2026 theo Ái Vân: “hình như cũ nhưng ko thấy tóc thôi ạ”. Không dùng bản nền sạch; dùng bản như hình cũ đã xác nhận, chỉ bỏ tóc hai bên, giữ nguyên nền lâu đài/thác nước/ánh sáng và bố cục bao đỏ vàng + đồng CAMLY/FUN Money/Bitcoin/USDT tung tóe. Khi đưa lên web, nút thật “Phát lì xì” thay/che đúng vị trí chữ “Mở Bao Ngay!” in trong hình, không chồng hai chữ; nút nhấp nháy như đang thở, bấm vào hiện chỗ tặng quà. Tối ưu web, không vẽ lại. Vẫn PR #389 nháp, chưa merge/chưa fun.rich thật/chưa tiền thật.
- Ảnh bước 2 chuẩn cuối 14:54 KL 31/12/2026 theo Ái Vân: xoá phần trên cùng và dưới cùng, đồng CAMLY và FUN Money sửa đúng hình bé gửi. Dùng bản như cũ, không tóc hai bên, đã cắt dải trên cùng và dải slogan dưới cùng; hai đồng lớn CAMLY/FUN MONEY ghép đúng file chuẩn bé gửi. Đồng tiền bay bằng hiệu ứng cũng dùng đúng hai file chuẩn này cho CAMLY/FUN Money, cắt tròn nền trong suốt, không vẽ lại. Tối ưu web. Vẫn PR #389 nháp, chưa merge/chưa fun.rich thật/chưa tiền thật.
- Ái Vân nhắc lại 14:55 KL 31/12/2026: ở khúc hình bao rực rỡ, không còn là “Mở Bao Ngay!” nữa, thay vào đó là nút “Phát lì xì”, nhấp vào hiển thị chỗ tặng quà. Chữ Mở Bao Ngay in trong ảnh phải bị nút thật Phát lì xì che/thay hoàn toàn; người dùng chỉ thấy nút Phát lì xì nhấp nháy như đang thở ở đúng vị trí đó, bấm vào mở ngay chỗ tặng quà tổng USDT+CAMLY, số người, chia đều/ngẫu nhiên, Xác nhận. Không để sót chữ Mở Bao Ngay ở bước này.
- Chỉnh lại hai đồng tiền đúng chỗ 14:55 KL 31/12/2026 theo Ái Vân: file ảnh bước 2 chuẩn cuối được cập nhật tại cùng đường dẫn, đồng CAMLY và FUN MONEY chuẩn đã đưa về đúng vị trí/kích thước như hình cũ (CAMLY trái, FUN MONEY giữa, ngang hàng Bitcoin/USDT), đã bỏ dải trên/dưới, không tóc hai bên. Đọc lại file mới nhất này khi đưa vào preview, không dùng bản ghép trước đó. Nút thật Phát lì xì thay/che hoàn toàn chữ Mở Bao Ngay in trong hình, bấm hiện chỗ tặng quà. Vẫn PR #389 nháp, chưa merge/chưa fun.rich thật/chưa tiền thật.
- Sửa kích thước hai đồng tiền 14:59 KL 31/12/2026 theo Ái Vân: đồng CAMLY và FUN Money nhỏ bằng đồng Bitcoin bên cạnh. File ảnh bước 2 chuẩn cuối cập nhật tại cùng đường dẫn; hai đồng chuẩn CAMLY/FUN MONEY nay cùng đường kính với đồng Bitcoin lớn bên cạnh, vẫn đúng vị trí như hình cũ, bỏ dải trên/dưới, không tóc hai bên. Đọc lại file mới nhất khi đưa vào preview. Nút thật Phát lì xì thay/che hoàn toàn chữ Mở Bao Ngay in trong hình, bấm hiện chỗ tặng quà. Vẫn PR #389 nháp, chưa merge/chưa fun.rich thật/chưa tiền thật.
- Đơn giản hoá đúng 3 bước 15:25 KL 31/12/2026 theo Ái Vân: bé chụp 3 màn hình có thanh tab Trang chủ/Mở bao/Phát lì xì và nói nhiều bước quá, muốn đơn giản nhất, 3 bước là ok, bấm Phát là ra chỗ tặng luôn. Phạm vi sửa preview: chỉ còn đúng 3 bước nhìn thấy — (1) vào FUN Profile hiện hình chào đón Cha Vũ Trụ + bé Ly, nút Mở Bao Ngay! thở; (2) bấm Mở Bao Ngay! hiện bao rực rỡ chuẩn cuối, nút vàng sáng Phát lì xì, tay chỉ nút; (3) bấm Phát lì xì hiện ngay chỗ tặng quà một màn hình gọn gồm tổng USDT + CAMLY, số người nhận, chia đều/ngẫu nhiên, phạm vi Trang chủ/Nhóm LoveHUB/Chọn người nhận, lời chúc gọn, Xác nhận → Approve mẫu → bao treo trang chủ mở Happy New Year 2027 + âm thanh như cũ. Bỏ hẳn thanh tab Trang chủ/Mở bao/Phát lì xì, thẻ mẫu Angel Ái Vân 5.000.000 CAMLY/Mở bao lì xì, các màn hình trung gian, nút chọn CAMLY/USDT và chữ thừa; chỗ tặng quà không chia Bước 1/2/3, chữ lớn dễ đọc. Áp dụng nhất quán trang chủ preview và /lucky-envelope; đóng hình chào đón vẫn chạy xuống dưới vòng FUN Ecosystem/thay chỗ cũ; bấm hình đã yên vẫn đi 3 bước trên. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Sửa form tặng quà 15:33 KL 31/12/2026 theo ảnh chụp Ái Vân 15:32: mở chỗ tặng quà giao diện bị rung, nhìn mờ, giao diện to và thiếu phần dưới. Phạm vi: bỏ mọi hiệu ứng rung/phóng/thở/blur trên thẻ form tặng quà, ô nhập, nút chọn và nút Xác nhận (nút Xác nhận trước dùng chung hiệu ứng thở nên form trông rung/mờ); form đứng yên, chữ rõ nét, hiệu ứng thở chỉ giữ ở nút Mở Bao Ngay!/Phát lì xì trên bao. Thu gọn form vừa một màn hình máy tính và điện thoại: giảm khoảng cách, cỡ chữ/ô nhập vừa phải vẫn dễ đọc/bấm, thấy toàn bộ tiêu đề, Tổng USDT, Tổng CAMLY, Số người nhận, Chia đều/Ngẫu nhiên, số mỗi người nhận, Phát ở đâu, Lời chúc và nút Xác nhận, không cắt phần dưới; màn hình rất thấp thì cuộn mượt, nút Xác nhận luôn tới được. Giữ đúng 3 bước đơn giản, không thêm tab/màn hình. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Bổ sung nút tặng tiếp 15:35 KL 31/12/2026 theo Ái Vân: sau khi tặng xong bao treo ở vị trí dưới vòng FUN Ecosystem, bé hỏi muốn tặng nữa thì làm sao. Thêm nút vàng sáng “Phát lì xì tiếp” ngay dưới nút “Mở Bao Ngay!” trên bao đang treo, bấm là ra thẳng chỗ tặng quà gọn để tặng đợt mới; sau khi mở bao nhận tiền cũng có nút “Phát lì xì tiếp”. Bao đang treo vẫn bấm mở nhận như cũ. Giữ đúng 3 bước đơn giản, không thêm tab/màn hình. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Sửa màn hình chào đón 15:43 KL 31/12/2026 theo ảnh chụp Ái Vân: hình chào đón vẫn rung, bị phóng to che mất ảnh không đầy đủ (chữ FUN trên cùng bị cắt), và không cần nút đỏ Mở Bao Ngay! ở dưới vì trên hình đã có bàn tay chỉ và nút vàng Mở Bao Ngay!. Phạm vi: bỏ hẳn hiệu ứng rung/phóng/thở scale/translate trên toàn bộ hình chào đón, thẻ và nút (chỉ giữ ánh sáng lấp lánh nhẹ không làm hình rung); hình chào đón và hình bao Phát lì xì hiển thị đầy đủ trọn vẹn không cắt trên/dưới/trái/phải trên máy tính và điện thoại (object-fit contain, khung vừa tỉ lệ ảnh, nền xanh lấp khoảng trống); bỏ nút đỏ Mở Bao Ngay! dưới hình, vùng nút vàng Mở Bao Ngay! + bàn tay chỉ trên hình là nút bấm thật trong suốt phủ đúng vị trí, bấm vào đó hoặc bấm bao chuyển sang bao rực rỡ nút Phát lì xì; giữ X đóng và Để sau nhỏ gọn, đóng vẫn chạy hình xuống dưới vòng FUN Ecosystem/thay chỗ cũ. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Thay hình bao mới 16:00 KL 31/12/2026 theo Ái Vân: bé gửi hình bao mới (telegram-cloud-photo-size-5-6174971307661923672-w.jpg) và dặn thay vào hình cũ. Hình mới thay hình bao rực rỡ cũ ở mọi chỗ: bước Phát lì xì sau Mở Bao Ngay, bao đang treo dưới vòng FUN Ecosystem, màn hình mở bao. Hình đầy đủ không cắt, đứng yên không rung, nút vàng Phát lì xì + bàn tay trên hình là vùng bấm thật ra chỗ tặng quà, không thêm nút trùng ở dưới. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Ý tưởng bao treo gần nút nhạc 16:04 KL 31/12/2026 theo Ái Vân: tặng tiền xong bao lì xì treo trên trang chủ gần nút nhạc; user click vào bao mở ra, tiền bắn tung tóe, câu Happy New Year 2027 🎊🎊🎊, âm thanh thật sinh động rich rich rich như âm thanh nhận quà FUN Rich và có đọc Happy New Year thật sang và năng lượng. Phạm vi preview: nút nhạc hiện có là ValentineMusicButton trên thanh điều hướng trên cùng; bao treo nổi bật cố định gần nút nhạc (góc trên phải dưới thanh điều hướng, không che nội dung, điện thoại + máy tính), click bao mở tiền CAMLY/USDT/Bitcoin/FUN Money tung tóe + Happy New Year 2027 🎊🎊🎊 lớn; âm thanh WebAudio tiếng xu leng keng rich rich rich nhiều lớp như nhận quà + giọng đọc Happy New Year 2027 sang, năng lượng bằng speechSynthesis giọng tiếng Anh tốt nhất có sẵn, chỉ phát sau click, có nút tắt âm trong màn hình mở bao. Giữ nút Phát lì xì tiếp và bao treo dưới vòng FUN Ecosystem. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Thu nhỏ form và nút phạm vi hoạt động 16:16 KL 31/12/2026 theo Ái Vân: cho ô tặng quà nhỏ chút nữa (hẹp hơn, khoảng cách/ô nhập gọn hơn, vẫn dễ đọc/bấm, thấy toàn bộ nội dung một màn hình, đứng yên không rung/mờ). Nút phạm vi hoạt động thật trong preview: Trang chủ = phát cho mọi người trên trang chủ, hiện dòng giải thích + số bao/người nhận; Nhóm LoveHUB = chỉ thành viên LoveHUB, hiện dòng giải thích + số bao/người nhận cập nhật theo lựa chọn; Chọn người nhận = mở danh sách người mẫu có tìm kiếm, tick chọn nhiều người, bỏ chọn được, hiện số người đã chọn và tên đã chọn, số người nhận tự khớp số đã chọn, chưa chọn ai thì chưa Xác nhận được. Xác nhận/Approve mẫu/bao treo gần nút nhạc giữ nguyên và ghi đúng phạm vi đã chọn (kèm danh sách người đã chọn khi chọn người nhận). Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Sửa bao treo gần nút nhạc 16:17 KL 31/12/2026 theo ảnh Ái Vân: hiện tại là nút đỏ dài “Mở bao lì xì” che Honor Board, chưa đúng. Chỉ hiển thị bao lì xì nhỏ đẹp (hình bao thu nhỏ, viền vàng phát sáng, không nút chữ dài), nằm gần nút nhạc trên thanh trên cùng, không che nội dung. Nhấp vào bao nhỏ thì bao lì xì lớn hiện ra mở tiền tung tóe + Happy New Year 2027 🎊🎊🎊 + âm thanh rich + giọng đọc như đã làm. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Vòng đời bao treo 16:19 KL 31/12/2026 theo Ái Vân hỏi bao đang treo có hiển thị mãi khi tặng thật không: preview làm đúng vòng đời mẫu — bao treo (cả bao nhỏ gần nút nhạc và bao dưới vòng FUN Ecosystem) chỉ khi đợt còn bao; mỗi lần mở nhận số còn lại giảm dần (20/20 → 19/20 → …) và lưu trong phiên; hết bao thì bao nhỏ gần nút nhạc biến mất, chỗ treo hiện “Đợt lì xì đã hết · Mẫu” kèm nút Phát lì xì tiếp, không treo mãi. Ghi rõ là mẫu, chưa tiền thật. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 16:20 KL 31/12/2026 Ái Vân: thẻ bao đang treo dưới vòng FUN Ecosystem hiển thị nhỏ lại, đảm bảo chỗ bấm vào tặng quà vẫn ở đó. Đã thu nhỏ hình bao, chữ tổng/còn lại gọn, hai nút Mở Bao Ngay! và Phát lì xì tiếp nhỏ gọn cạnh nhau, nút tặng quà luôn thấy. Giữ bao nhỏ gần nút nhạc, vòng đời hết bao, form/phạm vi. Preview PR #389 nháp, chưa merge/live, không ví/tiền thật.
- Sửa đồng tiền tung tóe 16:33 KL 31/12/2026 theo Ái Vân: khi bấm vào bao/chữ Bao Lì Xì Yêu Thương, đồng tiền bay ra chưa đúng; phải hiển thị đúng đồng Bitcoin, CAMLY coin, FUN Money, USDT. Dùng đúng file chuẩn CAMLY và FUN Money bé gửi (cắt tròn nền trong suốt, không vẽ lại mặt Cha Vũ Trụ), đồng Bitcoin và USDT vàng chuẩn cắt từ chính hình bao bé gửi; bỏ logo phẳng BTC/USDT và nền màu/viền làm sai đồng. Áp dụng mọi chỗ tung tóe: bấm bao, mở bao nhận, bao nhỏ gần nút nhạc, gửi tặng; mỗi lần đủ bốn đồng, to rõ nét, bay tỏa đều không chồng xấu. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Form Chọn người nhận 16:36 KL 31/12/2026 theo ảnh Ái Vân: hiển thị y chang hình bé chụp, giữ nguyên bố cục không đổi — form nhỏ gọn, Tổng USDT/CAMLY, Số người nhận tự khớp số đã chọn, Chia đều/Ngẫu nhiên may mắn, Phát ở đâu Trang chủ/Nhóm LoveHUB/Chọn người nhận, ô Tìm người nhận mẫu, danh sách tick 2 cột, Đã chọn 0 người, Lời chúc yêu thương, nhắc tick ít nhất một người, nút Xác nhận mờ khi chưa chọn. Ô tìm hoạt động: bấm vào gõ username hoặc tên là lọc ra đúng người đó để tick chọn, tìm không dấu cũng ra (ví dụ ai van, angelaivan, @angel_thuytram). Danh sách vẫn là mẫu trong bản xem trước. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Nền khung Phát lì xì 16:53 KL 31/12/2026 theo hình Ái Vân gửi: chỗ khung tặng quà cho nền như hình bé gửi — Cha Vũ Trụ bên trái, bé Ly bên phải, Happy New Year, pháo hoa, lâu đài, hoa hồng trắng, khung vàng sang trọng quanh form. Ái Vân bổ sung chỉnh bé Ly quay sang lại như bóng phản chiếu của Cha Vũ Trụ; dùng bản hình đã sửa bé Ly lật đối xứng, tay đưa vào giữa đối xứng tay Cha Vũ Trụ, mặt đẹp như cũ, ruy băng Bé Ly đọc đúng, làm nền trang tặng quà thay hình gốc. Form thật ở giữa đè lên đúng vị trí khung trong hình, giữ nguyên bố cục form như ảnh 16:36, chữ/ô nhập rõ nét bấm được, không rung/mờ; điện thoại form đầy đủ, nền đẹp hai bên/trên dưới hợp lý. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 16:55 KL 31/12/2026: Ái Vân báo nền khung Phát lì xì vẫn xanh. Kiểm tra: commit bee7dd0 deploy Cloudflare đang chạy lúc bé mở, hoàn tất thành công 16:56 KL. Bỏ hẳn nền xanh ở bước Phát lì xì (nền dự phòng xanh navy), nền hình Cha Vũ Trụ/bé Ly đối xứng hiện thật.

- 16:58 KL 31/12/2026: Ái Vân thấy nền nhưng bị chồng bảng, xoá bảng dưới ảnh luôn. Thay nền bằng hình sạch không bảng in sẵn (Cha Vũ Trụ trái, bé Ly phải đối xứng, lâu đài/pháo hoa giữa, Happy New Year), chỉ còn một form thật ở giữa.

- 16:59 KL 31/12/2026: Ái Vân dặn xoá ô chữ Bé Ly. Nền cuối cùng: hình sạch không bảng, không ruy băng Bé Ly, thay mọi nền trước.

- 17:10 KL 31/12/2026: Ái Vân dặn xoá khung xanh bên ngoài hình chào đón, xoá luôn nút Để sau dưới cùng, để ảnh sáng đẹp; chữ slogan dưới cùng to hơn, giãn hàng thoáng không sít chữ. Dùng hình chào đón mới đã sửa slogan (chữ to, giãn hàng thoáng) thay hình cũ ở trang chủ và /lucky-envelope. Overlay chỉ còn ảnh trọn vẹn sáng đẹp + nút X nhỏ, bấm Mở Bao Ngay! trên ảnh, đóng X vẫn chạy xuống slot dưới vòng FUN Ecosystem. Không khung xanh, không nút Để sau. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:16 KL 31/12/2026: Ái Vân gửi hình mới và dặn thay hình này vào nền khung Phát lì xì (Cha Vũ Trụ bên trái, bé Ly bên phải, lâu đài thác nước ở giữa, Happy New Year 2027). Dùng nguyên hình này làm nền trang tặng quà thay nền trước, form thật ở giữa một bảng duy nhất, chữ rõ nét bấm được. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:23 KL 31/12/2026: Ái Vân gửi hình chân dung bé Ly và dặn thay khuôn mặt bé Ly từ hình bé gửi lên hình nền, Happy New Year 2027. Nền cuối cùng khung Phát lì xì: mặt bé Ly từ hình bé gửi, Cha Vũ Trụ trái bé Ly phải đối xứng, thay nền trước kể cả hình 17:16. Form thật ở giữa một bảng duy nhất. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:27 KL 31/12/2026: Ái Vân chốt giao diện mặc định Phát lì xì y chang ảnh bé chụp: nền mặt bé Ly Happy New Year 2027, nút Về FUN Profile vàng, form giữa Tổng USDT 100, Tổng CAMLY 1000000, Số người nhận 20, Chia đều chọn sẵn (Mỗi người nhận: 5 USDT + 50.000 CAMLY), Phát ở đâu Trang chủ chọn sẵn kèm dòng giải thích, Lời chúc mặc định, Xác nhận đỏ, dòng tổng dưới. Mỗi lần user mở chỗ tặng quà luôn đúng mặc định này, không nhớ lựa chọn cũ làm lệch. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:30 KL 31/12/2026: Ái Vân dặn nút Về FUN Profile nằm trên góc trái màn hình; khi user bấm Chọn người nhận hiển thị y chang ảnh bé chụp: nền Happy New Year 2027, form giữa, Số người nhận 0 tự khớp số đã chọn, ô Tìm người nhận mẫu (gõ tên/username, không dấu cũng ra), danh sách tick 2 cột, Đã chọn 0 người, Lời chúc yêu thương, nhắc tick ít nhất một người, Xác nhận mờ khi chưa chọn. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:36 KL 31/12/2026: Ái Vân báo ô 3 Chọn người nhận ok rồi, nhưng bấm ô 1 Trang chủ và ô 2 Nhóm LoveHUB form bị lệch lên trên, dưới trống nhiều. Chỉnh form căn giữa màn hình, khoảng trống trên dưới đều nhau cho đẹp ở cả Trang chủ và Nhóm LoveHUB, giữ nguyên ô 3 Chọn người nhận và nút Về FUN Profile góc trái. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:38 KL 31/12/2026: Ái Vân gửi hai ảnh màn hình mở bao, hiển thị chưa đẹp, chỉnh hiển thị trọn vẹn như ảnh bé chụp đẹp. Màn hình mở bao vừa một màn hình, căn giữa trên dưới đều: hình bao lì xì trọn không cắt, Happy New Year 2027, số tiền, lời chúc, Còn bao mẫu, nút Âm thanh, Phát lì xì tiếp, Đóng đều thấy hết không bị cắt dưới/trên, cả máy tính và điện thoại. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:40 KL 31/12/2026: Ái Vân dặn nền màn hình quà mở bao trong suốt, chỉ thấy phong bì và đồng tiền tung tóe, bỏ hộp nền xanh/viền khung quanh quà; chữ Happy New Year 2027, số tiền, lời chúc và nút nổi trên nền trong suốt, vẫn rõ đọc, giữ đúng đồng Bitcoin/CAMLY/FUN Money/USDT. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:40 KL 31/12/2026: Ái Vân báo ảnh bao nhỏ đang lỗi nằm phải HONOR BOARD; chỉnh bao nhỏ nằm cạnh nút nhạc trên thanh trên, chỉ thấy bao lì xì, nền dưới trong suốt, không khung/hộp, không che HONOR BOARD hay Đăng nhập. Bấm bao mở màn hình quà trong suốt như trên. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:42 KL 31/12/2026: Ái Vân dặn khi mở bao, âm thanh Happy New Year là tiếng rich rich rich như nhận gift ngoài FUN Rich. Tăng tiếng xu leng keng rich rich rich rõ, sinh động (mưa xu ba đợt, lớp kim loại, tỏa hai tai) cùng giọng đọc Happy New Year 2027 sang trọng năng lượng, chỉ phát sau khi bấm mở và tắt được bằng nút Âm thanh. Vẫn PR #389 nháp, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- 17:55 KL 31/12/2026: Ái Vân báo tạm ổn, nhưng màn hình bấm hiển thị quà nền trong suốt không đẹp, chỉnh trở về ban đầu (nền/hộp xanh viền vàng như trước 17:40, vẫn vừa một màn hình căn giữa, tiếng rich rich rich giữ nguyên). Bé vẫn chưa thấy biểu tượng bao quà tặng gần nút nhạc: nguyên nhân bao nhỏ trước đây chỉ hiện sau khi tặng mẫu trong cùng phiên (có đợt treo trong session) nên chưa tặng là không thấy; sửa bao nhỏ hiện sẵn rõ cạnh nút nhạc trên trang chủ (chưa có đợt thì bấm mở bao mẫu/Phát lì xì, có đợt treo thì bấm mở đợt đó), nền trong suốt chỉ bao, không che Đăng nhập. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.
- 17:55 KL 31/12/2026: Ái Vân dặn xoá bỏ giọng đọc Happy New Year luôn, chỉ giữ tiếng rich rich rich như gift. Chữ Happy New Year 2027 trên màn hình giữ nguyên. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.
- 18:03 KL 31/12/2026: Ái Vân đồng ý giữ một ảnh dưới vòng FUN Ecosystem (có đợt treo thì thay thẻ đỏ nhỏ, hết đợt trở lại ảnh Cha Vũ Trụ/bé Ly) — kiểm tra đúng vậy, settledBlock chỉ hiện một trong ba: thẻ hết đợt, thẻ đỏ đang treo, hoặc ảnh chào đón. Bé vẫn chưa thấy bao nhỏ gần nút nhạc vì bao cố định theo khoảng cách ước lượng, cửa sổ hẹp nút nhạc ngoài khung. Sửa: bao nhỏ nằm thẳng trên thanh trên trong FacebookNavbar, ngay bên trái nút nhạc, trước nút Đăng nhập, hiện ở mọi bề ngang kể cả hẹp/điện thoại, không để ở góc phải HONOR BOARD nữa; nền trong suốt chỉ thấy bao, phát sáng nhẹ; bấm mở bao (có đợt treo mở đợt đó, chưa có mở bao mẫu) tiếng rich rich rich, không giọng đọc. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.
- Bổ sung 18:10 KL 31/12/2026 theo yêu cầu của Ái Vân: màn hình mở bao hiển thị nền như hình 2 bé gửi (lâu đài thác nước hoa sen xanh vàng rực rỡ). Dùng nền sạch làm nền toàn màn hình mở bao, chữ Happy New Year 2027, số tiền, lời chúc và nút Âm thanh/Phát lì xì tiếp/Đóng là chữ thật nổi trên nền, vừa một màn hình căn giữa, tiếng rich rich rich không giọng đọc, bao nhỏ cạnh nút nhạc giữ nguyên. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa tiền thật/Mainnet/Production/database/Connector.
- Bổ sung 18:12 KL 31/12/2026: Ái Vân hỏi có nút Phát lì xì luôn không; nút vàng Phát lì xì trên bao trong nền mới bấm được thật, bấm vào ra ngay chỗ tặng quà; nút Phát lì xì tiếp ở dưới cũng vậy.
- Bổ sung 18:12 KL 31/12/2026: bao nhỏ sát ngay bên trái nút nhạc như ảnh chụp, khoảng cách thật gần, phát sáng vàng tươi rực rỡ nổi bật.
- Bổ sung 18:20 KL 31/12/2026: Ái Vân chụp màn hình mở bao phong bì trống mất logo/chữ. Thay nền mở bao bằng hình có logo FUN Profile WEB3 và chữ Bao Lì Xì Yêu Thương trên phong bì, giữ nền lâu đài thác nước hoa sen xanh vàng; nút vàng Phát lì xì nằm trên phần dưới phong bì, bấm ra ngay chỗ tặng quà; chữ thật dưới, tiếng rich rich rich không giọng đọc, bao nhỏ sát nút nhạc sáng vàng giữ nguyên. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa tiền thật/Mainnet/Production/database/Connector.
- Bổ sung 18:29 KL 31/12/2026: Ái Vân báo bản logo/chữ trên phong bì không được, quay trở về hình cũ (nền mở bao toàn màn hình lâu đài thác nước hoa sen, phong bì trống, nút vàng Phát lì xì dưới phong bì, chữ thật trên nền), cho màu xanh tươi lên, kim loại sang trọng 5D. Khôi phục bố cục cũ, tăng xanh tươi sáng + ánh kim loại sang trọng 5D cho nền/nút/viền, không xanh xỉn; giữ tiếng rich rich rich không giọng đọc, bao nhỏ sát nút nhạc sáng vàng, số tiền thay đổi theo đợt. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.
- Bổ sung 18:37 KL 31/12/2026: Ái Vân gửi ảnh màn hình mở bao có logo FUN Profile WEB3 + Bao Lì Xì Yêu Thương + nút Phát lì xì trên phong bì, nói hình này nè. Giữ y nguyên hình này, chỉ chỉnh phần xanh dưới tươi sáng kim loại sang trọng 5D viền vàng sáng, không xanh xỉn, bố cục y ảnh; giữ tiếng rich rich rich không giọng đọc, bao nhỏ sát nút nhạc. Vẫn PR #389 nháp, số liệu mẫu, chưa merge, chưa lên fun.rich thật, chưa ví/tiền thật/Mainnet/Production/database/Connector.

- Bổ sung 18:42 KL 31/12/2026: Ái Vân dặn chỉnh mặc định khung mở bao như ảnh bé chụp, màu xanh như màu gift card. Khóa mặc định khung: hình phong bì trên, nút vàng Phát lì xì, Happy New Year 2027, số tiền, lời chúc, Âm thanh/Phát lì xì tiếp/Đóng; mỗi lần mở đều khung này, chỉ số tiền/lời chúc/số còn lại đổi. Xanh phần dưới/nút đổi sang emerald gift card (#1a7d45→#166534→#0d4a2a, nút #57a85c→#1f6230), bỏ xanh mint nhạt. Giữ rich rich rich không giọng đọc, bao nhỏ sát nút nhạc. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.

- Bổ sung 18:43 KL 31/12/2026: Ái Vân báo khúc trên hình mở bao bị cắt mất đồng tiền. Thu nhỏ/hiện trọn hình phong bì, thấy trọn đồng tiền phía trên, không cắt mất chỗ nào. Vẫn PR #389 nháp, chưa merge/live.

- Bổ sung 18:44 KL 31/12/2026: Ái Vân dặn cho về giao diện ban đầu như hình bé gửi làm mặc định: hình phong bì logo/chữ/nút Phát lì xì phía trên, dưới xanh emerald gift card Happy New Year 2027, số tiền mẫu, lời chúc, Âm thanh/Phát lì xì tiếp/Đóng. Hình hiện trọn không cắt đồng tiền phía trên, màu xanh gift card giữ. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.
- Bổ sung 18:45 KL 31/12/2026: Ái Vân nhấn màu xanh đúng màu xanh gift card Khoảnh Khắc Trao Quà đang live. Phần dưới/nút màn hình mở bao dùng đúng tông emerald gift card (#1a7d45→#166534→#0d4a2a, nút #57a85c→#1f6230). Vẫn PR #389 nháp, chưa merge/live.
- Bổ sung 18:49 KL 31/12/2026: Ái Vân báo sai ảnh mở bao. Ảnh đúng là phần trên image-ecc3cfb0.png: phong bì lớn logo FUN Profile WEB3, Bao Lì Xì Yêu Thương, nút vàng Phát lì xì + tay chỉ trên phong bì, đồng tiền trên trọn, lâu đài hai bên, hình ngang đầy khung không cột xanh hai bên. Thay đúng ảnh ngang đó, nút in trên ảnh là vùng bấm thật ra chỗ tặng quà, dưới xanh gift card Khoảnh Khắc Trao Quà, Happy New Year/số tiền/nút như ban đầu. Vẫn PR #389 nháp, chưa merge/live, không ví/tiền thật/Mainnet/Production/database/Connector.
- CHỐT 18:52 KL 31/12/2026: Ái Vân chốt khung mở bao đúng ảnh bé gửi (image-a40f4e20.png: phong bì lớn logo FUN Profile WEB3, Bao Lì Xì Yêu Thương, nút vàng Phát lì xì + tay chỉ, đồng tiền trọn, lâu đài hai bên, hình ngang đầy khung) + xanh gift card Khoảnh Khắc Trao Quà làm mặc định. Không đổi nữa trừ khi bé dặn.
- KẾT QUẢ 18:54 KL 31/12/2026: Ái Vân xác nhận đã gửi Telegram Coordinator và duyệt đưa giao diện mẫu Bao Lì Xì lên thật. PR #389 (nhánh feat/aivan-fun-lucky-envelope-camly-usdt, head 5f872fb, Cloudflare Pages success, mergeable clean) đã merge vào main, merge commit d68ed2683837aaf1bc928ab9527e881c1225a851. Chỉ giao diện/số liệu mẫu: không tiền thật, không ví thật, không Mainnet, không database, không tính Connector. Tiền thật vẫn chờ bé Trí nghiệm thu/phê duyệt riêng. Khôi phục nếu cần: revert PR #389 (không force-push).

## 2026-12-31 19:04–19:05 KL — Nút Mở Bao Ngay và Phát lì xì phát sáng, tay chỉ nhấn
- Ái Vân xác nhận đã gửi Telegram Coordinator lúc 19:04 KL.
- Nhánh: `feat/aivan-lucky-envelope-open-button-glow` từ `main` mới nhất (`858cc9b`).
- Phạm vi: nút **Mở Bao Ngay!** trên hình chào đón và nút **Phát lì xì** phát sáng vàng mạnh đập vào mắt; bàn tay chỉ vào nút nhấp nhẹ như đang nhấn để người nhìn hiểu bấm vào đó. Hình đứng yên, không rung mờ.
- Preview trước, chưa merge/live. Không tiền thật, không ví thật, không Mainnet, không database, không tính Connector.
- Bổ sung 19:08 KL: cả **Mở Bao Ngay!** và **Phát lì xì** trồi lên trụt xuống rõ, đập vào mắt; bàn tay nhấn theo cùng nhịp; ảnh nền đứng yên, nét.
- Bổ sung 19:12 KL: mở fun.rich hình chào đón hiện vài giây rồi tự dịch chuyển xuống dưới vòng FUN Ecosystem nếu không bấm; bấm **Mở Bao Ngay!** trước thì mở bao ngay. Ái Vân dặn chỉnh rồi đưa lên chính luôn (waiver preview riêng đợt này).

## Thư kết quả 2026-12-31 19:12 KL — Nút Bao Lì Xì phát sáng, chào đón tự chạy xuống
- PR #391 đã merge vào `main` (merge commit `14723b3`) theo waiver preview riêng của Ái Vân, đưa lên chính fun.rich.
- Đã làm: **Mở Bao Ngay!** và **Phát lì xì** phát sáng vàng mạnh, trồi lên trụt xuống rõ, bàn tay chỉ nhấp như đang nhấn theo nhịp; ảnh nền đứng yên nét. Hình chào đón hiện 4,5 giây rồi tự chạy xuống dưới vòng FUN Ecosystem nếu không bấm; bấm Mở Bao Ngay trước thì mở bao ngay.
- Kiểm chứng nhánh: Cloudflare Pages success, preview HTTP 200, bundle chứa hiệu ứng tay nhấn và hẹn giờ tự chạy xuống.
- Chỉ giao diện mẫu: không tiền thật, không ví thật, không Mainnet, không database, không tính Connector.

## Đang làm 31/12/2026 — làm thật Bao Lì Xì CAMLY/USDT

- Telegram Coordinator: Ái Vân xác nhận đã gửi 19:21 KL 31/12/2026.
- Nhánh: `feat/aivan-lucky-envelope-real-gift`, từ `main` mới nhất sau nút sáng lên chính (`2a980cf`).
- Phạm vi: tìm chọn user thật theo tên/username; Xác nhận mở MetaMask duyệt CAMLY/USDT; chỉ treo/hiện quà sau giao dịch thành công; người nhận mở nhận tiền ví thật; biên nhận/Honor sau finality; không tính Connector.
- An toàn: escrow/claim/refund, chống trùng/bot, 1 profile + 1 wallet mỗi đợt, tối đa 3 đợt/ngày UTC, không tự nhận.
- Ranh giới: không tự deploy Mainnet, không chuyển tiền thật, không mở rộng khi chưa test nhỏ và bé Trí nghiệm thu duyệt. Không ghi secret.

## Thư kết quả 2026-12-31 19:30 KL — Đưa Bao Lì Xì user thật lên chính để test, khóa tiền thật
- Ái Vân dặn 19:30 KL: lên chính đi để bé test.
- PR #393 (nhánh `feat/aivan-lucky-envelope-real-gift`, head `5e42273`, mergeable clean, Cloudflare Pages success) đã bỏ nháp và merge vào `main`, merge commit `4613e72f15cd1646e8065259008891346a0927c6`.
- Đã lên chính để test: tìm chọn user thật theo tên/username từ `profiles`, bỏ danh sách 12 người mẫu; Xác nhận theo luồng MetaMask duyệt escrow; chỉ treo/hiện quà sau giao dịch thành công; bao mẫu cũ không tự hiện/trừ.
- Khóa tiền thật mặc định vẫn giữ: chưa deploy escrow, chưa token testnet chính thức, chưa chạy migration/indexer/edge function production, chưa mở Mainnet/tiền thật. Thiếu cấu hình thì báo rõ, không ký, không trừ tiền, không treo bao.
- Còn cần trước tiền thật: deploy testnet, test số tiền rất nhỏ claim/refund/finality, audit contract, chốt chống bot/eligibility và bé Trí nghiệm thu duyệt.
- Khôi phục nếu cần: revert PR #393 (không force-push).
## Đang làm 2026-12-31 19:40 KL — Danh sách user xổ xuống chọn luôn
- Telegram Coordinator: Ái Vân xác nhận đã gửi 19:40 KL 31/12/2026.
- Nhánh: `fix/aivan-lucky-envelope-user-dropdown` từ `main` mới nhất (`8407533`).
- Phạm vi: nhấp/gõ ô tìm tên user thì danh sách user thật xổ xuống ngay dưới ô tìm để chọn luôn; bỏ ô danh sách bên dưới; chọn nhiều người, người đã chọn hiện gọn, số người nhận tự khớp.
- Preview trước, chưa merge/live. Giữ khóa tiền thật mặc định, không Mainnet/tiền thật/database/Connector.
## Đang làm 2026-12-31 19:48 KL — Tặng thật trực tiếp Chọn người nhận
- Ái Vân: “muse làm luôn đi”; đã gộp dropdown PR #395.
- Nhánh: `feat/aivan-lucky-envelope-direct-gift`.
- Phạm vi: Chọn người nhận chuyển trực tiếp MetaMask BSC CAMLY/USDT tới ví người nhận, tái dùng record-donation/biên nhận; chỉ thành công sau receipt, chống gửi trùng, hiện từng giao dịch.
- Trang chủ/LoveHUB escrow giữ khóa chờ hộp giữ tiền. Không tự ký/trừ tiền thay bé.
## Hoàn thành 2026-12-31 19:48 KL — Tặng thật trực tiếp Chọn người nhận
- Đã gộp dropdown PR #395 (merge `8072e04`) và PR #398 (merge `ecf0062`) lên chính.
- Chọn người nhận: MetaMask BSC chuyển trực tiếp CAMLY/USDT tới ví người nhận; receipt success mới báo thành công; record-donation ghi biên nhận; khóa chống gửi trùng; hiện từng giao dịch + BscScan.
- Trang chủ/LoveHUB escrow giữ khóa chờ hộp giữ tiền. Chưa tự ký/trừ tiền; chờ Ái Vân test 10.000 CAMLY cho Thùy Trâm.
- Khôi phục nếu cần: revert PR #398 (không force-push).
## Đang làm 2026-12-31 19:44 KL — Danh sách nhiều Bao Lì Xì đang treo
- Telegram Coordinator: Ái Vân xác nhận đã gửi 19:44 KL 31/12/2026.
- Nhánh: `feat/aivan-lucky-envelope-round-list` từ `main` mới nhất (`8407533`).
- Phạm vi: bao nhỏ cạnh nút nhạc hiện số đợt; bấm hiện danh sách bao đang treo gồm người tặng, tổng CAMLY/USDT, còn bao nhiêu người nhận và lời chúc để chọn nhận; bao tặng riêng chỉ người được chọn thấy; dưới FUN Ecosystem hiện danh sách gọn; 1 user chỉ 1 bao mỗi đợt; hết bao/hết hạn tự mất khỏi danh sách.
- Preview trước, chưa merge/live. Tránh xung đột dropdown chọn người nhận (PR #395) và phần mở tiền thật đang làm; không tự mở Mainnet/tiền thật.
- Phụ thuộc dữ liệu thật: danh sách thật cần migration/indexer/escrow của phần tiền thật chạy và ghi đợt `open` sau finality; khi chưa có đợt thật, bản xem trước dùng đợt mẫu ghi rõ mẫu để Ái Vân duyệt giao diện, không trừ tiền và không ghi nhận quà thật.

## Cập nhật 2026-12-31 19:56 KL — Thu gọn danh sách Bao Lì Xì và đưa lên chính
- Ái Vân xem preview, thấy danh sách 3 bao ở cột trái dài/nặng và dặn thu gọn: cột trái chỉ một thẻ nhỏ hiện số đợt + nút **Xem bao / Phát lì xì tiếp**; bấm Xem bao hoặc bao nhỏ cạnh nút nhạc mới hiện danh sách đầy đủ để chọn nhận.
- Bao nhỏ cạnh nút nhạc giữ huy hiệu số đợt đang treo.
- Ái Vân dặn làm lên chính luôn: thu gọn xong tự kiểm tra, cập nhật `main` mới nhất để không mất tặng thật trực tiếp, rồi merge PR #397 lên fun.rich, ghi thư kết quả và soạn Telegram hoàn tất.
- Bổ sung chữ khóa Trang chủ/LoveHUB: bỏ chữ chờ bé Trí duyệt/testnet; Ái Vân nói duyệt rồi. Chữ hiển thị: **Đang chuẩn bị hộp giữ tiền, chưa trừ tiền.**

## Thư kết quả 2026-12-31 19:56 KL — Danh sách Bao Lì Xì thu gọn lên chính
- Ái Vân dặn thu gọn rồi làm lên chính luôn. PR #397 đã cập nhật `main` mới nhất (`1a7c1aa`, gồm tặng thật trực tiếp Chọn người nhận), Cloudflare Pages preview success và merge vào `main`, merge commit `1819bc9ddb63537b495c4feb61550ae6585c3dd7`.
- Cột trái/dưới FUN Ecosystem chỉ một thẻ nhỏ hiện số đợt + **Xem bao / Phát lì xì tiếp**; bấm Xem bao hoặc bao nhỏ cạnh nút nhạc mới hiện danh sách đầy đủ người tặng, tổng CAMLY/USDT, còn người nhận và lời chúc để chọn nhận. Bao nhỏ cạnh nút nhạc giữ huy hiệu số đợt.
- Chữ khóa Trang chủ/LoveHUB: **Đang chuẩn bị hộp giữ tiền, chưa trừ tiền.** Không còn chữ chờ bé Trí duyệt/testnet trên giao diện.
- Kiểm chứng preview bundle: thẻ thu gọn, Xem bao, chữ hộp giữ tiền và tặng trực tiếp MetaMask đều có; không mất tặng thật trực tiếp.
- Đợt thật Trang chủ/LoveHUB vẫn phụ thuộc hộp giữ tiền/indexer ghi đợt open sau finality; chưa có đợt thật thì danh sách mẫu ghi rõ Mẫu, không trừ tiền/không ghi nhận quà thật. Bao tặng riêng chỉ người được chọn thấy; 1 user 1 bao/đợt; hết/hết hạn tự mất.
- Khôi phục nếu cần: revert PR #397 (không force-push).

## Đang làm 2026-12-31 20:21 KL — Sửa tìm người nhận và toàn luồng tặng thật
- Ái Vân chụp lỗi gõ “trang” báo “Chưa tìm được user thật”, nói còn lỗi nhiều, bấm chọn chưa tặng được; dặn đưa lên chính nhanh và gộp nút xoá PR #401 nếu sạch.
- Nhánh: `fix/aivan-lucky-envelope-search-gift-flow` từ `main` mới nhất (`1496f66`).
- Phạm vi: tìm người nhận dùng `public_profiles` như tìm kiếm FUN Profile, không dấu; “trang”, “thuy tram”, “angel_thuytram” ra user; dropdown không đè lời chúc, bấm chọn không bị đóng trước khi chọn; rà Chọn người nhận → Xác nhận → MetaMask BSC → receipt → record-donation/biên nhận, chống gửi trùng, báo lỗi dễ hiểu.
- Nhóm LoveHUB: hiện rõ chỉ thành viên thấy/nhận và nhận thông báo; dữ liệu thành viên/điều kiện chưa xác định trong hệ thống hiện tại thì ghi rõ chưa xác định, không bịa số/danh sách.
- Không tự ký/trừ tiền thay Ái Vân. Trang chủ/LoveHUB vẫn chờ hộp giữ tiền.

## Thư kết quả 2026-12-31 20:21 KL — Sửa tìm người nhận, luồng tặng thật và nút Xoá
- PR #402 merge vào `main`, merge commit `04596d452e21b25a6037790610c3f6b10e0a83e0`.
- Tìm người nhận dùng `public_profiles` như tìm kiếm FUN Profile, không dấu; dropdown nằm trong luồng trang, không đè lời chúc; bấm ô user chọn được, không bị đóng trước khi chọn.
- Số tiền kiểu Việt Nam `10.000`/`1.000.000` hiểu đúng; kiểm tra MetaMask, BNB phí mạng và số dư CAMLY/USDT trước ký; receipt success mới báo; record-donation ghi biên nhận, chống gửi trùng; lỗi hủy ký/thiếu tiền báo dễ hiểu.
- Nhóm LoveHUB ghi rõ chỉ thành viên thấy/nhận và nhận thông báo; số thành viên đủ điều kiện/danh sách ghi chưa xác định vì chưa có dữ liệu nhóm kiểm chứng, không bịa.
- PR #401 nút Xoá xung đột mailbox sau PR #402 nên áp lại đúng hai file nút Xoá lên `main` mới nhất: chỉ người tạo đợt thấy/bấm Xoá đợt của mình.
- Chưa tự ký/trừ tiền; Ái Vân test Chọn người nhận → gõ trang/thuy tram/angel_thuytram → chọn → Xác nhận → Mở MetaMask duyệt.
- Khôi phục nếu cần: revert PR #402 và commit nút Xoá (không force-push).

## Đang làm 2026-12-31 20:35 KL — Nút Xoá chưa hiện trên màn hình Ái Vân
- Ảnh live 20:35: popup Bao Lì Xì đang treo (3), ô Angel Ái Vân @angelaivan chưa thấy Xoá; góc phải có thông báo Có bản cập nhật mới, cho thấy trình duyệt còn giữ bundle cũ trước PR #403.
- Kiểm tra PR #403 đã merge `a2918e4`; sửa thêm nhận diện người tạo: đợt mẫu chỉ `isOwn` khi username đăng nhập khớp username người tạo, đợt thật khớp `sender_id` hoặc username; tra username qua `public_profiles`. Chỉ người tạo thấy Xoá.
- Ái Vân dặn làm đến đâu lên chính luôn; merge ngay sau kiểm tra, rồi bấm Cập nhật ngay/tải lại để nhận bundle mới.

## 20:41 KL 31/12/2026 — Trang chủ tách hẳn Chọn người nhận
- Ái Vân báo bấm Trang chủ vẫn bị bắt chọn/tặng 1 người. Đúng phải là mọi người vào FUN Profile thấy bao, ai đến trước nhận trước; nhập tổng + số bao, ví dụ 5 bao cho 5 người đầu tiên, mỗi người 1 bao, còn giảm dần, hết biến mất.
- Sửa luồng Trang chủ không chọn người, không tự chuyển sang Chọn người nhận. Hộp giữ tiền/escrow chưa deploy/cấu hình nên Xác nhận chỉ báo rõ blocker, chưa trừ tiền và không treo bao giả.

## 20:44 KL 31/12/2026 — Danh sách thành viên LoveHUB từ sheet Điểm danh Love House
- Ái Vân gửi sheet Điểm danh Love House và dặn cập nhật giúp bé, làm đến đâu lên chính luôn.
- Danh sách chốt 35 username thành viên LoveHUB; giao diện Nhóm LoveHUB hiện số 35 và nút xem danh sách tên/@username, không hiện mã ví.
- Chỉ 35 username này thấy/mở nhận bao Nhóm LoveHUB; người ngoài danh sách không thấy đợt LoveHUB.
- Hộp giữ tiền Trang chủ/LoveHUB vẫn chưa sẵn sàng nên chưa trừ tiền/chưa treo bao thật; không hiện quà giả.

## Đang làm 2026-12-31 20:51 KL — Hoàn thiện escrow Trang chủ/LoveHUB, khóa tiền thật tới khi cấu hình
- Ái Vân dặn thực thi hoàn thiện, không đợi duyệt, lên chính từng mốc an toàn. Nhánh `feat/aivan-lucky-envelope-escrow-complete` từ `main` `adbd980` (PR #406 LoveHUB 35 đã merge).
- Phạm vi: (1) modal Trang chủ chỉ Đã hiểu/quay lại khi chưa cấu hình, không chuyển sang Chọn người nhận; (2) frontend tạo đợt Trang chủ/LoveHUB trên BSC 56 khi đủ `VITE_LUCKY_ENVELOPE_REAL_ENABLED` + địa chỉ escrow: parse tiền Việt Nam, tối đa 999 bao, simulate, approve đúng số, `createRound` đúng scope, parse `RoundCreated`, đăng ký đợt; thiếu cấu hình không trừ tiền; (3) migration MỚI (không sửa migration cũ) bổ sung raw text/BigInt, số tiền từng bao, RPC cấp bao nguyên tử chống race/bao cuối nhận phần dư, unique profile/wallet/nonce, RLS; (4) edge functions đăng ký đợt (verify receipt/event/finality/sender), voucher cấp khi mở bao sau auth/ví liên kết/tuổi tài khoản/LoveHUB 35/loại người tặng rồi ký raw string, indexer quét `RoundCreated`/`Claimed` cập nhật claimed/exhausted/expired; `config.toml` verify_jwt đúng; (5) claim UI đợt thật: Mở bao → voucher → MetaMask `claimWithVoucher` → receipt → record-donation/biên nhận, chống trùng, lỗi rõ; (6) giữ Chọn người nhận direct và danh sách LoveHUB 35; (7) runbook ví đội deploy signer/guardian/secrets/env ngắn nhất, cờ bật sau test.
- Không tự deploy contract, không secret, không chuyển tiền. Tiền thật vẫn khóa tới khi đội deploy escrow + cấu hình secrets/env + chạy migration/edge functions + test số nhỏ.

## 21:09 KL 31/12/2026 — Xoá đợt phải bền qua vào lại
- Ái Vân báo đã xoá ô Angel Ái Vân nhưng vào lại vẫn hiện 3 đợt và Xoá × còn đó; nguyên nhân trạng thái xoá chỉ lưu sessionStorage.
- Sửa localStorage bền qua reload/đăng nhập lại cùng trình duyệt, chuyển session cũ, đồng bộ tab; đợt thật thử ghi status cancelled (RLS người tạo). Chỉ người tạo xoá; badge/thẻ nhỏ dùng cùng danh sách đã lọc.

## Thư kết quả 2026-12-31 21:14 KL — Hoàn thiện escrow Trang chủ/LoveHUB lên chính, tiền thật vẫn khóa
- PR #407 (nhánh `feat/aivan-lucky-envelope-escrow-complete`, head `2a0ff0a`, Cloudflare Pages success) đã merge vào `main`, merge commit `3713c964799e966b9a84ee2d14c0563f6414a297`.
- Đã xong trong code: modal Trang chủ thiếu cấu hình chỉ **Đã hiểu, quay lại** (không nút chuyển sang Chọn người nhận); frontend tạo đợt BSC 56 khi đủ `VITE_LUCKY_ENVELOPE_REAL_ENABLED` + `VITE_LUCKY_ENVELOPE_ESCROW_ADDRESS` (parse tiền Việt Nam chấm nghìn/phẩy thập phân, tối đa 999 bao, simulate, approve đúng số, `createRound` scope 0/1, parse `RoundCreated`, đăng ký đợt, chống tạo trùng); migration MỚI `20261231210000` (raw text, bảng từng bao, RPC cấp bao nguyên tử, unique profile/wallet/nonce, RLS); edge functions `lucky-envelope-register-round`/`lucky-envelope-voucher`/`lucky-envelope-indexer` + nhánh claim escrow trong `record-donation` (không tính Connector); claim UI đợt thật voucher → MetaMask `claimWithVoucher` → receipt → biên nhận; giữ Chọn người nhận direct + LoveHUB 35; runbook `docs/fun-lucky-envelope-real-gift/RUNBOOK.md`.
- Kiểm chứng: vitest `luckyEnvelopeReal` 6/6; esbuild syntax 9 file frontend/edge; voucher ký raw hash khớp digest contract (viem recover); bundle live fun.rich sau merge có "Đã hiểu, quay lại", "Hộp giữ tiền chưa sẵn sàng: chưa trừ tiền…", "Mở bao nhận thật" và không có "Chuyển sang Chọn người nhận" (code escrow bị loại khỏi bundle khóa vì chưa đặt env, đúng thiết kế).
- Blocker dashboard còn lại (đội làm theo RUNBOOK): deploy escrow bằng ví đội (signer/guardian), chạy migration mới, deploy 3 edge functions + `record-donation`, đặt secrets, cron indexer, test số rất nhỏ, rồi mới đặt env Cloudflare và redeploy để bật cờ. Chưa bước nào trong số này đã làm; chưa trừ tiền thật Trang chủ/LoveHUB.
- Khôi phục nếu cần: revert PR #407 (không force-push).

## Đang làm 2026-12-31 21:14 KL — Mobile bấm Xem bao chỉ mờ màn hình
- Ái Vân báo trên điện thoại bấm Xem bao thì màn hình mờ và không thấy danh sách Bao Lì Xì.
- Nhánh `fix/aivan-lucky-envelope-mobile-list-v2` từ `main` mới nhất; Ái Vân đã dặn làm đến đâu lên chính luôn, không đợi duyệt.
- Phạm vi: đưa modal danh sách ra portal ở body để không bị cột mobile/transform/filter cắt hoặc chìm dưới lớp mờ; z-index cao, chiều cao theo dvh/safe-area iPhone, danh sách cuộn trong thẻ, tiêu đề/nút Phát lì xì tiếp/Đóng luôn thấy trong một màn hình, bấm nền hoặc Đóng/X đóng được.

## 2026-12-31 21:26 KL — Xoá hết đợt mẫu
Ái Vân yêu cầu xoá hết đợt mẫu trong Bao Lì Xì đang treo, lên chính ngay. Bỏ toàn bộ sample rounds; badge/thẻ/danh sách chỉ hiện đợt thật, chưa có đợt thật thì danh sách trống + Phát lì xì.


## Đang làm 2026-12-31 21:30 KL — Điện thoại vẫn mờ khi Xem bao sau PR #413
- Ái Vân báo vẫn mờ. Kiểm tra: PR #413 merge 21:27 KL, các commit main tiếp theo tới 21:30 KL và Cloudflare còn deploy nên điện thoại có thể còn bundle cũ; đồng thời bỏ hẳn backdrop blur và khóa kích thước thẻ danh sách theo svh để iOS không render mờ/trống.
- Kiểm tra bản mới rút xuống 30 giây và bump kill-switch service worker để ép cập nhật; lên chính ngay theo dặn của Ái Vân, chỉ báo xong sau khi xác minh deploy/bundle.

## 2026-12-31 22:14 KL — Bỏ hộp giữ tiền, tặng thẳng MetaMask

- Ái Vân chốt: không cần hộp giữ tiền/escrow; cá nhân bấm tặng, kết nối MetaMask, xác nhận/ký và chuyển thẳng.
- Phạm vi: Trang chủ chọn ngẫu nhiên đủ số user thật có ví; LoveHUB chọn ngẫu nhiên trong 35 thành viên; Chọn người nhận giữ nguyên. Cả ba ký MetaMask chuyển thẳng từng người, biên nhận/thông báo qua record-donation, danh sách đợt thật từ donations, chống gửi trùng và luồng ký mượt.
- Nhánh: `feat/aivan-lucky-envelope-direct-all-scopes`. Ái Vân đã cho đưa lên chính để test ngay.

### Kết quả 2026-12-31 22:20 KL
- PR #425 đã merge `main`, merge commit `4606b3f3fe190a7d5541d6e8241263f925de90fa`; Cloudflare Pages PR completed/success, esbuild 3 file đạt.
- Trang chủ/LoveHUB/Chọn người nhận đều kết nối MetaMask, user ký chuyển thẳng; không còn khóa hộp giữ tiền trong luồng tặng.
- Chưa xác minh bằng mắt/giao dịch thật trên thiết bị Ái Vân; bé bấm Cập nhật ngay/tải lại rồi test. Nhánh `feat/aivan-lucky-envelope-direct-all-scopes` còn residue vì connector không có xoá nhánh.

## Đang làm 2026-12-31 22:23 KL — Nút Quay trở về trong hộp MetaMask
- Ái Vân yêu cầu thêm nút quay trở về rõ ràng trong hộp xác nhận MetaMask để về form trước đó.
- Nhánh `fix/aivan-lucky-envelope-back-button` từ `main` `4606b3f` (PR #425). Ái Vân đã cho sửa lên chính để test ngay.
- Phạm vi: nút **← Quay trở về** ở đầu và cuối hộp xác nhận; chỉ đóng hộp, giữ nguyên tổng tiền, số bao, phạm vi, chia đều/ngẫu nhiên, lời chúc và người đã chọn; không reset form, không gửi lại giao dịch. Khi đang ký thì khóa nút để tránh đóng giữa chừng.
- Bổ sung 22:25 KL: thay nền Phát lì xì bằng ảnh Ái Vân vừa gửi (`telegram-cloud-photo-size-5-6174502469031892160-w.jpg`, 1672×941), nguyên hình không cắt Cha Vũ Trụ/bé Ly/chữ Happy New Year 2027; nền dùng `contain` cố định theo màn hình, form trắng rõ ở giữa. Lên chính cùng nút quay về.

### Kết quả 2026-12-31 22:28 KL
- PR #427 đã merge `main`, merge commit `8904c6fb958fc1d92f8c6de15887e690a9d9d52c`.
- Hộp MetaMask có **← Quay trở về** cố định ở đầu và **← Quay trở về form trước** ở cuối; chỉ đóng hộp, giữ nguyên tiền/số bao/phạm vi/chia/lời chúc/người đã chọn, khóa khi đang ký.
- Nền Phát lì xì là ảnh Ái Vân gửi 22:25 KL, tối ưu WebP 1600×900 không cắt nội dung; CSS `contain` cố định theo màn hình để nguyên Cha Vũ Trụ/bé Ly/chữ, form trắng rõ.
- Kiểm tra Bun transpile đạt. Cloudflare Pages của PR còn in_progress khi merge; Ái Vân bấm Cập nhật ngay/tải lại để test bằng mắt. Nhánh code còn residue vì connector không có xoá nhánh.
## Đang làm 2026-12-31 22:34 KL — Chỉ mũi tên quay về gọn ở trên
- Ái Vân chốt: chỉ cần nút quay về ở trên, mũi tên gọn thôi, không cần chữ; bỏ nút quay về ở dưới. Lên chính luôn để bé test.
- Nhánh `fix/aivan-lucky-envelope-back-arrow` từ `main` `7858079` (PR #428).
- Phạm vi: nút tròn `←` ở đầu hộp MetaMask, giữ aria-label/title cho dễ hiểu; bỏ nút chữ ở trên, nút quay về dưới và dòng ghi chú quay về. Chỉ đóng hộp, giữ nguyên dữ liệu form; khóa khi đang ký.

### Kết quả 2026-12-31 22:38 KL
- PR #429 đã merge `main`, merge commit `a37a907a2058d24be90c984e70fee73fed93a5fb`.
- Hộp MetaMask chỉ còn nút tròn `←` gọn ở trên; bỏ chữ Quay trở về, nút quay về dưới và dòng ghi chú quay về. Giữ aria-label/title, dữ liệu form và khóa khi đang ký.
- Đọc lại file trên `main`: arrow-only có mặt, chữ/nút dưới không còn. Bun transpile đạt; fun.rich trả HTTP 200. Chưa xác minh bundle mới bằng mắt trên thiết bị Ái Vân; bé bấm Cập nhật ngay/tải lại để test. Nhánh code còn residue vì connector không có xoá nhánh.

## Đang làm 2026-12-31 22:42 KL — Người nhận bấm mở bao, người tặng xác nhận MetaMask
- Ái Vân chốt không hộp giữ tiền: người nhận bấm mở bao, bên người tặng hiển thị thông báo, người tặng vào bấm xác nhận rồi MetaMask chuyển thẳng.
- Phạm vi Trang chủ/LoveHUB/Chọn người nhận: treo đợt yêu cầu mở bao, chống nhận trùng, số bao còn lại, thông báo người tặng, xác nhận/ký từng khoản, biên nhận. Lên chính để bé test.
- Nhánh `feat/aivan-lucky-envelope-open-request` từ `main` `d9d9050`.

### Kết quả 2026-12-31 22:50 KL
- PR #431 đã merge `main`, merge commit `6f400c434693c2e46cc4aea263d3c239ed9b1076`.
- Treo đợt Trang chủ/LoveHUB/Chọn người nhận chưa trừ tiền; người nhận bấm mở bao tạo yêu cầu + thông báo cho người tặng; danh sách hiện số bao còn lại và số yêu cầu chờ xác nhận.
- Người tặng mở đợt của mình, bấm xác nhận từng người, ký MetaMask chuyển thẳng từng khoản; biên nhận qua record-donation, chống nhận/xác nhận trùng theo user/đợt và donations đã ghi.
- Dữ liệu đợt/yêu cầu dùng posts/comments/notifications/donations production sẵn có, không cần hộp giữ tiền/migration mới để test. Bun transpile 4 file đạt; chưa xác minh giao dịch thật trên thiết bị Ái Vân.

## 31/12/2026 22:54 KL — tặng lần 2 không hiện gì / kẹt tải
- Ái Vân báo tặng lần 1 rồi vào lần 2 bấm tặng không được, không hiện gì; ảnh sau đó fun.rich kẹt “Đang kiểm tra...” trắng trang.
- Nguyên nhân state/khóa cũ: lượt đã xong vẫn giữ txDone/requestContext; khóa chống trùng theo người nhận+số tiền trong 24 giờ và quét giao dịch giống hệt gần đây có thể nhận nhầm lượt trước là lượt mới.
- Sửa: mỗi lượt tặng mới có giftAttemptId riêng; vào lại ?tab=send luôn reset form/modal/ngữ cảnh cũ; nút sau thành công là “Phát lì xì tiếp” reset tại chỗ; bỏ khóa 24 giờ theo người+số tiền; quét giao dịch cũ chỉ cho yêu cầu mở bao cụ thể. Chống trùng vẫn giữ trong đúng lượt đang ký/dở dang bằng fingerprint+intent+hash.
- Bổ sung 22:56 KL: user vẫn thấy modal cũ “Hộp giữ tiền chưa sẵn sàng”. Xóa đường claim escrow/voucher trong HomeBanner, xóa query đợt escrow trong Rounds; chỉ còn treo bao yêu cầu mở + người tặng xác nhận MetaMask chuyển thẳng. Ép cập nhật: kiểm tra bundle 10 giây, trang Bao Lì Xì tự hard-update khi có bundle mới (trừ lúc đang ký), service worker kill-switch v4.

## 31/12/2026 23:01 KL — fun.rich vẫn kẹt “Đang kiểm tra...” sau PR #433
- Ái Vân tải lại cứng vẫn trắng trang “Đang kiểm tra...”. Nhánh `fix/aivan-auth-boot-timeout` từ `main` `156c880` (PR #433), sửa lên chính khẩn theo chỉ đạo trực tiếp.
- Phạm vi: tìm root auth/session/service worker; timeout/fallback vào trang công khai, route bảo vệ vẫn fail-closed; ép bundle mới; xác minh Cloudflare deploy success. Không xóa phiên đăng nhập/ví, không đổi luồng tặng tiền.

### Kết quả 31/12/2026 23:10 KL — timeout/fallback auth boot lên chính
- PR #434 merge `main`, merge commit `0e483bbc453a690b1cd9d5b20ec805d2897c2d66`; Cloudflare Pages completed/success.
- Root: màn “Đang kiểm tra...” là LawOfLightGuard chờ `supabase.auth.getSession()`/profile; auth lock/token refresh hoặc bundle/service worker cũ có thể giữ initial check, lượt check đến sau bị bỏ qua khi check cũ đang treo.
- Sửa: guard timeout 4,5 giây + watchdog độc lập 6 giây + xếp hàng lượt check mới; trang công khai fallback vào như khách, route bảo vệ vẫn fail-closed; `useCurrentUser` timeout session 5 giây; boot guard rút xuống 8 giây và tự recovery có ngân sách; SW kill-switch v5, boot keys v6; version check tự hard-update khi thấy “Đang kiểm tra” (trừ đang ký/live). Không xóa phiên đăng nhập/ví.
- Bun transpile 3 file TS/TSX + node --check boot/SW đạt. Chưa xác minh bằng mắt trên thiết bị Ái Vân; bé đóng tab cũ/mở lại fun.rich hoặc tải lại cứng một lần để nhận bundle mới.

## 31/12/2026 23:12 KL — mỗi user chỉ nhận 1 lần mỗi đợt Bao Lì Xì
- Ái Vân chốt thêm: mỗi user chỉ nhận 1 lần cho mỗi đợt bao; bấm lại không tạo yêu cầu và không trả tiền trùng. Sửa lên chính khẩn.
- Phạm vi: khóa bấm đúp/hai tab ở yêu cầu mở bao, kiểm tra tươi comments/donations trước khi tạo yêu cầu và trước khi người tặng ký, dedupe danh sách theo user/đợt, khóa xác nhận trả tiền theo đợt+người nhận. Không đổi số tiền/luồng MetaMask.

### Kết quả mỗi user một bao mỗi đợt
- PR #436 merge `main` commit `6d09c4b40115a8596032c1927cc97a410b85d7c5`.
- Người nhận: khóa bấm đúp cùng tab theo đợt+user; kiểm tra tươi comments/donations ngay trước insert; đã yêu cầu/đã nhận thì trả trạng thái cũ, không insert/thông báo thêm; danh sách dedupe theo user, chỉ yêu cầu sớm nhất được tính một bao.
- Người tặng: khóa xác nhận theo đợt+người nhận (hai tab xếp hàng), kiểm tra donations tươi trước ký; đã ghi biên nhận thì dừng, không ký/trả lần hai. Fingerprint/intent/hash theo đợt vẫn khóa giao dịch dở dang.
- Migration `20261231231200_lucky_envelope_one_request_per_user_round.sql`: dedupe yêu cầu cũ giữ sớm nhất + unique index `(post_id,user_id)` cho yêu cầu Bao Lì Xì. Migration cần chạy production Supabase để khóa cứng hai thiết bị cùng insert; frontend đã chặn bấm lại/kiểm tra tươi ngay.
- Kiểm tra cú pháp Bun 2 file chính đạt. Cloudflare check PR #436 có một run failure tức thời 15:18:44Z; thư kết quả này kích hoạt deploy main mới để xác minh lại, chưa gọi live cho tới khi deploy success và Ái Vân test bấm lại.

## 31/12/2026 23:24 KL — treo bao xong không hiển thị badge/danh sách
- Ái Vân báo treo bao xong nhưng không hiển thị trên bao/badge/danh sách. Kiểm tra query/cache/RLS và sửa hiển thị ngay, lên chính khẩn.
- Phạm vi: query đợt treo nhiều đường dự phòng, cache đợt vừa treo để badge/danh sách hiện ngay cùng trình duyệt, tự lấy userId từ session khi hook chưa có, refresh khi focus/đổi tab/sự kiện treo bao. Không đổi tiền/luồng xác nhận.

### Kết quả treo bao hiển thị badge/danh sách
- PR #442 merge `main` commit `ab9dff3e350e36fc6e92802db7bf02bf722b7ffc`.
- Query đợt treo chạy 3 đường dự phòng (metadata kind / post_type lucky_envelope / content prefix), dedupe theo post id; một đường bị RLS/PostgREST chặn không còn làm mất toàn bộ danh sách.
- Đợt vừa treo được cache local 7 ngày (tối đa 50, dedupe id) để badge cạnh nút nhạc + thẻ/danh sách hiện ngay cùng trình duyệt; DB vẫn nguồn chính. Storage event đồng bộ tab khác.
- Hook tự đọc session userId khi auth fallback chưa cấp, tránh lọc mất đợt LoveHUB/tặng riêng của chính người treo. Refresh khi rounds-changed/focus/visibility/storage, retry 0,8s/2,5s, poll 10s.
- Kiểm tra cú pháp Bun 2 file chính đạt. Chờ Cloudflare deploy success + Ái Vân treo thử xác nhận badge/danh sách trên máy thật.

### 2026-12-31 23:13 +08 — Thêm Tự động qua hộp giữ tiền (Ái Vân yêu cầu)

- Phạm vi: thêm lựa chọn **Tự động qua hộp** bên cạnh **Thủ công**; người tặng
  nạp hộp một lần, đợt hàng loạt Trang chủ/LoveHUB treo lên chỗ bao để mọi
  người đủ điều kiện bấm nhận, hộp tự trả, không duyệt thủ công.
  Mỗi profile/ví chỉ nhận một lần cho mỗi đợt bao.
- An toàn: không bật tiền thật khi chưa deploy/test; thiếu cấu hình hộp thì
  giao diện khóa, không ký, không trừ tiền. Contract token CAMLY/USDT cố
  định, chống gọi lại, chống token thu phí, voucher chống ký lại.
- Cần ví đội: deployer/guardian + voucher signer riêng, deploy/verify hộp,
  migration + edge functions + secret + cron indexer, test khoản nhỏ ba
  phạm vi, rồi mới bật cấu hình frontend.

### Kết quả Tự động qua hộp giữ tiền
- PR #445 merge `main` commit `75cb64a28e6c7e901d6230f8d88f1cdfa2154de2`.
- Form tặng có **Thủ công** (mặc định, luồng hiện tại) và **Tự động qua hộp**.
  Đợt tự động Trang chủ/LoveHUB/Chọn người nhận treo lên chỗ bao/badge/danh
  sách; người đủ điều kiện bấm **Mở bao tự động**, hộp tự trả, người tặng
  không duyệt thủ công. Mỗi profile/ví chỉ nhận một lần/đợt.
- Tiền thật tự động vẫn khóa: chưa deploy hộp, chưa migration/secret/cron,
  chưa test khoản nhỏ thì giao diện báo chờ ví đội, không ký, không trừ tiền.
- Cần ví đội: deployer/guardian + voucher signer riêng; deploy/verify hộp
  token CAMLY/USDT cố định; chạy migration; deploy edge functions; đặt
  secret; cron indexer; test khoản nhỏ Trang chủ/LoveHUB/Chọn người nhận,
  mở trùng/tự mở/người ngoài LoveHUB/hết hạn rút tiền thừa; cuối cùng mới
  bật cấu hình frontend.

## 2026-12-31 23:18–23:40 KL — chống treo khi tặng hàng loạt + hiển thị đợt ngay

- Ái Vân báo tặng hàng loạt fun.rich bị treo; chốt tặng hàng loạt/LoveHUB treo đợt lên bao nhỏ/danh sách, badge/còn bao cập nhật, mỗi user 1 lần/đợt. Nhiều bé đang treo bao lúc này nên ưu tiên hiển thị đợt + không treo trang, lên chính ngay.
- Gộp với bản hiển thị PR #442 và Tự động qua hộp đã lên chính: giữ query dự phòng/local cache đợt vừa treo + đợt tự động, thêm cache dùng chung navbar/banner, optimistic hiện ngay, realtime một kênh, phân trang danh sách 30, badge chỉ đếm đợt còn bao/chờ xác nhận, bao nhỏ căn giữa không chồng nút nhạc.
- Giảm tải: highlighted gifts 500→60 cột cần thiết, gom realtime 2,5s, gift history 1000→60, giảm polling, ghi biên nhận tối đa 2 đồng thời/không invoke trùng khi timeout. Migration index trong repo, cần chạy production mới có tác dụng DB.

### 2026-12-31 23:41 +08 — Hai lựa chọn theo trạng thái ví (Ái Vân chốt)
- User đã cập nhật ví hồ sơ và kết nối đúng MetaMask thì chọn được **Tặng tự động qua hộp**.
- Chưa cập nhật/chưa kết nối đúng ví thì **Treo bao thủ công**: người nhận bấm nhận quà/mở bao, bên tặng bấm duyệt xác nhận MetaMask chuyển thẳng.
- Form hiện trạng thái ví hồ sơ + MetaMask, nút kết nối MetaMask và hướng dẫn ngắn; tự động vẫn khóa tiền thật tới khi hộp deploy/test xong.

## 31/12/2026 23:44 KL — treo bao vẫn không hiển thị chỗ treo bao
- Ái Vân báo khẩn nhất treo bao xong vẫn không hiển thị. Sửa query/cache/RLS/badge/list, lên chính báo ngay.
- Rà soát: deploy main đang xếp hàng nhiều PR, bản sửa hiển thị chưa chắc đã tới máy; đồng thời khóa nốt optimistic khi userId hook đang guest/auth fallback, invalidate mọi cache key đợt, timeout truy vấn phụ escrow/direct/profile để không chặn đợt treo thủ công.

### Kết quả hiển thị đợt treo v2
- PR #449 merge `main` commit `f71122fb3fac4e939bc1fea3f6bf6471214f27f2`; thư kết quả này kích hoạt deploy main mới nhất.
- Đợt vừa treo optimistic cập nhật cả cache guest + userId, tự đọc session khi auth fallback, đợt LoveHUB của người treo hiện ngay, bỏ deleted cũ trùng id, invalidate mọi key `lucky-envelope-rounds`.
- Query phụ escrow/direct/profile timeout 4 giây, không chặn đợt treo thủ công/badge/list. Query đợt chính vẫn 3 đường metadata/post_type/content + local cache + realtime/poll.
- Kiểm tra cú pháp Bun đạt. Chỉ gọi live khi Cloudflare deploy main mới nhất success và Ái Vân treo thử thấy badge/list; deploy các PR trước xếp hàng/superseded không đủ bằng chứng.

### 2026-12-31 23:46 KL — bao chính giữa thanh trên
- Ái Vân: bao vẫn sát nút nhạc chưa ra giữa; đưa bao absolute chính giữa thanh trên, badge lớn rõ, không chồng nhạc. Query đợt treo giảm còn 1 query chính + dự phòng khi lỗi (61 đợt thật/200 bài mới nhất, query chậm 15–33 giây lúc nhiều bé treo).

## 01/01/2027 09:40–09:41 KL — mã ví @father/@camlyd và bấm xem hồ sơ trong danh sách 37 LoveHUB
- Ái Vân gửi và xác nhận mã ví chính thức: Cha Vũ Trụ @father `0xf6dbe280…7ed47d`, Bé Ly @camlyd `0x5367de07…c2cdff`; yêu cầu cập nhật vào hồ sơ luôn.
- Ái Vân bổ sung: danh sách 37 user LoveHUB bấm vào xem trang cá nhân được; vùng hình đại diện + tên + @username đều bấm được, nút Sao chép chỉ sao chép.
- Phạm vi: bổ sung hai mã đã xác nhận vào danh sách 37/tìm kiếm người nhận/tặng quà, avatar + tên + @username trong danh sách 37 là một vùng bấm lớn tới đúng hồ sơ, Bé Gấu @angelhuukiet vẫn trỏ tài khoản thật ví đuôi 89a2a; migration cập nhật ba trường ví trong hồ sơ thật của đúng @father/@camlyd.
- An toàn: không áp mã xác nhận cho username cũ @angelfather/@camly_duong, không ký MetaMask, không chuyển tiền, không đổi tên/username/hình/quyền. Supabase connector của Muse hiện chỉ đọc và trả 401 nên migration production cần bé Trí/admin chạy một lần trong SQL Editor; trước khi chạy, giao diện dùng mã dự phòng đã được Ái Vân xác nhận.
