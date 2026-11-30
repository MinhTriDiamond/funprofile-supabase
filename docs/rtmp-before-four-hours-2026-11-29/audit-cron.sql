-- Read-only: no command/auth headers or secrets are selected.
SELECT jobid, jobname, schedule, active
FROM cron.job
WHERE jobname IN ('live-duration-watchdog-every-1min', 'live-rtmp-grace-watchdog-every-1min');

SELECT d.jobid, d.status, d.start_time, d.end_time
FROM cron.job_run_details d
JOIN cron.job j USING (jobid)
WHERE j.jobname IN ('live-duration-watchdog-every-1min', 'live-rtmp-grace-watchdog-every-1min')
ORDER BY d.start_time DESC LIMIT 20;

SELECT id, status, started_at, source_connected_at, connected_at, auto_end_at,
       cloudflare_video_uid, cloudflare_live_input_id
FROM public.live_sessions
WHERE mode = 'rtmp_obs' AND ended_at IS NULL
  AND status IN ('live', 'source_connected', 'ready_to_go_live', 'disconnect_grace', 'reconnecting', 'ending')
ORDER BY created_at LIMIT 100;
