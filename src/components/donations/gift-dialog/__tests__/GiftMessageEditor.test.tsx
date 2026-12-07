/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { GiftMessageEditor } from '../GiftMessageEditor';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ tDynamic: (value: {vi: string}) => value.vi }) }));
vi.mock('@/components/feed/EmojiPicker', () => ({ EmojiPicker: ({onEmojiSelect}: {onEmojiSelect: (emoji: string) => void}) => <button type="button" onClick={() => onEmojiSelect('❤️')}>Emoji</button> }));
afterEach(cleanup);
function Harness() {
  const [value, setValue] = useState('Lời chúc ban đầu');
  return <GiftMessageEditor value={value} onChange={setValue} onEmojiSelect={emoji => setValue(v => v + emoji)} />;
}
it('keeps edits and emoji when returning from expanded editor with Done or Escape', async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', {name: 'Mở rộng soạn lời nhắn'}));
  const dialog = screen.getByRole('dialog', {name: 'Lời nhắn'});
  expect(dialog.classList.contains('sm:left-1/2')).toBe(true);
  expect(dialog.classList.contains('sm:top-1/2')).toBe(true);
  expect(dialog.classList.contains('sm:-translate-x-1/2')).toBe(true);
  expect(dialog.classList.contains('sm:-translate-y-1/2')).toBe(true);
  fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Lời chúc dài\nDòng thứ hai'}});
  fireEvent.click(screen.getByRole('button', {name: 'Emoji'}));
  fireEvent.click(screen.getByRole('button', {name: 'Xong'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Lời chúc dài\nDòng thứ hai❤️');
  expect(document.activeElement).toBe(screen.getByRole('button', {name: 'Mở rộng soạn lời nhắn'}));
  fireEvent.click(screen.getByRole('button', {name: 'Mở rộng soạn lời nhắn'}));
  fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Nội dung mới'}});
  fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Nội dung mới');
});
it('resizes inline input when controlled text changes', () => {
  const height = vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockReturnValue(240);
  render(<Harness />);
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).style.height).toBe('240px');
  height.mockReturnValue(360);
  fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Dài hơn'}});
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).style.height).toBe('360px');
  height.mockRestore();
});

it('Escape closes only the expanded editor inside the gift dialog', async () => {
  const closeParent = vi.fn();
  render(<Dialog open onOpenChange={closeParent}><DialogContent><DialogTitle>Tặng quà</DialogTitle><DialogDescription>Thông tin quà</DialogDescription><Harness /></DialogContent></Dialog>);
  fireEvent.click(screen.getByRole('button', {name: 'Mở rộng soạn lời nhắn'}));
  fireEvent.keyDown(screen.getByRole('dialog', {name: 'Lời nhắn'}), {key: 'Escape'});
  await waitFor(() => expect(screen.queryByRole('dialog', {name: 'Lời nhắn'})).toBeNull());
  expect(screen.getByRole('dialog', {name: 'Tặng quà'})).toBeTruthy();
  expect(closeParent).not.toHaveBeenCalled();
});
it('pastes Telegram HTML emphasis at the selection and previews paragraphs safely', () => {
  render(<Harness />);
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  input.setSelectionRange(0, input.value.length);
  fireEvent.paste(input, {clipboardData: {getData: (type: string) => type === 'text/html' ? '<p><b>Chúc mừng</b></p><p>❤️ Bình an</p>' : 'Chúc mừng\n\n❤️ Bình an'}});
  expect(input.value).toBe('**Chúc mừng**\n\n❤️ Bình an');
  fireEvent.click(screen.getByText('Xem trước lời nhắn'));
  expect(screen.getByText('Chúc mừng').tagName).toBe('STRONG');
});

it('keeps paragraph-only HTML when the plain clipboard payload has no line breaks', () => {
  render(<Harness />);
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  input.setSelectionRange(0, input.value.length);
  fireEvent.paste(input, {clipboardData: {getData: (type: string) => type === 'text/html' ? '<p>🎁 Chúc mừng</p><p>Bình an</p>' : '🎁 Chúc mừng Bình an'}});
  expect(input.value).toBe('🎁 Chúc mừng\n\nBình an');
});
it('applies the same paste conversion in the expanded editor', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', {name: 'Mở rộng soạn lời nhắn'}));
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  input.setSelectionRange(0, input.value.length);
  fireEvent.paste(input, {clipboardData: {getData: (type: string) => type === 'text/html' ? '<div style="font-weight:700">🎁 Chúc mừng</div><div>Bình an</div>' : '🎁 Chúc mừng Bình an'}});
  expect(input.value).toBe('**🎁 Chúc mừng**\nBình an');
});
