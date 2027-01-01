# Ái Vân — dịch dòng trao gửi trên thẻ quà xuống dưới 01/01/2027

Ái Vân gửi ảnh lúc 11:13 +08 ngày 01/01/2027: dòng “đã trao gửi …” nằm sát ranh giới thác nước/phần xanh, phần trên của chữ khó thấy; yêu cầu tạm thời dịch chữ xuống dưới một chút để thấy trọn chữ.

- Chỉ tăng chiều cao vùng trên của `GiftCelebrationCard` thêm 1,2cqw: desktop/tablet 27,6cqw → 28,8cqw; mobile 36cqw → 37,2cqw.
- Cảnh lâu đài/thác, avatar, tên/@username và hộp quà giữ nguyên vị trí; dòng trao gửi neo ở đáy vùng trên nên hạ xuống trọn trên nền xanh.
- Khoảng cách từ dòng trao gửi tới lời chúc, logo và nút hành động giữ nguyên; không đổi màu sắc, dữ liệu hay logic tiền.
- Áp dụng mọi nơi dùng chung `GiftCelebrationCard` trên homepage/profile/Khoảnh Khắc Trao Quà; đơn vị cqw theo chiều rộng thẻ để ổn định khi zoom.
