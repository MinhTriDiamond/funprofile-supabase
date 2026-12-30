/**
 * GlobalAnnouncementsTab - "Thong bao chung" tab inside the existing
 * notification bell. Rendered ONLY when GLOBAL_ANNOUNCEMENTS_UI_ENABLED
 * is true (flag off in GATE 1, so zero production effect).
 *
 * One event = one row. Read state = cursor + sparse exceptions via RPC.
 * No realtime subscription (avoids read storm, P0-08): data loads when
 * the tab opens, react-query dedupes concurrent mounts.
 */
import { Shield } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/i18n/LanguageContext';
import { cn } from '@/lib/utils';
import {
  GLOBAL_ANNOUNCEMENTS_UI_ENABLED,
  type GlobalAnnouncement,
} from '@/features/global-announcements/globalAnnouncements';

const LABELS = {
  vi: {
    empty: 'Chưa có thông báo chung nào ạ.',
    markAll: 'Đọc tất cả',
    unread: 'thông báo chưa đọc',
  },
  en: {
    empty: 'No community announcements yet.',
    markAll: 'Mark all read',
    unread: 'unread announcements',
  },
} as const;

export const GlobalAnnouncementsTab = () => {
  const { language } = useLanguage();
  const labels = language === 'vi' ? LABELS.vi : LABELS.en;
  const queryClient = useQueryClient();

  const { data: announcements = [] } = useQuery({
    queryKey: ['global-announcements'],
    enabled: GLOBAL_ANNOUNCEMENTS_UI_ENABLED,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('global_announcements' as never)
        .select('id, publish_seq, category, severity, title, body, status, published_at, metadata')
        .in('status', ['published', 'resolved'])
        .order('publish_seq', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as unknown as GlobalAnnouncement[];
    },
  });

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['global-announcements-unread'],
    enabled: GLOBAL_ANNOUNCEMENTS_UI_ENABLED,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        'global_announcements_unread_count' as never,
      );
      if (error) throw error;
      return Number(data ?? 0);
    },
  });

  if (!GLOBAL_ANNOUNCEMENTS_UI_ENABLED) return null;

  const maxSeq = announcements.reduce(
    (max, a) => Math.max(max, a.publish_seq ?? 0),
    0,
  );

  const markAllRead = async () => {
    // Bound to the snapshot the user actually saw: announcements
    // published after this list loaded stay unread (P0-02).
    await supabase.rpc('global_announcements_mark_all_read' as never, {
      p_up_to_seq: maxSeq,
    } as never);
    queryClient.invalidateQueries({ queryKey: ['global-announcements-unread'] });
  };

  const markOneRead = async (id: string) => {
    await supabase.rpc('global_announcements_mark_read' as never, {
      p_announcement_id: id,
    } as never);
    queryClient.invalidateQueries({ queryKey: ['global-announcements-unread'] });
  };

  return (
    <div className="flex flex-col">
      {unreadCount > 0 && (
        <div className="flex items-center justify-between px-4 pb-2">
          <span className="text-xs text-muted-foreground">
            {unreadCount} {labels.unread}
          </span>
          <button
            onClick={markAllRead}
            className="text-xs text-primary hover:underline"
          >
            {labels.markAll}
          </button>
        </div>
      )}
      {announcements.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground text-sm">
          {labels.empty}
        </div>
      ) : (
        announcements.map((a) => (
          <button
            key={a.id}
            onClick={() => markOneRead(a.id)}
            className="w-full flex items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/50"
          >
            <div
              className={cn(
                'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 border-2',
                a.severity === 'critical'
                  ? 'bg-gradient-to-br from-destructive to-destructive/80 border-destructive/60'
                  : 'bg-gradient-to-br from-amber-400 to-amber-600 border-amber-500/60',
              )}
            >
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground leading-snug">
                {a.title}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                {a.body}
              </p>
            </div>
          </button>
        ))
      )}
    </div>
  );
};
