import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { readAngelChatStream } from '@/lib/angelChatStream';

export interface Message { role: 'user' | 'assistant'; content: string }
const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/angel-chat`;

async function streamChat(message: string, onDelta: (text: string) => void, signal: AbortSignal) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Vui lòng đăng nhập để trò chuyện với Angel AI.');
  if (signal.aborted) throw signal.reason;
  const response = await fetch(CHAT_URL, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({ message }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    if (response.status === 403) throw new Error('Tài khoản hiện chưa được phép sử dụng Angel AI.');
    if (response.status === 429) throw new Error('Bạn đã gửi nhiều câu hỏi hoặc Angel AI đang bận. Vui lòng đợi một phút rồi thử lại.');
    if (response.status >= 500 || response.status === 402) throw new Error('Angel AI đang tạm gián đoạn. Câu hỏi được giữ lại để bạn thử lại sau.');
    throw new Error(typeof data.error === 'string' ? data.error : 'Chưa gửi được câu hỏi. Vui lòng thử lại.');
  }
  if (!response.headers.get('content-type')?.includes('text/event-stream') || !response.body) throw new Error('Angel AI trả về phản hồi không hợp lệ. Vui lòng thử lại.');
  await readAngelChatStream(response.body, onDelta, signal);
}

export const useAngelChat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const generation = useRef(0), busy = useRef(false);
  useEffect(() => () => { ++generation.current; controller.current?.abort(); }, []);

  const stop = useCallback(() => {
    ++generation.current; controller.current?.abort(); controller.current = null;
    busy.current = false; setIsLoading(false);
  }, []);

  /** False means no answer was received: the widget should restore the user's input. */
  const sendMessage = useCallback(async (content: string): Promise<boolean> => {
    const message = content.trim();
    if (!message || busy.current) return true;
    if (message.length > 4000) { toast.error('Câu hỏi tối đa 4000 ký tự.'); return false; }
    busy.current = true;
    const run = ++generation.current, abort = new AbortController(); controller.current = abort;
    const timer = window.setTimeout(() => abort.abort(new DOMException('Timed out', 'TimeoutError')), 60000);
    const active = () => generation.current === run;
    let assistantContent = '';
    setMessages(previous => [...previous, { role: 'user', content: message }]); setIsLoading(true);
    try {
      await streamChat(message, delta => {
        if (!active()) return;
        assistantContent += delta;
        setMessages(previous => previous[previous.length - 1]?.role === 'assistant'
          ? previous.map((item, index) => index === previous.length - 1 ? { ...item, content: assistantContent } : item)
          : [...previous, { role: 'assistant', content: assistantContent }]);
      }, abort.signal);
      if (!assistantContent && active()) throw new Error('Angel AI chưa trả về câu trả lời. Vui lòng thử lại.');
      return true;
    } catch (error) {
      if (!active()) return true;
      const timedOut = abort.signal.reason?.name === 'TimeoutError';
      toast.error(timedOut ? 'Angel AI phản hồi quá lâu. Câu hỏi được giữ lại để bạn thử lại.'
        : error instanceof TypeError ? 'Chưa kết nối được Angel AI. Vui lòng kiểm tra mạng và thử lại.'
        : error instanceof Error ? error.message : 'Chưa gửi được câu hỏi. Vui lòng thử lại.');
      if (!assistantContent) setMessages(previous => previous.slice(0, -1));
      return Boolean(assistantContent);
    } finally {
      window.clearTimeout(timer);
      if (active()) { controller.current = null; busy.current = false; setIsLoading(false); }
    }
  }, []);

  const clearMessages = useCallback(() => { stop(); setMessages([]); }, [stop]);
  return { messages, sendMessage, isLoading, clearMessages, cancelRequest: stop };
};
