/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReactionButton } from '../ReactionButton';

vi.mock('@/i18n/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => (key === 'like' ? 'Thích' : key) }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@/hooks/usePplpEvaluate', () => ({ usePplpEvaluate: () => ({ evaluateAsync: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setup(likeCount: number) {
  render(
    <MemoryRouter>
      <ReactionButton
        postId="post-1"
        currentUserId="user-1"
        likeCount={likeCount}
        onReactionChange={() => {}}
      />
    </MemoryRouter>,
  );
}

it('shows the real reaction count beside Thích, e.g. 3 people shows 3', () => {
  setup(3);
  expect(screen.getByTestId('like-reaction-count').textContent).toBe('3');
  expect(screen.getByRole('button', { name: /Thích \(3\)/ })).toBeTruthy();
});

it('hides the count when nobody has reacted yet', () => {
  setup(0);
  expect(screen.queryByTestId('like-reaction-count')).toBeNull();
});
