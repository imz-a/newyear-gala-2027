CREATE OR REPLACE FUNCTION public.admin_login(p_username text, p_password text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_username text := lower(btrim(COALESCE(p_username, '')));
  v_hash text;
  v_admin_id bigint;
  v_token text;
  v_expires timestamptz;
  v_fails integer;
BEGIN
  IF char_length(v_username) < 1 OR char_length(v_username) > 30 OR p_password IS NULL OR char_length(p_password) > 72 THEN
    RETURN jsonb_build_object('ok', false, 'error', '账号或密码不正确');
  END IF;

  SELECT count(*) INTO v_fails
  FROM public.admin_login_attempts
  WHERE username = v_username
    AND success = false
    AND created_at > now() - interval '15 minutes';

  IF v_fails >= 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', '尝试次数过多，请 15 分钟后再试');
  END IF;

  SELECT id, password_hash INTO v_admin_id, v_hash
  FROM public.admin_users
  WHERE username = v_username;

  IF v_hash IS NOT NULL AND crypt(p_password, v_hash) = v_hash THEN
    INSERT INTO public.admin_login_attempts (username, success) VALUES (v_username, true);
    DELETE FROM public.admin_login_attempts
    WHERE username = v_username AND success = false AND created_at > now() - interval '15 minutes';
    DELETE FROM public.admin_sessions WHERE expires_at < now();

    v_token := encode(gen_random_bytes(32), 'hex');
    INSERT INTO public.admin_sessions (admin_id, token_hash, expires_at)
    VALUES (v_admin_id, encode(digest(v_token, 'sha256'), 'hex'), now() + interval '12 hours')
    RETURNING expires_at INTO v_expires;

    RETURN jsonb_build_object('ok', true, 'token', v_token, 'username', v_username, 'expires_at', v_expires);
  END IF;

  INSERT INTO public.admin_login_attempts (username, success) VALUES (v_username, false);
  RETURN jsonb_build_object('ok', false, 'error', '账号或密码不正确');
END;
$$;
