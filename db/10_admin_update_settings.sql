CREATE OR REPLACE FUNCTION public.admin_update_settings(
  p_token text,
  p_event_name text,
  p_tagline text,
  p_event_info text,
  p_deadline_text text
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin bigint;
  v_name text := btrim(COALESCE(p_event_name, ''));
  v_tagline text := btrim(COALESCE(p_tagline, ''));
  v_info text := btrim(COALESCE(p_event_info, ''));
  v_deadline text := btrim(COALESCE(p_deadline_text, ''));
BEGIN
  v_admin := public._admin_session(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '登录已过期，请重新登录');
  END IF;
  IF char_length(v_name) < 1 OR char_length(v_name) > 60 THEN
    RETURN jsonb_build_object('ok', false, 'error', '活动名称需为 1-60 个字');
  END IF;
  IF char_length(v_tagline) < 1 OR char_length(v_tagline) > 70 THEN
    RETURN jsonb_build_object('ok', false, 'error', '主标语需为 1-70 个字');
  END IF;
  IF char_length(v_info) < 1 OR char_length(v_info) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', '时间地点说明需为 1-100 个字');
  END IF;
  IF char_length(v_deadline) < 1 OR char_length(v_deadline) > 60 THEN
    RETURN jsonb_build_object('ok', false, 'error', '进度说明需为 1-60 个字');
  END IF;

  UPDATE public.gala_settings
  SET event_name = v_name, tagline = v_tagline, event_info = v_info, deadline_text = v_deadline, updated_at = now()
  WHERE id = 1;

  RETURN jsonb_build_object('ok', true, 'settings', jsonb_build_object('event_name', v_name, 'tagline', v_tagline, 'event_info', v_info, 'deadline_text', v_deadline));
END;
$$;
