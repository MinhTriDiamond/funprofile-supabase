import { memo } from 'react';
import { MessageCircle, Share2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { ReactionButton } from './ReactionButton';
import { DonationButton } from '@/components/donations/DonationButton';
import { VideoDownloadButton } from './VideoDownloadButton';
import type { PostData, ReactionCount } from './types';

interface PostFooterProps {
  post: PostData;
  currentUserId: string;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  currentReaction: string | null;
  reactionCounts: ReactionCount[];
  onToggleComments: () => void;
  onReactionChange: (count: number, reaction: string | null) => void;
  onShareClick: () => void;
  downloadableVideoUrl?: string | null;
}

export const PostFooter = memo(function PostFooter({
  post, currentUserId, likeCount, commentCount, shareCount,
  currentReaction,
  onToggleComments, onReactionChange, onShareClick,
  downloadableVideoUrl,
}: PostFooterProps) {
  const { t } = useLanguage();

  return (
    <div className="mx-2 sm:mx-4">
      {/* Reaction count sits beside Thích in the action row (no separate summary row above) */}
      {/* Row 2: Action buttons — evenly distributed with icon + text */}
      <div className="border-t border-b border-border flex items-center py-0.5 bg-card">
        <ReactionButton
          postId={post.id}
          currentUserId={currentUserId}
          initialReaction={currentReaction}
          likeCount={likeCount}
          onReactionChange={onReactionChange}
        />

        <button
          onClick={onToggleComments}
          className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 py-2 rounded-md transition-colors hover:bg-secondary text-muted-foreground active:bg-secondary/80 text-sm font-medium"
        >
          <MessageCircle className="w-[18px] h-[18px]" />
          <span>{t('comment')}</span>
          {commentCount > 0 && <span className="tabular-nums">{commentCount}</span>}
        </button>

        <button
          onClick={onShareClick}
          className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 py-2 rounded-md transition-colors hover:bg-secondary text-muted-foreground active:bg-secondary/80 text-sm font-medium"
        >
          <Share2 className="w-[18px] h-[18px]" />
          <span>{t('share')}</span>
          {shareCount > 0 && <span className="tabular-nums">{shareCount}</span>}
        </button>

        {downloadableVideoUrl && (
          <VideoDownloadButton
            postId={post.id}
            videoUrl={downloadableVideoUrl}
            postContent={post.content}
            currentUserId={currentUserId}
          />
        )}

        {post.user_id !== currentUserId && (
          <DonationButton
            recipientId={post.user_id}
            recipientUsername={post.profiles?.username || 'Unknown'}
            recipientDisplayName={post.profiles?.display_name}
            recipientWalletAddress={post.profiles?.public_wallet_address}
            recipientBtcAddress={(post.profiles as any)?.btc_address}
            recipientAvatarUrl={post.profiles?.avatar_url}
            postId={post.id}
            variant="footer"
          />
        )}
      </div>
    </div>
  );
});
