import { corsHeaders as baseCorsHeaders, json, requireUser, createAdminClient, HttpError } from '../_shared/httpAuth.ts';
import { angelMessage, proxyAngelChat, MAX_ANGEL_MESSAGE_LENGTH } from '../_shared/angelChatProxy.ts';

const corsHeaders = {
  ...baseCorsHeaders,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-api-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed' }, 405);
  const requestId = crypto.randomUUID();
  try {
    const { id: userId } = await requireUser(req);
    const raw = await req.text();
    if (raw.length > 32768) return json({ code: 'INVALID_MESSAGE', error: `Câu hỏi tối đa ${MAX_ANGEL_MESSAGE_LENGTH} ký tự.` }, 400);
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return json({ code: 'INVALID_MESSAGE', error: 'Nội dung gửi không hợp lệ.' }, 400); }
    const message = angelMessage(input);
    if (!message) return json({ code: 'INVALID_MESSAGE', error: `Vui lòng nhập câu hỏi từ 1 đến ${MAX_ANGEL_MESSAGE_LENGTH} ký tự.` }, 400);

    const admin = createAdminClient();
    const { data: profile, error: profileError } = await admin.from('profiles').select('is_banned').eq('id', userId).single();
    if (profileError || !profile) return json({ code: 'ACCOUNT_CHECK_UNAVAILABLE', error: 'Chưa kiểm tra được tài khoản. Vui lòng thử lại sau.' }, 503);
    if (profile.is_banned) return json({ code: 'ACCOUNT_BANNED', error: 'Tài khoản không được phép sử dụng tính năng này.' }, 403);
    const { data: rate, error: rateError } = await admin.rpc('check_rate_limit', {
      p_key: `angel_chat:${userId}`, p_limit: 10, p_window_ms: 60000,
    });
    if (rateError || !rate || typeof rate.allowed !== 'boolean') return json({ code: 'RATE_CHECK_UNAVAILABLE', error: 'Angel AI đang tạm gián đoạn. Vui lòng thử lại sau.' }, 503);
    if (!rate.allowed) return json({ code: 'RATE_LIMITED', error: 'Bạn đã gửi nhiều câu hỏi. Vui lòng đợi một phút rồi thử lại.' }, 429);

    const apiKey = Deno.env.get('ANGEL_AI_API_KEY');
    if (!apiKey) return json({ code: 'AI_NOT_CONFIGURED', error: 'Angel AI đang tạm gián đoạn. Vui lòng thử lại sau.' }, 503);
    return await proxyAngelChat({ message, apiKey, requestId, signal: req.signal, endpoint: Deno.env.get('ANGEL_AI_ENDPOINT') });
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) return json({ code: 'UNAUTHORIZED', error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' }, 401);
    console.error('angel-chat request failed', { request_id: requestId });
    return json({ code: 'CHAT_UNAVAILABLE', error: 'Angel AI đang tạm gián đoạn. Vui lòng thử lại sau.', request_id: requestId }, 503);
  }
});
