-- Default OFF. Only service-role operators/cron may inspect or mutate these records.
CREATE TABLE public.unpublished_recording_retention_control (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false,
 delete_enabled boolean NOT NULL DEFAULT false, cursor_id uuid, lease_token uuid, lease_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.unpublished_recording_retention_control TO authenticated;
GRANT ALL ON public.unpublished_recording_retention_control TO service_role;
ALTER TABLE public.unpublished_recording_retention_control ENABLE ROW LEVEL SECURITY;
-- No authenticated policies: operator-only; service_role bypasses RLS.
INSERT INTO public.unpublished_recording_retention_control(id) VALUES(true);
CREATE TABLE public.unpublished_recording_retention (
 stream_uid text PRIMARY KEY CHECK(stream_uid ~ '^[a-f0-9]{32}$'), account_id text NOT NULL,
 config_id uuid NOT NULL, owner_id uuid NOT NULL, input_id text NOT NULL,
 fingerprint text NOT NULL, snapshot jsonb NOT NULL,
 first_ready_at timestamptz NOT NULL DEFAULT now(), last_checked_at timestamptz NOT NULL DEFAULT now(),
 delete_started_at timestamptz, deleted_at timestamptz, delete_http_status integer, last_result text NOT NULL DEFAULT 'observing'
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.unpublished_recording_retention TO authenticated;
GRANT ALL ON public.unpublished_recording_retention TO service_role;
ALTER TABLE public.unpublished_recording_retention ENABLE ROW LEVEL SECURITY;
-- No authenticated policies; metadata-only deletion audit remains service-only.
CREATE FUNCTION public.claim_unpublished_retention_run(p_token uuid) RETURNS boolean
LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$
 WITH claimed AS (UPDATE public.unpublished_recording_retention_control
 SET lease_token=p_token,lease_until=now()+interval '4 minutes',updated_at=now()
 WHERE id AND enabled AND (lease_until IS NULL OR lease_until<now()) RETURNING id)
 SELECT EXISTS(SELECT 1 FROM claimed);
$$;
CREATE FUNCTION public.unpublished_recording_is_referenced(p_uid text,p_input text,p_created timestamptz,p_finished timestamptz) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public SET statement_timeout='20s' AS $$
DECLARE pattern text;
BEGIN
 IF p_uid !~ '^[a-f0-9]{32}$' OR p_input !~ '^[a-f0-9]{32}$' OR p_created IS NULL OR p_finished IS NULL THEN RAISE EXCEPTION 'Invalid recording probe'; END IF;
 pattern:='%'||p_uid||'%';
 RETURN public.has_post_video_stream_references(p_uid,'00000000-0000-0000-0000-000000000000'::uuid)
 OR EXISTS(SELECT 1 FROM public.creator_library WHERE r2_video_url LIKE pattern OR r2_object_key LIKE pattern OR thumbnail_url LIKE pattern)
 OR EXISTS(SELECT 1 FROM public.live_replays WHERE last_cf_response::text LIKE pattern OR cloudflare_mp4_download_url LIKE pattern)
 OR EXISTS(SELECT 1 FROM public.live_sessions WHERE recording_files::text LIKE pattern OR cloudflare_mp4_download_url LIKE pattern
   OR ((cloudflare_live_input_id=p_input OR cloudflare_input_id=p_input) AND (
     ended_at IS NULL OR status IN ('live','source_connected','ready_to_go_live','disconnect_grace','reconnecting','processing','processing_replay')
     OR (created_at <= p_finished + interval '5 minutes' AND ended_at >= p_created - interval '5 minutes'
         AND (post_id IS NOT NULL OR live_post_id IS NOT NULL OR replay_post_id IS NOT NULL OR go_live_clicked_at IS NOT NULL))
   )));
END $$;
REVOKE ALL ON FUNCTION public.claim_unpublished_retention_run(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.unpublished_recording_is_referenced(text,text,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_unpublished_retention_run(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.unpublished_recording_is_referenced(text,text,timestamptz,timestamptz) TO service_role;

-- Serialize retirement with new UID references. Never allow a deleted source to be relinked.
CREATE FUNCTION public.guard_retired_unpublished_recording() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid text;
BEGIN
 FOR uid IN SELECT DISTINCT m[1] FROM regexp_matches(to_jsonb(NEW)::text,'[a-f0-9]{32}','g') m ORDER BY 1 LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended('unpublished-retirement:'||uid,0));
  IF EXISTS(SELECT 1 FROM public.unpublished_recording_retention WHERE stream_uid=uid AND delete_started_at IS NOT NULL) THEN
   RAISE EXCEPTION 'Stream recording retired; use a retained archive instead' USING ERRCODE='23514';
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_retired_unpublished_recording() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['posts','post_attachments','comments','profiles','live_sessions','live_replays','post_video_processing_jobs','creator_library'] LOOP
  EXECUTE format('CREATE TRIGGER guard_retired_unpublished_recording BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.guard_retired_unpublished_recording()',tab);
 END LOOP;
END $$;
CREATE FUNCTION public.arm_unpublished_recording_delete(p_uid text,p_token uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public SET statement_timeout='25s' AS $$
DECLARE item public.unpublished_recording_retention;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('unpublished-retirement:'||p_uid,0));
 SELECT * INTO item FROM public.unpublished_recording_retention WHERE stream_uid=p_uid FOR UPDATE;
 IF NOT FOUND OR item.deleted_at IS NOT NULL OR item.first_ready_at>now()-interval '24 hours'
 OR NOT EXISTS(SELECT 1 FROM public.unpublished_recording_retention_control WHERE id AND enabled AND delete_enabled AND lease_token=p_token AND lease_until>now())
 OR NOT EXISTS(SELECT 1 FROM public.rtmp_stream_configs WHERE id=item.config_id AND user_id=item.owner_id AND cloudflare_live_input_id=item.input_id AND deleted_at IS NULL)
 OR public.unpublished_recording_is_referenced(item.stream_uid,item.input_id,(item.snapshot->>'created')::timestamptz,(item.snapshot->>'modified')::timestamptz)
 THEN RETURN false; END IF;
 UPDATE public.unpublished_recording_retention SET delete_started_at=now(),last_result='delete_armed' WHERE stream_uid=p_uid;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.arm_unpublished_recording_delete(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arm_unpublished_recording_delete(text,uuid) TO service_role;
