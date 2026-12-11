-- Read-only. No job invocation, cron command, credentials, or Stream/R2 mutation.
WITH targets(uid) AS (VALUES
('1589538fc89a1d3fe26dcf9e5fffa28d'),('8c65b890391e191990cff14bbc937e32'),
('059b201aebab0f2cb6ed22538cb82983'),('c4bde9dc3664814b7b614ed229386144'),
('f763c6d1bef6353d9a9479307ae90f03'),('fc1abd929a839826721d4b3cb3982234'),
('7f89459ecc124ba9c96e2081ab960395'),('408e2686e666e56faf7eeb4e17dda120'))
SELECT jsonb_build_object(
'observed_at',now(),
'by_uid',(SELECT jsonb_agg(jsonb_build_object('uid',t.uid,
 'sessions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'status',s.status,'created_at',s.created_at,'ended_at',s.ended_at,'input',s.cloudflare_live_input_id,'go_live_clicked_at',s.go_live_clicked_at,'post_id',s.post_id,'live_post_id',s.live_post_id,'replay_post_id',s.replay_post_id,'archive_status',s.archive_status,'archive_error',s.archive_error,'has_r2',s.r2_video_url IS NOT NULL,'stream_deleted_at',s.stream_deleted_at)), '[]'::jsonb) FROM public.live_sessions s WHERE s.cloudflare_video_uid=t.uid),
 'replays',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'session_id',r.live_session_id,'status',r.status,'archive_status',r.archive_status,'phase',r.archive_phase,'attempts',r.archive_attempts,'error',r.archive_error,'next_retry',r.archive_next_retry_at,'has_r2',r.r2_video_url IS NOT NULL,'r2_url',r.r2_video_url,'post_id',r.replay_post_id,'r2_verified_at',r.r2_verified_at,'stream_deleted_at',r.stream_deleted_at)),'[]'::jsonb) FROM public.live_replays r WHERE r.stream_uid=t.uid OR r.cloudflare_video_uid=t.uid),
 'retention',(SELECT coalesce(jsonb_agg(jsonb_build_object('account_id',u.account_id,'input_id',u.input_id,'config_id',u.config_id,'first_ready_at',u.first_ready_at,'last_checked_at',u.last_checked_at,'delete_started_at',u.delete_started_at,'deleted_at',u.deleted_at,'delete_http_status',u.delete_http_status,'last_result',u.last_result,'snapshot',u.snapshot)),'[]'::jsonb) FROM public.unpublished_recording_retention u WHERE u.stream_uid=t.uid)
 )) FROM targets t),
'retention_control',(SELECT jsonb_build_object('enabled',enabled,'delete_enabled',delete_enabled,'lease_until',lease_until,'updated_at',updated_at) FROM public.unpublished_recording_retention_control WHERE id),
'recent_rtmp',(SELECT jsonb_agg(to_jsonb(x)) FROM (
 SELECT s.id,s.cloudflare_video_uid,s.cloudflare_live_input_id,s.created_at,s.source_connected_at,s.go_live_clicked_at,s.ended_at,s.status,s.privacy,s.end_reason,s.post_id,s.live_post_id,s.replay_post_id,s.archive_status,s.archive_error,s.r2_video_url IS NOT NULL AS has_r2
 FROM public.live_sessions s WHERE s.mode='rtmp_obs' AND s.created_at >= '2026-12-08T00:00:00Z' ORDER BY s.created_at DESC LIMIT 40
 ) x)
) AS audit;
