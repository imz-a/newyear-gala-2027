CREATE OR REPLACE FUNCTION public.admin_change_password(p_token text, p_old text, p_new text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin bigint;
  v_hash text;
BEGIN
  v_admin := public._admin_session(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '登录已过期，请重新登录');
  END IF;
  IF p_new IS NULL OR char_length(p_new) < 8 OR char_length(p_new) > 64 THEN
    RETURN jsonb_build_object('ok', false, 'error', '新密码长度需为 8-64 位');
  END IF;
  IF p_new = p_old THEN
    RETURN jsonb_build_object('ok', false, 'error', '新密码不能与当前密码相同');
  END IF;
  SELECT password_hash INTO v_hash FROM public.admin_users WHERE id = v_admin;
  IF v_hash IS NULL OR crypt(COALESCE(p_old, ''), v_hash) <> v_hash THEN
    RETURN jsonb_build_object('ok', false, 'error', '当前密码不正确');
  END IF;

  UPDATE public.admin_users
  SET password_hash = crypt(p_new, gen_salt('bf', 10)), password_changed_at = now()
  WHERE id = v_admin;

  DELETE FROM public.admin_sessions
  WHERE admin_id = v_admin
    AND token_hash <> encode(digest(p_token, 'sha256'), 'hex');

  RETURN jsonb_build_object('ok', true);
END;
$$;
