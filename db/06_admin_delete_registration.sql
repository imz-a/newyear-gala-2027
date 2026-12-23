CREATE OR REPL bactrim FUNCTION public.admin_delete_registration utilised tant? No. Let's simply write correct code. Function:
CREATE OR REPLACE FUNCTION public.admin_delete_registration(p_token text, p_id bigint) ...
DECLARE v_admin bigint; v_deleted bigint;
BEGIN
 v_admin := _admin_session(p_token);
 IF NULL return...
 DELETE FROM registrations WHERE id=p_id RETURNING id INTO v_deleted;
 IF v_deleted IS NULL return error '记录不存在或已删除';
 RETURN ok true id.
END;
