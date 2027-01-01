import { useEffect, memo, useRef, useCallback, useMemo, useState } from 'react';
import { FacebookNavbar } from '@/components/layout/FacebookNavbar';
import { LazyCreatePost } from '@/components/feed/LazyCreatePost';
import { FeedCollapsible } from '@/components/feed/FeedCollapsible';
import { useHomeFeedLayout } from '@/hooks/useHomeFeedLayout';
import { LovehubMarquee } from '@/components/feed/LovehubMarquee';
import { FacebookPostCard } from '@/components/feed/FacebookPostCard';
import { SharedPostCard } from '@/components/feed/SharedPostCard';
import { PendingPostCard } from '@/components/feed/PendingPostCard';
import { isOptimisticGhost } from '@/lib/optimisticFeed';
import { GiftCelebrationGroup } from '@/components/feed/GiftCelebrationGroup';
import { FeedPostViewportGate } from '@/components/feed/FeedPostViewportGate';
import { FacebookLeftSidebar } from '@/components/feed/FacebookLeftSidebar';
import { FacebookRightSidebar } from '@/components/feed/FacebookRightSidebar';
import { StoriesBar } from '@/components/feed/StoriesBar';
import { Skeleton } from '@/components/ui/skeleton';
import { useHomeButtonRefresh } from '@/hooks/useHomeButtonRefresh';
import { useFeedPosts } from '@/hooks/useFeedPosts';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import ScrollToTopButton from '@/components/common/ScrollToTopButton';
import { PullToRefreshContainer } from '@/components/common/PullToRefreshContainer';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { AccountUpgradeBanner } from '@/components/security/AccountUpgradeBanner';
import { SocialLinkReminderBanner } from '@/components/profile/SocialLinkReminderBanner';
import { DisplayNameReminderBanner } from '@/components/profile/DisplayNameReminderBanner';
import { GiftTransactionToast } from '@/components/feed/GiftTransactionToast';
import { NewUserSocialGuideDialog } from '@/components/onboarding/NewUserSocialGuideDialog';
import { LiveNowStrip } from '@/components/live/LiveNowStrip';
import { LuckyEnvelopeHomeBanner } from '@/components/feed/LuckyEnvelopeHomeBanner';
import { LuckyEnvelopeLeaderboard } from '@/components/feed/LuckyEnvelopeLeaderboard';
import { LuckyEnvelopeErrorBoundary } from '@/components/feed/LuckyEnvelopeErrorBoundary';


// Lightweight skeleton components
const SidebarSkeleton = memo(() => (
  <div className="space-y-3">
    <div className="fb-card p-4">
      <Skeleton className="h-6 w-32 mb-4" />
      <div className="space-y-2">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    </div>
  </div>
));
SidebarSkeleton.displayName = 'SidebarSkeleton';

const PostSkeleton = memo(() => (
  <div className="fb-card p-4">
    <div className="flex items-center gap-3 mb-4">
      <Skeleton className="w-10 h-10 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
    <Skeleton className="h-4 w-full mb-2" />
    <Skeleton className="h-4 w-3/4 mb-4" />
    <Skeleton className="h-48 w-full rounded-lg" />
  </div>
));
PostSkeleton.displayName = 'PostSkeleton';

const MemoLeftSidebar = memo(FacebookLeftSidebar);
MemoLeftSidebar.displayName = 'MemoLeftSidebar';

const MemoRightSidebar = memo(FacebookRightSidebar);
MemoRightSidebar.displayName = 'MemoRightSidebar';

const Feed = () => {
  const { userId: currentUserId } = useCurrentUser();
  const { t } = useLanguage();
  const feedScrollRef = useRef<HTMLElement>(null);
  const refreshingHome = useHomeButtonRefresh(feedScrollRef, currentUserId);
  const { isCompact, isReadingMode, reducedMotion } = useHomeFeedLayout();
  const [isLovehubHiddenMobile, setIsLovehubHiddenMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    let stored: string | null = null;
    try { stored = localStorage.getItem('fun:feed:hide-lovehub-mobile'); } catch { stored = null; }
    if (stored !== null) return stored === 'true';
    return window.matchMedia('(max-width: 767px)').matches;
  });
  const { 
    posts, 
    postStats, 
    isLoading, 
    isGiftLoading,
    isFetchingNextPage, 
    hasNextPage, 
    fetchNextPage, 
    refetch 
  } = useFeedPosts();
  const giftPosts = useMemo(
    () => posts.filter(p => !('_type' in p) && p.post_type === 'gift_celebration'),
    [posts],
  );
  const regularPosts = useMemo(
    () => posts.filter(p => ('_type' in p && p._type === 'shared') || (!('_type' in p) && p.post_type !== 'gift_celebration')),
    [posts],
  );

  // Intersection observer for infinite scroll
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);

  const loadNextPage = useCallback(() => {
    if (refreshingHome || !hasNextPage || isFetchingNextPage || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    fetchNextPage().finally(() => {
      loadingMoreRef.current = false;
    });
  }, [refreshingHome, hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-app-scroll]');
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadNextPage();
    }, {
      root,
      rootMargin: '900px 0px',
      threshold: 0,
    });

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [loadNextPage]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-app-scroll]');
    if (!root) return;

    let rafId: number | null = null;
    const checkNearBottom = () => {
      rafId = null;
      const distanceToBottom = root.scrollHeight - root.scrollTop - root.clientHeight;
      if (distanceToBottom < 1200) loadNextPage();
    };
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(checkNearBottom);
    };

    root.addEventListener('scroll', onScroll, { passive: true });
    checkNearBottom();
    return () => {
      root.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [loadNextPage]);

  const handlePullRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const toggleLovehubMobile = useCallback(() => {
    setIsLovehubHiddenMobile((prev) => {
      const next = !prev;
      try { localStorage.setItem('fun:feed:hide-lovehub-mobile', String(next)); } catch { /* trình duyệt chặn lưu trữ: vẫn đổi giao diện */ }
      return next;
    });
  }, []);

  const renderFeedItem = useCallback((post: any, index: number) => {
    const isGhost = !('_type' in post) && isOptimisticGhost(post);
    return (
      <FeedPostViewportGate
        key={'_type' in post && post._type === 'shared' ? `shared-${post.id}` : post.id}
        priority={index < 4}
        fallbackHeight={'_type' in post && post._type === 'shared' ? 460 : 520}
      >
        <LuckyEnvelopeErrorBoundary label="feed-post" fallback={null}>
        {'_type' in post && post._type === 'shared' ? (
          <SharedPostCard
            sharedPost={post}
            currentUserId={currentUserId || ''}
            onPostDeleted={refetch}
            initialStats={post.posts ? postStats[post.posts.id] : undefined}
            disableRealtime
          />
        ) : isGhost ? (
          <PendingPostCard post={post} />
        ) : (
          <FacebookPostCard
            post={post}
            currentUserId={currentUserId || ''}
            onPostDeleted={refetch}
            initialStats={postStats[post.id]}
            disableRealtime
          />
        )}
        </LuckyEnvelopeErrorBoundary>
      </FeedPostViewportGate>
    );
  }, [currentUserId, postStats, refetch]);

  return (
    <div className="min-h-screen overflow-hidden relative">
      {/* Video nền trang chủ */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="fixed inset-0 hidden h-full w-full object-cover z-0 pointer-events-none md:block"
        src="/videos/hero-bg.mp4"
        preload="none"
      />
      <div className="fixed inset-0 z-0 pointer-events-none" />
      <div className="relative z-[1]">
        <LuckyEnvelopeErrorBoundary label="navbar" fallback={null}><FacebookNavbar /></LuckyEnvelopeErrorBoundary>
      
      <main ref={feedScrollRef} data-app-scroll aria-busy={refreshingHome} className="app-main app-pb-nav">
        <PullToRefreshContainer onRefresh={handlePullRefresh}>
          {refreshingHome && <div role="status" className="pointer-events-none fixed left-1/2 top-[calc(var(--header-h)+8px)] z-40 flex -translate-x-1/2 items-center justify-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-sm text-primary shadow"><Loader2 className="h-4 w-4 animate-spin" />{t('loadingShort')}</div>}
          <div className="w-full max-w-screen-2xl mx-auto px-0 sm:px-6 lg:px-2">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 sm:gap-2 md:gap-4 pt-0 pb-2 md:pb-4">
              {/* Left Sidebar - Hidden on mobile/tablet */}
              <aside className="hidden lg:block lg:col-span-3 min-w-0">
                <div className="sticky top-0 max-h-[calc(100dvh-var(--header-h)-var(--safe-top))] overflow-y-auto pr-2 scrollbar-thin">
                  <LuckyEnvelopeErrorBoundary label="left-sidebar" fallback={null}><MemoLeftSidebar luckyEnvelopeSlot /></LuckyEnvelopeErrorBoundary>
                </div>
              </aside>

              {/* Main Feed - Full width on mobile */}
              <div className="col-span-1 lg:col-span-6 w-full min-w-0 px-0">
                

                
                {/* Bao Lì Xì Yêu Thương (bản xem trước, số liệu mẫu): thay vị trí
                    banner Giáng Sinh cũ — máy tính nằm dưới vòng FUN Ecosystem,
                    điện thoại nằm đầu trang chủ. */}
                <LuckyEnvelopeErrorBoundary label="home-banner"><LuckyEnvelopeHomeBanner /></LuckyEnvelopeErrorBoundary>

                {/* Bảng Bao Lì Xì 31/12/2026: điện thoại/máy tính bảng hiện
                    ngay đầu trang chủ; máy tính hiện ở cột phải. Công khai,
                    không cần đăng nhập. */}
                <div className="px-2 pb-3 lg:hidden">
                  <LuckyEnvelopeErrorBoundary label="lucky-envelope-leaderboard-mobile" fallback={null}>
                    <LuckyEnvelopeLeaderboard anchorId="bao-li-xi-31-12-2026-mobile" />
                  </LuckyEnvelopeErrorBoundary>
                </div>

                {/* Composer cuộn cùng Feed để dành diện tích cho bài viết. */}
                <div className="-mx-3 px-3 bg-background border-b border-border/40 shadow-sm md:-mx-2 md:px-2">
                  {currentUserId && (
                    <FeedCollapsible collapsed={false} reducedMotion={reducedMotion}>
                      <div className={
                        isCompact
                          ? 'pt-0 pb-1 flex flex-col justify-center'
                          : 'pt-0 pb-2 min-h-[70px] md:min-h-[80px] flex flex-col justify-center'
                      }>
                        <LuckyEnvelopeErrorBoundary label="composer" fallback={null}><LazyCreatePost onPostCreated={refetch} compact={isCompact} /></LuckyEnvelopeErrorBoundary>
                      </div>
                    </FeedCollapsible>
                  )}
                </div>

                {/* LovehubMarquee cuộn theo trang, không cố định */}
                <div className={isLovehubHiddenMobile ? 'hidden md:block' : undefined}>
                  <div className="flex md:hidden justify-end pb-1 pt-1">
                    <button
                      type="button"
                      onClick={toggleLovehubMobile}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-primary shadow-sm active:scale-95"
                      aria-expanded={!isLovehubHiddenMobile}
                      aria-controls="feed-lovehub-marquee"
                    >
                      {isLovehubHiddenMobile ? (
                        <>
                          <ChevronDown className="h-4 w-4" />
                          {t('feedShowLoveHub')}
                        </>
                      ) : (
                        <>
                          <ChevronUp className="h-4 w-4" />
                          Ẩn LoveHub
                        </>
                      )}
                    </button>
                  </div>
                  <div id="feed-lovehub-marquee">
                    <LuckyEnvelopeErrorBoundary label="lovehub-marquee" fallback={null}><LovehubMarquee /></LuckyEnvelopeErrorBoundary>
                  </div>
                </div>



                <FeedCollapsible
                  collapsed={isCompact || isReadingMode}
                  reducedMotion={reducedMotion}
                >
                  <LuckyEnvelopeErrorBoundary label="live-now" fallback={null}><LiveNowStrip /></LuckyEnvelopeErrorBoundary>
                </FeedCollapsible>
                <FeedCollapsible
                  collapsed={false}
                  mini={isReadingMode}
                  miniHeight={72}
                  reducedMotion={reducedMotion}
                >
                  <LuckyEnvelopeErrorBoundary label="stories" fallback={null}><StoriesBar currentUserId={currentUserId || ''} /></LuckyEnvelopeErrorBoundary>
                </FeedCollapsible>


                {/* Gift celebrations group */}
                <LuckyEnvelopeErrorBoundary label="gift-celebrations" fallback={null}>
                <GiftCelebrationGroup
                  key="gift-group-all"
                  posts={giftPosts}
                  currentUserId={currentUserId || ''}
                  onPostDeleted={refetch}
                  postStats={postStats}
                  isGiftLoading={isGiftLoading}
                />
                </LuckyEnvelopeErrorBoundary>

                {currentUserId && <LuckyEnvelopeErrorBoundary label="display-name-banner" fallback={null}><DisplayNameReminderBanner /></LuckyEnvelopeErrorBoundary>}
                {currentUserId && <LuckyEnvelopeErrorBoundary label="account-banner" fallback={null}><AccountUpgradeBanner /></LuckyEnvelopeErrorBoundary>}
                {currentUserId && <LuckyEnvelopeErrorBoundary label="social-banner" fallback={null}><SocialLinkReminderBanner /></LuckyEnvelopeErrorBoundary>}

                {!currentUserId && (
                  <div className="fb-card p-4 mb-4 text-center">
                    <p className="text-muted-foreground">{t('loginToPost')}</p>
                  </div>
                )}

                {isLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map(i => <PostSkeleton key={i} />)}
                  </div>
                ) : (
                  regularPosts.length === 0 ? (
                    <div className="fb-card p-8 text-center">
                      <p className="text-muted-foreground">{t('noPostsYet')}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {regularPosts.map(renderFeedItem)}

                      <div ref={loadMoreRef} className="py-4">
                        {isFetchingNextPage && (
                          <div className="flex justify-center items-center gap-2 text-muted-foreground">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>{t('loadingMorePosts')}</span>
                          </div>
                        )}
                        {hasNextPage && !isFetchingNextPage && (
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={loadNextPage}
                              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-primary shadow-sm active:scale-95"
                            >
                              {t('feedLoadMore')}
                            </button>
                          </div>
                        )}
                        {!hasNextPage && posts.length > 0 && (
                          <div className="text-center text-muted-foreground text-sm py-2">
                            {t('noMorePostsMessage')} 🎉
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Right Sidebar - Hidden on mobile/tablet */}
              <aside className="hidden lg:block lg:col-span-3 min-w-0">
                <div className="sticky top-0 max-h-[calc(100dvh-var(--header-h)-var(--safe-top))] overflow-y-auto pl-2 scrollbar-thin">
                  <LuckyEnvelopeErrorBoundary label="right-sidebar" fallback={null}><MemoRightSidebar /></LuckyEnvelopeErrorBoundary>
                </div>
              </aside>

            </div>
          </div>
        </PullToRefreshContainer>
      </main>

      {/* Mobile Bottom Navigation */}
      <LuckyEnvelopeErrorBoundary label="mobile-bottom-nav" fallback={null}><MobileBottomNav /></LuckyEnvelopeErrorBoundary>

      {/* Scroll to top button */}
      <ScrollToTopButton />

      {/* Gift transaction notifications */}
      <LuckyEnvelopeErrorBoundary label="gift-toast" fallback={null}><GiftTransactionToast /></LuckyEnvelopeErrorBoundary>

      {/* New user social guide dialog */}
      <LuckyEnvelopeErrorBoundary label="social-guide" fallback={null}><NewUserSocialGuideDialog /></LuckyEnvelopeErrorBoundary>
      </div>
    </div>
  );
};

export { Feed };
export default Feed;
