-- Tặng hàng loạt: giảm quét bảng khi tải Feed, danh sách Bao Lì Xì,
-- yêu cầu mở bao và biên nhận. Migration chỉ thêm index, không đổi dữ liệu.
-- Cần chạy trên Supabase production mới có hiệu lực phía database.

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

create index if not exists donations_lucky_envelope_created_idx
  on public.donations (created_at desc)
  where message like '🧧 Bao Lì Xì Yêu Thương%';

create index if not exists donations_sender_recipient_created_idx
  on public.donations (sender_id, recipient_id, created_at desc);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
