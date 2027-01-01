-- Bé Gấu (Angel Hữu Kiệt) trong sheet Điểm danh Love House:
-- link angelhuukiet, ví 0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a.
-- Tài khoản đúng hiện mang username wallet_d7242f38lw2k và có avatar/bìa.
-- Username angelhuukiet đang gắn nhầm tài khoản mới không tên/avatar,
-- ví đuôi 089. Vì username/username_normalized là duy nhất, Bé Gấu thật
-- tự đổi username không được cho tới khi tên được giải phóng.
-- Migration này chỉ đổi username hai tài khoản đã xác minh, không đổi ví/tiền,
-- không xóa tài khoản/giao dịch. Chạy lại khi đã sửa xong vẫn an toàn.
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

  if canonical_username = 'angelhuukiet' and wrong_username <> 'angelhuukiet' then
    return jsonb_build_object('ok', true, 'changed', false, 'username', 'angelhuukiet');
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
    set username = wrong_new_username,
        username_normalized = wrong_new_username,
        updated_at = now()
    where id = wrong_id;

    insert into public.username_history (user_id, old_username, new_username)
    values (wrong_id, 'angelhuukiet', wrong_new_username);
    changed := true;
  elsif exists (
    select 1 from public.profiles
    where username_normalized = 'angelhuukiet' and id <> canonical_id
  ) then
    raise exception 'angelhuukiet is held by another unexpected profile';
  end if;

  update public.profiles
  set username = 'angelhuukiet',
      username_normalized = 'angelhuukiet',
      display_name = coalesce(nullif(display_name, ''), 'Bé Gấu'),
      updated_at = now()
  where id = canonical_id;

  insert into public.username_history (user_id, old_username, new_username)
  values (canonical_id, 'wallet_d7242f38lw2k', 'angelhuukiet');

  return jsonb_build_object(
    'ok', true,
    'changed', true,
    'wrong_account_released', changed,
    'username', 'angelhuukiet'
  );
end;
$$;

revoke all on function public.repair_angelhuukiet_username() from public;
grant execute on function public.repair_angelhuukiet_username() to authenticated;

select public.repair_angelhuukiet_username();

commit;
