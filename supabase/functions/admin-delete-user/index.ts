import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

// Bé Gấu thật: không bao giờ xoá nhầm tài khoản này qua đường xoá 089.
const PROTECTED_USER_ID = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740';
const REQUEST_PREFIX = '🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ.';
const PAYMENT_PREFIX = '🧧 Bao Lì Xì Yêu Thương · Yêu cầu mở bao · Đợt ';
const CANCEL_PREFIX = '🧧 Người tặng đã xoá yêu cầu mở Bao Lì Xì chờ duyệt ạ.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = (Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY'))!;
    const supabaseServiceKey = (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Invalid token' }, 401);
    const adminId = user.id;
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: roleData } = await adminClient
      .from('user_roles').select('role')
      .eq('user_id', adminId).eq('role', 'admin').maybeSingle();
    if (!roleData) return json({ error: 'Admin access required' }, 403);

    const body = await req.json().catch(() => ({}));
    const targetUserId = body.user_id as string | undefined;
    const confirmUsername = String(body.confirm_username || '');
    const confirmWalletSuffix = String(body.confirm_wallet_suffix || '').toLowerCase();
    if (!targetUserId) return json({ error: 'user_id is required' }, 400);
    if (targetUserId === adminId) return json({ error: 'Cannot delete your own account' }, 400);
    if (targetUserId === PROTECTED_USER_ID) {
      return json({ error: 'Tài khoản Bé Gấu thật ví đuôi 89a2a được bảo vệ, không xoá qua đường này.' }, 400);
    }

    const { data: profile, error: profileReadError } = await adminClient
      .from('profiles')
      .select('id,username,username_normalized,public_wallet_address,wallet_address,external_wallet_address,is_banned')
      .eq('id', targetUserId).maybeSingle();
    if (profileReadError) return json({ error: 'Không đọc được tài khoản cần xoá', details: profileReadError.message }, 500);
    if (!profile) return json({ error: 'Không tìm thấy tài khoản cần xoá' }, 404);
    if (confirmUsername !== profile.username) {
      return json({ error: 'Username xác nhận không khớp tài khoản cần xoá.' }, 400);
    }
    const wallet = String(profile.public_wallet_address || profile.wallet_address || profile.external_wallet_address || '');
    if (wallet && confirmWalletSuffix && !wallet.toLowerCase().endsWith(confirmWalletSuffix)) {
      return json({ error: 'Đuôi ví xác nhận không khớp tài khoản cần xoá.' }, 400);
    }
    const { data: targetRole } = await adminClient
      .from('user_roles').select('role').eq('user_id', targetUserId).eq('role', 'admin').maybeSingle();
    if (targetRole) return json({ error: 'Không xoá tài khoản admin qua đường này.' }, 400);

    const deletionResults: Record<string, string> = {};
    const countRows = async (table: string, column: string) => {
      const { count, error } = await adminClient.from(table)
        .select('id', { count: 'exact', head: true }).eq(column, targetUserId);
      return error ? 0 : (count || 0);
    };

    // Giao dịch/biên nhận đã hoàn tất không bao giờ bị xoá theo tài khoản.
    const financialCounts = {
      donations_sent: await countRows('donations', 'sender_id'),
      donations_received: await countRows('donations', 'recipient_id'),
      transactions: await countRows('transactions', 'user_id'),
      financial_transactions: await countRows('financial_transactions', 'user_id'),
      crypto_gifts_from: await countRows('crypto_gifts', 'from_user_id'),
      crypto_gifts_to: await countRows('crypto_gifts', 'to_user_id'),
    };
    const financialTotal = Object.values(financialCounts).reduce((a, b) => a + b, 0);

    // Huỷ lệnh bấm nhận quà chưa trả tiền bằng dấu huỷ, giữ comment gốc.
    let cancelledRequests = 0;
    const { data: requestRows } = await adminClient.from('comments')
      .select('id,post_id').eq('user_id', targetUserId).ilike('content', `${REQUEST_PREFIX}%`).limit(1000);
    const { data: paidRows } = await adminClient.from('donations')
      .select('message').eq('recipient_id', targetUserId).ilike('message', `${PAYMENT_PREFIX}%`).limit(1000);
    const paidRoundIds = new Set((paidRows || []).map((row: any) =>
      String(row.message || '').slice(PAYMENT_PREFIX.length).split(':')[0]));
    const unpaid = (requestRows || []).filter((row: any) => !paidRoundIds.has(row.post_id));
    if (unpaid.length) {
      const { data: markers, error } = await adminClient.from('comments').insert(
        unpaid.map((row: any) => ({
          post_id: row.post_id,
          user_id: adminId,
          content: `${CANCEL_PREFIX} [LE_CANCEL:${row.id}:${targetUserId}]`,
        })),
      ).select('id');
      deletionResults['lucky_unpaid_cancellations'] = error ? `Error: ${error.message}` : `OK (${markers?.length || 0})`;
      cancelledRequests = error ? 0 : (markers?.length || 0);
    }

    // Xoá dữ liệu hiển thị/tương tác, không xoá bảng tài chính/audit.
    const tables: Array<[string, string]> = [
      ['notifications', 'actor_id'], ['notifications', 'user_id'],
      ['reactions', 'user_id'], ['comment_likes', 'user_id'],
      ['message_reactions', 'user_id'], ['message_reads', 'user_id'],
      ['live_reactions', 'user_id'], ['live_comments', 'user_id'], ['live_messages', 'user_id'],
      ['shared_posts', 'user_id'], ['friendships', 'user_id'], ['friendships', 'friend_id'],
      ['chat_settings', 'user_id'], ['conversation_participants', 'user_id'],
      ['cross_platform_tokens', 'user_id'], ['login_ip_logs', 'user_id'], ['search_logs', 'user_id'],
      ['username_history', 'user_id'], ['user_roles', 'user_id'],
    ];
    for (const [table, column] of tables) {
      const { error } = await adminClient.from(table).delete().eq(column, targetUserId);
      deletionResults[`${table}.${column}`] = error ? `Error: ${error.message}` : 'OK';
    }
    // Bài/bình luận của tài khoản bị xoá; bài quà của người tặng khác giữ nguyên.
    for (const [table, column] of [['comments', 'user_id'], ['posts', 'user_id'], ['messages', 'sender_id']] as Array<[string, string]>) {
      const { error } = await adminClient.from(table).delete().eq(column, targetUserId);
      deletionResults[`${table}.${column}`] = error ? `Error: ${error.message}` : 'OK';
    }

    let mode = 'hard_deleted';
    let authDeleted = false;
    let loginBanned = false;
    let profileDeleted = false;

    if (financialTotal > 0) {
      // Còn giao dịch hoàn tất: profile thành bản ghi đối chiếu ẩn danh,
      // username/ví/avatar bị gỡ, đăng nhập bị khoá vĩnh viễn.
      mode = 'anonymized_locked_financial_tombstone';
      const tombstone = `deleted_${targetUserId.slice(0, 8)}`;
      const patch: Record<string, unknown> = {
        username: tombstone,
        // username_normalized là generated column, tự sinh từ username.
        full_name: null,
        display_name: null,
        avatar_url: null,
        cover_url: null,
        bio: null,
        social_links: null,
        public_wallet_address: null,
        wallet_address: null,
        external_wallet_address: null,
        btc_address: null,
        is_banned: true,
        updated_at: new Date().toISOString(),
      };
      let { error: tombstoneError } = await adminClient.from('profiles').update(patch).eq('id', targetUserId);
      if (tombstoneError) {
        // Một số cột có thể khác tên theo production; thử bản tối thiểu.
        const minimal = {
          username: tombstone,
          display_name: null, avatar_url: null, public_wallet_address: null,
          is_banned: true, updated_at: new Date().toISOString(),
        };
        const retry = await adminClient.from('profiles').update(minimal).eq('id', targetUserId);
        tombstoneError = retry.error;
      }
      deletionResults['profiles.tombstone'] = tombstoneError ? `Error: ${tombstoneError.message}` : 'OK';
      if (tombstoneError) {
        return json({ error: 'Chưa ẩn danh/khoá được tài khoản', details: tombstoneError.message, deletionResults, financialCounts }, 500);
      }
      const { error: banError } = await adminClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: '876000h',
        password: crypto.randomUUID() + crypto.randomUUID(),
      } as any);
      loginBanned = !banError;
      deletionResults['auth.login_ban'] = banError ? `Error: ${banError.message}` : 'OK';
      if (banError) {
        return json({ error: 'Đã ẩn danh profile nhưng chưa khoá được đăng nhập', details: banError.message, deletionResults, financialCounts }, 500);
      }
    } else {
      // Không còn giao dịch: xoá cứng profile qua RPC hẹp service-role.
      // Trigger cũ chặn mọi delete qua PostgREST nên delete trực tiếp luôn lỗi.
      const { error: rpcError } = await adminClient.rpc('admin_delete_profile_hard', { p_user_id: targetUserId });
      deletionResults['profiles.hard_delete_rpc'] = rpcError ? `Error: ${rpcError.message}` : 'OK';
      if (rpcError) {
        return json({
          error: 'Chưa xoá cứng được profile',
          details: `${rpcError.message}. Cần chạy migration admin_delete_profile_hard và deploy lại admin-delete-user.`,
          deletionResults, financialCounts,
        }, 500);
      }
      profileDeleted = true;
      const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(targetUserId);
      authDeleted = !deleteUserError;
      deletionResults['auth.delete'] = deleteUserError ? `Error: ${deleteUserError.message}` : 'OK';
      if (deleteUserError) {
        return json({ error: 'Đã xoá profile nhưng chưa xoá được auth user', details: deleteUserError.message, deletionResults, financialCounts }, 500);
      }
    }

    await adminClient.from('audit_logs').insert({
      admin_id: adminId,
      action: 'admin_delete_user',
      target_user_id: targetUserId,
      reason: mode === 'hard_deleted' ? 'Admin hard-deleted user account' : 'Admin anonymized/locked user with completed financial records',
      details: { mode, username: profile.username, wallet_suffix: wallet.slice(-3), financialCounts, cancelledRequests, deletionResults },
    });

    return json({
      success: true,
      mode,
      profile_deleted: profileDeleted,
      auth_deleted: authDeleted,
      login_banned: loginBanned,
      cancelled_unpaid_requests: cancelledRequests,
      financial_records_preserved: financialCounts,
      deletionResults,
    });
  } catch (error) {
    console.error('Admin delete user error:', error);
    return json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
    }, 500);
  }
});
