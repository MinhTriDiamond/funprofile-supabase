# Disk IO Optimization - PR A Shadow Infrastructure - Evidence Report Round 3

Ngày 29/12/2026. Trạng thái: HOLD production shadow migration và cutover theo Angel GPT vòng 2. Chưa áp dụng migration lên production, chưa đổi nguồn đọc, chưa đổi lịch full refresh, chưa nâng máy chủ.

## Tám điều kiện SHADOW đã tích hợp

- SHADOW-01 Metadata production: đã thử đọc chỉ đọc ngày 29/12, bị chặn HTTP 403 sandbox credential, không vượt quyền. Đối chiếu tạm từ mã nguồn repo: các hàm refresh_app_stats_cache, refresh_stalest_honor_stats, refresh_unified_transactions_snapshot, refresh_user_light_totals, refresh_donation_board_base tồn tại trong lịch sử migration. Cần quyền đọc hợp lệ hoặc bản trích xuất metadata trước GATE 2.
- SHADOW-02 Đồng thời: hàng đợi khóa version, worker không giữ khóa dòng hàng đợi nên giao dịch người dùng không chờ worker, khóa chỉ bị xóa khi version không đổi, thay đổi phát sinh giữa lúc xử lý được giữ lại. Khóa advisory chống hai worker.
- SHADOW-03 Backfill: shadow_backfill_enqueue theo đợt có con trỏ, tiếp tục được, chỉ xếp khóa, worker tính lại từ nguồn nên backfill cũ không ghi đè dữ liệu mới, capture vẫn bật trong lúc backfill.
- SHADOW-04 Đối soát nhất quán: phân loại freshness diff (khóa còn trong hàng đợi) và integrity diff (lệch mà không còn khóa chờ), ngưỡng nghiệm thu integrity bằng 0.
- SHADOW-05 Đối soát chi tiết: băm toàn bộ dòng snapshot so với view nguồn, lệch số tiền, người gửi, người nhận, trạng thái đều bị phát hiện, không chỉ tổng.
- SHADOW-06 Guardrails và kill switch: worker mặc định tắt, shadow_kill_switch dừng ngay, trần batch cấu hình, statement timeout 60 giây trong worker, đối soát giới hạn tối thiểu 15 phút một lần, tắt capture thì shadow_trusted chuyển false bắt buộc đồng bộ lại.
- SHADOW-07 Bảo mật và khóa: RLS bật, thu hồi anon, authenticated và public trên bảng và hàm, chỉ service_role, search_path khóa public, lock_timeout 5 giây và statement_timeout trong migration.
- SHADOW-08 Quản trị migration: tách PR A hạ tầng bóng và PR B cutover, mỗi PR phê duyệt và rollback riêng. File PR A: supabase/migrations/20261229223000_diskio_shadow_infrastructure_pr_a.sql, rollback ghi cuối file.

## Kiểm thử mở rộng

PGlite cách ly, tests/shadow-pr-a.test.mjs: 17 đạt, 0 lỗi.

Bao gồm capture khi thêm, kill switch mặc định tắt, worker xử lý và xóa khóa, chạy lại không trùng, sửa người gửi người nhận trạng thái số tiền OLD và NEW, xóa dòng cuối, rollback không để lại khóa, worker sập giữa chừng giữ hàng đợi, thay đổi giữa lúc xử lý không mất nhờ version guard, backfill theo đợt có con trỏ, dữ liệu mới đồng thời lúc backfill, đối soát sạch integrity 0, đối soát bị giới hạn tần suất, dòng bị sửa lệch integrity 1, lệch đang chờ xếp loại freshness, quyền RPC và bảng bị chặn với anon và authenticated, tắt capture đánh dấu shadow không tin cậy.

Giới hạn trung thực: PGlite một kết nối nên đồng thời hai kết nối độc lập được mô phỏng bằng trigger tăng version giữa lúc worker chạy, chưa phải kiểm thử hai kết nối thật. Chưa kiểm chứng metadata production, chi phí IO thật của trigger và worker, hành vi trên dữ liệu thật. Các mục này thuộc GATE 1 và GATE 3.

## Cổng tiếp theo

- GATE 1: Trí nghiệm thu preview, cấp quyền đọc metadata hoặc bản trích xuất, Angel GPT kiểm toán PR A.
- GATE 2: Trí phê duyệt riêng triển khai PR A có kiểm soát, worker bật sau khi capture và backfill sẵn sàng.
- GATE 3: backfill 100 phần trăm, integrity diff 0, theo dõi tối thiểu 24 giờ, ưu tiên 72 giờ.
- GATE 4: PR B cutover từng nhóm, so le lịch, dừng full refresh tương ứng.
- GATE 5: đo 24 giờ, 72 giờ, 7 ngày, quyết định nâng máy chủ chỉ sau tối ưu.
