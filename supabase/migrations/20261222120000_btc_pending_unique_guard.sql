-- Vòng #23 lớp 1 (C+ Secure Bitcoin Gift Engine): chống trùng quà BTC
-- theo mã giao dịch chuẩn hóa chữ thường và hỗ trợ quét quà pending.
-- Kiểm tra trước khi áp dụng 22/12/2026: 0 nhóm trùng trên
-- (lower(tx_hash), recipient_id) cho chain_id = 0.
-- Không tạo bảng mới nên không cần GRANT.

CREATE UNIQUE INDEX IF NOT EXISTS donations_btc_tx_recipient_lower_uniq
  ON public.donations (lower(tx_hash), recipient_id)
  WHERE chain_id = 0 AND recipient_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_donations_btc_pending_created
  ON public.donations (created_at)
  WHERE chain_id = 0 AND status = 'pending';
