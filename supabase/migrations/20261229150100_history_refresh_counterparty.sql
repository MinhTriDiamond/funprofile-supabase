-- Refresh job unified-tx-snapshot-refresh (5 min) rebuilds snapshot from
-- v_unified_transactions_primary, wiping counterparty backfill (null back to 30.484).
-- Fix refresh function to re-apply paired-transaction recovery every refresh.
CREATE OR REPLACE FUNCTION public.refresh_unified_transactions_snapshot()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE n integer;
BEGIN
  DELETE FROM public.unified_transactions_snapshot;
  INSERT INTO public.unified_transactions_snapshot SELECT * FROM public.v_unified_transactions_primary;
  GET DIAGNOSTICS n = ROW_COUNT;

  UPDATE public.unified_transactions_snapshot s
  SET counterparty_user_id = paired.user_id
  FROM (
    SELECT DISTINCT ON (s2.id) s2.id AS snapshot_id, t.user_id
    FROM public.unified_transactions_snapshot s2
    JOIN public.transactions t
      ON lower(t.tx_hash) = lower(s2.tx_hash)
     AND t.user_id IS NOT NULL AND t.user_id <> s2.user_id
    WHERE s2.counterparty_user_id IS NULL
      AND s2.tx_hash IS NOT NULL AND s2.tx_hash <> ''
    ORDER BY s2.id, t.created_at
  ) paired
  WHERE s.id = paired.snapshot_id AND s.counterparty_user_id IS NULL;

  UPDATE public.unified_transactions_snapshot s
  SET counterparty_user_id = CASE
    WHEN d.sender_id = s.user_id THEN d.recipient_id
    WHEN d.recipient_id = s.user_id THEN d.sender_id
    ELSE coalesce(d.sender_id, d.recipient_id) END
  FROM public.donations d
  WHERE s.counterparty_user_id IS NULL
    AND s.tx_hash IS NOT NULL AND s.tx_hash <> ''
    AND lower(d.tx_hash) = lower(s.tx_hash)
    AND coalesce(d.sender_id, d.recipient_id) IS NOT NULL
    AND coalesce(d.sender_id, d.recipient_id) <> s.user_id;

  RETURN n;
END;
$fn$;
REVOKE ALL ON FUNCTION public.refresh_unified_transactions_snapshot() FROM anon, authenticated;
