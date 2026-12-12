# Nâng cấp gửi BTC native — 13/12/2026

Nhánh: `fix/quang-vu-native-btc-reliability`. Base: `57d4d55c132e4eae987c2a09ebad4935fcd431b7`.

## Hành vi

- Bitcoin/BTC tách khỏi BNB/BTCB; một người nhận nội bộ mỗi yêu cầu. Số tiền 0.00001–1 BTC, tối đa 8 chữ số thập phân, BigInt satoshi và kiểm tra checksum địa chỉ mainnet.
- Chuẩn bị yêu cầu có chữ ký server, đóng băng người gửi/nhận, số tiền và danh sách giao dịch đã có. Hai địa chỉ phải có quyền sở hữu đã xác minh. Lưu yêu cầu trước khi mở ví; không tự mở app ví.
- Chỉ báo thành công khi giao dịch có confirmation và server trả donation.id. Mempool chỉ là đang chờ. Ghi nhận lỗi có thể thử lại mà không gửi tiền lần nữa. Có thể dán txid để theo dõi.
- Đóng hộp thoại/dừng theo dõi không hủy giao dịch Bitcoin đã broadcast. Khôi phục yêu cầu đúng tài khoản; không tự bỏ yêu cầu hết hạn rồi cho gửi lại. Chỉ xóa khi người dùng xác nhận chưa gửi.
- Polling single-flight, abort khi dừng/đổi tài khoản, nghỉ khi tab ẩn. Provider chính khỏe: dò 2 request/15 giây (8/phút); đã có txid: 1/30 giây (2/phút), chưa tính fallback/retry.
- Máy quét chỉ ghi mới từ `2026-12-12T23:17:18Z`, không backfill/sửa lịch sử trước mốc. Danh tính lấy từ ownership tại block time; ví ngoài không tạo celebration post.

## Kiểm chứng

- 42 tests frontend / 9 files đạt (amount, địa chỉ, lifecycle, orchestration, recovery, panel và regression gift).
- 21 tests Deno đạt; Deno check cả 3 function đạt.
- tsgo phạm vi source/test thay đổi và dependencies đạt. Build local trước vòng chỉnh thông báo cuối đạt (2m39s); Cloudflare exact-head là cổng build cuối.
- Không chuyển BTC thật. Test dùng mock provider/Supabase; không chứng minh settlement thực tế.

## Giới hạn cần biết

- Yêu cầu input cùng địa chỉ gửi đã xác minh. Ví HD dùng nhiều địa chỉ/change có thể không khớp và cần đối soát; không gửi lại để thử.
- Một confirmation là chính sách hiện tại; chưa có bộ đối soát reorg sau khi đã ghi nhận.
- Baseline và cửa sổ block time 120 giây là kiểm tra freshness thực dụng, không phải nonce gắn mật mã vào giao dịch on-chain. QR/BIP21 không trả bằng chứng ký/txid về ứng dụng; PSBT/provider wallet integration là hướng nâng cấp tiếp theo.
- Ý định hết hạn sau 24 giờ. Đổi secret server làm vô hiệu yêu cầu đang chờ. Draft BTC cũ thiếu intent được giữ để hỗ trợ, không tự ghi nhận.
- `BtcSendDialog` gửi địa chỉ trực tiếp chỉ tạo URI mở ví; không thuộc luồng quà có intent. Admin manual-create-donation vẫn là đường đối soát có quyền admin.

## Triển khai và khôi phục

**Chưa triển khai backend production, chưa merge.** Preview frontend dùng chung backend hiện tại nên chưa thử gửi BTC thật trên Preview. Cần triển khai đồng bộ frontend và backend sau cổng Preview; client cũ không có intent sẽ bị từ chối ghi quà BTC mới.

Project production theo quy trình điều phối: `tljfqavndndfsvtazibe` (khác ref cũ trong AGENTS). Đã đối chiếu workflow, config và hostname URL; không in secrets. Không thay schema/secrets.

Ba function phải deploy vì shared helper được bundle riêng:

```
supabase functions deploy record-donation --project-ref tljfqavndndfsvtazibe
supabase functions deploy scan-btc-transactions --project-ref tljfqavndndfsvtazibe
supabase functions deploy manual-create-donation --project-ref tljfqavndndfsvtazibe
```

Trước rollout: đối chiếu lại version/source để tránh ghi đè Coordinator khác; xác nhận hai ví BTC verified; thông báo cập nhật client; chọn cửa sổ triển khai phối hợp, kiểm tra prepared intent, lỗi thiếu ownership và transaction fixture ở môi trường kiểm thử. Chỉ thực hiện giao dịch thật nếu có chỉ thị riêng về ví/số tiền.

Đã tải backup source live từng function vào `/private/tmp/btc-reliability-backup/`; ba index trùng base main. SHA256:

- record-donation: `890a65dcae3ccbc1b9b311f54d88555c0a2fd006e4b66bbcf157f4395811487f`
- scan-btc-transactions: `35a5618b66370ffbaab861df3a6389bf4d5a9cf93bbbf7e3d6e8782fee5ce429`
- manual-create-donation: `1ce81c9b367917f1135b599d7462244057a69e4c64b9b5491747369998c7b1cc`

Rollback: PR revert frontend về base tốt; deploy lại cả ba function từ base cùng shared dependencies trong checkout riêng. Không xóa donation đã ghi, không thay lịch sử đóng băng. Giữ txid/draft khi cần đối soát. Backup trong tmp chỉ là bản sao tạm, Git base là nguồn khôi phục bền vững.
