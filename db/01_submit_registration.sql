CREATE OR REPLACE FUNCTION public.submit_registration(
  p_student_name text,
  p_program_name text,
  p_category text,
  p_performers integer,
  p_duration_min integer,
  p_intro text,
  p_needs text,
  p_contact text,
  p_public_ok boolean
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name text := btrim(COALESCE(p_student_name, ''));
  v_program text := btrim(COALESCE(p_program_name, ''));
  v_intro text := NULLIF(btrim(COALESCE(p_intro, '')), '');
  v_needs text := NULLIF(btrim(COALESCE(p_needs, '')), '');
  v_contact text := NULLIF(btrim(COALESCE(p_contact, '')), '');
  v_row public.registrations%ROWTYPE;
BEGIN
  IF char_length(v_name) < 1 OR char_length(v_name) > 30 THEN
    RETURN jsonb_build_object('ok', false, 'error', '请填写 1-30 个字的姓名');
  END IF;
  IF char_length(v_program) < 1 OR char_length(v_program) > 80 THEN
    RETURN jsonb_build_object('ok', false, 'error', '请填写 1-80 个字的节目名称');
  END IF;
  IF p_category IS NULL OR p_category NOT IN ('声乐','舞蹈','器乐','语言类','魔术杂技','创意表演','其他') THEN
    RETURN jsonb_build_object('ok', false, 'error', '请选择有效的节目类型');
  END IF;
  IF p_performers IS NULL OR p_performers < 1 OR p_performers > 30 THEN
    RETURN jsonb_build_object('ok', false, 'error', '表演人数需为 1-30 人');
  END IF;
  IF p_duration_min IS NOT NULL AND (p_duration_min < 1 OR p_duration_min > 30) THEN
    RETURN jsonb_build_object('ok', false, 'error', '节目时长需为 1-30 分钟');
  END IF;
  IF v_intro IS NOT NULL AND char_length(v_intro) > 300 THEN
    RETURN jsonb_build_object('ok', false, 'error', '节目简介请控制在 300 字以内');
  END IF;
  IF v_needs IS NOT NULL AND char_length(v_needs) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'error', '伴奏与道具需求请控制在 200 字以内');
  END IF;
  IF v_contact IS NOT NULL AND char_length(v_contact) > 60 THEN
    RETURN jsonb_build_object('ok', false, 'error', '联系方式请控制在 60 字以内');
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.registrations r
    WHERE btrim(r.student_name) = v_name
      AND btrim(r.program_name) = v_program
      AND r.created_at > now() - interval '3 minutes'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', '这个节目刚刚已经提交过啦，请勿重复提交');
  END IF;

  INSERT INTO public.registrations
    (student_name, program_name, category, performers, duration_min, intro, needs, contact, public_ok, status)
  VALUES
    (v_name, v_program, p_category, p_performers, p_duration_min, v_intro, v_needs, v_contact, COALESCE(p_public_ok, true), 'pending')
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'id', v_row.id, 'created_at', v_row.created_at);
END;
$$;
