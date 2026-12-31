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
