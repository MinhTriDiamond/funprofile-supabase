-- Mỗi user chỉ tạo một yêu cầu mở bao cho mỗi đợt (posts.id).
-- Dedupe dữ liệu cũ trước khi tạo unique index; giữ yêu cầu sớm nhất.
delete from public.comments c
using public.comments earlier
where c.post_id = earlier.post_id
  and c.user_id = earlier.user_id
  and c.content like '🧧 Bé bấm mở Bao Lì Xì Yêu Thương%'
  and earlier.content like '🧧 Bé bấm mở Bao Lì Xì Yêu Thương%'
  and (earlier.created_at < c.created_at
    or (earlier.created_at = c.created_at and earlier.id::text < c.id::text));

create unique index if not exists comments_lucky_envelope_one_request_per_user_round
  on public.comments (post_id, user_id)
  where content like '🧧 Bé bấm mở Bao Lì Xì Yêu Thương%';
