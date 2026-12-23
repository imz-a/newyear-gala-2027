CREATE OR REPLACE FUNCTION public.admin_dashboard(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin bigint;
  v_username text;
BEGIN
  v_admin := public._admin_session(p_token);
  IF v_admin IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', '登录已过期，请重新登录');
  END IF;

  SELECT username INTO v_username FROM public.admin_users WHERE id = v_admin;

  RETURN jsonb_build_object(
    'ok', true,
    'admin', v_username,
    'registrations', COALESCE((
      SELECT jsonb_agg(to_jsonb(r))
      FROM (
        SELECT id, student_name, program_name, category, performers, duration_min, intro, needs, contact, public_ok, status, admin_note, created_at
        FROM public.registrations
        ORDER BY created_at DESC
      ) r
    ), '[]'::jsonb),
    'ideas', COALESCE((
      SELECT jsonb_agg(to_jsonb(i))
      FROM (
        SELECT id, nickname, category, title, detail, public_ok, status, admin_note, created_at
        FROM public.ideas
        ORDER BY created_at DESC
      ) i
    ), '[]'::jsonb),
    'settings', (
      SELECT jsonb_build_object('event_name', event_name, 'tagline', tagline, 'event_info', event_info, 'deadline_text', deadline_text)
      FROM public.gala_settings WHERE id = 1
    )
  );
END;
$$;
