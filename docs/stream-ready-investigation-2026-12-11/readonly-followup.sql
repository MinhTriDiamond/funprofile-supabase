SELECT jsonb_build_object(
'observed_at',now(),
'retention_totals',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT last_result,count(*) AS count FROM public.unpublished_recording_retention GROUP BY last_result) x),
'recent_deletions',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT stream_uid,first_ready_at,deleted_at,delete_http_status,snapshot->>'duration' AS duration FROM public.unpublished_recording_retention WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 15) x),
'archive_in_progress',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT id,stream_uid,created_at,updated_at,status,archive_status,archive_phase,archive_attempts,archive_next_retry_at,archive_lease_until,mp4_total_bytes,multipart_bytes_done,multipart_parts_done,multipart_total_parts,r2_object_key,r2_video_url,r2_verified_at,replay_post_id,archive_error FROM public.live_replays WHERE stream_uid IN ('1589538fc89a1d3fe26dcf9e5fffa28d','14cccf46893603352715851a13f124be')) x),
'posts',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT id,created_at,updated_at,deleted_at,visibility,video_url,replay_status,replay_ready,playback_provider,processing_message FROM public.posts WHERE id IN ('fe95437f-ada8-4c13-99af-6a0adcfb16fd','d94120ad-1010-443c-a5ed-24860f7cba5e')) x),
'recent_successes',(SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT id,stream_uid,archive_status,archive_phase,r2_video_url,r2_verified_at,stream_deleted_at,replay_post_id FROM public.live_replays WHERE stream_deleted_at >= '2026-12-08T00:00:00Z' AND r2_video_url IS NOT NULL ORDER BY stream_deleted_at DESC LIMIT 3) x)
) AS audit;
