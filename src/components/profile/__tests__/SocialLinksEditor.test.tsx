/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {SocialLinksEditor, PLATFORM_PRESETS} from '../SocialLinksEditor';
afterEach(cleanup);
it('chooses an available platform when Facebook is already saved instead of adding a duplicate', () => {
  const changed = vi.fn();
  render(<SocialLinksEditor value={[{platform: 'facebook', ...PLATFORM_PRESETS.facebook, url: 'https://facebook.com/existing'}]} onChange={changed} />);
  const input = screen.getByPlaceholderText('Link trang cá nhân Angel AI');
  fireEvent.change(input, {target: {value: 'angel.example/profile'}});
  fireEvent.keyDown(input, {key: 'Enter'});
  expect(changed).toHaveBeenCalledTimes(1);
  expect(changed.mock.calls[0][0].map((l: {platform: string}) => l.platform)).toEqual(['facebook', 'angel']);
});
