CREATE OR REPLACE FUNCTION public.submit_idea(
  p_nickname text,
  p_category text,
  p_title text,
  p_detail text,
  p_public_ok boolean
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nickname text := COALESCE(NULLIF(btrim(COALESCE(p_nickname, '')), ''), '匿名同学');
  v_title text := btrim(COALESCE(p_title, ''));
  v_detail text := btrim(COALESCE(p_detail, ''));
  v_row public.ideas%ROWTYPE;
BEGIN
  IF char_length(v_nickname) > 20 THEN
    RETURN jsonb_build_object('ok', false, 'error', '昵称请控制在 20 个字以内');
  END IF;
  IF p_category IS NULL OR p_category NOT IN ('互动游戏','活动环节','节目创意','布置氛围','其他') THEN
    RETURN jsonb_build_object('ok', false, 'error', '请选择有效的创意类型');
  END IF;
  IF char_length(v_title) < 1 OR char_length(v_title) > 50 THEN
    RETURN jsonb_build_object('ok', false, 'error', '请填写 1-50 个字的创意标题');
  END IF;
  IF char_length(v_detail) < 1 OR char_length(v_detail) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'error', '请填写 1-500 个字的具体创意');
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.ideas i
    WHERE btrim(i.title) = v_title
      AND btrim(i.detail) = v_detail
      AND i.created_at > now() - interval '3 minutes'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', '这个创意刚刚已经提交过啦，请勿重复提交');
  END IF;

  INSERT INTO public.ideas (nickname, category, title, detail, public_ok, status)
  VALUES (v_nickname, p_category, v_title, v_detail, COALESCE(p_public_ok, true), 'new')
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'id', v_row.id, 'created_at', v_row.created_at);
END;
$$;
