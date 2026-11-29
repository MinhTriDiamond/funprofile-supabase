import { useState, useRef, Suspense } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2 } from '@/utils/r2Upload';
import { Button } from '@/components/ui/button';
import { Image, Video, X, Smile, Sticker } from 'lucide-react';
import { toast } from 'sonner';
import { compressImage, FILE_LIMITS, getVideoDuration } from '@/utils/imageCompression';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { lazyWithChunkRecovery } from '@/lib/appUpdateRecovery';

const GifPicker = lazyWithChunkRecovery(() => import('./GifPicker'), 'GifPicker');
const StickerPicker = lazyWithChunkRecovery(() => import('./StickerPicker'), 'StickerPicker');

interface CommentMediaUploadProps {
  onMediaUploaded: (url: string, type: 'image' | 'video') => void;
  onMediaRemoved: () => void;
  onGifSelect?: (gifUrl: string) => void;
  onStickerSelect?: (stickerUrl: string) => void;
}

export const CommentMediaUpload = ({ 
  onMediaUploaded, 
  onMediaRemoved,
  onGifSelect,
  onStickerSelect,
}: CommentMediaUploadProps) => {
  const { t } = useLanguage();
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ url: string; type: 'image' | 'video' } | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const pickerOpener = useRef<HTMLElement | null>(null);
  const closePicker = () => { setShowGifPicker(false); setShowStickerPicker(false); };
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Get session for access token
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error(t('commentMediaNeedLogin'));
      return;
    }

    setUploading(true);

    try {
      let fileToUpload = file;

      if (type === 'image') {
        // Validate original size
        if (file.size > FILE_LIMITS.IMAGE_MAX_SIZE) {
          toast.error('Image must be less than 100MB');
          setUploading(false);
          return;
        }

        // Compress image
        toast.loading('Compressing image...');
        fileToUpload = await compressImage(file, {
          maxWidth: FILE_LIMITS.POST_IMAGE_MAX_WIDTH,
          maxHeight: FILE_LIMITS.POST_IMAGE_MAX_HEIGHT,
          quality: 0.85,
        });
        toast.dismiss();
      } else {
        // Video validation
        if (file.size > FILE_LIMITS.VIDEO_MAX_SIZE) {
          toast.error('Video must be less than 2GB');
          setUploading(false);
          return;
        }

        // Check video duration
        try {
          const duration = await getVideoDuration(file);
          if (duration > FILE_LIMITS.VIDEO_MAX_DURATION) {
            toast.error('Video must be less than 120 minutes');
            setUploading(false);
            return;
          }
        } catch (err) {
          console.error('Error checking video duration:', err);
        }
      }

      const result = await uploadToR2(fileToUpload, 'comment-media', undefined, session.access_token);

      setPreview({ url: result.url, type });
      onMediaUploaded(result.url, type);
      toast.success('Media uploaded!');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload media');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    setPreview(null);
    onMediaRemoved();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <Dialog open={showGifPicker || showStickerPicker} onOpenChange={(open) => { if (!open) closePicker(); }}>
        <DialogContent
          data-comment-media-picker
          className="inset-auto left-1/2 top-1/2 bottom-auto -translate-x-1/2 -translate-y-1/2 flex w-[min(360px,calc(100vw-32px))] max-h-[calc(100dvh-32px)] gap-0 overflow-hidden rounded-xl border-0 p-0 pb-0 sm:w-[min(360px,calc(100vw-32px))] sm:max-w-none sm:max-h-[calc(100dvh-32px)] sm:overflow-hidden sm:p-0 sm:pb-0 [&>button]:hidden"
          overlayClassName="bg-background/60 backdrop-blur-sm"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            pickerOpener.current?.focus({ preventScroll: true });
          }}
        >
          <DialogTitle className="sr-only">{showGifPicker ? 'GIF' : 'Stickers'}</DialogTitle>
          <DialogDescription className="sr-only">{showGifPicker ? 'Search and choose a GIF for your comment' : 'Choose a sticker for your comment'}</DialogDescription>
          <Suspense fallback={<div className="w-full h-48 bg-card rounded-xl animate-pulse" />}>
            {showGifPicker ? <GifPicker
              onSelect={(url) => { onGifSelect?.(`g:${url}`); closePicker(); }}
              onClose={closePicker}
            /> : showStickerPicker ? <StickerPicker
              onSelect={(url) => { onStickerSelect?.(`s:${url}`); closePicker(); }}
              onClose={closePicker}
            /> : null}
          </Suspense>
        </DialogContent>
      </Dialog>

      {!preview && (
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileSelect(e, 'image')}
            className="hidden"
            id="comment-image-upload"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => document.getElementById('comment-image-upload')?.click()}
            disabled={uploading}
            className="text-muted-foreground hover:text-foreground"
          >
            <Image className="w-4 h-4" />
          </Button>

          <input
            type="file"
            accept="video/*"
            onChange={(e) => handleFileSelect(e, 'video')}
            className="hidden"
            id="comment-video-upload"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => document.getElementById('comment-video-upload')?.click()}
            disabled={uploading}
            className="text-muted-foreground hover:text-foreground"
          >
            <Video className="w-4 h-4" />
          </Button>

          {/* GIF button */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => { pickerOpener.current = event.currentTarget; setShowGifPicker(true); setShowStickerPicker(false); }}
            className="text-muted-foreground hover:text-foreground text-xs font-bold"
          >
            GIF
          </Button>

          {/* Sticker button */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Stickers"
            onClick={(event) => { pickerOpener.current = event.currentTarget; setShowStickerPicker(true); setShowGifPicker(false); }}
            className="text-muted-foreground hover:text-foreground"
          >
            <Sticker className="w-4 h-4" />
          </Button>
        </div>
      )}

      {preview && (
        <div className="relative inline-block group">
          {preview.type === 'image' ? (
            <img 
              src={preview.url} 
              alt="Preview" 
              className="max-w-xs max-h-32 rounded-lg border border-border"
            />
          ) : (
            <video 
              src={preview.url} 
              className="max-w-xs max-h-32 rounded-lg border border-border"
            />
          )}
          <Button
            type="button"
            variant="destructive"
            size="icon"
            className="absolute -top-2 -right-2 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleRemove}
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      )}
    </div>
  );
};
