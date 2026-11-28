\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE anon;
CREATE TABLE public.posts(video_url text,media_urls jsonb,metadata jsonb);
CREATE TABLE public.post_attachments(file_url text);
CREATE TABLE public.comments(video_url text);
CREATE TABLE public.profiles(cover_url text);
CREATE TABLE public.live_sessions(cloudflare_video_uid text,hls_url text,playback_url text,recording_files jsonb,cloudflare_mp4_download_url text,cloudflare_live_input_id text,cloudflare_input_id text,ended_at timestamptz,status text,created_at timestamptz,post_id uuid,live_post_id uuid,replay_post_id uuid,go_live_clicked_at timestamptz);
CREATE TABLE public.live_replays(stream_uid text,cloudflare_video_uid text,playback_hls text,playback_dash text,playback_mp4 text,cloudflare_playback_url text,last_cf_response jsonb,cloudflare_mp4_download_url text);
CREATE TABLE public.post_video_processing_jobs(id uuid,stream_uid text);
CREATE TABLE public.creator_library(r2_video_url text,r2_object_key text,thumbnail_url text);
CREATE TABLE public.rtmp_stream_configs(id uuid,user_id uuid,cloudflare_live_input_id text,deleted_at timestamptz);
\ir ../../supabase/migrations/20261125050000_post_video_reference_probe.sql
\ir ../../supabase/migrations/20261129000100_unpublished_recording_retention.sql
DO $$ DECLARE u text:=repeat('a',32); i text:=repeat('b',32); lease uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid(); BEGIN
 IF claim_unpublished_retention_run(lease) THEN RAISE EXCEPTION 'disabled claimed'; END IF;
 UPDATE unpublished_recording_retention_control SET enabled=true;
 IF NOT claim_unpublished_retention_run(lease) OR claim_unpublished_retention_run(gen_random_uuid()) THEN RAISE EXCEPTION 'lease isolation'; END IF;
 INSERT INTO rtmp_stream_configs VALUES(c,owner_id,i,NULL);
 INSERT INTO unpublished_recording_retention(stream_uid,account_id,config_id,owner_id,input_id,fingerprint,snapshot)
 VALUES(u,'account',c,owner_id,i,'fingerprint',jsonb_build_object('created',now()-interval '2 days','modified',now()-interval '1 day'));
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'delete OFF'; END IF;
 UPDATE unpublished_recording_retention_control SET delete_enabled=true;
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'before24h'; END IF;
 UPDATE unpublished_recording_retention SET first_ready_at=now()-interval '25 hours';
 INSERT INTO posts(metadata) VALUES(jsonb_build_object('nested',u));
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'post reference ignored'; END IF;
 DELETE FROM posts;
 INSERT INTO creator_library(r2_object_key) VALUES('stream-recordings/owner/'||u||'.mp4');
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'library ignored'; END IF;
 DELETE FROM creator_library;
 INSERT INTO post_video_processing_jobs VALUES(gen_random_uuid(),u);
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'job ignored'; END IF;
 DELETE FROM post_video_processing_jobs;
 INSERT INTO live_sessions(cloudflare_live_input_id,status,created_at) VALUES(i,'waiting_for_obs',now());
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'active input session ignored'; END IF;
 DELETE FROM live_sessions;
 IF arm_unpublished_recording_delete(u,gen_random_uuid()) THEN RAISE EXCEPTION 'stale lease'; END IF;
 IF NOT arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'eligible arm failed'; END IF;
 BEGIN INSERT INTO comments(video_url) VALUES('https://videodelivery.net/'||u); RAISE EXCEPTION 'relinked retired UID'; EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO comments(video_url) VALUES('https://example.com/ordinary.mp4');
 UPDATE unpublished_recording_retention SET deleted_at=now();
 IF arm_unpublished_recording_delete(u,lease) THEN RAISE EXCEPTION 'deleted rearmed'; END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.unpublished_recording_retention) OR EXISTS(SELECT 1 FROM public.unpublished_recording_retention_control) THEN RAISE EXCEPTION 'RLS leak'; END IF;
 BEGIN PERFORM public.claim_unpublished_retention_run(gen_random_uuid());RAISE EXCEPTION 'authenticated claim';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
ROLLBACK;
\echo 'retention OFF/24h/references/jobs/lease/tombstone/RLS passed'
