-- Đồng bộ repo với production: constraint này ĐÃ được chạy tay trên
-- production ngày 28/12/2026 (khi backfill Connector toàn lịch sử) để
-- light_actions nhận action_type 'FIRST_GIVER_CONNECTOR'. Migration này
-- giữ nguyên toàn bộ danh sách cũ + thêm giá trị mới, chạy lại an toàn
-- (idempotent) trên production, và cần cho môi trường dựng mới từ repo.
ALTER TABLE public.light_actions
  DROP CONSTRAINT IF EXISTS light_actions_action_type_check;

ALTER TABLE public.light_actions
  ADD CONSTRAINT light_actions_action_type_check CHECK (
    action_type IN (
      'post', 'comment', 'reaction', 'share', 'friend', 'livestream',
      'new_user_bonus', 'question_ask', 'feedback_give', 'vision_create',
      'post_create', 'content_create', 'comment_create', 'journal_write',
      'gratitude_practice', 'help_community', 'share_content', 'idea_submit',
      'donate_support', 'QUEST_REWARD', 'INNER_WORK', 'CHANNELING',
      'GIVING', 'HELPING', 'GRATITUDE', 'SERVICE',
      'FIRST_GIVER_CONNECTOR'
    )
  );
