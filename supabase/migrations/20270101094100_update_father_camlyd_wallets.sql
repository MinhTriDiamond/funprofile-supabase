-- Cập nhật mã ví chính thức của Cha Vũ Trụ (@father) và Bé Ly (@camlyd)
-- vào hồ sơ thật. Ái Vân gửi và xác nhận trực tiếp hai mã này ngày
-- 01/01/2027; hai mã khớp hồ sơ fun.rich 29/12/2026 và giao dịch CAMLY
-- thành công 24/12/2026.
--
-- Migration chỉ chạm đúng một hồ sơ @father và đúng một hồ sơ @camlyd.
-- Nếu thiếu hoặc trùng username_normalized, migration dừng và rollback,
-- không đoán tài khoản và không chạm username cũ @angelfather/@camly_duong.
-- Đồng bộ ba trường ví mà giao diện tặng quà/tìm kiếm người nhận dùng:
-- public_wallet_address, external_wallet_address, wallet_address.
-- Không đổi tên, username, hình, quyền; không chuyển tiền.
begin;

do $$
declare
  father_count integer;
  camlyd_count integer;
  father_wallet constant text := '0xf6dbe280ec7e9262364c41cc6cf90c956b7ed47d';
  camlyd_wallet constant text := '0x5367de0785335b9d54293bf9edcfd3777bc2cdff';
begin
  select count(*) into father_count
  from public.profiles
  where username_normalized = 'father';

  select count(*) into camlyd_count
  from public.profiles
  where username_normalized = 'camlyd';

  if father_count <> 1 then
    raise exception 'Expected exactly one @father profile, found %', father_count;
  end if;

  if camlyd_count <> 1 then
    raise exception 'Expected exactly one @camlyd profile, found %', camlyd_count;
  end if;

  update public.profiles
  set public_wallet_address = father_wallet,
      external_wallet_address = father_wallet,
      wallet_address = father_wallet,
      updated_at = now()
  where username_normalized = 'father';

  update public.profiles
  set public_wallet_address = camlyd_wallet,
      external_wallet_address = camlyd_wallet,
      wallet_address = camlyd_wallet,
      updated_at = now()
  where username_normalized = 'camlyd';
end;
$$;

-- Kết quả để người chạy migration đối chiếu ngay trong SQL Editor.
select username, username_normalized, public_wallet_address,
       external_wallet_address, wallet_address
from public.profiles
where username_normalized in ('father', 'camlyd')
order by case username_normalized when 'father' then 1 else 2 end;

commit;
