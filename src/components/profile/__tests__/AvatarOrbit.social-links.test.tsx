/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {AvatarOrbit, type SocialLink} from '../AvatarOrbit';
import {PLATFORM_PRESETS} from '../SocialLinksEditor';
const mocks = vi.hoisted(() => ({authId: 'amos', update: vi.fn(), eq: vi.fn(), invoke: vi.fn()}));
vi.mock('@/hooks/useCurrentUser', () => ({useCurrentUser: () => ({userId: mocks.authId})}));
vi.mock('@/integrations/supabase/client', () => ({supabase: {from: () => ({update: mocks.update}), functions: {invoke: mocks.invoke}}}));
vi.mock('sonner', () => ({toast: {error: vi.fn(), success: vi.fn()}}));
afterEach(() => {cleanup();vi.clearAllMocks();});
function link(platform: string, url = ''): SocialLink {return {platform, ...PLATFORM_PRESETS[platform], url};}
it('shows missing platforms for an owner with one empty saved slot, without writing placeholders', () => {
  render(<AvatarOrbit isOwner userId="amos" socialLinks={[link('twitter')]}><span>Avatar Amos</span></AvatarOrbit>);
  expect(screen.getAllByRole('button', {name: /^Thêm liên kết/})).toHaveLength(9);
  expect(screen.queryByTitle('Thêm mạng xã hội')).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name: 'Thêm liên kết Facebook'}));
  expect(screen.getByPlaceholderText('https://facebook.com/...')).toBeTruthy();
  expect(mocks.update).not.toHaveBeenCalled();
});
it('saves only the selected platform to the authenticated owner', async () => {
  mocks.invoke.mockResolvedValue({data: null}); mocks.eq.mockResolvedValue({error: null}); mocks.update.mockReturnValue({eq: mocks.eq});
  const changed = vi.fn();
  render(<AvatarOrbit isOwner userId="amos" socialLinks={[link('twitter')]} onLinksChanged={changed}><span>Avatar Amos</span></AvatarOrbit>);
  fireEvent.click(screen.getByRole('button', {name: 'Thêm liên kết Facebook'}));
  fireEvent.change(screen.getByPlaceholderText('https://facebook.com/...'), {target: {value: 'facebook.com/amos'}});
  fireEvent.keyDown(screen.getByPlaceholderText('https://facebook.com/...'), {key: 'Enter'});
  await waitFor(() => expect(changed).toHaveBeenCalled());
  const saved = mocks.update.mock.calls[0][0].social_links;
  expect(saved).toHaveLength(2);
  expect(saved[1].url).toBe('https://facebook.com/amos');
  expect(mocks.eq).toHaveBeenCalledWith('id', 'amos');
});
it('does not expose owner add controls to a visitor', () => {
  render(<AvatarOrbit userId="other" socialLinks={[link('twitter')]}><span>Other avatar</span></AvatarOrbit>);
  expect(screen.queryByRole('button', {name: /^Thêm liên kết/})).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});
