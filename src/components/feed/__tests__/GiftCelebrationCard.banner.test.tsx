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
vi.mock('../ReactionSummary', () => ({ ReactionSummary: () => null }));
vi.mock('../CommentSection', () => ({ CommentSection: () => null }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setup(senderName: string, recipientName: string, amount: string, token: string) {
  return render(
    <MemoryRouter>
      <GiftCelebrationCard
        post={{
          id: 'gift-banner',
          content: 'Quà tặng',
          created_at: '2026-01-01T00:00:00Z',
          user_id: 'sender',
          gift_sender_id: 'sender',
          gift_recipient_id: 'recipient',
          gift_amount: amount,
          gift_token: token,
          profiles: { username: 'sender', display_name: senderName, avatar_url: null },
          recipientProfile: { username: 'recipient', display_name: recipientName, avatar_url: null },
        }}
        currentUserId="sender"
        onPostDeleted={() => {}}
        disableEffects
      />
    </MemoryRouter>,
  );
}

const bannerParagraph = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('p')).find((p) => p.textContent?.includes('❤️')) as HTMLParagraphElement;

it('steps the banner font down for long names and a long amount, inside a growing band', () => {
  const { container } = setup('Angel Nguyễn Hoa', 'Angel Ái Vân', '100000', 'CAMLY');
  const p = bannerParagraph(container);
  expect(p).toBeTruthy();

  // Font is length-aware: below the 2.45cqw mẫu size for this long sentence,
  // with an 11px floor for narrow cards and the 29px wide-card cap.
  const fontSize = p.style.fontSize;
  expect(fontSize).toContain('clamp(11px, min(2.45cqw,');
  expect(fontSize).toContain('cqw), 29px)');
  const coefficient = Number(fontSize.match(/min\(2\.45cqw, ([\d.]+)cqw\)/)?.[1]);
  expect(coefficient).toBeGreaterThan(1.8);
  expect(coefficient).toBeLessThan(2.45);

  // The emerald band grows with wrapped text instead of a fixed height.
  const band = p.parentElement as HTMLDivElement;
  expect(band.className).toContain('min-h-[15.5%]');
  expect(band.className).not.toContain('h-[16%]');

  // Amount + token stay together in gold; recipient + heart never split.
  const nowrapSpans = Array.from(p.querySelectorAll('span.whitespace-nowrap'));
  expect(nowrapSpans.some((s) => s.textContent?.includes('CAMLY'))).toBe(true);
  expect(nowrapSpans.some((s) => s.textContent?.includes('Angel Ái Vân') && s.textContent?.includes('❤️'))).toBe(true);
});

it('keeps the full mẫu banner size for a short sentence', () => {
  const { container } = setup('Hoa', 'Phương', '2', 'USDT');
  const p = bannerParagraph(container);
  const coefficient = Number(p.style.fontSize.match(/min\(2\.45cqw, ([\d.]+)cqw\)/)?.[1]);
  expect(coefficient).toBeGreaterThanOrEqual(2.45);
});
