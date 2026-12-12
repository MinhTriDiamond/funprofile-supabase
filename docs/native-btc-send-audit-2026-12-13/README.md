# Rà soát luồng BTC thật — 13/12/2026

**Kết luận: có cơ chế hỗ trợ gửi BTC thật qua ví ngoài, nhưng chưa đủ bằng chứng để gọi là ổn định/hiệu quả trong production. Cần sửa độ tin cậy nhận diện và trạng thái trước khi mở rộng sử dụng.**

Audit tại main `57d4d55c132e4eae987c2a09ebad4935fcd431b7`. Chỉ thay tài liệu/harness audit; không sửa ứng dụng, database, function hay chuyển tiền thật. Không điều chỉnh lịch sử BTC đóng băng trước 15/10/2026.

## Luồng hiện tại

1. `UnifiedGiftSendDialog` mặc định chọn BSC; chọn mạng BTC (chain ID nội bộ 0) sẽ tự chọn token BTC. Chọn riêng token BTC không tự đổi mạng.
2. Đọc `profiles.btc_address` cho ví gửi/nhận. Số dư là số dư địa chỉ hồ sơ, không bảo đảm bằng tổng số dư ví HD thực sự sẽ ký.
3. Tạo `bitcoin:<address>?amount=<amount>`. Desktop hiển thị QR/copy; mobile tự mở URI sau 350ms. FUN Profile không tự xây UTXO/PSBT, ký hay broadcast BTC trong nhánh này. Ví ngoài xử lý chọn coin, phí và ký.
4. Dò địa chỉ nhận trên mempool.space + blockstream.info. Mỗi tick gọi cả `/txs` và `/txs/mempool` của hai provider; chu kỳ 5 giây, tối đa 20 phút, có quét khi focus/visible, timeout fetch 8 giây khi trình duyệt hỗ trợ.
5. Gặp output khớp số tiền ±2 sat thì đánh dấu found; gọi `record-donation`, sau đó mở celebration. Server kiểm tra txid thật/output/số tiền bằng BigInt, từ chối khi provider không xác minh được. Nhưng chấp nhận mempool và ghi donation confirmed.

## Phát hiện ưu tiên

### P1 — Nhận nhầm giao dịch và chưa chứng minh người gửi

- `src/hooks/useBtcTransactionPolling.ts` — `matchTx` chỉ so địa chỉ nhận/số tiền và cửa sổ thời gian 30 phút; không kiểm tra input người gửi. Baseline không loại giao dịch đã có: vòng đầu cho phép match, các vòng sau điều kiện `isFirstScan === false` lại cho qua.
- **Đã tái hiện:** một giao dịch xác nhận từ 10 phút trước lúc bắt đầu thao tác vẫn cho `found`, dù không có lần gửi mới.
- `supabase/functions/_shared/btcVerifyTx.ts` xác minh output nhưng không nhận sender để kiểm tra vin hay ràng buộc một send intent mới. Auth của record-donation chỉ xác nhận tài khoản gọi API, không chứng minh tài khoản ấy đã tạo giao dịch Bitcoin.
- Tác động: sai nhận diện/ghi công hoặc receipt cho giao dịch khác; chưa chứng minh mất BTC trực tiếp. Unique tx_hash chống ghi trùng không thay thế bằng chứng người gửi.
- Đề xuất: send intent bất biến, lấy txid do ví trả về khi tích hợp được; xác minh server gắn intent, txid, người nhận, số sat và bằng chứng quyền sở hữu người gửi phù hợp. QR fallback cần người dùng chọn/nhập txid thật và server xác minh; đừng coi một output cùng số tiền là đủ.

### P1 — Thành công giao diện khác thành công ghi nhận/xác nhận

- `UnifiedGiftSendDialog.tsx:323` trở đi: sau found, finalize gọi recordDonationBackground rồi luôn chuyển success/celebration. Hàm background nuốt lỗi/không trả kết quả ghi nhận; retry có thể hết và chỉ lưu pending.
- `btcVerifyTx.ts` trả ok cả khi `confirmed=false`; `record-donation/index.ts` vẫn insert `status: "confirmed"` và confirmed_at. Chưa thấy finalizer ở nhánh này theo dõi RBF/drop/reorg để sửa lại receipt/quà/điểm.
- Đề xuất tách: đã mở ví → đã broadcast → trong mempool → đủ confirmation theo chính sách → đã ghi nhận. Chỉ công bố thành công tương ứng, không cấp quyền lợi cuối cùng từ mempool. Lỗi ghi nhận phải hiện trạng thái chờ đồng bộ, retry idempotent, không yêu cầu user gửi lại tiền.

### P1 — Mạng/token không ràng buộc hai chiều; nhiều người nhận BTC không được xử lý đủ

- `chainTokenMapping.ts:getDisabledTokens` chỉ liệt kê key có giá trị undefined. BTC vắng khỏi map BSC nên không bị disable; mạng BTC lại chưa có map nên trả []. TokenSelector cho chọn tất cả token còn lại. **Hai ca tái hiện fail** khi yêu cầu chặn BTC ở BSC và BNB ở Bitcoin.
- Đúng như ảnh: chọn BTC trong khi Mainnet BNB vẫn sáng. Đường tính balance có thể trả 0 và chặn thao tác; chưa chứng minh tình huống này chuyển nhầm BNB. Server có chuẩn hóa chain=0 về BTC, giảm nguy cơ ghi sai symbol, nhưng không giải quyết sự nhầm lẫn trên UI/biên nhận client.
- Form cho phép danh sách nhiều người nhận; nhánh BTC handleSend và polling chỉ lấy `recipientsWithWallet[0]`, trong khi UI có tổng theo số người. Đề xuất BTC chỉ một người nhận trước; batch phải triển khai rõ từng output/txid.
- Đề xuất khóa cặp mạng/token hợp lệ ở UI và trước handler; chọn BTC tự chuyển Bitcoin hoặc yêu cầu đổi mạng rõ ràng.

### P1 — Dừng dò chưa hủy request đang chạy

- `useBtcTransactionPolling.stop()` chỉ clearInterval; tick không kiểm tra cancelled sau await và không có in-flight guard. Interval/focus/visible có thể chồng nhau.
- **Đã tái hiện:** stop khi fetch đang chờ, rồi fetch trả về vẫn chuyển found. Chưa khẳng định tự mở celebration sau unmount, nhưng kết quả bất đồng bộ chưa được vô hiệu hóa đúng.
- Đề xuất session/generation ID + AbortController, single-flight, kiểm tra phiên trước mọi cập nhật; lưu intent để khôi phục đúng khi mobile đóng tab.

### P2 — Số tiền, phí, số dư và hiệu quả truy vấn

- Polling và dialog vẫn dùng parseFloat/Number, Math.round(BTC*1e8); trái quy ước token math. BIP21 phải canonical decimal tối đa 8 chữ số, tính bằng string/BigInt satoshi từ đầu tới cuối.
- `useBtcBalance` trả số number, lỗi có thể bị UI thể hiện gần giống số dư 0; fetch balance không có timeout như polling. Nhánh BTC cho tiếp tục dù số dư hồ sơ thấp (hợp lý nếu ví ngoài dùng địa chỉ khác) nhưng UI phải nói rõ không xác minh số dư ví ký.
- `BtcSendDialog` riêng có MAX bằng toàn bộ balance, chưa trừ phí, input chỉ trim địa chỉ. Ví ngoài có thể từ chối; chưa có bằng chứng app tự ước lượng phí/đảm bảo amount+fee đủ tiền. Cần kiểm tra checksum/network địa chỉ và thông báo phí cuối cùng do ví xác nhận.
- 4 request/5 giây ≈48 request/phút, gần 960 request/20 phút cho một lượt chờ (ước tính cấu hình, không phải telemetry production); còn có tick focus/overlap. Tối ưu primary/fallback, single-flight, backoff/jitter, pause tab ẩn; sau khi có txid chỉ poll status tx đó.
- Các provider lỗi bị biến thành [], user không phân biệt chưa nhận giao dịch với mất kết nối; cảnh báo console sau 6 tick không giải quyết UX.

### P2 — Hướng dẫn MetaMask đã lỗi thời

BtcWalletPanel viết “MetaMask không gửi được BTC native”. Tài liệu chính thức MetaMask hiện có Bitcoin native. Điều đó **không chứng minh** URI/deeplink cụ thể của app tương thích mọi phiên bản. Cần cập nhật thông báo theo khả năng phiên bản/connector; QR/copy là fallback. Không ép user chuyển BTCB chỉ vì dùng MetaMask.

## Điểm tốt đang có

- Không giữ private key người dùng trong luồng QR; ví ngoài duyệt chuyển tiền.
- Server xác minh txid/output/số tiền thay vì tin client hoàn toàn; dùng BigInt trong helper BTC; fail-closed khi provider không dùng được.
- Manual confirm mặc định false khi lỗi đọc flag, server có khóa tương ứng; trạng thái flag production chưa kiểm tra.
- Hai provider, endpoint mempool riêng, timeout/no-store cho discovery; địa chỉ Base58 được bảo toàn chữ hoa/chữ thường.
- Có lưu pending donation và recovery BTC bỏ qua receipt EVM. Tuy nhiên recovery gửi `payload.chainId || 56`, nên chainId BTC=0 bị đổi thành 56; server có token BTC để nhận diện nhưng dữ liệu chain không nhất quán. Cần dùng `??` và kiểm tra explorer/lịch sử.

## Kiểm chứng và giới hạn

- Bộ hiện có chạy có chọn lọc: **47 pass, 1 skip, 1 fail**. Fail là kiểm tra RPC sweep anonymous không thực hiện được do DNS `ENOTFOUND` backend; không kết luận permission production hỏng. Không dùng kết quả này làm chứng nhận luồng gửi end-to-end.
- Harness audit riêng: **4/4 assertion an toàn fail**, tái hiện tx cũ, stop in-flight, và hai hướng khóa mạng/token. Đây là bằng chứng lỗi dự kiến, không nằm trong include mặc định `src/**` của bộ test thường. Chạy: `bunx vitest run --configLoader runner --config docs/native-btc-send-audit-2026-12-13/repro.vitest.config.ts`.
- Ban đầu mergeConfig đã nối include làm runner chạy thêm test ngoài phạm vi; đã dừng và thay bằng config override tách biệt. Kết quả lần đó không được dùng trong audit.
- E2E desktop/mobile hiện mock provider, cần session + recipient cấu hình; chưa kiểm thử một lượt ký/broadcast Bitcoin thật trong audit. Không xuất hoặc dùng khóa ví/session của người dùng. Không có số liệu production về tỷ lệ thành công, phí, thời gian xác nhận hay tỷ lệ mất ghi nhận.
- Đây là đánh giá mã nguồn + kiểm thử local, không xác nhận mã Edge Function production khớp repo hay provider production đang khỏe. Không sửa/xác minh lại lịch sử đóng băng.

## Lộ trình đề xuất

1. **Trước tiên:** khóa mạng/token và BTC single-recipient; ngừng false-success; ràng buộc intent/txid, server xác minh đúng người gửi/người nhận/satoshi; tách mempool khỏi confirmed; single-flight/cancel/session.
2. **Tiếp theo:** BigInt satoshi toàn luồng, kiểm tra địa chỉ/phí, pending recovery chính xác chain, trạng thái provider, backoff/cache và quan sát chất lượng.
3. **Sau đó:** tích hợp wallet trả txid/PSBT khi được hỗ trợ, vẫn giữ QR fallback. Chạy kịch bản testnet/regtest mô phỏng RBF, drop/reorg, mất mạng/đóng tab và ghi nhận lỗi trước khi smoke test mainnet được người dùng thực hiện riêng.

Điều kiện nghiệm thu: không match tx cũ; không ghi quà người gửi khác; cancel không phát sinh success; lỗi lưu không báo đã ghi; chỉ confirmed khi đúng chính sách; chọn token/mạng nhất quán; không bỏ sót người nhận; sai số 0 sat; recovery không làm gửi tiền lần hai; đo request/phút, thời gian phát hiện và tỷ lệ ghi nhận thành công. Chưa hứa ngưỡng SLA khi chưa có telemetry.

## Nguồn ngoài đã đối chiếu

- [MetaMask: Bitcoin](https://support.metamask.com/configure/networks/bitcoin) — hỗ trợ BTC native; không suy ra tương thích deeplink.
- [BIP21](https://github.com/bitcoin/bips/blob/master/bip-0021.mediawiki) — URI thanh toán; văn bản hiện dẫn sang BIP321, cần cân nhắc khi nâng cấp.
- [BIP125](https://github.com/bitcoin/bips/blob/master/bip-0125.mediawiki) — giao dịch chưa xác nhận có thể bị thay thế theo chính sách liên quan; mempool không đồng nghĩa settlement.
