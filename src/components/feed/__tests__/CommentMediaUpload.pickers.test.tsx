/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { CommentMediaUpload } from '../CommentMediaUpload';
import { PostCommentSpotlight } from '../PostCommentSpotlight';
import { RetainedPostContent } from '../RetainedPostContent';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string, p?: { name: string }) => key === 'postSpotlightTitle' ? `Bài viết của ${p?.name}` : key }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/utils/r2Upload', () => ({ uploadToR2: vi.fn() }));
const submit = vi.fn();
afterEach(() => { cleanup(); submit.mockClear(); });
function Harness() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('Bình luận đang viết');
  const [media, setMedia] = useState('');
  return <PostCommentSpotlight open={open} onOpenChange={setOpen} author="Quang Vũ">
    {(body, composer) => <RetainedPostContent target={body} fillTarget><article>
      <button onClick={() => setOpen(true)}>Bình luận</button>
      <RetainedPostContent target={composer} reserveSpace={false}>
        <form onSubmit={event => { event.preventDefault(); submit(); }}>
          <textarea aria-label="Bản nháp" value={draft} onChange={event => setDraft(event.target.value)} />
          <CommentMediaUpload onMediaUploaded={() => {}} onMediaRemoved={() => {}} onGifSelect={setMedia} onStickerSelect={setMedia} />
          <output>{media}</output>
        </form>
      </RetainedPostContent>
    </article></RetainedPostContent>}
  </PostCommentSpotlight>;
}
it('opens GIF above the spotlight, searches/selects without submitting or losing the post draft', async () => {
  render(<Harness />); fireEvent.click(screen.getByText('Bình luận'));
  fireEvent.click(screen.getByRole('button', { name: 'GIF' }));
  const search = await screen.findByRole('textbox', { name: 'Search GIFs' });
  fireEvent.change(search, { target: { value: 'no-such-gif-123' } });
  expect(screen.getByText('No GIFs found')).toBeTruthy();
  fireEvent.change(search, { target: { value: '' } });
  const image = screen.getAllByRole('img')[0];
  fireEvent.pointerDown(image.closest('button')!); fireEvent.click(image.closest('button')!);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'GIF', exact: true })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Bài viết của Quang Vũ' })).toBeTruthy();
  expect((screen.getByLabelText('Bản nháp') as HTMLTextAreaElement).value).toBe('Bình luận đang viết');
  expect(screen.getByRole('status').textContent).toMatch(/^g:https:/);
  expect(submit).not.toHaveBeenCalled();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'GIF' })));
});
it('Escape and close dismiss only the active picker; stickers remain selectable without form submission', async () => {
  render(<Harness />); fireEvent.click(screen.getByText('Bình luận'));
  fireEvent.click(screen.getByRole('button', { name: 'GIF' }));
  await screen.findByRole('textbox', { name: 'Search GIFs' });
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'GIF', exact: true })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Bài viết của Quang Vũ' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Stickers' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Close sticker picker' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Stickers' })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Bài viết của Quang Vũ' })).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
});
