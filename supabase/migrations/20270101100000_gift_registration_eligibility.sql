-- Hồ sơ tạm chỉ đăng nhập bằng ví (wallet-first, account_status='limited',
-- reward_locked=true) chỉ được xem fun.rich. Hồ sơ đó không được bấm nhận
-- Bao Lì Xì và không hiện trong chọn người nhận cho tới khi đăng ký/hoàn tất
-- tài khoản. 37 LoveHUB, Bé Gấu thật, @father và @camlyd luôn được nhận;
-- tài khoản nhầm ví đuôi 089 và tài khoản bị cấm luôn bị chặn.

CREATE OR REPLACE FUNCTION public.is_gift_eligible_profile(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT
      p.id <> 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a'::uuid
      AND COALESCE(p.is_banned, false) = false
      AND (
        p.id = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740'::uuid
        OR lower(regexp_replace(COALESCE(p.username_normalized, p.username, ''), '^@', '')) = ANY (ARRAY[
          'father','camlyd','leminhtri','angelquangvu','angeltotam','angelquan',
          'angelthuongchieu','angelthanhtien','angeldieungoc','angellam','khanhvy',
          'angelanhnguyet','angelhappy','angelqueanh','angelhoangtydo','angelhoangkim',
          'angelhuynhtydo','angelgiau','angelthanhtinh','angelthuha','angelhuukiet',
          'angelnguyenhoa','angelhoaian','angelkimngan','angelkhanhi','angelaivan',
          'angel_thuytram','angelthutrang','kieuphias','angelutopia','angelthuhuyen',
          'angelnguyenloan','angeltriduc','caodinhlam','thanhnghiado','angelbachviet',
          'votiphucoin'
        ])
        OR (
          COALESCE(p.account_status, 'active') = 'active'
          AND COALESCE(p.reward_locked, false) = false
          AND NOT (
            COALESCE(p.signup_method, '') = 'wallet'
            AND NOT (
              COALESCE(p.account_status, '') = 'active'
              AND COALESCE(p.reward_locked, true) = false
            )
          )
        )
      )
    FROM public.profiles p
    WHERE p.id = p_user_id
  ), false);
$$;

REVOKE ALL ON FUNCTION public.is_gift_eligible_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_gift_eligible_profile(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_gift_eligible_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_gift_eligible_profile(uuid) TO service_role;

-- Thêm một cờ hẹp gift_eligible vào public_profiles để giao diện lọc người
-- nhận mà không lộ thêm trạng thái đăng ký chi tiết. Giữ nguyên thứ tự các
-- cột cũ và thêm cột mới ở cuối.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  id,
  username,
  username_normalized,
  avatar_url,
  bio,
  cover_url,
  created_at,
  full_name,
  display_name,
  social_links,
  public_wallet_address,
  is_banned,
  location,
  workplace,
  education,
  relationship_status,
  btc_address,
  is_live,
  current_live_session_id,
  live_started_at,
  public.is_gift_eligible_profile(id) AS gift_eligible
FROM public.profiles p;

GRANT SELECT ON public.public_profiles TO anon;
GRANT SELECT ON public.public_profiles TO authenticated;

-- Chặn phía máy chủ cho luồng thủ công: yêu cầu mở Bao Lì Xì được ghi bằng
-- một comment có tiền tố cố định. Nếu hồ sơ chưa hoàn tất đăng ký cố insert
-- trực tiếp bằng API, trigger này từ chối trước khi yêu cầu chờ được tạo.
CREATE OR REPLACE FUNCTION public.block_incomplete_lucky_envelope_claim()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.content LIKE '🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ.%'
     AND NOT public.is_gift_eligible_profile(NEW.user_id) THEN
    RAISE EXCEPTION 'registration_incomplete: Hãy đăng ký/hoàn tất tài khoản trước khi nhận quà'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_block_incomplete_lucky_envelope_claim ON public.comments;
CREATE TRIGGER trg_block_incomplete_lucky_envelope_claim
BEFORE INSERT ON public.comments
FOR EACH ROW
EXECUTE FUNCTION public.block_incomplete_lucky_envelope_claim();
