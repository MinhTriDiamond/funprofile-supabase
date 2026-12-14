import { corsHeaders, json } from './httpAuth.ts';

// Backend currently published by https://angel.fun.rich. The old ssjo... host is NXDOMAIN.
export const DEFAULT_ANGEL_CHAT_ENDPOINT = 'https://zghvgxwdpsapvuvvdgjl.supabase.co/functions/v1/angel-chat';
export const MAX_ANGEL_MESSAGE_LENGTH = 4000;

export function angelMessage(input: unknown): string | null {
  if (!input || typeof input !== 'object') return null;
  const body = input as { message?: unknown; messages?: unknown };
  let value = body.message;
  if (value === undefined && Array.isArray(body.messages)) {
    value = [...body.messages].reverse().find(m => m && typeof m === 'object' && m.role === 'user')?.content;
  }
  return typeof value === 'string' && value.trim() && value.length <= MAX_ANGEL_MESSAGE_LENGTH ? value.trim() : null;
}

export async function proxyAngelChat(options: {
  message: string; apiKey: string; endpoint?: string; signal?: AbortSignal;
  requestId: string; fetcher?: typeof fetch;
}): Promise<Response> {
  const fail = (code: string, status = 503) => {
    // Never log prompts, API keys or raw provider error bodies.
    console.warn('angel-chat upstream unavailable', { code, request_id: options.requestId });
    return json({ code, error: 'Angel AI đang tạm gián đoạn. Vui lòng thử lại sau ít phút.', request_id: options.requestId }, status);
  };
  let endpoint: URL;
  try {
    endpoint = new URL(options.endpoint || DEFAULT_ANGEL_CHAT_ENDPOINT);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('Invalid endpoint');
  } catch { return fail('AI_ENDPOINT_INVALID'); }
  try {
    const signal = options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(45000)])
      : AbortSignal.timeout(45000);
    const response = await (options.fetcher || fetch)(endpoint, {
      method: 'POST', signal,
      headers: { 'x-api-key': options.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: options.message, messages: [{ role: 'user', content: options.message }] }),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      if (response.status === 429) return fail('AI_RATE_LIMITED', 429);
      if (response.status === 401 || response.status === 403) return fail('AI_UPSTREAM_AUTH_FAILED', 502);
      if (response.status === 402) return fail('AI_QUOTA_UNAVAILABLE');
      return fail('AI_UPSTREAM_UNAVAILABLE');
    }
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream') && response.body) {
      return new Response(response.body, { headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
    }
    if (!contentType.includes('application/json')) { await response.body?.cancel(); return fail('AI_INVALID_RESPONSE', 502); }
    const data = await response.json();
    if (!data || typeof data !== 'object') return fail('AI_INVALID_RESPONSE', 502);
    const content = data.response ?? data.content ?? data.message ?? data.choices?.[0]?.message?.content;
    if (data.error || typeof content !== 'string' || !content.trim()) return fail('AI_INVALID_RESPONSE', 502);
    const payload = `data: ${JSON.stringify({ content })}\n\ndata: [DONE]\n\n`;
    return new Response(payload, { headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
  } catch {
    return fail(options.signal?.aborted ? 'AI_REQUEST_CANCELLED' : 'AI_CONNECTION_FAILED');
  }
}
