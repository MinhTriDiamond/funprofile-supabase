-- Rollback: replay GA-only published/pending to legacy notifications once, restore fanout, flags off. No deletion.
insert into public.notifications(user_id,actor_id,type,metadata)
select p.id,a.pair_b,'impersonation_alert',jsonb_build_object('mode','single','rule',a.metadata->>'rule','similar',jsonb_build_object('id',a.pair_b,'username',a.metadata->>'similar_username'),'existing',jsonb_build_object('id',a.pair_a,'username',a.metadata->>'existing_username'),'replayed_from_global_announcement',a.id)
from public.global_announcements a cross join public.profiles p
where a.status in ('pending_verification','verified','published')
 and not exists(select 1 from public.legacy_announcement_mapping m where m.event_key=a.event_key and m.reconciliation_status in ('backfilled_history','replayed'));
insert into public.legacy_announcement_mapping(event_key,announcement_id,reconciliation_status,backfilled_at)
select event_key,id,'replayed',now() from public.global_announcements where status in ('pending_verification','verified','published')
on conflict(event_key) do update set reconciliation_status='replayed',backfilled_at=now() where public.legacy_announcement_mapping.reconciliation_status<>'backfilled_history';
update public.global_announcement_flags set enabled=false,updated_at=now();
-- Restore original fanout function (from production definition 2026-12-30).
CREATE OR REPLACE FUNCTION public.broadcast_username_similarity_alert(p_similar uuid, p_existing uuid, p_rule text, p_note text DEFAULT NULL::text)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_a uuid:=least(p_similar,p_existing); v_b uuid:=greatest(p_similar,p_existing); v_reg_id uuid; v_meta jsonb; v_count integer; v_alerted boolean; s record; e record;
BEGIN
 INSERT INTO public.username_similarity_alerts(user_a,user_b,rule) VALUES(v_a,v_b,p_rule) ON CONFLICT(user_a,user_b) DO NOTHING RETURNING id INTO v_reg_id;
 IF v_reg_id IS NULL THEN SELECT id,(alerted_at IS NOT NULL) INTO v_reg_id,v_alerted FROM public.username_similarity_alerts WHERE user_a=v_a AND user_b=v_b; IF v_alerted THEN RETURN 0; END IF; END IF;
 SELECT id,username,created_at INTO s FROM public.profiles WHERE id=p_similar;
 SELECT id,username,created_at INTO e FROM public.profiles WHERE id=p_existing;
 v_meta:=jsonb_build_object('mode','single','rule',p_rule,'note',p_note,'similar',jsonb_build_object('id',s.id,'username',s.username,'created_at',s.created_at),'existing',jsonb_build_object('id',e.id,'username',e.username,'created_at',e.created_at));
 INSERT INTO public.notifications(user_id,actor_id,type,metadata) SELECT p.id,p_similar,'impersonation_alert',v_meta FROM public.profiles p;
 GET DIAGNOSTICS v_count=ROW_COUNT;
 UPDATE public.username_similarity_alerts SET alerted_at=now() WHERE id=v_reg_id;
 RETURN v_count;
END $function$;
CREATE OR REPLACE FUNCTION public.broadcast_impersonation_alert_row(p_alert_id uuid)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a record; v_a uuid; v_b uuid; v_reg_id uuid; v_alerted boolean; v_meta jsonb; v_count integer; s record; e record;
BEGIN
 SELECT * INTO a FROM public.impersonation_alerts WHERE id=p_alert_id; IF NOT FOUND THEN RETURN 0; END IF;
 v_a:=least(a.suspect_user_id,a.victim_user_id); v_b:=greatest(a.suspect_user_id,a.victim_user_id);
 INSERT INTO public.username_similarity_alerts(user_a,user_b,rule,detected_via) VALUES(v_a,v_b,'system_scan','system') ON CONFLICT(user_a,user_b) DO NOTHING RETURNING id INTO v_reg_id;
 IF v_reg_id IS NULL THEN SELECT id,(alerted_at IS NOT NULL) INTO v_reg_id,v_alerted FROM public.username_similarity_alerts WHERE user_a=v_a AND user_b=v_b; IF v_alerted THEN RETURN 0; END IF; END IF;
 SELECT id,username,created_at INTO s FROM public.profiles WHERE id=a.suspect_user_id;
 SELECT id,username,created_at INTO e FROM public.profiles WHERE id=a.victim_user_id;
 v_meta:=jsonb_build_object('mode','single','source','system_scan','alert_id',a.id,'name_similarity',a.name_similarity,'avatar_similarity',a.avatar_similarity,'overall_score',a.overall_score,'similar',jsonb_build_object('id',s.id,'username',s.username,'created_at',s.created_at),'existing',jsonb_build_object('id',e.id,'username',e.username,'created_at',e.created_at));
 INSERT INTO public.notifications(user_id,actor_id,type,metadata) SELECT p.id,a.suspect_user_id,'impersonation_alert',v_meta FROM public.profiles p;
 GET DIAGNOSTICS v_count=ROW_COUNT;
 UPDATE public.username_similarity_alerts SET alerted_at=now() WHERE id=v_reg_id;
 RETURN v_count;
END $function$;
