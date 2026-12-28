-- Connector window: mở cả khi user chỉ có ví public/external.
--
-- Trước đây connector_open_window_on_profile() chỉ xét
-- custodial_wallet_address / wallet_address, nên user gắn ví qua
-- public_wallet_address hoặc external_wallet_address không có
-- connector_windows và quà đầu tiên không được ghi nhận Connector.
--
-- Migration này (chờ bé Trí/admin rà soát rồi mới chạy production):
-- 1. Thay hàm mở cửa sổ để xét cả 4 trường ví EVM.
-- 2. Trigger UPDATE theo dõi cả 4 trường.
-- 3. Bổ sung cửa sổ còn thiếu CHỈ cho user tạo tài khoản trong 7 ngày
--    gần nhất (còn trong/gần cửa sổ 48 giờ). User cũ hơn được xử lý bởi
--    connector-backfill-7d (dry-run trước), không tự tạo hàng loạt ở đây.
-- Không xóa/sửa dữ liệu hiện có; ON CONFLICT DO NOTHING giữ nguyên cửa sổ cũ.

CREATE OR REPLACE FUNCTION public.connector_open_window_on_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hours integer;
  v_enabled boolean;
BEGIN
  SELECT (value)::text::integer INTO v_hours
    FROM public.connector_config WHERE key = 'window_hours';
  SELECT (value)::text::boolean INTO v_enabled
    FROM public.connector_config WHERE key = 'enabled';
  IF NOT COALESCE(v_enabled, true) THEN
    RETURN NEW;
  END IF;
  v_hours := COALESCE(v_hours, 48);

  IF NEW.custodial_wallet_address IS NOT NULL
     OR NEW.wallet_address IS NOT NULL
     OR NEW.public_wallet_address IS NOT NULL
     OR NEW.external_wallet_address IS NOT NULL THEN
    INSERT INTO public.connector_windows (user_id, opened_at, expires_at)
    VALUES (NEW.id, now(), now() + make_interval(hours => v_hours))
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connector_open_window_update ON public.profiles;
CREATE TRIGGER trg_connector_open_window_update
AFTER UPDATE OF custodial_wallet_address, wallet_address,
                public_wallet_address, external_wallet_address
ON public.profiles
FOR EACH ROW
WHEN (
  (OLD.custodial_wallet_address IS NULL AND NEW.custodial_wallet_address IS NOT NULL)
  OR (OLD.wallet_address IS NULL AND NEW.wallet_address IS NOT NULL)
  OR (OLD.public_wallet_address IS NULL AND NEW.public_wallet_address IS NOT NULL)
  OR (OLD.external_wallet_address IS NULL AND NEW.external_wallet_address IS NOT NULL)
)
EXECUTE FUNCTION public.connector_open_window_on_profile();

-- Bổ sung cửa sổ còn thiếu cho user mới gần đây (opened_at = lúc tạo
-- tài khoản để cửa sổ 48 giờ tính đúng từ created_at).
INSERT INTO public.connector_windows (user_id, opened_at, expires_at, status)
SELECT
  p.id,
  p.created_at,
  p.created_at + interval '48 hours',
  CASE
    WHEN p.created_at + interval '48 hours' > now() THEN 'open'
    ELSE 'expired'
  END
FROM public.profiles p
WHERE p.created_at >= now() - interval '7 days'
  AND (
    p.custodial_wallet_address IS NOT NULL
    OR p.wallet_address IS NOT NULL
    OR p.public_wallet_address IS NOT NULL
    OR p.external_wallet_address IS NOT NULL
  )
ON CONFLICT (user_id) DO NOTHING;
