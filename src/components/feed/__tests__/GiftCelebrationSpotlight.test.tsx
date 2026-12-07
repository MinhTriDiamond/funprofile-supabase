/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { GiftCelebrationCard } from '../GiftCelebrationCard';
import { RetainedPostContent } from '../RetainedPostContent';
const { mount, unmount, commentProps } = vi.hoisted(() => ({ mount: vi.fn(), unmount: vi.fn(), commentProps: vi.fn() }));
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'vi', t: (key: string, p?: {name: string}) => key === 'postSpotlightTitle' ? `Bài viết của ${p?.name}` : key }) }));
vi.mock('@/hooks/useExternalWalletLabels', () => ({ useWalletLabelMap: () => new Map() }));
vi.mock('@/lib/celebrationSounds', () => ({ playCelebrationMusic: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('../ReactionButton', () => ({ ReactionButton: () => null }));
vi.mock('../ReactionSummary', () => ({ ReactionSummary: ({ onCommentClick }: {onCommentClick: () => void}) => <button onClick={onCommentClick}>3 bình luận</button> }));
vi.mock('../CommentSection', () => ({ CommentSection: (props: {composerContainer: HTMLElement | null; disableRealtime: boolean}) => {
  const [draft, setDraft] = useState('');
  commentProps(props);
  useEffect(() => { mount(); return () => unmount(); }, []);
  return <><p>Danh sách bình luận</p><RetainedPostContent target={props.composerContainer} reserveSpace={false}>
    <textarea aria-label="Soạn bình luận" value={draft} onChange={e => setDraft(e.target.value)} />
  </RetainedPostContent></>;
} }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const profile = { username: 'muse', display_name: 'Muse', avatar_url: null };
function setup() {
  render(<MemoryRouter><GiftCelebrationCard post={{ id: 'gift', content: 'Quà tặng', created_at: '2026-01-01T00:00:00Z', user_id: 'sender', gift_sender_id: 'sender', gift_recipient_id: 'recipient', profiles: profile, recipientProfile: profile }} currentUserId="sender" onPostDeleted={() => {}} disableEffects /></MemoryRouter>);
}
it('opens from both comment controls, retains one draft and stops realtime while closed', async () => {
  setup();
  expect(mount).not.toHaveBeenCalled();
  const opener = screen.getByRole('button', { name: 'comment' });
  opener.focus(); fireEvent.click(opener);
  const input = screen.getByLabelText('Soạn bình luận');
  expect(screen.getByRole('dialog', { name: 'Bài viết của Muse' }).contains(input)).toBe(true);
  fireEvent.change(input, { target: { value: 'Bản nháp quà tặng' } });
  expect(mount).toHaveBeenCalledTimes(1);
  expect(commentProps.mock.lastCall?.[0].disableRealtime).toBe(false);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(commentProps.mock.lastCall?.[0].disableRealtime).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(opener));
  fireEvent.click(screen.getByRole('button', { name: '3 bình luận' }));
  expect(screen.getByRole('dialog').contains(input)).toBe(true);
  expect((input as HTMLTextAreaElement).value).toBe('Bản nháp quà tặng');
  expect(mount).toHaveBeenCalledTimes(1);
  expect(unmount).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'comment' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
});
