import { useState, useCallback } from 'react';
import Cropper, { Point, Area } from 'react-easy-crop';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface AvatarCropperProps {
  image: string;
  // May be async: the dialog stays open with a saving state until the
  // returned promise settles, so a failed save can be retried in place.
  onCropComplete: (croppedImage: Blob) => Promise<void> | void;
  onCancel: () => void;
}

export const AvatarCropper = ({ image, onCropComplete, onCancel }: AvatarCropperProps) => {
  const { t } = useLanguage();
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const onCropChange = (newCrop: Point) => {
    setCrop(newCrop);
  };

  const onZoomChange = (newZoom: number) => {
    setZoom(newZoom);
  };

  const onCropAreaComplete = useCallback((_croppedArea: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.src = url;
    });

  const getCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error(t('cropCanvasFail'));
    }

    // Giới hạn kích thước tối đa 1024x1024 để upload nhanh hơn
    const MAX_SIZE = 1024;
    const scale = Math.min(1, MAX_SIZE / Math.max(pixelCrop.width, pixelCrop.height));
    const outW = Math.round(pixelCrop.width * scale);
    const outH = Math.round(pixelCrop.height * scale);

    canvas.width = outW;
    canvas.height = outH;

    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      outW,
      outH
    );

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error(t('cropCanvasFail2')));
        },
        'image/jpeg',
        0.9
      );
    });
  };

  const handleCrop = async () => {
    if (!croppedAreaPixels) {
      toast.error(t('cropWaitImage'));
      return;
    }
    setIsProcessing(true);
    setSaveError(null);
    try {
      const croppedImage = await getCroppedImg(image, croppedAreaPixels);
      // Wait for the upload + profile save to finish. On success the parent
      // closes this dialog; on failure we stay open so the user can retry
      // with the same crop instead of starting over.
      await onCropComplete(croppedImage);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('cropUnknown');
      setSaveError(msg);
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={(open) => { if (!open && !isProcessing) onCancel(); }}>
      <DialogContent className="max-w-2xl w-full sm:w-full p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:p-6 max-h-[90dvh] overflow-y-auto flex flex-col gap-3">
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>{t('cropAvatarTitle')}</DialogTitle>
        </DialogHeader>
        <div 
          className="relative w-full shrink-0 bg-muted rounded-md overflow-hidden"
          style={{ height: 'min(45dvh, 400px)' }}
        >
          <Cropper
            image={image}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={onCropChange}
            onZoomChange={onZoomChange}
            onCropComplete={onCropAreaComplete}
            objectFit="contain"
          />
        </div>
        <div className="shrink-0 space-y-2">
          <label className="text-sm font-medium">{t('zoomLabel')}</label>
          <Slider
            value={[zoom]}
            min={1}
            max={3}
            step={0.1}
            disabled={isProcessing}
            onValueChange={(value) => setZoom(value[0])}
          />
        </div>
        {saveError && (
          <div
            role="alert"
            className="shrink-0 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {saveError}
          </div>
        )}
        <DialogFooter className="shrink-0 flex-row flex-wrap gap-2 sm:gap-2">
          <Button variant="outline" onClick={onCancel} disabled={isProcessing} className="flex-1 sm:flex-initial">
            {t('cancel')}
          </Button>
          <Button onClick={handleCrop} disabled={isProcessing} className="flex-1 sm:flex-initial">
            {isProcessing ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('savingImageBtn')}</>
            ) : (
              t('applyAction')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
