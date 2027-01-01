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
const PROTECTED_USERNAMES = new Set(['angelhuukiet', 'father', 'camlyd']);
// Tài khoản 089 đã nhận tiền thật nhưng biên nhận không gắn recipient_id đầy đủ;
// luôn ẩn danh/khoá, không xoá cứng làm mất đối chiếu.
const FINANCIAL_TOMBSTONE_USER_IDS = new Set(['ce0b52c6-cd6f-4978-9ab7-6d36562bb49a']);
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

    const { data: roleData, error: roleError } = await adminClient
      .from('user_roles').select('role')
      .eq('user_id', adminId).eq('role', 'admin').maybeSingle();
    if (roleError) return json({ error: 'Chưa kiểm tra được quyền admin', details: roleError.message }, 500);
    if (!roleData) return json({ error: 'Chỉ admin mới xoá vĩnh viễn tài khoản được.' }, 403);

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
      .select('id,username,username_normalized,public_wallet_address,wallet_address,external_wallet_address,is_banned,pending_reward,approved_reward')
      .eq('id', targetUserId).maybeSingle();
    if (profileReadError) return json({ error: 'Không đọc được tài khoản cần xoá', details: profileReadError.message }, 500);
    if (!profile) return json({ error: 'Không tìm thấy tài khoản cần xoá' }, 404);
    if (PROTECTED_USERNAMES.has(String(profile.username || '').toLowerCase())) {
      return json({ error: 'Tài khoản này được bảo vệ, không xoá qua đường này.' }, 400);
    }
    if (confirmUsername !== profile.username) {
      return json({ error: 'Username xác nhận không khớp tài khoản cần xoá.' }, 400);
    }
    const wallet = String(profile.public_wallet_address || profile.wallet_address || profile.external_wallet_address || '');
    if (wallet && confirmWalletSuffix.length < 3) {
      return json({ error: 'Cần nhập đuôi ví để xác nhận đúng tài khoản cần xoá.' }, 400);
    }
    if (wallet && !wallet.toLowerCase().endsWith(confirmWalletSuffix)) {
      return json({ error: 'Đuôi ví xác nhận không khớp tài khoản cần xoá.' }, 400);
    }
    const { data: targetRole, error: targetRoleError } = await adminClient
      .from('user_roles').select('role').eq('user_id', targetUserId).eq('role', 'admin').maybeSingle();
    if (targetRoleError) return json({ error: 'Chưa kiểm tra được quyền của tài khoản cần xoá', details: targetRoleError.message }, 500);
    if (targetRole) return json({ error: 'Không xoá tài khoản admin qua đường này.' }, 400);

    const deletionResults: Record<string, string> = {};
    const isMissingTable = (error: any) =>
      error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|Could not find the table/i.test(String(error?.message || ''));
    const countRows = async (table: string, column: string, value: string = targetUserId) => {
      const { count, error } = await adminClient.from(table)
        .select('id', { count: 'exact', head: true }).eq(column, value);
      if (error) {
        if (isMissingTable(error)) return 0;
        throw new Error(`Chưa kiểm tra được ${table}.${column}: ${error.message}`);
      }
      return count || 0;
    };

    // Giao dịch/biên nhận đã hoàn tất không bao giờ bị xoá theo tài khoản.
    // Kiểm tra cả theo mã tài khoản và địa chỉ ví; lỗi kiểm tra thì dừng
    // trước khi xoá bất cứ dữ liệu nào, không mặc định coi là không có tiền.
    let financialCounts: Record<string, number>;
    try {
      financialCounts = {
        donations_sent: await countRows('donations', 'sender_id'),
        donations_received: await countRows('donations', 'recipient_id'),
        donations_sent_by_wallet: wallet ? await countRows('donations', 'sender_address', wallet) : 0,
        donations_received_by_wallet: wallet ? await countRows('donations', 'recipient_address', wallet) : 0,
        transactions: await countRows('transactions', 'user_id'),
        financial_transactions: await countRows('financial_transactions', 'user_id'),
        crypto_gifts_from: await countRows('crypto_gifts', 'from_user_id'),
        crypto_gifts_to: await countRows('crypto_gifts', 'to_user_id'),
        pending_reward: Number(profile.pending_reward) > 0 ? 1 : 0,
        approved_reward: Number(profile.approved_reward) > 0 ? 1 : 0,
        known_financial_tombstone: FINANCIAL_TOMBSTONE_USER_IDS.has(targetUserId) ? 1 : 0,
      };
    } catch (error) {
      return json({
        error: 'Chưa xoá: chưa kiểm tra chắc chắn tài khoản có giao dịch tiền hay không.',
        details: error instanceof Error ? error.message : String(error),
      }, 500);
    }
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
    const criticalTables = new Set([
      'notifications.actor_id', 'notifications.user_id', 'friendships.user_id',
      'friendships.friend_id', 'username_history.user_id', 'user_roles.user_id',
      'comments.user_id', 'posts.user_id',
    ]);
    const deleteRows = async (table: string, column: string) => {
      const { error } = await adminClient.from(table).delete().eq(column, targetUserId);
      const key = `${table}.${column}`;
      if (error && isMissingTable(error)) {
        deletionResults[key] = 'Skipped: table does not exist';
        return;
      }
      deletionResults[key] = error ? `Error: ${error.message}` : 'OK';
      if (error && criticalTables.has(key)) {
        throw new Error(`${key}: ${error.message}`);
      }
    };
    try {
      for (const [table, column] of tables) await deleteRows(table, column);
      // Bài/bình luận của tài khoản bị xoá; bài quà của người tặng khác giữ nguyên.
      for (const [table, column] of [['comments', 'user_id'], ['posts', 'user_id'], ['messages', 'sender_id']] as Array<[string, string]>) {
        await deleteRows(table, column);
      }
    } catch (error) {
      return json({
        error: 'Chưa xoá xong tài khoản. Một phần dữ liệu hiển thị có thể đã bị xoá, nhưng profile/đăng nhập chưa bị xoá.',
        details: error instanceof Error ? error.message : String(error),
        deletionResults, financialCounts,
      }, 500);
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

    const { error: auditError } = await adminClient.from('audit_logs').insert({
      admin_id: adminId,
      action: 'admin_delete_user',
      target_user_id: targetUserId,
      reason: mode === 'hard_deleted' ? 'Admin hard-deleted user account' : 'Admin anonymized/locked user with completed financial records',
      details: { mode, username: profile.username, wallet_suffix: wallet.slice(-5), financialCounts, cancelledRequests, deletionResults },
    });
    if (auditError) {
      return json({
        error: 'Tài khoản đã xử lý nhưng chưa ghi được nhật ký kiểm tra.',
        details: auditError.message,
        mode, profile_deleted: profileDeleted, auth_deleted: authDeleted,
        login_banned: loginBanned, deletionResults, financialCounts,
      }, 500);
    }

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
