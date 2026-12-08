import { useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useNotificationService } from '@/services/notificationService';
import { useLanguage } from '@/i18n/LanguageContext';
import { toast } from 'sonner';

export function useNotificationReadState(userId: string | null) {
  const client = useQueryClient();
  const { tDynamic } = useLanguage();
  const { on } = useNotificationService(userId);
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notification-unread-count', userId], enabled: !!userId,
    staleTime: 0, refetchOnWindowFocus: true,
    queryFn: async () => {
      const { count, error } = await supabase.from('notifications')
        .select('id', { count: 'exact', head: true }).eq('user_id', userId!).eq('read', false);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['notification-unread-count', userId] }),
      client.invalidateQueries({ queryKey: ['notifications-page', userId] }),
      client.invalidateQueries({ queryKey: ['notifications-preview', userId] }),
      client.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
  }, [client, userId]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { void refresh(); }, 150); };
    const offInsert = on('insert', schedule);
    const offUpdate = on('update', schedule);
    const visible = () => { if (document.visibilityState === 'visible') schedule(); };
    document.addEventListener('visibilitychange', visible);
    return () => { clearTimeout(timer); offInsert(); offUpdate(); document.removeEventListener('visibilitychange', visible); };
  }, [on, refresh]);
  const markRead = useCallback(async (ids?: string[]) => {
    if (!userId || (ids && !ids.length)) return false;
    try {
      let request = supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
      if (ids) request = request.in('id', ids);
      const { error } = await request;
      if (error) throw error;
      await refresh();
      return true;
    } catch {
      toast.error(tDynamic({vi:'Chưa thể đánh dấu thông báo đã đọc. Vui lòng thử lại.', en:'Could not mark notifications as read. Please try again.'}));
      return false;
    }
  }, [userId, refresh, tDynamic]);
  return { unreadCount, markRead };
}
