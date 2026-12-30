-- Global Announcement Center complete (Tri 2026-12-30): backfill, capture, admin verify, read enable, stop fanout. No legacy deletion.
alter table public.global_announcements add column if not exists audience_cutoff_at timestamptz;
alter table public.global_announcements add column if not exists is_legacy boolean not null default false;

-- Backfill 167 canonical pairs, resolved history, counts_for_unread=false.
with ev as (
 select least((metadata->'similar'->>'id')::uuid,(metadata->'existing'->>'id')::uuid) pa,
        greatest((metadata->'similar'->>'id')::uuid,(metadata->'existing'->>'id')::uuid) pb,
        min(created_at) first_seen, max(created_at) last_seen, count(*) rows_n,
        count(distinct user_id) recipients, count(*) filter(where read) read_n,
        (array_agg(metadata->'similar'->>'username' order by created_at))[1] sim_name,
        (array_agg(metadata->'existing'->>'username' order by created_at))[1] ex_name,
        (array_agg(metadata->>'rule' order by created_at))[1] rule
 from public.notifications
 where type='impersonation_alert' and metadata->'similar'->>'id' is not null and metadata->'existing'->>'id' is not null
 group by 1,2
), numbered as (
 select *, row_number() over(order by first_seen,pa,pb) seq from ev
)
insert into public.global_announcements(event_key,category,severity,title,body,status,counts_for_unread,pair_a,pair_b,publish_seq,published_at,resolved_at,audience_cutoff_at,is_legacy,metadata,created_at)
select 'similar-profile:'||pa||':'||pb,'SECURITY','warning',
 'Thông báo an toàn cộng đồng',
 'FUN Profile ghi nhận hai hồ sơ có tên hiển thị tương đồng: @'||coalesce(ex_name,'?')||' và @'||coalesce(sim_name,'?')||'. Vui lòng kiểm tra kỹ hồ sơ và địa chỉ ví trước khi trao gửi quà yêu thương ạ.',
 'resolved',false,pa,pb,seq,first_seen,last_seen,last_seen,true,
 jsonb_build_object('legacy',true,'rule',rule,'legacy_rows',rows_n,'legacy_recipients',recipients,'legacy_read_rows',read_n,'similar_username',sim_name,'existing_username',ex_name),
 first_seen
from numbered
on conflict(event_key) do nothing;

insert into public.legacy_announcement_mapping(event_key,announcement_id,legacy_rows,legacy_recipients,legacy_read_rows,reconciliation_status,backfilled_at)
select a.event_key,a.id,(a.metadata->>'legacy_rows')::int,(a.metadata->>'legacy_recipients')::int,(a.metadata->>'legacy_read_rows')::int,'backfilled_history',now()
from public.global_announcements a where a.is_legacy
on conflict(event_key) do update set announcement_id=excluded.announcement_id,legacy_rows=excluded.legacy_rows,legacy_recipients=excluded.legacy_recipients,legacy_read_rows=excluded.legacy_read_rows,reconciliation_status='backfilled_history',backfilled_at=now();

-- Preserve exact legacy read state as sparse exceptions.
insert into public.global_announcement_read_exceptions(user_id,announcement_id,publish_seq)
select distinct n.user_id,a.id,a.publish_seq
from public.notifications n
join public.global_announcements a on a.pair_a=least((n.metadata->'similar'->>'id')::uuid,(n.metadata->'existing'->>'id')::uuid)
 and a.pair_b=greatest((n.metadata->'similar'->>'id')::uuid,(n.metadata->'existing'->>'id')::uuid) and a.is_legacy
where n.type='impersonation_alert' and n.read
on conflict do nothing;

update public.global_announcement_publish_counter set next_seq=greatest(next_seq,(select coalesce(max(publish_seq),0)+1 from public.global_announcements)) where id=1;
update public.global_announcement_backfill_checkpoint set processed=(select count(*) from public.global_announcements where is_legacy),updated_at=now() where id=1;

-- Audience: legacy only profiles existing at last fanout; new published all valid members.
drop policy if exists ga_member_read on public.global_announcements;
create policy ga_member_read on public.global_announcements for select to authenticated using (
 status in ('published','resolved') and audience_type='ALL_MEMBERS' and (expires_at is null or expires_at>now())
 and exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.is_banned,false)=false
   and (not is_legacy or p.created_at<=audience_cutoff_at))
);
revoke all on public.global_announcements,public.global_announcement_read_state,public.global_announcement_read_exceptions from anon,authenticated;
grant select (id,publish_seq,category,severity,title,body,status,counts_for_unread,published_at,expires_at,resolved_at,revision,created_at) on public.global_announcements to authenticated;
grant select on public.global_announcement_read_state,public.global_announcement_read_exceptions to authenticated;
grant select,insert,update,delete on public.global_announcements,public.global_announcement_publish_counter,public.global_announcement_read_state,public.global_announcement_read_exceptions,public.global_announcement_audit_log,public.legacy_announcement_mapping,public.global_announcement_flags,public.global_announcement_backfill_checkpoint to service_role;

-- Admin verify/publish enforced by real admin role + auth.uid.
create or replace function public.global_announcement_verify(p_id uuid,p_actor uuid,p_evidence text) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or p_actor is distinct from auth.uid() or not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin required'; end if;
 if coalesce(trim(p_evidence),'')='' then raise exception 'evidence required'; end if;
 update public.global_announcements set status='verified',verified_by=auth.uid(),verified_at=now(),verification_evidence=p_evidence,updated_at=now()
 where id=p_id and status in ('draft','pending_verification');
 if not found then raise exception 'not verifiable'; end if;
 insert into public.global_announcement_audit_log(announcement_id,action,actor,reason) values(p_id,'admin_verified',auth.uid(),p_evidence);
end $$;
create or replace function public.global_announcement_publish(p_id uuid,p_actor uuid default null) returns bigint language plpgsql security definer set search_path=public as $$
declare v_seq bigint; v_status text;
begin
 if auth.uid() is null or (p_actor is not null and p_actor is distinct from auth.uid()) or not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin required'; end if;
 select status,publish_seq into v_status,v_seq from public.global_announcements where id=p_id for update;
 if v_status is null then raise exception 'not found'; end if;
 if v_status='published' then return v_seq; end if;
 if v_status<>'verified' then raise exception 'admin verification required'; end if;
 update public.global_announcement_publish_counter set next_seq=next_seq+1 where id=1 returning next_seq-1 into v_seq;
 update public.global_announcements set status='published',publish_seq=v_seq,published_at=now(),counts_for_unread=true,updated_at=now() where id=p_id;
 insert into public.global_announcement_audit_log(announcement_id,action,actor,after) values(p_id,'published_after_admin_verification',auth.uid(),jsonb_build_object('publish_seq',v_seq));
 return v_seq;
end $$;

-- Stop fanout: capture one pending row, no notifications insert.
create or replace function public.broadcast_username_similarity_alert(p_similar uuid,p_existing uuid,p_rule text,p_note text default null)
returns integer language plpgsql security definer set search_path=public as $$
declare v_a uuid:=least(p_similar,p_existing); v_b uuid:=greatest(p_similar,p_existing); v_reg uuid; v_alerted boolean; s record; e record;
begin
 insert into public.username_similarity_alerts(user_a,user_b,rule) values(v_a,v_b,p_rule) on conflict(user_a,user_b) do nothing returning id into v_reg;
 if v_reg is null then
  select id,(alerted_at is not null) into v_reg,v_alerted from public.username_similarity_alerts where user_a=v_a and user_b=v_b;
  if v_alerted then return 0; end if;
 end if;
 select username into s from public.profiles where id=p_similar;
 select username into e from public.profiles where id=p_existing;
 insert into public.global_announcements(event_key,category,severity,title,body,status,counts_for_unread,pair_a,pair_b,metadata)
 values('similar-profile:'||v_a||':'||v_b,'SECURITY','warning','Thông báo an toàn cộng đồng',
  'FUN Profile ghi nhận hai hồ sơ có tên hiển thị tương đồng: @'||coalesce(e.username,'?')||' và @'||coalesce(s.username,'?')||'. Vui lòng kiểm tra kỹ hồ sơ và địa chỉ ví trước khi trao gửi quà yêu thương ạ.',
  'pending_verification',false,v_a,v_b,jsonb_build_object('rule',p_rule,'note',p_note,'similar_username',s.username,'existing_username',e.username))
 on conflict(event_key) do nothing;
 update public.username_similarity_alerts set alerted_at=now() where id=v_reg;
 return 1;
end $$;

update public.global_announcement_flags set enabled=true,updated_at=now() where key in ('GA_SHADOW_CAPTURE_ENABLED','GA_READ_ENABLED','GA_BACKFILL_ENABLED','GA_LEGACY_FANOUT_DISABLED');
update public.global_announcement_flags set enabled=false,updated_at=now() where key='GA_SHADOW_WORKER_ENABLED';

revoke all on function public.global_announcements_unread_count(),public.global_announcements_mark_read(uuid),public.global_announcements_mark_all_read(bigint),public.global_announcement_verify(uuid,uuid,text),public.global_announcement_publish(uuid,uuid) from public,anon;
grant execute on function public.global_announcements_unread_count(),public.global_announcements_mark_read(uuid),public.global_announcements_mark_all_read(bigint),public.global_announcement_verify(uuid,uuid,text),public.global_announcement_publish(uuid,uuid) to authenticated;
revoke all on function public.ga_shadow_capture(text,text,text,uuid,uuid),public.ga_rollback_replay_candidates(),public.ga_flag(text) from public,anon,authenticated;
grant execute on function public.ga_shadow_capture(text,text,text,uuid,uuid),public.ga_rollback_replay_candidates(),public.ga_flag(text) to service_role;

-- Second fanout path: impersonation_alerts trigger -> one pending GA row, no notifications.
create or replace function public.broadcast_impersonation_alert_row(p_alert_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare a record; v_a uuid; v_b uuid; v_reg uuid; v_alerted boolean; s record; e record;
begin
 select * into a from public.impersonation_alerts where id=p_alert_id;
 if not found then return 0; end if;
 v_a:=least(a.suspect_user_id,a.victim_user_id); v_b:=greatest(a.suspect_user_id,a.victim_user_id);
 insert into public.username_similarity_alerts(user_a,user_b,rule,detected_via) values(v_a,v_b,'system_scan','system')
 on conflict(user_a,user_b) do nothing returning id into v_reg;
 if v_reg is null then
  select id,(alerted_at is not null) into v_reg,v_alerted from public.username_similarity_alerts where user_a=v_a and user_b=v_b;
  if v_alerted then return 0; end if;
 end if;
 select username into s from public.profiles where id=a.suspect_user_id;
 select username into e from public.profiles where id=a.victim_user_id;
 insert into public.global_announcements(event_key,category,severity,title,body,status,counts_for_unread,pair_a,pair_b,metadata)
 values('similar-profile:'||v_a||':'||v_b,'SECURITY','warning','Thông báo an toàn cộng đồng',
  'FUN Profile ghi nhận hai hồ sơ có tên hiển thị tương đồng: @'||coalesce(e.username,'?')||' và @'||coalesce(s.username,'?')||'. Vui lòng kiểm tra kỹ hồ sơ và địa chỉ ví trước khi trao gửi quà yêu thương ạ.',
  'pending_verification',false,v_a,v_b,jsonb_build_object('rule','system_scan','alert_id',a.id,'similar_username',s.username,'existing_username',e.username))
 on conflict(event_key) do nothing;
 update public.username_similarity_alerts set alerted_at=now() where id=v_reg;
 return 1;
end $$;
revoke insert,select,update,delete on public.username_similarity_alerts from anon,authenticated;
