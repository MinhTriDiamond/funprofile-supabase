-- Ái Vân 29/12/2026: user LoveHUB "đời đầu" chưa có Connector được tự
-- chọn 1 Connector cho mình, hoặc chọn bé Camly (@camly_duong).
-- Đời đầu = tài khoản tạo trước 30/12/2026 (giờ Việt Nam/KL).
-- Chọn một lần, vĩnh viễn (connector_links.new_user_id UNIQUE).
-- Light Score +10 một lần cho Connector, như các mối Connector khác.

CREATE OR REPLACE FUNCTION public.choose_connector(p_connector_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_created timestamptz;
  v_connector_username text;
  v_link_id uuid;
  v_base integer := 10;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập để chọn Connector';
  END IF;
  IF p_connector_id IS NULL OR p_connector_id = v_user THEN
    RAISE EXCEPTION 'Không thể tự chọn chính mình làm Connector';
  END IF;

  SELECT created_at INTO v_created FROM public.profiles WHERE id = v_user;
  IF v_created IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy hồ sơ của bạn';
  END IF;
  IF v_created >= timestamptz '2026-12-30 00:00:00+08' THEN
    RAISE EXCEPTION 'Tính năng tự chọn Connector chỉ dành cho user đời đầu LoveHUB';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.connector_links
    WHERE new_user_id = v_user AND status = 'confirmed'
  ) THEN
    RAISE EXCEPTION 'Bạn đã có Connector rồi';
  END IF;

  SELECT username INTO v_connector_username
  FROM public.profiles WHERE id = p_connector_id;
  IF v_connector_username IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy người được chọn';
  END IF;
  -- Tài khoản nhà/ví chung không phải user thật (Ái Vân 29/12/2026).
  IF lower(v_connector_username) ~ '(lovehub|lovehouse|sinhhoat|vitong|vitieudung|viquy|visinhhoat)' THEN
    RAISE EXCEPTION 'Tài khoản này không thể làm Connector';
  END IF;

  INSERT INTO public.connector_links (
    new_user_id, connector_user_id, tx_hash, chain, token_symbol,
    amount, matched_at, status
  ) VALUES (
    v_user, p_connector_id,
    'self-chosen:' || v_user::text,
    'self-chosen', 'LOVE', 0, now(), 'confirmed'
  )
  RETURNING id INTO v_link_id;

  SELECT COALESCE((value #>> '{}')::integer, 10) INTO v_base
  FROM public.connector_config WHERE key = 'base_score';
  v_base := COALESCE(v_base, 10);

  INSERT INTO public.light_actions (
    user_id, action_type, reference_id, reference_type, content_preview,
    base_reward, quality_score, impact_score, integrity_score,
    unity_score, unity_multiplier, light_score, actor_id, angel_evaluation
  ) VALUES (
    p_connector_id, 'FIRST_GIVER_CONNECTOR', v_link_id, 'connector_link',
    'First Giver Connector', v_base, 1, 1, 1, 1, 1, v_base, v_user,
    jsonb_build_object('link_id', v_link_id, 'new_user_id', v_user,
                       'source', 'self_chosen_early_user')
  )
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object(
    'link_id', v_link_id,
    'connector_id', p_connector_id,
    'connector_username', v_connector_username
  );
END;
$$;

REVOKE ALL ON FUNCTION public.choose_connector(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.choose_connector(uuid) TO authenticated;
