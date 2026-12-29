-- Emergency 2026-12-29: mass profile deletion via public_profiles view.
-- Root cause: Supabase default privileges auto-grant ALL (arwdDxtm) to
-- anon/authenticated on new public tables/views; migrations only added
-- GRANT SELECT and never revoked the auto-granted write privileges.
-- Views run with owner rights (security_invoker off), bypassing table RLS.
-- Tri approved emergency revoke 2026-12-29 14:20 MYT.
BEGIN;

-- 1. All public views: read-only for anon/authenticated (app only SELECTs them)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.admin_profiles_moderation, public.my_profile_moderation,
     public.mystery_box_orders_public, public.pet_arena_public,
     public.pet_shop_orders_public, public.public_light_reputation,
     public.public_live_sessions, public.public_pet_states,
     public.public_profiles, public.public_system_config,
     public.unified_user_light_score, public.v_unified_transactions,
     public.v_unified_transactions_primary
  FROM anon, authenticated;

-- 2. profiles table: no client DELETE/TRUNCATE (no delete policy by design)
REVOKE DELETE, TRUNCATE ON public.profiles FROM anon, authenticated;

-- 3. Every public table/view: TRUNCATE/REFERENCES/TRIGGER are never needed
--    by PostgREST clients; TRUNCATE is not gated by RLS.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','v','m','p')
  LOOP
    EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon, authenticated', r.relname);
  END LOOP;
END $$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261229143000', 'emergency_revoke_excess_grants_profile_delete')
ON CONFLICT (version) DO NOTHING;

COMMIT;
