-- Vòng #18 (11/12/2026): mở lại đổi địa chỉ BTC — chỉ cho địa chỉ đã xác minh sở hữu.
--
-- Đổi trigger enforce_btc_address_lock (giữ nguyên tên trigger trg_btc_address_lock):
--   * Không đổi giá trị -> cho qua như cũ.
--   * Xóa địa chỉ về NULL (gỡ ví) -> luôn cho phép.
--   * Tiến trình hệ thống (service_role/postgres, không có auth.uid) -> cho phép.
--   * Admin -> cho phép (đường xử lý thủ công).
--   * Cờ btc_address_updates_enabled tắt -> chỉ admin/hệ thống được đổi (như cũ).
--   * Cờ bật -> user thường chỉ được đổi sang địa chỉ mà resolve_btc_owner()
--     trả đúng user đó, tức địa chỉ đã xác minh sở hữu bằng chữ ký BIP-322
--     qua edge function btc-ownership-verify (claim_btc_ownership).
-- Bật cờ app_settings.btc_address_updates_enabled = 'true'.
-- Không tạo bảng mới nên không cần GRANT thêm.

UPDATE public.app_settings SET value = 'true' WHERE key = 'btc_address_updates_enabled';

CREATE OR REPLACE FUNCTION public.enforce_btc_address_lock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_enabled boolean;
  v_uid uuid;
  v_owner uuid;
BEGIN
  IF NEW.btc_address IS NOT DISTINCT FROM OLD.btc_address THEN
    RETURN NEW;
  END IF;

  -- Gỡ ví (xóa về NULL) luôn được phép.
  IF NEW.btc_address IS NULL THEN
    RETURN NEW;
  END IF;

  v_uid := auth.uid();

  -- Tiến trình hệ thống (không có auth.uid) luôn được phép.
  IF v_uid IS NULL AND current_user IN ('service_role', 'postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  -- Admin luôn được phép (đường xử lý thủ công).
  IF v_uid IS NOT NULL AND public.has_role(v_uid, 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  SELECT (value)::text::boolean INTO v_enabled
  FROM public.app_settings WHERE key = 'btc_address_updates_enabled';

  IF v_enabled IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'BTC_ADDRESS_LOCKED: Tính năng đổi địa chỉ BTC đang tạm khoá để bảo trì/bảo vệ tài sản. Vui lòng liên hệ admin nếu cần đổi ví khẩn cấp.'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Cờ bật: chỉ cho đổi sang địa chỉ đã xác minh sở hữu bằng chữ ký BIP-322.
  SELECT public.resolve_btc_owner(NEW.btc_address, now()) INTO v_owner;
  IF v_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'BTC_ADDRESS_NOT_VERIFIED: Địa chỉ BTC mới chưa được xác minh sở hữu bằng chữ ký. Vui lòng xác thực sở hữu trong phần sửa hồ sơ trước khi đổi ví.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
