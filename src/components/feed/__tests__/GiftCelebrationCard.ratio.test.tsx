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

function setup() {
  return render(
    <MemoryRouter>
      <GiftCelebrationCard
        post={{
          id: 'gift-ratio',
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

it('resolves cqw against the card itself and never stretches the plates', () => {
  const { container } = setup();

  // Root is a real inline-size container, so 1cqw = 1% of the card width
  // on every surface (desktop home column, profile, phone) instead of
  // falling back to the viewport width.
  const root = container.querySelector('[style*="container-type"]') as HTMLElement;
  expect(root).toBeTruthy();
  expect(root.style.containerType).toBe('inline-size');

  // Both 1400x350 decoration plates render at natural height (w-full
  // h-auto = 25cqw); nothing on the card uses object-fill, which stretched
  // the scene more than 2x vertically on narrow cards.
  const plates = Array.from(container.querySelectorAll('img')).filter(
    (img) => img.src.startsWith('data:image/webp'),
  );
  expect(plates).toHaveLength(2);
  plates.forEach((img) => {
    expect(img.className).toContain('w-full');
    expect(img.className).toContain('h-auto');
    expect(img.className).not.toContain('object-fill');
  });
  expect(container.innerHTML).not.toContain('object-fill');

  // Zone heights follow the plate ratio with only a content floor, so the
  // extra narrow-card height is gradient continuation, not stretched art.
  expect(container.innerHTML).toContain('h-[max(22cqw,120px)]');
  expect(container.innerHTML).not.toContain('min-h-[max(20.5cqw,152px)]');
  // Banner sits in the scene with gold ribbons, middle is seamless
  // emerald, logos enlarged in CAMLY / FUN Profile / FUN Money order.
  // The middle zone ends and the bottom zone begins on the same tone
  // (#35a866) and the bottom plate's flat dark top fades in under a
  // soft mask, so no flat dark band or hard horizontal edge sits
  // behind the logos (preview fe54b25a).
  expect(container.innerHTML).toContain('inset-x-[3.2%]');
  expect(container.innerHTML).toContain('#35a866_100%');
  expect(container.innerHTML).toContain('#35a866_0%');
  expect(container.innerHTML).not.toContain('#a8e0b8');
  expect(container.innerHTML).toContain('mask-image:linear-gradient(180deg,transparent_0%,black_26%)');
  // Time / View transaction labels carry a faint deep-emerald wash
  // so they stay readable over the white lotus and bright water.
  expect(container.innerHTML).toContain('bg-emerald-950/40');
  expect(container.innerHTML).toContain('clamp(40px,7.6cqw,112px)');
  expect(container.innerHTML).toContain('clamp(50px,9.4cqw,138px)');
  expect(container.innerHTML).toContain('mx-[clamp(28px,9cqw,150px)]');
  expect(container.innerHTML).toContain('min-h-[clamp(28px,3cqw,42px)]');
  expect(container.innerHTML).not.toContain('h-[max(24.5cqw,196px)]');
  expect(container.innerHTML).not.toContain('h-[max(20cqw,184px)]');
});
