-- Ái Vân 31/12/2026: many accounts show missing images / wrong usernames.
-- Safe repair only: insert missing profiles, fill blank fields from auth
-- metadata, and apply the latest username_history target only when the
-- current username is blank/invalid or is the recorded old username.
-- Never deletes an account and never overwrites a non-blank correct value.

CREATE TABLE IF NOT EXISTS public.profile_data_repair_audit_20261231 (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stage text NOT NULL,
  auth_users bigint NOT NULL,
  profiles bigint NOT NULL,
  public_profiles bigint NOT NULL,
  missing_profiles bigint NOT NULL,
  blank_username bigint NOT NULL,
  invalid_username bigint NOT NULL,
  blank_avatar bigint NOT NULL,
  blank_cover bigint NOT NULL,
  blank_display_name bigint NOT NULL,
  blank_full_name bigint NOT NULL,
  username_history_rows bigint NOT NULL,
  orphan_username_history bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.profile_data_repair_snapshot(p_stage text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
  INSERT INTO public.profile_data_repair_audit_20261231 (
    stage, auth_users, profiles, public_profiles, missing_profiles,
    blank_username, invalid_username, blank_avatar, blank_cover,
    blank_display_name, blank_full_name, username_history_rows,
    orphan_username_history
  )
  SELECT
    p_stage,
    (SELECT count(*) FROM auth.users),
    (SELECT count(*) FROM public.profiles),
    (SELECT count(*) FROM public.public_profiles),
    (SELECT count(*) FROM auth.users au
      LEFT JOIN public.profiles p ON p.id = au.id WHERE p.id IS NULL),
    (SELECT count(*) FROM public.profiles
      WHERE username IS NULL OR btrim(username) = ''),
    (SELECT count(*) FROM public.profiles
      WHERE username IS NOT NULL AND btrim(username) <> ''
        AND username !~ '^[a-z][a-z0-9_.]{2,29}$'),
    (SELECT count(*) FROM public.profiles
      WHERE avatar_url IS NULL OR btrim(avatar_url) = ''),
    (SELECT count(*) FROM public.profiles
      WHERE cover_url IS NULL OR btrim(cover_url) = ''),
    (SELECT count(*) FROM public.profiles
      WHERE display_name IS NULL OR btrim(display_name) = ''),
    (SELECT count(*) FROM public.profiles
      WHERE full_name IS NULL OR btrim(full_name) = ''),
    (SELECT count(*) FROM public.username_history),
    (SELECT count(*) FROM public.username_history h
      LEFT JOIN auth.users au ON au.id = h.user_id WHERE au.id IS NULL);
$$;

SELECT public.profile_data_repair_snapshot('before');

-- 1) Recreate only profiles that are missing for an existing auth account.
DO $$
DECLARE r record; base text; final text; n int;
BEGIN
  FOR r IN
    SELECT au.id, au.email,
      au.raw_user_meta_data->>'username' AS uname,
      coalesce(nullif(au.raw_user_meta_data->>'full_name',''),
               nullif(au.raw_user_meta_data->>'name','')) AS fname,
      coalesce(nullif(au.raw_user_meta_data->>'display_name',''),
               nullif(au.raw_user_meta_data->>'full_name',''),
               nullif(au.raw_user_meta_data->>'name','')) AS dname,
      coalesce(nullif(au.raw_user_meta_data->>'avatar_url',''),
               nullif(au.raw_user_meta_data->>'picture','')) AS avatar,
      nullif(au.raw_user_meta_data->>'cover_url','') AS cover
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE p.id IS NULL
  LOOP
    base := regexp_replace(lower(trim(coalesce(nullif(r.uname,''),
      split_part(coalesce(r.email,''),'@',1)))), '[^a-z0-9_.]', '', 'g');
    IF length(base) < 3 THEN base := 'user'; END IF;
    IF base !~ '^[a-z]' THEN base := 'u' || base; END IF;
    base := left(base, 25); final := base; n := 0;
    WHILE EXISTS (SELECT 1 FROM public.profiles
                  WHERE lower(username) = lower(final)) LOOP
      n := n + 1;
      final := base || '_' || substr(md5(r.id::text || n::text), 1, 4);
    END LOOP;
    INSERT INTO public.profiles
      (id, username, username_normalized, full_name, display_name,
       avatar_url, cover_url, email)
    VALUES
      (r.id, final, lower(final), coalesce(r.fname,''),
       coalesce(r.dname,''), coalesce(r.avatar,''), coalesce(r.cover,''),
       lower(r.email))
    ON CONFLICT (id) DO NOTHING;
  END LOOP;
END $$;

-- 2) Fill blank image/name fields from auth metadata only.
UPDATE public.profiles p
SET
  avatar_url = CASE
    WHEN (p.avatar_url IS NULL OR btrim(p.avatar_url) = '')
      THEN coalesce(nullif(au.raw_user_meta_data->>'avatar_url',''),
                    nullif(au.raw_user_meta_data->>'picture',''),
                    p.avatar_url)
    ELSE p.avatar_url END,
  cover_url = CASE
    WHEN (p.cover_url IS NULL OR btrim(p.cover_url) = '')
      THEN coalesce(nullif(au.raw_user_meta_data->>'cover_url',''),
                    p.cover_url)
    ELSE p.cover_url END,
  full_name = CASE
    WHEN (p.full_name IS NULL OR btrim(p.full_name) = '')
      THEN coalesce(nullif(au.raw_user_meta_data->>'full_name',''),
                    nullif(au.raw_user_meta_data->>'name',''),
                    p.full_name)
    ELSE p.full_name END,
  display_name = CASE
    WHEN (p.display_name IS NULL OR btrim(p.display_name) = '')
      THEN coalesce(nullif(au.raw_user_meta_data->>'display_name',''),
                    nullif(au.raw_user_meta_data->>'full_name',''),
                    nullif(au.raw_user_meta_data->>'name',''),
                    p.display_name)
    ELSE p.display_name END
FROM auth.users au
WHERE au.id = p.id
  AND (
    ((p.avatar_url IS NULL OR btrim(p.avatar_url) = '') AND
      coalesce(nullif(au.raw_user_meta_data->>'avatar_url',''),
               nullif(au.raw_user_meta_data->>'picture','')) IS NOT NULL)
    OR ((p.cover_url IS NULL OR btrim(p.cover_url) = '') AND
      nullif(au.raw_user_meta_data->>'cover_url','') IS NOT NULL)
    OR ((p.full_name IS NULL OR btrim(p.full_name) = '') AND
      coalesce(nullif(au.raw_user_meta_data->>'full_name',''),
               nullif(au.raw_user_meta_data->>'name','')) IS NOT NULL)
    OR ((p.display_name IS NULL OR btrim(p.display_name) = '') AND
      coalesce(nullif(au.raw_user_meta_data->>'display_name',''),
               nullif(au.raw_user_meta_data->>'full_name',''),
               nullif(au.raw_user_meta_data->>'name','')) IS NOT NULL)
  );

-- 3) Apply latest username_history target only for blank/invalid current
-- usernames, or when current username is exactly the recorded old name.
-- Skip targets already held by another profile (collision needs review).
WITH latest AS (
  SELECT DISTINCT ON (h.user_id)
    h.user_id, h.old_username, lower(btrim(h.new_username)) AS new_username
  FROM public.username_history h
  WHERE h.new_username IS NOT NULL AND btrim(h.new_username) <> ''
  ORDER BY h.user_id, h.created_at DESC NULLS LAST, h.id DESC
), eligible AS (
  SELECT p.id, l.new_username
  FROM public.profiles p
  JOIN latest l ON l.user_id = p.id
  WHERE l.new_username ~ '^[a-z][a-z0-9_.]{2,29}$'
    AND lower(coalesce(p.username,'')) <> l.new_username
    AND (
      p.username IS NULL OR btrim(p.username) = ''
      OR p.username !~ '^[a-z][a-z0-9_.]{2,29}$'
      OR lower(p.username) = lower(l.old_username)
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles other
      WHERE other.id <> p.id AND lower(other.username) = l.new_username
    )
)
UPDATE public.profiles p
SET username = e.new_username,
    username_normalized = lower(e.new_username)
FROM eligible e
WHERE e.id = p.id;

-- 4) Keep normalized username in sync without changing the username itself.
UPDATE public.profiles
SET username_normalized = lower(username)
WHERE username IS NOT NULL AND btrim(username) <> ''
  AND coalesce(username_normalized,'') <> lower(username);

SELECT public.profile_data_repair_snapshot('after');

ALTER TABLE public.profile_data_repair_audit_20261231 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON FUNCTION public.profile_data_repair_snapshot(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.profile_data_repair_audit_20261231 FROM PUBLIC, anon, authenticated;
