# Bao Lì Xì: quay về chọn tiếp — 01/01/2027

Ái Vân yêu cầu khi đang ở trình duyệt, bấm Nhận tiền lì xì xong có nút quay về để chọn tiếp, không bị tắt đi.

- Sau khi bấm nhận/chờ xác nhận/đã nhận, hiện nút xanh rõ **← Quay về chọn tiếp 🧧** ngay dưới trạng thái nhận bao.
- Bấm nút quay về danh sách **Bao đang treo** trong cùng popup, không đóng popup hay trình duyệt.
- Làm mới danh sách khi quay về để đợt vừa nhận ẩn khỏi danh sách của người nhận; các đợt chưa nhận vẫn chọn tiếp được.
- Không đổi luồng tiền, quyền mở bao hay trạng thái chờ người tặng xác nhận.

## Ẩn mã đợt dài

- Thẻ quà, bài đăng và bình luận mở bao không hiện UUID/mã đợt nội bộ nữa; chỉ hiện **Bao Lì Xì Yêu Thương** và lời chúc.
- Mã nội bộ vẫn giữ nguyên trong dữ liệu để đối chiếu yêu cầu/thanh toán, không xóa hay sửa dữ liệu thật.

## Badge giảm ngay sau khi nhận

- Vừa bấm nhận thành công, đợt được ghi đã nhận và phát sự kiện ngay; badge thanh trên cùng danh sách dùng chung dữ liệu đã lọc trùng nên giảm đồng bộ, không chờ tải lại.
- Xoá ngay khỏi mọi cache guest/userId, gồm các đợt trùng của đợt vừa nhận, để cùng một bao không hiện lại làm badge không giảm.
- Badge chỉ đếm đợt còn bao mà chính user có thể nhận sau lọc trùng/ẩn đợt đã nhận; đợt của chính mình và đợt tặng thẳng đã xong không làm lệch số.
- Trạng thái đã nhận lưu bền hơn và đồng bộ qua tab khác; dữ liệu thật không bị xoá.
