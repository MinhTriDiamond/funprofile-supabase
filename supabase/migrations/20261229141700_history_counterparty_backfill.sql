-- History anonymous fix 29/12/2026: snapshot counterparty null 30.484,
-- 26.439 recoverable from paired transactions sharing tx_hash.
-- Paired rows: donation_sent (sender) + donation_received (recipient)
-- share tx_hash in public.transactions with user_id each side.
UPDATE public.unified_transactions_snapshot s
SET counterparty_user_id = paired.user_id
FROM (
  SELECT DISTINCT ON (s2.id) s2.id AS snapshot_id, t.user_id
  FROM public.unified_transactions_snapshot s2
  JOIN public.transactions t
    ON lower(t.tx_hash) = lower(s2.tx_hash)
   AND t.user_id IS NOT NULL
   AND t.user_id <> s2.user_id
  WHERE s2.counterparty_user_id IS NULL
    AND s2.tx_hash IS NOT NULL AND s2.tx_hash <> ''
  ORDER BY s2.id, t.created_at
) paired
WHERE s.id = paired.snapshot_id
  AND s.counterparty_user_id IS NULL;

-- Also recover from donations sender/recipient when tx matches.
UPDATE public.unified_transactions_snapshot s
SET counterparty_user_id = CASE
  WHEN d.sender_id = s.user_id THEN d.recipient_id
  WHEN d.recipient_id = s.user_id THEN d.sender_id
  ELSE coalesce(d.sender_id, d.recipient_id)
END
FROM public.donations d
WHERE s.counterparty_user_id IS NULL
  AND s.tx_hash IS NOT NULL AND s.tx_hash <> ''
  AND lower(d.tx_hash) = lower(s.tx_hash)
  AND coalesce(d.sender_id, d.recipient_id) IS NOT NULL
  AND coalesce(d.sender_id, d.recipient_id) <> s.user_id;
