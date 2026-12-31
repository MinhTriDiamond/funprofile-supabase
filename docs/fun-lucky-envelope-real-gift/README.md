# Bao Lì Xì thật — kiến trúc và cổng mở tiền thật

Ngày: 31/12/2026. Nhánh hoàn thiện escrow: `feat/aivan-lucky-envelope-escrow-complete`. Runbook mở tiền thật: `RUNBOOK.md` cùng thư mục.

## Rà hệ hiện có
- Tìm user thật tái dùng `profiles` + `profileSearch` (tên/username, không dấu); ví nhận theo thứ tự public/external/wallet như hộp tặng quà.
- MetaMask/wagmi đã có ở route `/lucky-envelope`; hộp tặng quà hiện tại chuyển thẳng từng người và `record-donation` xác minh/ghi biên nhận, Honor, thông báo.
- `FunDisperse` chưa deploy (địa chỉ null cả mainnet/testnet), CAMLY/USDT testnet chưa có địa chỉ trong cấu hình. Chuyển thẳng không dùng được cho bao treo/claim sau, nên cần escrow riêng.

## Luồng thật
1. Người tặng đăng nhập, chọn user thật hoặc phạm vi, nhập tổng CAMLY/USDT.
2. MetaMask kết nối, chuyển BSC Testnet cho đợt thử, approve đúng số tiền (không approve vô hạn) vào escrow.
3. Ký `createRound`; chỉ sau receipt success + indexer xác minh finality mới ghi đợt `open`, treo bao và hiện quà.
4. Preselected: người nhận claim trực tiếp bằng ví đã chọn. Trang chủ/LoveHUB: backend kiểm tra đăng nhập, tuổi/hoạt động tài khoản, LoveHUB, ví liên kết, chống bot, rồi ký voucher một lần; contract kiểm tra chữ ký, nonce, profile hash và wallet.
5. Claim thành công trên chain, indexer chờ finality rồi gọi luồng ghi donation tương đương `record-donation` với khóa chống trùng theo claim tx; biên nhận/Honor chỉ sau bước này. Không tính Connector.
6. Hết hạn: người tặng `refundExpired` nhận phần chưa claim. Guardian chỉ pause khẩn cấp, không rút tiền người dùng.

## Chống trùng/bot
- Contract: tối đa 3 đợt/ví/ngày UTC, không tự nhận, 1 wallet/đợt, profile hash/đợt cho voucher, nonce một lần, tổng preselected khớp escrow, bao cuối nhận phần còn lại.
- Backend/indexer: unique create tx, claim tx, round+profile, round+wallet; kiểm tra sender/token/amount/event trên chain, không tin số client gửi.
- Eligibility mở rộng cần bé Trí chốt ngưỡng tuổi tài khoản/hoạt động và quy tắc LoveHUB trước khi mở Trang chủ.

## Trạng thái hoàn thiện (31/12/2026)
- Frontend tạo đợt Trang chủ/LoveHUB BSC 56 khi đủ cờ + địa chỉ escrow: parse tiền Việt Nam, tối đa 999 bao, simulate, approve đúng số, `createRound` đúng scope, parse `RoundCreated`, đăng ký đợt; thiếu cấu hình modal chỉ "Đã hiểu, quay lại", không trừ tiền, không chuyển sang Chọn người nhận.
- Migration mới `20261231210000` bổ sung raw text, bảng từng bao, RPC cấp bao nguyên tử, unique profile/wallet/nonce, RLS; edge functions register-round/voucher/indexer và nhánh claim trong `record-donation` (không tính Connector) đã có trong repo.
- Claim UI đợt thật: Mở bao → voucher → MetaMask `claimWithVoucher` → receipt → record-donation/biên nhận, chống trùng theo đợt+user.
- Còn chặn ngoài code: đội deploy escrow bằng ví đội, chạy migration, deploy edge functions, đặt secrets/env và cron indexer theo `RUNBOOK.md`, test số rất nhỏ rồi mới bật cờ frontend. Muse không tự deploy contract, không secret, không chuyển tiền.

## Cập nhật tự động qua hộp (31/12/2026)

Giao diện có hai cách tặng song song: **Thủ công** như luồng hiện tại và
**Tự động qua hộp giữ tiền**. Tự động chỉ mở tiền thật sau khi ví đội deploy
hộp, chạy migration, đặt secret/cron, test khoản nhỏ và bật cấu hình
frontend theo RUNBOOK. Trước lúc đó nút tự động khóa an toàn, không ký,
không trừ tiền.
