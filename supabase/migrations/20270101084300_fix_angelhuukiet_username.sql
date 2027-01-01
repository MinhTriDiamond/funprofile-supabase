-- Bé Gấu (Angel Hữu Kiệt) trong sheet Điểm danh Love House:
-- link angelhuukiet, ví 0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a.
-- Tài khoản đúng hiện mang username wallet_d7242f38lw2k và có avatar/bìa.
-- Username angelhuukiet đang gắn nhầm tài khoản mới không tên/avatar,
-- ví đuôi 089. Vì username/username_normalized là duy nhất, Bé Gấu thật
-- tự đổi username không được cho tới khi tên được giải phóng.
-- Migration này trả username cho Bé Gấu thật, khoá tài khoản 089, huỷ vĩnh
-- viễn lệnh bấm nhận quà chưa trả tiền của tài khoản 089 bằng dấu huỷ,
-- xoá thông báo yêu cầu mở bao liên quan và ẩn riêng tư bao do tài khoản
-- đó tạo. Không đổi ví/tiền, không xoá tài khoản/giao dịch/biên nhận đã
-- hoàn tất. Chạy lại khi đã sửa xong vẫn an toàn và không huỷ trùng.
begin;

create or replace function public.repair_angelhuukiet_username()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  canonical_id constant uuid := '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740';
  wrong_id constant uuid := 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a';
  canonical_username text;
  wrong_username text;
  wrong_new_username text := 'wallet_0x7cc137d9b3facdbe';
  changed boolean := false;
  cancelled_requests integer := 0;
  deleted_notifications integer := 0;
  hidden_rounds integer := 0;
  marker_user_id uuid;
begin
  -- Chỉ Bé Gấu thật hoặc admin mới gọi được. Khi chạy migration trực tiếp
  -- trong SQL Editor, auth.uid() có thể trống; trường hợp đó là người có
  -- quyền database chủ động chạy migration nên vẫn cho phép.
  if auth.uid() is not null
     and auth.uid() <> canonical_id
     and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only Angel Huu Kiet or an admin can repair this username';
  end if;

  select username into canonical_username
  from public.profiles
  where id = canonical_id
  for update;

  select username into wrong_username
  from public.profiles
  where id = wrong_id
  for update;

  if canonical_username is null or wrong_username is null then
    raise exception 'Angel Huu Kiet profiles not found as expected';
  end if;

  -- Huỷ mọi lệnh chờ chưa trả tiền của tài khoản 089. Dấu huỷ giữ comment
  -- gốc làm bằng chứng; giao dịch/biên nhận đã hoàn tất không bị chạm tới.
  marker_user_id := coalesce(auth.uid(), canonical_id);
  with unpaid as (
    select req.id, req.post_id
    from public.comments req
    where req.user_id = wrong_id
      and req.content like '🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ.%'
      and not exists (
        select 1 from public.donations paid
        where paid.recipient_id = wrong_id
          and paid.message like '🧧 Bao Lì Xì Yêu Thương · Yêu cầu mở bao · Đợt ' || req.post_id::text || ':%'
      )
      and not exists (
        select 1 from public.comments cancelled
        where cancelled.post_id = req.post_id
          and cancelled.content like '%[LE_CANCEL:' || req.id::text || ':' || wrong_id::text || ']%'
      )
  ), inserted as (
    insert into public.comments (post_id, user_id, content)
    select post_id, marker_user_id,
      '🧧 Người tặng đã xoá yêu cầu mở Bao Lì Xì chờ duyệt ạ. [LE_CANCEL:' || id::text || ':' || wrong_id::text || ']'
    from unpaid
    returning id
  )
  select count(*) into cancelled_requests from inserted;

  with deleted as (
    delete from public.notifications
    where (actor_id = wrong_id and type = 'lucky_envelope_open_request')
       or (user_id = wrong_id and type in ('lucky_envelope_open_request', 'lucky_envelope_available'))
    returning id
  )
  select count(*) into deleted_notifications from deleted;

  with hidden as (
    update public.posts
    set visibility = 'private'
    where user_id = wrong_id
      and post_type = 'lucky_envelope'
      and coalesce(visibility, '') <> 'private'
    returning id
  )
  select count(*) into hidden_rounds from hidden;

  if canonical_username = 'angelhuukiet' and wrong_username <> 'angelhuukiet' then
    update public.profiles set is_banned = true, updated_at = now() where id = wrong_id;
    return jsonb_build_object(
      'ok', true, 'changed', false, 'username', 'angelhuukiet',
      'cancelled_unpaid_requests', cancelled_requests,
      'deleted_notifications', deleted_notifications,
      'hidden_wrong_rounds', hidden_rounds,
      'wrong_account_banned', true
    );
  end if;

  if canonical_username <> 'wallet_d7242f38lw2k' then
    raise exception 'Canonical Angel Huu Kiet username is unexpected: %', canonical_username;
  end if;

  if wrong_username = 'angelhuukiet' then
    if exists (
      select 1 from public.profiles
      where username_normalized = wrong_new_username and id <> wrong_id
    ) then
      wrong_new_username := 'wallet_0x7cc137d9b3facdbe_089';
    end if;

    update public.profiles
    -- username_normalized là generated column: chỉ gán username,
    -- PostgreSQL tự sinh username_normalized tương ứng.
    set username = wrong_new_username,
        is_banned = true,
        updated_at = now()
    where id = wrong_id;

    insert into public.username_history (user_id, old_username, new_username)
    values (wrong_id, 'angelhuukiet', wrong_new_username)
    on conflict (user_id, old_username) do nothing;
    changed := true;
  elsif exists (
    select 1 from public.profiles
    where username_normalized = 'angelhuukiet' and id <> canonical_id
  ) then
    raise exception 'angelhuukiet is held by another unexpected profile';
  end if;

  update public.profiles
  -- username_normalized là generated column, không gán trực tiếp.
  set username = 'angelhuukiet',
      display_name = coalesce(nullif(display_name, ''), 'Bé Gấu'),
      updated_at = now()
  where id = canonical_id;

  insert into public.username_history (user_id, old_username, new_username)
  values (canonical_id, 'wallet_d7242f38lw2k', 'angelhuukiet')
  on conflict (user_id, old_username) do nothing;

  return jsonb_build_object(
    'ok', true,
    'changed', true,
    'wrong_account_released', changed,
    'username', 'angelhuukiet',
    'cancelled_unpaid_requests', cancelled_requests,
    'deleted_notifications', deleted_notifications,
    'hidden_wrong_rounds', hidden_rounds,
    'wrong_account_banned', true
  );
end;
$$;

revoke all on function public.repair_angelhuukiet_username() from public;
grant execute on function public.repair_angelhuukiet_username() to authenticated;

select public.repair_angelhuukiet_username();

commit;

-- Đường xoá cứng hẹp cho admin-delete-user:
-- Trigger cũ chặn mọi DELETE profiles qua PostgREST, kể cả service-role
-- Edge Function, nên nút “Xoá vĩnh viễn” luôn lỗi ở bước profile/auth.
-- Chỉ RPC service-role dưới đây được đặt cờ cục bộ trong đúng transaction
-- để xoá một profile; anon/authenticated thường vẫn bị chặn như cũ.
begin;

create or replace function public.block_profile_delete_postgrest()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if current_setting('application_name', true) like 'PostgREST%'
     and coalesce(current_setting('app.allow_profile_delete', true), '') <> 'on' then
    raise exception 'Profile deletion via PostgREST is blocked' using errcode = '42501';
  end if;
  return old;
end;
$fn$;

create or replace function public.admin_delete_profile_hard(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;
  -- Không bao giờ xoá nhầm Bé Gấu thật qua đường xử lý tài khoản 089.
  if p_user_id = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740'::uuid then
    raise exception 'Protected canonical Angel Huu Kiet account';
  end if;
  if exists (
    select 1 from public.profiles
    where id = p_user_id
      and lower(coalesce(username, '')) in ('angelhuukiet', 'father', 'camlyd')
  ) then
    raise exception 'Protected account cannot be hard-deleted';
  end if;
  -- Còn giao dịch/biên nhận thì phải ẩn danh/khoá ở Edge Function,
  -- không xoá cứng profile làm mất đối chiếu.
  if exists (
    select 1 from public.donations
    where sender_id = p_user_id or recipient_id = p_user_id
  ) then
    raise exception 'Financial records exist; anonymize instead of hard delete';
  end if;
  perform set_config('app.allow_profile_delete', 'on', true);
  delete from public.profiles where id = p_user_id;
  return found;
end;
$$;

revoke all on function public.admin_delete_profile_hard(uuid) from public;
revoke all on function public.admin_delete_profile_hard(uuid) from anon;
revoke all on function public.admin_delete_profile_hard(uuid) from authenticated;
grant execute on function public.admin_delete_profile_hard(uuid) to service_role;

commit;
