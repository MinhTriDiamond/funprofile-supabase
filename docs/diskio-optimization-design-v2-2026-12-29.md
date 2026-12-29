# FUN Profile Disk IO Optimization - Design V2 (29/12/2026)

Trang thai: Angel GPT CONDITIONAL GO vong 1, Tri bao Buoc 1 team da gui.
Nhanh: perf/diskio-incremental-refresh tu main b2a12988.
Chua ap dung migration production, chua hop nhat, cho Tri nghiem thu preview.

## Hien trang do duoc 29/12/2026 (chi doc)

- Bon job lam moi 15 phut dung lai toan bo: refresh_app_stats_cache,
  refresh_stalest_honor_stats, refresh_unified_transactions_snapshot,
  refresh_user_light_totals, cong refresh_donation_board_base.
- Doc dia khoang 185 GB/ngay, WAL khoang 26 GB/ngay, cache hit 96,79%,
  database 3.947 MB, compute Small.
- Muc tieu Angel GPT: doc dia giam khoang 80%, WAL giam khoang 50%,
  cache hit tu 98%, khong bo sot, khong cong trung, sai lech 0.

## Bay dieu kien P0 va cach dap ung

P0-01 Change Capture Integrity: trigger nhe ghi khoa thay doi vao
stats_dirty_keys trong cung transaction voi du lieu goc. Khong dung
timestamp hay MAX(id) lam checkpoint duy nhat. Hang doi co version,
worker chi xoa khoa khi version khop ban da xu ly, thay doi moi phat
sinh trong luc worker chay duoc giu lai.

P0-02 Historical Mutation: trigger bat INSERT, UPDATE, DELETE, ghi ca
khoa OLD va NEW (nguoi tang, nguoi nhan, nguon giao dich). Sua giao
dich cu nhieu thang van vao hang doi. Khong xoa lich su tai chinh.

P0-03 Business Logic: vong nay chi toi uu bang tong hop. Khong doi
Gift Engine, Wallet Engine, quy tac ghi cong, self-transfer, tombstone,
xac minh nguoi tang. Bang tong hop tai tao duoc tu du lieu goc.

P0-04 Idempotency: worker tinh lai doi tuong bi anh huong thay vi cong
tru bo dem, batch gioi han, FOR UPDATE SKIP LOCKED, chay lai khong cong
trung, rollback khong mat yeu cau.

P0-05 Scheduling: so le phut khoi chay trong chu ky 15 phut, chong chay
chong bang advisory lock theo scope, giam sat backlog qua ham bao cao.
Anh xa job thuc te can xac minh tren production truoc cutover vi dinh
nghia ham song tren production chua doc lai duoc trong phien nay
(credential Supabase bi chan sandbox 403, ghi ro gioi han).

P0-06 Index bang chung: chi them index phuc vu worker tang dan
(source_table, source_id) tren snapshot va khoa hang doi. Moi index
them sau phai co EXPLAIN (ANALYZE, BUFFERS) truoc sau tren moi truong
an toan, danh gia chi phi ghi.

P0-07 Shadow va rollback: giai doan nay la shadow. Hang doi va worker
chay song song, ham doi soat so sanh snapshot voi view goc tai cung moc,
chua thay the full refresh. Cutover rieng sau khi doi soat 0 sai lech,
Tri nghiem thu va phe duyet. Rollback: go trigger, ham worker, bang
hang doi, giu nguyen full refresh cu.

## Pham vi migration giai doan shadow

- Bang stats_dirty_keys, RLS bat, thu hoi anon va authenticated,
  service_role toan quyen, GRANT ro rang trong cung migration.
- Ham enqueue va trigger tren donations, transactions,
  wallet_transfers, swap_transactions, light_actions.
- Worker process_stats_dirty_keys(batch) cap nhat snapshot theo khoa
  nguon, advisory lock, batch gioi han.
- Ham shadow_reconcile_unified_snapshot() bao cao so dong lech.
- Ham stats_dirty_backlog() giam sat ton dong.
- Khong doi lich full refresh trong giai doan shadow de tranh hai bo
  full refresh chay lau; lich so le ap dung o cutover sau doi soat.

## Kiem thu

- Mo phong hang doi tren Postgres cach ly: insert, update doi nguoi
  nhan, delete, chay lai worker, thay doi trong luc xu ly, hai worker
  dong thoi.
- Doi soat shadow tren production chi doc sau khi Tri phe duyet ap dung
  giai doan shadow.
- Do baseline 24 gio truoc va sau cutover: doc ghi dia, WAL, cache
  hit, thoi gian job p95, backlog.

## Gioi han trung thuc

- Phien lam viec nay khong doc duoc dinh nghia ham va lich cron song
  tren production vi credential Supabase bi chan sandbox. Thiet ke dua
  tren so lieu kiem tra chi doc sang 29/12 va ma nguon repo.
- Preview Cloudflare chi kiem chung giao dien khong vo, khong chung
  minh migration dung tren production. Can doi soat shadow that truoc
  cutover va hop nhat.
