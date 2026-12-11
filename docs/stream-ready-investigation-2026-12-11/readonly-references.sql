WITH targets(uid) AS (VALUES ('059b201aebab0f2cb6ed22538cb82983'),('c4bde9dc3664814b7b614ed229386144'),('fc1abd929a839826721d4b3cb3982234'),('7f89459ecc124ba9c96e2081ab960395'),('f763c6d1bef6353d9a9479307ae90f03'))
SELECT jsonb_build_object(
'observed_at',now(),
'references',(SELECT jsonb_agg(jsonb_build_object('uid',t.uid,
'sessions',(SELECT count(*) FROM public.live_sessions WHERE cloudflare_video_uid=t.uid OR hls_url LIKE '%'||t.uid||'%' OR playback_url LIKE '%'||t.uid||'%'),
'replays',(SELECT count(*) FROM public.live_replays WHERE stream_uid=t.uid OR cloudflare_video_uid=t.uid OR playback_hls LIKE '%'||t.uid||'%' OR playback_mp4 LIKE '%'||t.uid||'%'),
'posts',(SELECT count(*) FROM public.posts WHERE video_url LIKE '%'||t.uid||'%' OR media_urls::text LIKE '%'||t.uid||'%' OR metadata::text LIKE '%'||t.uid||'%'),
'library',(SELECT count(*) FROM public.creator_library WHERE r2_video_url LIKE '%'||t.uid||'%' OR r2_object_key LIKE '%'||t.uid||'%' OR thumbnail_url LIKE '%'||t.uid||'%')
)) FROM targets t),
'input_sessions',(SELECT jsonb_agg(to_jsonb(x)) FROM (
SELECT id,status,created_at,source_connected_at,go_live_clicked_at,ended_at,cloudflare_video_uid,post_id,live_post_id,archive_status
FROM public.live_sessions WHERE cloudflare_live_input_id='42a132614bb80104397c470469dad7b9' AND created_at BETWEEN '2026-12-10T02:45:00Z' AND '2026-12-10T04:30:00Z' ORDER BY created_at LIMIT 15) x),
'current_replay',(SELECT jsonb_build_object('status',status,'archive_status',archive_status,'phase',archive_phase,'updated_at',updated_at,'r2_url',r2_video_url,'r2_verified_at',r2_verified_at,'posted_at',posted_at,'stream_deleted_at',stream_deleted_at,'error',archive_error) FROM public.live_replays WHERE id='90eb6f4a-3a02-47fe-b375-f98bd5505d7f'),
'deleted_post_cleanup',(SELECT jsonb_build_object('deleted_at',deleted_at,'cleanup',metadata->'cleanup') FROM public.posts WHERE id='d94120ad-1010-443c-a5ed-24860f7cba5e')
) AS audit;
