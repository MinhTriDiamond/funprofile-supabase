/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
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

// Real avatar_url shape from public_profiles: full media.fun.rich URL.
const SENDER_AVATAR = 'https://media.fun.rich/avatars/f1eb0523-65ce-48e8-aa15-569ff47aa8d3/avatar-1796672548741.jpg';

function setup(senderAvatar: string | null, recipientAvatar: string | null) {
  return render(
    <MemoryRouter>
      <GiftCelebrationCard
        post={{
          id: 'gift-avatar',
          content: 'Quà tặng',
          created_at: '2026-01-01T00:00:00Z',
          user_id: 'sender',
          gift_sender_id: 'sender',
          gift_recipient_id: 'recipient',
          gift_amount: '2',
          gift_token: 'USDT',
          profiles: { username: 'angelnguyenhoa', display_name: 'Angel Nguyễn Hoa', avatar_url: senderAvatar },
          recipientProfile: { username: 'tranphuong77', display_name: 'Phuong', avatar_url: recipientAvatar },
        }}
        currentUserId="sender"
        onPostDeleted={() => {}}
        disableEffects
      />
    </MemoryRouter>,
  );
}

const avatarImgs = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('img')).filter((img) => img.getAttribute('referrerpolicy') === 'no-referrer');

it('renders the real sender photo from a full media.fun.rich avatar_url without a referrer', () => {
  const { container } = setup(SENDER_AVATAR, '/avatars/recipient.jpg');
  const imgs = avatarImgs(container);
  expect(imgs).toHaveLength(2);

  // Sender: transformed through the media.fun.rich cdn-cgi image path,
  // original path preserved once (no duplicated prefix).
  const senderImg = imgs[0] as HTMLImageElement;
  expect(senderImg.getAttribute('src')).toContain('https://media.fun.rich/cdn-cgi/image/');
  expect(senderImg.getAttribute('src')).toContain('/avatars/f1eb0523-65ce-48e8-aa15-569ff47aa8d3/avatar-1796672548741.jpg');
  expect(senderImg.getAttribute('src')?.match(/media\.fun\.rich/g)).toHaveLength(1);

  // Recipient: relative avatar_url stays as-is.
  expect(imgs[1].getAttribute('src')).toBe('/avatars/recipient.jpg');

  // Photo loads: no initial-letter fallback in either avatar button.
  fireEvent.load(senderImg);
  expect(avatarImgs(container)).toHaveLength(2);
});

it('retries the original avatar_url when the transformed URL fails, then falls back to the letter', () => {
  const { container } = setup(SENDER_AVATAR, null);
  const senderImg = avatarImgs(container)[0] as HTMLImageElement;

  fireEvent.error(senderImg);
  const retryImg = avatarImgs(container)[0] as HTMLImageElement;
  expect(retryImg.getAttribute('src')).toBe(SENDER_AVATAR);
  expect(retryImg.getAttribute('referrerpolicy')).toBe('no-referrer');

  fireEvent.error(retryImg);
  expect(avatarImgs(container)).toHaveLength(0);
  expect(container.textContent).toContain('A');
});

it('shows the initial letter only when there is no avatar_url', () => {
  const { container } = setup(null, null);
  expect(avatarImgs(container)).toHaveLength(0);
  expect(container.textContent).toContain('A');
  expect(container.textContent).toContain('P');
});
