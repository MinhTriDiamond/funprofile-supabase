/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {EditProfile} from '../EditProfile';
const m = vi.hoisted(() => ({upload: vi.fn(), remove: vi.fn(), update: vi.fn(), save: vi.fn(), compress: vi.fn(), blob: new Blob(['cropped'], {type:'image/jpeg'})}));
vi.mock('@/hooks/useCurrentUser', () => ({useCurrentUser: () => ({userId: 'owner'})}));
vi.mock('@tanstack/react-query', () => ({useQueryClient: () => ({invalidateQueries: vi.fn()})}));
vi.mock('@/integrations/supabase/client', () => ({supabase: {auth: {getSession: async () => ({data: {session: {user: {id:'owner'}, access_token:'test'}}})}, from: () => ({select: () => ({eq: () => ({single: async () => ({data:{username:'owner',cover_url:'https://media.fun.rich/owner/old.jpg'}})})}), update: m.update})}}));
vi.mock('@/utils/r2Upload', () => ({uploadToR2: m.upload, deleteFromR2: m.remove}));
vi.mock('@/utils/imageCompression', () => ({compressImage: m.compress, FILE_LIMITS:{IMAGE_MAX_SIZE:100000,COVER_MAX_WIDTH:1702,COVER_MAX_HEIGHT:630}}));
vi.mock('@/i18n/LanguageContext', () => ({useLanguage: () => ({t: (key:string) => key, tDynamic: (v:{vi:string}) => v.vi})}));
vi.mock('../CoverCropper', () => ({CoverCropper: ({onCropComplete,onCancel}:any) => <div role="dialog"><button onClick={onCancel}>Cancel crop</button><button onClick={() => onCropComplete(m.blob)}>Apply crop</button></div>}));
vi.mock('../AvatarCropper', () => ({AvatarCropper: () => null}));
vi.mock('../DeleteAccountDialog', () => ({DeleteAccountDialog: () => null}));
vi.mock('../SocialLinksEditor', () => ({SocialLinksEditor: () => null}));
vi.mock('@/lib/tokens', () => ({WALLET_TOKENS:[]}));
vi.mock('sonner', () => ({toast:{error:vi.fn(),success:vi.fn(),loading:vi.fn(),dismiss:vi.fn()}}));
beforeEach(() => {
  m.upload.mockResolvedValue({url:'https://media.fun.rich/owner/new.jpg'});
  m.compress.mockResolvedValue(m.blob);
  m.save.mockResolvedValue({error:null}); m.update.mockReturnValue({eq:m.save});
  vi.stubGlobal('URL', Object.assign(URL, {createObjectURL:vi.fn(() => 'blob:cover'), revokeObjectURL:vi.fn()}));
});
afterEach(() => {cleanup();vi.clearAllMocks();vi.unstubAllGlobals();});
async function chooseCover() {
  const result=render(<EditProfile />);
  await waitFor(() => expect(screen.getByDisplayValue('owner')).toBeTruthy());
  fireEvent.change(result.container.querySelector('#cover')!, {target:{files:[new File(['original'], 'cover.png', {type:'image/png'})]}});
  return result;
}
it('opens framing first; cancelling never uploads or updates the profile', async () => {
  await chooseCover();
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(m.upload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel crop'));
  expect(m.update).not.toHaveBeenCalled();
});
it('uploads the cropped image and keeps the old cover if profile saving fails', async () => {
  m.save.mockResolvedValue({error:new Error('save failed')});
  await chooseCover();
  fireEvent.click(screen.getByText('Apply crop'));
  await waitFor(() => expect(m.save).toHaveBeenCalledWith('id','owner'));
  expect((m.compress.mock.calls[0][0] as File).size).toBe(m.blob.size);
  expect(m.remove).not.toHaveBeenCalled();
});
