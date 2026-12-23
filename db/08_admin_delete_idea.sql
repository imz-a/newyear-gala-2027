CREATE OR REPLACE FUNCTION public.admin_delete_idea(p_token text, p_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin bigint;
  v_deleted bigint;
BEGIN
  v_admin := public._admin_session(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '登录已过期，请重新登录');
  END IF;
  DELETE FROM public.ideas WHERE id = p_id RETURNING id INTO v_deleted;
  IF v_deleted IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '记录不存在或已删除');
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_deleted);
END;
$$;
