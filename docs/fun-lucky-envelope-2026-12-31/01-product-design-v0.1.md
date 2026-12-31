# FUN Lucky Envelope — Product Design v0.1 (bản đề xuất chờ đối chiếu)

Ngày: 31/12/2026
Người soạn: Bé Vân & Angel Muse
Trạng thái: **Đề xuất nghiên cứu, chưa chốt.** Bản này soạn từ thư bàn giao của bé Trí trong lúc chờ Master Plan V2.0 và Security Architecture V1.3. Khi nhận hai tài liệu nền tảng, mọi điểm trùng hoặc mâu thuẫn sẽ được đối chiếu và sửa lại trước GATE 1. Chưa code, chưa Mainnet, chưa Production, chưa tài sản thật.

## 1. Tinh thần sản phẩm

**TRAO TẶNG BẰNG YÊU THƯƠNG – ĐÓN NHẬN BẰNG LÒNG BIẾT ƠN.**

Bao lì xì không chỉ dành cho Tết. Bất kỳ ai, bất kỳ lúc nào, khi lòng tràn ngập niềm vui và muốn chia sẻ yêu thương, đều có thể phát bao lì xì cho cộng đồng. Mỗi ngày trên FUN Profile có thể trở thành một ngày hội của yêu thương, sẻ chia, hạnh phúc và lòng biết ơn.

Nguyên tắc cảm xúc:
- Người phát thấy rõ mình trao bao nhiêu, cho bao nhiêu người, trong bao lâu, và phần chưa nhận sẽ hoàn trả ra sao.
- Người nhận không phải nạp tiền, lên cấp hay trả phí; mở bao là niềm vui, không phải cuộc đua giành giật.
- Số tiền là món quà, lời chúc là trái tim của món quà. Hiệu ứng đẹp nhưng không che mất lời chúc và người trao.
- Vinh danh tôn vinh lòng trao tặng và niềm vui đón nhận, không xếp hạng người nhận theo giàu nghèo.

## 2. Ba phạm vi trao tặng

### 2.1 Trang chủ FUN Profile
- Đợt lì xì hiện trên trang chủ cho thành viên đủ điều kiện.
- Đến trước, mở bao trước, trong giới hạn một hồ sơ/một ví một bao mỗi đợt và tối đa ba bao mỗi ngày toàn hệ thống theo UTC.
- Thẻ đợt lì xì hiện: người phát, lời chúc, tài sản, tổng ngân sách hoặc khoảng giá trị mỗi bao, số bao còn lại, thời gian còn lại, phạm vi nhận.
- Không hiện số tiền chính xác của từng bao chưa mở khi chia may mắn; chỉ hiện khoảng giá trị đã công bố.

### 2.2 Nhóm LoveHUB
- Chỉ thành viên đủ điều kiện trong nhóm tham gia.
- Đợt lì xì hiện trong không gian nhóm, kèm lời chúc và hoạt động cùng vui nếu người phát chọn.
- Thành viên ngoài nhóm không mở được bao; cách hiển thị với người ngoài nhóm cần chốt ở GATE 1 (ẩn hoàn toàn hay hiện thẻ giới thiệu không mở được).

### 2.3 Danh sách người nhận chọn trước
- Hoàn toàn tùy chọn, không bắt buộc.
- Hai cách: mỗi người một bao riêng, hoặc số bao giới hạn cho danh sách được chọn.
- Phù hợp tri ân Steward uy tín, bạn bè, thành viên muốn trao tặng riêng.
- Cần chốt riêng tư: người không được chọn có thấy đợt này không; người được chọn có biết mình được chọn riêng không; danh sách có sửa được sau khi ký quỹ không.

## 3. Luồng người phát

1. Chọn phạm vi: trang chủ, nhóm LoveHUB, hoặc danh sách chọn trước.
2. Chọn tài sản CAMLY hoặc USDT. BNB và Bitcoin để giai đoạn sau.
3. Chọn ngân sách, số lượng bao, thời hạn nhận.
4. Chọn chia đều hoặc chia may mắn. Nếu chia may mắn, hiện khoảng giá trị mỗi bao trước khi xác nhận.
5. Viết lời chúc yêu thương; có thể nhờ Angel AI gợi ý, người phát duyệt lại trước khi phát.
6. Xem màn hình xác nhận cuối: tổng ký quỹ, số bao, giá trị mỗi bao hoặc khoảng giá trị, thời hạn, điều kiện nhận, quy tắc hoàn trả phần chưa nhận.
7. Ký quỹ một lần vào Smart Contract. Chỉ khi ký quỹ được xác minh và đạt finality, đợt lì xì mới mở.
8. Theo dõi: số bao đã mở, số bao còn lại, lời chúc đáp lại, thời gian còn lại.
9. Hết hạn: hệ thống quyết toán, hoàn trả phần chưa nhận cho người phát, ghi lịch sử rõ ràng.

Giới hạn đợt đầu cần chốt ở GATE 1: ngân sách tối đa, số bao tối đa, thời hạn tối đa, giá trị tối thiểu mỗi bao. Các mức 10/50/100/500 USD trong thư bàn giao chỉ là minh họa nghiên cứu.

## 4. Luồng người nhận

1. Thấy đợt lì xì đủ điều kiện trên trang chủ, trong nhóm, hoặc lời mời riêng.
2. Bấm mở bao; hệ thống kiểm tra điều kiện trước khi mở: đúng phạm vi, chưa nhận đợt này, chưa vượt ba bao trong ngày UTC, không phải người phát, còn bao, chưa hết hạn.
3. Hiệu ứng mở bao vui tươi, bất ngờ; hiện lời chúc của người phát và số tiền nhận được.
4. Tài sản về trực tiếp ví cá nhân. Chỉ khi giao dịch xác minh và đạt finality mới hiện thành công chính thức, ghi lịch sử quà và Honor Board.
5. Người nhận có thể gửi lời chúc Tết, lời chúc năm mới, lời tri ân hoặc chia sẻ niềm vui; có thể nhờ Angel AI sáng tạo lời chúc dễ thương rồi tự duyệt trước khi gửi.
6. Người nhận xem lại bao đã nhận trong lịch sử, kèm lời chúc và giao dịch.

Trạng thái cần thiết kế rõ: chưa đủ điều kiện, đã nhận đợt này, đã đủ ba bao hôm nay, hết bao, hết hạn, đang xác minh giao dịch, giao dịch chưa thành công. Mỗi trạng thái nói bằng lời nhẹ nhàng, rõ lý do, không làm người nhận thấy bị từ chối lạnh lùng.

## 5. Chia đều và chia may mắn

- Chia đều: mỗi bao bằng nhau; nếu ngân sách không chia hết, phần lẻ xử lý theo quy tắc công bố trước, tổng luôn khớp ngân sách.
- Chia may mắn: mỗi bao nằm trong khoảng tối thiểu–tối đa đã công bố; tổng các bao khớp đúng ngân sách; bao cuối không bị ép thành số tiền bất thường ngoài khoảng.
- Người phát chọn cách chia trước khi ký quỹ; sau khi đợt mở, không đổi cách chia, ngân sách, số bao hay điều kiện nhận.

### Tập trung CAMLY và USDT
- CAMLY: số lượng thường lớn, hiển thị dấu phân cách hàng nghìn rõ ràng, không rút gọn làm người nhận hiểu nhầm số tiền.
- USDT: giá trị ổn định, dễ hiểu theo USD; hiển thị số thập phân gọn, không hiện quá nhiều số lẻ gây rối.
- Mỗi đợt chỉ dùng một tài sản để người phát và người nhận dễ hiểu, dễ đối chiếu. Ghép CAMLY + USDT trong cùng một bao để giai đoạn sau nếu cộng đồng cần.
- Giá trị tối thiểu mỗi bao chốt riêng cho CAMLY và USDT ở GATE 1.

## 6. Lời chúc và Angel AI

- Người phát viết lời chúc riêng cho đợt; người nhận đáp lời chúc riêng cho người phát.
- Angel AI chỉ gợi ý; người dùng duyệt, sửa hoặc viết lại trước khi gửi. Không tự gửi thay.
- Mẫu gợi ý theo dịp: năm mới, sinh nhật, tri ân Steward, ngày hội hạnh phúc LoveHUB, lời chúc thường ngày.
- Lời chúc hiển thị cùng bao và trong lịch sử; nội dung không phù hợp cần cơ chế báo cáo và ẩn theo quy định cộng đồng.

## 7. Vinh danh và lịch sử

- Danh sách người nhận của một đợt: hiện theo quyền riêng tư đã chốt; cân nhắc hiện tên và lời chúc, số tiền chỉ hiện khi người nhận đồng ý hoặc theo quy tắc đợt công khai.
- Người may mắn nhất: chỉ vinh danh trong đợt chia may mắn khi quy tắc hiển thị số tiền đã rõ.
- Honor Board chỉ ghi sau finality, không ghi trùng với hệ thống quà tặng hiện tại, không tính Connector.
- Lịch sử người phát và người nhận đối chiếu được với giao dịch thật.

## 8. Chương trình cộng đồng đề xuất

- Ngày hội lì xì năm mới.
- Lì xì sinh nhật.
- Lì xì tri ân Steward.
- Ngày hội hạnh phúc LoveHUB.
- Thiệp lì xì cá nhân hóa theo dịp và người nhận.
- Hoạt động cùng tham gia: gửi lời chúc, chia sẻ niềm vui, câu hỏi yêu thương, thử thách biết ơn nhẹ nhàng. Hoạt động là để cùng vui, không biến thành điều kiện nặng nề để nhận quà.

## 9. Điểm chờ Ái Vân và bé Trí quyết

Xem `03-decisions-for-gate1.md`.
