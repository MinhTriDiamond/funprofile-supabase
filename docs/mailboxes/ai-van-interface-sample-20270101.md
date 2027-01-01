# Trả giao diện trang chủ về hình mẫu — 01/01/2027

Ái Vân gửi lại hình mẫu và hỏi vì sao giao diện chưa trở về như hình.

Nguyên nhân tìm thấy:
- Honor Board có một hook nằm sau lệnh return trạng thái loading. Khi dữ liệu về, React có thể lỗi thứ tự hook; khung bảo vệ quanh cột phải ẩn toàn bộ cột, nên Honor Board và Light Community biến mất/trống trắng.
- Bố cục ba cột và thanh điều hướng giữa chỉ bật từ 1024px, nên tablet khoảng 990px bị một cột, không có FUN ECOSYSTEM/Honor Board/Light Community như mẫu.
- Skeleton cột phải chưa đúng hình Honor Board/Light Community và truy vấn không có giới hạn chờ rõ ràng.

Đã sửa:
- Đưa mọi hook Honor Board lên trước return sớm; giữ số liệu gần nhất để hiện lại khi tải; giới hạn chờ truy vấn và hiện trạng thái lỗi/tải lại rõ ràng.
- Light Community giữ danh sách gần nhất trong phiên, giới hạn chờ truy vấn và skeleton đúng thẻ trắng.
- Cô lập riêng Honor Board và Light Community để một phần lỗi không làm mất cả cột phải.
- Ba cột, thanh điều hướng giữa, biểu tượng mèo/Lumi và ảnh Lucky Envelope ở cột trái bật từ tablet rộng 900px; điện thoại nhỏ vẫn một cột.
- Bao lì xì trên thanh trên lớn/rõ hơn, vẫn đúng giữa biểu tượng mèo và nút nhạc, không nén biểu tượng bên cạnh.
- Không hiện lời nhắc đăng nhập trong lúc còn kiểm tra phiên.
- Giữ nguyên phần dịch dòng chữ gift card xuống dưới, danh sách 37 LoveHUB, Bé Gấu/089, chặn hồ sơ chưa hoàn tất, logic tiền/eligibility và không đưa bảng xếp hạng Bao Lì Xì ra trang chủ.
- Không triển khai lại thay đổi hiệu năng PR #488 đã revert.

Cần Ái Vân tải lại fun.rich trên máy thật để xác nhận desktop/tablet/mobile.

## Bổ sung sau ảnh thật 12:17 ngày 01/01/2027

- Ảnh máy Ái Vân đã đăng nhập cho thấy ba cột, Honor Board dữ liệu thật/pill emerald-viền vàng và Light Community danh sách thật đã đúng; gift card/dòng trao gửi rõ.
- Kiểm tra RPC bằng quyền khách: `get_app_stats` và `get_light_community` đều trả 200 dữ liệu thật nhưng mất khoảng 24 giây, trong khi bản trước cắt chờ ở 10 giây nên khách mới không có cache bị báo lỗi/trống. Honor Board còn đổi khóa truy vấn khi giá token về, làm RPC nặng bị gọi lại.
- Sửa tiếp: chờ RPC tối đa 45 giây, thử lại, khóa Honor Board ổn định, Light Community lưu danh sách thật trong localStorage; cột phải có khung/min-height ngay từ đầu.
- StoriesBar không hiện “Đăng nhập để xem tin” khi đã có userId hoặc đang kiểm tra phiên; hồ sơ hiện tại có fallback `public_profiles`.
- Ba nút thẻ đỏ cột trái co đều trong thẻ, không tràn/cắt; bao lì xì thanh trên thấp hơn một chút để huy hiệu không sát/cắt mép trên, vẫn giữa mèo/Lumi và nút nhạc.
- Không triển khai lại hiệu năng PR #488, không đổi logic tiền/eligibility, không bảng xếp hạng Bao Lì Xì ngoài trang chủ.
