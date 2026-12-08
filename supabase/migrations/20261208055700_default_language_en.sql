-- Vòng #17: đổi ngôn ngữ mặc định của tài khoản mới từ tiếng Việt sang tiếng Anh.
-- Chỉ đổi DEFAULT của cột; tài khoản cũ giữ nguyên giá trị preferred_language đã lưu.
-- Không tạo bảng mới nên không cần GRANT. Khôi phục: ALTER TABLE public.profiles ALTER COLUMN preferred_language SET DEFAULT 'vi';
ALTER TABLE public.profiles
  ALTER COLUMN preferred_language SET DEFAULT 'en';
