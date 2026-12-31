# Runbook mở tiền thật Bao Lì Xì escrow (Trang chủ/LoveHUB)

Code đã hoàn thiện nhưng **khóa tiền thật** cho tới khi đội làm đủ các bước
dưới đây. Muse không tự deploy contract, không giữ secret, không chuyển tiền.

## 1. Ví đội chuẩn bị (ngoài hệ thống)
1. Ví **deployer/guardian**: giữ BNB phí deploy; guardian chỉ `setPaused`
   khẩn cấp, không rút được tiền người dùng.
2. Ví **voucher signer**: ví riêng chỉ ký voucher, không giữ tiền. Tạo khóa
   trong trình quản lý secret của đội; địa chỉ signer ghi vào constructor.
   Lộ khóa signer = phải deploy escrow mới (signer immutable).
3. Deploy `contracts/FunLuckyEnvelopeEscrow.sol` (Solidity ^0.8.24) lên BSC
   mainnet (56) với constructor `(voucherSigner, guardian, USDT, CAMLY)` với USDT `0x55d398326f99059fF775485246999027B3197955`, CAMLY `0x0910320181889feFDE0BB1Ca63962b0A8882e413` (token cố định trong hộp, client không đổi được). Kiểm chứng
   source trên BscScan, ghi địa chỉ escrow.
4. Test số rất nhỏ trước khi mở rộng: tạo đợt Trang chủ 2 bao, claim 1 bao,
   hết hạn refund phần còn lại; đợt LoveHUB người ngoài danh sách bị chặn;
   người tặng tự claim bị chặn; claim trùng bị chặn.

## 2. Supabase (dashboard/SQL editor của đội)
1. Chạy migration `20261231210000_lucky_envelope_escrow_complete.sql`
   (migration mới, không sửa migration cũ). Nếu migration cũ
   `20261231192100` chưa chạy, migration mới tự tạo bảng còn thiếu.
2. Deploy 3 edge functions: `lucky-envelope-register-round`,
   `lucky-envelope-voucher`, `lucky-envelope-indexer`; deploy lại
   `record-donation` (đã thêm nhánh claim escrow). `config.toml` đã đặt
   verify_jwt: register/voucher = true, indexer = false (secret header).
3. Secrets (Edge Functions → Secrets), không đưa vào code/chat:
   - `LUCKY_ENVELOPE_REAL_ENABLED=true`
   - `LUCKY_ENVELOPE_ESCROW_ADDRESS=0x...` (địa chỉ đã deploy)
   - `LUCKY_ENVELOPE_VOUCHER_SIGNER_PRIVATE_KEY=0x...` (khóa ví signer)
   - `LUCKY_ENVELOPE_INDEXER_SECRET=<chuỗi ngẫu nhiên dài>`
   - Tùy chọn: `LUCKY_ENVELOPE_BSC_RPC_URL`, `LUCKY_ENVELOPE_FINALITY_CONFIRMATIONS=15`,
     `LUCKY_ENVELOPE_RECORD_CONFIRMATIONS=3`, `LUCKY_ENVELOPE_MIN_ACCOUNT_AGE_HOURS=24`
4. Cron gọi indexer mỗi 1–2 phút:
   `POST /functions/v1/lucky-envelope-indexer`, header
   `x-lucky-indexer-secret: <secret>`, body `{}`.

## 3. Frontend (Cloudflare Pages env, rồi redeploy)
- `VITE_LUCKY_ENVELOPE_REAL_ENABLED=true`
- `VITE_LUCKY_ENVELOPE_ESCROW_ADDRESS=0x...` (cùng địa chỉ ở bước 2)
Thiếu một trong hai: Trang chủ/LoveHUB chỉ hiện "Đã hiểu, quay lại",
không ký, không trừ tiền. Chọn người nhận direct không bị ảnh hưởng.

## 4. Thứ tự bật an toàn
Migration → edge functions + secrets → cron indexer → test nhỏ bằng ví đội
(tạo đợt, claim, biên nhận, refund) → mới đặt env frontend và redeploy.
Tắt khẩn cấp: guardian `setPaused(true)` và/hoặc bỏ cờ
`VITE_LUCKY_ENVELOPE_REAL_ENABLED` + redeploy; tiền trong escrow vẫn rút
được bằng `refundExpired` sau hết hạn (7 ngày mỗi đợt).

## Quy tắc đã chốt trong code
- Tối đa 999 bao/đợt, 3 đợt/ví/ngày UTC, hạn 7 ngày, 1 profile + 1 ví/đợt,
  người tặng không tự nhận, bao cuối nhận đúng phần còn lại.
- LoveHUB chỉ 35 username trong `src/lib/loveHubMembers.ts` (khớp bản sao
  server trong `supabase/functions/_shared/luckyEnvelope.ts`).
- Claim không tính Connector; biên nhận/Honor qua `record-donation` sau khi
  verify event `Claimed` + confirmations.

## Hai cách tặng trên giao diện

- **Thủ công** (mặc định): treo bao chưa trừ tiền; người nhận bấm mở bao,
  người tặng nhận thông báo, xác nhận và ký MetaMask chuyển thẳng từng người.
- **Tự động qua hộp**: người tặng duyệt đúng số CAMLY/USDT và ký nạp hộp một
  lần; người nhận bấm mở bao, ký mở bao một lần trong MetaMask, hộp tự chuyển
  tiền vào ví người nhận, người tặng không duyệt thủ công từng người.
  Mỗi profile và mỗi ví chỉ nhận một lần cho mỗi đợt. Bao hết hạn (7 ngày)
  chưa nhận: người tặng bấm rút phần còn lại trong hộp về ví.
- Khi chưa có `VITE_LUCKY_ENVELOPE_REAL_ENABLED=true` + địa chỉ hộp hợp lệ,
  lựa chọn Tự động qua hộp hiện rõ trạng thái chờ deploy/test, không ký và
  không trừ tiền. Không bật hai biến frontend này trước test khoản nhỏ.
- Người nhận ký mở bao nên ví người nhận cần một ít BNB trả phí mạng BSC,
  trừ khi đội làm thêm relayer trả phí sau này.
- Test khoản nhỏ bắt buộc cả ba phạm vi: Trang chủ (người ngoài mở được,
  người tặng không tự mở, mở lần hai bị chặn), LoveHUB (ngoài 35 thành viên
  bị chặn), Chọn người nhận (chỉ người được chọn mở được), hết hạn rút tiền
  thừa đúng số, biên nhận ghi sau claim thành công và không tính Connector.
