/** @vitest-environment jsdom */
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { GiftMessageContent, giftClipboardText, giftClipboardMessage } from '../GiftMessageContent';
afterEach(cleanup);
it('preserves paragraphs and renders explicit emphasis without executing HTML', () => {
  const {container} = render(<GiftMessageContent message={'**Merry Christmas**\n\n🎁 5 USDT\n_Chúc mừng_\n<script>alert(1)</script>'} />);
  expect(screen.getByText('Merry Christmas').tagName).toBe('STRONG');
  expect(screen.getByText('Chúc mừng').tagName).toBe('EM');
  expect(container.textContent).toContain('\n\n🎁 5 USDT\n');
  expect(container.querySelector('script')).toBeNull();
  expect(container.firstElementChild?.className).toContain('whitespace-pre-wrap');
});
it('converts clipboard emphasis and blocks into inert text while discarding executable content', () => {
  const text = giftClipboardText('<p><strong>Giáng sinh</strong></p><p>Chúc <em>bình an</em><br>❤️</p><script>evil()</script><img src=x onerror=evil()>');
  expect(text).toContain('**Giáng sinh**\n');
  expect(text).toContain('_bình an_\n❤️');
  expect(text).not.toContain('evil');
});

it('keeps paragraph boundaries on styled blocks and emphasis across line breaks', () => {
  const message = giftClipboardMessage('<div style="font-weight:700">Tiêu đề</div><div style="font-weight:700">Quà tặng<br>Chúc mừng</div>', 'Tiêu đề Quà tặng Chúc mừng');
  expect(message).toBe('**Tiêu đề**\n**Quà tặng**\n**Chúc mừng**');
  const {container} = render(<GiftMessageContent message={message} />);
  expect(container.textContent).toBe('Tiêu đề\nQuà tặng\nChúc mừng');
  expect(container.querySelectorAll('strong')).toHaveLength(3);
});
it('uses HTML paragraphs even without emphasis when plain clipboard text is flattened', () => {
  expect(giftClipboardMessage('<p>🎁 Quà tặng</p><p>Chúc mừng<br>Bình an</p>', '🎁 Quà tặng Chúc mừng Bình an')).toBe('🎁 Quà tặng\n\nChúc mừng\nBình an');
});
it('keeps plain clipboard line breaks when HTML has less structure', () => {
  expect(giftClipboardMessage('<b>Quà tặng Chúc mừng</b>', 'Quà tặng\n\nChúc mừng')).toBe('Quà tặng\n\nChúc mừng');
  expect(giftClipboardMessage('', 'Một\nHai')).toBe('Một\nHai');
});
it('keeps message text unchanged through collapsed and expanded rendering', () => {
  const message = '**Tiêu đề**\n\n🎁 5 USDT\nChúc bình an';
  const {container, rerender} = render(<GiftMessageContent message={message} className="line-clamp-3" />);
  const text = container.textContent;
  rerender(<GiftMessageContent message={message} />);
  expect(container.textContent).toBe(text);
  expect(text).toContain('\n\n🎁 5 USDT\n');
});

it('does not duplicate emphasis from nested Telegram tags and styles', () => {
  expect(giftClipboardText('<b><span style="font-weight:700">Chúc mừng</span></b>')).toBe('**Chúc mừng**');
});
