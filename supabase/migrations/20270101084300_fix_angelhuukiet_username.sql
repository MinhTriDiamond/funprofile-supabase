-- Bé Gấu (Angel Hữu Kiệt) trong sheet Điểm danh Love House:
-- link angelhuukiet, ví 0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a.
-- Tài khoản đúng hiện mang username wallet_d7242f38lw2k và có avatar/bìa.
-- Username angelhuukiet đang gắn nhầm tài khoản mới không tên/avatar.
-- Migration này chỉ đổi username hai tài khoản đã xác minh, không đổi ví/tiền.
begin;

do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740'
      and username = 'wallet_d7242f38lw2k'
  ) then
    raise exception 'Canonical Angel Huu Kiet profile not found as expected';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a'
      and username = 'angelhuukiet'
  ) then
    raise exception 'Wrong angelhuukiet profile not found as expected';
  end if;
end $$;

update public.profiles
set username = 'wallet_0x7cc137d9b3facdbe',
    username_normalized = 'wallet_0x7cc137d9b3facdbe',
    updated_at = now()
where id = 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a';

update public.profiles
set username = 'angelhuukiet',
    username_normalized = 'angelhuukiet',
    display_name = coalesce(nullif(display_name, ''), 'Bé Gấu'),
    updated_at = now()
where id = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740';

insert into public.username_history (user_id, old_username, new_username)
values
  ('ce0b52c6-cd6f-4978-9ab7-6d36562bb49a', 'angelhuukiet', 'wallet_0x7cc137d9b3facdbe'),
  ('018c6aa1-a3ba-4bbd-b07c-1c1d6146b740', 'wallet_d7242f38lw2k', 'angelhuukiet');

commit;
