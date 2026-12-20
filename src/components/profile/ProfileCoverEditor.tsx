import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PenSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/i18n/LanguageContext';
import { uploadToR2, deleteFromR2 } from '@/utils/r2Upload';
import { compressImage, FILE_LIMITS } from '@/utils/imageCompression';
import { toast } from 'sonner';
import { CoverCropper } from './CoverCropper';

export function ProfileCoverEditor({ userId, coverUrl, onCoverUpdated }: {
  userId: string; coverUrl?: string | null; onCoverUpdated: (url: string) => void;
}) {
  const { userId: authUserId } = useCurrentUser();
  const activeUserId = useRef(authUserId);
  activeUserId.current = authUserId;
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverCrop, setCoverCrop] = useState<{image: string; userId: string} | null>(null);
  useEffect(() => { setCoverCrop(null); }, [authUserId, userId]);
  useEffect(() => () => { if (coverCrop) URL.revokeObjectURL(coverCrop.image); }, [coverCrop]);

  const handleCoverUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !userId || userId !== authUserId || uploadingCover) return;
    if (!file.type.startsWith('image/')) { toast.error(t('coverEditor_chooseFile')); return; }
    if (file.size > FILE_LIMITS.IMAGE_MAX_SIZE) { toast.error(t('fileTooLarge')); return; }
    setCoverCrop({ image: URL.createObjectURL(file), userId });
  };

  const handleCoverCropComplete = async (blob: Blob) => {
    if (!coverCrop || coverCrop.userId !== userId || userId !== authUserId) return;
    const targetUserId = coverCrop.userId;
    setCoverCrop(null);
    try {
      setUploadingCover(true);

      if (!userId) throw new Error('No user found');

      // Get session for access token
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || session.user.id !== targetUserId) {
        toast.error(t('loginToUpload'));
        setUploadingCover(false);
        return;
      }

      // Compress cover image
      toast.loading(t('compressing'));
      const compressed = await compressImage(new File([blob], 'cover.jpg', {type: 'image/jpeg'}), {
        maxWidth: FILE_LIMITS.COVER_MAX_WIDTH,
        maxHeight: FILE_LIMITS.COVER_MAX_HEIGHT,
        quality: 0.85,
      });
      toast.dismiss();

      const coverFile = new File([compressed], 'cover.jpg', { type: 'image/jpeg' });
      const result = await uploadToR2(coverFile, 'avatars', `${targetUserId}/cover-${Date.now()}.jpg`, session.access_token);

      if (activeUserId.current !== targetUserId) return;
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ cover_url: result.url })
        .eq('id', targetUserId);
      if (updateError) throw updateError;
      if (activeUserId.current !== targetUserId) return;
      // Only remove the replaced image after the new cover is saved successfully.
      if (coverUrl) {
        try { await deleteFromR2(coverUrl.split('/').slice(-2).join('/')); }
        catch (error) { console.error('Error deleting old cover:', error); }
      }
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      onCoverUpdated(result.url);
      toast.success(t('coverUpdated'));
    } catch (error) {
      toast.error(t('coverUploadFailed'));
    } finally {
      setUploadingCover(false);
    }
  };

  return <>
    {/* Top-left: the Honor Board overlays the cover's right side, so the edit
        button lives in the free top-left corner instead of bottom-right. */}
    <Button type="button" size="sm" variant="secondary" className="absolute top-2 left-2 shadow-sm"
      aria-label={t('editCoverBtn')} disabled={uploadingCover} onClick={() => inputRef.current?.click()}>
      <PenSquare className="h-4 w-4 sm:mr-2" />
      <span className="hidden sm:inline">{uploadingCover ? t('loadingShort') : t('editCoverBtn')}</span>
      <span className="sr-only sm:hidden">{t('editCoverBtn')}</span>
    </Button>
    <input ref={inputRef} aria-label={t('editCoverBtn')} type="file" accept="image/*" className="hidden" disabled={uploadingCover} onChange={handleCoverUpload} />
    {coverCrop && <CoverCropper image={coverCrop.image} onCropComplete={handleCoverCropComplete} onCancel={() => setCoverCrop(null)} />}
  </>;
}
