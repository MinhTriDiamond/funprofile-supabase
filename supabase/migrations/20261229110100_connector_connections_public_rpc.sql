-- Connector Hall bugfix (29/12/2026): many connections rendered as "User"
-- with only the first gift, because RLS on profiles/donations hides about
-- half the rows from anon/authenticated readers (verified: @angelaivan
-- 28 confirmed links, public_profiles returned 14, donations 14 recipients).
-- This SECURITY DEFINER RPC returns exactly what the public Connector Hall
-- already intends to show: confirmed links, the connected user's public
-- identity fields, growth events, and aggregated confirmed gifts the
-- Connector gave that user. No rule/score/data changes.
-- Ái Vân 29/12/2026: only real users are returned — missing username is a
-- data bug (duyenle is real), backfilled from migration_gap_signups;
-- LoveHUB/Love House/Sinh Hoạt/ví tổng/ví tiêu dùng/ví quỹ house-wallet
-- accounts excluded system-wide, and first gifts under 3.000 CAMLY do
-- not count as users.
CREATE OR REPLACE FUNCTION public.get_connector_connections(p_connector_id uuid)
RETURNS TABLE (
  id uuid,
  new_user_id uuid,
  tx_hash text,
  token_symbol text,
  amount numeric,
  matched_at timestamptz,
  status text,
  username text,
  display_name text,
  full_name text,
  avatar_url text,
  growth_events jsonb,
  gifts jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    l.id,
    l.new_user_id,
    l.tx_hash,
    l.token_symbol,
    l.amount,
    l.matched_at,
    l.status,
    coalesce(p.username, m.username),
    p.display_name,
    p.full_name,
    p.avatar_url,
    COALESCE(ge.events, '[]'::jsonb),
    COALESCE(g.gifts, '{}'::jsonb)
  FROM public.connector_links l
  LEFT JOIN public.profiles p ON p.id = l.new_user_id
  LEFT JOIN public.migration_gap_signups m ON m.user_id = l.new_user_id
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object(
      'milestone', e.milestone,
      'score_delta', e.score_delta,
      'awarded_at', e.awarded_at
    ) ORDER BY e.awarded_at) AS events
    FROM public.connector_growth_events e
    WHERE e.link_id = l.id
  ) ge ON true
  LEFT JOIN LATERAL (
    SELECT jsonb_object_agg(t.token_symbol, t.total) AS gifts
    FROM (
      SELECT token_symbol, sum(amount) AS total FROM (
        SELECT DISTINCT ON (coalesce(nullif(tx_hash,''), gen_random_uuid()::text), token_symbol)
          token_symbol, amount FROM (
          SELECT upper(d.token_symbol) AS token_symbol, d.amount::numeric AS amount, d.tx_hash
          FROM public.donations d
          WHERE d.sender_id = l.connector_user_id
            AND (d.recipient_id = l.new_user_id
              OR (m.wallet_address IS NOT NULL AND lower(coalesce(d.recipient_address,'')) = lower(m.wallet_address)))
            AND d.status = 'confirmed'
            AND coalesce(d.confirmed_at, d.created_at) BETWEEN l.matched_at - interval '48 hours' AND l.matched_at + interval '48 hours'
          UNION ALL
          -- External-wallet gifts (duyenle): only in transactions, paired
          -- donation_sent row for connector shares tx_hash.
          SELECT upper(t.token_symbol), t.amount::numeric, t.tx_hash
          FROM public.transactions t
          WHERE t.user_id = l.new_user_id AND t.status = 'confirmed'
            AND t.created_at BETWEEN l.matched_at - interval '48 hours' AND l.matched_at + interval '48 hours'
            AND EXISTS (SELECT 1 FROM public.transactions s
              WHERE s.tx_hash = t.tx_hash AND s.user_id = l.connector_user_id)
        ) u ORDER BY coalesce(nullif(tx_hash,''), gen_random_uuid()::text), token_symbol, amount DESC
      ) dedup GROUP BY token_symbol
    ) t
  ) g ON true
  WHERE l.connector_user_id = p_connector_id
    AND l.status = 'confirmed'
    AND NOT (
      regexp_replace(lower(coalesce(p.username, m.username, '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
      OR regexp_replace(lower(coalesce(p.display_name, '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
      OR regexp_replace(lower(coalesce(p.full_name, '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
    )
    AND NOT (upper(coalesce(l.token_symbol, '')) = 'CAMLY' AND l.amount < 3000)
  ORDER BY l.matched_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_connector_connections(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_connector_connections(uuid) TO anon, authenticated;
