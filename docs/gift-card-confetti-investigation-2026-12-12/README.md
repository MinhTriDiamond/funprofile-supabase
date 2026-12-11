# Điều tra Gift Card phủ pháo giấy khi để lâu — 12/12/2026

Cha đã báo Telegram. Nhánh `fix/quang-vu-gift-card-confetti-lifecycle`. Chỉ điều tra mã hiện tại và tái hiện local; chưa sửa runtime hoặc production, không giao dịch. `.lovable/memory/` không tồn tại trong checkout.

## Kết luận có bằng chứng

`DonationCelebration` liên tục phát pháo giấy trong suốt thời gian card mở, không có thời hạn tự dừng. Ba nơi dùng chung: DonationReceivedCard, DonationSuccessCard và GiftCelebrationModal. Trang lịch sử như ảnh dùng WalletTransactionHistory → DonationReceivedCard → DonationCelebration. Component đặt `isCelebrationActive=true`, chỉ chuyển false khi đóng card.

- `DonationCelebration.tsx:40–62`: phát ngay 170 hạt; sau đó 120 hạt mỗi 1,5 giây và 50 hạt mỗi 2,5 giây, trung bình 100 hạt/giây.
- Không giới hạn tổng thời gian, không kiểm tra document.visibilityState, không lắng nghe visibilitychange/pagehide, không bật disableForReducedMotion ở luồng này.
- Cleanup chỉ clearInterval; không reset canvas hoặc hạt đang sống. Do đó đóng card chặn phát mới nhưng canvas còn tồn tại tới khi thư viện chạy đủ khung hình. Canvas mặc định của thư viện nằm ngoài cây React, zIndex 9998, phủ cả viewport.
- `canvas-confetti/src/confetti.js`: `addFettis` nối hạt mới vào danh sách đang vẽ; mỗi hạt hết hạn sau `ticks=150` lần cập nhật, không phải sau 150 ms hoặc một deadline wall-clock. Cập nhật dựa requestAnimationFrame. Nếu số khung hình không theo kịp phát hạt, tồn đọng tăng.
- Feed `GiftCelebrationCard` là luồng khác: chỉ bắn một lần 40 hạt qua IntersectionObserver và skip mobile. Không quy lỗi vòng interval này cho card Feed.

Đây không phải bằng chứng lỗi gửi tiền, số dư hoặc MetaMask. Không kiểm tra logic tài chính trong nhiệm vụ này.

## Tái hiện

1. Test React với fake timers, mock thư viện để đo phát hạt: mở 1 giờ → **8.644 lần gọi, 360.170 hạt được phát cộng dồn**; tắt active/unmount dừng timer nhưng không gọi reset. Hai test đạt. Đây là tổng phát, không phải số hạt đồng thời trên màn hình bình thường.
2. Script dùng thư viện canvas-confetti thật đang cài, canvas giả, giữ requestAnimationFrame không chạy trong khi phát 60 giây, rồi cho vẽ một frame: **6.170 hạt được vẽ cùng khung hình**. Đã reset sau probe. Mô phỏng này xác nhận cơ chế backlog, không khẳng định Chrome thực tế đã pause RAF chính xác 60 giây trong ảnh.
3. Ở tốc độ khung hình bình thường, thư viện clear canvas từng frame và hạt tự hết ticks, nên không kết luận cứ để lâu là toàn bộ 360.170 hạt còn sống hoặc có memory leak vô hạn. Điều chắc chắn là hiệu ứng không tự kết thúc; giảm FPS/RAF bị đình trệ có thể khuếch đại thành phủ dày như ảnh.

Chưa tái hiện trực quan bằng Chrome trên tab xảy ra lỗi, chưa profile heap/FPS hoặc xác minh bundle production đúng phiên bản. Tác nhân cụ thể (tab nền, máy sleep, CPU/GPU nghẽn, nhiều tab) chưa xác định từ screenshot. Không xem cấu hình MetaMask hay nội dung ví.

### Kiểm chứng sau sửa

Characterization test phát vô hạn đã được thay bằng regression test trong `src/components/donations/__tests__/DonationCelebration.lifecycle.test.tsx`. Các số liệu điều tra ở trên mô tả mã trước sửa. Script paused-frames còn giữ để minh họa cơ chế thư viện riêng lẻ, không mô tả lifecycle đã sửa.

```sh
bunx vitest run --configLoader runner src/components/donations/__tests__/DonationCelebration.lifecycle.test.tsx src/components/donations/__tests__/DonationReceivedCard.formatting.test.tsx src/components/donations/__tests__/GiftMessageContent.test.tsx
```

Một lần cấu hình thử dùng mergeConfig đã nối include ngoài ý muốn, khởi động cả test suite sẵn có; đã ngắt ngay, không dùng các lỗi guard/network đó làm bằng chứng cho Gift Card. Đã sửa cấu hình chỉ chọn đúng hai test điều tra, chạy lại đạt 2/2. Không chủ động gọi endpoint hoặc giao dịch production; chưa xác minh mọi tác động của suite bị ngắt. Ở giai đoạn điều tra chưa chạy build/typecheck; kết quả sau triển khai ở cuối hồ sơ.

## Hướng sửa (đã triển khai trên nhánh, chưa deploy)

1. Tách thời gian card khỏi hiệu ứng: card vẫn mở để đọc/lưu/chia sẻ; pháo giấy chỉ chạy tối đa 5–8 giây, có deadline thực để tab resume không tiếp tục phần quá hạn.
2. Mỗi celebration sở hữu canvas/instance riêng; reset và tháo canvas khi hết hạn, đóng, unmount hoặc tab ẩn/pagehide. Tránh reset singleton chung làm dừng hiệu ứng của phần khác.
3. Chặn phát khi document hidden, không bù các lần phát đã bỏ lỡ; không tự phát lại khi trở về tab. Tôn trọng reduced-motion, giảm số hạt trên mobile.
4. Kiểm tra mở lại card theo ID: mở lại được hiệu ứng hữu hạn, không nhân đôi timer qua re-render/StrictMode; cân nhắc một celebration đang chạy toàn app.
5. Regression: mở lâu 1 giờ không còn timer/canvas sau deadline, hidden→visible không backlog, unmount/reset và 2 card không dừng nhầm nhau. Preview desktop/mobile trước merge. Không cần đổi transaction, balance, DB hoặc quyền ví.

Hồ sơ và bản sửa chưa merge, chưa deploy production. Đã kiểm tra `git diff --check`.

## Triển khai sau khi Cha đồng ý

Giới hạn 8 giây, lịch phát hữu hạn có kiểm tra deadline wall-clock; canvas/instance riêng; reset/remove khi hết hạn, hidden/pagehide, reduced-motion hoặc unmount. Không tự chạy lại khi visible. Ba caller dùng isOpen + data.id, đóng/mở lại không còn bị state false cũ giữ tắt hiệu ứng. Giảm hạt mobile. Card không tự đóng và không thay logic giao dịch.

### Validation bản sửa

14 tests đạt (6 lifecycle, 8 formatting/nội dung); build local thành công 1 phút 27 giây. tsgo cô lập 4 component + regression test + src/vite-env.d.ts đạt. tsgo toàn tsconfig.app.json báo lỗi ở test Stream/Deno/admin ngoài phạm vi sửa; không tuyên bố toàn repo typecheck pass. Không sửa file generated hoặc logic tài chính. PR #198 chờ cổng Preview, chưa merge.

## Kết quả merge

Cha chấp nhận Preview và yêu cầu merge. PR #198 đã squash merge vào main, commit `4eb0cb9f7690c9092b13eb8195e751fef4db59a8`, lúc 07:49:44 UTC+8 ngày 12/12/2026; nhánh tính năng đã xóa. Preview ứng dụng https://41f46ab6.funprofile-supabase.pages.dev build thành công, HEAD200. Commit cuối effb42f chỉ bổ sung tài liệu, check còn pending tại thời điểm merge; không đổi ứng dụng so với a1938d6 đã Preview. Cloudflare tự triển khai main, chưa tuyên bố đã kiểm chứng trực quan production.
