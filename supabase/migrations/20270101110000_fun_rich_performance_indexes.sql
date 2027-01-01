-- Hiệu năng fun.rich 01/01/2027: chỉ thêm index và tính gift_eligible trực
-- tiếp từ dòng profiles đang đọc, thay vì gọi hàm truy vấn lại từng hồ sơ.
-- Không đổi dữ liệu, eligibility, tiền, biên nhận hay Honor.
-- Idempotent: chạy lại không tạo index trùng. Cần chạy trên Supabase
-- production (SQL Editor) mới có hiệu lực phía database.

create index if not exists posts_lucky_request_round_created_idx
  on public.posts ((metadata->>'kind'), created_at desc)
  where metadata->>'kind' = 'lucky_envelope_open_request_round_v1';

create index if not exists posts_gift_celebration_public_created_idx
  on public.posts (created_at desc)
  where post_type = 'gift_celebration'
    and visibility = 'public'
    and deleted_at is null;

create index if not exists comments_lucky_request_post_created_idx
  on public.comments (post_id, created_at asc)
  where content like '🧧 Bé bấm mở Bao Lì Xì Yêu Thương%';

create index if not exists comments_lucky_cancel_post_created_idx
  on public.comments (post_id, created_at asc)
  where content like '🧧 Người tặng đã xoá yêu cầu mở Bao Lì Xì chờ duyệt%';

create index if not exists donations_lucky_envelope_created_idx
  on public.donations (created_at desc)
  where message like '🧧 Bao Lì Xì Yêu Thương%';

create index if not exists donations_lucky_direct_created_idx
  on public.donations (created_at desc, id desc)
  where message ilike '🧧 Bao Lì Xì Yêu Thương ·%';

create index if not exists donations_sender_recipient_created_idx
  on public.donations (sender_id, recipient_id, created_at desc);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists profiles_username_normalized_idx
  on public.profiles (username_normalized);

create index if not exists profiles_public_wallet_idx
  on public.profiles (public_wallet_address)
  where public_wallet_address is not null;

-- Bảng escrow có thể chưa tồn tại ở một số môi trường; chỉ tạo index khi có.
do $$
begin
  if to_regclass('public.lucky_envelope_rounds') is not null then
    execute 'create index if not exists lucky_envelope_rounds_status_created_idx
      on public.lucky_envelope_rounds (status, created_at desc, id desc)';
  end if;
  if to_regclass('public.lucky_envelope_claims') is not null then
    execute 'create index if not exists lucky_envelope_claims_recipient_round_idx
      on public.lucky_envelope_claims (recipient_id, round_id)';
  end if;
  if to_regclass('public.lucky_envelope_recipients') is not null then
    execute 'create index if not exists lucky_envelope_recipients_recipient_round_idx
      on public.lucky_envelope_recipients (recipient_id, round_id)';
  end if;
end $$;

-- Giữ nguyên thứ tự cột và đúng logic eligibility hiện tại. Biểu thức trực
-- tiếp dùng chính dòng profiles của view nên không còn subquery theo từng id.
create or replace view public.public_profiles as
select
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
  (
    p.id <> 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a'::uuid
    and coalesce(p.is_banned, false) = false
    and (
      p.id = '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740'::uuid
      or lower(regexp_replace(coalesce(p.username_normalized, p.username, ''), '^@', '')) = any (array[
        'father','camlyd','leminhtri','angelquangvu','angeltotam','angelquan',
        'angelthuongchieu','angelthanhtien','angeldieungoc','angellam','khanhvy',
        'angelanhnguyet','angelhappy','angelqueanh','angelhoangtydo','angelhoangkim',
        'angelhuynhtydo','angelgiau','angelthanhtinh','angelthuha','angelhuukiet',
        'angelnguyenhoa','angelhoaian','angelkimngan','angelkhanhi','angelaivan',
        'angel_thuytram','angelthutrang','kieuphias','angelutopia','angelthuhuyen',
        'angelnguyenloan','angeltriduc','caodinhlam','thanhnghiado','angelbachviet',
        'votiphucoin'
      ])
      or (
        coalesce(p.account_status, 'active') = 'active'
        and coalesce(p.reward_locked, false) = false
        and not (
          coalesce(p.signup_method, '') = 'wallet'
          and not (
            coalesce(p.account_status, '') = 'active'
            and coalesce(p.reward_locked, true) = false
          )
        )
      )
    )
  ) as gift_eligible
from public.profiles p;

grant select on public.public_profiles to anon;
grant select on public.public_profiles to authenticated;

-- Kiểm tra nhanh sau khi chạy (kết quả mong đợi: gift_eligible vẫn là boolean,
-- index hiển thị trong danh sách trả về).
select
  (select count(*) from pg_indexes
   where schemaname = 'public'
     and indexname in (
       'posts_lucky_request_round_created_idx',
       'comments_lucky_request_post_created_idx',
       'comments_lucky_cancel_post_created_idx',
       'donations_lucky_direct_created_idx',
       'notifications_user_created_idx',
       'profiles_username_normalized_idx'
     )) as performance_indexes_present,
  (select count(*) from public.public_profiles where gift_eligible is null) as gift_eligible_null_rows;
