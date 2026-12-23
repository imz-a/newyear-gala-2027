CREATE OR REPLACE FUNCTION public.admin_update_registration(p_token text, p_id bigint, p_status text, p_note text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin bigint;
  v_note text := NULLIF(btrim(COALESCE(p_note, '')), '');
  v_row public.registrations%ROWTYPE;
BEGIN
  v_admin := public._admin_session(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '登录已过期，请重新登录');
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('pending','accepted','backup','declined') THEN
    RETURN jsonb_build_object('ok', false, 'error', '无效的状态');
  END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 300 THEN
    RETURN jsonb_build_object('ok', false, 'error', '备注请控制在 300 字以内');
  END IF;
  UPDATE public.registrations
  SET status = p_status, admin_note = v_note
  WHERE id = p_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', '记录不存在');
  END IF;
  RETURN jsonb_build_object('ok', true, 'registration', to_jsonb(v_row));
END;
$$;
