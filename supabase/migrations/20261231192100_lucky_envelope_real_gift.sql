-- Bao Lì Xì thật: CHƯA chạy production. Chỉ chạy sau test nhỏ + bé Trí duyệt.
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
  status text not null default 'pending_finality' check (status in ('pending_finality','open','exhausted','expired','refunded','paused')),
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
  status text not null default 'voucher_issued' check (status in ('voucher_issued','pending_finality','recorded','failed')),
  created_at timestamptz not null default now(),
  unique (round_id, recipient_id),
  unique (round_id, recipient_wallet)
);
create index if not exists lucky_rounds_open_idx on public.lucky_envelope_rounds(status, expires_at);
create index if not exists lucky_rounds_sender_day_idx on public.lucky_envelope_rounds(sender_id, created_at);
alter table public.lucky_envelope_rounds enable row level security;
alter table public.lucky_envelope_recipients enable row level security;
alter table public.lucky_envelope_claims enable row level security;
-- Chỉ đọc đợt đã open; mọi ghi qua edge function/indexer service role sau xác minh chain.
create policy lucky_rounds_public_read on public.lucky_envelope_rounds for select using (status in ('open','exhausted'));
create policy lucky_recipients_own_read on public.lucky_envelope_recipients for select using (auth.uid() = recipient_id);
create policy lucky_claims_own_read on public.lucky_envelope_claims for select using (auth.uid() = recipient_id);
revoke insert, update, delete on public.lucky_envelope_rounds, public.lucky_envelope_recipients, public.lucky_envelope_claims from anon, authenticated;

-- Hardening trước production: số tiền lưu dạng raw integer, ví chuẩn hóa,
-- voucher nonce một lần, policy tạo lại an toàn khi chạy migration.
alter table public.lucky_envelope_rounds add column if not exists total_usdt_raw numeric not null default 0;
alter table public.lucky_envelope_rounds add column if not exists total_camly_raw numeric not null default 0;
alter table public.lucky_envelope_recipients add column if not exists usdt_amount_raw numeric not null default 0;
alter table public.lucky_envelope_recipients add column if not exists camly_amount_raw numeric not null default 0;
alter table public.lucky_envelope_claims add column if not exists usdt_amount_raw numeric not null default 0;
alter table public.lucky_envelope_claims add column if not exists camly_amount_raw numeric not null default 0;
alter table public.lucky_envelope_claims add column if not exists voucher_nonce numeric unique;
create unique index if not exists lucky_recipients_round_wallet_lower_idx on public.lucky_envelope_recipients(round_id, lower(recipient_wallet));
create unique index if not exists lucky_claims_round_wallet_lower_idx on public.lucky_envelope_claims(round_id, lower(recipient_wallet));
drop policy if exists lucky_rounds_public_read on public.lucky_envelope_rounds;
drop policy if exists lucky_recipients_own_read on public.lucky_envelope_recipients;
drop policy if exists lucky_claims_own_read on public.lucky_envelope_claims;
create policy lucky_rounds_public_read on public.lucky_envelope_rounds for select using (status in ('open','exhausted'));
create policy lucky_recipients_own_read on public.lucky_envelope_recipients for select using (auth.uid() = recipient_id);
create policy lucky_claims_own_read on public.lucky_envelope_claims for select using (auth.uid() = recipient_id);
revoke all on public.lucky_envelope_rounds, public.lucky_envelope_recipients, public.lucky_envelope_claims from anon, authenticated;
grant select on public.lucky_envelope_rounds, public.lucky_envelope_recipients, public.lucky_envelope_claims to anon, authenticated;
