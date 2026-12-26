/**
 * Comment length policy (round 2026-12-26, Angel GPT consensus V1.1).
 *
 * The database constraint is `char_length(content) <= 8000`, and PostgreSQL
 * char_length counts Unicode code points. JavaScript string.length counts
 * UTF-16 code units and HTML maxLength truncates pasted text, so neither is
 * used here: counting iterates code points, pasting over the limit is
 * allowed, and the send button locks instead of cutting the draft.
 */
export const COMMENT_MAX_CODE_POINTS = 8000;
export const COMMENT_COUNTER_VISIBLE_FROM = 7500;

/** Count Unicode code points, matching PostgreSQL char_length(). */
export const countCodePoints = (text: string): number => {
  let count = 0;
  for (const _codePoint of text) count += 1;
  return count;
};

export interface CommentLengthState {
  /** Code points in the trimmed content that would be stored. */
  count: number;
  limit: number;
  overLimit: boolean;
  /** Counter appears from exactly 7,500 code points. */
  showCounter: boolean;
}

export const getCommentLengthState = (rawContent: string): CommentLengthState => {
  const count = countCodePoints(rawContent.trim());
  return {
    count,
    limit: COMMENT_MAX_CODE_POINTS,
    overLimit: count > COMMENT_MAX_CODE_POINTS,
    showCounter: count >= COMMENT_COUNTER_VISIBLE_FROM,
  };
};

interface PostgrestLikeError {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

/**
 * True only for the comments content_length check constraint, so the UI can
 * show the specific bilingual length message instead of the generic
 * "cannot post" toast. Other errors keep their existing handling.
 */
export const isCommentLengthConstraintError = (
  error: PostgrestLikeError | null | undefined,
): boolean => {
  if (!error) return false;
  const haystack = [error.message, error.details, error.hint]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (!haystack.includes('content_length')) return false;
  // 23514 is check_violation; accept a missing code only when the
  // constraint name itself is present in the message.
  return !error.code || error.code === '23514';
};
