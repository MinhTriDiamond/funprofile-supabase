-- Global Announcement Center V1 GATE 1. Additive only, flags off, admin verification before publish (Tri decision 2026-12-30).
create table if not exists public.global_announcements (
 id uuid primary key default gen_random_uuid(),
 publish_seq bigint unique,
 event_key text not null unique,
 category text not null default 'SECURITY' check (category in ('SECURITY','SYSTEM','FEATURE','COMMUNITY','EVENT','OFFICIAL')),
 severity text not null default 'warning' check (severity in ('info','warning','critical')),
 title text not null, body text not null,
 audience_type text not null default 'ALL_MEMBERS' check (audience_type='ALL_MEMBERS'),
 status text not null default 'draft' check (status in ('draft','pending_verification','verified','published','resolved','expired','withdrawn','archived')),
 counts_for_unread boolean not null default true,
 pair_a uuid, pair_b uuid,
 published_at timestamptz, expires_at timestamptz, resolved_at timestamptz,
 revision int not null default 1, metadata jsonb not null default '{}'::jsonb,
 created_by uuid, verified_by uuid, verified_at timestamptz, verification_evidence text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (pair_a is null or pair_b is null or pair_a < pair_b),
 check (status <> 'published' or (publish_seq is not null and verified_by is not null and verified_at is not null))
);
create unique index if not exists global_announcements_open_pair_uidx on public.global_announcements(pair_a,pair_b) where pair_a is not null and status in ('draft','pending_verification','verified','published');
create index if not exists global_announcements_visible_idx on public.global_announcements(publish_seq desc) where status in ('published','resolved') and counts_for_unread;
create table if not exists public.global_announcement_publish_counter (id int primary key check(id=1), next_seq bigint not null default 1);
insert into public.global_announcement_publish_counter(id,next_seq) values(1,1) on conflict(id) do nothing;
create table if not exists public.global_announcement_read_state (user_id uuid primary key, last_read_publish_seq bigint not null default 0 check(last_read_publish_seq>=0), updated_at timestamptz not null default now());
create table if not exists public.global_announcement_read_exceptions (user_id uuid not null, announcement_id uuid not null references public.global_announcements(id) on delete cascade, publish_seq bigint not null, read_at timestamptz not null default now(), primary key(user_id,announcement_id));
create index if not exists ga_read_exceptions_user_seq_idx on public.global_announcement_read_exceptions(user_id,publish_seq);
create table if not exists public.global_announcement_audit_log (id uuid primary key default gen_random_uuid(), announcement_id uuid references public.global_announcements(id), action text not null, actor uuid, reason text, before jsonb, after jsonb, created_at timestamptz not null default now());
create table if not exists public.legacy_announcement_mapping (event_key text primary key, announcement_id uuid references public.global_announcements(id), legacy_rows int, legacy_recipients int, legacy_read_rows int, reconciliation_status text not null default 'pending', backfilled_at timestamptz);
alter table public.global_announcements enable row level security;
alter table public.global_announcement_publish_counter enable row level security;
alter table public.global_announcement_read_state enable row level security;
alter table public.global_announcement_read_exceptions enable row level security;
alter table public.global_announcement_audit_log enable row level security;
alter table public.legacy_announcement_mapping enable row level security;
revoke all on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping from anon,authenticated;
-- ACL-01/02 passive: no column/table grants to users; service_role SELECT only (re-grant at later gates).
grant select on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping to service_role;
drop policy if exists ga_member_read on public.global_announcements;
create policy ga_member_read on public.global_announcements for select to authenticated using (status in ('published','resolved') and audience_type='ALL_MEMBERS' and (expires_at is null or expires_at>now()));
drop policy if exists ga_read_state_own on public.global_announcement_read_state;
create policy ga_read_state_own on public.global_announcement_read_state for select to authenticated using (auth.uid()=user_id);
drop policy if exists ga_read_exceptions_own on public.global_announcement_read_exceptions;
create policy ga_read_exceptions_own on public.global_announcement_read_exceptions for select to authenticated using (auth.uid()=user_id);
-- P0-02: username_similarity_alerts revoke split to separate security patch, not in this migration.
create or replace function public.global_announcements_unread_count() returns bigint language sql security definer set search_path=public stable as $$
 select case when auth.uid() is null then 0 else (select count(*) from public.global_announcements a
 where a.status in ('published','resolved') and a.counts_for_unread and (a.expires_at is null or a.expires_at>now())
 and a.publish_seq > coalesce((select last_read_publish_seq from public.global_announcement_read_state where user_id=auth.uid()),0)
 and not exists(select 1 from public.global_announcement_read_exceptions e where e.user_id=auth.uid() and e.announcement_id=a.id)) end
$$;
create or replace function public.global_announcements_mark_read(p_announcement_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_seq bigint; v_cursor bigint;
begin if auth.uid() is null then raise exception 'auth required'; end if;
 select publish_seq into v_seq from public.global_announcements where id=p_announcement_id and status in ('published','resolved');
 if v_seq is null then return; end if;
 select last_read_publish_seq into v_cursor from public.global_announcement_read_state where user_id=auth.uid();
 if coalesce(v_cursor,0) >= v_seq then return; end if;
 insert into public.global_announcement_read_exceptions(user_id,announcement_id,publish_seq) values(auth.uid(),p_announcement_id,v_seq) on conflict do nothing;
end $$;
create or replace function public.global_announcements_mark_all_read(p_up_to_seq bigint) returns bigint language plpgsql security definer set search_path=public as $$
declare v_max bigint; v_new bigint;
begin if auth.uid() is null then raise exception 'auth required'; end if;
 select coalesce(max(publish_seq),0) into v_max from public.global_announcements where status in ('published','resolved') and counts_for_unread;
 v_new := greatest(0, least(coalesce(p_up_to_seq,0), v_max));
 insert into public.global_announcement_read_state(user_id,last_read_publish_seq) values(auth.uid(),v_new)
 on conflict(user_id) do update set last_read_publish_seq=greatest(public.global_announcement_read_state.last_read_publish_seq,excluded.last_read_publish_seq),updated_at=now()
 returning last_read_publish_seq into v_new;
 delete from public.global_announcement_read_exceptions where user_id=auth.uid() and publish_seq<=v_new;
 return v_new;
end $$;
-- Admin verification gate: only service_role publishes; draft/pending never visible. Publish seq assigned under counter lock = commit order.
create or replace function public.global_announcement_publish(p_id uuid, p_actor uuid default null) returns bigint language plpgsql security definer set search_path=public as $$
declare v_seq bigint; v_status text;
begin
 select status into v_status from public.global_announcements where id=p_id for update;
 if v_status is null then raise exception 'not found'; end if;
 if v_status='published' then select publish_seq into v_seq from public.global_announcements where id=p_id; return v_seq; end if;
 if v_status <> 'verified' then raise exception 'not publishable, admin verification required: %',v_status; end if;
 update public.global_announcement_publish_counter set next_seq=next_seq+1 where id=1 returning next_seq-1 into v_seq;
 update public.global_announcements set status='published',publish_seq=v_seq,published_at=now(),updated_at=now() where id=p_id;
 insert into public.global_announcement_audit_log(announcement_id,action,actor,after) values(p_id,'published_after_admin_verification',p_actor,jsonb_build_object('publish_seq',v_seq));
 return v_seq;
end $$;
revoke all on function public.global_announcements_unread_count(),public.global_announcements_mark_read(uuid),public.global_announcements_mark_all_read(bigint) from public,anon;
grant execute on function public.global_announcements_unread_count(),public.global_announcements_mark_read(uuid),public.global_announcements_mark_all_read(bigint) to authenticated,service_role;
revoke all on function public.global_announcement_publish(uuid,uuid) from public,anon,authenticated;
grant execute on function public.global_announcement_publish(uuid,uuid) to service_role;
-- GATE 2A.0 P0 fixes (Angel GPT 2026-12-30)
-- P0-01 backend flags, all default OFF, kill switch
create table if not exists public.global_announcement_flags (key text primary key, enabled boolean not null default false, updated_at timestamptz not null default now());
insert into public.global_announcement_flags(key) values ('GA_SHADOW_CAPTURE_ENABLED'),('GA_SHADOW_WORKER_ENABLED'),('GA_READ_ENABLED'),('GA_LEGACY_FANOUT_DISABLED'),('GA_BACKFILL_ENABLED') on conflict(key) do nothing;
alter table public.global_announcement_flags enable row level security;
revoke all on public.global_announcement_flags from anon,authenticated;
grant select on public.global_announcement_flags to service_role;
create or replace function public.ga_flag(p_key text) returns boolean language sql security definer set search_path=public stable as $$ select coalesce((select enabled from public.global_announcement_flags where key=p_key),false) $$;
revoke all on function public.ga_flag(text) from public,anon,authenticated;
grant execute on function public.ga_flag(text) to service_role;
-- P0-04 admin verification enforcement
create or replace function public.global_announcement_verify(p_id uuid, p_actor uuid, p_evidence text) returns void language plpgsql security definer set search_path=public as $$
begin
 if p_actor is null or coalesce(trim(p_evidence),'')='' then raise exception 'admin actor and evidence required'; end if;
 update public.global_announcements set status='verified',verified_by=p_actor,verified_at=now(),verification_evidence=p_evidence,updated_at=now()
 where id=p_id and status in ('draft','pending_verification');
 if not found then raise exception 'not verifiable'; end if;
 insert into public.global_announcement_audit_log(announcement_id,action,actor,reason) values(p_id,'admin_verified',p_actor,p_evidence);
end $$;
revoke all on function public.global_announcement_verify(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.global_announcement_verify(uuid,uuid,text) to service_role;
-- P0-05 cursor serialization: lock read_state row, expiry-aware
create or replace function public.global_announcements_mark_read(p_announcement_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_seq bigint; v_cursor bigint;
begin if auth.uid() is null then raise exception 'auth required'; end if;
 insert into public.global_announcement_read_state(user_id,last_read_publish_seq) values(auth.uid(),0) on conflict(user_id) do nothing;
 select last_read_publish_seq into v_cursor from public.global_announcement_read_state where user_id=auth.uid() for update;
 select publish_seq into v_seq from public.global_announcements where id=p_announcement_id and status in ('published','resolved') and (expires_at is null or expires_at>now());
 if v_seq is null or v_cursor >= v_seq then return; end if;
 insert into public.global_announcement_read_exceptions(user_id,announcement_id,publish_seq) values(auth.uid(),p_announcement_id,v_seq) on conflict do nothing;
end $$;
create or replace function public.global_announcements_mark_all_read(p_up_to_seq bigint) returns bigint language plpgsql security definer set search_path=public as $$
declare v_max bigint; v_new bigint;
begin if auth.uid() is null then raise exception 'auth required'; end if;
 insert into public.global_announcement_read_state(user_id,last_read_publish_seq) values(auth.uid(),0) on conflict(user_id) do nothing;
 perform 1 from public.global_announcement_read_state where user_id=auth.uid() for update;
 select coalesce(max(publish_seq),0) into v_max from public.global_announcements where status in ('published','resolved') and counts_for_unread and (expires_at is null or expires_at>now());
 v_new := greatest(0, least(coalesce(p_up_to_seq,0), v_max));
 update public.global_announcement_read_state set last_read_publish_seq=greatest(last_read_publish_seq,v_new),updated_at=now() where user_id=auth.uid() returning last_read_publish_seq into v_new;
 delete from public.global_announcement_read_exceptions where user_id=auth.uid() and publish_seq<=v_new;
 return v_new;
end $$;
-- P0-06 shadow capture (flag-gated, idempotent, never public), backfill checkpoint, rollback replay list
create table if not exists public.global_announcement_backfill_checkpoint (id int primary key check(id=1), last_event_key text, processed int not null default 0, updated_at timestamptz not null default now());
insert into public.global_announcement_backfill_checkpoint(id) values(1) on conflict(id) do nothing;
alter table public.global_announcement_backfill_checkpoint enable row level security;
revoke all on public.global_announcement_backfill_checkpoint from anon,authenticated;
grant select on public.global_announcement_backfill_checkpoint to service_role;
create or replace function public.ga_shadow_capture(p_event_key text,p_title text,p_body text,p_pair_a uuid default null,p_pair_b uuid default null) returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if not public.ga_flag('GA_SHADOW_CAPTURE_ENABLED') then return null; end if;
 insert into public.global_announcements(event_key,title,body,status,pair_a,pair_b,counts_for_unread)
 values(p_event_key,p_title,p_body,'pending_verification',least(p_pair_a,p_pair_b),greatest(p_pair_a,p_pair_b),false)
 on conflict(event_key) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.global_announcements where event_key=p_event_key; end if;
 return v_id;
end $$;
create or replace function public.ga_rollback_replay_candidates() returns table(event_key text, announcement_id uuid) language sql security definer set search_path=public stable as $$
 select a.event_key,a.id from public.global_announcements a where a.status='published'
 and not exists(select 1 from public.legacy_announcement_mapping m where m.event_key=a.event_key and m.reconciliation_status='replayed')
$$;
revoke all on function public.ga_shadow_capture(text,text,text,uuid,uuid),public.ga_rollback_replay_candidates() from public,anon,authenticated;
grant execute on function public.ga_shadow_capture(text,text,text,uuid,uuid),public.ga_rollback_replay_candidates() to service_role;
-- GATE 2A.1 Passive Schema Lock (Angel GPT 2026-12-30 P0-A/B/C)
-- Truly passive: no user table/RPC access, verify/publish/shadow locked even for service_role
-- until a later gate re-grants after admin-authority mechanism is accepted.
revoke all on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping,public.global_announcement_flags,public.global_announcement_backfill_checkpoint from public,anon,authenticated;
revoke all on function public.global_announcements_unread_count(),public.global_announcements_mark_read(uuid),public.global_announcements_mark_all_read(bigint),public.global_announcement_verify(uuid,uuid,text),public.global_announcement_publish(uuid,uuid),public.ga_shadow_capture(text,text,text,uuid,uuid),public.ga_rollback_replay_candidates(),public.ga_flag(text) from public,anon,authenticated,service_role;
-- ACL-01 explicit column revoke (in case of inherited/default column ACLs)
revoke select (id,publish_seq,category,severity,title,body,status,counts_for_unread,published_at,expires_at,resolved_at,revision,created_at) on public.global_announcements from public,anon,authenticated;
-- ACL-02 service_role SELECT only for inspection; no direct write, no function execution.
revoke insert,update,delete,truncate,references,trigger on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping,public.global_announcement_flags,public.global_announcement_backfill_checkpoint from service_role;
grant select on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping,public.global_announcement_flags,public.global_announcement_backfill_checkpoint to service_role;
