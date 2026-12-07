/** @vitest-environment jsdom */
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { GiftMessageContent, giftClipboardText } from '../GiftMessageContent';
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
