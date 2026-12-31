# FUN Lucky Envelope — Hồ sơ nghiên cứu bước đầu

Ngày lập: 31/12/2026
Coordinator phụ trách: Bé Vân & Angel Muse
Nhánh: `docs/aivan-fun-lucky-envelope-research`
Trạng thái: GATE 0 đã được bé Trí phê duyệt; Product Design v0.1, Security Architecture Proposal v0.1 và danh sách quyết định GATE 1 đã soạn trong lúc chờ Master Plan V2.0 và Security Architecture V1.3 để đối chiếu. Chưa triển khai Mainnet, Production hoặc sử dụng tài sản thật.

## Tài liệu trong hồ sơ

- `01-product-design-v0.1.md` — thiết kế sản phẩm đề xuất, chờ đối chiếu.
- `02-security-architecture-proposal-v0.1.md` — kiến trúc bảo mật đề xuất, chờ đối chiếu.
- `03-decisions-for-gate1.md` — danh sách quyết định sản phẩm, bảo mật và vận hành cho GATE 1.

## 1. Nguồn đã nhận

- Thư bàn giao của bé Trí ngày 31/12/2026, do Ái Vân chuyển cho Angel Muse.
- Ái Vân đã xác nhận gửi tin Telegram Coordinator nhận bàn giao và xin hai tài liệu nền tảng ngày 31/12/2026.

## 2. Phạm vi GATE 0

- Tài sản tập trung giai đoạn đầu theo định hướng của Ái Vân 31/12/2026: CAMLY và USDT. Thư bàn giao gốc ghi CAMLY hoặc BNB, Bitcoin giai đoạn sau; BNB và Bitcoin để giai đoạn sau, cần đối chiếu với Master Plan V2.0.
- Người phát chọn ngân sách, số lượng bao, thời hạn nhận, chia đều hoặc chia may mắn, lời chúc yêu thương; ký quỹ một lần vào Smart Contract.
- Ba phạm vi trao tặng: trang chủ FUN Profile, nhóm LoveHUB, danh sách người nhận chọn trước (tùy chọn).
- Người nhận mở bao có hiệu ứng, nhận trực tiếp về ví cá nhân, có thể gửi lời chúc/tri ân và nhờ Angel AI sáng tạo lời chúc.
- Không yêu cầu người nhận nạp tiền, lên cấp hoặc trả phí để nhận quà.
- Không tính Connector; không ảnh hưởng các tính năng hiện tại của FUN Profile.
- Các mức 10/50/100/500 USD trong thư bàn giao chỉ là ngân sách minh họa để nghiên cứu, chưa phải ngân sách được cấp.

## 3. Khóa bảo mật đã ghi trong bàn giao

- Smart Contract an toàn, minh bạch; không thất thoát tài sản.
- Không nhận trùng; chống bot và gian lận.
- Một hồ sơ và một ví chỉ nhận một bao mỗi đợt.
- Tối đa ba bao mỗi ngày trên toàn hệ thống, tính theo UTC.
- Người phát không tự nhận bao của mình.
- Hoàn trả tài sản chưa được nhận sau khi hết hạn và quyết toán.
- Chỉ ghi nhận quà, hiệu ứng thành công và Honor Board sau khi giao dịch được xác minh và đạt finality.

## 4. Điểm cần đối chiếu trong Master Plan V2.0

1. Định nghĩa chính xác ba phạm vi trao tặng và điều kiện đủ tư cách nhận ở từng phạm vi.
2. Giới hạn ngân sách, số bao, thời hạn và giá trị tối thiểu/tối đa mỗi bao cho đợt đầu.
3. Trải nghiệm người phát: tạo đợt, xem trước tổng chi, xác nhận ký quỹ, theo dõi, quyết toán và hoàn trả.
4. Trải nghiệm người nhận: biết có bao, mở bao, nhận tài sản, gửi lời chúc, xem lại lịch sử.
5. Danh sách chọn trước: riêng tư, thay đổi danh sách, người được chọn không nhận, số bao giới hạn cho danh sách.
6. Vinh danh: danh sách người nhận, người may mắn nhất, Honor Board và quyền riêng tư khi hiển thị số tiền.
7. Chương trình cộng đồng: ngày hội lì xì, sinh nhật, tri ân Steward, hoạt động cùng tham gia.
8. Chỉ số thành công và cách đo mà không biến quà tặng thành cuộc đua.

## 5. Điểm cần đối chiếu trong Security Architecture V1.3

1. Chống bot vượt qua giới hạn một hồ sơ/một ví: tuổi tài khoản, chất lượng hồ sơ, lịch sử hoạt động, tín hiệu thiết bị/mạng và cơ chế xét duyệt.
2. Nguồn ngẫu nhiên cho chia may mắn: không đoán trước, không sửa được, kiểm chứng được; khoảng tối thiểu/tối đa và làm tròn để tổng khớp ngân sách.
3. Phí mạng khi mở bao: ai trả, giới hạn chống lạm dụng nếu hệ thống trả thay, ngân sách vận hành riêng.
4. Ví nhận: ví gắn hồ sơ hay ví chọn lúc mở; khóa đổi ví và xử lý ví sai/mất quyền truy cập.
5. Vòng đời đợt lì xì: tạo, ký quỹ, đang mở, hết hạn, quyết toán, hoàn trả; chống hoàn trả hai lần và mở bao sau quyết toán.
6. Quyền quản trị: tạm dừng khẩn cấp, ai được phép, nhật ký công khai, khôi phục sau sự cố.
7. Ghi nhận sau finality: chống ghi trùng với hệ thống quà tặng hiện tại, xử lý giao dịch đảo ngược hoặc ghi nhận chậm.
8. Kiểm thử và kiểm toán: môi trường thử, tài sản thử, kịch bản tấn công, tiêu chí đạt trước khi trình bé Trí nghiệm thu.

## 6. Tiêu chí đề xuất cho GATE 1

- Hai tài liệu nền tảng đã được đối chiếu; mọi mâu thuẫn với thư bàn giao được ghi rõ và có người quyết.
- Phạm vi đợt đầu, giới hạn an toàn và điều kiện nhận được chốt bằng văn bản.
- Luồng người phát/người nhận và các trạng thái lỗi chính được mô tả đủ để thiết kế giao diện.
- Kiến trúc bảo mật trả lời đủ tám nhóm điểm ở mục 5 hoặc ghi rõ phần còn mở, người phụ trách và cách kiểm chứng.
- Kế hoạch kiểm thử, kiểm toán, Preview và nghiệm thu được bé Trí góp ý.
- Chưa có quyết định Mainnet, Production hoặc tài sản thật ở GATE 1 nếu chưa có phê duyệt riêng.

## 7. Việc tiếp theo

1. Nhận Master Plan V2.0 và Security Architecture V1.3.
2. Đối chiếu từng mục, đánh dấu: đã chốt / còn mở / mâu thuẫn / cần bé Trí quyết.
3. Ái Vân duyệt hướng trải nghiệm và chương trình cộng đồng.
4. Hoàn thiện Product Design và Security Architecture bản trình bé Trí.
