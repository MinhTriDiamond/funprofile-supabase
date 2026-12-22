-- FUN Profile round #27 - Secure Bitcoin Gift Engine, layer 2 (server side).
-- Source plan: bitcoin-layer2-ke-hoach-2026-12-22.md, sections 3-4.
--
-- Assumptions to verify before applying:
--   * public.profiles(id) and public.donations(id) are uuid primary keys.
--   * auth.uid() returns the profiles.id uuid of the signed-in user.
--   * gen_random_uuid() is available (PostgreSQL 13+ core / Supabase default).
--
-- Idempotency note: CREATE TABLE / CREATE INDEX use IF NOT EXISTS and
-- policies / triggers are dropped and recreated, so a re-run after a partial
-- failure is safe. IF NOT EXISTS does NOT reconcile columns or constraints
-- of a pre-existing table with a different shape - check manually if any of
-- these tables already exist before applying.
--
-- Money rule: all Bitcoin amounts are integer satoshis (bigint), never floats.
-- Grant rule (Supabase Data API policy): every new public table carries
-- explicit GRANTs in this same migration; RLS is enabled on every table.
--
-- Integration additions (2026-12-22):
--   * btc_gift_monitor_lease (section 3.6): single-row DB lease so only one
--     btc-gift-monitor instance runs at a time across instances. The monitor
--     claims it with one conditional UPDATE (locked_until < now()) and
--     releases it by holder; no RPC is needed. Service role only.
--   * btc_gift_intents is added to the supabase_realtime publication when
--     that publication exists and the table is not already a member, so
--     clients can subscribe to their own intent status (RLS still scopes
--     rows to sender/recipient). Guarded do-block at the end; a missing
--     publication is skipped, not an error.

-- ---------------------------------------------------------------------------
-- updated_at trigger helper (own function, execute revoked from API roles)
-- ---------------------------------------------------------------------------

create or replace function public.btc_gift_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.btc_gift_touch_updated_at() is
  'Round #27: stamps updated_at = now() before update on btc gift engine tables.';

-- New functions receive explicit EXECUTE grants for anon/authenticated via
-- default privileges, so revoking from PUBLIC alone is not enough.
revoke all on function public.btc_gift_touch_updated_at() from public;
revoke all on function public.btc_gift_touch_updated_at() from anon;
revoke all on function public.btc_gift_touch_updated_at() from authenticated;
grant execute on function public.btc_gift_touch_updated_at() to service_role;

-- ---------------------------------------------------------------------------
-- 3.1 btc_gift_intents - gift intent slips
-- Lifecycle (section 4): created -> awaiting -> detected -> pending ->
-- confirmed -> credited; side branches ambiguous, replaced, conflicted,
-- expired, reorged.
-- ---------------------------------------------------------------------------

create table if not exists public.btc_gift_intents (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id),
  recipient_id uuid not null references public.profiles (id),
  -- Snapshot at intent creation; bech32 addresses stored lowercased.
  recipient_btc_address text not null
    check (btrim(recipient_btc_address) <> ''),
  amount_sats bigint not null
    check (amount_sats >= 1000),
  message text,
  message_template text,
  card_theme text,
  send_method text not null
    check (send_method in ('metamask_button', 'qr', 'copy_address', 'external_wallet')),
  -- Snapshot of the sender's linked BTC wallet and verified extra addresses.
  expected_sender_addresses text[] not null default '{}',
  status text not null default 'created'
    check (status in (
      'created', 'awaiting', 'detected', 'pending', 'confirmed', 'credited',
      'ambiguous', 'replaced', 'conflicted', 'expired', 'reorged'
    )),
  -- Default 2 hours for a normal gifting session; extended when the user
  -- reopens the dialog on the same intent.
  expires_at timestamptz not null default (now() + interval '2 hours'),
  -- Filled once the intent is allocated to a recorded donation.
  donation_id uuid references public.donations (id),
  -- Client-generated idempotency key; unique per sender so a double tap or
  -- a flaky network cannot create duplicate intents.
  client_nonce text not null
    check (btrim(client_nonce) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  detected_at timestamptz,
  credited_at timestamptz,
  constraint btc_gift_intents_sender_nonce_uniq unique (sender_id, client_nonce)
);

comment on table public.btc_gift_intents is
  'Round #27 layer 2: gift intent slip (sender, recipient, integer sats, message, expiry). An intent is not proof of the sender; proof lives in btc_gift_allocations evidence levels.';
comment on column public.btc_gift_intents.amount_sats is
  'Integer satoshis, minimum 1000 sats per current gift minimum.';
comment on column public.btc_gift_intents.status is
  'created -> awaiting -> detected -> pending -> confirmed -> credited; side branches ambiguous, replaced, conflicted, expired, reorged.';
comment on column public.btc_gift_intents.client_nonce is
  'Idempotency key, unique per sender_id.';

-- Scanner: open intents by status and expiry.
create index if not exists btc_gift_intents_status_expires_idx
  on public.btc_gift_intents (status, expires_at);
-- Grouping: one provider call per recipient address serves all its intents.
create index if not exists btc_gift_intents_recipient_addr_status_idx
  on public.btc_gift_intents (recipient_btc_address, status);
create index if not exists btc_gift_intents_sender_created_idx
  on public.btc_gift_intents (sender_id, created_at desc);
create index if not exists btc_gift_intents_recipient_created_idx
  on public.btc_gift_intents (recipient_id, created_at desc);
create index if not exists btc_gift_intents_donation_idx
  on public.btc_gift_intents (donation_id)
  where donation_id is not null;

-- ---------------------------------------------------------------------------
-- 3.2 btc_transactions - Bitcoin transactions observed by the server
-- ---------------------------------------------------------------------------

create table if not exists public.btc_transactions (
  -- Lowercase 64-char hex txid.
  txid text primary key
    check (txid ~ '^[0-9a-f]{64}$'),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seen_in_mempool boolean not null default false,
  block_height bigint
    check (block_height is null or block_height >= 0),
  block_hash text
    check (block_hash is null or block_hash ~ '^[0-9a-f]{64}$'),
  confirmations integer not null default 0
    check (confirmations >= 0),
  confirmed_at timestamptz,
  fee_sats bigint
    check (fee_sats is null or fee_sats >= 0),
  size_vbytes integer
    check (size_vbytes is null or size_vbytes > 0),
  rbf_signaled boolean not null default false,
  input_addresses text[] not null default '{}',
  total_input_sats bigint
    check (total_input_sats is null or total_input_sats >= 0),
  total_output_sats bigint
    check (total_output_sats is null or total_output_sats >= 0),
  provider_first_seen text,
  provider_last_seen text,
  status text not null default 'mempool'
    check (status in ('mempool', 'confirmed', 'replaced', 'conflicted', 'dropped', 'reorged')),
  -- Plain text, deliberately no self foreign key: a replacement txid may be
  -- recorded before the replacement row itself is inserted, and an FK would
  -- force insert ordering on the scanner. Format is still enforced.
  replaced_by_txid text
    check (replaced_by_txid is null or replaced_by_txid ~ '^[0-9a-f]{64}$'),
  supersedes_txid text
    check (supersedes_txid is null or supersedes_txid ~ '^[0-9a-f]{64}$'),
  -- Audit summary only; never store large raw provider payloads.
  raw_summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(raw_summary) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.btc_transactions is
  'Round #27 layer 2: Bitcoin transactions observed by the server scanner. Service role only.';
comment on column public.btc_transactions.status is
  'mempool, confirmed, replaced, conflicted, dropped, reorged. Never conclude replaced/dropped from one provider missing the tx (plan section 4).';

create index if not exists btc_transactions_status_last_seen_idx
  on public.btc_transactions (status, last_seen_at);
create index if not exists btc_transactions_block_height_idx
  on public.btc_transactions (block_height)
  where block_height is not null;

-- ---------------------------------------------------------------------------
-- 3.3 btc_transaction_outputs - one row per transaction output
-- (txid, vout) is the unique identity of a Bitcoin output.
-- ---------------------------------------------------------------------------

create table if not exists public.btc_transaction_outputs (
  txid text not null references public.btc_transactions (txid) on delete cascade,
  vout integer not null
    check (vout >= 0),
  address text not null
    check (btrim(address) <> ''),
  amount_sats bigint not null
    check (amount_sats > 0),
  -- Filled when the address belongs to a known profile.
  recipient_id uuid references public.profiles (id) on delete set null,
  spent boolean not null default false,
  spent_by_txid text
    check (spent_by_txid is null or spent_by_txid ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (txid, vout)
);

comment on table public.btc_transaction_outputs is
  'Round #27 layer 2: individual Bitcoin transaction outputs; primary key (txid, vout). Service role only.';

-- Intent matching by recipient address and exact satoshi amount.
create index if not exists btc_transaction_outputs_address_amount_idx
  on public.btc_transaction_outputs (address, amount_sats);
create index if not exists btc_transaction_outputs_recipient_txid_idx
  on public.btc_transaction_outputs (recipient_id, txid)
  where recipient_id is not null;

-- ---------------------------------------------------------------------------
-- 3.4 btc_gift_allocations - allocation of one output to one gift
-- One output funds exactly one gift: unique (txid, vout).
-- One donation comes from exactly one allocation: unique donation_id.
-- ---------------------------------------------------------------------------

create table if not exists public.btc_gift_allocations (
  id uuid primary key default gen_random_uuid(),
  -- Nullable for external gifts that arrive without an intent.
  intent_id uuid references public.btc_gift_intents (id) on delete set null,
  txid text not null,
  vout integer not null
    check (vout >= 0),
  -- Nullable until the pending donation is recorded; PostgreSQL unique
  -- allows multiple NULLs, so proposed allocations do not collide.
  donation_id uuid references public.donations (id),
  -- Sender evidence level 0-3 (plan section 6): 3 connected wallet returned
  -- the txid, 2 input belongs to a linked/verified sender address,
  -- 1 intent match only, 0 no intent (external gift).
  sender_evidence_level smallint not null default 0
    check (sender_evidence_level between 0 and 3),
  evidence_detail jsonb not null default '{}'::jsonb
    check (jsonb_typeof(evidence_detail) = 'object'),
  allocated_sats bigint not null
    check (allocated_sats > 0),
  status text not null default 'proposed'
    check (status in ('proposed', 'allocated', 'credited', 'ambiguous', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint btc_gift_allocations_output_fk
    foreign key (txid, vout)
    references public.btc_transaction_outputs (txid, vout)
    on delete restrict,
  constraint btc_gift_allocations_output_uniq unique (txid, vout),
  constraint btc_gift_allocations_donation_uniq unique (donation_id)
);

comment on table public.btc_gift_allocations is
  'Round #27 layer 2: allocation of one Bitcoin output (txid, vout) to one gift. Unique (txid, vout) and unique donation_id are the anti-double-credit keys.';
comment on column public.btc_gift_allocations.sender_evidence_level is
  '0 external/no intent, 1 intent match only, 2 linked or verified sender address, 3 connected wallet returned the txid (plan section 6).';
comment on column public.btc_gift_allocations.allocated_sats is
  'Integer satoshis; exact intent amount, or the recorded difference for external gifts.';

create index if not exists btc_gift_allocations_intent_idx
  on public.btc_gift_allocations (intent_id)
  where intent_id is not null;
create index if not exists btc_gift_allocations_status_created_idx
  on public.btc_gift_allocations (status, created_at);

-- ---------------------------------------------------------------------------
-- 3.5 btc_gift_events - append-only audit log
-- Insert and select for service_role only; update/delete/truncate revoked
-- below so the log stays append-only even for the server role.
-- ---------------------------------------------------------------------------

create table if not exists public.btc_gift_events (
  id bigint generated always as identity primary key,
  intent_id uuid references public.btc_gift_intents (id) on delete set null,
  -- Plain text, deliberately no FK to btc_transactions: the audit log must
  -- also record txids the scanner has not (or not yet) stored as rows,
  -- e.g. a conflicting or replacement transaction seen only via a provider.
  txid text
    check (txid is null or txid ~ '^[0-9a-f]{64}$'),
  donation_id uuid references public.donations (id) on delete set null,
  event_type text not null
    check (event_type in (
      'intent_created', 'tx_detected', 'allocation_proposed',
      'allocation_ambiguous', 'pending_recorded', 'confirmation_progress',
      'credited', 'replaced', 'conflicted', 'expired', 'reorged',
      'reconciled', 'manual_review'
    )),
  -- from/to span intent, transaction and allocation lifecycles, so the
  -- check accepts the union of all three status vocabularies.
  from_status text
    check (from_status is null or from_status in (
      'created', 'awaiting', 'detected', 'pending', 'confirmed', 'credited',
      'ambiguous', 'replaced', 'conflicted', 'expired', 'reorged',
      'mempool', 'dropped', 'proposed', 'allocated', 'revoked'
    )),
  to_status text
    check (to_status is null or to_status in (
      'created', 'awaiting', 'detected', 'pending', 'confirmed', 'credited',
      'ambiguous', 'replaced', 'conflicted', 'expired', 'reorged',
      'mempool', 'dropped', 'proposed', 'allocated', 'revoked'
    )),
  detail jsonb not null default '{}'::jsonb
    check (jsonb_typeof(detail) = 'object'),
  actor text not null default 'system'
    check (actor in ('system', 'scanner', 'user', 'admin')),
  created_at timestamptz not null default now()
);

comment on table public.btc_gift_events is
  'Round #27 layer 2: append-only audit log for intents, transactions and donations. No updates, no deletes; corrections are compensating events. Service role only.';

create index if not exists btc_gift_events_intent_created_idx
  on public.btc_gift_events (intent_id, created_at)
  where intent_id is not null;
create index if not exists btc_gift_events_txid_created_idx
  on public.btc_gift_events (txid, created_at)
  where txid is not null;
create index if not exists btc_gift_events_donation_created_idx
  on public.btc_gift_events (donation_id, created_at)
  where donation_id is not null;
create index if not exists btc_gift_events_type_created_idx
  on public.btc_gift_events (event_type, created_at);

-- ---------------------------------------------------------------------------
-- updated_at triggers (events table excluded: append-only, no updated_at)
-- ---------------------------------------------------------------------------

drop trigger if exists btc_gift_intents_touch_updated_at on public.btc_gift_intents;
create trigger btc_gift_intents_touch_updated_at
  before update on public.btc_gift_intents
  for each row execute function public.btc_gift_touch_updated_at();

drop trigger if exists btc_transactions_touch_updated_at on public.btc_transactions;
create trigger btc_transactions_touch_updated_at
  before update on public.btc_transactions
  for each row execute function public.btc_gift_touch_updated_at();

drop trigger if exists btc_transaction_outputs_touch_updated_at on public.btc_transaction_outputs;
create trigger btc_transaction_outputs_touch_updated_at
  before update on public.btc_transaction_outputs
  for each row execute function public.btc_gift_touch_updated_at();

drop trigger if exists btc_gift_allocations_touch_updated_at on public.btc_gift_allocations;
create trigger btc_gift_allocations_touch_updated_at
  before update on public.btc_gift_allocations
  for each row execute function public.btc_gift_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security: enabled on every table
-- ---------------------------------------------------------------------------

alter table public.btc_gift_intents enable row level security;
alter table public.btc_transactions enable row level security;
alter table public.btc_transaction_outputs enable row level security;
alter table public.btc_gift_allocations enable row level security;
alter table public.btc_gift_events enable row level security;

-- Intents: a signed-in user reads only intents where they are sender or
-- recipient. All writes go through Edge Functions as service_role, so no
-- insert/update/delete policies exist for authenticated.
drop policy if exists btc_gift_intents_select_own on public.btc_gift_intents;
create policy btc_gift_intents_select_own
  on public.btc_gift_intents
  for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- Allocations: readable only through an intent the user owns as sender or
-- recipient. External-gift allocations (intent_id null) stay server-only.
drop policy if exists btc_gift_allocations_select_via_intent on public.btc_gift_allocations;
create policy btc_gift_allocations_select_via_intent
  on public.btc_gift_allocations
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.btc_gift_intents i
      where i.id = btc_gift_allocations.intent_id
        and (i.sender_id = auth.uid() or i.recipient_id = auth.uid())
    )
  );

-- btc_transactions, btc_transaction_outputs, btc_gift_events deliberately
-- have no anon/authenticated policies: RLS default-denies those roles, and
-- the grants below give them no table privileges either.

-- ---------------------------------------------------------------------------
-- Explicit grants (same migration as table creation, per Data API policy)
-- Start from a clean slate so re-runs cannot leave stale privileges behind.
-- ---------------------------------------------------------------------------

revoke all on table public.btc_gift_intents from public, anon, authenticated, service_role;
revoke all on table public.btc_transactions from public, anon, authenticated, service_role;
revoke all on table public.btc_transaction_outputs from public, anon, authenticated, service_role;
revoke all on table public.btc_gift_allocations from public, anon, authenticated, service_role;
revoke all on table public.btc_gift_events from public, anon, authenticated, service_role;

-- Intents and allocations: read-only for signed-in users (RLS-scoped above),
-- full access for the server role. No anon access.
grant select on table public.btc_gift_intents to authenticated;
grant all on table public.btc_gift_intents to service_role;

grant select on table public.btc_gift_allocations to authenticated;
grant all on table public.btc_gift_allocations to service_role;

-- Transactions and outputs: service_role only.
grant all on table public.btc_transactions to service_role;
grant all on table public.btc_transaction_outputs to service_role;

-- Events: service_role only, and append-only - select + insert, with
-- update/delete/truncate explicitly revoked.
grant select, insert on table public.btc_gift_events to service_role;
revoke update, delete, truncate on table public.btc_gift_events from service_role;
revoke all on table public.btc_gift_events from anon, authenticated;

-- Identity sequence for btc_gift_events.id (guarded: only if it exists with
-- the conventional name, e.g. the table was created by this migration).
do $$
begin
  if exists (
    select 1 from pg_class
    where relkind = 'S'
      and relnamespace = 'public'::regnamespace
      and relname = 'btc_gift_events_id_seq'
  ) then
    execute 'revoke all on sequence public.btc_gift_events_id_seq from public, anon, authenticated';
    execute 'grant usage, select on sequence public.btc_gift_events_id_seq to service_role';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3.6 btc_gift_monitor_lease - single-row run lease for btc-gift-monitor
-- Exactly one row (id = 1). A monitor run claims the lease with one atomic
-- conditional update:
--   update public.btc_gift_monitor_lease
--      set locked_until = now() + interval '120 seconds', holder = :holder
--    where id = 1 and locked_until < now()
--   returning id;
-- One returned row means this run owns the lease; zero rows means another
-- instance is still inside its lease window and this run must skip. The
-- owner releases early by setting locked_until = now() where holder still
-- matches, so a crashed holder only blocks runs until locked_until passes.
-- A plain pg_try_advisory_xact_lock RPC cannot do this through PostgREST
-- (the RPC transaction ends before the monitor body runs), hence the table.
-- ---------------------------------------------------------------------------

create table if not exists public.btc_gift_monitor_lease (
  id integer primary key
    check (id = 1),
  locked_until timestamptz not null default now(),
  holder text,
  updated_at timestamptz not null default now()
);

comment on table public.btc_gift_monitor_lease is
  'Round #27 layer 2: single-row (id = 1) run lease for btc-gift-monitor. Claimed by conditional update where locked_until < now(); released by holder. Service role only.';
comment on column public.btc_gift_monitor_lease.holder is
  'Opaque per-run holder token (uuid generated by the monitor); release only matches its own holder.';

-- Seed the single row already expired so the first monitor run can claim
-- it immediately. on conflict do nothing keeps re-runs from resetting a
-- lease that a live run may currently hold.
insert into public.btc_gift_monitor_lease (id, locked_until, holder)
values (1, now(), null)
on conflict (id) do nothing;

drop trigger if exists btc_gift_monitor_lease_touch_updated_at on public.btc_gift_monitor_lease;
create trigger btc_gift_monitor_lease_touch_updated_at
  before update on public.btc_gift_monitor_lease
  for each row execute function public.btc_gift_touch_updated_at();

-- RLS on with deliberately no anon/authenticated policies: default-deny for
-- API roles; only the server role (which bypasses RLS) touches this table.
alter table public.btc_gift_monitor_lease enable row level security;

revoke all on table public.btc_gift_monitor_lease from public, anon, authenticated, service_role;
-- Least privilege: the monitor only reads and updates the seeded row to
-- claim/release the lease. No insert/delete for service_role, so the row
-- cannot be removed or duplicated through the Data API.
grant select, update on table public.btc_gift_monitor_lease to service_role;

-- ---------------------------------------------------------------------------
-- Realtime: publish btc_gift_intents status changes to subscribed clients.
-- Guarded: only when the supabase_realtime publication exists and the table
-- is not already a member, so re-runs and non-Supabase databases are safe.
-- RLS policy btc_gift_intents_select_own still scopes which rows each
-- signed-in client can receive.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'btc_gift_intents'
  ) then
    execute 'alter publication supabase_realtime add table public.btc_gift_intents';
  end if;
end;
$$;

-- After applying (separate step, not part of this draft): verify proacl on
-- all six tables and the trigger function, confirm anon has no access to
-- btc_transactions / btc_transaction_outputs / btc_gift_events /
-- btc_gift_monitor_lease, confirm the lease seed row (id = 1) exists, and
-- confirm btc_gift_intents is listed in pg_publication_tables for
-- supabase_realtime.
