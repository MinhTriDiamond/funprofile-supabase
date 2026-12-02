-- Chặn địa chỉ hợp đồng token và địa chỉ zero làm ví cá nhân trên profiles.
-- Bao phủ mọi đường ghi: EditProfile cập nhật trực tiếp, connect-external-wallet,
-- sso-web3-auth, và mọi hàm sau này.
-- Chỉ chặn khi giá trị ví đang được đặt hoặc đổi thành địa chỉ bị chặn, để các
-- dòng cũ (nếu còn) vẫn sửa được các trường khác và vẫn xoá được ví.
CREATE OR REPLACE FUNCTION public.profiles_reject_contract_wallet()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  blocked text[] := ARRAY[
    '0x55d398326f99059ff775485246999027b3197955', -- USDT
    '0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c', -- BTCB
    '0x0910320181889fefde0bb1ca63962b0a8882e413', -- CAMLY
    '0x39a1b047d5d143f8874888cfa1d30fb2ae6f0cd6', -- FUN
    '0x0000000000000000000000000000000000000000' -- địa chỉ zero
  ];
BEGIN
  IF NEW.wallet_address IS NOT NULL
    AND lower(NEW.wallet_address) = ANY (blocked)
    AND (TG_OP = 'INSERT' OR OLD.wallet_address IS NULL
      OR lower(OLD.wallet_address) IS DISTINCT FROM lower(NEW.wallet_address)) THEN
    RAISE EXCEPTION 'Địa chỉ ví không được là địa chỉ hợp đồng token: %', NEW.wallet_address;
  END IF;
  IF NEW.public_wallet_address IS NOT NULL
    AND lower(NEW.public_wallet_address) = ANY (blocked)
    AND (TG_OP = 'INSERT' OR OLD.public_wallet_address IS NULL
      OR lower(OLD.public_wallet_address) IS DISTINCT FROM lower(NEW.public_wallet_address)) THEN
    RAISE EXCEPTION 'Địa chỉ ví không được là địa chỉ hợp đồng token: %', NEW.public_wallet_address;
  END IF;
  IF NEW.external_wallet_address IS NOT NULL
    AND lower(NEW.external_wallet_address) = ANY (blocked)
    AND (TG_OP = 'INSERT' OR OLD.external_wallet_address IS NULL
      OR lower(OLD.external_wallet_address) IS DISTINCT FROM lower(NEW.external_wallet_address)) THEN
    RAISE EXCEPTION 'Địa chỉ ví không được là địa chỉ hợp đồng token: %', NEW.external_wallet_address;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_reject_contract_wallet ON public.profiles;
CREATE TRIGGER trg_profiles_reject_contract_wallet
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profiles_reject_contract_wallet();

REVOKE EXECUTE ON FUNCTION public.profiles_reject_contract_wallet() FROM PUBLIC;
