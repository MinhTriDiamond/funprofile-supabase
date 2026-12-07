import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { chatRpc } from '@/modules/chat/chatRpc';
import { toast } from 'sonner';
import { MessageCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FriendRequestButton } from '@/components/friends/FriendRequestButton';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  userId: string;
  username: string;
  avatarUrl?: string | null;
  children: ReactNode;
  className?: string;
}

/** One accessible preview for mouse, keyboard and touch; queries only while open. */
export function CommentProfileCard({ userId, username, avatarUrl, children, className }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const { userId: currentUserId } = useCurrentUser();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const createDirectConversation = useMutation({
    mutationFn: () => chatRpc.createDirectConversation(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations', currentUserId] }),
    onError: () => toast.error(t('errorOccurred')),
  });
  const navigate = useNavigate();
  const cancel = () => clearTimeout(timer.current);
  const schedule = (value: boolean) => {
    cancel();
    timer.current = setTimeout(() => setOpen(value), value ? 350 : 250);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const { data: profile } = useQuery({
    queryKey: ['comment-profile-preview', userId],
    enabled: open,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles')
        .select('username, display_name, avatar_url, bio').eq('id', userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const name = profile?.display_name || profile?.username || username;
  return (
    <Popover open={open} onOpenChange={(value) => { cancel(); setOpen(value); }}>
      <PopoverTrigger asChild>
        <button type="button" className={className} aria-label={`${t('viewProfile')}: ${username}`}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') schedule(true); }}
          onPointerLeave={() => schedule(false)}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}>
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8}
        className="z-[100] w-80 max-w-[calc(100vw-2rem)] rounded-2xl border-primary/20 bg-popover shadow-xl"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={cancel} onPointerLeave={() => schedule(false)}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}>
        <Link to={`/profile/${userId}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-ring">
          <Avatar className="h-16 w-16 shrink-0 ring-2 ring-primary/20">
            <AvatarImage src={profile?.avatar_url || avatarUrl || undefined} alt={name} />
            <AvatarFallback>{name[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="break-words font-semibold text-foreground">{name}</p>
            <p className="truncate text-sm text-muted-foreground">@{profile?.username || username}</p>
          </div>
        </Link>
        {profile?.bio && <p className="mt-3 line-clamp-3 break-words text-sm text-muted-foreground">{profile.bio}</p>}
        {currentUserId && currentUserId !== userId && (
          <div className="mt-4 flex flex-wrap gap-2">
            <FriendRequestButton userId={userId} currentUserId={currentUserId} />
            <Button size="sm" variant="outline" disabled={createDirectConversation.isPending} onClick={async () => {
              try {
                const conversation = await createDirectConversation.mutateAsync();
                if (conversation) { setOpen(false); navigate(`/chat/${conversation}`); }
              } catch { /* The chat mutation reports its error. */ }
            }}>
              <MessageCircle className="mr-2 h-4 w-4" />{t('sendMessage')}
            </Button>
          </div>
        )}
        <Button asChild variant="ghost" size="sm" className="mt-3 w-full">
          <Link to={`/profile/${userId}`} onClick={() => setOpen(false)}>{t('viewProfile')}</Link>
        </Button>
      </PopoverContent>
    </Popover>
  );
}
