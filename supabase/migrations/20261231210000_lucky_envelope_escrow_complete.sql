-- Bao Lì Xì escrow Trang chủ/LoveHUB — hoàn thiện schema (31/12/2026).
-- Migration MỚI, không sửa 20261231192100_lucky_envelope_real_gift.sql.
-- Chạy được dù migration cũ đã áp hay chưa: tạo bảng nếu thiếu, bổ sung cột
-- raw text (BigInt không qua float), bảng từng bao, RPC cấp bao nguyên tử,
-- unique profile/wallet/nonce và RLS. Mọi ghi qua edge function/indexer
-- service role sau xác minh on-chain; client chỉ đọc đợt open + claim của mình.

create table if not exists public.lucky_envelope_rounds (
  id uuid primary key default gen_random_uuid(),
  chain_id integer not null,
  escrow_address text not null,
  onchain_round_id numeric not null,
  sender_id uuid not null references public.profiles(id),
  sender_wallet text not null,
  scope text not null check (scope in ('homepage','lovehub','preselected')),
  split_mode text not null check (split_mode in ('equal','lucky')),
  total_usdt numeric not null default 0 check (total_usdt >= 0),
  total_camly numeric not null default 0 check (total_camly >= 0),
  envelope_count integer not null check (envelope_count between 1 and 999),
  claimed_count integer not null default 0 check (claimed_count >= 0),
  wish text,
  create_tx_hash text not null unique,
  expires_at timestamptz not null,
  status text not null default 'pending_finality'
    check (status in ('pending_finality','open','exhausted','expired','refunded','paused')),
  created_at timestamptz not null default now(),
  unique (chain_id, escrow_address, onchain_round_id),
  check (total_usdt > 0 or total_camly > 0)
);
create table if not exists public.lucky_envelope_recipients (
  round_id uuid not null references public.lucky_envelope_rounds(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id),
  recipient_wallet text not null,
  usdt_amount numeric not null default 0,
  camly_amount numeric not null default 0,
  primary key (round_id, recipient_id),
  unique (round_id, recipient_wallet)
);
create table if not exists public.lucky_envelope_claims (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.lucky_envelope_rounds(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id),
  recipient_wallet text not null,
  usdt_amount numeric not null default 0,
  camly_amount numeric not null default 0,
  claim_tx_hash text unique,
  donation_id uuid,
  status text not null default 'voucher_issued'
    check (status in ('voucher_issued','pending_finality','recorded','failed')),
  created_at timestamptz not null default now(),
  unique (round_id, recipient_id),
  unique (round_id, recipient_wallet)
);

-- Cột raw text: số nguyên tử token dạng chuỗi thập phân, khớp BigInt on-chain.
alter table public.lucky_envelope_rounds
  add column if not exists total_usdt_raw text,
  add column if not exists total_camly_raw text,
  add column if not exists remaining_usdt_raw text,
  add column if not exists remaining_camly_raw text,
  add column if not exists allocated_count integer not null default 0,
  add column if not exists metadata_hash text,
  add column if not exists split_seed bigint,
  add column if not exists create_block_number bigint,
  add column if not exists finalized_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();
alter table public.lucky_envelope_claims
  add column if not exists envelope_index integer,
  add column if not exists usdt_raw text,
  add column if not exists camly_raw text,
  add column if not exists voucher_nonce text,
  add column if not exists profile_id_hash text,
  add column if not exists voucher_deadline timestamptz,
  add column if not exists allocated_at timestamptz,
  add column if not exists claimed_at timestamptz,
  add column if not exists usdt_donation_id uuid,
  add column if not exists camly_donation_id uuid,
  add column if not exists updated_at timestamptz not null default now();

-- Backfill raw từ numeric cũ (USDT 18 decimals, CAMLY 3 decimals) nếu có dữ liệu.
update public.lucky_envelope_rounds set
  total_usdt_raw = coalesce(total_usdt_raw, (total_usdt * 1000000000000000000)::numeric(78,0)::text),
  total_camly_raw = coalesce(total_camly_raw, (total_camly * 1000)::numeric(78,0)::text),
  remaining_usdt_raw = coalesce(remaining_usdt_raw, (total_usdt * 1000000000000000000)::numeric(78,0)::text),
  remaining_camly_raw = coalesce(remaining_camly_raw, (total_camly * 1000)::numeric(78,0)::text);
update public.lucky_envelope_claims set
  usdt_raw = coalesce(usdt_raw, (usdt_amount * 1000000000000000000)::numeric(78,0)::text),
  camly_raw = coalesce(camly_raw, (camly_amount * 1000)::numeric(78,0)::text);

-- Từng bao: số tiền chốt khi đăng ký đợt (backend suy từ metadataHash),
-- tổng các bao luôn bằng tổng escrow; bao cuối chứa phần dư của phép chia.
create table if not exists public.lucky_envelope_envelopes (
  round_id uuid not null references public.lucky_envelope_rounds(id) on delete restrict,
  envelope_index integer not null check (envelope_index >= 0),
  usdt_raw text not null check (usdt_raw ~ '^[0-9]+$'),
  camly_raw text not null check (camly_raw ~ '^[0-9]+$'),
  status text not null default 'available' check (status in ('available','allocated','claimed')),
  claim_id uuid references public.lucky_envelope_claims(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (round_id, envelope_index),
  check (usdt_raw <> '0' or camly_raw <> '0')
);
create table if not exists public.lucky_envelope_indexer_state (
  id integer primary key check (id = 1),
  last_scanned_block bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.lucky_envelope_indexer_state (id) values (1) on conflict (id) do nothing;

-- Trạng thái mở rộng: indexer thấy RoundCreated nhưng chưa có metadata đăng ký.
do $$
begin
  alter table public.lucky_envelope_rounds drop constraint if exists lucky_envelope_rounds_status_check;
  alter table public.lucky_envelope_rounds add constraint lucky_envelope_rounds_status_check
    check (status in ('pending_finality','awaiting_registration','open','exhausted','expired','refunded','paused'));
  alter table public.lucky_envelope_claims drop constraint if exists lucky_envelope_claims_status_check;
  alter table public.lucky_envelope_claims add constraint lucky_envelope_claims_status_check
    check (status in ('allocated','voucher_issued','pending_finality','claimed','recorded','expired','failed'));
  if not exists (select 1 from pg_constraint where conname = 'lucky_rounds_raw_check') then
    alter table public.lucky_envelope_rounds add constraint lucky_rounds_raw_check check (
      (total_usdt_raw is null or total_usdt_raw ~ '^[0-9]+$') and
      (total_camly_raw is null or total_camly_raw ~ '^[0-9]+$') and
      (remaining_usdt_raw is null or remaining_usdt_raw ~ '^[0-9]+$') and
      (remaining_camly_raw is null or remaining_camly_raw ~ '^[0-9]+$') and
      claimed_count <= envelope_count and allocated_count <= envelope_count);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'lucky_claims_raw_check') then
    alter table public.lucky_envelope_claims add constraint lucky_claims_raw_check check (
      (usdt_raw is null or usdt_raw ~ '^[0-9]+$') and
      (camly_raw is null or camly_raw ~ '^[0-9]+$') and
      (voucher_nonce is null or voucher_nonce ~ '^[0-9]+$'));
  end if;
end $$;

create unique index if not exists lucky_claims_voucher_nonce_uidx
  on public.lucky_envelope_claims (voucher_nonce) where voucher_nonce is not null;
create unique index if not exists lucky_claims_round_envelope_uidx
  on public.lucky_envelope_claims (round_id, envelope_index) where envelope_index is not null;
create unique index if not exists lucky_claims_round_wallet_lower_uidx
  on public.lucky_envelope_claims (round_id, lower(recipient_wallet));
create unique index if not exists lucky_claims_round_profile_hash_uidx
  on public.lucky_envelope_claims (round_id, profile_id_hash) where profile_id_hash is not null;
create index if not exists lucky_rounds_open_idx
  on public.lucky_envelope_rounds (status, expires_at);
create index if not exists lucky_rounds_sender_day_idx
  on public.lucky_envelope_rounds (sender_id, created_at);
create index if not exists lucky_rounds_sender_wallet_idx
  on public.lucky_envelope_rounds (lower(sender_wallet));
create index if not exists lucky_envelopes_available_idx
  on public.lucky_envelope_envelopes (round_id, status, envelope_index);

-- Claim escrow 1 tx chứa cả USDT + CAMLY: biên nhận cần 2 dòng donations
-- cùng (tx_hash, recipient_id) khác token. Thay unique đúng 2 cột đó (nếu có)
-- bằng unique 3 cột gồm token_symbol; chống trùng cũ vẫn giữ nguyên ý nghĩa.
do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'donations' and c.contype = 'u'
      and (select array_agg(a.attname order by k.ord)
             from unnest(c.conkey) with ordinality as k(attnum, ord)
             join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum)
          = array['tx_hash','recipient_id']
  loop
    execute format('alter table public.donations drop constraint %I', r.conname);
  end loop;
  for r in
    select i.indexrelid::regclass::text as index_name
    from pg_index i
    join pg_class t on t.oid = i.indrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'donations'
      and i.indisunique and not i.indisprimary
      and not exists (select 1 from pg_constraint c where c.conindid = i.indexrelid)
      and (select array_agg(a.attname order by k.ord)
             from unnest(i.indkey) with ordinality as k(attnum, ord)
             join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum
             where k.attnum > 0)
          = array['tx_hash','recipient_id']
  loop
    execute format('drop index if exists %s', r.index_name);
  end loop;
end $$;
create unique index if not exists donations_tx_recipient_token_uidx
  on public.donations (tx_hash, recipient_id, token_symbol)
  where tx_hash is not null and recipient_id is not null;

-- RLS: client chỉ đọc đợt open/exhausted và claim/recipient của chính mình.
alter table public.lucky_envelope_rounds enable row level security;
alter table public.lucky_envelope_recipients enable row level security;
alter table public.lucky_envelope_claims enable row level security;
alter table public.lucky_envelope_envelopes enable row level security;
alter table public.lucky_envelope_indexer_state enable row level security;
drop policy if exists lucky_rounds_public_read on public.lucky_envelope_rounds;
create policy lucky_rounds_public_read on public.lucky_envelope_rounds
  for select using (status in ('open','exhausted'));
drop policy if exists lucky_recipients_own_read on public.lucky_envelope_recipients;
create policy lucky_recipients_own_read on public.lucky_envelope_recipients
  for select using (auth.uid() = recipient_id);
drop policy if exists lucky_claims_own_read on public.lucky_envelope_claims;
create policy lucky_claims_own_read on public.lucky_envelope_claims
  for select using (auth.uid() = recipient_id);
-- Envelopes/indexer state: không policy đọc cho client (số tiền bao may mắn
-- giữ kín tới khi cấp voucher), chỉ service role.
revoke all on public.lucky_envelope_rounds, public.lucky_envelope_recipients,
  public.lucky_envelope_claims, public.lucky_envelope_envelopes,
  public.lucky_envelope_indexer_state from anon, authenticated;
grant select on public.lucky_envelope_rounds to anon, authenticated;
grant select on public.lucky_envelope_recipients, public.lucky_envelope_claims to authenticated;

-- Cấp bao nguyên tử: khóa dòng đợt nên hai người bấm cùng lúc không nhận
-- trùng bao; người đã được cấp nhận lại đúng bao cũ (voucher hết hạn thì
-- cấp nonce/deadline mới cho cùng bao). Tổng bao = tổng escrow nên người
-- claim cuối trên chain luôn nhận đúng phần còn lại (contract kiểm tra).
create or replace function public.lucky_envelope_allocate(
  p_round_id uuid,
  p_recipient_id uuid,
  p_recipient_wallet text,
  p_profile_id_hash text,
  p_voucher_nonce text,
  p_voucher_deadline timestamptz
) returns table (
  o_claim_id uuid, o_envelope_index integer, o_usdt_raw text, o_camly_raw text,
  o_voucher_nonce text, o_voucher_deadline timestamptz, o_claim_status text,
  o_claim_tx_hash text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_round public.lucky_envelope_rounds%rowtype;
  v_claim public.lucky_envelope_claims%rowtype;
  v_envelope public.lucky_envelope_envelopes%rowtype;
  v_wallet text := lower(p_recipient_wallet);
begin
  select * into v_round from public.lucky_envelope_rounds
   where id = p_round_id for update;
  if not found then raise exception 'round_not_found'; end if;
  if v_round.status <> 'open' then raise exception 'round_not_open'; end if;
  if v_round.expires_at <= now() then raise exception 'round_expired'; end if;
  if v_round.sender_id = p_recipient_id or lower(v_round.sender_wallet) = v_wallet then
    raise exception 'sender_cannot_claim';
  end if;

  select * into v_claim from public.lucky_envelope_claims
   where round_id = p_round_id
     and (recipient_id = p_recipient_id or lower(recipient_wallet) = v_wallet)
   for update;
  if found then
    if v_claim.recipient_id <> p_recipient_id or lower(v_claim.recipient_wallet) <> v_wallet then
      raise exception 'wallet_profile_mismatch';
    end if;
    if v_claim.status in ('allocated','voucher_issued')
       and (v_claim.voucher_deadline is null or v_claim.voucher_deadline <= now()) then
      update public.lucky_envelope_claims set
        voucher_nonce = p_voucher_nonce,
        voucher_deadline = p_voucher_deadline,
        profile_id_hash = p_profile_id_hash,
        status = 'allocated', updated_at = now()
       where id = v_claim.id returning * into v_claim;
    end if;
    return query select v_claim.id, v_claim.envelope_index, v_claim.usdt_raw,
      v_claim.camly_raw, v_claim.voucher_nonce, v_claim.voucher_deadline,
      v_claim.status, v_claim.claim_tx_hash;
    return;
  end if;

  select * into v_envelope from public.lucky_envelope_envelopes
   where round_id = p_round_id and status = 'available'
   order by envelope_index
   for update skip locked
   limit 1;
  if not found then raise exception 'sold_out'; end if;

  insert into public.lucky_envelope_claims (
    round_id, recipient_id, recipient_wallet, envelope_index,
    usdt_raw, camly_raw, usdt_amount, camly_amount,
    voucher_nonce, profile_id_hash, voucher_deadline, allocated_at, status
  ) values (
    p_round_id, p_recipient_id, v_wallet, v_envelope.envelope_index,
    v_envelope.usdt_raw, v_envelope.camly_raw,
    v_envelope.usdt_raw::numeric / 1000000000000000000,
    v_envelope.camly_raw::numeric / 1000,
    p_voucher_nonce, p_profile_id_hash, p_voucher_deadline, now(), 'allocated'
  ) returning * into v_claim;

  update public.lucky_envelope_envelopes
     set status = 'allocated', claim_id = v_claim.id, updated_at = now()
   where round_id = p_round_id and envelope_index = v_envelope.envelope_index;
  update public.lucky_envelope_rounds
     set allocated_count = allocated_count + 1, updated_at = now()
   where id = p_round_id;

  return query select v_claim.id, v_claim.envelope_index, v_claim.usdt_raw,
    v_claim.camly_raw, v_claim.voucher_nonce, v_claim.voucher_deadline,
    v_claim.status, v_claim.claim_tx_hash;
end;
$$;
revoke all on function public.lucky_envelope_allocate(uuid, uuid, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.lucky_envelope_allocate(uuid, uuid, text, text, text, timestamptz)
  to service_role;

-- Ghi claim on-chain (indexer/record-donation): idempotent theo claim tx,
-- cập nhật claimed_count/remaining/exhausted đúng một lần cho mỗi bao.
create or replace function public.lucky_envelope_mark_claimed(
  p_round_id uuid,
  p_recipient_wallet text,
  p_usdt_raw text,
  p_camly_raw text,
  p_claim_tx_hash text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_round public.lucky_envelope_rounds%rowtype;
  v_claim public.lucky_envelope_claims%rowtype;
  v_wallet text := lower(p_recipient_wallet);
begin
  select * into v_round from public.lucky_envelope_rounds
   where id = p_round_id for update;
  if not found then raise exception 'round_not_found'; end if;

  select * into v_claim from public.lucky_envelope_claims
   where round_id = p_round_id and lower(recipient_wallet) = v_wallet
   for update;
  if not found then raise exception 'claim_not_allocated'; end if;
  if v_claim.usdt_raw is distinct from p_usdt_raw
     or v_claim.camly_raw is distinct from p_camly_raw then
    raise exception 'claim_amount_mismatch';
  end if;
  if v_claim.claim_tx_hash is not null and lower(v_claim.claim_tx_hash) <> lower(p_claim_tx_hash) then
    raise exception 'claim_tx_mismatch';
  end if;
  if v_claim.status in ('claimed','recorded') and v_claim.claim_tx_hash is not null then
    return v_claim.id;
  end if;

  update public.lucky_envelope_claims set
    status = case when status = 'recorded' then 'recorded' else 'claimed' end,
    claim_tx_hash = lower(p_claim_tx_hash),
    claimed_at = coalesce(claimed_at, now()), updated_at = now()
   where id = v_claim.id;
  update public.lucky_envelope_envelopes
     set status = 'claimed', updated_at = now()
   where round_id = p_round_id and envelope_index = v_claim.envelope_index;
  update public.lucky_envelope_rounds set
    claimed_count = (select count(*) from public.lucky_envelope_claims
                      where round_id = p_round_id and status in ('claimed','recorded')),
    remaining_usdt_raw = greatest(
      coalesce(remaining_usdt_raw, total_usdt_raw, '0')::numeric - p_usdt_raw::numeric, 0)::text,
    remaining_camly_raw = greatest(
      coalesce(remaining_camly_raw, total_camly_raw, '0')::numeric - p_camly_raw::numeric, 0)::text,
    status = case
      when (select count(*) from public.lucky_envelope_claims
             where round_id = p_round_id and status in ('claimed','recorded')) >= envelope_count
        then 'exhausted'
      else status end,
    updated_at = now()
   where id = p_round_id;
  return v_claim.id;
end;
$$;
revoke all on function public.lucky_envelope_mark_claimed(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.lucky_envelope_mark_claimed(uuid, text, text, text, text)
  to service_role;

-- Quét hết hạn cho indexer: đợt quá hạn chưa hết bao -> expired.
create or replace function public.lucky_envelope_expire_rounds()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_count integer;
begin
  update public.lucky_envelope_claims c set status = 'expired', updated_at = now()
   from public.lucky_envelope_rounds r
   where c.round_id = r.id and r.expires_at <= now()
     and c.status in ('allocated','voucher_issued');
  update public.lucky_envelope_rounds
     set status = 'expired', updated_at = now()
   where status in ('open','pending_finality','awaiting_registration')
     and expires_at <= now() and claimed_count < envelope_count;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.lucky_envelope_expire_rounds() from public, anon, authenticated;
grant execute on function public.lucky_envelope_expire_rounds() to service_role;
