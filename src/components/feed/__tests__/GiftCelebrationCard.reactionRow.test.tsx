/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GiftCelebrationCard } from '../GiftCelebrationCard';

vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'vi', t: (key: string) => key }) }));
vi.mock('@/hooks/useExternalWalletLabels', () => ({ useWalletLabelMap: () => new Map() }));
vi.mock('@/lib/celebrationSounds', () => ({ playCelebrationMusic: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('../ReactionButton', () => ({ ReactionButton: () => null }));
vi.mock('../ReactionSummary', () => ({
  ReactionSummary: () => (
    <div data-testid="reaction-summary">
      <button type="button">
        <span className="rounded-full" />
        <span className="reaction-count-bump">9</span>
      </button>
      <button type="button">1 comments</button>
    </div>
  ),
}));
vi.mock('../CommentSection', () => ({ CommentSection: () => null }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setup() {
  return render(
    <MemoryRouter>
      <GiftCelebrationCard
        post={{
          id: 'gift-reaction-row',
          content: 'Quà tặng',
          created_at: '2026-01-01T00:00:00Z',
          user_id: 'sender',
          gift_sender_id: 'sender',
          gift_recipient_id: 'recipient',
          gift_amount: '9999',
          gift_token: 'CAMLY',
          gift_message: 'Chúc bé hạnh phúc!',
          profiles: { username: 'sender', display_name: 'Người Tặng', avatar_url: null },
          recipientProfile: { username: 'recipient', display_name: 'Người Nhận', avatar_url: null },
        }}
        currentUserId="sender"
        onPostDeleted={() => {}}
        disableEffects
      />
    </MemoryRouter>,
  );
}

it('gives the reaction row its own full height above the action buttons', () => {
  const { container, getByTestId } = setup();

  // Bottom zone grows with its real content (min-height), so the logo
  // row + reaction row + action row can never squeeze the reaction
  // row under the Thích button as on preview 6a4f2b66.
  const zone = container.querySelector('[class*="min-h-[max(20.5cqw,152px)]"]');
  expect(zone).toBeTruthy();
  expect(container.innerHTML).not.toContain('h-[max(20.5cqw,152px)]');

  // Reaction row: own 30px row, enlarged 24px icon circles, readable
  // 15/14px counts, NO full-width frosted bar cutting across the
  // lotus cluster/logos (Ái Vân, hình 1 14:53) — only a faint local
  // wash behind the count buttons — and it hides completely when
  // ReactionSummary renders nothing (all counts 0).
  const row = getByTestId('reaction-summary').parentElement as HTMLElement;
  expect(row.className).toContain('[&>div]:min-h-[30px]');
  expect(row.className).toContain('shrink-0');
  expect(row.className).toContain('empty:hidden');
  expect(row.className).not.toContain('bg-emerald-950/45');
  expect(row.className).toContain('[&_button]:bg-transparent');
  expect(row.className).not.toContain('bg-emerald-950/30');
  expect(row.className).toContain('mx-[clamp(6px,6cqw,110px)]');
  expect(row.className).toContain('[&_button_span.rounded-full]:h-6');
  expect(row.className).toContain('[&_button_span.rounded-full]:w-6');
  expect(row.className).toContain('[&_.reaction-count-bump]:text-[15px]');
  expect(row.className).toContain('[&_button]:text-[14px]');
});
