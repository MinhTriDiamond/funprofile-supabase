-- Vòng #30, quyết định của Trí 25/12/2026: ký xác nhận ví EVM xong chưa
-- lưu địa chỉ Bitcoin vào hồ sơ; chỉ bấm Cập nhật hồ sơ mới lưu.
-- Phiếu chờ lưu nằm trên chính dòng btc_ownership_challenges đã dùng để
-- ký, ràng buộc người dùng + ví EVM ký + địa chỉ Bitcoin, hết hạn 30
-- phút, dùng một lần. Không tạo bảng mới nên không phát sinh GRANT bảng;
-- quyền bảng hiện tại giữ nguyên, chỉ máy chủ service_role ghi phiếu.
-- Giao diện cũ không gửi mode pending vẫn giữ hành vi lưu ngay, nên
-- migration này tương thích ngược với production đang chạy.
-- Rollback: drop function apply_pending_btc_link, bỏ 7 cột pending và
-- index; phiếu chờ chưa áp dụng mất hiệu lực, hồ sơ không bị chạm.

alter table public.btc_ownership_challenges
  add column if not exists pending_evm_address text,
  add column if not exists pending_verified_at timestamptz,
  add column if not exists pending_expires_at timestamptz,
  add column if not exists pending_consumed_at timestamptz,
  add column if not exists pending_level smallint not null default 1,
  add column if not exists pending_method text,
  add column if not exists pending_evidence text;

create index if not exists btc_ownership_challenges_pending_idx
  on public.btc_ownership_challenges (user_id, pending_expires_at)
  where pending_evm_address is not null and pending_consumed_at is null;

-- Áp dụng phiếu chờ nguyên tử trong một giao dịch: khóa phiếu và hồ sơ,
-- kiểm tra hết hạn, dùng một lần, ví ký còn khớp ví EVM trên hồ sơ, địa
-- chỉ chưa thuộc hồ sơ khác, rồi mới ghi profiles.btc_address và mức xác
-- thực. Đổi sang địa chỉ khác không kế thừa mức 2 của địa chỉ cũ; gắn lại
-- đúng địa chỉ đang giữ mức 2 thì giữ mức 2.
create or replace function public.apply_pending_btc_link(
  p_user_id uuid,
  p_nonce text,
  p_address text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_addr text := public.btc_normalize_address(p_address);
  v_ch public.btc_ownership_challenges;
  v_profile public.profiles;
  v_profile_evm text;
  v_level smallint;
begin
  select * into v_ch
  from public.btc_ownership_challenges
  where nonce = p_nonce
  for update;

  if not found
     or v_ch.user_id <> p_user_id
     or v_ch.address <> v_addr
     or v_ch.pending_evm_address is null
     or v_ch.pending_verified_at is null then
    raise exception 'pending_not_found';
  end if;

  if v_ch.pending_consumed_at is not null then
    raise exception 'pending_already_used';
  end if;

  if v_ch.pending_expires_at is null or v_ch.pending_expires_at <= now() then
    raise exception 'pending_expired';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'pending_not_found';
  end if;

  v_profile_evm := lower(trim(coalesce(
    nullif(v_profile.public_wallet_address, ''),
    v_profile.wallet_address,
    ''
  )));

  -- Phiếu ký ví EVM phải còn khớp ví EVM trên hồ sơ. Phiếu ký BIP-322
  -- bằng chính ví Bitcoin thì bằng chứng nằm ở chữ ký Bitcoin đã xác
  -- minh, không đối chiếu ví EVM.
  if coalesce(v_ch.pending_method, 'evm') = 'evm'
     and (v_profile_evm = '' or v_profile_evm <> lower(v_ch.pending_evm_address)) then
    raise exception 'pending_signer_mismatch';
  end if;

  if exists (
    select 1 from public.profiles
    where id <> p_user_id
      and btc_address is not null
      and lower(btc_address) = lower(v_addr)
      and (coalesce(v_ch.pending_method, 'evm') = 'evm'
           or coalesce(btc_verification_level, 0) >= 2)
  ) then
    raise exception 'btc_address_taken';
  end if;

  if coalesce(v_ch.pending_method, 'evm') = 'bip322' then
    v_level := 2;
  elsif lower(coalesce(v_profile.btc_address, '')) = lower(v_addr)
     and coalesce(v_profile.btc_verification_level, 0) >= 2 then
    v_level := 2;
  else
    v_level := 1;
  end if;

  -- Phiếu BIP-322 áp dụng mới chuyển quyền: gỡ địa chỉ khỏi hồ sơ tầng 1
  -- khác đang giữ, đúng như luồng verify cũ nhưng dời tới lúc bấm Cập
  -- nhật. Phiếu EVM đã bị chặn ở trên nếu địa chỉ thuộc hồ sơ khác.
  if coalesce(v_ch.pending_method, 'evm') = 'bip322' then
    update public.profiles
    set btc_address = null, btc_verification_level = 0
    where id <> p_user_id
      and btc_address is not null
      and lower(btc_address) = lower(v_addr)
      and coalesce(btc_verification_level, 0) < 2;
  end if;

  -- Lịch sử sở hữu BIP-322 chỉ ghi lúc áp dụng, không ghi lúc ký.
  if coalesce(v_ch.pending_method, 'evm') = 'bip322' then
    update public.btc_address_ownership_history
    set valid_to = now()
    where address = v_addr and valid_to is null;
    insert into public.btc_address_ownership_history (
      address, user_id, verification_method, verified_at, evidence_ref,
      created_by, request_id
    ) values (
      v_addr, p_user_id, 'signature', now(), v_ch.pending_evidence,
      p_user_id, v_ch.id::text
    );
  end if;

  update public.profiles
  set btc_address = v_addr,
      btc_verification_level = v_level
  where id = p_user_id;

  update public.btc_ownership_challenges
  set pending_consumed_at = now()
  where id = v_ch.id;

  return jsonb_build_object('success', true, 'level', v_level, 'address', v_addr);
end;
$function$;

revoke all on function public.apply_pending_btc_link(uuid, text, text) from public;
revoke execute on function public.apply_pending_btc_link(uuid, text, text) from anon, authenticated;
grant execute on function public.apply_pending_btc_link(uuid, text, text) to service_role;
