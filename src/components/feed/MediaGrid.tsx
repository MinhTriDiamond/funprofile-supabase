import { MediaGalleryViewer } from './MediaGalleryViewer';
import { usePostMediaViewer } from './PostMediaViewerContext';
import { useState, memo, useCallback, useRef, useEffect } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { LazyImage } from '@/components/ui/LazyImage';
import { FeedVideoPlayer } from './FeedVideoPlayer';
import { debugLivePost } from './livePostDebug';

interface MediaItem {
  url: string;
  type: 'image' | 'video';
  poster?: string;
  isLiveReplay?: boolean;
  aspectRatio?: 'landscape_16_9' | 'portrait_9_16' | 'square';
}

interface MediaGridProps {
  media: MediaItem[];
  feedId?: string;
}

/**
 * Optimized MediaGrid component with lazy loading
 * - Supports up to 80 media items
 * - Gallery viewer for browsing all media
 * - Automatically filters out broken media
 */
export const MediaGrid = memo(({ media: initialMedia, feedId }: MediaGridProps) => {
  const { t } = useLanguage();
  const viewerContext = usePostMediaViewer();
  const videoGridRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [photoRatios, setPhotoRatios] = useState<Record<string, number>>({});
  const [showViewer, setShowViewer] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(new Set());

  useEffect(() => {
    viewerContext?.onOpenChange(showViewer);
    return () => viewerContext?.onOpenChange(false);
  }, [showViewer]);

  // Filter out broken media
  const media = initialMedia.filter(item => !brokenUrls.has(item.url));

  // Track per-URL transient video errors so we do NOT blacklist a working video
  // because of a single abort/network blip (common when feed re-renders due to
  // realtime invalidations). Only blacklist on fatal codes (DECODE / SRC_NOT_SUPPORTED)
  // or after 3+ errors within 30s.
  const videoErrorStatsRef = useRef<Map<string, { count: number; firstAt: number }>>(new Map());
  const imageErrorOnceRef = useRef<Set<string>>(new Set());

  const handleMediaError = useCallback((url: string, code?: number) => {
    // Images / hard-fail callsites (no code provided): keep legacy behaviour but
    // require the same URL to fail at least twice to avoid spurious image aborts.
    if (typeof code !== 'number') {
      if (imageErrorOnceRef.current.has(url)) {
        setBrokenUrls(prev => (prev.has(url) ? prev : new Set(prev).add(url)));
      } else {
        imageErrorOnceRef.current.add(url);
      }
      return;
    }

    // MEDIA_ERR_ABORTED (1): ignore — almost always caused by src reassignment
    //   or unmount during loading, not a real failure.
    if (code === 1) return;

    // MEDIA_ERR_DECODE (3) / MEDIA_ERR_SRC_NOT_SUPPORTED (4): truly broken.
    if (code === 3 || code === 4) {
      debugLivePost('MediaGrid blacklist (fatal)', { url, code, feedId });
      setBrokenUrls(prev => (prev.has(url) ? prev : new Set(prev).add(url)));
      return;
    }

    // MEDIA_ERR_NETWORK (2) or unknown: rate-limit. Need 3+ errors within 30s
    // before we hide the video; otherwise transient network blips would
    // permanently kill a working stream.
    const now = Date.now();
    const stat = videoErrorStatsRef.current.get(url);
    if (!stat || now - stat.firstAt > 30_000) {
      videoErrorStatsRef.current.set(url, { count: 1, firstAt: now });
      return;
    }
    stat.count += 1;
    if (stat.count >= 3) {
      debugLivePost('MediaGrid blacklist (rate-limited)', { url, code, feedId, count: stat.count });
      videoErrorStatsRef.current.delete(url);
      setBrokenUrls(prev => (prev.has(url) ? prev : new Set(prev).add(url)));
    }
  }, [feedId]);

  // Memoise per-URL onError callbacks so their identity stays stable across
  // renders. Without this, every render hands FacebookVideoPlayer a fresh
  // arrow function, which re-triggers its useEffect, re-assigns video.src,
  // and synthesises spurious abort/error events — that was the root cause of
  // "video flashes briefly then disappears".
  const onErrorByUrlRef = useRef<Map<string, (code?: number) => void>>(new Map());
  const getOnError = useCallback((url: string) => {
    let fn = onErrorByUrlRef.current.get(url);
    if (!fn) {
      fn = (code?: number) => handleMediaError(url, code);
      onErrorByUrlRef.current.set(url, fn);
    }
    return fn;
  }, [handleMediaError]);
  const getOnImageError = useCallback((url: string) => () => handleMediaError(url), [handleMediaError]);

  if (media.length === 0) return null;

  const remainingCount = media.length - 4;

  const handleClick = (index: number) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.querySelectorAll('video').forEach(video => video.pause());
    setSelectedIndex(index);
    setShowViewer(true);
  };

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : media.length - 1));
  };

  const handleNext = () => {
    setSelectedIndex((prev) => (prev < media.length - 1 ? prev + 1 : 0));
  };

  // Photo tiles fit the complete image. Do not use the square cover transform:
  // a contained <img> cannot recover pixels already cropped by the CDN.
  if (media.every(item => item.type === 'image')) {
    const visible = media.slice(0, 5);
    const leadRatio = Math.max(0.65, Math.min(2, photoRatios[media[0].url] || 16 / 10));
    return <>
      <div data-testid="photo-grid" className={`grid gap-px overflow-hidden bg-border ${visible.length >= 5 ? 'grid-cols-6' : 'grid-cols-2'}`}>
        {visible.map((item, index) => {
          const isLead = visible.length === 1 || (visible.length === 3 && index === 0);
          const span = visible.length >= 5 ? (index < 2 ? 'col-span-3' : 'col-span-2') : isLead ? 'col-span-2' : '';
          const extra = media.length - visible.length;
          return <button key={`${item.url}:${index}`} type="button" data-photo-tile={index}
            className={`relative min-w-0 overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${span}`}
            style={{ aspectRatio: isLead ? leadRatio : visible.length === 3 ? 16 / 10 : 1 }}
            aria-label={t('mdgOpenImage', { index: index + 1, count: media.length })}
            onClick={event => { event.stopPropagation(); handleClick(index); }}>
            <LazyImage src={item.url} alt={t('mdgOpenImage', { index: index + 1, count: media.length })}
              className="h-full w-full [&_img]:object-contain" hideOnError
              onLoad={event => {
                const image = event.currentTarget;
                if (image.naturalWidth && image.naturalHeight) {
                  const ratio = image.naturalWidth / image.naturalHeight;
                  setPhotoRatios(previous => previous[item.url] === ratio ? previous : { ...previous, [item.url]: ratio });
                }
              }}
              onLoadError={getOnImageError(item.url)} transformPreset="post" />
            {index === visible.length - 1 && extra > 0 && <span className="absolute bottom-2 right-2 rounded-full bg-media/80 px-3 py-1 text-lg font-semibold text-media-foreground">+{extra}</span>}
          </button>;
        })}
      </div>
      <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })} media={media} isOpen={showViewer} onClose={() => setShowViewer(false)} currentIndex={selectedIndex} onPrev={handlePrev} onNext={handleNext} setIndex={setSelectedIndex} />
    </>;
  }

  // Single media
  if (media.length === 1) {
    const item = media[0];
    return (
      <>
        {item.type === 'video' ? (
            <FeedVideoPlayer
              src={item.url}
              onOpenViewer={() => handleClick(0)}
              poster={item.poster}
              
              isLiveReplay={item.isLiveReplay}
              aspectRatio={item.aspectRatio}
              feedId={feedId}
              onError={getOnError(item.url)}
            />
        ) : (
          <div 
            className="cursor-pointer"
            onClick={() => handleClick(0)}
          >
            <LazyImage
              src={item.url}
              alt="Post media"
              className="w-full max-h-[600px] bg-black"
              hideOnError
              onLoadError={getOnImageError(item.url)}
              transformPreset="post"
            />
          </div>
        )}
        <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })}
          media={media}
          isOpen={showViewer}
          onClose={() => setShowViewer(false)}
          currentIndex={selectedIndex}
          onPrev={handlePrev}
          onNext={handleNext}
          setIndex={setSelectedIndex}
        />
      </>
    );
  }

  // Two media
  if (media.length === 2) {
    return (
      <>
        <div ref={videoGridRef} className="grid grid-cols-2 gap-1">
          {media.map((item, index) => (
            <div key={item.url} className="aspect-square overflow-hidden">
              {item.type === 'video' ? (
                <div onClick={() => handleClick(index)} className="cursor-pointer h-full">
                <FeedVideoPlayer
                    src={item.url}
              onOpenViewer={() => handleClick(index)}
                    poster={item.poster}
                    isLiveReplay={item.isLiveReplay}
                    aspectRatio={item.aspectRatio}
                    feedId={feedId}
                    compact
                    onError={getOnError(item.url)}
                  />
                </div>
              ) : (
                <button type="button" aria-label={t('mdgOpenImage', { index: index + 1, count: media.length })} onClick={event => { event.stopPropagation(); handleClick(index); }} className="cursor-pointer h-full w-full">
                  <LazyImage
                    src={item.url}
                    alt={`Media ${index + 1}`}
                    className="w-full h-full hover:opacity-95 transition-opacity"
                    hideOnError
                    onLoadError={getOnImageError(item.url)}
                    transformPreset="post"
                  />
                </button>
              )}
            </div>
          ))}
        </div>
        <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })}
          media={media}
          isOpen={showViewer}
          onClose={() => setShowViewer(false)}
          currentIndex={selectedIndex}
          onPrev={handlePrev}
          onNext={handleNext}
          setIndex={setSelectedIndex}
        />
      </>
    );
  }

  // Three videos: one full-width lead, then two equal previews. The tile owns
  // its geometry; portrait/square players must fit it instead of sizing the row.
  if (media.length === 3 && media.every(item => item.type === 'video')) {
    return <>
      <div ref={videoGridRef} data-testid="three-video-grid" className="grid grid-cols-2 gap-px overflow-hidden bg-border">
        {media.map((item, index) => (
          <div key={item.url} data-video-tile={index} className={`relative min-w-0 aspect-video overflow-hidden bg-media ${index === 0 ? 'col-span-2' : ''}`}
            onClick={event => { event.stopPropagation(); handleClick(index); }}>
            <FeedVideoPlayer
              src={item.url}
              onOpenViewer={() => handleClick(index)} poster={item.poster} isLiveReplay={item.isLiveReplay} aspectRatio={item.aspectRatio}
              feedId={feedId} itemId={feedId ? `${feedId}:media:${index}` : undefined}
              className="h-full max-h-none max-w-none aspect-auto rounded-none" compact={index > 0} previewOnly={index > 0}
              onError={getOnError(item.url)}
            />

          </div>
        ))}
      </div>
      <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })} media={media} isOpen={showViewer} onClose={() => setShowViewer(false)} currentIndex={selectedIndex} onPrev={handlePrev} onNext={handleNext} setIndex={setSelectedIndex} />
    </>;
  }

  // Three media - Image 1 on top left, Image 2 on top right, Image 3 on bottom left
  if (media.length === 3) {
    return (
      <>
        <div ref={videoGridRef} className="grid grid-cols-2 grid-rows-2 gap-1">
          {/* Image 1 - Top left */}
          <div className="aspect-square overflow-hidden">
            {media[0].type === 'video' ? (
              <div onClick={() => handleClick(0)} className="cursor-pointer h-full">
                <FeedVideoPlayer
                    src={media[0].url}
              onOpenViewer={() => handleClick(0)}
                    poster={media[0].poster}
                    isLiveReplay={media[0].isLiveReplay}
                    aspectRatio={media[0].aspectRatio}
                    feedId={feedId}
                  compact
                  onError={getOnError(media[0].url)}
                />
              </div>
            ) : (
              <button type="button" aria-label={t('mdgOpenImage', { index: 0 + 1, count: media.length })} onClick={event => { event.stopPropagation(); handleClick(0); }} className="cursor-pointer h-full w-full">
                <LazyImage
                  src={media[0].url}
                  alt="Media 1"
                  className="w-full h-full hover:opacity-95"
                  hideOnError
                  onLoadError={getOnImageError(media[0].url)}
                  transformPreset="post"
                />
                </button>
            )}
          </div>
          {/* Image 2 - Top right, spans 2 rows */}
          <div className="row-span-2 aspect-auto overflow-hidden">
            {media[1].type === 'video' ? (
              <div onClick={() => handleClick(1)} className="cursor-pointer h-full">
                <FeedVideoPlayer
                    src={media[1].url}
              onOpenViewer={() => handleClick(1)}
                    poster={media[1].poster}
                    isLiveReplay={media[1].isLiveReplay}
                    aspectRatio={media[1].aspectRatio}
                    feedId={feedId}
                  compact
                  onError={getOnError(media[1].url)}
                />
              </div>
            ) : (
              <button type="button" aria-label={t('mdgOpenImage', { index: 1 + 1, count: media.length })} onClick={event => { event.stopPropagation(); handleClick(1); }} className="cursor-pointer h-full w-full">
                <LazyImage
                  src={media[1].url}
                  alt="Media 2"
                  className="w-full h-full hover:opacity-95"
                  hideOnError
                  onLoadError={getOnImageError(media[1].url)}
                  transformPreset="post"
                />
                </button>
            )}
          </div>
          {/* Image 3 - Bottom left */}
          <div className="aspect-square overflow-hidden">
            {media[2].type === 'video' ? (
              <div onClick={() => handleClick(2)} className="cursor-pointer h-full">
                <FeedVideoPlayer
                    src={media[2].url}
              onOpenViewer={() => handleClick(2)}
                    poster={media[2].poster}
                    isLiveReplay={media[2].isLiveReplay}
                    aspectRatio={media[2].aspectRatio}
                    feedId={feedId}
                  compact
                  onError={getOnError(media[2].url)}
                />
              </div>
            ) : (
              <button type="button" aria-label={t('mdgOpenImage', { index: 2 + 1, count: media.length })} onClick={event => { event.stopPropagation(); handleClick(2); }} className="cursor-pointer h-full w-full">
                <LazyImage
                  src={media[2].url}
                  alt="Media 3"
                  className="w-full h-full hover:opacity-95"
                  hideOnError
                  onLoadError={getOnImageError(media[2].url)}
                  transformPreset="post"
                />
                </button>
            )}
          </div>
        </div>
        <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })}
          media={media}
          isOpen={showViewer}
          onClose={() => setShowViewer(false)}
          currentIndex={selectedIndex}
          onPrev={handlePrev}
          onNext={handleNext}
          setIndex={setSelectedIndex}
        />
      </>
    );
  }

  // Four or more media
  return (
    <>
      <div ref={videoGridRef} className="grid grid-cols-2 gap-1">
        {media.slice(0, 4).map((item, index) => (
          <div 
            key={item.url} 
            className="aspect-square overflow-hidden relative"
          >
            {item.type === 'video' ? (
              <div onClick={() => handleClick(index)} className="cursor-pointer h-full">
                  <FeedVideoPlayer
                      src={item.url}
              onOpenViewer={() => handleClick(index)}
                      poster={item.poster}
                      isLiveReplay={item.isLiveReplay}
                      aspectRatio={item.aspectRatio}
                      feedId={feedId}
                  compact
                  onError={getOnError(item.url)}
                />
              </div>
            ) : (
              <button type="button" aria-label={t('mdgOpenImage', { index: index + 1, count: media.length })} onClick={event => { event.stopPropagation(); handleClick(index); }} className="cursor-pointer h-full w-full">
                <LazyImage
                  src={item.url}
                  alt={`Media ${index + 1}`}
                  className="w-full h-full hover:opacity-95"
                  hideOnError
                  onLoadError={getOnImageError(item.url)}
                  transformPreset="post"
                />
                </button>
            )}
            {index === 3 && remainingCount > 0 && (
              <div 
                className="absolute inset-0 bg-black/60 flex items-center justify-center cursor-pointer"
                onClick={() => handleClick(3)}
              >
                <span className="text-white text-3xl font-bold">+{remainingCount}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <MediaGalleryViewer restoreFocus={() => openerRef.current?.focus({ preventScroll: true })}
        media={media}
        isOpen={showViewer}
        onClose={() => setShowViewer(false)}
        currentIndex={selectedIndex}
        onPrev={handlePrev}
        onNext={handleNext}
        setIndex={setSelectedIndex}
      />
    </>
  );
});

MediaGrid.displayName = 'MediaGrid';

// Gallery viewer component for browsing all media
