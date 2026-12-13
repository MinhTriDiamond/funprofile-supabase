import { StartLiveDialog } from '@/modules/live/components/StartLiveDialog';
import { useAccountCapabilities } from '@/hooks/useAccountCapabilities';
import { Link } from 'react-router-dom';
/**
 * Lightweight placeholder for FacebookCreatePost.
 * The feed composer stays in the compact one-row layout until the real
 * composer is mounted.
 */
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ImagePlus, SmilePlus, Video } from 'lucide-react';
import { lazyNamedWithChunkRecovery } from '@/lib/appUpdateRecovery';
import { CreatePostActionButton } from './CreatePostActionButton';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { supabase } from '@/integrations/supabase/client';
import { LiveAvatarBadge } from '@/components/live/LiveAvatarBadge';
import { getProfileLiveState, type ProfileLiveFields } from '@/components/live/getProfileLiveState';
import { useLanguage } from '@/i18n/LanguageContext';
import { getComposerPlaceholder } from './composerPlaceholder';

// FacebookCreatePost.tsx export named `CreatePost` (+ alias `FacebookCreatePost`
// và default). Ưu tiên named export tường minh để không phụ thuộc default —
// tránh tái diễn incident 2026-07-16 "LazyImportMissingDefaultError".
const FacebookCreatePost = lazyNamedWithChunkRecovery(
  () => import('./FacebookCreatePost'),
  'CreatePost',
);

interface LazyCreatePostProps {
  onPostCreated?: () => void;
  /** Compact mode reduces spacing and hides the avatar, retaining all actions. */
  compact?: boolean;
}

type InitialComposerAction = 'compose' | 'live' | 'media' | 'feeling';

export const LazyCreatePost = ({ onPostCreated, compact = false }: LazyCreatePostProps) => {
  const [mounted, setMounted] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [initialAction, setInitialAction] = useState<InitialComposerAction>('compose');

  const open = useCallback((action: InitialComposerAction = 'compose') => {
    if (action === 'live') { setLiveOpen(true); return; }
    setInitialAction(action);
    setMounted(true);
  }, []);

  if (mounted) {
    return (
      <Suspense fallback={<PlaceholderShell onOpen={() => {}} loading compact={compact} />}>
        <FacebookCreatePost onPostCreated={onPostCreated} initialAction={initialAction} />
      </Suspense>
    );
  }

  return <>
    <PlaceholderShell onOpen={open} compact={compact} />
    {liveOpen && <LiveEntry onClose={() => setLiveOpen(false)} />}
  </>;
};

interface PlaceholderShellProps {
  onOpen: (action?: InitialComposerAction) => void;
  loading?: boolean;
  compact?: boolean;
}

const PlaceholderShell = ({ onOpen, loading, compact = false }: PlaceholderShellProps) => {
  const { userId } = useCurrentUser();
  const { t } = useLanguage();
  const [profile, setProfile] = useState<(ProfileLiveFields & {
    username?: string | null;
    display_name?: string | null;
    full_name?: string | null;
    avatar_url?: string | null;
  }) | null>(null);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }

    let cancelled = false;
    supabase
      .from('profiles')
      .select('id, username, display_name, full_name, avatar_url, is_live, current_live_session_id, live_started_at')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setProfile(data || null);
      });

    const channel = supabase
      .channel(`composer-profile-live-${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
        (payload) => {
          if (!cancelled) setProfile((payload.new as typeof profile) || null);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const liveState = getProfileLiveState(profile);

  return (
    <div className={compact ? 'fb-card px-2.5 py-1.5 sm:px-3' : 'fb-card px-2.5 py-2 sm:px-3'}>
      <div className={compact ? 'flex items-center gap-2' : 'flex items-center gap-2 md:gap-3'}>
        {!compact && (
          <LiveAvatarBadge
            avatarUrl={profile?.avatar_url}
            username={profile?.username}
            userId={userId}
            isLive={liveState.isLive}
            liveSessionId={liveState.liveSessionId}
            size="md"
          />
        )}
        <button
          type="button"
          onClick={() => onOpen('compose')}
          disabled={loading}
          className={
            compact
              ? 'min-w-0 flex-1 truncate rounded-full bg-secondary px-4 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary/80'
              : 'min-w-0 flex-1 truncate rounded-full bg-secondary px-4 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary/80'
          }
          aria-label={t('lcpCreatePostAria')}
        >
          {loading ? t('loadingShort') : getComposerPlaceholder(profile, t)}
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <CreatePostActionButton
            onClick={() => onOpen('live')}
            disabled={loading}
            icon={<Video />}
            label="Live/Video"
            colorClass="text-destructive"
            variant="iconOnly"
          />
          <CreatePostActionButton
            onClick={() => onOpen('media')}
            disabled={loading}
            icon={<ImagePlus />}
            label={t('lcpPhoto')}
            colorClass="text-primary"
            variant="iconOnly"
          />
          <CreatePostActionButton
            onClick={() => onOpen('feeling')}
            disabled={loading}
            icon={<SmilePlus />}
            label={t('lcpFeeling')}
            colorClass="text-gold"
            variant="iconOnly"
          />
        </div>
      </div>
    </div>
  );
};

/** Opening LIVE must not depend on downloading the image/video composer. */
function LiveEntry({ onClose }: { onClose: () => void }) {
  const { userId, isLoading: userLoading } = useCurrentUser();
  const { canCreatePost, isLoading } = useAccountCapabilities();
  const { t } = useLanguage();
  if (userLoading || isLoading) return <div role="status" className="p-3 text-sm text-muted-foreground">{t('loadingShort')}</div>;
  if (!userId || !canCreatePost) return <div role="alert" className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-sm">
    <Link className="text-primary underline" to={userId ? '/settings/security' : '/auth'}>
      {t(userId ? 'createPostVerifyEmailTitle' : 'loginToPostMessage')}
    </Link>
    <button type="button" className="text-muted-foreground" onClick={onClose}>{t('close')}</button>
  </div>;
  return <StartLiveDialog open onOpenChange={open => { if (!open) onClose(); }} />;
}
