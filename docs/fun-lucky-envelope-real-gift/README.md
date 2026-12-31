# Bao Lì Xì thật — kiến trúc và cổng mở tiền thật

Ngày: 31/12/2026. Nhánh: `feat/aivan-lucky-envelope-real-gift`.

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

## Chặn hiện tại / việc cần quyền
- Chưa deploy escrow testnet, chưa có CAMLY/USDT testnet chính thức, chưa có voucher signer secret trong dashboard, chưa chạy migration/indexer/edge function.
- Không tự deploy Mainnet, không chuyển tiền thật, không mở rộng. Cần test số tiền rất nhỏ trên testnet, kiểm tra claim/refund/reorg/finality, audit contract và bé Trí nghiệm thu duyệt.
- Frontend mặc định khóa tiền thật bằng `VITE_LUCKY_ENVELOPE_REAL_ENABLED` + địa chỉ escrow; thiếu một trong hai thì không ký, không treo bao mẫu.


Cập nhật 19:42 KL: Ái Vân nói bé Trí duyệt, chuẩn bị mainnet-ready trên nhánh riêng. Xem `MAINNET-RUNBOOK.md`. Frontend vẫn khóa tới khi có địa chỉ escrow đã deploy/test và cờ bật.
