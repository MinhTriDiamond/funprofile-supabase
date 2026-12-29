-- 30/12/2026: Connector gifts complete for all users + avatar/name fallback.
-- Production RPC read token_transactions and missed USDT/BNB (nguyenductung, duyenle).
-- Canonical: donations + paired transactions + gift posts, dedup tx_hash+token max.
DROP FUNCTION IF EXISTS public.get_connector_connections(uuid);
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
  profile_username text,
  display_name text,
  full_name text,
  avatar_url text,
  growth_events jsonb,
  gifts jsonb,
  gift_memo text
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
    coalesce(nullif(au.raw_user_meta_data->>'username',''), m.username, p.username),
    p.username,
    case when p.display_name is null or p.display_name='' or p.display_name=p.username
      then coalesce(nullif(p.full_name,''), nullif(au.raw_user_meta_data->>'full_name',''), nullif(au.raw_user_meta_data->>'name',''), nullif(au.raw_user_meta_data->>'username',''), m.username, p.display_name)
      else p.display_name end,
    coalesce(nullif(p.full_name,''), nullif(au.raw_user_meta_data->>'full_name','')),
    coalesce(nullif(p.avatar_url,''), nullif(au.raw_user_meta_data->>'avatar_url',''), nullif(au.raw_user_meta_data->>'picture','')),
    COALESCE(ge.events, '[]'::jsonb),
    COALESCE(g.gifts, '{}'::jsonb),
    gm.gift_memo
  FROM public.connector_links l
  LEFT JOIN public.profiles p ON p.id = l.new_user_id
  LEFT JOIN public.migration_gap_signups m ON m.user_id = l.new_user_id
  LEFT JOIN auth.users au ON au.id = l.new_user_id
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
          UNION ALL
          SELECT upper(pst.gift_token), pst.gift_amount::numeric, pst.tx_hash
          FROM public.posts pst
          WHERE pst.gift_sender_id = l.connector_user_id
            AND pst.gift_recipient_id = l.new_user_id
            AND pst.gift_token IS NOT NULL AND pst.gift_amount ~ '^[0-9]+(\.[0-9]+)?$'
            AND pst.created_at BETWEEN l.matched_at - interval '48 hours' AND l.matched_at + interval '48 hours'
        ) u ORDER BY coalesce(nullif(tx_hash,''), gen_random_uuid()::text), token_symbol, amount DESC
      ) dedup GROUP BY token_symbol
    ) t
  ) g ON true
  LEFT JOIN LATERAL (
    SELECT string_agg(DISTINCT memo, ' • ') AS gift_memo FROM (
      SELECT nullif(btrim(d.message), '') AS memo
      FROM public.donations d
      WHERE d.sender_id = l.connector_user_id
        AND (d.recipient_id = l.new_user_id
          OR (m.wallet_address IS NOT NULL AND lower(coalesce(d.recipient_address,'')) = lower(m.wallet_address)))
        AND d.status = 'confirmed'
        AND coalesce(d.confirmed_at, d.created_at) BETWEEN l.matched_at - interval '48 hours' AND l.matched_at + interval '48 hours'
      UNION
      SELECT nullif(btrim(pst.gift_message), '')
      FROM public.posts pst
      WHERE pst.gift_sender_id = l.connector_user_id
        AND pst.gift_recipient_id = l.new_user_id
        AND pst.created_at BETWEEN l.matched_at - interval '48 hours' AND l.matched_at + interval '48 hours'
    ) mm WHERE memo IS NOT NULL
  ) gm ON true
  WHERE l.connector_user_id = p_connector_id
    AND l.status = 'confirmed'
    AND NOT (
      regexp_replace(lower(coalesce(p.username, m.username, au.raw_user_meta_data->>'username', '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
      OR regexp_replace(lower(coalesce(p.display_name, '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
      OR regexp_replace(lower(coalesce(p.full_name, '')), '[^a-z0-9]', '', 'g')
        ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)'
    )
    AND (
      upper(coalesce(l.token_symbol, '')) = 'LOVE'
      OR (
        coalesce((g.gifts->>'CAMLY')::numeric, case when upper(coalesce(l.token_symbol,''))='CAMLY' then l.amount else 0 end) > 0
        AND (
          coalesce((g.gifts->>'CAMLY')::numeric, case when upper(coalesce(l.token_symbol,''))='CAMLY' then l.amount else 0 end) >= 10000
          OR EXISTS (SELECT 1 FROM jsonb_each_text(coalesce(g.gifts,'{}'::jsonb)) e
                     WHERE upper(e.key) <> 'CAMLY' AND e.value::numeric > 0)
          OR (upper(coalesce(l.token_symbol,'')) NOT IN ('CAMLY','LOVE','') AND l.amount > 0)
        )
      )
    )
  ORDER BY l.matched_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_connector_connections(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_connector_connections(uuid) TO anon, authenticated;
