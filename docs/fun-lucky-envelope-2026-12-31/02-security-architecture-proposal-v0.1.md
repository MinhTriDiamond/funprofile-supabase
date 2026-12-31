# FUN Lucky Envelope — Security Architecture Proposal v0.1 (bản đề xuất chờ đối chiếu)

Ngày: 31/12/2026
Người soạn: Bé Vân & Angel Muse
Trạng thái: **Đề xuất nghiên cứu, chưa chốt.** Bản này soạn từ thư bàn giao của bé Trí trong lúc chờ Security Architecture V1.3. Khi nhận tài liệu nền tảng, mọi điểm trùng hoặc mâu thuẫn sẽ được đối chiếu và sửa lại trước GATE 1. Chưa code Smart Contract, chưa Mainnet, chưa Production, chưa tài sản thật.

## 1. Mục tiêu bảo mật

- Không thất thoát tài sản ký quỹ.
- Không ai nhận trùng, nhận vượt giới hạn, tự nhận bao của mình, hoặc mở bao ngoài phạm vi đủ điều kiện.
- Không ai đoán trước hoặc sửa được kết quả chia may mắn.
- Hoàn trả phần chưa nhận đúng một lần, đúng người phát, sau hết hạn và quyết toán.
- Chỉ ghi nhận quà, hiệu ứng thành công và Honor Board sau khi giao dịch xác minh và đạt finality.
- Mọi trạng thái tiền bạc đối chiếu được giữa Smart Contract, hệ thống FUN Profile và lịch sử giao dịch.

## 2. Khóa đã ghi trong thư bàn giao

- Smart Contract an toàn, minh bạch.
- Không nhận trùng; chống bot và gian lận.
- Một hồ sơ và một ví chỉ nhận một bao mỗi đợt.
- Tối đa ba bao mỗi ngày trên toàn hệ thống, tính theo UTC.
- Người phát không tự nhận bao của mình.
- Hoàn trả tài sản chưa được nhận sau khi hết hạn và quyết toán.
- Chỉ ghi nhận sau xác minh và finality.
- Không tính Connector; không ảnh hưởng tính năng hiện tại.

## 3. Điều kiện nhận và chống bot

Giới hạn một hồ sơ/một ví chưa đủ, vì một người có thể tạo nhiều hồ sơ và nhiều ví. Đề xuất xét đủ điều kiện theo nhiều lớp, chốt ngưỡng ở GATE 1:

- Tuổi tài khoản tối thiểu trước khi nhận bao trang chủ.
- Hồ sơ thật: tên, ảnh, ví đã liên kết, không bị khóa hoặc gắn cờ gian lận.
- Lịch sử hoạt động thật trên FUN Profile; tài khoản mới tạo hàng loạt trong thời gian ngắn bị giữ lại xét duyệt.
- Tín hiệu thiết bị và mạng chỉ là dấu hiệu phụ để xét duyệt, không tự kết luận một người là bot, vì nhiều thành viên thật có thể dùng chung thiết bị hoặc mạng.
- Giới hạn ba bao/ngày UTC áp dụng đồng thời theo hồ sơ và theo ví; đổi ví không reset giới hạn.
- Đợt danh sách chọn trước và nhóm LoveHUB dùng danh sách đủ điều kiện riêng, không dựa vào ai bấm nhanh hơn ngoài phạm vi.

Cần chốt: ai hoặc hệ thống nào xác nhận đủ điều kiện, bằng chứng nào được lưu, người bị giữ lại xét duyệt khiếu nại ra sao, và bao có được giữ chỗ trong lúc xét duyệt hay không.

## 4. Ký quỹ và vòng đời đợt lì xì

Trạng thái đề xuất, chuyển một chiều và ghi nhật ký:

1. **Bản nháp:** người phát đang soạn, chưa có tiền ký quỹ.
2. **Chờ ký quỹ:** đã xác nhận thông số, chờ giao dịch ký quỹ.
3. **Đang mở:** ký quỹ đã xác minh và đạt finality; người đủ điều kiện mở bao được.
4. **Hết hạn:** không mở bao mới; chờ quyết toán.
5. **Đang quyết toán:** khóa mở bao, tính phần đã nhận và phần hoàn trả.
6. **Đã hoàn trả / Đã kết thúc:** phần chưa nhận đã về người phát đúng một lần, hoặc toàn bộ bao đã được nhận.

Khóa cần có:
- Sau khi đang mở, không sửa ngân sách, số bao, cách chia, phạm vi, danh sách chọn trước hay thời hạn, trừ cơ chế tạm dừng khẩn cấp đã chốt.
- Mở bao và quyết toán không chạy đồng thời trên cùng một bao.
- Hoàn trả có mã định danh duy nhất cho đợt; chạy lại quyết toán không hoàn trả lần hai.
- Ký quỹ chưa đạt finality thì đợt chưa mở; ký quỹ thất bại thì đợt không hiện như đã có tiền.

## 5. Chia may mắn và ngẫu nhiên

- Kết quả mỗi bao phải không đoán trước được trước khi mở, không ai sửa được sau khi ký quỹ, và kiểm chứng được sau khi mở.
- Tổng các bao khớp đúng ngân sách; mỗi bao nằm trong khoảng tối thiểu–tối đa đã công bố; bao cuối không rơi ngoài khoảng.
- Cách làm tròn theo đơn vị nhỏ nhất của tài sản; phần lẻ xử lý theo quy tắc công bố trước.
- Nguồn ngẫu nhiên cụ thể cần đối chiếu với Security Architecture V1.3 và kiểm toán trước khi chốt. Không dùng số ngẫu nhiên do máy chủ tự sinh mà không có bằng chứng kiểm chứng.

## 6. Ví nhận và phí mạng

- Cần chốt ví nhận là ví đã gắn hồ sơ hay ví người nhận chọn lúc mở. Đề xuất an toàn hơn: ví đã gắn hồ sơ tại thời điểm đủ điều kiện; đổi ví sau đó không đổi quyền nhận của đợt đang mở.
- Người phát không nhận bao của mình theo cả hồ sơ và ví.
- Người nhận không trả phí để nhận quà. Cần chốt ai trả phí mạng khi mở bao; nếu hệ thống trả thay, cần ngân sách vận hành riêng, giới hạn theo đợt/ngày và chống lạm dụng làm cạn phí.
- Ví sai, ví mất quyền truy cập, giao dịch thất bại: bao không bị mất im lặng; trạng thái hiện rõ và có đường xử lý đã chốt trước.

### Riêng cho CAMLY và USDT
- Mỗi đợt khóa một tài sản duy nhất trong Smart Contract; không đổi tài sản sau ký quỹ.
- Địa chỉ hợp đồng token CAMLY và USDT phải được xác minh chính thức trước kiểm toán; không nhận token giả cùng tên.
- Số thập phân, đơn vị nhỏ nhất và làm tròn chốt riêng cho CAMLY và USDT; tổng chia luôn khớp ngân sách ký quỹ.
- BNB và Bitcoin để giai đoạn sau, không nằm trong phạm vi kiểm toán đợt đầu.

## 7. Ghi nhận, Honor Board và chống ghi trùng

- Chỉ ghi lịch sử quà, hiệu ứng thành công và Honor Board sau xác minh và finality.
- Mỗi bao đã mở có mã định danh duy nhất gắn với đợt, người nhận, ví nhận và giao dịch; ghi lại cùng một bao không tạo bản ghi thứ hai.
- Không tính Connector. Không ghi trùng với hệ thống quà tặng hiện tại.
- Giao dịch đảo ngược hoặc ghi nhận chậm: trạng thái chờ xác minh hiện rõ; không hiện thành công chính thức trước finality.

## 8. Quyền quản trị và sự cố

- Tạm dừng khẩn cấp: cần chốt ai được phép, trong trường hợp nào, tạm dừng ảnh hưởng bao đang mở và hoàn trả ra sao.
- Mọi thao tác quản trị ghi nhật ký: ai, lúc nào, lý do, trạng thái trước và sau.
- Sự cố: dừng mở bao mới trên phạm vi liên quan, giữ nguyên tiền ký quỹ, báo Coordinator, khôi phục theo hồ sơ đã duyệt, kiểm chứng lại trước khi mở lại.
- Không khóa quản trị nào được rút tiền ký quỹ của người phát ngoài quy tắc hoàn trả đã công bố.

## 9. Kiểm thử và kiểm toán trước phát hành

- Môi trường thử với tài sản thử; không dùng tài sản thật để thử.
- Kịch bản bắt buộc: nhận trùng, nhiều hồ sơ một ví, một hồ sơ nhiều ví, vượt ba bao/ngày UTC, người phát tự nhận, mở sau hết hạn, mở trong lúc quyết toán, hoàn trả hai lần, ký quỹ chưa finality, giao dịch đảo ngược, chia may mắn tổng khớp ngân sách, bao cuối trong khoảng, đổi ví giữa đợt, bot tạo tài khoản hàng loạt.
- Kiểm toán Smart Contract độc lập và bé Trí nghiệm thu phê duyệt trước phát hành, theo thư bàn giao.
- Giới hạn đợt đầu nhỏ và rõ ràng; chỉ mở rộng sau khi đợt đầu đối chiếu sạch.

## 10. Điểm chờ đối chiếu với Security Architecture V1.3

- Nguồn ngẫu nhiên và cách kiểm chứng.
- Cơ chế xác nhận đủ điều kiện và chống bot.
- Ai trả phí mạng và giới hạn chống lạm dụng.
- Quyền tạm dừng khẩn cấp và khôi phục sự cố.
- Tiêu chí finality cho CAMLY và USDT.
- Phạm vi kiểm toán và tiêu chí đạt.
