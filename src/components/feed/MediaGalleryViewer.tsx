import { usePostMediaViewer } from './PostMediaViewerContext';
import { parsePostVideoLocator } from '@/utils/postVideoPlayback';
import { downloadOptimizedPostVideo } from '@/utils/postVideoReadClient';
import { OptimizedPostVideoPlayer } from './OptimizedPostVideoPlayer';
import { memo, useEffect, useLayoutEffect, useRef, Suspense } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight, X, Play, Download } from 'lucide-react';
import { SocialVideoPlayer } from '@/components/ui/SocialVideoPlayer';
import { downloadChunkedVideo, downloadCloudflareMp4 } from '@/utils/chunkedVideoDownload';
import { lazyNamedWithChunkRecovery } from '@/lib/appUpdateRecovery';

// Lazy load ChunkedVideoPlayer for gallery
const ChunkedVideoPlayer = lazyNamedWithChunkRecovery(
  () => import('@/modules/live/components/ChunkedVideoPlayer'),
  'ChunkedVideoPlayer',
);
const ReplayPlayer = lazyNamedWithChunkRecovery(
  () => import('@/components/ui/ReplayPlayer'),
  'ReplayPlayer',
);

/** Detect if a URL points to a chunked recording manifest */
function isChunkedManifestUrl(url: string): boolean {
  return url.endsWith('manifest.json') || /\/recordings\/[^/]+\/manifest\.json/.test(url);
}

function isHlsUrl(url: string): boolean {
  return /\.m3u8(?:\?|$)/i.test(url);
}

function isAppleMobileSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const appleMobile = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return appleMobile && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

interface MediaItem {
  url: string;
  type: 'image' | 'video';
  poster?: string;
  isLiveReplay?: boolean;
  aspectRatio?: 'landscape_16_9' | 'portrait_9_16' | 'square';
}

interface MediaGalleryViewerProps {
  media: MediaItem[];
  isOpen: boolean;
  onClose: () => void;
  currentIndex: number;
  onPrev: () => void;
  onNext: () => void;
  setIndex?: (index: number) => void;
  restoreFocus?: () => void;
}

export const MediaGalleryViewer = memo(({ media, isOpen, onClose, currentIndex, onPrev, onNext, setIndex, restoreFocus }: MediaGalleryViewerProps) => {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const details = usePostMediaViewer();
  const pause = () => stageRef.current?.querySelectorAll('video').forEach(video => video.pause());
  const previous = () => { pause(); onPrev(); };
  const next = () => { pause(); onNext(); };
  const close = () => { pause(); onClose(); };

  useLayoutEffect(() => {
    if (!isOpen) return;
    const stage = stageRef.current;
    return () => stage?.querySelectorAll('video').forEach(video => video.pause());
  }, [isOpen, currentIndex]);
  useEffect(() => {
    if (!isOpen) return;
    const stopBackground = (event: Event) => {
      if (event.target instanceof HTMLVideoElement && !stageRef.current?.contains(event.target)) event.target.pause();
    };
    document.addEventListener('play', stopBackground, true);
    return () => document.removeEventListener('play', stopBackground, true);
  }, [isOpen]);

  if (!isOpen || media.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(currentIndex, media.length - 1));
  const currentMedia = media[safeIndex];

  const handleThumbnailClick = (index: number) => {
    if (setIndex) {
      pause();
      setIndex(index);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) close(); }}>
      <DialogContent onCloseAutoFocus={event => { if (restoreFocus) { event.preventDefault(); restoreFocus(); } }} aria-describedby={undefined} onClick={event => event.stopPropagation()}
        onKeyDown={event => {
          const target = event.target as HTMLElement;
          if (target.closest('input, textarea, select, [contenteditable="true"], video, [data-media-player]')) return;
          if (event.key === 'ArrowLeft' && media.length > 1) { event.preventDefault(); previous(); }
          if (event.key === 'ArrowRight' && media.length > 1) { event.preventDefault(); next(); }
        }}
        className="post-media-viewer !fixed !inset-0 !m-0 !h-[100dvh] !max-h-none !w-full !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-0 !p-0 !gap-0 !overflow-hidden bg-media text-media-foreground [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">{t('mdgViewerTitle')}</DialogTitle>
        <div className={details ? 'grid h-full min-h-0 grid-rows-[minmax(240px,55dvh)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-1 xl:grid-cols-[minmax(0,1fr)_420px]' : 'h-full min-h-0'}>
        <div ref={stageRef} data-testid="media-viewer-stage" className="relative flex h-full min-h-0 min-w-0 items-center justify-center overflow-hidden bg-media"
          onTouchStart={event => { const point = event.touches[0]; touch.current = { x: point.clientX, y: point.clientY }; }}
          onTouchEnd={event => {
            const start = touch.current; touch.current = null;
            if (!start || event.target instanceof HTMLElement && event.target.closest('[data-media-player], button, a')) return;
            const point = event.changedTouches[0];
            const dx = point.clientX - start.x, dy = point.clientY - start.y;
            if (media.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0) next(); else previous(); }
          }}>
          {/* Close + Download buttons */}
          <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
            {currentMedia.type === 'video' && (
              parsePostVideoLocator(currentMedia.url) ? (
                <button onClick={() => { void downloadOptimizedPostVideo(currentMedia.url).catch(() => {}); }} className="rounded-full bg-secondary p-2 text-secondary-foreground" title={t('mdgDownloadVideo')}><Download className="h-5 w-5" /></button>
              ) : isChunkedManifestUrl(currentMedia.url) ? (
                <button
                  onClick={() => downloadChunkedVideo(currentMedia.url)}
                  className="w-10 h-10 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
                  title={t('mdgDownloadVideo')}
                >
                  <Download className="w-5 h-5" />
                </button>
              ) : isHlsUrl(currentMedia.url) ? (
                <button
                  onClick={() => downloadCloudflareMp4(currentMedia.url)}
                  className="w-10 h-10 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
                  title={t('mdgDownloadMp4')}
                >
                  <Download className="w-5 h-5" />
                </button>
              ) : (
                <a
                  href={currentMedia.url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
                  title={t('mdgDownloadVideo')}
                >
                  <Download className="w-5 h-5" />
                </a>
              )
            )}
            <button
              onClick={close}
              aria-label={t('close')}
              className="w-10 h-10 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Counter */}
          <div className="absolute top-4 left-4 z-50 bg-media/70 px-3 py-1 rounded-full text-media-foreground text-sm">
            {safeIndex + 1} / {media.length}
          </div>

          {/* Previous button */}
          {media.length > 1 && (
            <button
              onClick={previous}
              aria-label={t('mdgPreviousMedia')}
              className="absolute left-4 z-50 w-12 h-12 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
          )}

          {/* Media content */}
          <div key={`${safeIndex}:${currentMedia.url}`} data-media-player={currentMedia.type === 'video' ? 'true' : undefined} className="media-viewer-content flex h-full min-h-0 w-full items-center justify-center px-14 pb-20 pt-16 relative">
            {currentMedia.type === 'video' ? (
              parsePostVideoLocator(currentMedia.url) ? (
                <OptimizedPostVideoPlayer src={currentMedia.url} poster={currentMedia.poster} className="max-h-full max-w-full" />
              ) : isHlsUrl(currentMedia.url) ? (
                <Suspense fallback={<div className="w-full h-full bg-muted animate-pulse" />}>
                  <ReplayPlayer
                    src={currentMedia.url}
                    poster={currentMedia.poster}
                    className="max-w-full max-h-full"
                    autoPlay
                    controls
                  />
                </Suspense>
              ) : isChunkedManifestUrl(currentMedia.url) && isAppleMobileSafari() ? (
                <div className="flex h-full max-h-full w-full items-center justify-center bg-media p-4 text-center text-sm text-media-foreground/80">
                  {t('mdgReplayProcessing')}
                </div>
              ) : isChunkedManifestUrl(currentMedia.url) ? (
                <Suspense fallback={<div className="w-full h-full bg-muted animate-pulse" />}>
                  <ChunkedVideoPlayer
                    manifestUrl={currentMedia.url}
                    className="max-w-full max-h-full"
                    autoPlay
                    controls
                  />
                </Suspense>
              ) : (
                <>
                  <SocialVideoPlayer
                    videoRef={videoRef as React.RefObject<HTMLVideoElement>}
                    showControls
                    className="max-w-full max-h-full"
                  >
                    <video
                      ref={videoRef}
                      key={currentMedia.url}
                      src={currentMedia.url}
                      autoPlay
                      playsInline
                      className="max-w-full max-h-full object-contain"
                    />
                  </SocialVideoPlayer>
                </>
              )
            ) : (
              <img
                key={currentMedia.url}
                src={currentMedia.url}
                alt={`Media ${safeIndex + 1}`}
                className="max-w-full max-h-full object-contain"
              />
            )}
          </div>

          {/* Next button */}
          {media.length > 1 && (
            <button
              onClick={next}
              aria-label={t('mdgNextMedia')}
              className="absolute right-4 z-50 w-12 h-12 bg-media/70 hover:bg-media rounded-full flex items-center justify-center text-media-foreground transition-colors"
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          )}

          {/* Thumbnail strip for many images */}
          {media.length > 4 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1 max-w-full overflow-x-auto p-2 bg-media/70 rounded-lg">
              {media.map((item, index) => (
                <button
                  key={index}
                  aria-label={t('mdgChooseMedia', { index: index + 1, count: media.length })}
                  aria-current={index === safeIndex ? 'true' : undefined}
                  onClick={() => handleThumbnailClick(index)}
                  className={`w-12 h-12 flex-shrink-0 rounded overflow-hidden border-2 transition-all ${
                    index === safeIndex ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                {item.type === 'video' ? (
                    item.poster ? (
                      <img src={item.poster} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-muted flex items-center justify-center">
                        <Play className="w-4 h-4 text-media-foreground/70" />
                      </div>
                    )
                  ) : (
                    <img src={item.url} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        {details && <aside aria-label={t('mdgPostDetails')} className="min-h-0 overflow-y-auto overscroll-contain bg-background text-foreground border-l border-border [overflow-wrap:anywhere]">
          {details.renderDetails(close)}
        </aside>}
        </div>
      </DialogContent>
    </Dialog>
  );
});

MediaGalleryViewer.displayName = 'MediaGalleryViewer';
