-- Comment length upgrade: 1,000 -> 8,000 Unicode code points.
-- Round 2026-12-26, Angel GPT consensus V1.1. Tri decided 8,000 like
-- Facebook comments, counter visible from 7,500 in the UI.
--
-- Before: content_length CHECK (length(content) <= 1000)
-- After:  content_length CHECK (char_length(content) <= 8000)
-- PostgreSQL length(text) and char_length(text) both count characters
-- (Unicode code points), matching the frontend code-point counter.
-- The same constraint covers new comments, replies (parent_comment_id)
-- and edits, because all three write public.comments.content.
--
-- Release order after production approval: apply this migration FIRST,
-- then ship the frontend that allows 8,000. The old frontend stays
-- compatible with the wider constraint; the new frontend against the
-- old constraint would let users type past 1,000 and only fail at insert
-- (the UI maps that error specifically and keeps the draft).
--
-- NO CONTENT LOSS rollback: never roll back by truncating, editing or
-- deleting valid stored comments. Re-adding the 1,000 limit is only
-- possible while no comment exceeds 1,000 code points; once longer
-- comments exist, keep the 8,000 constraint and roll back the frontend
-- only. The guarded rollback below refuses to run in that state:
--
--   DO $$
--   BEGIN
--     IF EXISTS (SELECT 1 FROM public.comments WHERE char_length(content) > 1000) THEN
--       RAISE EXCEPTION 'NO CONTENT LOSS: comments over 1000 code points exist, keep 8000 constraint';
--     END IF;
--   END $$;
--   ALTER TABLE public.comments DROP CONSTRAINT IF EXISTS content_length;
--   ALTER TABLE public.comments
--     ADD CONSTRAINT content_length CHECK (char_length(content) <= 1000);

ALTER TABLE public.comments
  DROP CONSTRAINT IF EXISTS content_length;

ALTER TABLE public.comments
  ADD CONSTRAINT content_length CHECK (char_length(content) <= 8000);
