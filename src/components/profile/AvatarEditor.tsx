import { useState, useRef, useId } from 'react';
import { Camera } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { AvatarCropper } from './AvatarCropper';
import { AvatarViewer } from '@/components/ui/AvatarViewer';
import logger from '@/lib/logger';

interface AvatarEditorProps {
  userId: string;
  currentAvatarUrl?: string | null;
  username?: string;
  onAvatarUpdated: (newUrl: string) => void;
  size?: 'default' | 'large' | 'xl';
}

export function AvatarEditor({ 
  userId, 
  currentAvatarUrl, 
  username,
  onAvatarUpdated,
  size = 'large'
}: AvatarEditorProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [showViewer, setShowViewer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Plain id without useId's special characters («r0» / :r0:): some
  // mobile browsers fail to match label htmlFor to such ids, and the
  // tap then opens nothing.
  const fileInputId = `avatar-file-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh phải nhỏ hơn 5MB');
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCropImage(reader.result as string);
    };
    reader.readAsDataURL(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const createAvatarPost = async (newAvatarUrl: string, accessToken: string) => {
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      await fetch(`${supabaseUrl}/functions/v1/create-post`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          content: '📸 đã cập nhật ảnh đại diện.',
          visibility: 'public',
          image_url: newAvatarUrl,
          media_urls: [{ url: newAvatarUrl, type: 'image' }],
        }),
      });
      logger.debug('[AvatarEditor] Avatar update post created');
    } catch (err) {
      logger.warn('[AvatarEditor] Failed to create avatar post:', err);
    }
  };

  const handleCropComplete = async (croppedImageBlob: Blob) => {
    setIsUploading(true);
    // Keep the crop dialog open until the save truly finishes. Closing it
    // first left mobile users with only a tiny spinner and a short-lived
    // toast, so a failed upload looked like nothing happened.
    try {
      let { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        // Mobile sessions expire quietly in the background; try one refresh
        // before asking the user to sign in again.
        const refreshed = await supabase.auth.refreshSession();
        session = refreshed.data.session;
        sessionError = refreshed.error;
      }
      if (sessionError || !session) {
        logger.error('[AvatarEditor] Session error:', sessionError);
        throw new Error('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại rồi thử lại');
      }

      const key = `avatars/${userId}/avatar-${Date.now()}.jpg`;
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const formData = new FormData();
      formData.append('file', croppedImageBlob, `avatar-${Date.now()}.jpg`);
      formData.append('key', key);
      formData.append('contentType', 'image/jpeg');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      let response: Response;
      try {
        response = await fetch(`${supabaseUrl}/functions/v1/upload-to-r2`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': supabaseKey,
          },
          body: formData,
          signal: controller.signal,
        });
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
          throw new Error('Tải lên quá lâu, vui lòng kiểm tra mạng và thử lại');
        }
        throw new Error('Không kết nối được máy chủ, vui lòng thử lại');
      }
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        logger.error('[AvatarEditor] Upload edge function error:', response.status, errData);
        throw new Error(errData.error || `Upload thất bại: HTTP ${response.status}`);
      }

      const result = await response.json();
      logger.debug('[AvatarEditor] Avatar uploaded to R2:', result.url);

      // Read the row back: an update that matches no row returns no error,
      // so without this check we could report success while the old
      // avatar is still saved on the profile.
      const { data: updatedProfile, error } = await supabase
        .from('profiles')
        .update({ avatar_url: result.url })
        .eq('id', userId)
        .select('avatar_url')
        .maybeSingle();

      if (error) {
        logger.error('[AvatarEditor] Profile update error:', error);
        throw new Error(`Chưa ghi được ảnh mới vào hồ sơ: ${error.message}`);
      }
      if (!updatedProfile || updatedProfile.avatar_url !== result.url) {
        logger.error('[AvatarEditor] Profile update matched no row for user:', userId);
        throw new Error('Ảnh đã tải lên nhưng chưa ghi được vào hồ sơ, vui lòng thử lại');
      }

      setCropImage(null);
      onAvatarUpdated(result.url);
      toast.success('Đã cập nhật ảnh đại diện');

      // Auto-create post about avatar change (fire-and-forget)
      createAvatarPost(result.url, session.access_token);
    } catch (error) {
      logger.error('[AvatarEditor] Error uploading avatar:', error);
      // Rethrow so the crop dialog stays open, shows the error in place
      // and lets the user retry with the same crop.
      throw error instanceof Error
        ? error
        : new Error('Không thể tải lên ảnh đại diện, vui lòng thử lại');
    } finally {
      setIsUploading(false);
    }
  };

  const sizeClasses = size === 'xl'
    ? 'w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52'
    : size === 'large' 
      ? 'w-32 h-32 md:w-44 md:h-44' 
      : 'w-24 h-24';
  
  // On phones the whole avatar block is scaled to 0.64 (ProfileHeader), so
  // a 36px button renders as a ~23px touch target. Use a larger hit area
  // below md and keep the desktop size/position exactly as before.
  const buttonSizeClasses = size === 'xl'
    ? 'w-14 h-14 bottom-1 right-1 md:w-10 md:h-10 md:bottom-3 md:right-3'
    : size === 'large'
      ? 'w-14 h-14 bottom-0 right-0 md:w-9 md:h-9 md:bottom-2 md:right-2'
      : 'w-11 h-11 bottom-0 right-0 md:w-7 md:h-7 md:bottom-1 md:right-1';

  const iconSizeClasses = size === 'xl' ? 'w-5 h-5' : size === 'large' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <>
      <div className="relative">
        <div 
          className={`rounded-full p-1 ${currentAvatarUrl ? 'cursor-pointer' : ''}`}
          style={{
            background: 'linear-gradient(135deg, #166534 0%, #22c55e 50%, #16a34a 100%)'
          }}
          onClick={() => { if (currentAvatarUrl) setShowViewer(true); }}
        >
          <Avatar 
            className={`${sizeClasses} border-4 border-white`}
          >
            {currentAvatarUrl && <AvatarImage src={currentAvatarUrl} />}
            <AvatarFallback className="text-4xl md:text-5xl bg-primary text-white">
              {username?.[0]?.toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
        </div>
        
        {/* The file input lives INSIDE the camera label and covers the
            whole touch target, so the tap lands directly on the input
            itself. Indirect routes failed silently on phones in turn:
            programmatic click on a display:none input (pre-PR #320),
            then label htmlFor pointing at a 1px input outside the label
            with a useId id full of special characters (iPhone 15, app
            and Chrome, still no picker). Direct tap on a rendered,
            full-size (transparent) input is the pattern mobile browsers
            honour. */}
        <label
          htmlFor={isUploading ? undefined : fileInputId}
          onClick={(e) => e.stopPropagation()}
          className={`absolute ${buttonSizeClasses} bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300 transition-colors z-30 touch-manipulation overflow-hidden ${isUploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
          aria-label="Thay đổi ảnh đại diện"
          aria-disabled={isUploading}
        >
          {isUploading ? (
            <div className="w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin pointer-events-none" />
          ) : (
            <Camera className={`${iconSizeClasses} pointer-events-none`} />
          )}
          <input
            id={fileInputId}
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            disabled={isUploading}
            className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
            aria-hidden="true"
            tabIndex={-1}
          />
        </label>
      </div>

      {/* Avatar Viewer Dialog */}
      <AvatarViewer
        imageUrl={currentAvatarUrl}
        isOpen={showViewer}
        onClose={() => setShowViewer(false)}
        fallbackText={username?.[0]?.toUpperCase() || 'U'}
      />

      {/* Avatar Cropper Dialog */}
      {cropImage && (
        <AvatarCropper
          image={cropImage}
          onCropComplete={handleCropComplete}
          onCancel={() => setCropImage(null)}
        />
      )}
    </>
  );
}
