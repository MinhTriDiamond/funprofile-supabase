-- Direction unknown caused sender=recipient=self in history.
-- Recompute counterparty + direction from paired transactions/donations on every refresh.
CREATE OR REPLACE FUNCTION public.refresh_unified_transactions_snapshot()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n integer;
BEGIN
  DELETE FROM public.unified_transactions_snapshot;
  INSERT INTO public.unified_transactions_snapshot SELECT * FROM public.v_unified_transactions_primary;
  GET DIAGNOSTICS n = ROW_COUNT;

  -- Paired transactions: own row type gives direction, other row user is counterparty.
  UPDATE public.unified_transactions_snapshot s
  SET counterparty_user_id = paired.counterparty_id,
      direction = paired.direction
  FROM (
    SELECT DISTINCT ON (s2.id) s2.id AS snapshot_id,
      other.user_id AS counterparty_id,
      CASE WHEN own.type ILIKE '%sent%' OR own.type ILIKE '%out%' THEN 'out'
           WHEN own.type ILIKE '%received%' OR own.type ILIKE '%in%' THEN 'in'
           WHEN other.type ILIKE '%received%' THEN 'out'
           WHEN other.type ILIKE '%sent%' THEN 'in'
           ELSE s2.direction END AS direction
    FROM public.unified_transactions_snapshot s2
    JOIN public.transactions own ON lower(own.tx_hash)=lower(s2.tx_hash) AND own.user_id=s2.user_id
    JOIN public.transactions other ON lower(other.tx_hash)=lower(s2.tx_hash)
      AND other.user_id IS NOT NULL AND other.user_id <> s2.user_id
    WHERE s2.tx_hash IS NOT NULL AND s2.tx_hash<>''
      AND (s2.counterparty_user_id IS NULL OR s2.counterparty_user_id=s2.user_id OR s2.direction='unknown' OR s2.direction IS NULL)
    ORDER BY s2.id, other.created_at
  ) paired
  WHERE s.id=paired.snapshot_id;

  -- Donations sender/recipient gives direction + counterparty.
  UPDATE public.unified_transactions_snapshot s
  SET counterparty_user_id = CASE WHEN d.sender_id=s.user_id THEN d.recipient_id ELSE d.sender_id END,
      direction = CASE WHEN d.sender_id=s.user_id THEN 'out' WHEN d.recipient_id=s.user_id THEN 'in' ELSE s.direction END
  FROM public.donations d
  WHERE s.tx_hash IS NOT NULL AND s.tx_hash<>'' AND lower(d.tx_hash)=lower(s.tx_hash)
    AND (d.sender_id=s.user_id OR d.recipient_id=s.user_id)
    AND (s.counterparty_user_id IS NULL OR s.counterparty_user_id=s.user_id OR s.direction='unknown' OR s.direction IS NULL);

  -- Remaining null counterparty from any paired user.
  UPDATE public.unified_transactions_snapshot s SET counterparty_user_id=paired.user_id
  FROM (SELECT DISTINCT ON (s2.id) s2.id AS snapshot_id,t.user_id
    FROM public.unified_transactions_snapshot s2 JOIN public.transactions t
      ON lower(t.tx_hash)=lower(s2.tx_hash) AND t.user_id IS NOT NULL AND t.user_id<>s2.user_id
    WHERE (s2.counterparty_user_id IS NULL OR s2.counterparty_user_id=s2.user_id)
      AND s2.tx_hash IS NOT NULL AND s2.tx_hash<>''
    ORDER BY s2.id,t.created_at) paired
  WHERE s.id=paired.snapshot_id;
  RETURN n;
END; $fn$;
REVOKE ALL ON FUNCTION public.refresh_unified_transactions_snapshot() FROM anon, authenticated;
SELECT public.refresh_unified_transactions_snapshot();
