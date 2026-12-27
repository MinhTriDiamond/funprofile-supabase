import { describe, expect, test } from 'bun:test';
import {
  COMMENT_COUNTER_VISIBLE_FROM,
  COMMENT_MAX_CODE_POINTS,
  countCodePoints,
  getCommentLengthState,
  isCommentLengthConstraintError,
} from './commentLength';

describe('comment length policy', () => {
  test('limits are 8000 with counter from exactly 7500', () => {
    expect(COMMENT_MAX_CODE_POINTS).toBe(8000);
    expect(COMMENT_COUNTER_VISIBLE_FROM).toBe(7500);
  });

  test('boundary 7499 hides counter, 7500 shows it', () => {
    expect(getCommentLengthState('a'.repeat(7499)).showCounter).toBe(false);
    expect(getCommentLengthState('a'.repeat(7500)).showCounter).toBe(true);
  });

  test('boundary 7999 and 8000 sendable, 8001 over limit', () => {
    expect(getCommentLengthState('a'.repeat(7999)).overLimit).toBe(false);
    expect(getCommentLengthState('a'.repeat(8000)).overLimit).toBe(false);
    expect(getCommentLengthState('a'.repeat(8001)).overLimit).toBe(true);
  });

  test('counts code points like PostgreSQL char_length, not UTF-16 units', () => {
    // Astral emoji are one code point but two UTF-16 code units.
    expect('🙏'.length).toBe(2);
    expect(countCodePoints('❤️')).toBe(2); // heart + variation selector
    expect(countCodePoints('🙏')).toBe(1);
    expect(countCodePoints('🙏'.repeat(8000))).toBe(8000);
    expect(getCommentLengthState('🙏'.repeat(8000)).overLimit).toBe(false);
    expect(getCommentLengthState('🙏'.repeat(8001)).overLimit).toBe(true);
  });

  test('grapheme clusters count every code point, matching the database', () => {
    // Family emoji: 4 people joined by 3 ZWJ = 7 code points.
    expect(countCodePoints('👨‍👩‍👧‍👦')).toBe(7);
    // Vietnamese combining marks count separately, as char_length does.
    expect(countCodePoints('e\u0302\u0301')).toBe(3);
  });

  test('paste over the limit is kept whole, only sending locks', () => {
    const pasted = 'x'.repeat(9000);
    const state = getCommentLengthState(pasted);
    expect(state.count).toBe(9000);
    expect(state.overLimit).toBe(true);
    expect(state.showCounter).toBe(true);
    // Editing back under the limit unlocks sending without draft loss.
    expect(getCommentLengthState(pasted.slice(0, 8000)).overLimit).toBe(false);
  });

  test('surrounding whitespace is trimmed before counting, as stored', () => {
    expect(getCommentLengthState(`  ${'a'.repeat(8000)}  `).overLimit).toBe(false);
    expect(getCommentLengthState(`  ${'a'.repeat(8001)}  `).overLimit).toBe(true);
  });

  test('maps only the content_length check violation', () => {
    expect(isCommentLengthConstraintError({
      code: '23514',
      message: 'new row for relation "comments" violates check constraint "content_length"',
    })).toBe(true);
    expect(isCommentLengthConstraintError({
      message: 'violates check constraint "content_length"',
    })).toBe(true);
    expect(isCommentLengthConstraintError({
      code: '23503',
      message: 'violates foreign key constraint "comments_post_id_fkey"',
    })).toBe(false);
    expect(isCommentLengthConstraintError({
      code: '42501',
      message: 'new row violates row-level security policy',
    })).toBe(false);
    expect(isCommentLengthConstraintError(null)).toBe(false);
    expect(isCommentLengthConstraintError(undefined)).toBe(false);
  });
});
