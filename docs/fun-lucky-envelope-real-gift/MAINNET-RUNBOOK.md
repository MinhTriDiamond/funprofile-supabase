# Mở tiền thật Bao Lì Xì — runbook 31/12/2026

## Đã xác minh
- BSC mainnet USDT `0x55d398326f99059fF775485246999027B3197955`, symbol USDT, 18 decimals.
- BSC mainnet CAMLY `0x0910320181889feFDE0BB1Ca63962b0A8882e413`, symbol CAMLY, 3 decimals.
- Contract khóa hai token này khi deploy, chống reentrancy, token thu phí, nhận trùng, tự nhận, quá 3 đợt/ví/ngày UTC; refund sau hết hạn; guardian chỉ pause.
- Biên dịch Solidity 0.8.24 với `viaIR=true`, optimizer 200. EVM local: preselected claim, duplicate blocked, voucher claim, refund đều đạt.

## Cần bé/bé Trí bấm ví/dashboard (Muse không tự ký, không nhận secret)
1. Chọn địa chỉ công khai `voucherSigner` và `guardian` khác nhau. Private key signer chỉ đặt trong Supabase secret `LUCKY_ENVELOPE_VOUCHER_SIGNER_KEY`, không gửi chat/repo.
2. Deploy escrow BSC bằng ví deployer của đội với constructor `(voucherSigner, guardian, USDT, CAMLY)`, verify source BscScan với viaIR.
3. Chạy migration Supabase production, deploy edge functions voucher/indexer, đặt secrets `LUCKY_ENVELOPE_ESCROW_ADDRESS`, `LUCKY_ENVELOPE_INDEXER_CRON_SECRET`, `BSC_RPC_URL`.
4. Cloudflare Pages đặt `VITE_LUCKY_ENVELOPE_REAL_ENABLED=true` và `VITE_LUCKY_ENVELOPE_ESCROW_ADDRESS=<địa chỉ đã verify>`, redeploy.
5. Test nhỏ nhất: 10.000 CAMLY cho 1 người chọn trước; người nhận claim; kiểm tra ví, biên nhận/Honor sau finality; test refund một đợt hết hạn ngắn trên contract test riêng trước khi mở rộng.
6. Chỉ sau test nhỏ đạt mới merge nhánh này và mở cho cả nhà. Trang chủ/LoveHUB cần indexer phân bổ claim + eligibility chống bot hoàn chỉnh; preselected là phạm vi mở đầu an toàn nhất.
