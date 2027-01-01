# Ái Vân — quay phần sửa hiệu năng #488 về như cũ

Ái Vân sửa rõ lúc 11:17 +08 ngày 01/01/2027: bé không yêu cầu các mục sửa hiệu năng Muse đã tự triển khai trong PR #488, yêu cầu quay về như cũ và tìm hướng khắc phục khác để bé duyệt sau.

- PR revert đưa code/config/test về trạng thái trước #488 và xoá migration/result letter hiệu năng của #488.
- Không revert danh sách 37 LoveHUB, @father/@camlyd, Bé Gấu/089, chặn hồ sơ chưa hoàn tất, clickable profiles, giao diện hay money flow.
- Database production cần SQL riêng để drop đúng index hiệu năng và khôi phục `public_profiles.gift_eligible` gọi `public.is_gift_eligible_profile(id)` như trước.
- Hướng khắc phục tốc độ khác chỉ đề xuất để Ái Vân duyệt, chưa tự triển khai.
