import { timingSafeEqual } from 'node:crypto';
import { corsHeaders, createAdminClient } from '../_shared/httpAuth.ts';

const headers = {
  ...corsHeaders,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'no-store',
};

const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const encoder = new TextEncoder();
const rateLimitWindowMs = 60_000;
const requestsPerWindow = 30;

function isTimestamp(value: string): boolean {
  return timestampPattern.test(value) && Number.isFinite(Date.parse(value));
}

export async function handleRequest(
  req: Request,
  getSecret = () => Deno.env.get('LUMO_NEW_MEMBERS_KEY'),
  getClient = createAdminClient,
): Promise<Response> {
  const respond = (body: Record<string, unknown>, status = 200) =>
    Response.json(body, { status, headers });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'GET') return respond({ error: 'Method not allowed' }, 405);

  const secret = getSecret();
  if (!secret) return respond({ error: 'Service unavailable' }, 503);

  const expected = encoder.encode(`Bearer ${secret}`);
  const received = encoder.encode(req.headers.get('Authorization') ?? '');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return respond({ error: 'Unauthorized' }, 401);
  }

  const params = new URL(req.url).searchParams;
  const since = params.get('since');
  const until = params.get('until');
  const afterTime = params.get('after_time');
  const afterId = params.get('after_id');
  const limit = params.get('limit') ?? '50';

  if (!since || !until || !isTimestamp(since) || !isTimestamp(until)
    || Date.parse(until) <= Date.parse(since)
    || Date.parse(until) - Date.parse(since) > 7 * 24 * 60 * 60 * 1000
    || !/^(?:[1-9][0-9]?|100)$/.test(limit)
    || ((afterTime === null) !== (afterId === null))
    || (afterTime !== null && (!isTimestamp(afterTime) || !uuidPattern.test(afterId!)))) {
    return respond({ error: 'Invalid date range, cursor or limit' }, 400);
  }

  try {
    const pageSize = Number(limit);
    const client = getClient();
    const { data: rate, error: rateError } = await client.rpc('check_rate_limit', {
      p_key: 'lumo_new_members',
      p_limit: requestsPerWindow,
      p_window_ms: rateLimitWindowMs,
    });
    if (rateError || typeof rate?.allowed !== 'boolean') {
      return respond({ error: 'Rate limit unavailable' }, 503);
    }
    if (!rate.allowed) {
      return Response.json({ error: 'Too many requests' }, {
        status: 429,
        headers: { ...headers, 'Retry-After': String(rateLimitWindowMs / 1000) },
      });
    }

    let query = client
      .from('profiles')
      .select('user_id:id,username,display_name,registered_at:created_at')
      .eq('account_status', 'active')
      .eq('is_banned', false)
      .eq('is_restricted', false)
      .eq('identity_is_test', false)
      .gte('created_at', since)
      .lt('created_at', until)
      .order('created_at')
      .order('id')
      .limit(pageSize + 1);

    if (afterTime !== null && afterId !== null) {
      query = query.or(`created_at.gt.${afterTime},and(created_at.eq.${afterTime},id.gt.${afterId})`);
    }

    const { data, error } = await query;
    if (error || !data) return respond({ error: 'Could not read new members' }, 502);

    const members = data.slice(0, pageSize);
    const last = members.at(-1);
    return respond({
      members,
      next_cursor: data.length > pageSize && last
        ? { after_time: last.registered_at, after_id: last.user_id }
        : null,
    });
  } catch {
    return respond({ error: 'Could not read new members' }, 502);
  }
}

if (import.meta.main) Deno.serve((req) => handleRequest(req));
