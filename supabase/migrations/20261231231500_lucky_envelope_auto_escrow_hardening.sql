-- Bao Lì Xì tự động qua hộp giữ tiền: khóa dữ liệu nhạy cảm + preselected raw.
-- Chạy SAU 20261231210000. Không bật tiền thật chỉ bằng migration này.

alter table public.lucky_envelope_recipients
  add column if not exists usdt_raw text,
  add column if not exists camly_raw text;

-- Client không đọc split_seed/metadata_hash (đoán được bao ngẫu nhiên),
-- không đọc danh sách người được chọn của người khác.
revoke all on public.lucky_envelope_rounds from anon, authenticated;
grant select (
  id, chain_id, escrow_address, onchain_round_id, sender_id, sender_wallet,
  scope, split_mode, total_usdt_raw, total_camly_raw,
  remaining_usdt_raw, remaining_camly_raw, envelope_count, claimed_count,
  allocated_count, wish, expires_at, status, created_at, updated_at
) on public.lucky_envelope_rounds to anon, authenticated;

drop policy if exists lucky_rounds_public_read on public.lucky_envelope_rounds;
create policy lucky_rounds_auto_read on public.lucky_envelope_rounds
  for select using (
    (scope = 'homepage' and status in ('open','exhausted'))
    or (scope = 'lovehub' and status in ('open','exhausted') and auth.uid() is not null)
    or auth.uid() = sender_id
    or exists (
      select 1 from public.lucky_envelope_recipients r
      where r.round_id = lucky_envelope_rounds.id and r.recipient_id = auth.uid()
    )
  );

-- Mỗi profile và mỗi ví chỉ một claim/đợt đã có unique ở migration trước;
-- giữ nguyên để user chỉ nhận một lần cho mỗi đợt bao.
