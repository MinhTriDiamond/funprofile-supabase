# Avatar mobile bị khuất — 03/12/2026

Cha đã gửi Telegram; nhánh `fix/quangvu-mobile-avatar-overflow`.

## Nguyên nhân và thay đổi

Header dùng nhóm flex không co và dồn Menu/Logo/Search/Create/Gift/Wallet/Music/Notifications/Avatar vào cùng hàng; tổng chiều rộng lớn hơn viewport Android hẹp. Search mở rộng trong flow làm tình trạng nặng hơn.

- Dưới 640px gom Gift/Wallet/Music vào popover Thêm, giữ nút profile 40×40 và thông báo trên header. Popover forceMount giữ các dialog con độc lập khi popup đóng; ẩn nội dung popup khi đóng hoặc chuyển lên tablet.
- Search mở thành lớp phủ vừa viewport dưới 1024px, không đẩy profile sang phải.
- Bỏ chiều rộng nhóm 280px ở tablet; desktop giữ nhóm cố định từ lg, nav giữa min-width 0. Thu logo mobile và dùng icon đăng nhập cho khách dưới sm.
- Header cộng safe-area vào chiều cao để khớp offset app-main.
- AvatarCropper dùng toàn chiều rộng bottom sheet, chiều cao ảnh 45dvh tối đa 400px, bỏ min-height 280px; vùng crop không co méo, footer cuộn tới được và chừa safe-area đáy. Không đổi upload hay dữ liệu tài khoản.

## Kiểm chứng

- tsgo --noEmit: đạt.
- Vite build bản cuối: đạt (cảnh báo bundle lớn hiện hữu; prebuild cascade test đạt).
- Chrome native + Device Toolbar, local: 320px và 412px (khách) header đầy đủ, nút đăng nhập không cắt; search overlay vừa màn hình; popover Thêm mở Ví và mở được popup nhạc. Tablet 768px header hiển thị đầy đủ.
- Chưa kiểm thử trên máy Android vật lý; chưa kiểm luồng upload bằng tài khoản đăng nhập, phóng chữ hệ thống, cropper trên máy thật. Không tuyên bố tương thích mọi thiết bị. Cần Coordinator kiểm Preview bằng tài khoản và điện thoại bị lỗi, mở profile → nút camera → crop ảnh, không bắt buộc lưu thay ảnh thật.
- Không có thay đổi backend; rollback bằng PR revert commit sửa UI.

## Preview

Preview https://8c8c1142.funprofile-supabase.pages.dev (runtime `d68949b`) build đạt. Ngày 03/12/2026 Cha xác nhận đã ổn và cho phép merge PR https://github.com/MinhTriDiamond/funprofile-supabase/pull/129. Hồ sơ này ghi trước thao tác merge; trạng thái chính thức theo PR. Không tuyên bố đã kiểm mọi mẫu Android.
