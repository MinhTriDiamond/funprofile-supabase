-- Vòng #23 (21/12/2026): xác thực địa chỉ Bitcoin hai tầng.
--
-- Bối cảnh: MetaMask tiện ích 13.61.1 ký Bitcoin lỗi "KeyringController -
-- Keyring not found" (lỗi phía MetaMask, đã kiểm chứng), nên Trí duyệt
-- xác thực hai tầng:
--   * Tầng 1 (gắn nhanh): kết nối ví Bitcoin lấy địa chỉ từ phiên ví,
--     ký tuyên bố bằng ví EVM trên profile. Máy chủ kiểm chứng chữ ký EVM.
--   * Tầng 2 (huy hiệu xác thực): ký bằng chính ví Bitcoin (BIP-322),
--     bằng chứng mật mã tuyệt đối, ghi đè khai nhận tầng 1 của profile khác.
--
-- Cột btc_verification_level: 0 = chưa gắn, 1 = gắn tầng 1 (hoặc địa chỉ
-- cũ đã gắn từ trước), 2 = đã xác thực sở hữu bằng chữ ký Bitcoin.
-- Chỉ máy chủ (service_role qua edge function) ghi cột này: cấp SELECT
-- cho anon/authenticated để hiển thị huy hiệu, không cấp UPDATE/INSERT.
-- Additive only, không đổi dữ liệu hiện có ngoài backfill mức 1.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS btc_verification_level smallint NOT NULL DEFAULT 0;

UPDATE public.profiles
SET btc_verification_level = 1
WHERE btc_address IS NOT NULL
  AND btc_address <> ''
  AND btc_verification_level = 0;

GRANT SELECT (btc_verification_level) ON public.profiles TO anon, authenticated;

COMMENT ON COLUMN public.profiles.btc_verification_level IS
  'Mức xác thực địa chỉ Bitcoin: 0 chưa gắn, 1 gắn tầng 1 (kết nối ví + ký EVM, hoặc địa chỉ cũ), 2 xác thực sở hữu bằng chữ ký Bitcoin BIP-322. Chỉ service_role ghi.';
