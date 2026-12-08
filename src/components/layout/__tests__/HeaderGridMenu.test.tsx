/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {HeaderGridMenu} from '../HeaderGridMenu';
const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', () => ({useNavigate: () => navigate}));
vi.mock('@/i18n/LanguageContext', () => ({useLanguage: () => ({t: (key:string) => key, tDynamic: (v:{vi:string}) => v.vi})}));
vi.mock('@/components/donations/GiftNavButton', () => ({GiftNavButton: () => <button>Gift control</button>}));
vi.mock('../ValentineMusicButton', () => ({ValentineMusicButton: () => <button>Music control</button>}));
afterEach(() => {cleanup(); vi.clearAllMocks();});
function open(loggedIn=true, live=vi.fn()) {
  render(<HeaderGridMenu isLoggedIn={loggedIn} onStartLive={live} />);
  fireEvent.click(screen.getByRole('button', {name:'Menu'}));
}
it.each([
  ['navCreatePostMenu', '/?compose=post'], ['navCreateStoryMenu', '/?compose=story_media'],
  ['navCreateReelMenu', '/reels?create=1'], ['navWallet', '/wallet'],
])('keeps %s destination and closes the menu', async (label,path) => {
  open(); fireEvent.click(screen.getByRole('button', {name:label}));
  expect(navigate).toHaveBeenCalledWith(path);
  await waitFor(() => expect(screen.getByRole('button', {name:'Menu'}).getAttribute('aria-expanded')).toBe('false'));
});
it('opens live from its existing callback and keeps gift/music controls available', () => {
  const live=vi.fn();open(true,live);
  expect(screen.getByRole('button',{name:'Gift control'})).toBeTruthy();
  expect(screen.getByRole('button',{name:'Music control'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'navGoLiveMenu'}));
  expect(live).toHaveBeenCalledTimes(1);
  expect(navigate).not.toHaveBeenCalled();
});
it('hides gift for guests and closes with Escape', async () => {
  open(false);
  expect(screen.queryByRole('button',{name:'Gift control'})).toBeNull();
  fireEvent.keyDown(screen.getByRole('dialog',{name:'Menu'}), {key:'Escape'});
  await waitFor(() => expect(screen.getByRole('button',{name:'Menu'}).getAttribute('aria-expanded')).toBe('false'));
});
