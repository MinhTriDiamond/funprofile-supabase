-- Audit after 2026-12-29 mass profile deletion.
-- 1) Gift memo: snapshot memo from posts.gift_message / donations.message by tx_hash.
UPDATE public.unified_transactions_snapshot s
SET memo = src.message
FROM (
  SELECT lower(tx_hash) AS h, max(gift_message) AS message
  FROM public.posts
  WHERE tx_hash IS NOT NULL AND tx_hash <> '' AND gift_message IS NOT NULL AND gift_message <> ''
  GROUP BY lower(tx_hash)
) src
WHERE (s.memo IS NULL OR s.memo = '') AND lower(s.tx_hash) = src.h;

UPDATE public.unified_transactions_snapshot s
SET memo = src.message
FROM (
  SELECT lower(tx_hash) AS h, max(message) AS message
  FROM public.donations
  WHERE tx_hash IS NOT NULL AND tx_hash <> '' AND message IS NOT NULL AND message <> ''
  GROUP BY lower(tx_hash)
) src
WHERE (s.memo IS NULL OR s.memo = '') AND lower(s.tx_hash) = src.h;

-- 2) Deleting a profile must not cascade-delete posts/friendships again.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname, conrelid::regclass AS tbl
    FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.profiles'::regclass
      AND conrelid IN ('public.posts'::regclass, 'public.friendships'::regclass)
      AND confdeltype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
  END LOOP;
END $$;
-- Re-add as RESTRICT where columns exist (posts.user_id, friendships user/friend ids if present).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='posts' AND column_name='user_id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='posts_user_id_profiles_fk') THEN
    ALTER TABLE public.posts ADD CONSTRAINT posts_user_id_profiles_fk
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
  END IF;
END $$;

-- 3) Block profile deletion via PostgREST (repo sync of production trigger).
CREATE OR REPLACE FUNCTION public.block_profile_delete_postgrest()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF current_setting('application_name', true) LIKE 'PostgREST%' THEN
    RAISE EXCEPTION 'Profile deletion via PostgREST is blocked' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END; $fn$;
DROP TRIGGER IF EXISTS trg_block_profile_delete_postgrest ON public.profiles;
CREATE TRIGGER trg_block_profile_delete_postgrest
BEFORE DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.block_profile_delete_postgrest();
